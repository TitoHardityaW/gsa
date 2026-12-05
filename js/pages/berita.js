// Berita & pengumuman (koleksi berita).
import { db, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, serverTimestamp } from "../fb.js";
import { esc, img, tanggal, todayStr } from "../utils.js";
import { openForm, confirmDialog, toast, errorToast, imageField } from "../ui.js";

export async function render({ el, profile }) {
  let rows = [];

  el.innerHTML = `
    <div class="card card-success card-outline">
      <div class="card-header d-flex align-items-center">
        <h3 class="card-title me-auto mb-0">Daftar Berita</h3>
        <button class="btn btn-sm btn-success" id="brtAdd"><i class="bi bi-plus-lg"></i> Tulis Berita</button>
      </div>
      <div class="card-body p-0">
        <div class="table-responsive">
          <table class="table table-hover mb-0">
            <thead><tr><th style="width:80px">Gambar</th><th>Judul</th><th>Tanggal</th><th>Status</th><th class="text-end">Aksi</th></tr></thead>
            <tbody id="brtBody"></tbody>
          </table>
        </div>
      </div>
    </div>`;

  const body = el.querySelector("#brtBody");

  async function load() {
    const snap = await getDocs(collection(db, "berita"));
    rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    body.innerHTML = rows.length ? rows.map((r) => `
      <tr>
        <td><img src="${img(r.gambar)}" class="thumb" alt=""></td>
        <td><div class="fw-semibold">${esc(r.judul)}</div><div class="small text-secondary">${esc(r.ringkasan || "")}</div></td>
        <td class="text-nowrap">${esc(tanggal(r.tanggal))}</td>
        <td>${r.publish ? '<span class="badge text-bg-success">Tayang</span>' : '<span class="badge text-bg-secondary">Draf</span>'}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-primary" data-edit="${esc(r.id)}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" data-del="${esc(r.id)}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join("")
      : `<tr><td colspan="5" class="text-center text-secondary py-4">Belum ada berita.</td></tr>`;
  }

  function form(r = {}) {
    openForm({
      title: r.id ? "Ubah Berita" : "Tulis Berita",
      size: "lg",
      body: `
        <div class="mb-3">
          <label class="form-label">Judul</label>
          <input type="text" class="form-control" name="judul" maxlength="150" value="${esc(r.judul || "")}" required>
        </div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Tanggal</label>
            <input type="date" class="form-control" name="tanggal" value="${esc(r.tanggal || todayStr())}" required>
          </div>
          <div class="col-md-6 mb-3 d-flex align-items-end">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" name="publish" id="brtPublish" ${r.publish ?? true ? "checked" : ""}>
              <label class="form-check-label" for="brtPublish">Tayangkan di website</label>
            </div>
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Ringkasan</label>
          <input type="text" class="form-control" name="ringkasan" maxlength="200" value="${esc(r.ringkasan || "")}" placeholder="Satu kalimat singkat (opsional)">
        </div>
        <div class="mb-3">
          <label class="form-label">Isi Berita</label>
          <textarea class="form-control" name="isi" rows="10" required>${esc(r.isi || "")}</textarea>
        </div>
        ${imageField("gambar", "Gambar (opsional)", r.gambar || "", "assets/img/berita/kerja-bakti.jpg")}`,
      onSubmit: async (f) => {
        const data = {
          judul: f.judul.value.trim(),
          tanggal: f.tanggal.value,
          publish: f.publish.checked,
          ringkasan: f.ringkasan.value.trim(),
          isi: f.isi.value.trim(),
          gambar: f.gambar.value.trim(),
          updatedAt: serverTimestamp(),
        };
        if (r.id) await updateDoc(doc(db, "berita", r.id), data);
        else await addDoc(collection(db, "berita"), { ...data, dibuatOleh: profile.uid, createdAt: serverTimestamp() });
        toast("Berita disimpan.");
        await load();
      },
    });
  }

  el.querySelector("#brtAdd").addEventListener("click", () => form());
  body.addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-edit]");
    const dl = e.target.closest("[data-del]");
    if (ed) form(rows.find((r) => r.id === ed.dataset.edit));
    if (dl) {
      const r = rows.find((x) => x.id === dl.dataset.del);
      if (!(await confirmDialog(`Hapus berita "${r.judul}"?`))) return;
      try {
        await deleteDoc(doc(db, "berita", r.id));
        toast("Berita dihapus.");
        await load();
      } catch (err) {
        errorToast(err);
      }
    }
  });

  await load();
}
