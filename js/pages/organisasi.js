// Struktur organisasi / pengurus (koleksi organisasi).
import { db, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, serverTimestamp } from "../fb.js";
import { esc, img } from "../utils.js";
import { openForm, confirmDialog, toast, errorToast, imageField } from "../ui.js";

const JABATAN = ["Ketua RT", "Wakil Ketua", "Sekretaris", "Bendahara", "Seksi Keamanan", "Seksi Kebersihan",
  "Seksi Sosial", "Seksi Kerohanian", "Seksi Humas", "Seksi Pemuda"];

export async function render({ el }) {
  let rows = [];

  el.innerHTML = `
    <div class="card card-success card-outline">
      <div class="card-header d-flex align-items-center">
        <h3 class="card-title me-auto mb-0">Daftar Pengurus</h3>
        <button class="btn btn-sm btn-success" id="orgAdd"><i class="bi bi-plus-lg"></i> Tambah Pengurus</button>
      </div>
      <div class="card-body p-0">
        <div class="table-responsive">
          <table class="table table-hover mb-0">
            <thead><tr><th style="width:70px">Urutan</th><th style="width:80px">Foto</th><th>Nama</th><th>Jabatan</th><th class="text-end">Aksi</th></tr></thead>
            <tbody id="orgBody"></tbody>
          </table>
        </div>
      </div>
      <div class="card-footer small text-secondary">Urutan menentukan posisi tampil di website (angka kecil tampil lebih dulu).</div>
    </div>`;

  const body = el.querySelector("#orgBody");

  async function load() {
    const snap = await getDocs(collection(db, "organisasi"));
    rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
    body.innerHTML = rows.length ? rows.map((r) => `
      <tr>
        <td>${esc(r.urutan ?? "-")}</td>
        <td><img src="${img(r.foto, "assets/img/avatar.svg")}" class="thumb round" alt=""></td>
        <td class="fw-semibold">${esc(r.nama)}</td>
        <td>${esc(r.jabatan)}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-primary" data-edit="${esc(r.id)}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" data-del="${esc(r.id)}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join("")
      : `<tr><td colspan="5" class="text-center text-secondary py-4">Belum ada data pengurus.</td></tr>`;
  }

  function form(r = {}) {
    openForm({
      title: r.id ? "Ubah Pengurus" : "Tambah Pengurus",
      body: `
        <div class="mb-3">
          <label class="form-label">Nama</label>
          <input type="text" class="form-control" name="nama" value="${esc(r.nama || "")}" required>
        </div>
        <div class="mb-3">
          <label class="form-label">Jabatan</label>
          <input type="text" class="form-control" name="jabatan" list="jabatanList" value="${esc(r.jabatan || "")}" required>
          <datalist id="jabatanList">${JABATAN.map((j) => `<option value="${esc(j)}">`).join("")}</datalist>
        </div>
        <div class="mb-3">
          <label class="form-label">Urutan Tampil</label>
          <input type="number" class="form-control" name="urutan" min="1" value="${esc(r.urutan ?? rows.length + 1)}" required>
        </div>
        ${imageField("foto", "Foto", r.foto || "", "assets/img/pengurus/ketua.jpg")}`,
      onSubmit: async (f) => {
        const data = {
          nama: f.nama.value.trim(),
          jabatan: f.jabatan.value.trim(),
          urutan: Number(f.urutan.value) || 99,
          foto: f.foto.value.trim(),
          updatedAt: serverTimestamp(),
        };
        if (r.id) await updateDoc(doc(db, "organisasi", r.id), data);
        else await addDoc(collection(db, "organisasi"), data);
        toast("Data pengurus disimpan.");
        await load();
      },
    });
  }

  el.querySelector("#orgAdd").addEventListener("click", () => form());
  body.addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-edit]");
    const dl = e.target.closest("[data-del]");
    if (ed) form(rows.find((r) => r.id === ed.dataset.edit));
    if (dl) {
      const r = rows.find((x) => x.id === dl.dataset.del);
      if (!(await confirmDialog(`Hapus ${r.nama} (${r.jabatan}) dari struktur pengurus?`))) return;
      try {
        await deleteDoc(doc(db, "organisasi", r.id));
        toast("Pengurus dihapus.");
        await load();
      } catch (err) {
        errorToast(err);
      }
    }
  });

  await load();
}
