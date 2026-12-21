// Aturan progres bergaya game jalan-jalan (level pemain, XP, kantong, Pos Hijau, munculnya misi).
// Semua angka penyeimbang ada di sini agar mudah disetel guru/pengembang.

// XP total yang dibutuhkan untuk mencapai level ke-(i+1)
export const XP_LEVELS = [0, 800, 2100, 3100, 4200, 5200, 6300, 7300, 8400, 10000, 12000, 14000, 16000, 18500, 21000];
export const MAX_LEVEL = XP_LEVELS.length;
// Bab misi (LEVELS di levels.js) baru terbuka pada level pemain ini
export const CHAPTER_GATE = [1, 3, 5, 7, 9];

export const XP = {
  discover: 50,          // pertama kali melihat misi dari dekat
  mission: 150,          // menyelesaikan misi
  firstTry: 100,         // benar pada percobaan pertama
  calm: [20, 50, 100],   // mendekat dengan tenang: Baik / Hebat / Luar biasa
  chapter: 300,          // menyelesaikan satu bab
  pickup: 20,            // memungut satu sampah
  station: 40,           // mengunjungi Pos Hijau
  walk: 10,              // tiap WALK_XP_EVERY meter berjalan
};
export const WALK_XP_EVERY = 25;

export const BAG_START = 6, BAG_MAX = 15, BAG_STATION = 3, BAG_LEVELUP = 5, BAG_CHAPTER = 3;
export const STATION_COOLDOWN = 150000;   // ms, Pos Hijau mengisi ulang
export const STATION_COUNT = 3;
export const ITEM_MAX = 3;                // sampah aktif paling banyak
export const ITEM_EVERY = [35000, 60000]; // jeda munculnya sampah baru (ms)
export const ITEM_LIFE = 240000;          // sampah hilang sendiri setelah 4 menit
export const MISSION_WAIT = 45000;        // jeda minimal sebelum misi berikutnya muncul (ms)
// Jarak jalan yang dibutuhkan sebelum misi berikutnya muncul
export const walkNeed = (R) => Math.max(12, Math.min(35, R * 0.8));

export function levelInfo(xp) {
  let lv = 1;
  while (lv < MAX_LEVEL && xp >= XP_LEVELS[lv]) lv++;
  const cur = XP_LEVELS[lv - 1], next = lv < MAX_LEVEL ? XP_LEVELS[lv] : null;
  return { lv, cur, next, have: xp - cur, need: next ? next - cur : 0, frac: next ? (xp - cur) / (next - cur) : 1 };
}
export const gateXp = (chapter) => XP_LEVELS[(CHAPTER_GATE[chapter] || 1) - 1];
export const levelTitle = (lv) => lv < 3 ? 'Penjaga Pemula' : lv < 5 ? 'Penjaga Muda' : lv < 7 ? 'Penjaga Tangguh' : lv < 9 ? 'Penjaga Bijak' : lv < 12 ? 'Penjaga Alam' : 'Penjaga Teladan';

// ---------- Bintang, nilai kuis, misi sampingan, pencapaian ----------
// Bintang per misi (maks 3): 1 selesai + 1 benar pada percobaan pertama + 1 mendekat dengan tenang (Hebat/Luar biasa)
export const missionStars = (d) => !d ? 0 : 1 + (d.tries === 1 ? 1 : 0) + (d.calm >= 1 ? 1 : 0);
// Nilai kuis dari banyaknya percobaan
export const quizScore = (tries) => tries <= 1 ? 100 : tries === 2 ? 70 : 40;
export const CALM_LABEL = ['Baik', 'Hebat', 'Luar biasa'];

// Misi sampingan: hadiah diklaim sekali di Buku Misi. stat(save) mengembalikan angka progres.
export const SIDE_QUESTS = [
  { id: 's1', icon: 'recycle', name: 'Pemungut Pertama', desc: 'Pungut 5 sampah di area bermain.', goal: 5, stat: (s) => s.items, xp: 100, bags: 2 },
  { id: 's2', icon: 'tent-tree', name: 'Sahabat Pos Hijau', desc: 'Kunjungi Pos Hijau 3 kali.', goal: 3, stat: (s) => s.visits, xp: 120, bags: 3 },
  { id: 's3', icon: 'footprints', name: 'Penjelajah', desc: 'Jelajahi area bermain sejauh 200 m.', goal: 200, stat: (s) => Math.floor(s.walked), xp: 150, bags: 0, unit: 'm' },
  { id: 's4', icon: 'recycle', name: 'Pembersih Halaman', desc: 'Pungut 20 sampah.', goal: 20, stat: (s) => s.items, xp: 250, bags: 3 },
  { id: 's5', icon: 'notebook-pen', name: 'Penulis Jurnal', desc: 'Tulis 2 refleksi di Jurnal Belajar.', goal: 2, stat: (s) => Object.values(s.refl || {}).filter(t => t && t.trim().length >= 10).length, xp: 150, bags: 0 },
  { id: 's6', icon: 'footprints', name: 'Penjelajah Tangguh', desc: 'Jelajahi sejauh 600 m.', goal: 600, stat: (s) => Math.floor(s.walked), xp: 300, bags: 2, unit: 'm' },
];

// Pencapaian (otomatis terbuka)
export const ACHIEVEMENTS = [
  { id: 'a1', icon: 'flag', name: 'Langkah Pertama', desc: 'Selesaikan misi pertamamu.', ok: (s) => Object.keys(s.done).length >= 1 },
  { id: 'a2', icon: 'star', name: 'Tepat Sasaran', desc: 'Jawab 5 misi benar pada percobaan pertama.', ok: (s) => Object.values(s.done).filter(d => d.tries === 1).length >= 5 },
  { id: 'a3', icon: 'hand-heart', name: 'Hati Tenang', desc: 'Dapatkan "Luar biasa" saat mendekat dengan tenang.', ok: (s) => Object.values(s.done).some(d => d.calm === 2) },
  { id: 'a4', icon: 'recycle', name: 'Pahlawan Sampah', desc: 'Pungut 30 sampah.', ok: (s) => s.items >= 30 },
  { id: 'a5', icon: 'footprints', name: 'Kaki Petualang', desc: 'Jelajahi 1 km.', ok: (s) => s.walked >= 1000 },
  { id: 'a6', icon: 'book-open', name: 'Pembelajar', desc: 'Buka semua dalil di Jurnal Belajar.', ok: (s) => Object.keys(s.done).length >= 15 },
  { id: 'a7', icon: 'crown', name: 'Penjaga Alam Sejati', desc: 'Tamatkan kelima bab.', ok: (s) => s.level >= 5 },
];
// Tangga gelar Guardian (level pemain minimum)
export const TITLES = [[1, 'Penjaga Pemula'], [3, 'Penjaga Muda'], [5, 'Penjaga Tangguh'], [7, 'Penjaga Bijak'], [9, 'Penjaga Alam'], [12, 'Penjaga Teladan']];
