const day = (t) => new Date(t + 28800000).toISOString().slice(0, 10)
const check = (ok, msg = 'Akses ditolak') => {
  if (!ok) throw new Error(msg)
}
const active = (b) =>
  !['Kedaluwarsa', 'Dibatalkan', 'Tidak dibayar'].includes(b.status)
const pending = (b) => ['Tunggu bayar', 'Ditolak'].includes(b.status)
const clean = (s, min, max) =>
  typeof s === 'string' &&
  s.trim().length >= min &&
  s.length <= max &&
  !/[<>\x00-\x1f\u202a-\u202e]/.test(s)
function fare(dob, date, price) {
  check(
    typeof dob === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
      dob >= '0001-01-01' &&
      dob <= date &&
      Number.isFinite(Date.parse(dob)) &&
      new Date(dob).toISOString().slice(0, 10) === dob,
    'Periksa tanggal lahir penumpang',
  )
  const year = Number(dob.slice(0, 4)) + 2
  const anniversary =
    String(year).padStart(4, '0') +
    (dob.endsWith('-02-29') ? '-02-28' : dob.slice(4))
  const lap = date <= anniversary
  return { lap, price: lap ? Math.round(price / 10) : price }
}
const seatsOf = (b) => b.seats ?? b.names.length
const validSeats = (n) => Number.isInteger(n) && n > 0 && n <= 500
function run(
  db,
  u,
  a,
  p = {},
  now = Date.now(),
  id = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) =>
      v.toString(16).padStart(2, '0'),
    ).join(''),
) {
  const admin = u === 'admin',
    rows = db.orders,
    demo = !db.live,
    methods = ['Transfer']
  check(u)
  db.schedule ??= []
  if (
    demo &&
    (!db.seeded ||
      (db.schedule.length && !db.schedule.some((t) => t.start > now + 900000)))
  ) {
    db.seeded = true
    for (let i = 0; i < 7; i++)
      for (const [r, route] of [
        'Tarakan → Tanjung Selor',
        'Tanjung Selor → Tarakan',
        'Tarakan → Nunukan',
      ].entries())
        for (const hour of ['08', '13']) {
          const date = day(now + i * 86400000),
            time = hour + ':00',
            start = Date.parse(date + 'T' + time + ':00+08:00')
          db.schedule.push({
            key: id(),
            route,
            date,
            time,
            start,
            boat: ['SB Selat', 'SB Sembilang', 'SB Utara'][r],
            price: r === 2 ? 280000 : 150000,
            capacity: 12,
          })
        }
  }
  const fleet = (db.fleet ??= [])
  for (const x of db.schedule)
    if (!x.boatId) {
      let item = fleet.find(
        (f) => f.name.toLowerCase() === x.boat.toLowerCase(),
      )
      if (!item) {
        item = { id: id(), name: x.boat, capacity: x.capacity, enabled: true }
        fleet.push(item)
      }
      item.capacity = Math.max(item.capacity, x.capacity)
      x.boatId = item.id
    }
  for (const b of rows) {
    if (pending(b) && b.until <= now) b.status = 'Kedaluwarsa'
    if (b.start <= now) {
      if (b.status === 'Tiket aktif') b.status = 'Tiket berakhir'
      if (b.status === 'Diperiksa') b.status = 'Perlu tindak lanjut'
    }
  }
  const taken = new Map()
  for (const x of rows)
    if (active(x)) taken.set(x.key, (taken.get(x.key) || 0) + seatsOf(x))
  const used = (k) => taken.get(k) || 0
  const b = rows.find((x) => x.id === p.id)
  const t = db.schedule.find((x) => x.key === p.key)
  if (['addBoat', 'editBoat', 'toggleBoat', 'deleteBoat'].includes(a)) {
    check(admin)
    const f = fleet.find((v) => v.id === p.id)
    if (a !== 'addBoat') check(f, 'Armada tidak ditemukan')
    const linked = db.schedule.filter((x) => x.boatId === p.id && x.start > now)
    if (a === 'deleteBoat') {
      check(!linked.length, 'Pindahkan atau hapus jadwal mendatang dahulu')
      fleet.splice(fleet.indexOf(f), 1)
    } else if (a === 'toggleBoat') {
      check(typeof p.enabled === 'boolean')
      f.enabled = p.enabled
      for (const x of linked) x.off = !f.enabled
    } else {
      check(
        clean(p.name, 2, 45) && validSeats(p.capacity),
        'Isi nama armada dan 1–500 kursi',
      )
      const name = p.name.trim()
      check(
        !fleet.some(
          (x) =>
            (a === 'addBoat' || x !== f) &&
            x.name.toLowerCase() === name.toLowerCase(),
        ),
        'Nama armada sudah dipakai',
      )
      if (a === 'addBoat')
        fleet.push({ id: id(), name, capacity: p.capacity, enabled: true })
      else {
        for (const x of linked) {
          check(
            p.capacity >= used(x.key),
            'Kapasitas kurang dari kursi terpesan',
          )
          check(
            f.name === name || !used(x.key),
            'Nama armada terkunci karena ada pesanan',
          )
        }
        for (const x of linked) {
          x.boat = name
          x.capacity =
            x.capacity === f.capacity
              ? p.capacity
              : Math.min(x.capacity, p.capacity)
        }
        Object.assign(f, { name, capacity: p.capacity })
      }
    }
  } else if (a === 'schedule' || a === 'editTrip') {
    check(admin)
    if (a === 'editTrip') check(t && t.start > now, 'Jadwal tidak ditemukan')
    let vessel = fleet.find((f) =>
      p.boatId
        ? f.id === p.boatId
        : f.name.toLowerCase() === String(p.boat).trim().toLowerCase(),
    )
    if (p.boatId) check(vessel, 'Armada tidak ditemukan')
    p = { ...p, boat: vessel?.name ?? p.boat }

    check(admin)
    check(
      [p.from, p.to, p.boat].every((s) => clean(s, 2, 45)) &&
        p.from.trim().toLowerCase() !== p.to.trim().toLowerCase(),
      'Periksa pelabuhan dan armada',
    )
    check(
      typeof p.date === 'string' && typeof p.time === 'string',
      'Tanggal atau jam tidak valid',
    )
    const start = Date.parse(p.date + 'T' + p.time + ':00+08:00')
    check(
      /^\d{4}-\d\d-\d\d$/.test(p.date) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) &&
        start > now + 900000 &&
        day(start) === p.date,
      'Pilih jadwal lebih dari 15 menit ke depan',
    )
    check(
      Number.isSafeInteger(p.price) &&
        p.price >= 1000 &&
        p.price <= 100000000 &&
        Number.isInteger(p.capacity) &&
        p.capacity > 0 &&
        p.capacity <= 500,
      'Periksa tarif dan kapasitas',
    )
    check(
      !db.schedule.some(
        (x) =>
          (a !== 'editTrip' || x.key !== p.key) &&
          x.boat.toLowerCase() === p.boat.trim().toLowerCase() &&
          x.start === start,
      ),
      'Armada sudah terjadwal pada waktu ini',
    )
    if (!vessel) {
      vessel = {
        id: id(),
        name: p.boat.trim(),
        capacity: p.capacity,
        enabled: true,
      }
      fleet.push(vessel)
    }
    check(
      vessel.enabled || (t?.boatId === vessel.id && a === 'editTrip'),
      'Armada nonaktif',
    )
    check(p.capacity <= vessel.capacity, 'Kuota melebihi kapasitas armada')
    const next = {
      key: a === 'editTrip' ? t.key : id(),
      boatId: vessel.id,
      off: !vessel.enabled,
      from: p.from.trim(),
      to: p.to.trim(),
      start,
      date: p.date,
      time: p.time,
      route: p.from.trim() + ' → ' + p.to.trim(),
      boat: p.boat.trim(),
      price: p.price,
      capacity: p.capacity,
    }
    if (a === 'editTrip') {
      check(next.capacity >= used(t.key), 'Kuota kurang dari kursi terpesan')
      check(
        !used(t.key) ||
          (t.start === start &&
            t.route === next.route &&
            t.boatId === next.boatId),
        'Rute, waktu dan armada terkunci karena ada pesanan',
      )
      Object.assign(t, next)
    } else db.schedule.push(next)
  } else if (a === 'remove') {
    check(admin && t && !used(t.key), 'Jadwal masih memiliki pesanan')
    db.schedule.splice(db.schedule.indexOf(t), 1)
  } else if (a === 'book') {
    check(
      !admin && t && !t.off && t.start > now + 900000,
      'Jadwal tidak tersedia',
    )
    check(
      Array.isArray(p.names) &&
        p.names.length >= 1 &&
        p.names.length <= 6 &&
        p.names.every((n) => clean(n, 2, 64)),
      'Periksa nama penumpang',
    )
    check(
      demo || (typeof p.phone === 'string' && /^08\d{8,11}$/.test(p.phone)),
      'Masukkan nomor WhatsApp diawali 08',
    )
    check(methods.includes(p.method), 'Pilih pembayaran')
    check(
      !rows.some((x) => x.owner === u && x.key === t.key && active(x)),
      'Pesanan sudah ada',
    )
    check(
      Array.isArray(p.births) && p.births.length === p.names.length,
      'Lengkapi tanggal lahir',
    )
    if (p.quote)
      check(
        p.quote === JSON.stringify([t.date, t.time, t.route, t.boat, t.price]),
        'Jadwal atau tarif berubah. Pilih jadwal lagi.',
      )
    const fares = p.births.map((d) => fare(d, t.date, t.price))
    const seats = fares.filter((x) => !x.lap).length
    check(seats > 0, 'Sertakan penumpang pendamping yang memakai kursi')
    check(t.capacity - used(t.key) >= seats, 'Kuota tidak cukup')
    rows.unshift({
      ...t,
      id: id(),
      owner: u,
      names: p.names.map((n) => n.trim()),
      phone: demo ? '' : p.phone,
      method: p.method,
      fares,
      seats,
      total: fares.reduce((sum, f) => sum + f.price, 0),
      status: 'Tunggu bayar',
      until: now + 900000,
      rev: 0,
      created: now,
    })
  } else if (a === 'cancel') {
    check(
      b && b.owner === u && pending(b) && p.rev === b.rev,
      'Pembatalan tidak tersedia',
    )
    b.status = 'Dibatalkan'
  } else if (a === 'proof') {
    check(
      b && b.owner === u && pending(b) && b.rev === p.rev && now < b.start,
      'Pesanan berubah atau kedaluwarsa',
    )
    check(
      typeof p.pic === 'string' &&
        p.pic.length <= 1200000 &&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.pic) &&
        p.pic.length > 200,
      'Pilih foto JPG yang valid',
    )
    Object.assign(b, {
      pic: p.pic,
      status: 'Diperiksa',
      reason: '',
      rev: b.rev + 1,
    })
  } else if (a === 'approve' || a === 'reject') {
    check(
      admin && b && b.status === 'Diperiksa' && p.rev === b.rev,
      'Verifikasi tidak tersedia',
    )
    if (a === 'approve') {
      check(now < b.start && p.paid === true, 'Periksa dana dan jam berangkat')
      if (!demo) {
        check(
          typeof p.ref === 'string' && /^[A-Za-z0-9._-]{5,60}$/.test(p.ref),
          'Isi referensi mutasi',
        )
        check(
          !rows.some((x) => x.ref === p.ref.toUpperCase()),
          'Referensi sudah terpakai',
        )
        b.ref = p.ref.toUpperCase()
      }
      b.status = 'Tiket aktif'
      b.ticket = id()
      b.paidAt = now
    } else {
      check(clean(p.reason, 3, 160), 'Tulis alasan penolakan')
      b.reason = p.reason.trim()
      b.status = 'Ditolak'
      b.until = Math.min(b.start, now + 900000)
    }
  } else if (a === 'resolve') {
    check(
      admin &&
        b &&
        b.status === 'Perlu tindak lanjut' &&
        clean(p.reason, 5, 160) &&
        typeof p.refunded === 'boolean',
      'Catat hasil pengecekan dan referensi',
    )
    b.status = p.refunded ? 'Dana dikembalikan' : 'Tidak dibayar'
    b.reason = p.reason.trim()
  } else if (a === 'use') {
    const ticket = rows.find((x) => x.ticket && x.ticket === p.code)
    check(
      admin && ticket && ticket.status === 'Tiket aktif' && now < ticket.start,
      'Kode tidak berlaku atau sudah dipakai',
    )
    ticket.status = 'Sudah masuk'
    ticket.checkedAt = now
  } else check(a === 'list')
  if (a === 'book') taken.set(t.key, used(t.key) + rows[0].seats)
  if (a === 'cancel' || (a === 'resolve' && !p.refunded))
    taken.set(b.key, used(b.key) - seatsOf(b))
  const trips = db.schedule
    .filter((x) => (admin || !x.off) && x.start > now + (admin ? 0 : 900000))
    .sort((x, y) => x.start - y.start)
    .map((x) => ({ ...x, free: x.capacity - used(x.key) }))
  const orders = rows
    .filter((x) => admin || x.owner === u)
    .map((x) => {
      const copy = { ...x }
      if (!admin) {
        delete copy.ref
        delete copy.pic
      }
      if (copy.status !== 'Tiket aktif') delete copy.ticket
      return copy
    })
  return { u, trips, now, orders, demo, methods, fleet: admin ? fleet : [] }
}
if (typeof module !== 'undefined') module.exports = { run, fare }
