import {
  auth, db, doc, getDoc, onAuthStateChanged, signOut, sendPasswordResetEmail,
} from "./fb.js";
import { ROLES, esc } from "./utils.js";
import { toast, errorToast, loading } from "./ui.js";

// Daftar halaman: modul, judul, role yang boleh membuka
const ROUTES = {
  beranda: { module: "beranda", title: "Dashboard", roles: ["*"] },
  pengaturan: { module: "pengaturan", title: "Profil Perumahan", roles: ["admin"] },
  organisasi: { module: "organisasi", title: "Struktur Organisasi", roles: ["admin"] },
  berita: { module: "berita", title: "Berita", roles: ["admin"] },
  kas: { module: "transaksi", title: "Kas", roles: ["admin", "kas"], param: "kas" },
  jimpitan: { module: "transaksi", title: "Jimpitan / Iuran", roles: ["admin", "jimpitan"], param: "jimpitan" },
  arisan: { module: "transaksi", title: "Arisan", roles: ["admin", "arisan"], param: "arisan" },
  rapat: { module: "rapat", title: "Notulen Rapat", roles: ["admin", "sekretaris"] },
  users: { module: "users", title: "Manajemen User", roles: ["admin"] },
};

let profile = null;

function allowed(roles, role) {
  return roles.includes("*") || roles.includes(role);
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    location.replace("login.html");
    return;
  }
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (!snap.exists() || snap.data().aktif !== true) {
      await signOut(auth);
      return;
    }
    profile = { uid: user.uid, email: user.email, ...snap.data() };
    setupShell();
    route();
  } catch (e) {
    errorToast(e);
  } finally {
    document.getElementById("bootLoader")?.remove();
  }
});

function setupShell() {
  document.getElementById("userNama").textContent = profile.nama || profile.email;
  document.getElementById("userNama2").textContent = profile.nama || "-";
  document.getElementById("userEmail").textContent = profile.email;
  document.getElementById("userRole").textContent = ROLES[profile.role] || profile.role;

  document.querySelectorAll("#sideMenu [data-roles]").forEach((li) => {
    const roles = li.dataset.roles.split(",");
    li.classList.toggle("d-none", !allowed(roles, profile.role));
  });

  // Tutup sidebar di layar kecil setelah memilih menu
  document.getElementById("sideMenu").addEventListener("click", (e) => {
    if (e.target.closest("a.nav-link") && window.innerWidth < 992) {
      document.body.classList.remove("sidebar-open");
    }
  });

  document.getElementById("btnLogout").addEventListener("click", async (e) => {
    e.preventDefault();
    await signOut(auth);
  });

  document.getElementById("btnResetPw").addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      await sendPasswordResetEmail(auth, profile.email);
      toast(`Tautan ganti password telah dikirim ke ${profile.email}.`);
    } catch (err) {
      errorToast(err);
    }
  });
}

let renderToken = 0;
async function route() {
  const name = location.hash.slice(1) || "beranda";
  let r = ROUTES[name];
  if (!r || !allowed(r.roles, profile.role)) {
    if (name !== "beranda") toast("Halaman tidak tersedia untuk akun Anda.", "warning");
    location.hash = "#beranda";
    return;
  }

  document.getElementById("pageTitle").textContent = r.title;
  document.getElementById("pageCrumb").textContent = r.title;
  document.title = `${r.title} | GSA`;
  document.querySelectorAll("#sideMenu a.nav-link").forEach((a) =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + name)
  );

  const el = document.getElementById("pageContent");
  loading(el);
  const token = ++renderToken;
  try {
    const mod = await import(`./pages/${r.module}.js`);
    if (token !== renderToken) return; // user sudah pindah halaman
    await mod.render({ el, profile, param: r.param, title: r.title });
  } catch (e) {
    if (token !== renderToken) return;
    el.innerHTML = `<div class="alert alert-danger">Gagal memuat halaman: ${esc(e.message)}</div>`;
    console.error(e);
  }
}

window.addEventListener("hashchange", () => {
  // href="#" dari tombol sidebar AdminLTE tidak perlu memuat ulang halaman
  if (!location.hash || location.hash === "#") return;
  if (profile) route();
});
