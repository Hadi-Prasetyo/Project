const http = require('node:http'),
  fs = require('node:fs'),
  c = require('node:crypto'),
  sharp = require('sharp')
const { pool, init, txn, session, revision, transact } = require('./db')
const env = process.env
if (!env.BANK?.trim() || !(env.DATABASE_URL || env.PGDATABASE || env.PGHOST))
  throw Error('Isi BANK dan pengaturan PostgreSQL')
if (!env.INVITE_CODE || env.INVITE_CODE.length < 12) throw Error('Isi kode undangan minimal 12 karakter')
sharp.cache(false)
sharp.concurrency(1)
const derive = require('node:util').promisify(c.scrypt)
const limits = new Map()
function allow(key, count) {
  let v = limits.get(key)
  if (!v || v.end <= Date.now())
    limits.set(key, (v = { count: 0, end: Date.now() + 60000 }))
  if (++v.count > count) throw Error('Coba lagi dalam satu menit')
}
async function add(name, pw) {
  const salt = c.randomUUID(),
    hash = (await derive(pw, salt, 32)).toString('hex')
  await pool.query('INSERT INTO users(name,salt,hash) VALUES($1,$2,$3)', [
    name,
    salt,
    hash,
  ])
}
async function start() {
  await init()
  if (
    !(await pool.query("SELECT name FROM users WHERE name='admin'")).rowCount
  ) {
    if (!(env.ADMIN_PASSWORD?.length >= 12 && env.ADMIN_PASSWORD.length <= 128))
      throw Error('Set ADMIN_PASSWORD 12–128 karakter')
    await add('admin', env.ADMIN_PASSWORD)
  }
  setInterval(() => {
    for (const [k, v] of limits) if (v.end <= Date.now()) limits.delete(k)
  }, 60000).unref()
  http
    .createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      )
      const send = (o) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(o))
      }
      try {
        if (
          req.method === 'GET' &&
          [
            '/',
            '/qr.js',
            '/scan.js',
            '/core.js',
            '/app.js',
            '/style.css',
          ].includes(req.url)
        ) {
          res.setHeader(
            'Content-Type',
            req.url === '/'
              ? 'text/html; charset=utf-8'
              : req.url.endsWith('.css')
                ? 'text/css'
                : 'text/javascript',
          )
          return res.end(
            fs.readFileSync(
              'assets' + (req.url === '/' ? '/index.html' : req.url),
            ),
          )
        }
        if (
          req.method !== 'POST' ||
          req.url !== '/api' ||
          req.headers['content-type'] !== 'application/json'
        ) {
          res.writeHead(404)
          return res.end()
        }
        let raw = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          raw += chunk
          if (raw.length > 1250000) return send({ error: 'File terlalu besar' })
        }
        const { a, p, token } = JSON.parse(raw)
        if (
          !p ||
          typeof p !== 'object' ||
          Array.isArray(p) ||
          typeof a !== 'string'
        )
          return send({ error: 'Format salah' })
        if (a === 'login' || a === 'register') {
          const ip =
            env.PROXY === '1'
              ? req.headers['x-real-ip']
              : req.socket.remoteAddress
          allow('ip:' + ip, 240)
          if (
            typeof p.u !== 'string' ||
            !/^[a-z0-9_]{3,24}$/.test(p.u) ||
            typeof p.pw !== 'string' ||
            p.pw.length < 8 ||
            p.pw.length > 128
          )
            throw Error(
              'Gunakan nama 3–24 huruf kecil/angka dan sandi 8–128 karakter',
            )

          allow('name:' + p.u + ':' + ip, 8)
          if (a === 'register') {
            if (p.invite !== env.INVITE_CODE) throw Error('Kode undangan salah')
            await add(p.u, p.pw)
          }
          const row = (
            await pool.query('SELECT * FROM users WHERE name=$1', [p.u])
          ).rows[0]
          if (
            !row ||
            row.blocked ||
            (a === 'login' &&
              !c.timingSafeEqual(
                await derive(p.pw, row.salt, 32),
                Buffer.from(row.hash, 'hex'),
              ))
          )
            throw Error('Login gagal')
          await pool.query('DELETE FROM sessions WHERE expires<=now()')
          const key = c.randomUUID()
          await txn(async (db) => {
            if (
              !(
                await db.query(
                  'SELECT name FROM users WHERE name=$1 AND NOT blocked FOR SHARE',
                  [p.u],
                )
              ).rowCount
            )
              throw Error('Login gagal')
            await db.query(
              "INSERT INTO sessions VALUES($1,$2,now()+interval '1 hour')",
              [digest(key), p.u],
            )
          })
          return send({ token: key, demo: false })
        }
        const sid = digest(token),
          u = await session(sid)
        if (!u) return send({ error: 'Masuk kembali', expired: true })
        if (a === 'logout') {
          await pool.query('DELETE FROM sessions WHERE token=$1', [sid])
          return send({})
        }
        if (a === 'revision') return send({ revision: await revision(pool) })
        if (a === 'image') {
          if (
            u !== 'admin' ||
            typeof p.id !== 'string' ||
            !Number.isInteger(p.rev)
          )
            throw Error('Akses ditolak')
          const row = (
            await pool.query(
              'SELECT content FROM images WHERE id=$1 AND rev=$2',
              [p.id, p.rev],
            )
          ).rows[0]
          if (!row) throw Error('Bukti tidak ditemukan')
          return send({
            pic: 'data:image/jpeg;base64,' + row.content.toString('base64'),
          })
        }
        if (a === 'proof') {
          try {
            if (
              typeof p.pic !== 'string' ||
              !p.pic.startsWith('data:image/jpeg;base64,')
            )
              throw Error()
            const image = sharp(Buffer.from(p.pic.split(',')[1], 'base64'), {
              limitInputPixels: 3000000,
            })
            if ((await image.metadata()).format !== 'jpeg') throw Error()
            p.pic =
              'data:image/jpeg;base64,' +
              (
                await image
                  .rotate()
                  .resize({ width: 1050, height: 1400, fit: "inside", withoutEnlargement: true })
                  .jpeg({ quality: 78 })
                  .toBuffer()
              ).toString('base64')
          } catch {
            return send({ error: 'Gambar tidak dapat dibaca' })
          }
          if (!(await session(sid)))
            return send({ error: 'Masuk kembali', expired: true })
        }
        send(await transact(u, a, p, sid))
      } catch (e) {
        if (e.code === '23505')
          return send({
            error:
              {
                reference_no: 'Referensi sudah terpakai',
                users_pkey: 'Nama sudah digunakan',
                sailing: 'Jadwal armada sudah ada',
              }[e.constraint] || 'Data sudah ada',
          })
        send({
          error:
            e.code || e instanceof SyntaxError || e instanceof TypeError
              ? 'Permintaan gagal. Periksa pesanan sebelum mencoba lagi.'
              : e.message,
        })
      }
    })
    .listen(env.PORT || 8181, env.HOST || '127.0.0.1', () =>
      console.log('Server siap'),
    )
}
function digest(t) {
  return c
    .createHash('sha256')
    .update(typeof t === 'string' ? t : '')
    .digest('hex')
}
start().catch((e) => {
  console.error('Startup error', e.code || 'check configuration')
  process.exit(1)
})
