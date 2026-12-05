import { db, collection, getDocs, query, where } from "../fb.js";
import { JENIS_KEUANGAN, ROLES, esc, rupiah, hitungSaldo, lastMonths, bulanSingkat } from "../utils.js";

export async function render({ el, profile }) {
  const role = profile.role;
  const jenisList = Object.keys(JENIS_KEUANGAN).filter((j) => role === "admin" || role === j);

  // Ringkasan keuangan bersifat publik (dibaca juga oleh landing page)
  const ringkasan = {};
  if (jenisList.length) {
    const snap = await getDocs(collection(db, "ringkasan"));
    snap.forEach((d) => (ringkasan[d.id] = d.data()));
  }

  // Statistik konten
  const stats = [];
  if (role === "admin") {
    const [b, o, r, u] = await Promise.all(["berita", "organisasi", "rapat", "users"].map((c) => getDocs(collection(db, c))));
    stats.push(
      { label: "Berita", value: b.size, icon: "bi-newspaper", color: "info", href: "#berita" },
      { label: "Pengurus", value: o.size, icon: "bi-diagram-3", color: "secondary", href: "#organisasi" },
      { label: "Notulen Rapat", value: r.size, icon: "bi-journal-text", color: "danger", href: "#rapat" },
      { label: "User", value: u.size, icon: "bi-person-gear", color: "dark", href: "#users" },
    );
  } else if (role === "sekretaris") {
    const r = await getDocs(collection(db, "rapat"));
    const pub = r.docs.filter((d) => d.data().publish).length;
    stats.push(
      { label: "Total Notulen", value: r.size, icon: "bi-journal-text", color: "info", href: "#rapat" },
      { label: "Dipublikasikan", value: pub, icon: "bi-globe", color: "success", href: "#rapat" },
      { label: "Draf", value: r.size - pub, icon: "bi-pencil-square", color: "warning", href: "#rapat" },
    );
  }

  el.innerHTML = `
    <div class="callout callout-success mb-4">
      <h5 class="mb-1">Halo, ${esc(profile.nama || profile.email)} 👋</h5>
      <p class="mb-0">Anda masuk sebagai <strong>${esc(ROLES[role] || role)}</strong>.</p>
    </div>

    ${jenisList.length ? `
    <div class="row">
      ${jenisList.map((j) => {
        const info = JENIS_KEUANGAN[j];
        const { masuk, keluar, saldo } = hitungSaldo(ringkasan[j]);
        return `
        <div class="col-lg-4 col-md-6">
          <div class="small-box text-bg-${info.color}">
            <div class="inner">
              <h3 class="fs-3">${rupiah(saldo)}</h3>
              <p class="mb-0">Saldo ${esc(info.label)}</p>
              <small>Masuk ${rupiah(masuk)} · Keluar ${rupiah(keluar)}</small>
            </div>
            <i class="small-box-icon bi ${info.icon}" style="font-size:4rem;opacity:.3"></i>
            <a href="#${j}" class="small-box-footer link-light link-underline-opacity-0 link-underline-opacity-50-hover">
              Kelola <i class="bi bi-arrow-right-circle"></i>
            </a>
          </div>
        </div>`;
      }).join("")}
    </div>

    <div class="card mb-4">
      <div class="card-header"><h3 class="card-title">Arus Masuk/Keluar 12 Bulan Terakhir</h3></div>
      <div class="card-body"><div class="chart-box"><canvas id="berandaChart"></canvas></div></div>
    </div>` : ""}

    ${stats.length ? `
    <div class="row">
      ${stats.map((s) => `
        <div class="col-lg-3 col-6">
          <div class="info-box">
            <span class="info-box-icon text-bg-${s.color} shadow-sm"><i class="bi ${s.icon}"></i></span>
            <div class="info-box-content">
              <span class="info-box-text">${esc(s.label)}</span>
              <span class="info-box-number">${s.value}</span>
              <a href="${s.href}" class="small">Lihat</a>
            </div>
          </div>
        </div>`).join("")}
    </div>` : ""}
  `;

  if (jenisList.length) {
    const months = lastMonths(12);
    const palette = { kas: "13,110,253", jimpitan: "25,135,84", arisan: "255,193,7" };
    const datasets = [];
    jenisList.forEach((j) => {
      const bln = ringkasan[j]?.bulanan || {};
      datasets.push({
        label: `${JENIS_KEUANGAN[j].label} (masuk)`,
        data: months.map((m) => Number(bln[m]?.masuk) || 0),
        backgroundColor: `rgba(${palette[j]},.8)`,
        stack: j,
      });
      datasets.push({
        label: `${JENIS_KEUANGAN[j].label} (keluar)`,
        data: months.map((m) => -(Number(bln[m]?.keluar) || 0)),
        backgroundColor: `rgba(${palette[j]},.35)`,
        stack: j,
      });
    });
    new Chart(document.getElementById("berandaChart"), {
      type: "bar",
      data: { labels: months.map(bulanSingkat), datasets },
      options: {
        maintainAspectRatio: false,
        plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${rupiah(Math.abs(c.raw))}` } } },
        scales: { y: { ticks: { callback: (v) => rupiah(v) } } },
      },
    });
  }
}
