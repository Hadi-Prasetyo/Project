const { Pool } = require('pg'),
  fs = require('node:fs'),
  { run } = require('./src/core')
function neonConfig(raw) {
  if (!raw) return {}
  const url = new URL(raw)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') || !url.password || !url.username || url.pathname.length < 2)
    throw Error('Periksa DATABASE_URL Neon')
  return { host: url.hostname, port: 5432, database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true, servername: url.hostname } }
}
const pool = new Pool({
  ...neonConfig(process.env.DATABASE_URL),
  max: 5,
  connectionTimeoutMillis: 10000,
  statement_timeout: 12000,
})
pool.on('error', (e) => console.error('PostgreSQL', e.code))
const init = () =>
  pool.query(fs.readFileSync(__dirname + '/schema.sql', 'utf8'))
async function txn(fn, read = false) {
  const db = await pool.connect()
  try {
    await db.query(
      read ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN',
    )
    const out = await fn(db)
    await db.query('COMMIT')
    return out
  } catch (e) {
    await db.query('ROLLBACK')
    throw e
  } finally {
    db.release()
  }
}
const revision = async (db) =>
  (await db.query('SELECT coalesce(max(seq),0) AS n FROM audit')).rows[0].n
const session = async (token, db = pool) =>
  (
    await db.query(
      'SELECT owner FROM sessions WHERE token=$1 AND expires>now()',
      [token],
    )
  ).rows[0]?.owner
async function view(u) {
  return txn(async (db) => {
    const admin = u === 'admin',
      now = Date.now()
    const trips = (
      await db.query(
        `SELECT t.data, coalesce(sum(coalesce((b.data->>'seats')::int,jsonb_array_length(b.data->'names'))),0)::int AS used FROM trips t
  LEFT JOIN bookings b ON b.trip=t.id AND b.data->>'status' NOT IN ('Kedaluwarsa','Dibatalkan','Tidak dibayar','Dana dikembalikan')
  AND (b.data->>'status' NOT IN ('Tunggu bayar','Ditolak') OR (b.data->>'until')::bigint>$1)
  WHERE NOT (t.data ? 'removed') AND (t.data->>'start')::bigint>$2 GROUP BY t.id ORDER BY (t.data->>'start')::bigint`,
        [now, admin ? now : now + 900000],
      )
    ).rows
    const result = await db.query(
      'SELECT data FROM bookings ' +
        (admin ? '' : 'WHERE owner=$1 ') +
        "ORDER BY (data->>'created')::bigint DESC,id",
      admin ? [] : [u],
    )
    const out = run(
      { schedule: [], orders: result.rows.map((r) => r.data), live: true },
      u,
      'list',
      {},
      now,
    )
    if (admin)
      out.fleet = (
        await db.query("SELECT data FROM fleet ORDER BY lower(data->>'name')")
      ).rows.map((r) => r.data)
    out.trips = trips
      .filter((r) => admin || !r.data.off)
      .map(({ data, used }) => ({
        ...data,
        free: data.capacity - used,
      }))
    if (admin)
      out.users = (
        await db.query(
          "SELECT name,blocked FROM users WHERE name!='admin' ORDER BY name",
        )
      ).rows
    out.revision = await revision(db)
    return out
  }, true)
}
async function transact(u, a, p, token) {
  if (a === 'list') return view(u)
  await txn(async (db) => {
    const q = (sql, ...args) => db.query(sql, args)
    if ((await session(token, db)) !== u) throw Error('Masuk kembali')
    let target
    if (
      [
        'schedule',
        'editTrip',
        'remove',
        'addBoat',
        'editBoat',
        'toggleBoat',
        'deleteBoat',
      ].includes(a)
    ) {
      if (u !== 'admin') throw Error('Akses ditolak')
      await q('SELECT pg_advisory_xact_lock(223711)')
      const fleet = (
        await q('SELECT data FROM fleet ORDER BY id FOR UPDATE')
      ).rows.map((x) => x.data)
      const schedule = (
        await q(
          "SELECT data FROM trips WHERE NOT (data ? 'removed') AND (data->>'start')::bigint>$1 ORDER BY id FOR UPDATE",
          Date.now(),
        )
      ).rows.map((x) => x.data)
      const orders = (
        await q(
          'SELECT data FROM bookings WHERE trip=ANY($1::text[]) ORDER BY id FOR UPDATE',
          schedule.map((t) => t.key),
        )
      ).rows.map((x) => x.data)
      const oldFleet = new Map(fleet.map((x) => [x.id, JSON.stringify(x)]))
      const oldTrips = new Map(schedule.map((x) => [x.key, JSON.stringify(x)]))
      run({ fleet, schedule, orders, live: true }, u, a, p)
      if (a === 'remove')
        await q(
          "UPDATE trips SET data=jsonb_set(data,'{removed}','true') WHERE id=$1",
          p.key,
        )
      if (a === 'deleteBoat') await q('DELETE FROM fleet WHERE id=$1', p.id)
      for (const f of fleet)
        if (oldFleet.get(f.id) !== JSON.stringify(f))
          await q(
            'INSERT INTO fleet VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
            f.id,
            f,
          )
      for (const t of schedule)
        if (oldTrips.get(t.key) !== JSON.stringify(t))
          await q(
            'INSERT INTO trips VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
            t.key,
            t,
          )
      target =
        a === 'addBoat'
          ? fleet.at(-1).id
          : a === 'schedule'
            ? schedule.at(-1).key
            : p.key || p.id
    } else if (a === 'block') {
      if (
        u !== 'admin' ||
        typeof p.name !== 'string' ||
        p.name === 'admin' ||
        typeof p.blocked !== 'boolean'
      )
        throw Error('Akses ditolak')
      if (
        !(
          await q(
            'UPDATE users SET blocked=$1 WHERE name=$2',
            p.blocked,
            p.name,
          )
        ).rowCount
      )
        throw Error('Akun tidak ada')
      await q('DELETE FROM sessions WHERE owner=$1', p.name)
      target = p.name
    } else {
      const data = { schedule: [], orders: [], live: true }
      if (a === 'book') {
        // Serialize seat allocation for one departure only.
        const dep = (
          await q(
            'SELECT data FROM trips WHERE id=$1 AND NOT (data ? $2) FOR UPDATE',
            p.key,
            'removed',
          )
        ).rows[0]
        if (!dep) throw Error('Jadwal tidak tersedia')
        data.schedule = [dep.data]
        data.orders = (
          await q('SELECT data FROM bookings WHERE trip=$1 FOR UPDATE', p.key)
        ).rows.map((r) => r.data)
      } else {
        if (
          !['cancel', 'approve', 'reject', 'resolve', 'use', 'proof'].includes(
            a,
          )
        )
          throw Error('Akses ditolak')
        const row = (
          a === 'use'
            ? await q(
                "SELECT data FROM bookings WHERE data->>'ticket'=$1 FOR UPDATE",
                p.code,
              )
            : await q('SELECT data FROM bookings WHERE id=$1 FOR UPDATE', p.id)
        ).rows[0]
        if (row) data.orders = [row.data]
      }
      const prior = new Map(data.orders.map((x) => [x.id, x.status]))
      run(data, u, a, p)
      if (a === 'book') {
        const b = data.orders[0]
        target = b.id
        b.bank = process.env.BANK
        for (const old of data.orders.slice(1))
          if (old.status !== prior.get(old.id))
            await q('UPDATE bookings SET data=$1 WHERE id=$2', old, old.id)
        await q('INSERT INTO bookings VALUES($1,$2,$3,$4)', b.id, b.key, u, b)
      } else {
        const b = data.orders[0]
        target = b.id
        if (a === 'proof') {
          await q(
            'INSERT INTO images VALUES($1,$2,$3)',
            b.id,
            b.rev,
            Buffer.from(b.pic.split(',')[1], 'base64'),
          )
          delete b.pic
        }
        await q('UPDATE bookings SET data=$1 WHERE id=$2', b, b.id)
      }
    }
    await q(
      'INSERT INTO audit(at,actor,action,target) VALUES($1,$2,$3,$4)',
      Date.now(),
      u,
      a,
      target,
    )
  })
  return view(u)
}
module.exports = { pool, init, txn, revision, session, transact }
