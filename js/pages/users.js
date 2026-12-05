// Manajemen user pengurus (koleksi users + Firebase Authentication).
import {
  db, auth, collection, doc, getDocs, setDoc, updateDoc, serverTimestamp, createAccount, sendPasswordResetEmail,
} from "../fb.js";
import { esc, ROLES } from "../utils.js";
import { openForm, confirmDialog, toast, errorToast } from "../ui.js";

export async function render({ el, profile }) {
  let rows = [];

  el.innerHTML = `
    <div class="card card-success card-outline">
      <div class="card-header d-flex align-items-center">
        <h3 class="card-title me-auto mb-0">Akun Pengurus</h3>
        <button class="btn btn-sm btn-success" id="usrAdd"><i class="bi bi-person-plus"></i> Tambah User</button>
      </div>
      <div class="card-body p-0">
        <div class="table-responsive">
          <table class="table table-hover mb-0">
            <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th class="text-end">Aksi</th></tr></thead>
            <tbody id="usrBody"></tbody>
          </table>
        </div>
      </div>
      <div class="card-footer small text-secondary">
        Akun yang dinonaktifkan tidak bisa masuk ke dashboard. Untuk menghapus akun secara permanen,
        hapus juga dari Firebase Console &rarr; Authentication.
      </div>
    </div>`;

  const body = el.querySelector("#usrBody");

  async function load() {
    const snap = await getDocs(collection(db, "users"));
    rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
    body.innerHTML = rows.map((r) => `
      <tr>
        <td class="fw-semibold">${esc(r.nama)}${r.id === profile.uid ? ' <span class="badge text-bg-info">Anda</span>' : ""}</td>
        <td>${esc(r.email)}</td>
        <td>${esc(ROLES[r.role] || r.role)}</td>
        <td>${r.aktif ? '<span class="badge text-bg-success">Aktif</span>' : '<span class="badge text-bg-secondary">Nonaktif</span>'}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-secondary" data-reset="${esc(r.id)}" title="Kirim email reset password"><i class="bi bi-key"></i></button>
          <button class="btn btn-sm btn-outline-primary" data-edit="${esc(r.id)}" title="Ubah"><i class="bi bi-pencil"></i></button>
        </td>
      </tr>`).join("");
  }

  const roleOptions = (sel) => Object.entries(ROLES)
    .map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(v)}</option>`).join("");

  function formTambah() {
    openForm({
      title: "Tambah User",
      body: `
        <div class="mb-3"><label class="form-label">Nama</label>
          <input type="text" class="form-control" name="nama" required></div>
        <div class="mb-3"><label class="form-label">Email</label>
          <input type="email" class="form-control" name="email" required></div>
        <div class="mb-3"><label class="form-label">Password Awal</label>
          <input type="text" class="form-control" name="password" minlength="6" required>
          <div class="form-text">Minimal 6 karakter. Sarankan user menggantinya setelah login pertama.</div></div>
        <div class="mb-3"><label class="form-label">Role</label>
          <select class="form-select" name="role" required>${roleOptions("kas")}</select></div>`,
      onSubmit: async (f) => {
        const email = f.email.value.trim();
        let uid;
        try {
          uid = await createAccount(email, f.password.value);
        } catch (err) {
          if (err.code === "auth/email-already-in-use") throw new Error("Email sudah terdaftar.");
          if (err.code === "auth/weak-password") throw new Error("Password terlalu lemah (minimal 6 karakter).");
          throw err;
        }
        await setDoc(doc(db, "users", uid), {
          nama: f.nama.value.trim(),
          email,
          role: f.role.value,
          aktif: true,
          createdAt: serverTimestamp(),
        });
        toast("User berhasil dibuat.");
        await load();
      },
    });
  }

  function formUbah(r) {
    const self = r.id === profile.uid;
    openForm({
      title: "Ubah User",
      body: `
        <div class="mb-3"><label class="form-label">Nama</label>
          <input type="text" class="form-control" name="nama" value="${esc(r.nama)}" required></div>
        <div class="mb-3"><label class="form-label">Email</label>
          <input type="email" class="form-control" value="${esc(r.email)}" disabled></div>
        <div class="mb-3"><label class="form-label">Role</label>
          <select class="form-select" name="role" ${self ? "disabled" : ""}>${roleOptions(r.role)}</select>
          ${self ? '<div class="form-text">Anda tidak dapat mengubah role akun sendiri.</div>' : ""}</div>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" name="aktif" id="usrAktif" ${r.aktif ? "checked" : ""} ${self ? "disabled" : ""}>
          <label class="form-check-label" for="usrAktif">Akun aktif</label>
        </div>`,
      onSubmit: async (f) => {
        const data = { nama: f.nama.value.trim(), updatedAt: serverTimestamp() };
        if (!self) {
          data.role = f.role.value;
          data.aktif = f.aktif.checked;
        }
        await updateDoc(doc(db, "users", r.id), data);
        toast("User diperbarui.");
        await load();
      },
    });
  }

  el.querySelector("#usrAdd").addEventListener("click", formTambah);
  body.addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-edit]");
    const rs = e.target.closest("[data-reset]");
    if (ed) formUbah(rows.find((r) => r.id === ed.dataset.edit));
    if (rs) {
      const r = rows.find((x) => x.id === rs.dataset.reset);
      if (!(await confirmDialog(`Kirim email reset password ke ${r.email}?`))) return;
      try {
        await sendPasswordResetEmail(auth, r.email);
        toast("Email reset password terkirim.");
      } catch (err) {
        errorToast(err);
      }
    }
  });

  await load();
}
