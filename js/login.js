import {
  auth, db, doc, getDoc, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
} from "./fb.js";

const form = document.getElementById("loginForm");
const btn = document.getElementById("btnLogin");
const alertBox = document.getElementById("alertBox");
let submitting = false;

function showAlert(msg, type = "danger") {
  alertBox.className = `alert alert-${type} py-2 small`;
  alertBox.textContent = msg;
}

function pesanError(code) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau password salah.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/network-request-failed":
      return "Gagal terhubung ke server. Periksa koneksi internet.";
    default:
      return "Gagal masuk (" + code + ").";
  }
}

/** Pastikan akun punya profil aktif di Firestore sebelum masuk dashboard. */
async function cekProfil(user) {
  const snap = await getDoc(doc(db, "users", user.uid));
  if (!snap.exists() || snap.data().aktif !== true) {
    await signOut(auth);
    throw new Error("Akun belum terdaftar sebagai pengurus atau sedang dinonaktifkan. Hubungi admin.");
  }
}

// Jika sudah login, langsung ke dashboard
onAuthStateChanged(auth, async (user) => {
  if (!user || submitting) return;
  try {
    await cekProfil(user);
    location.replace("dashboard.html");
  } catch (e) {
    showAlert(e.message);
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || !password) return showAlert("Email dan password wajib diisi.");

  submitting = true;
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm"></span> Memproses…`;
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await cekProfil(cred.user);
    location.replace("dashboard.html");
  } catch (err) {
    showAlert(err.code ? pesanError(err.code) : err.message);
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-box-arrow-in-right"></i> Masuk`;
    submitting = false;
  }
});

document.getElementById("lupaPassword").addEventListener("click", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  if (!email) return showAlert("Isi kolom email terlebih dahulu, lalu klik 'Lupa password?'.", "warning");
  try {
    await sendPasswordResetEmail(auth, email);
    showAlert("Jika email terdaftar, tautan reset password telah dikirim. Periksa kotak masuk/spam.", "success");
  } catch (err) {
    showAlert(pesanError(err.code));
  }
});
