# GSA — Sistem Informasi Perumahan Griya Sidomulyo Asri

Website perumahan berisi landing page publik dan dashboard pengurus (AdminLTE 4), dengan database **Firebase** (Authentication + Firestore). Situs ini statis (HTML/CSS/JS), jadi bisa di-hosting gratis di **GitHub Pages**.

## Fitur

**Landing page (`index.html`)**: profil perumahan, visi/misi, fasilitas, struktur pengurus, ringkasan saldo dan grafik keuangan, berita, notulen rapat, galeri, dan kontak dengan Google Maps.

**Dashboard (`dashboard.html`)**: menu yang muncul menyesuaikan role user.

| Role | Akses |
|---|---|
| `admin` | Semua menu: profil perumahan, struktur organisasi, berita, keuangan, notulen, manajemen user |
| `kas` | Pencatatan uang masuk dan keluar **Kas** |
| `jimpitan` | Pencatatan uang masuk dan keluar **Jimpitan / Iuran** |
| `arisan` | Pencatatan uang masuk dan keluar **Arisan** |
| `sekretaris` | Pencatatan **notulen rapat bulanan** |

Landing page hanya menampilkan **ringkasan saldo dan grafik**. Rincian transaksi hanya bisa dilihat oleh pencatatnya dan admin.

## Struktur folder

```
index.html          Landing page
login.html          Halaman login pengurus
dashboard.html      Dashboard AdminLTE 4
css/                Gaya tambahan
js/
  firebase-config.js  << isi dengan konfigurasi Firebase Anda
  fb.js               Inisialisasi Firebase
  utils.js, ui.js     Fungsi bantu
  landing.js, login.js, dashboard.js
  pages/              Halaman-halaman dashboard
assets/img/         Tempat menyimpan foto (diunggah manual)
firestore.rules     Aturan keamanan Firestore
```

## Langkah setup

### 1. Buat project Firebase
1. Buka https://console.firebase.google.com, lalu klik **Add project**. Paket **Spark (gratis)** sudah cukup.
2. **Build → Authentication → Get started**, lalu aktifkan provider **Email/Password**.
3. **Build → Firestore Database → Create database**. Pilih lokasi `asia-southeast2 (Jakarta)`, lalu mulai dalam **production mode**.
4. **Project settings → General → Your apps**, lalu klik ikon **Web (`</>`)** untuk mendaftarkan aplikasi. Salin objek `firebaseConfig` ke [js/firebase-config.js](js/firebase-config.js).

### 2. Pasang Security Rules
Buka **Firestore → Rules**. Ganti seluruh isinya dengan isi file [firestore.rules](firestore.rules), lalu klik **Publish**.

### 3. Buat akun admin pertama
1. Buka **Authentication → Users → Add user**. Isi email dan password admin.
2. Salin **User UID** akun tersebut.
3. Buka **Firestore → Start collection**. Isi Collection ID dengan `users` dan Document ID dengan *UID tadi*. Tambahkan field berikut:
   | Field | Type | Value |
   |---|---|---|
   | `nama` | string | Nama admin |
   | `email` | string | email admin |
   | `role` | string | `admin` |
   | `aktif` | boolean | `true` |
4. Akun pengurus berikutnya (kas, jimpitan, arisan, sekretaris) cukup dibuat dari menu **Manajemen User** di dashboard.

### 4. Jalankan di komputer (XAMPP)
Halaman ini memakai ES Modules, jadi **harus dibuka lewat server**, bukan dengan klik ganda file:
```
http://localhost/gsa/
```
Domain `localhost` sudah diizinkan Firebase secara default.

### 5. Hosting di GitHub Pages
1. Push repository ini ke GitHub.
2. Buka **Settings → Pages → Build and deployment**. Pilih Source: `Deploy from a branch`, branch `main`, folder `/ (root)`.
3. Setelah situs aktif (mis. `https://username.github.io/gsa/`), buka Firebase Console. Di **Authentication → Settings → Authorized domains**, tambahkan `username.github.io`.

## Cara mengganti foto/gambar

Foto **disimpan manual** di repository, bukan di Firebase:
1. Salin file gambar ke folder yang sesuai, misalnya:
   - `assets/img/pengurus/ketua.jpg`
   - `assets/img/berita/kerja-bakti.jpg`
   - `assets/img/galeri/kegiatan-1.jpg`
2. Commit dan push ke GitHub.
3. Di dashboard, isi kolom gambar dengan path tersebut (mis. `assets/img/pengurus/ketua.jpg`). Pratinjau akan muncul jika path benar.

Tips: kompres foto agar website cepat dibuka, misalnya lebar sekitar 1200px untuk banner dan 400px untuk foto pengurus. Gunakan nama file huruf kecil tanpa spasi.

## Catatan keuangan

- Setiap transaksi disimpan di koleksi `transaksi`. Total saldo dan rekap bulanan otomatis diperbarui di koleksi `ringkasan`, yang dibaca oleh landing page.
- Jika saldo terlihat tidak sesuai, admin dapat menekan tombol **Hitung ulang** (ikon <kbd>⟳</kbd>) di halaman Kas/Jimpitan/Arisan.
- Data transaksi bisa diunduh sebagai CSV (dapat dibuka di Excel).

## Koleksi Firestore

| Koleksi | Isi |
|---|---|
| `settings/landing` | Profil perumahan, kontak, logo, banner, galeri |
| `organisasi` | Pengurus: nama, jabatan, foto, urutan |
| `berita` | Judul, ringkasan, isi, gambar, tanggal, publish |
| `rapat` | Judul, tanggal, tempat, peserta, notulen, publish |
| `transaksi` | jenis (kas/jimpitan/arisan), tipe (masuk/keluar), nominal, keterangan, tanggal |
| `ringkasan/{jenis}` | Total masuk, keluar, dan rekap per bulan |
| `users` | nama, email, role, aktif |
