# AR Guardian of Nature – Jelajah

Game edukasi PAI-BP (Kelas VI) gaya "jalan lalu temukan misi". Buka di Chrome Android:
https://aduy14-stack.github.io/ar-guardian-of-nature/

- **Main dengan GPS**: berjalan di halaman sekolah/rumah; 3 misi ❗ per level + sampah ♻️ muncul di dalam area bermain (15/30/50 m dari Pos).
- **Mode Kelas**: tanpa GPS, ketuk peta untuk menggerakkan Guardian (cocok untuk di dalam kelas).
- Dekati misi → "Lihat dengan kamera" (opsional) → pilih tindakan yang berakhlak → pelajaran, keamanan, diskusi.
- 5 level × 3 tantangan, lencana, poin; progres tersimpan di HP (localStorage). Lokasi tidak dikirim ke mana pun.
- Keamanan: janji sebelum main, peringatan keluar area, peringatan terlalu cepat, pengingat "lihat sekitar".

Tampilan 3D: three.js (lib/) di atas kamera langsung; model 3D dibuat dengan kode di `models3d.js`, lapisan 3D di `world3d.js`. Objek diposisikan dengan GPS + kompas (bukan ARCore/pelacakan permukaan).

Versi lama (AR lantai, Fase 1): `fase1-ar/`.
APK nanti: bungkus dengan Trusted Web Activity (Bubblewrap).
