// Fungsi bantu yang dipakai bersama oleh landing page & dashboard.

export const JENIS_KEUANGAN = {
  kas: { label: "Kas", icon: "bi-safe", color: "primary" },
  jimpitan: { label: "Jimpitan / Iuran", icon: "bi-cash-coin", color: "success" },
  arisan: { label: "Arisan", icon: "bi-people", color: "warning" },
};

export const ROLES = {
  admin: "Administrator",
  kas: "Pencatat Kas",
  jimpitan: "Pencatat Jimpitan / Iuran",
  arisan: "Pencatat Arisan",
  sekretaris: "Sekretaris",
};

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Escape teks agar aman dimasukkan ke HTML (mencegah XSS). */
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function rupiah(n) {
  const v = Number(n) || 0;
  return (v < 0 ? "-Rp " : "Rp ") + Math.abs(v).toLocaleString("id-ID");
}

/** "2026-12-05" -> "5 Desember 2026" */
export function tanggal(str) {
  if (!str) return "-";
  const [y, m, d] = String(str).split("-").map(Number);
  if (!y || !m) return str;
  return `${d ? d + " " : ""}${BULAN[m - 1]} ${y}`;
}

/** "2026-12" -> "Des 2026" */
export function bulanSingkat(key) {
  const [y, m] = key.split("-").map(Number);
  return `${BULAN_SINGKAT[m - 1]} ${y}`;
}

export function bulanPanjang(key) {
  const [y, m] = key.split("-").map(Number);
  return `${BULAN[m - 1]} ${y}`;
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Daftar kunci bulan "YYYY-MM" untuk n bulan terakhir (termasuk bulan ini). */
export function lastMonths(n = 12) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** Teks multi-baris -> HTML aman dengan <br>. */
export function nl2br(text) {
  return esc(text).replace(/\n/g, "<br>");
}

/** Path gambar lokal; kosong -> placeholder. */
export function img(path, fallback = "assets/img/placeholder.svg") {
  return esc(path && String(path).trim() ? path.trim() : fallback);
}

/** Saldo, total masuk & keluar dari dokumen ringkasan. */
export function hitungSaldo(r) {
  const masuk = Number(r?.masuk) || 0;
  const keluar = Number(r?.keluar) || 0;
  return { masuk, keluar, saldo: masuk - keluar };
}
