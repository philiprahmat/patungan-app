# Split Bill Web — Pembagi Tagihan Patungan

Aplikasi web sederhana dan *mobile-first* untuk menghitung pembagian tagihan patungan bersama teman (makan bareng, iuran kelompok, atau patungan acara) tanpa perlu login, database, atau backend.

## Live Demo
Buka langsung di browser:
`https://philiprahmat.github.io/patungan-app/`

## Fitur Utama
- **Manajemen Peserta:** Tambah dan hapus daftar peserta patungan dengan cepat.
- **Pencatatan Item Belanja:** Input nama item, harga satuan, jumlah (*qty*), dan pilih peserta yang menanggung item tersebut (termasuk opsi *Semua Orang* dan *Kosongkan*).
- **Biaya Tambahan, Diskon & Pembulatan:** Mendukung pajak/layanan/ongkir (nominal `Rp` atau persentase `%`), diskon total (`Rp`), pembagian **proporsional** atau **rata sama**, serta pembulatan akhir ke kelipatan `Rp500` atau `Rp1.000` (dengan tampilan pembulatan yang muncul hanya saat aktif).
- **Status Pembayaran (*Lunas / Sudah Bayar*):** Tandai status bayar tiap peserta pada rincian tagihan, lengkap dengan ringkasan **Sudah Terkumpul** dan **Sisa Belum Dibayar**.
- **Ringkasan WhatsApp & Bagikan Link:**
  - **Salin Ringkasan (WhatsApp):** Menyalin rekap tagihan beserta catatan tujuan transfer/e-wallet opsional.
  - **Salin Link:** Menyimpan *state* patungan ke URL hash (`#data=...`) agar rincian dapat dibuka kembali tanpa server/database.
- **Penyimpanan Lokal:** Data tersimpan otomatis di `localStorage` browser dan dapat direset kapan saja lewat **Reset / Patungan Baru**.

## Teknologi yang Digunakan
- HTML5
- CSS3 (*Mobile-First*)
- JavaScript (*Vanilla JS*)
- Browser `localStorage` & URL Hash (`#data=...`)
- GitHub Pages

## Catatan Penggunaan & Privasi
- Seluruh proses perhitungan dan penyimpanan data berjalan di sisi klien (*browser*) tanpa backend.
- Hindari menuliskan informasi sensitif (seperti PIN, password, atau data pribadi rahasia) pada kolom catatan transfer maupun tautan yang dibagikan.

## Menjalankan secara Lokal
1. *Clone* repositori:
   ```bash
   git clone [https://github.com/philiprahmat/patungan-app.git](https://github.com/philiprahmat/patungan-app.git)
