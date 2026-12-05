// Pengaturan konten landing page (dokumen settings/landing).
import { db, doc, getDoc, setDoc, serverTimestamp } from "../fb.js";
import { esc } from "../utils.js";
import { toast, errorToast } from "../ui.js";

const field = (name, label, value, attrs = "") => `
  <div class="mb-3">
    <label class="form-label" for="f_${name}">${label}</label>
    <input type="text" class="form-control" id="f_${name}" name="${name}" value="${esc(value)}" ${attrs}>
  </div>`;

const area = (name, label, value, rows = 4, hint = "") => `
  <div class="mb-3">
    <label class="form-label" for="f_${name}">${label}</label>
    <textarea class="form-control" id="f_${name}" name="${name}" rows="${rows}">${esc(value)}</textarea>
    ${hint ? `<div class="form-text">${hint}</div>` : ""}
  </div>`;

const imgInput = (name, label, value) => `
  <div class="mb-3">
    <label class="form-label" for="f_${name}">${label}</label>
    <input type="text" class="form-control" id="f_${name}" name="${name}" value="${esc(value)}" placeholder="assets/img/..." data-prev="p_${name}">
    <img id="p_${name}" class="img-preview mt-2 ${value ? "" : "d-none"}" src="${esc(value)}" alt="">
  </div>`;

export async function render({ el }) {
  const snap = await getDoc(doc(db, "settings", "landing"));
  const s = snap.exists() ? snap.data() : {};

  el.innerHTML = `
    <form id="setForm">
      <div class="row">
        <div class="col-lg-7">
          <div class="card card-success card-outline mb-4">
            <div class="card-header"><h3 class="card-title">Identitas &amp; Deskripsi</h3></div>
            <div class="card-body">
              <div class="row">
                <div class="col-md-8">${field("nama", "Nama Perumahan", s.nama || "Perumahan Griya Sidomulyo Asri", "required")}</div>
                <div class="col-md-4">${field("singkatan", "Singkatan", s.singkatan || "GSA")}</div>
              </div>
              ${field("tagline", "Tagline (teks di banner utama)", s.tagline)}
              ${area("deskripsi", "Deskripsi / Tentang Perumahan", s.deskripsi, 5)}
              <div class="row">
                <div class="col-md-6">${area("visi", "Visi", s.visi, 4)}</div>
                <div class="col-md-6">${area("misi", "Misi", s.misi, 4, "Satu poin per baris.")}</div>
              </div>
              ${area("fasilitas", "Fasilitas", (s.fasilitas || []).join("\n"), 4, "Satu fasilitas per baris, mis. Masjid, Taman bermain, Pos kamling.")}
            </div>
          </div>
          <div class="card card-success card-outline mb-4">
            <div class="card-header"><h3 class="card-title">Kontak</h3></div>
            <div class="card-body">
              ${field("alamat", "Alamat", s.alamat)}
              <div class="row">
                <div class="col-md-6">${field("telepon", "Telepon / WhatsApp", s.telepon)}</div>
                <div class="col-md-6">${field("email", "Email", s.email)}</div>
              </div>
              ${field("mapsEmbed", "URL Embed Google Maps (opsional)", s.mapsEmbed, 'placeholder="https://www.google.com/maps/embed?pb=..."')}
              <div class="form-text">Google Maps &rarr; Bagikan &rarr; Sematkan peta &rarr; salin hanya isi atribut <code>src</code>.</div>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="card card-success card-outline mb-4">
            <div class="card-header"><h3 class="card-title">Gambar</h3></div>
            <div class="card-body">
              <div class="alert alert-info small">
                <i class="bi bi-info-circle"></i> Gambar disimpan manual: salin file ke folder <code>assets/img/</code>
                di repository, commit &amp; push ke GitHub, lalu isi path-nya di sini.
              </div>
              ${imgInput("logo", "Logo", s.logo || "assets/img/logo.svg")}
              ${imgInput("heroImage", "Gambar Banner Utama", s.heroImage)}
              ${area("galeri", "Galeri (path gambar)", (s.galeri || []).join("\n"), 6, "Satu path per baris, mis. <code>assets/img/galeri/kegiatan-1.jpg</code>")}
              <div id="galeriPrev" class="d-flex flex-wrap gap-2"></div>
            </div>
          </div>
        </div>
      </div>
      <div class="position-sticky bottom-0 py-3 bg-body-tertiary border-top text-end">
        <a href="index.html" target="_blank" class="btn btn-outline-secondary me-2"><i class="bi bi-eye"></i> Lihat Website</a>
        <button type="submit" class="btn btn-success" id="setSave"><i class="bi bi-save"></i> Simpan Perubahan</button>
      </div>
    </form>`;

  const form = el.querySelector("#setForm");

  form.querySelectorAll("[data-prev]").forEach((input) => {
    const p = el.querySelector("#" + input.dataset.prev);
    p.onerror = () => p.classList.add("d-none");
    p.onload = () => p.classList.remove("d-none");
    input.addEventListener("input", () => {
      if (input.value.trim()) p.src = input.value.trim(); else p.classList.add("d-none");
    });
  });

  const lines = (v) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  const galeriPrev = () => {
    el.querySelector("#galeriPrev").innerHTML = lines(form.galeri.value)
      .map((g) => `<img src="${esc(g)}" class="thumb" alt="" onerror="this.style.opacity=.25">`).join("");
  };
  form.galeri.addEventListener("input", galeriPrev);
  galeriPrev();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = el.querySelector("#setSave");
    btn.disabled = true;
    try {
      const v = (n) => form[n].value.trim();
      await setDoc(doc(db, "settings", "landing"), {
        nama: v("nama"),
        singkatan: v("singkatan"),
        tagline: v("tagline"),
        deskripsi: v("deskripsi"),
        visi: v("visi"),
        misi: v("misi"),
        fasilitas: lines(form.fasilitas.value),
        alamat: v("alamat"),
        telepon: v("telepon"),
        email: v("email"),
        mapsEmbed: v("mapsEmbed"),
        logo: v("logo"),
        heroImage: v("heroImage"),
        galeri: lines(form.galeri.value),
        updatedAt: serverTimestamp(),
      });
      toast("Profil perumahan disimpan.");
    } catch (err) {
      errorToast(err);
    } finally {
      btn.disabled = false;
    }
  });
}
