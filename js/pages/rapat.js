// Notulen rapat bulanan (koleksi rapat) — dikelola sekretaris & admin.
import { db, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, serverTimestamp } from "../fb.js";
import { esc, tanggal, todayStr, bulanPanjang } from "../utils.js";
import { openForm, confirmDialog, toast, errorToast } from "../ui.js";

const TEMPLATE = `1. Pembukaan
2. Laporan keuangan
3. Pembahasan:
   -
4. Keputusan:
   -
5. Penutup`;

export async function render({ el, profile }) {
  let rows = [];

  el.innerHTML = `
    <div class="card card-success card-outline">
      <div class="card-header d-flex align-items-center">
        <h3 class="card-title me-auto mb-0">Notulen Rapat Bulanan</h3>
        <button class="btn btn-sm btn-success" id="rptAdd"><i class="bi bi-plus-lg"></i> Catat Rapat</button>
      </div>
      <div class="card-body" id="rptBody"></div>
    </div>`;

  const body = el.querySelector("#rptBody");

  async function load() {
    const snap = await getDocs(collection(db, "rapat"));
    rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    body.innerHTML = rows.length ? `
      <div class="accordion" id="rptAcc">
        ${rows.map((r, i) => `
        <div class="accordion-item">
          <h2 class="accordion-header">
            <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#rpt${i}">
              <span class="me-auto">
                <span class="fw-semibold">${esc(r.judul)}</span>
                <span class="small text-secondary d-block">${esc(tanggal(r.tanggal))}${r.tempat ? " · " + esc(r.tempat) : ""}</span>
              </span>
              ${r.publish ? '<span class="badge text-bg-success me-3">Tayang</span>' : '<span class="badge text-bg-secondary me-3">Draf</span>'}
            </button>
          </h2>
          <div id="rpt${i}" class="accordion-collapse collapse" data-bs-parent="#rptAcc">
            <div class="accordion-body">
              ${r.peserta ? `<p class="small"><strong>Peserta:</strong> ${esc(r.peserta)}</p>` : ""}
              <div class="text-pre">${esc(r.notulen)}</div>
              <div class="mt-3 text-end">
                <button class="btn btn-sm btn-outline-primary" data-edit="${esc(r.id)}"><i class="bi bi-pencil"></i> Ubah</button>
                <button class="btn btn-sm btn-outline-danger" data-del="${esc(r.id)}"><i class="bi bi-trash"></i> Hapus</button>
              </div>
            </div>
          </div>
        </div>`).join("")}
      </div>`
      : `<div class="text-center text-secondary py-4">Belum ada notulen rapat.</div>`;
  }

  function form(r = {}) {
    const tgl = r.tanggal || todayStr();
    openForm({
      title: r.id ? "Ubah Notulen" : "Catat Rapat",
      size: "lg",
      body: `
        <div class="mb-3">
          <label class="form-label">Judul Rapat</label>
          <input type="text" class="form-control" name="judul" maxlength="150"
            value="${esc(r.judul || "Rapat Bulanan " + bulanPanjang(tgl.slice(0, 7)))}" required>
        </div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Tanggal</label>
            <input type="date" class="form-control" name="tanggal" value="${esc(tgl)}" required>
          </div>
          <div class="col-md-6 mb-3">
            <label class="form-label">Tempat</label>
            <input type="text" class="form-control" name="tempat" value="${esc(r.tempat || "")}" placeholder="mis. Balai warga">
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Peserta / Kehadiran</label>
          <input type="text" class="form-control" name="peserta" value="${esc(r.peserta || "")}" placeholder="mis. Pengurus + 32 KK">
        </div>
        <div class="mb-3">
          <label class="form-label">Notulen / Hasil Rapat</label>
          <textarea class="form-control font-monospace" name="notulen" rows="14" required>${esc(r.notulen || TEMPLATE)}</textarea>
        </div>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" name="publish" id="rptPublish" ${r.publish ? "checked" : ""}>
          <label class="form-check-label" for="rptPublish">Tayangkan di website</label>
        </div>`,
      onSubmit: async (f) => {
        const data = {
          judul: f.judul.value.trim(),
          tanggal: f.tanggal.value,
          tempat: f.tempat.value.trim(),
          peserta: f.peserta.value.trim(),
          notulen: f.notulen.value.trim(),
          publish: f.publish.checked,
          diubahOleh: profile.uid,
          updatedAt: serverTimestamp(),
        };
        if (r.id) await updateDoc(doc(db, "rapat", r.id), data);
        else await addDoc(collection(db, "rapat"), { ...data, dibuatOleh: profile.uid, createdAt: serverTimestamp() });
        toast("Notulen disimpan.");
        await load();
      },
    });
  }

  el.querySelector("#rptAdd").addEventListener("click", () => form());
  body.addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-edit]");
    const dl = e.target.closest("[data-del]");
    if (ed) form(rows.find((r) => r.id === ed.dataset.edit));
    if (dl) {
      const r = rows.find((x) => x.id === dl.dataset.del);
      if (!(await confirmDialog(`Hapus notulen "${r.judul}"?`))) return;
      try {
        await deleteDoc(doc(db, "rapat", r.id));
        toast("Notulen dihapus.");
        await load();
      } catch (err) {
        errorToast(err);
      }
    }
  });

  await load();
}
