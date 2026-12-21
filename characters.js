// Kepribadian tiap karakter misi: bunyi khas, suara bicara (untuk manusia), ikon emosi, dan kalimat.
// voice: pitch/rate speechSynthesis id-ID (null = hewan, hanya bunyi). Uhu tetap memakai suara pemandu.
export const CHAR = {
  '1a': { name: 'Kucing', sound: 'meow', sad: 'meowSad', voice: null,
    near: 'Meong? Meong…', thanks: 'Meong! Meong! Kucing itu minum dengan lahap dan menggesekkan badannya ke kakimu.', sadLine: 'Meong… kucing itu mundur dan tampak takut.' },
  '1b': { name: 'Burung', sound: 'chirp', sad: 'chirpSad', voice: null,
    near: 'Cuit… cuit…', thanks: 'Cuit-cuit! Burung kecil itu berkicau riang.', sadLine: 'Cuit… burung itu gemetar ketakutan.' },
  '1c': { name: 'Ayam', sound: 'cluck', sad: 'cluck', voice: null,
    near: 'Petok… petok…', thanks: 'Petok-petok! Ayam-ayam berkotek senang.', sadLine: 'Petok! Ayam-ayam berlari menjauh.' },
  '3a': { name: 'Ikan', sound: 'splash', sad: 'splash', voice: null,
    near: 'Byur!', thanks: 'Byur! Ikan koi berenang lincah di air yang bersih.', sadLine: 'Ikan koi bersembunyi di balik sampah.' },
  '4a': { name: 'Bu Siti', sound: 'hmm', sad: 'sad', voice: { pitch: 1.35, rate: 0.82 },
    near: 'Aduh, belanjaan ini berat sekali, Nak.', thanks: 'Alhamdulillah, terima kasih banyak ya, Nak. Semoga Allah membalas kebaikanmu.', sadLine: 'Ya sudah, Nak… Ibu bawa sendiri saja.' },
  '4b': { name: 'Pak Yohanes', sound: 'hmm', sad: 'sad', voice: { pitch: 0.65, rate: 0.95 },
    near: 'Selamat pagi! Ayo, ikut kerja bakti bersama warga!', thanks: 'Terima kasih, ya! Kampung kita jadi bersih karena kita kerjakan bersama.', sadLine: 'Wah, sayang sekali. Padahal kerja bakti ini untuk kita semua.' },
  '4c': { name: 'Dimas & Kevin', sound: 'giggle', sad: 'sad', voice: { pitch: 1.7, rate: 1.08 },
    near: 'Itu bolaku! Bukan, itu bolaku!', thanks: 'Maaf ya, Kevin. Ayo kita main bergiliran! Terima kasih sudah mendamaikan kami.', sadLine: 'Huh! Kami jadi makin marah.' },
};
// Ikon yang melayang di atas karakter untuk tiap emosi
export const EMO_ICON = { kaget: '❗', senang: '😊', sedih: '😢', terimakasih: '💖' };
