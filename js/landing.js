import { db, doc, getDoc, getDocs, collection, query, where } from "./fb.js";
import {
  esc, nl2br, img, rupiah, tanggal, bulanSingkat, lastMonths, hitungSaldo, JENIS_KEUANGAN,
} from "./utils.js";

const DEFAULT_SETTINGS = {
  nama: "Perumahan Griya Sidomulyo Asri",
  singkatan: "GSA",
  tagline: "Hunian nyaman, asri, dan guyub rukun.",
  deskripsi: "Informasi perumahan belum diisi. Silakan login sebagai admin untuk mengubah konten ini.",
  alamat: "-",
  telepon: "-",
  email: "-",
  visi: "-",
  misi: "-",
  logo: "assets/img/logo.svg",
  heroImage: "",
  fasilitas: [],
  galeri: [],
  mapsEmbed: "",
};

const BULAN3 = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const KEU_STYLE = {
  kas: { bg: "linear-gradient(135deg,#1a8754,#34c38f)", bar: "#1a8754" },
  jimpitan: { bg: "linear-gradient(135deg,#e9a23b,#f6c76f)", bar: "#e9a23b" },
  arisan: { bg: "linear-gradient(135deg,#3b82f6,#7aa8ff)", bar: "#3b82f6" },
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
window.gsaReady = true;

// ====================================================================
//  Efek UI umum
// ====================================================================
document.getElementById("tahun").textContent = new Date().getFullYear();

const nav = document.getElementById("mainNav");
const toTop = document.getElementById("toTop");
const onScroll = () => {
  nav.classList.toggle("scrolled", window.scrollY > 40);
  toTop.classList.toggle("show", window.scrollY > 600);
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Tutup menu mobile setelah link diklik
document.querySelectorAll("#navMenu .nav-link").forEach((a) =>
  a.addEventListener("click", () => {
    const menu = document.getElementById("navMenu");
    if (menu.classList.contains("show")) bootstrap.Collapse.getOrCreateInstance(menu).hide();
  })
);

// Tandai menu aktif sesuai section yang sedang dilihat
const navLinks = [...document.querySelectorAll('#navMenu .nav-link[href^="#"]')];
const spy = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("section[id]").forEach((s) => spy.observe(s));

// Animasi muncul saat scroll
const revealer = "IntersectionObserver" in window && !reduceMotion
  ? new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); obs.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" })
  : null;

function reveal(root = document) {
  root.querySelectorAll(".reveal:not(.in)").forEach((el, i) => {
    if (!revealer) return el.classList.add("in");
    el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
    revealer.observe(el);
  });
}
reveal();

// Angka statistik di hero (dengan animasi hitung)
function setStat(name, value, format = (v) => v.toLocaleString("id-ID")) {
  const el = document.querySelector(`[data-stat="${name}"]`);
  if (!el) return;
  if (reduceMotion || !value) { el.textContent = format(value); return; }
  const start = performance.now();
  const dur = 1200;
  const step = (now) => {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = format(Math.round(value * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function emptyState(icon, text) {
  return `<div class="col-12"><div class="empty-state"><i class="bi ${icon}"></i>${esc(text)}</div></div>`;
}

// ====================================================================
//  Profil perumahan
// ====================================================================
function fasilitasIcon(name) {
  const n = name.toLowerCase();
  const map = [
    [/masjid|mushola|musholla|musala|surau/, "bi-moon-stars"],
    [/gereja/, "bi-plus-square"],
    [/taman|hijau|pohon|ruang terbuka/, "bi-tree"],
    [/bermain|playground|anak/, "bi-balloon"],
    [/pos|kamling|satpam|keamanan|security|cctv|portal|gerbang|one gate/, "bi-shield-check"],
    [/lapangan|olahraga|sport|futsal|badminton|bulu tangkis|voli/, "bi-dribbble"],
    [/kolam|renang/, "bi-water"],
    [/balai|aula|gedung|serbaguna/, "bi-building"],
    [/jalan|paving|aspal|akses/, "bi-signpost-split"],
    [/air|pdam|sumur/, "bi-droplet"],
    [/listrik|pln|lampu|penerangan/, "bi-lightbulb"],
    [/sampah|kebersihan|bank sampah/, "bi-recycle"],
    [/sekolah|paud|tk|pendidikan/, "bi-mortarboard"],
    [/kesehatan|posyandu|klinik|puskesmas/, "bi-heart-pulse"],
    [/parkir|garasi/, "bi-p-circle"],
    [/warung|toko|pasar|minimarket|kantin/, "bi-shop"],
    [/internet|wifi|fiber/, "bi-wifi"],
    [/drainase|saluran|got/, "bi-water"],
  ];
  return (map.find(([re]) => re.test(n)) || [null, "bi-check2-circle"])[1];
}

async function loadSettings() {
  let s = { ...DEFAULT_SETTINGS };
  try {
    const snap = await getDoc(doc(db, "settings", "landing"));
    if (snap.exists()) s = { ...s, ...snap.data() };
  } catch (e) {
    console.error(e);
  }

  document.querySelectorAll("[data-bind]").forEach((el) => {
    el.textContent = s[el.dataset.bind] || "-";
  });
  document.querySelectorAll("[data-bind-html]").forEach((el) => {
    el.innerHTML = nl2br(s[el.dataset.bindHtml] || "-");
  });
  document.title = s.nama;

  if (s.logo) {
    document.getElementById("navLogo").src = s.logo;
    document.getElementById("footLogo").src = s.logo;
  }

  const hero = document.querySelector(".hero");
  if (s.heroImage) {
    hero.style.setProperty("--hero-img", `url("${encodeURI(s.heroImage)}")`);
    hero.classList.add("has-image");
  }

  // Gambar di bagian "Tentang": pakai galeri pertama, atau banner
  const galeri = Array.isArray(s.galeri) ? s.galeri.filter(Boolean) : [];
  const aboutSrc = galeri[0] || s.heroImage;
  if (aboutSrc) document.getElementById("aboutImg").src = aboutSrc;

  // Misi: satu poin per baris -> daftar
  const misi = String(s.misi || "").split("\n").map((x) => x.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean);
  document.getElementById("misiList").innerHTML = misi.length > 1
    ? `<ul class="misi-list">${misi.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>`
    : nl2br(misi[0] || "-");

  // Fasilitas
  const fas = Array.isArray(s.fasilitas) ? s.fasilitas.filter(Boolean) : [];
  if (!fas.length) {
    document.getElementById("fasilitasWrap").classList.add("d-none");
  } else {
    document.getElementById("fasilitasList").innerHTML = fas.map((f) => `
      <div class="col-6 col-md-4 col-lg-3 reveal">
        <div class="fas-card"><div class="fas-icon"><i class="bi ${fasilitasIcon(f)}"></i></div><span>${esc(f)}</span></div>
      </div>`).join("");
  }

  // Kontak
  const tel = String(s.telepon || "").replace(/[^\d+]/g, "");
  if (tel.length >= 8) {
    const wa = tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? "62" + tel.slice(1) : tel;
    const a = document.getElementById("telLink");
    a.href = `https://wa.me/${wa}`;
    a.target = "_blank";
    a.rel = "noopener";
  }
  if (s.email && s.email.includes("@")) document.getElementById("mailLink").href = `mailto:${s.email}`;

  // Galeri
  const galEl = document.getElementById("galeriList");
  if (!galeri.length) {
    document.getElementById("galeri").classList.add("d-none");
    document.querySelector('#navMenu a[href="#galeri"]')?.parentElement.classList.add("d-none");
  } else {
    const shape = (i) => (i % 7 === 0 ? " tall" : i % 7 === 4 ? " wide" : "");
    galEl.innerHTML = galeri.map((g, i) => `
      <div class="g-item reveal${galeri.length > 3 ? shape(i) : ""}" data-src="${img(g)}">
        <img src="${img(g)}" alt="Galeri kegiatan warga" loading="lazy">
      </div>`).join("");
    galEl.addEventListener("click", (e) => {
      const t = e.target.closest("[data-src]");
      if (!t) return;
      document.getElementById("galeriModalImg").src = t.dataset.src;
      bootstrap.Modal.getOrCreateInstance("#galeriModal").show();
    });
  }

  // Google Maps (hanya izinkan URL embed Google Maps)
  if (s.mapsEmbed && /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(s.mapsEmbed)) {
    document.getElementById("mapsBox").innerHTML =
      `<iframe src="${esc(s.mapsEmbed)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen title="Peta lokasi"></iframe>`;
  }

  reveal();
}

// ====================================================================
//  Pengurus
// ====================================================================
async function loadPengurus() {
  const el = document.getElementById("pengurusList");
  try {
    const snap = await getDocs(collection(db, "organisasi"));
    const list = snap.docs.map((d) => d.data()).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
    setStat("pengurus", list.length);
    if (!list.length) {
      el.innerHTML = emptyState("bi-people", "Struktur pengurus belum diisi.");
      return;
    }
    const isKetua = (p) => /ketua/i.test(p.jabatan || "") && !/wakil/i.test(p.jabatan || "");
    const ketua = list.filter(isKetua);
    const lainnya = list.filter((p) => !isKetua(p));
    const card = (p, lead = false) => `
      <div class="${lead ? "col-sm-8 col-md-5 col-lg-4" : "col-6 col-md-4 col-lg-3"} reveal">
        <div class="org-card${lead ? " lead" : ""}">
          <div class="org-photo"><img src="${img(p.foto, "assets/img/avatar.svg")}" alt="${esc(p.nama)}" loading="lazy"></div>
          <h5 class="org-name${lead ? "" : " fs-6"}">${esc(p.nama)}</h5>
          <span class="org-role">${esc(p.jabatan)}</span>
        </div>
      </div>`;
    el.innerHTML = (ketua.length ? ketua.map((p) => card(p, true)).join("") + `<div class="w-100 m-0"></div>` : "")
      + lainnya.map((p) => card(p)).join("");
    reveal(el);
  } catch (e) {
    console.error(e);
    el.innerHTML = emptyState("bi-exclamation-circle", "Data pengurus belum dapat dimuat.");
  }
}

// ====================================================================
//  Keuangan
// ====================================================================
let chart;
async function loadKeuangan() {
  const cards = document.getElementById("saldoCards");
  const data = {};
  try {
    const snap = await getDocs(collection(db, "ringkasan"));
    snap.forEach((d) => (data[d.id] = d.data()));
  } catch (e) {
    console.error(e);
  }

  let total = 0;
  cards.innerHTML = Object.entries(JENIS_KEUANGAN).map(([key, j]) => {
    const { masuk, keluar, saldo } = hitungSaldo(data[key]);
    total += saldo;
    return `
      <div class="col-md-4 reveal">
        <div class="saldo-card">
          <div class="d-flex align-items-center gap-3 mb-2">
            <div class="saldo-icon" style="background:${KEU_STYLE[key].bg}"><i class="bi ${j.icon}"></i></div>
            <div class="saldo-label">Saldo ${esc(j.label)}</div>
          </div>
          <div class="saldo-value">${rupiah(saldo)}</div>
          <div class="saldo-flow">
            <span class="in"><i class="bi bi-arrow-down-left-circle-fill"></i> ${rupiah(masuk)}</span>
            <span class="out"><i class="bi bi-arrow-up-right-circle-fill"></i> ${rupiah(keluar)}</span>
          </div>
        </div>
      </div>`;
  }).join("");
  setStat("saldo", total, rupiah);
  reveal(cards);

  const tabs = document.getElementById("chartTabs");
  tabs.innerHTML = Object.entries(JENIS_KEUANGAN).map(([key, j], i) =>
    `<button type="button" class="${i === 0 ? "active" : ""}" data-jenis="${key}">${esc(j.label)}</button>`
  ).join("");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-jenis]");
    if (!b) return;
    tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    drawChart(data[b.dataset.jenis], b.dataset.jenis);
  });
  drawChart(data.kas, "kas");
}

function drawChart(r, jenis) {
  const months = lastMonths(12);
  const bulanan = r?.bulanan || {};
  const masuk = months.map((m) => Number(bulanan[m]?.masuk) || 0);
  const keluar = months.map((m) => Number(bulanan[m]?.keluar) || 0);
  const ctx = document.getElementById("chartKeuangan");
  const grad = ctx.getContext("2d").createLinearGradient(0, 0, 0, 330);
  grad.addColorStop(0, KEU_STYLE[jenis].bar + "55");
  grad.addColorStop(1, KEU_STYLE[jenis].bar + "00");

  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    data: {
      labels: months.map(bulanSingkat),
      datasets: [
        {
          type: "line", label: "Masuk", data: masuk, order: 1,
          borderColor: KEU_STYLE[jenis].bar, backgroundColor: grad, fill: true, tension: .4,
          pointRadius: 4, pointBackgroundColor: "#fff", pointBorderWidth: 2, borderWidth: 3,
        },
        {
          type: "bar", label: "Keluar", data: keluar, order: 2,
          backgroundColor: "rgba(220,53,69,.75)", borderRadius: 8, barPercentage: .5,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, font: { family: "Plus Jakarta Sans", weight: 600 } } },
        tooltip: {
          padding: 12, cornerRadius: 10, titleFont: { family: "Plus Jakarta Sans" }, bodyFont: { family: "Plus Jakarta Sans" },
          callbacks: { label: (c) => ` ${c.dataset.label}: ${rupiah(c.raw)}` },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: "Plus Jakarta Sans" } } },
        y: {
          beginAtZero: true, border: { display: false }, grid: { color: "#eef1ef" },
          ticks: {
            font: { family: "Plus Jakarta Sans" },
            callback: (v) => (v >= 1e6 ? `Rp ${(v / 1e6).toLocaleString("id-ID")} jt` : v >= 1e3 ? `Rp ${(v / 1e3).toLocaleString("id-ID")} rb` : `Rp ${v}`),
          },
        },
      },
    },
  });
}

// ====================================================================
//  Berita
// ====================================================================
async function loadBerita() {
  const el = document.getElementById("beritaList");
  const more = document.getElementById("beritaMore");
  try {
    const snap = await getDocs(query(collection(db, "berita"), where("publish", "==", true)));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    setStat("berita", list.length);
    if (!list.length) {
      el.innerHTML = `<div class="row">${emptyState("bi-newspaper", "Belum ada berita.")}</div>`;
      return;
    }

    const excerpt = (b, n = 150) => b.ringkasan || (String(b.isi || "").length > n ? String(b.isi).slice(0, n) + "…" : b.isi || "");
    const [utama, ...sisa] = list;
    const samping = sisa.slice(0, 3);
    const grid = sisa.slice(3);
    let shown = 3;

    const featured = `
      <div class="row g-4">
        <div class="${samping.length ? "col-lg-7" : "col-12"} reveal">
          <article class="news-feature" data-idx="0">
            <img src="${img(utama.gambar)}" alt="">
            <div class="overlay">
              <span class="news-tag"><i class="bi bi-lightning-charge-fill"></i> Terbaru</span>
              <div class="small opacity-75 mb-1"><i class="bi bi-calendar3"></i> ${esc(tanggal(utama.tanggal))}</div>
              <h3>${esc(utama.judul)}</h3>
              <p class="opacity-75 mb-2 d-none d-md-block">${esc(excerpt(utama, 180))}</p>
              <span class="read-more text-white">Baca selengkapnya <i class="bi bi-arrow-right"></i></span>
            </div>
          </article>
        </div>
        ${samping.length ? `
        <div class="col-lg-5 d-flex flex-column gap-3">
          ${samping.map((b, i) => `
            <article class="news-item reveal" data-idx="${i + 1}">
              <img src="${img(b.gambar)}" alt="" loading="lazy">
              <div>
                <div class="news-date">${esc(tanggal(b.tanggal))}</div>
                <h6>${esc(b.judul)}</h6>
                <span class="read-more">Baca <i class="bi bi-arrow-right"></i></span>
              </div>
            </article>`).join("")}
        </div>` : ""}
      </div>
      <div class="row g-4 mt-1" id="beritaGrid"></div>`;
    el.innerHTML = featured;

    const gridEl = document.getElementById("beritaGrid");
    const renderGrid = () => {
      gridEl.innerHTML = grid.slice(0, shown).map((b, i) => `
        <div class="col-md-6 col-lg-4 reveal">
          <article class="news-card" data-idx="${i + 4}">
            <div class="thumb"><img src="${img(b.gambar)}" alt="" loading="lazy"></div>
            <div class="body">
              <div class="news-date mb-1"><i class="bi bi-calendar3"></i> ${esc(tanggal(b.tanggal))}</div>
              <h5>${esc(b.judul)}</h5>
              <p class="news-excerpt">${esc(excerpt(b))}</p>
              <span class="read-more">Baca selengkapnya <i class="bi bi-arrow-right"></i></span>
            </div>
          </article>
        </div>`).join("");
      more.classList.toggle("d-none", shown >= grid.length);
      reveal(gridEl);
    };
    renderGrid();
    reveal(el);
    more.onclick = () => { shown += 6; renderGrid(); };

    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-idx]");
      if (!c) return;
      const b = list[Number(c.dataset.idx)];
      document.getElementById("beritaModalTitle").textContent = b.judul;
      document.getElementById("beritaModalDate").textContent = tanggal(b.tanggal);
      document.getElementById("beritaModalImg").innerHTML = b.gambar ? `<img src="${img(b.gambar)}" alt="">` : "";
      document.getElementById("beritaModalBody").innerHTML = nl2br(b.isi);
      bootstrap.Modal.getOrCreateInstance("#beritaModal").show();
    });
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="row">${emptyState("bi-exclamation-circle", "Berita belum dapat dimuat.")}</div>`;
  }
}

// ====================================================================
//  Rapat
// ====================================================================
async function loadRapat() {
  const el = document.getElementById("rapatList");
  try {
    const snap = await getDocs(query(collection(db, "rapat"), where("publish", "==", true)));
    const list = snap.docs.map((d) => d.data())
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)))
      .slice(0, 12);
    setStat("rapat", snap.size);
    if (!list.length) {
      el.classList.remove("timeline");
      el.innerHTML = `<div class="row">${emptyState("bi-journal-text", "Belum ada notulen rapat.")}</div>`;
      return;
    }
    el.innerHTML = list.map((r, i) => {
      const [y, m, d] = String(r.tanggal).split("-").map(Number);
      return `
        <div class="tl-item reveal">
          <div class="tl-card">
            <button class="tl-head" type="button" data-bs-toggle="collapse" data-bs-target="#rapat${i}" aria-expanded="${i === 0}">
              <div class="tl-date"><div class="d">${d || "–"}</div><div class="m">${m ? BULAN3[m - 1] : ""} ${y ? String(y).slice(2) : ""}</div></div>
              <div>
                <div class="fw-bold">${esc(r.judul)}</div>
                <div class="small text-body-secondary">
                  <i class="bi bi-calendar3"></i> ${esc(tanggal(r.tanggal))}
                  ${r.tempat ? ` &nbsp;·&nbsp; <i class="bi bi-geo-alt"></i> ${esc(r.tempat)}` : ""}
                </div>
              </div>
              <i class="bi bi-chevron-down chev"></i>
            </button>
            <div id="rapat${i}" class="collapse${i === 0 ? " show" : ""}" data-bs-parent="#rapatList">
              <div class="tl-body">
                ${r.peserta ? `<p class="small mb-2"><i class="bi bi-people-fill text-success"></i> <strong>Peserta:</strong> ${esc(r.peserta)}</p>` : ""}
                <div class="notulen">${esc(r.notulen)}</div>
              </div>
            </div>
          </div>
        </div>`;
    }).join("");
    reveal(el);
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="row">${emptyState("bi-exclamation-circle", "Notulen belum dapat dimuat.")}</div>`;
  }
}

loadSettings();
loadPengurus();
loadKeuangan();
loadBerita();
loadRapat();
