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

document.getElementById("tahun").textContent = new Date().getFullYear();

// Tutup menu mobile setelah link diklik
document.querySelectorAll("#navMenu .nav-link").forEach((a) =>
  a.addEventListener("click", () => {
    const menu = document.getElementById("navMenu");
    if (menu.classList.contains("show")) bootstrap.Collapse.getOrCreateInstance(menu).hide();
  })
);

function showError(el, err) {
  console.error(err);
  el.innerHTML = `<div class="text-center text-secondary">Data belum dapat dimuat.</div>`;
}

// ---------------------------------------------------------------- Pengaturan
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
  if (s.logo) document.getElementById("navLogo").src = s.logo;
  if (s.heroImage) {
    document.querySelector(".hero").style.backgroundImage = `url("${encodeURI(s.heroImage)}")`;
  }

  const fas = Array.isArray(s.fasilitas) ? s.fasilitas : [];
  document.getElementById("fasilitasList").innerHTML = fas.length
    ? fas.map((f) => `<span class="badge rounded-pill text-bg-light border px-3 py-2"><i class="bi bi-check2-circle text-success me-1"></i>${esc(f)}</span>`).join("")
    : `<span class="text-secondary">-</span>`;

  const gal = Array.isArray(s.galeri) ? s.galeri.filter(Boolean) : [];
  const galEl = document.getElementById("galeriList");
  if (!gal.length) {
    document.getElementById("galeri").classList.add("d-none");
  } else {
    galEl.innerHTML = gal.map((g) => `
      <div class="col-6 col-md-4 col-lg-3 galeri-item">
        <img src="${img(g)}" alt="Galeri" loading="lazy" data-src="${img(g)}">
      </div>`).join("");
    galEl.addEventListener("click", (e) => {
      const t = e.target.closest("img[data-src]");
      if (!t) return;
      document.getElementById("galeriModalImg").src = t.dataset.src;
      bootstrap.Modal.getOrCreateInstance("#galeriModal").show();
    });
  }

  // Hanya izinkan embed Google Maps
  if (s.mapsEmbed && /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(s.mapsEmbed)) {
    const box = document.getElementById("mapsBox");
    box.innerHTML = `<iframe src="${esc(s.mapsEmbed)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="border:0" allowfullscreen></iframe>`;
    box.classList.remove("d-none");
  }
}

// ---------------------------------------------------------------- Pengurus
async function loadPengurus() {
  const el = document.getElementById("pengurusList");
  try {
    const snap = await getDocs(collection(db, "organisasi"));
    const list = snap.docs.map((d) => d.data()).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
    el.innerHTML = list.length
      ? list.map((p) => `
        <div class="col-6 col-md-4 col-lg-3">
          <div class="text-center pengurus-card">
            <img src="${img(p.foto, "assets/img/avatar.svg")}" alt="${esc(p.nama)}" loading="lazy">
            <h6 class="mt-3 mb-0 fw-bold">${esc(p.nama)}</h6>
            <div class="text-success small">${esc(p.jabatan)}</div>
          </div>
        </div>`).join("")
      : `<div class="text-center text-secondary">Struktur pengurus belum diisi.</div>`;
  } catch (e) {
    showError(el, e);
  }
}

// ---------------------------------------------------------------- Keuangan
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

  cards.innerHTML = Object.entries(JENIS_KEUANGAN).map(([key, j]) => {
    const { masuk, keluar, saldo } = hitungSaldo(data[key]);
    return `
      <div class="col-md-4">
        <div class="card border-0 shadow-sm saldo-card h-100" style="border-left-color: var(--bs-${j.color})">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <div class="text-secondary small text-uppercase">Saldo ${esc(j.label)}</div>
                <div class="saldo">${rupiah(saldo)}</div>
              </div>
              <i class="bi ${j.icon} fs-2 text-${j.color}"></i>
            </div>
            <hr>
            <div class="d-flex justify-content-between small">
              <span class="text-success"><i class="bi bi-arrow-down-circle"></i> Masuk ${rupiah(masuk)}</span>
              <span class="text-danger"><i class="bi bi-arrow-up-circle"></i> Keluar ${rupiah(keluar)}</span>
            </div>
          </div>
        </div>
      </div>`;
  }).join("");

  const tabs = document.getElementById("chartTabs");
  tabs.innerHTML = Object.entries(JENIS_KEUANGAN).map(([key, j], i) =>
    `<button type="button" class="btn btn-outline-success${i === 0 ? " active" : ""}" data-jenis="${key}">${esc(j.label)}</button>`
  ).join("");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-jenis]");
    if (!b) return;
    tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    drawChart(data[b.dataset.jenis]);
  });
  drawChart(data.kas);
}

function drawChart(r) {
  const months = lastMonths(12);
  const bulanan = r?.bulanan || {};
  const masuk = months.map((m) => Number(bulanan[m]?.masuk) || 0);
  const keluar = months.map((m) => Number(bulanan[m]?.keluar) || 0);
  if (chart) chart.destroy();
  chart = new Chart(document.getElementById("chartKeuangan"), {
    type: "bar",
    data: {
      labels: months.map(bulanSingkat),
      datasets: [
        { label: "Masuk", data: masuk, backgroundColor: "rgba(25,135,84,.75)", borderRadius: 4 },
        { label: "Keluar", data: keluar, backgroundColor: "rgba(220,53,69,.75)", borderRadius: 4 },
      ],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${rupiah(c.raw)}` } } },
      scales: { y: { beginAtZero: true, ticks: { callback: (v) => rupiah(v) } } },
    },
  });
}

// ---------------------------------------------------------------- Berita
async function loadBerita() {
  const el = document.getElementById("beritaList");
  const more = document.getElementById("beritaMore");
  try {
    const snap = await getDocs(query(collection(db, "berita"), where("publish", "==", true)));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    if (!list.length) {
      el.innerHTML = `<div class="text-center text-secondary">Belum ada berita.</div>`;
      return;
    }
    let shown = 6;
    const render = () => {
      el.innerHTML = list.slice(0, shown).map((b, i) => `
        <div class="col-md-6 col-lg-4">
          <div class="card h-100 border-0 shadow-sm berita-card" data-idx="${i}">
            <img src="${img(b.gambar)}" class="card-img-top" alt="" loading="lazy">
            <div class="card-body">
              <div class="small text-success mb-1"><i class="bi bi-calendar3"></i> ${esc(tanggal(b.tanggal))}</div>
              <h5 class="card-title">${esc(b.judul)}</h5>
              <p class="card-text text-secondary">${esc(b.ringkasan || String(b.isi || "").slice(0, 140))}</p>
            </div>
          </div>
        </div>`).join("");
      more.classList.toggle("d-none", shown >= list.length);
    };
    render();
    more.onclick = () => { shown += 6; render(); };
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-idx]");
      if (!c) return;
      const b = list[Number(c.dataset.idx)];
      document.getElementById("beritaModalTitle").textContent = b.judul;
      document.getElementById("beritaModalBody").innerHTML = `
        ${b.gambar ? `<img src="${img(b.gambar)}" class="img-fluid rounded mb-3" alt="">` : ""}
        <div class="small text-success mb-3"><i class="bi bi-calendar3"></i> ${esc(tanggal(b.tanggal))}</div>
        <div>${nl2br(b.isi)}</div>`;
      bootstrap.Modal.getOrCreateInstance("#beritaModal").show();
    });
  } catch (e) {
    showError(el, e);
  }
}

// ---------------------------------------------------------------- Rapat
async function loadRapat() {
  const el = document.getElementById("rapatList");
  try {
    const snap = await getDocs(query(collection(db, "rapat"), where("publish", "==", true)));
    const list = snap.docs.map((d) => d.data())
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)))
      .slice(0, 12);
    el.innerHTML = list.length
      ? list.map((r, i) => `
        <div class="accordion-item">
          <h2 class="accordion-header">
            <button class="accordion-button${i ? " collapsed" : ""}" type="button" data-bs-toggle="collapse" data-bs-target="#rapat${i}">
              <div>
                <div class="fw-semibold">${esc(r.judul)}</div>
                <div class="small text-secondary"><i class="bi bi-calendar3"></i> ${esc(tanggal(r.tanggal))}${r.tempat ? ` &middot; <i class="bi bi-geo-alt"></i> ${esc(r.tempat)}` : ""}</div>
              </div>
            </button>
          </h2>
          <div id="rapat${i}" class="accordion-collapse collapse${i ? "" : " show"}" data-bs-parent="#rapatList">
            <div class="accordion-body">
              ${r.peserta ? `<p class="small text-secondary"><strong>Peserta:</strong> ${esc(r.peserta)}</p>` : ""}
              <div class="notulen">${esc(r.notulen)}</div>
            </div>
          </div>
        </div>`).join("")
      : `<div class="text-center text-secondary">Belum ada notulen rapat.</div>`;
  } catch (e) {
    showError(el, e);
  }
}

loadSettings();
loadPengurus();
loadKeuangan();
loadBerita();
loadRapat();
