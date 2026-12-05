// Halaman pencatatan keuangan, dipakai bersama oleh Kas, Jimpitan/Iuran, dan Arisan.
//
// Setiap transaksi disimpan di koleksi `transaksi`, dan saldo agregatnya di
// dokumen `ringkasan/{jenis}` (total masuk/keluar + per bulan). Landing page
// hanya membaca `ringkasan`, sehingga rincian transaksi tetap privat.
import {
  db, collection, doc, getDocs, query, where, writeBatch, increment, serverTimestamp,
} from "../fb.js";
import { JENIS_KEUANGAN, esc, rupiah, tanggal, todayStr, bulanPanjang } from "../utils.js";
import { openForm, confirmDialog, toast, errorToast } from "../ui.js";

/**
 * Hitung perubahan ringkasan dari daftar efek {tipe, nominal, tanggal, sign}.
 * Hasilnya objek bertingkat berisi increment() yang aman digabung dengan merge.
 */
function ringkasanDelta(effects) {
  const total = { masuk: 0, keluar: 0 };
  const bulanan = {};
  for (const { tipe, nominal, tanggal: tgl, sign } of effects) {
    const v = sign * nominal;
    const key = String(tgl).slice(0, 7);
    total[tipe] += v;
    bulanan[key] ??= { masuk: 0, keluar: 0 };
    bulanan[key][tipe] += v;
  }
  const out = { updatedAt: serverTimestamp() };
  for (const t of ["masuk", "keluar"]) if (total[t]) out[t] = increment(total[t]);
  const bln = {};
  for (const [k, v] of Object.entries(bulanan)) {
    const m = {};
    for (const t of ["masuk", "keluar"]) if (v[t]) m[t] = increment(v[t]);
    if (Object.keys(m).length) bln[k] = m;
  }
  // Penting: jangan kirim map kosong, karena merge dengan {} akan menimpa data bulanan.
  if (Object.keys(bln).length) out.bulanan = bln;
  return out;
}

/** Susun ulang ringkasan dari seluruh transaksi (untuk memperbaiki jika saldo tidak sinkron). */
function ringkasanPenuh(rows) {
  const out = { masuk: 0, keluar: 0, bulanan: {}, updatedAt: serverTimestamp() };
  for (const r of rows) {
    const v = Number(r.nominal) || 0;
    const key = String(r.tanggal).slice(0, 7);
    out[r.tipe] += v;
    out.bulanan[key] ??= { masuk: 0, keluar: 0 };
    out.bulanan[key][r.tipe] += v;
  }
  return out;
}

export async function render({ el, profile, param: jenis }) {
  const info = JENIS_KEUANGAN[jenis];
  let rows = [];
  let filterBulan = todayStr().slice(0, 7); // "" = semua

  el.innerHTML = `
    <div class="row" id="trxSummary"></div>
    <div class="card card-outline card-${info.color}">
      <div class="card-header d-flex flex-wrap gap-2 align-items-center">
        <h3 class="card-title me-auto mb-0"><i class="bi ${info.icon}"></i> Transaksi ${esc(info.label)}</h3>
        <div class="d-flex gap-2 align-items-center">
          <input type="month" class="form-control form-control-sm" id="trxBulan" value="${filterBulan}" style="width:auto">
          <div class="form-check form-switch mb-0 text-nowrap">
            <input class="form-check-input" type="checkbox" id="trxSemua">
            <label class="form-check-label small" for="trxSemua">Semua</label>
          </div>
          <button class="btn btn-sm btn-outline-secondary" id="trxCsv" title="Unduh CSV"><i class="bi bi-download"></i></button>
          ${profile.role === "admin" ? `<button class="btn btn-sm btn-outline-warning" id="trxSync" title="Hitung ulang saldo dari seluruh transaksi"><i class="bi bi-arrow-repeat"></i></button>` : ""}
          <button class="btn btn-sm btn-success" id="trxAdd"><i class="bi bi-plus-lg"></i> Tambah</button>
        </div>
      </div>
      <div class="card-body p-0">
        <div class="table-responsive">
          <table class="table table-hover table-striped mb-0">
            <thead><tr>
              <th>Tanggal</th><th>Keterangan</th><th class="text-end">Masuk</th><th class="text-end">Keluar</th>
              <th class="d-none d-md-table-cell">Dicatat oleh</th><th class="text-end" style="width:100px">Aksi</th>
            </tr></thead>
            <tbody id="trxBody"></tbody>
            <tfoot id="trxFoot" class="fw-bold"></tfoot>
          </table>
        </div>
      </div>
    </div>`;

  const body = el.querySelector("#trxBody");
  const foot = el.querySelector("#trxFoot");
  const bulanInput = el.querySelector("#trxBulan");
  const semua = el.querySelector("#trxSemua");

  async function load() {
    body.innerHTML = `<tr><td colspan="6" class="text-center py-4"><div class="spinner-border spinner-border-sm"></div></td></tr>`;
    const snap = await getDocs(query(collection(db, "transaksi"), where("jenis", "==", jenis)));
    rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    draw();
  }

  function visibleRows() {
    return filterBulan ? rows.filter((r) => String(r.tanggal).startsWith(filterBulan)) : rows;
  }

  function draw() {
    // Ringkasan keseluruhan (dihitung dari seluruh transaksi)
    const all = rows.reduce((a, r) => (a[r.tipe] += Number(r.nominal) || 0, a), { masuk: 0, keluar: 0 });
    const list = visibleRows();
    const per = list.reduce((a, r) => (a[r.tipe] += Number(r.nominal) || 0, a), { masuk: 0, keluar: 0 });
    const periode = filterBulan ? bulanPanjang(filterBulan) : "Semua periode";

    el.querySelector("#trxSummary").innerHTML = [
      { t: "Saldo Saat Ini", v: all.masuk - all.keluar, c: info.color, i: "bi-wallet2" },
      { t: `Masuk · ${periode}`, v: per.masuk, c: "success", i: "bi-arrow-down-circle" },
      { t: `Keluar · ${periode}`, v: per.keluar, c: "danger", i: "bi-arrow-up-circle" },
    ].map((x) => `
      <div class="col-md-4">
        <div class="info-box">
          <span class="info-box-icon text-bg-${x.c} shadow-sm"><i class="bi ${x.i}"></i></span>
          <div class="info-box-content">
            <span class="info-box-text">${esc(x.t)}</span>
            <span class="info-box-number">${rupiah(x.v)}</span>
          </div>
        </div>
      </div>`).join("");

    body.innerHTML = list.length ? list.map((r) => `
      <tr>
        <td class="text-nowrap">${esc(tanggal(r.tanggal))}</td>
        <td>${esc(r.keterangan)}</td>
        <td class="text-end text-success">${r.tipe === "masuk" ? rupiah(r.nominal) : ""}</td>
        <td class="text-end text-danger">${r.tipe === "keluar" ? rupiah(r.nominal) : ""}</td>
        <td class="d-none d-md-table-cell small text-secondary">${esc(r.dibuatNama || "-")}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-primary" data-edit="${esc(r.id)}" title="Ubah"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" data-del="${esc(r.id)}" title="Hapus"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join("")
      : `<tr><td colspan="6" class="text-center text-secondary py-4">Belum ada transaksi pada periode ini.</td></tr>`;

    foot.innerHTML = list.length ? `
      <tr><td colspan="2" class="text-end">Total ${esc(periode)}</td>
        <td class="text-end text-success">${rupiah(per.masuk)}</td>
        <td class="text-end text-danger">${rupiah(per.keluar)}</td>
        <td colspan="2" class="text-end">Selisih ${rupiah(per.masuk - per.keluar)}</td></tr>` : "";
  }

  function form(r = {}) {
    const isEdit = !!r.id;
    openForm({
      title: `${isEdit ? "Ubah" : "Tambah"} Transaksi ${info.label}`,
      body: `
        <div class="mb-3">
          <label class="form-label">Jenis Transaksi</label>
          <div class="btn-group w-100" role="group">
            <input type="radio" class="btn-check" name="tipe" id="tipeMasuk" value="masuk" ${r.tipe !== "keluar" ? "checked" : ""}>
            <label class="btn btn-outline-success" for="tipeMasuk"><i class="bi bi-arrow-down-circle"></i> Uang Masuk</label>
            <input type="radio" class="btn-check" name="tipe" id="tipeKeluar" value="keluar" ${r.tipe === "keluar" ? "checked" : ""}>
            <label class="btn btn-outline-danger" for="tipeKeluar"><i class="bi bi-arrow-up-circle"></i> Uang Keluar</label>
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Tanggal</label>
          <input type="date" class="form-control" name="tanggal" value="${esc(r.tanggal || todayStr())}" required>
        </div>
        <div class="mb-3">
          <label class="form-label">Nominal (Rp)</label>
          <input type="number" class="form-control" name="nominal" min="1" step="1" value="${esc(r.nominal ?? "")}" required>
          <div class="invalid-feedback">Nominal harus lebih dari 0.</div>
        </div>
        <div class="mb-3">
          <label class="form-label">Keterangan</label>
          <input type="text" class="form-control" name="keterangan" maxlength="200" value="${esc(r.keterangan || "")}"
            placeholder="${jenis === "jimpitan" ? "mis. Iuran Blok A bulan Desember" : jenis === "arisan" ? "mis. Setoran arisan Bu Siti / Pemenang putaran 5" : "mis. Pembelian lampu jalan"}" required>
        </div>`,
      onSubmit: async (f) => {
        const data = {
          tipe: f.tipe.value,
          tanggal: f.tanggal.value,
          nominal: Math.round(Number(f.nominal.value)),
          keterangan: f.keterangan.value.trim(),
        };
        if (!(data.nominal > 0)) throw new Error("Nominal tidak valid.");

        const batch = writeBatch(db);
        const ref = isEdit ? doc(db, "transaksi", r.id) : doc(collection(db, "transaksi"));
        const effects = [{ ...data, sign: 1 }];
        if (isEdit) {
          effects.push({ tipe: r.tipe, nominal: Number(r.nominal) || 0, tanggal: r.tanggal, sign: -1 });
          batch.update(ref, { ...data, diubahOleh: profile.uid, updatedAt: serverTimestamp() });
        } else {
          batch.set(ref, {
            ...data, jenis, dibuatOleh: profile.uid, dibuatNama: profile.nama || profile.email,
            createdAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, "ringkasan", jenis), ringkasanDelta(effects), { merge: true });
        await batch.commit();
        toast(isEdit ? "Transaksi diperbarui." : "Transaksi ditambahkan.");
        await load();
      },
    });
  }

  el.querySelector("#trxAdd").addEventListener("click", () => form());
  bulanInput.addEventListener("change", () => {
    if (!semua.checked) { filterBulan = bulanInput.value; draw(); }
  });
  semua.addEventListener("change", () => {
    bulanInput.disabled = semua.checked;
    filterBulan = semua.checked ? "" : bulanInput.value;
    draw();
  });
  el.querySelector("#trxCsv").addEventListener("click", () => {
    const list = visibleRows();
    const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    const csv = ["Tanggal,Keterangan,Masuk,Keluar,Dicatat oleh"]
      .concat(list.map((r) => [r.tanggal, q(r.keterangan), r.tipe === "masuk" ? r.nominal : "", r.tipe === "keluar" ? r.nominal : "", q(r.dibuatNama)].join(",")))
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
    a.download = `${jenis}-${filterBulan || "semua"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  el.querySelector("#trxSync")?.addEventListener("click", async () => {
    if (!(await confirmDialog(`Hitung ulang saldo ${info.label} dari seluruh transaksi yang tercatat?`))) return;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "ringkasan", jenis), ringkasanPenuh(rows));
      await batch.commit();
      toast("Saldo berhasil dihitung ulang.");
    } catch (err) {
      errorToast(err);
    }
  });

  body.addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-edit]");
    const dl = e.target.closest("[data-del]");
    if (ed) form(rows.find((r) => r.id === ed.dataset.edit));
    if (dl) {
      const r = rows.find((x) => x.id === dl.dataset.del);
      if (!(await confirmDialog(`Hapus transaksi "${r.keterangan}" sebesar ${rupiah(r.nominal)}?`))) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, "transaksi", r.id));
        batch.set(doc(db, "ringkasan", jenis),
          ringkasanDelta([{ tipe: r.tipe, nominal: Number(r.nominal) || 0, tanggal: r.tanggal, sign: -1 }]),
          { merge: true });
        await batch.commit();
        toast("Transaksi dihapus.");
        await load();
      } catch (err) {
        errorToast(err);
      }
    }
  });

  await load();
}
