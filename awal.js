// Menu awal: ilustrasi tokoh (suasana ikut jam di HP), sapaan tokoh, dan lembar "Siap berangkat?" / "Cara main".
// Hanya tampilan. Janji, luas area, dan tombol mulai tetap diurus go.js.
import { play } from './sfx.js';
import { CHAR } from './characters.js';

const $ = (id) => document.getElementById(id);

// ---------- Ilustrasi & tokoh yang bisa diketuk ----------
// Posisi [kiri, atas, lebar, tinggi] dalam persen dari gambar/menu_awal.webp (720 x 1710).
const TOKOH = [
  ['oSiti', 'Bu Siti', 23, 40, 16, 30], ['oYohanes', 'Pak Yohanes', 62, 37, 13, 32],
  ['oDimas', 'Dimas', 6, 42, 18, 24], ['oSiswi', 'Siswi penjaga', 71, 43, 20, 30],
  ['oPemain', 'Penjaga Alam', 37, 38, 24, 34], ['aKucing', 'Kucing', 9, 62, 14, 12], ['aUhu', 'Burung hantu', 44, 20, 36, 10],
];
$('awalArt').insertAdjacentHTML('beforeend', TOKOH.map(([id, n, x, y, w, h]) =>
  `<button id="${id}" class="aTap" aria-label="${n}, ketuk untuk menyapa" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></button>`).join(''));

// Langit mengikuti jam di HP, seperti waktu sungguhan di luar rumah.
function setSky() {
  const uji = new URLSearchParams(location.search).get('jam'); // ?jam=19 untuk mencoba tampilan malam
  const h = uji !== null && uji !== '' && +uji >= 0 && +uji < 24 ? +uji : new Date().getHours();
  $('start').dataset.langit = h >= 5 && h < 16 ? 'siang' : h >= 16 && h < 18 ? 'sore' : 'malam';
}
setSky(); setInterval(setSky, 60000);

// ---------- Lembar ----------
let sheet = null, opener = null;
export function openSheet(id) {
  closeSheet(false);
  opener = document.activeElement; sheet = $(id);
  sheet.classList.remove('hidden'); $('awalLayar').inert = true;
  sheet.querySelector('.awalKartu').scrollTop = 0; sheet.querySelector('.awalTutup').focus({ preventScroll: true });
}
export function closeSheet(refocus = true) {
  if (!sheet) return;
  sheet.classList.add('hidden'); sheet = null; $('awalLayar').inert = false;
  if (refocus && opener) opener.focus({ preventScroll: true });
}
$('btnMulai').addEventListener('click', () => openSheet('lembarMulai'));
$('btnCara').addEventListener('click', () => openSheet('lembarCara'));
for (const el of document.querySelectorAll('.awalLembar')) el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.awalTutup')) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// ---------- Bagian yang butuh data permainan (dipanggil go.js setelah siap) ----------
export function initAwal({ sound, greet, profile, badges, toggleVoice }) {
  const tap = (id, fn) => $(id).addEventListener('click', () => {
    const el = $(id); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); fn();
  });
  tap('aUhu', () => greet('Halo, aku Uhu! Ketuk Mulai jelajah, lalu kita jaga alam bersama.'));
  tap('aKucing', () => { if (sound()) play('meow'); greet('Meong!', null, false); });
  const anak = CHAR['4c'].voice;
  tap('oPemain', () => greet('Aku siap menjaga alam. Kamu ikut, kan?', anak));
  tap('oSiswi', () => greet('Bibit ini mau kutanam. Yuk, rawat bersama!', anak));
  tap('oDimas', () => greet('Hai, aku Dimas! Ayo jelajahi halaman sekolah.', anak));
  tap('oSiti', () => greet('Assalamualaikum, Nak. Hati-hati di jalan, ya.', CHAR['4a'].voice));
  tap('oYohanes', () => greet('Selamat datang! Ayo kerja bakti bersama.', CHAR['4b'].voice));
  $('awalProfil').onclick = profile; $('btnLencana').onclick = badges; $('btnSuara').onclick = toggleVoice;
  for (const id of ['awalProfil', 'btnLencana', 'btnSuara']) $(id).disabled = false;
}
export function updateAwal({ lv, frac, title, voice }) {
  $('awalLv').textContent = `Level ${lv}`; $('awalGelar').textContent = title; $('awalXp').style.width = (frac * 100).toFixed(1) + '%';
  $('btnSuara').setAttribute('aria-pressed', voice); $('btnSuara').classList.toggle('mati', !voice);
  $('suaraTeks').textContent = voice ? 'Suara nyala' : 'Suara mati';
}
