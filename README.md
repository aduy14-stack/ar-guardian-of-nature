# AR Guardian of Nature – Fase 1 (WebXR)

## Isi
- `index.html`, `app.js` – game (three.js 0.187, sudah ikut di folder `lib/`, tidak perlu internet setelah dibuka sekali)
- `sw.js` – menyimpan file di HP supaya bisa dibuka lagi tanpa internet
- Fitur: kamera AR, deteksi lantai (lingkaran hijau = area main ±90 cm), Desa Alam mini yang menempel di lantai (anchor), Guardian + joystick, uji coba pungut 6 sampah, tombol "Pindahkan Desa", Mode Pratinjau tanpa kamera.

## Syarat HP
- Android dengan dukungan ARCore, **Google Chrome** terbaru, dan **Google Play Services for AR** terpasang.
- Dibuka lewat alamat **https://** (tidak bisa dari file langsung).
- iPhone: Safari belum mendukung WebXR AR → hanya Mode Pratinjau.

## Cara uji di HP
1. Buka link https di Chrome Android.
2. Tekan **Mulai AR**, izinkan kamera.
3. Arahkan ke lantai, gerakkan HP pelan sampai muncul lingkaran.
4. Ketuk layar → desa muncul. Jalan mengelilingi desa: desa harus tetap di tempat.
5. Gerakkan Guardian dengan joystick, pungut semua sampah.

## Yang perlu dicek (kirim hasilnya)
- Lantai cepat terdeteksi? Desa diam di tempat saat kamu berjalan?
- Ukuran desa pas? Joystick enak? Ada pesan error?
- Tambahkan `?debug` di akhir link untuk melihat info teknis.

## Status uji
- Diuji: Mode Pratinjau di Chrome desktop (headless) – tampilan, joystick, tabrakan, pungut sampah OK, tanpa error.
- BELUM diuji: mode AR di HP sungguhan (tidak ada HP di lingkungan build).

## Nanti → APK
Setelah matang: bungkus jadi APK dengan Trusted Web Activity (Bubblewrap). TWA menjalankan Chrome asli, jadi WebXR tetap jalan. (Capacitor/WebView biasa TIDAK mendukung WebXR.)
