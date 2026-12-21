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
