# Split Bill Web — Pembagi Tagihan Patungan

Aplikasi web sederhana dan *mobile-friendly* untuk menghitung pembagian tagihan patungan bersama teman (makan bareng, iuran kelompok, atau beli kado) tanpa perlu login atau database.

## Fitur Utama (MVP)
- **Manajemen Peserta:** Tambah dan hapus daftar peserta patungan dengan cepat.
- **Pencatatan Item Belanja:** Input nama item, harga satuan, jumlah (qty), dan pilih siapa saja yang ikut menanggung item tersebut (termasuk opsi *Semua Orang*).
- **Biaya Tambahan & Diskon:** Mendukung pajak/layanan/ongkir (Rp atau %) serta diskon (Rp) dengan pilihan pembagian **proporsional** sesuai porsi item atau **rata sama**.
- **Pembulatan Nominal:** Opsi pembulatan ke kelipatan Rp500 atau Rp1.000 dengan selisih yang transparan.
- **Ringkasan Siap Kirim:** Tombol *Salin Ringkasan* untuk menghasilkan teks rapi yang siap ditempel ke WhatsApp (termasuk catatan tujuan transfer/e-wallet opsional).
- **Penyimpanan Lokal:** Data otomatis tersimpan di browser (`localStorage`) dan tersedia tombol *Reset / Patungan Baru*.

## Teknologi yang Digunakan
- HTML5
- CSS3 (Mobile-First)
- JavaScript (Vanilla JS)
- Browser `localStorage`

## Cara Menjalankan secara Lokal
1. Clone repositori ini:
   ```bash
   git clone [https://github.com/USERNAME_KAMU/split-bill-web.git](https://github.com/USERNAME_KAMU/split-bill-web.git)
