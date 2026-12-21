# AR Guardian of Nature – Jelajah

Game edukasi PAI-BP (Kelas VI) gaya "jalan lalu temukan misi". Buka di Chrome Android:
https://aduy14-stack.github.io/ar-guardian-of-nature/

- **Main dengan GPS**: berjalan di halaman sekolah/rumah; 3 misi ❗ per level + sampah ♻️ muncul di dalam area bermain (15/30/50 m dari Pos).
- **Mode Kelas**: tanpa GPS, ketuk peta untuk menggerakkan Guardian (cocok untuk di dalam kelas).
- Dekati misi → "Lihat dengan kamera" (opsional) → pilih tindakan yang berakhlak → pelajaran, keamanan, diskusi.
- Progres gaya game jalan-jalan (`progres.js`): level pemain + XP, bab misi terbuka di Level 1/3/5/7/9, misi muncul satu per satu setelah berjalan ±12–35 m dan jeda 45 detik, kotak "Sekitar" dengan siluet + jejak kaki (tanpa arah), Pos Hijau (isi kantong, jeda 2,5 menit), sampah muncul bergelombang dan butuh kantong, mini-game "dekati dengan tenang".
- 5 bab × 3 tantangan, lencana, XP; progres tersimpan di HP (localStorage). Lokasi tidak dikirim ke mana pun.
- Keamanan: janji sebelum main, peringatan keluar area, peringatan terlalu cepat, pengingat "lihat sekitar".

## Antarmuka "Nature Adventure Interface"
- Layar AR: kamera penuh; atas = level, gelar, XP, skor bintang, status GPS, pita kompas (hanya menandai benda yang sudah terlihat); kiri = panel misi aktif (bisa dilipat); tengah = bingkai target emas + nama + jarak, tulisan "DITEMUKAN"; tombol aksi emas (Bantu / Putar Pos Hijau / Pungut) hanya muncul saat dekat; bawah = Uhu kecil + dialog, radar, kantong, menu Misi · Peta · Jurnal · Menu.
- Peta (`map2d.js`, modul terpisah): pemain, Area Aman, Pos, Pos Hijau, misi aktif/selesai, daftar submisi yang belum terbuka, garis petunjuk ke misi yang sudah terlihat.
- Buku Misi (misi utama + sampingan dengan hadiah), Jurnal Belajar PAI (`jurnal.js` + dalil dari `dalil.js`, aktivitas, refleksi), Inventori (lencana, koleksi, benda, pencapaian, gelar), Laporan Belajar (progres bab, nilai kuis, mini-game, dikuasai/perlu diulang, refleksi, salin untuk guru).
- Warna, huruf (Lexend), dan ikon (Lucide) diatur di `style.css` dan sprite SVG di `index.html`. Thumbnail 3D di `thumbs/` dibuat ulang dengan `tools/thumbs.html` (buka lewat server lokal, panggil `run()`).

Tampilan 3D: three.js (lib/) di atas kamera langsung; model 3D dibuat dengan kode di `models3d.js`, lapisan 3D di `world3d.js`. Objek diposisikan dengan GPS + kompas (bukan ARCore/pelacakan permukaan).

Versi lama (AR lantai, Fase 1): `fase1-ar/`.
APK nanti: bungkus dengan Trusted Web Activity (Bubblewrap).
