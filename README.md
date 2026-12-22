# ENDURANCE/24 — Le Mans 2026

Dashboard satu halaman untuk mengeksplorasi hasil 24 Hours of Le Mans, 13–14 Juni 2026. Satu baris mewakili satu mobil. Bandingkan jarak tempuh dan catatan putaran terbaik dari 18 Hypercar, 19 LMP2 dan 25 LMGT3.

**[Buka dashboard di Vercel](https://endurance24-eight.vercel.app)** · [Repositori GitHub](https://github.com/Nasrulloh755/ENDURANCE24)

## Cara membaca grafik

1. **Most laps completed.** Panjang batang dimulai dari nol. Delapan entri diurutkan menurut lap terbanyak, kemudian urutan resmi kelas untuk nilai sama. Tujuh Hypercar menyelesaikan 381 putaran. Toyota #7 menjadi juara, diikuti BMW #20 dengan selisih 10,913 detik. #007, #101 dan #36 sama-sama mencatat 379 lap. Hanya #007 masuk delapan besar.
2. **Fastest single lap.** Delapan titik teratas menggunakan waktu dalam detik pada sumbu horizontal dengan batas menit dan detik tercantum di atas grafik. Semakin kiri, semakin cepat. Toyota #8 membukukan 3:25.041, lebih cepat 0,114 detik dari putaran terbaik Toyota #7.
3. **Speed vs distance.** Setiap titik menunjukkan waktu terbaik mobil (X) dan total lap (Y). BMW #15 mencatat 3:25.638 dan berhenti pada total 272 lap. BMW #20 mencatat 3:25.607 dan menyelesaikan 381 lap. Titik yang berdekatan bisa bertumpuk. Gunakan tabel untuk memeriksa angka persis. Hasil akhir tidak menjelaskan penyebab selisih atau perubahan posisi selama balapan.

## Interaksi

- Pilih kelas pada Race performance atau tabel. Grafik, ringkasan dan tabel mengikuti kelas aktif. Pilih **All classes** di tabel untuk menelusuri seluruh 62 mobil sekaligus sambil mempertahankan kelas grafik.
- Arahkan kursor atau ketuk grafik untuk membaca tooltip. Warna emas menunjukkan pemenang kelas pada grafik jarak dan scatter, serta catatan tercepat pada grafik waktu.
- Cari nomor persis, misalnya `#007`, model, tim, kelas atau pembalap. Klik Pos, Laps atau Best lap untuk membalik urutan. Posisi dan gap mengacu pada kelas. **RET** berarti berhenti balapan.
- Tombol Details membuka panel dalam halaman yang sama. Escape menutup panel. Foto besar diminta saat panel dibuka.
- Carousel berganti setiap enam detik. Arahkan kursor untuk menjeda sementara. Geseran, panah atau indikator menjeda hingga tombol putar ditekan. Grafik dianimasikan ketika dimuat dan difilter. Preferensi reduced motion mematikan animasi dan pemutaran otomatis.

## Data dan cakupan

- [FIA WEC](https://www.fiawec.com/en/race/summary/4951) memuat urutan per kelas, nomor, tim, total lap, gap, interval, waktu dan nomor lap tercepat. Seluruh baris [transkripsi mentah](data/transcription.json) dicocokkan dengan tiga tabel.
- [Al Kamel Systems, Hour 24](https://files.alkamelcloud.com/wec/results/15_2026/03_LE%20MANS/657_FIA%20WEC/202606131600_Race/24_Hour%2024/03_Classification_Race_Hour%2024.CSV) melengkapi nama pembalap, model, status dan urutan keseluruhan. Semua 62 nomor cocok. Ada 49 mobil terklasifikasi dan 13 berstatus Retired.
- [FIA Race Classification](https://www.fia.com/events/world-endurance-championship/season-2026/24-hours-le-mans/race-classification) menyediakan 35 entri pembanding di tabel keseluruhan. Kolom `fiaTable` mencatat cakupan itu.
- [Data bersih](public/results.json) menyimpan nomor sebagai string serta waktu sebagai teks dan detik. Untuk mobil yang berhenti, posisi finis bernilai null. `rank` dan `overallOrder` menyimpan urutan dalam sumber. [Manifest data](data/sources.json) memuat rincian audit.
- [Manifest foto](public/photos.json) dan [kredit](public/credits.html) memuat tanggal, pencipta, sumber asli serta lisensi setiap foto. Foto 32 dari 62 mobil tersedia dari sesi tes Le Mans 2026 oleh T GOUREAU (CC BY-SA 4.0). Sisanya ditandai tanpa foto terverifikasi. Carousel menampilkan BMW #15 saat tes, Ferrari #51 arsip 2023 oleh mickael LE ROUZIC (CC BY 2.0) dan Cadillac #12 pada malam balapan 2026. Foto diubah ukuran dan dikonversi ke WebP dengan lisensi asal masing-masing. Foto pit privat tidak disertakan.

## Menjalankan proyek

HTML5, CSS3, JavaScript modules, Chart.js, Inter, JSON lokal dan Vite. Hosting statis tanpa server aplikasi atau basis data. Gunakan Node.js 24 dan npm.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Dengan preview aktif di port 4173 dan Chrome terpasang, jalankan `npm test` di terminal lain untuk Playwright dan axe-core. Variabel SITE dapat diarahkan ke alamat produksi. Screenshot disimpan lokal di deliverables. Untuk mengulang audit dari sumber resmi, gunakan Python 3 dengan beautifulsoup4 dan jalankan `python tools/audit.py` dari root. Skrip memakai salinan lokal di work bila tersedia.

## Publikasi dan pengujian

Vercel membangun arsip [commit aplikasi](https://github.com/Nasrulloh755/ENDURANCE24/commit/f5b99111411c48e914106d239095d0b24cc9d37d) dengan npm ci dan Vite, lalu menyajikan dist. Deployment ini memakai commit tetap. Push baru memerlukan deployment ulang dengan commit baru atau integrasi Git yang dihubungkan secara terpisah.

Pada 22 Desember 2026, build lokal dan produksi lolos pengujian Chrome menggunakan Playwright. Cakupannya meliputi 62 pencarian dan panel, tiga kelas, nilai grafik dan tooltip, pengurutan, 13 halaman, navigasi, carousel, serta lebar 320, 375, 740, 768, 1024, 1152, 1280 dan 1440 piksel. Tidak ada error konsol atau HTTP pada skenario akhir. Pemindaian axe pada halaman dan dialog desktop tidak melaporkan pelanggaran dalam aturan yang diuji. Pengujian belum mencakup pembaca layar, Safari, Firefox atau perangkat fisik.

## Anggota kelompok

Nama 4–5 anggota belum diberikan dan tidak dipublikasikan.

## Deklarasi AI

OpenAI Codex digunakan untuk membantu implementasi, ekstraksi dan pemeriksaan data, pencarian foto berlisensi, pengujian serta penyusunan materi presentasi dan laporan. Angka bersumber dari klasifikasi resmi. Tidak ada foto mobil buatan AI.
