// Komponen UI dashboard: toast, modal form, dialog konfirmasi, input gambar.
import { esc } from "./utils.js";

export function toast(message, type = "success") {
  const box = document.getElementById("toastBox");
  const el = document.createElement("div");
  el.className = `toast align-items-center text-bg-${type} border-0`;
  el.setAttribute("role", "alert");
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div>
    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  box.appendChild(el);
  el.addEventListener("hidden.bs.toast", () => el.remove());
  new bootstrap.Toast(el, { delay: 3500 }).show();
}

export function errorToast(err) {
  console.error(err);
  const msg = err?.code === "permission-denied"
    ? "Akses ditolak. Anda tidak memiliki izin untuk aksi ini."
    : err?.message || String(err);
  toast(msg, "danger");
}

const modalEl = () => document.getElementById("formModal");
let currentSubmit = null;

/**
 * Buka modal form.
 * @param {object} o
 * @param {string} o.title
 * @param {string} o.body  HTML isi form (pastikan nilai sudah di-escape)
 * @param {"sm"|"lg"|"xl"} [o.size]
 * @param {(form: HTMLFormElement) => Promise<boolean|void>} o.onSubmit  kembalikan false untuk menahan modal tetap terbuka
 */
export function openForm({ title, body, size = "", onSubmit, onShown }) {
  const m = modalEl();
  m.querySelector(".modal-dialog").className = `modal-dialog modal-dialog-scrollable${size ? " modal-" + size : ""}`;
  document.getElementById("formModalTitle").textContent = title;
  document.getElementById("formModalBody").innerHTML = body;
  const form = document.getElementById("formModalForm");
  form.classList.remove("was-validated");
  currentSubmit = onSubmit;
  bindImagePreviews(form);
  const inst = bootstrap.Modal.getOrCreateInstance(m);
  if (onShown) m.addEventListener("shown.bs.modal", () => onShown(form), { once: true });
  inst.show();
  return form;
}

export function closeForm() {
  bootstrap.Modal.getOrCreateInstance(modalEl()).hide();
}

document.getElementById("formModalForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }
  const btn = document.getElementById("formModalSave");
  btn.disabled = true;
  const old = btn.innerHTML;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm"></span> Menyimpan…`;
  try {
    const keep = await currentSubmit?.(form);
    if (keep !== false) closeForm();
  } catch (err) {
    errorToast(err);
  } finally {
    btn.disabled = false;
    btn.innerHTML = old;
  }
});

export function confirmDialog(message) {
  return new Promise((resolve) => {
    const m = document.getElementById("confirmModal");
    document.getElementById("confirmText").textContent = message;
    const inst = bootstrap.Modal.getOrCreateInstance(m);
    let ok = false;
    const yes = document.getElementById("confirmYes");
    const onYes = () => { ok = true; inst.hide(); };
    yes.addEventListener("click", onYes, { once: true });
    m.addEventListener("hidden.bs.modal", () => {
      yes.removeEventListener("click", onYes);
      resolve(ok);
    }, { once: true });
    inst.show();
  });
}

/**
 * Field input path gambar lokal + pratinjau.
 * Gambar disalin manual ke folder assets/img/ lalu path-nya diisi di sini.
 */
export function imageField(name, label, value = "", hint = "assets/img/...") {
  return `
    <div class="mb-3">
      <label class="form-label">${esc(label)}</label>
      <input type="text" class="form-control" name="${esc(name)}" value="${esc(value)}" placeholder="${esc(hint)}" data-preview>
      <div class="form-text">Salin file gambar ke folder <code>assets/img/</code>, lalu tulis path-nya, mis. <code>${esc(hint)}</code></div>
      <img class="img-preview mt-2 ${value ? "" : "d-none"}" src="${esc(value)}" alt="Pratinjau">
    </div>`;
}

function bindImagePreviews(root) {
  root.querySelectorAll("input[data-preview]").forEach((input) => {
    const preview = input.parentElement.querySelector(".img-preview");
    if (!preview) return;
    preview.onerror = () => preview.classList.add("d-none");
    preview.onload = () => preview.classList.remove("d-none");
    input.addEventListener("input", () => {
      const v = input.value.trim();
      if (v) preview.src = v; else preview.classList.add("d-none");
    });
  });
}

export function loading(el) {
  el.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-success"></div></div>`;
}
