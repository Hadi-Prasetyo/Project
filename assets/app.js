if (!String.prototype.replaceAll)
  String.prototype.replaceAll = function(a, b) {
    return this.split(a).join(b);
  };
if (!Array.prototype.flatMap)
  Array.prototype.flatMap = function(fn) {
    return [].concat(...this.map(fn));
  };
const $ = (id) => document.getElementById(id), local = location.hostname === "demo.invalid" || location.protocol === "file:", v = $("view");
let user = "", token = "", state, busy = false, tab = 0, timer, offset = 0, focusTrip = "", reportRows = [], camera = null;
const money = (n) => "Rp" + n.toLocaleString("id-ID"), esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const opt = (k, s) => '<option value="'.concat(esc(k), '">').concat(esc(s), "</option>");
const dates = (d) => (/* @__PURE__ */ new Date(d + "T12:00:00+08:00")).toLocaleDateString("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Makassar"
});
function toast(s) {
  $("notice").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => $("notice").textContent = "", 3800);
}
async function api(a, p = {}) {
  if (local) {
    if (a === "login") {
      user = p.u;
      return;
    }
    if (a === "logout") return;
    let db = JSON.parse(localStorage.sunday || '{"orders":[]}');
    const out2 = run(db, user, a, p);
    localStorage.sunday = JSON.stringify(db);
    return out2;
  }
  const currentToken = token;
  const controller = window.AbortController ? new AbortController() : { abort() {
  } }, limit = setTimeout(() => controller.abort(), 2e4);
  let out;
  try {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a, p, token }),
      signal: controller.signal
    });
    out = await r.json();
  } catch (e) {
    throw Error("Koneksi terputus. Muat ulang pesanan sebelum mencoba lagi.");
  } finally {
    clearTimeout(limit);
  }
  if (out.expired && token === currentToken) login();
  if (out.error) throw Error(out.error);
  if (out.token) token = out.token;
  return out;
}
async function task(fn) {
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  try {
    await fn();
  } catch (e) {
    toast(
      e.name === "QuotaExceededError" ? "Penyimpanan penuh. Gunakan foto lebih kecil." : e.message
    );
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}
function login() {
  $("sheet").innerHTML = "";
  document.body.classList.remove("printingTicket");
  stopScan();
  user = token = "";
  state = null;
  tab = 0;
  reportRows = [];
  $("exit").innerHTML = "";
  $("hero").hidden = false;
  $("mode").textContent = local ? "Latihan di perangkat ini · Gunakan data fiktif" : location.host;
  v.innerHTML = local ? '<section><h2>Hubungkan agensi</h2><label>Alamat server HTTPS<input id="host" type=url placeholder="https://…" autocomplete=off></label><button onclick="connect()">Buka server</button><p>Gunakan hanya alamat resmi dari agensi.</p></section><section><h2>Coba tanpa server</h2><p>Kedua peran berbagi data latihan di HP ini. Jangan mengirim uang.</p><button class=alt onclick="enter(1)">Masuk sebagai User</button><button class=alt onclick="enter(2)">Masuk sebagai Admin</button></section>' : '<section><h2>Masuk ke akun</h2><p>Server uji · Jangan transfer uang atau gunakan data asli.</p><label>Nama pengguna<input id=name autocomplete=username autocapitalize=none></label><label>Kata sandi<input id=pw type=password autocomplete=current-password></label><button onclick="enter(0)">Masuk</button><label>Kode undangan (khusus pendaftaran)<input type=password id=invite autocomplete=off></label><button class=alt onclick="enter(0,true)">Daftar pengguna</button><p>Untuk mendaftar, gunakan 3–24 huruf kecil, angka atau garis bawah dan kata sandi minimal 8 karakter.</p></section>';
  if (local) $("host").value = localStorage.host || "";
}
function connect() {
  try {
    const url = new URL($("host").value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash || url.hostname === "demo.invalid")
      throw Error();
    localStorage.host = url.origin;
    location.href = url.origin + "/";
  } catch (e) {
    toast("Isi alamat HTTPS tanpa path atau kredensial");
  }
}
function enter(role, reg) {
  task(async () => {
    await api(
      reg ? "register" : "login",
      role ? { u: role === 1 ? "user" : "admin" } : { u: $("name").value.trim(), pw: $("pw").value, invite: reg ? $("invite").value : void 0 }
    );
    await refresh();
  });
}
let polling = false;
async function sync() {
  if (local || !token || !state || busy || polling || document.hidden || !$("panel"))
    return;
  polling = true;
  const original = state;
  try {
    const rev = (await api("revision")).revision;
    if (!busy && original === state && rev !== state.revision && $("panel") && !$("changed")) {
      const btn = document.createElement("button");
      btn.id = "changed";
      btn.textContent = "Ada perubahan · Muat ulang";
      btn.onclick = () => go(tab);
      $("panel").prepend(btn);
      toast("Data agensi diperbarui");
    }
  } catch (e) {
  } finally {
    polling = false;
  }
}
setInterval(sync, 45e3);
function leave() {
  task(async () => {
    try {
      await api("logout");
    } finally {
      login();
    }
  });
}
function go(i) {
  task(async () => {
    tab = i;
    await refresh();
  });
}
async function refresh(a = "list", p = {}) {
  const result = await api(a, p);
  $("sheet").innerHTML = "";
  document.body.classList.remove("printingTicket");
  stopScan();
  state = result;
  user = state.u;
  offset = state.now - Date.now();
  const admin = user === "admin";
  $("hero").hidden = true;
  $("exit").innerHTML = '<button onclick="leave()">Keluar</button>';
  $("mode").textContent = (state.demo ? "Latihan · Tanpa uang asli" : "SIMULASI · Jangan transfer") + "  /  " + user;
  const tabs = admin ? ["Pesanan", "Jadwal", "Laporan", "Armada", ...local ? [] : ["Akun"]] : ["Cari tiket", "Pesanan (" + state.orders.length + ")"];
  v.innerHTML = "<nav>" + tabs.map(
    (s, i) => '<button class="'.concat(tab === i ? "on" : "", '" onclick="go(').concat(i, ')">').concat(s, "</button>")
  ).join("") + "</nav><div id=panel></div>";
  if (!admin && !tab) findTrips();
  else if (admin && tab === 1) schedule();
  else if (admin && tab === 2) reports();
  else if (admin && tab === 3) fleetPanel();
  else if (admin && tab === 4) accounts();
  else orders(admin);
  scrollTo(0, 0);
}
function findTrips() {
  if (!state.trips.length) {
    $("panel").innerHTML = '<section>Belum ada keberangkatan tersedia.<button onclick="go(0)">Perbarui</button></section>';
    return;
  }
  $("panel").innerHTML = '<section><h2>Cari keberangkatan</h2><label>Rute<select id=route onchange="setDates()">'.concat([...new Set(state.trips.map((t) => t.route))].map((r) => opt(r, r)).join(""), '</select></label><label>Tanggal berangkat<select id=date onchange="search()"></select></label></section><div id=results></div>');
  setDates();
}
function setDates() {
  $("date").innerHTML = [
    ...new Set(
      state.trips.filter((x) => x.route === $("route").value).map((x) => x.date)
    )
  ].map((d) => opt(d, dates(d))).join("");
  search();
}
function search() {
  $("results").innerHTML = state.trips.map(
    (t, i) => t.route === $("route").value && t.date === $("date").value ? "<section><div class=row><strong>".concat(t.time, " WITA</strong><em>").concat(t.free, " kursi</em></div><p>").concat(esc(t.boat), " · ").concat(money(t.price), " / dewasa<br>Bayi pangku · ").concat(money(Math.round(t.price / 10)), "</p><button ").concat(t.free ? "" : "disabled", ' onclick="choose(').concat(i, ')">').concat(t.free ? "Pilih jadwal" : "Penuh", "</button></section>") : ""
  ).join("");
}
function trip(t) {
  return "<h2>".concat(esc(t.route), "</h2>").concat(dates(t.date), " · ").concat(t.time, " WITA<br>").concat(esc(t.boat));
}
function choose(i) {
  const t = state.trips[i];
  v.innerHTML = "<section>".concat(trip(t), "<hr><label>Jumlah penumpang termasuk bayi<select id=count>").concat(Array.from({ length: 6 }, (_, j) => opt(j + 1, j + 1)).join(""), "</select></label><p>Sampai hari ulang tahun kedua, bayi dipangku dengan tarif 10%. Mulai hari berikutnya berlaku tarif penuh dan satu kursi.</p><div id=names></div>").concat(state.demo ? "" : '<label>WhatsApp pemesan<input id=phone type=tel placeholder="08…" maxlength=13></label>', '<hr><p id=summary></p><strong id=total></strong><p>Transfer bank · Unggah bukti dalam 15 menit setelah konfirmasi.</p><button id=confirm onclick="book(').concat(i, ')">Konfirmasi pesanan</button><button class=alt onclick="go(0)">Kembali</button></section>');
  const recalc = () => {
    let total = 0, count = 0, complete = true;
    for (const row of $("names").children) {
      const hint = row.querySelector("small");
      try {
        const f = fare(row.querySelector(".birth").value, t.date, t.price);
        hint.textContent = (f.lap ? "Pangku · 10%" : "Satu kursi · 100%") + " · " + money(f.price);
        total += f.price;
        if (!f.lap) count++;
      } catch (e) {
        complete = false;
        hint.textContent = "Isi tanggal lahir yang valid";
      }
    }
    $("summary").textContent = !complete ? "Usia dihitung saat keberangkatan." : !count ? "Tambahkan pendamping yang memakai kursi." : count > t.free ? "Hanya tersisa " + t.free + " kursi." : $("count").value + " penumpang · " + count + " kursi · " + (+$("count").value - count) + " bayi dipangku";
    $("total").textContent = complete ? "Total " + money(total) : "Total belum dihitung";
    $("confirm").disabled = !complete || !count || count > t.free;
  };
  const change = () => {
    let n = +$("count").value;
    while ($("names").children.length > n) $("names").lastChild.remove();
    while ($("names").children.length < n)
      $("names").insertAdjacentHTML(
        "beforeend",
        "<div class=pax><label>Nama penumpang ".concat(1 + $("names").children.length, '<input class=person maxlength=64></label><label>Tanggal lahir<input type=date class=birth max="').concat(t.date, '"></label><small></small></div>')
      );
    recalc();
  };
  $("count").onchange = change;
  $("names").oninput = recalc;
  $("names").onchange = recalc;
  change();
  scrollTo(0, 0);
}
function book(i) {
  task(() => {
    var _a;
    tab = 1;
    const t = state.trips[i];
    return refresh("book", {
      key: t.key,
      quote: JSON.stringify([t.date, t.time, t.route, t.boat, t.price]),
      names: Array.from(document.querySelectorAll(".person"), (x) => x.value),
      births: Array.from(document.querySelectorAll(".birth"), (x) => x.value),
      phone: (_a = $("phone")) == null ? void 0 : _a.value.trim(),
      method: "Transfer"
    });
  });
}
function breakdown(b) {
  return "<p>".concat(b.names.length, " penumpang · ").concat(seatsOf(b), " kursi</p>") + b.names.map((name, j) => {
    var _a;
    const f = ((_a = b.fares) == null ? void 0 : _a[j]) || { lap: false, price: b.price };
    return "<div class=paxline><span>".concat(esc(name), "<br><small>").concat(f.lap ? "Pangku · 10%" : "Kursi · 100%", "</small></span><b>").concat(money(f.price), "</b></div>");
  }).join("");
}
function printTicket(i) {
  const b = state.orders[i];
  if (!b || b.status !== "Tiket aktif" || b.start <= Date.now() + offset) {
    toast("Tiket tidak aktif. Perbarui daftar.");
    return;
  }
  const qr = $("q" + i);
  $("sheet").innerHTML = "<article><div class=row><b>SUNDAY TICKETING</b><b>".concat(state.demo ? "LATIHAN" : "SIMULASI", "</b></div><hr><h2>E-Tiket · #").concat(b.id.slice(0, 8), "</h2>").concat(trip(b), "<hr>").concat(breakdown(b), "<hr><div class=row><b>Total dibayar</b><strong>").concat(money(b.total), '</strong></div><center><canvas id=paperQR width="').concat(qr.width, '" height="').concat(qr.height, '"></canvas><code>').concat(b.ticket, "</code><p>Tunjukkan kode ini sebelum jam keberangkatan.<br>Satu kode berlaku untuk seluruh rombongan.</p></center></article>");
  $("paperQR").getContext("2d").drawImage(qr, 0, 0);
  document.body.classList.add("printingTicket");
  printReport();
}
function orderBody(b, i, admin) {
  if (pending(b) && !admin)
    return '<p>Sisa waktu <b data-end="'.concat(b.until, '"></b></p>').concat(state.demo ? "Latihan transfer bank · Gunakan gambar contoh" : "<p>Transfer sesuai total ke rekening berikut</p><b>" + esc(b.bank) + "</b>", '<label>Foto bukti transfer (maks. 8 MB)<input type=file accept="image/*" id=f').concat(i, '></label><button onclick="upload(').concat(i, ")\">Kirim bukti transfer</button><details><summary>Batalkan pesanan</summary><button class=red onclick=\"act('cancel',").concat(i, ')">Saya belum membayar, batalkan</button></details>');
  if (b.status === "Diperiksa" && !admin)
    return "<p>Bukti diterima. Tunggu pemeriksaan admin sebelum berangkat.</p>";
  if (admin && ["Diperiksa", "Perlu tindak lanjut"].includes(b.status))
    return "<div id=proof".concat(i, "></div><label>Catatan atau alasan penolakan<input id=r").concat(i, " maxlength=160></label>").concat(b.status === "Diperiksa" ? "".concat(state.demo ? "" : "<label>Referensi mutasi bank<input id=ref" + i + "></label>", "<label><input type=checkbox id=c").concat(i, "> Dana sesuai</label><button onclick=\"act('approve',").concat(i, ")\">Setujui</button><button class=red onclick=\"act('reject',").concat(i, ')">Tolak</button>') : "<p>Keberangkatan telah lewat. Cek mutasi dan selesaikan pengembalian di luar aplikasi bila diperlukan.</p><button onclick=\"act('resolve',".concat(i, ",true)\">Catat dana sudah dikembalikan</button><button class=alt onclick=\"act('resolve',").concat(i, ',false)">Catat dana tidak masuk</button>'));
  if (b.status === "Tiket aktif")
    return "<canvas id=q".concat(i, "></canvas><code>").concat(b.ticket, '</code><p>Satu tiket untuk seluruh rombongan. Tunjukkan sebelum keberangkatan.</p><button onclick="printTicket(').concat(i, ')">Cetak e-tiket</button>');
  return "";
}
function orders(admin) {
  $("panel").innerHTML = (admin ? '<section><details id=scanner ontoggle="if(!this.open)stopScan()"><summary>Periksa tiket penumpang</summary><video id=video playsinline muted hidden></video><button onclick="scanCamera()">Pindai dengan kamera</button><label>Atau pilih foto QR<input type=file accept="image/*" onchange="scanImage(this)"></label></details><input id=code placeholder="Kode tiket" oninput="verifyCode()"><div id=match></div><button onclick="use()">Gunakan tiket</button></section>' : "") + "<div class=row><h2>".concat(admin ? "Daftar pesanan" : "Pesanan saya", '</h2><button style="width:auto;margin:0 0 10px" class=alt onclick="go(').concat(tab, ')">Perbarui</button></div>') + (state.orders.map(
    (b, i) => "<section><div class=row><small>#".concat(b.id.slice(0, 8), " ").concat(admin ? esc(b.owner) : "", '</small><em class="').concat(b.paidAt ? "ok" : "", '">').concat(b.status, "</em></div><hr>").concat(trip(b)).concat(breakdown(b), "<p> ").concat(admin && b.phone ? " · " + esc(b.phone) : "", "</p><b>").concat(money(b.total), " · ").concat(b.method, "</b>").concat(b.reason ? "<p>Catatan — " + esc(b.reason) + "</p>" : "").concat(orderBody(b, i, admin), "</section>")
  ).join("") || "<section>Belum ada pesanan.</section>");
  state.orders.forEach((b, i) => {
    if ($("proof" + i)) {
      const box = $("proof" + i);
      box.closest("section").querySelector("button").disabled = true;
      const open = document.createElement("button");
      open.textContent = "Lihat bukti transfer";
      open.className = "alt";
      open.onclick = () => {
        open.remove();
        showProof(b, i);
      };
      box.appendChild(open);
    }
    if (!$("q" + i)) return;
    let q = new QR(3, 1);
    q.addData(b.ticket);
    q.make();
    let c = $("q" + i);
    c.width = c.height = (q.moduleCount + 8) * 6;
    let g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "black";
    for (let y = 0; y < q.moduleCount; y++)
      for (let x = 0; x < q.moduleCount; x++)
        if (q.isDark(y, x)) g.fillRect(24 + x * 6, 24 + y * 6, 6, 6);
  });
  tick();
}
async function showProof(b, i) {
  const box = $("proof" + i), button = box.closest("section").querySelector("button");
  button.disabled = true;
  try {
    const pic = local ? b.pic : (await api("image", { id: b.id, rev: b.rev })).pic;
    const img = new Image();
    img.alt = "Bukti pembayaran";
    img.src = pic;
    if (img.decode) await img.decode();
    else
      await new Promise((ok, no) => {
        img.onload = ok;
        img.onerror = no;
      });
    box.innerHTML = "";
    box.appendChild(img);
    button.disabled = false;
  } catch (e) {
    box.textContent = "Bukti tidak dapat dibuka. Perbarui daftar.";
  }
}
function act(a, i, refunded) {
  const b = state.orders[i];
  task(
    () => {
      var _a, _b, _c;
      return refresh(a, {
        id: b.id,
        rev: b.rev,
        reason: (_a = $("r" + i)) == null ? void 0 : _a.value,
        ref: (_b = $("ref" + i)) == null ? void 0 : _b.value.trim(),
        paid: (_c = $("c" + i)) == null ? void 0 : _c.checked,
        refunded
      });
    }
  );
}
function upload(i) {
  task(async () => {
    const b = state.orders[i], file = $("f" + i).files[0];
    check(file && file.size <= 8e6, "Pilih gambar maksimal 8 MB");
    const img = await createImageBitmap(file), c = document.createElement("canvas"), s = Math.min(1, 1100 / Math.max(img.width, img.height));
    c.width = img.width * s;
    c.height = img.height * s;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close();
    await refresh("proof", {
      id: b.id,
      rev: b.rev,
      pic: c.toDataURL("image/jpeg", 0.77)
    });
  });
}
function tick() {
  document.querySelectorAll("[data-end]").forEach((el) => {
    let s = Math.ceil((+el.dataset.end - Date.now() - offset) / 1e3);
    el.textContent = s > 0 ? Math.floor(s / 60) + "m " + s % 60 + "s" : "Habis · Perbarui pesanan";
    if (s <= 0)
      el.closest("section").querySelectorAll("button,input").forEach((x) => x.disabled = true);
  });
}
function verifyCode() {
  const b = state.orders.find(
    (x) => x.ticket && x.ticket === $("code").value.trim()
  );
  $("match").textContent = b ? [b.route, b.date, b.time, b.boat, b.names.join(", ")].join(" · ") : "Kode belum cocok dengan daftar aktif";
}
function use() {
  task(async () => {
    const code = $("code").value.trim();
    check(
      state.orders.some((x) => x.ticket === code && code),
      "Kode tidak berlaku atau sudah dipakai"
    );
    await refresh("use", { code });
    toast("Check-in berhasil");
  });
}
function stopScan() {
  camera == null ? void 0 : camera.getTracks().forEach((t) => t.stop());
  camera = null;
  if ($("video")) {
    $("video").srcObject = null;
    $("video").hidden = true;
  }
}
function readQR(img, w, h) {
  const c = document.createElement("canvas"), s = Math.min(1, 900 / Math.max(w, h));
  c.width = w * s;
  c.height = h * s;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const r = jsQR(
    ctx.getImageData(0, 0, c.width, c.height).data,
    c.width,
    c.height
  );
  if (!r) return false;
  $("code").value = r.data;
  verifyCode();
  stopScan();
  return true;
}
function scanImage(input) {
  task(async () => {
    const file = input.files[0];
    check(file && file.size <= 8e6, "Pilih gambar QR maksimal 8 MB");
    const img = await createImageBitmap(file);
    try {
      check(readQR(img, img.width, img.height), "QR tidak terbaca");
    } finally {
      img.close();
    }
  });
}
async function scanCamera() {
  const video = $("video");
  stopScan();
  try {
    let frame2 = function() {
      if (camera !== stream) return;
      if (video.videoWidth && readQR(video, video.videoWidth, video.videoHeight))
        return;
      setTimeout(frame2, 300);
    };
    var frame = frame2;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" }
    });
    if (!video.isConnected || !$("scanner").open) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    camera = stream;
    video.hidden = false;
    video.srcObject = stream;
    await video.play();
    frame2();
  } catch (e) {
    stopScan();
    toast("Kamera tidak tersedia. Pilih foto QR atau masukkan kode.");
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopScan();
});
function fleetPanel() {
  $("panel").innerHTML = '<section><h2>Armada</h2><p>OFF menghentikan penjualan baru. Pesanan yang sudah masuk tetap berlaku.</p><button onclick="boatForm()">Tambah armada</button></section>' + state.fleet.map((f, i) => {
    const count = state.trips.filter((t) => t.boatId === f.id).length;
    return "<section><div class=row><h2>".concat(esc(f.name), '</h2><em class="').concat(f.enabled ? "ok" : "", '">').concat(f.enabled ? "ON" : "OFF", "</em></div>").concat(f.capacity, " kursi · ").concat(count, ' jadwal mendatang<button onclick="toggleBoat(').concat(i, ')">').concat(f.enabled ? "Matikan" : "Aktifkan", ' armada</button><button class=alt onclick="boatForm(').concat(i, ')">Edit armada dan kursi</button>').concat(count ? "<p>Hapus atau pindahkan jadwal dahulu untuk menghapus armada.</p>" : '<details><summary>Hapus armada</summary><button class=red onclick="deleteBoat('.concat(i, ')">Konfirmasi hapus armada</button></details>'), "</section>");
  }).join("");
}
function boatForm(i = -1) {
  const f = state.fleet[i];
  $("panel").innerHTML = "<section><h2>".concat(f ? "Edit" : "Tambah", ' armada</h2><label>Nama speedboat<input id=vname maxlength=45 value="').concat(esc((f == null ? void 0 : f.name) || ""), '"></label><label>Kapasitas kursi<input id=maxseat type=number min=1 max=500 value="').concat((f == null ? void 0 : f.capacity) || "", '"></label><p>Jadwal dengan kuota penuh mengikuti kapasitas baru. Kuota yang lebih kecil tetap berlaku hingga batas kapasitas baru.</p><button onclick="saveBoat(').concat(i, ')">Simpan armada</button><button class=alt onclick="fleetPanel()">Batal</button></section>');
  scrollTo(0, 0);
}
function saveBoat(i) {
  task(
    () => {
      var _a;
      return refresh(i < 0 ? "addBoat" : "editBoat", {
        id: (_a = state.fleet[i]) == null ? void 0 : _a.id,
        name: $("vname").value,
        capacity: +$("maxseat").value
      });
    }
  );
}
function toggleBoat(i) {
  const f = state.fleet[i];
  task(() => refresh("toggleBoat", { id: f.id, enabled: !f.enabled }));
}
function deleteBoat(i) {
  task(() => refresh("deleteBoat", { id: state.fleet[i].id }));
}
function schedule() {
  $("panel").innerHTML = '<section><h2>Jadwal keberangkatan</h2><button onclick="tripForm()">Tambah keberangkatan</button></section>' + state.trips.map(
    (t, i) => "<section>".concat(trip(t)).concat(t.off ? " <em>OFF</em>" : "", "<p>").concat(money(t.price), " · Tersisa ").concat(t.free, " dari ").concat(t.capacity, ' kursi</p><button class=alt onclick="tripForm(').concat(i, ')">Edit jadwal dan kuota</button><button class=alt onclick="manifestFor(').concat(i, ')">Manifest penumpang</button>').concat(t.free === t.capacity ? '<details><summary>Hapus jadwal</summary><button class=red onclick="removeTrip('.concat(i, ')">Konfirmasi hapus</button></details>') : "<p>Pesanan aktif mengunci rute, waktu dan armada.</p>", "</section>")
  ).join("");
}
function manifestFor(i) {
  const key = state.trips[i].key;
  task(async () => {
    tab = 2;
    await refresh();
    $("kind").selectedIndex = 2;
    $("ship").value = key;
    drawReport();
  });
}
function tripForm(i = -1) {
  const t = state.trips[i], lock = t && t.free < t.capacity ? "disabled" : "";
  const boats = state.fleet.filter((f) => f.enabled || f.id === (t == null ? void 0 : t.boatId));
  if (!boats.length) {
    $("panel").innerHTML = '<section>Tambahkan atau aktifkan armada terlebih dahulu.<button onclick="go(3)">Kelola armada</button></section>';
    return;
  }
  const parts = (t == null ? void 0 : t.route.split(" → ")) || ["", ""];
  $("panel").innerHTML = "<section><h2>".concat(t ? "Edit jadwal" : "Tambah keberangkatan", "</h2><label>Armada<select id=boat ").concat(lock, ">").concat(boats.map((f) => opt(f.id, f.name + " · " + f.capacity + " kursi")).join(""), "</select></label><label>Asal<input id=from maxlength=45 ").concat(lock, ' value="').concat(esc((t == null ? void 0 : t.from) || parts[0]), '"></label><label>Tujuan<input id=to maxlength=45 ').concat(lock, ' value="').concat(esc((t == null ? void 0 : t.to) || parts[1]), '"></label><label>Tanggal<input type=date id=date ').concat(lock, ' min="').concat(day(state.now), '" value="').concat((t == null ? void 0 : t.date) || "", '"></label><label>Jam WITA<input type=time id=time ').concat(lock, ' value="').concat((t == null ? void 0 : t.time) || "", '"></label><label>Tarif dewasa (Rp)<input type=number id=price value="').concat((t == null ? void 0 : t.price) || "", '"></label><label>Kuota kursi dijual<input type=number id=capacity min=1></label><button class=alt onclick="resetQuota()">Gunakan kapasitas armada</button><p>Perubahan harga hanya berlaku untuk pesanan baru.</p><button onclick="saveTrip(').concat(i, ')">Simpan jadwal</button><button class=alt onclick="schedule()">Batal</button></section>');
  if (t) $("boat").value = t.boatId;
  $("boat").onchange = resetQuota;
  resetQuota();
  if (t) $("capacity").value = t.capacity;
  scrollTo(0, 0);
}
function resetQuota() {
  const n = state.fleet.find((f) => f.id === $("boat").value).capacity;
  $("capacity").max = n;
  $("capacity").value = n;
}
function saveTrip(i) {
  var _a;
  const p = { key: (_a = state.trips[i]) == null ? void 0 : _a.key, boatId: $("boat").value };
  for (const k of ["from", "to", "date", "time", "price", "capacity"])
    p[k] = ["price", "capacity"].includes(k) ? Number($(k).value) : $(k).value;
  task(() => refresh(i < 0 ? "schedule" : "editTrip", p));
}
function removeTrip(i) {
  task(() => refresh("remove", { key: state.trips[i].key }));
}
function accounts() {
  $("panel").innerHTML = state.users.map(
    (u, i) => "<section><h2>".concat(esc(u.name), "</h2><small>").concat(u.blocked ? "Diblokir" : "Aktif", '</small><details><summary>Ubah akses</summary><p>Pemblokiran mengakhiri sesi pengguna. Periksa tiket aktif sebelum memblokir.</p><button class=alt onclick="toggleUser(').concat(i, ')">').concat(u.blocked ? "Aktifkan kembali" : "Blokir akun", "</button></details></section>")
  ).join("") || "<section>Belum ada pengguna terdaftar.</section>";
}
function toggleUser(i) {
  const u = state.users[i];
  task(() => refresh("block", { name: u.name, blocked: !u.blocked }));
}
function reports() {
  const trips = new Map(
    [...state.orders.filter((x) => x.paidAt), ...state.trips].map((t) => [
      t.key,
      t
    ])
  );
  $("panel").innerHTML = '<section class=hideprint><label>Jenis laporan<select id=kind onchange="drawReport()"><option>Penjualan harian</option><option>Penjualan bulanan</option><option>Manifest</option></select></label><input type=date id=d value="'.concat(day(state.now), '" onchange="drawReport()"><input type=month id=m value="').concat(day(state.now).slice(0, 7), '" onchange="drawReport()"><select id=ship onchange="drawReport()">').concat([...trips.values()].map((t) => opt(t.key, [t.date, t.time, t.boat, t.route].join(" · "))).join(""), "</select></section><section id=report></section>");
  drawReport();
}
function drawReport() {
  var _a;
  const k = $("kind").selectedIndex;
  ["d", "m", "ship"].forEach(
    (s, i) => $(s).style.display = i === k ? "block" : "none"
  );
  const val = $(["d", "m", "ship"][k]).value, manifest = k === 2;
  const rows = state.orders.filter(
    (x) => x.paidAt && val && (manifest ? x.key === val : day(x.paidAt).startsWith(val))
  );
  const title = $("kind").value + " · " + (manifest ? ((_a = $("ship").selectedOptions[0]) == null ? void 0 : _a.textContent) || "Belum ada jadwal" : val);
  reportRows = manifest ? [
    ["Nama", "Tempat", "Booking", "Status"],
    ...rows.flatMap(
      (x) => x.names.map((n, j) => {
        var _a2, _b;
        return [
          n,
          ((_b = (_a2 = x.fares) == null ? void 0 : _a2[j]) == null ? void 0 : _b.lap) ? "Pangku" : "Kursi",
          x.id.slice(0, 8),
          x.status
        ];
      })
    )
  ] : [
    ["Booking", "Metode", "Total (Rp)"],
    ...rows.map((x) => [x.id.slice(0, 8), x.method, x.total])
  ];
  $("report").innerHTML = "<small>SUNDAY TICKETING ".concat(state.demo ? "· LATIHAN" : "· SIMULASI", "</small><h2>").concat(esc(title), "</h2><strong>").concat(manifest ? reportRows.length - 1 + " penumpang · " + rows.reduce((sum, x) => sum + seatsOf(x), 0) + " kursi · " + rows.reduce((sum, x) => sum + x.names.length - seatsOf(x), 0) + " pangku" : money(rows.reduce((s, x) => s + x.total, 0)), "</strong><p>").concat(manifest ? "Hanya penumpang dengan tiket terbit" : "Berdasarkan waktu verifikasi WITA", "</p><table>").concat(reportRows.map((r, i) => "<tr>" + r.map((x) => i ? "<td>" + esc(x) + "</td>" : "<th>" + esc(x) + "</th>").join("") + "</tr>").join(""), "</table>").concat(rows.length ? '<button onclick="downloadCSV()">Simpan CSV</button><button class=alt onclick="printReport()">' + (manifest ? "Cetak manifest" : "Cetak atau simpan PDF") + "</button>" : "<p>Tidak ada transaksi.</p>");
  reportRows.unshift([title]);
}
function csvText() {
  return "\uFEFF" + reportRows.map(
    (r) => r.map((v2) => {
      const s = String(v2);
      return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
    }).join(",")
  ).join("\r\n");
}
function downloadCSV() {
  if (navigator.userAgent.includes("SundayAPK/")) {
    location.href = "sunday://csv";
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csvText()], { type: "text/csv" }));
  a.download = "Sunday.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
}
function printReport() {
  if ($("report")) document.body.classList.remove("printingTicket");
  if (navigator.userAgent.includes("SundayAPK/"))
    location.href = "sunday://print";
  else window.print();
}
setInterval(tick, 1e3);
login();
