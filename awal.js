// Menu awal: pemandangan peta (langit ikut jam di HP), tokoh, dan lembar "Siap berangkat?" / "Cara main".
// Hanya tampilan. Janji, luas area, dan tombol mulai tetap diurus go.js.
import { owlInner } from './owl2d.js';
import { play } from './sfx.js';

const $ = (id) => document.getElementById(id);

// ---------- Pemandangan ----------
const tree = (x, y, s = 1, c = '#2fa35a') => `<g transform="translate(${x} ${y}) scale(${s})">
  <ellipse cx="0" cy="1" rx="13" ry="3.5" fill="#1d6b45" opacity=".28"/><rect x="-2.5" y="-14" width="5" height="15" rx="2" fill="#8a5a36"/>
  <circle cx="0" cy="-24" r="14" fill="${c}"/><circle cx="-5" cy="-28" r="6" fill="#fff" opacity=".16"/></g>`;

const ground = `<svg viewBox="0 0 1200 460" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
  <defs>
    <linearGradient id="aG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ee8c"/><stop offset=".4" stop-color="#74d67c"/><stop offset="1" stop-color="#2fae74"/></linearGradient>
    <clipPath id="aC"><path d="M0 74 Q600 10 1200 74 V460 H0 Z"/></clipPath>
  </defs>
  <path d="M0 66 Q180 0 330 44 T640 30 T930 40 T1200 60 V110 H0 Z" fill="#6cc4a4"/>
  <path d="M0 74 Q600 10 1200 74 V460 H0 Z" fill="url(#aG)"/>
  <g clip-path="url(#aC)">
    <g fill="#fff" opacity=".13"><path d="M420 90 L540 84 L500 150 L330 160 Z"/><path d="M650 82 L800 92 L900 168 L690 152 Z"/><path d="M330 290 L480 282 L420 460 L180 460 Z"/><path d="M745 280 L900 292 L1020 460 L830 460 Z"/></g>
    <g fill="none" stroke-linecap="round">
      <g stroke="#fff0a0"><path d="M-20 246 Q600 196 1220 246" stroke-width="42"/></g>
      <path d="M592 42 L608 42 L745 470 L455 470 Z" fill="#fff0a0"/>
      <path d="M0 128 Q330 92 594 100 Q900 96 1200 128" stroke="#fff0a0" stroke-width="13"/>
      <path d="M0 128 Q330 92 594 100 Q900 96 1200 128" stroke="#e3fbd9" stroke-width="8"/>
      <path d="M-20 246 Q600 196 1220 246" stroke="#e3fbd9" stroke-width="32"/>
      <path d="M593.500 42 L606.500 42 L733 470 L467 470 Z" fill="#e3fbd9"/>
    </g>
    <path d="M705 178 q34 -20 74 -6 q44 14 24 30 q-30 14 -72 8 q-46 -10 -26 -32 z" fill="#8fe3f5"/><path d="M728 184 q20 -8 40 -2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
  </g>
  <!-- sekolah -->
  <g transform="translate(497 84)"><ellipse cx="0" cy="2" rx="44" ry="5" fill="#1d6b45" opacity=".25"/>
    <rect x="-38" y="-26" width="76" height="28" fill="#fff6df"/><path d="M-43 -25 L-32 -40 H32 L43 -25 Z" fill="#e8694a"/>
    <path d="M-13 -25 L0 -46 L13 -25 V2 H-13 Z" fill="#fffaf0"/><path d="M-16 -25 L0 -49 L16 -25" fill="none" stroke="#c9502f" stroke-width="4" stroke-linejoin="round"/>
    <rect x="-5" y="-12" width="10" height="14" rx="2" fill="#a0623a"/><g class="aWin" fill="#7cc7ea"><rect x="-32" y="-18" width="7" height="9"/><rect x="-22" y="-18" width="7" height="9"/><rect x="15" y="-18" width="7" height="9"/><rect x="25" y="-18" width="7" height="9"/><circle cx="0" cy="-27" r="4"/></g>
    <path d="M0 -49 V-66" stroke="#8b8f94" stroke-width="2"/><path d="M1 -66 h14 v5 h-14 z" fill="#e23b3b"/><path d="M1 -61 h14 v5 h-14 z" fill="#fff"/></g>
  <!-- masjid -->
  <g transform="translate(694 86)"><ellipse cx="0" cy="2" rx="44" ry="5" fill="#1d6b45" opacity=".25"/>
    <rect x="-28" y="-24" width="56" height="26" fill="#fffaf0"/><path d="M-19 -24 Q-22 -42 0 -54 Q22 -42 19 -24 Z" fill="#22b07f"/><path d="M-10 -28 Q-10 -40 -2 -46" stroke="#fff" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>
    <path d="M0 -54 v-7" stroke="#e0a526" stroke-width="2"/><path d="M3 -66 a5 5 0 1 0 1 7 a4 4 0 1 1 -1 -7 z" fill="#f2b92f"/>
    <rect x="34" y="-50" width="9" height="52" fill="#fffaf0"/><rect x="32" y="-40" width="13" height="4" fill="#22b07f"/><path d="M33 -50 L38.500 -63 L44 -50 Z" fill="#22b07f"/>
    <path d="M-6 2 V-10 Q-6 -16 0 -19 Q6 -16 6 -10 V2 Z" fill="#a0623a"/><g class="aWin" fill="#7cc7ea"><path d="M-21 -4 V-12 Q-21 -15 -17.500 -17 Q-14 -15 -14 -12 V-4 Z"/><path d="M14 -4 V-12 Q14 -15 17.500 -17 Q21 -15 21 -12 V-4 Z"/></g></g>
  ${[[438, 92, .8], [452, 97, .62, '#3cb768'], [553, 80, .6], [648, 80, .55, '#3cb768'], [754, 92, .85], [772, 98, .6, '#3cb768'], [400, 128, 1], [380, 98, .7], [820, 100, .7],
    [300, 104, .9], [260, 160, 1.3], [180, 120, 1, '#3cb768'], [90, 150, 1.3], [900, 108, .9, '#3cb768'], [960, 165, 1.3], [1060, 124, 1], [1140, 160, 1.3, '#3cb768'],
    [452, 168, 1.05], [845, 150, 1.05], [300, 330, 1.9], [140, 300, 1.7, '#3cb768'], [910, 330, 1.9], [1080, 310, 1.7]].map((a) => tree(...a)).join('')}
</svg>`;

const kid = `<g class="aKid"><ellipse cx="0" cy="-1" rx="34" ry="8" fill="#14533a" opacity=".35"/>
  <rect x="-30" y="-84" width="60" height="50" rx="14" fill="#e98a2c"/>
  <path d="M-13 -40 V-10 M13 -40 V-10" stroke="#2c4a6e" stroke-width="17"/><path d="M-26 -3 q0 -11 13 -11 q9 0 9 11 z M26 -3 q0 -11 -13 -11 q-9 0 -9 11 z" fill="#fff"/><path d="M-27 -3 h24 M27 -3 h-24" stroke="#e8503a" stroke-width="4" stroke-linecap="round"/>
  <path d="M-21 -74 L-36 -50" stroke="#2f9e52" stroke-width="14" stroke-linecap="round"/><circle cx="-38" cy="-45" r="7" fill="#f1c9a0"/>
  <path d="M-25 -76 Q-24 -86 -12 -86 H12 Q24 -86 25 -76 L27 -36 Q0 -29 -27 -36 Z" fill="#37b25e"/>
  <path d="M-16 -86 L-14 -36 M16 -86 L14 -36" stroke="#ffc928" stroke-width="6"/><path d="M-8 -52 h16 v7 q-8 7 -16 0 z" fill="#1f7f43"/>
  <g class="aArm"><path d="M21 -76 L43 -94" stroke="#37b25e" stroke-width="14" stroke-linecap="round"/><circle cx="48" cy="-99" r="8" fill="#f1c9a0"/></g>
  <circle cx="-27" cy="-106" r="6" fill="#e6b98d"/><circle cx="27" cy="-106" r="6" fill="#e6b98d"/>
  <path d="M-28 -110 a28 27 0 0 0 56 0 v-8 h-56 z" fill="#f1c9a0"/><path d="M-28 -110 q8 -3 10 -12 h36 q2 9 10 12 v-14 h-56 z" fill="#4a2c1c"/>
  <ellipse cx="-11" cy="-105" rx="3.800" ry="5" fill="#27303a"/><ellipse cx="11" cy="-105" rx="3.800" ry="5" fill="#27303a"/><circle cx="-9.500" cy="-107" r="1.500" fill="#fff"/><circle cx="12.500" cy="-107" r="1.500" fill="#fff"/>
  <path d="M-8 -96 q8 9 16 0 z" fill="#b5422f"/><circle cx="-19" cy="-97" r="4" fill="#f09a86" opacity=".7"/><circle cx="19" cy="-97" r="4" fill="#f09a86" opacity=".7"/>
  <g transform="translate(0 -9)"><path d="M-46 -114 Q0 -100 46 -114 Q24 -146 0 -162 Q-24 -146 -46 -114 Z" fill="#1f7f43"/><path d="M-46 -114 Q0 -100 46 -114" stroke="#ffc928" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M0 -160 Q-18 -138 -24 -112 M0 -160 Q18 -138 24 -112 M0 -160 V-108" stroke="#fff" opacity=".2" stroke-width="2" fill="none"/>
  <path d="M0 -160 q3 -20 24 -18 q-3 20 -24 18 z" fill="#8be08b"/><path d="M1 -161 q10 -4 16 -12" stroke="#2f9e52" stroke-width="1.800" fill="none"/></g></g>`;

const kitten = `<g id="aKucing" class="aTap" role="button" tabindex="0" aria-label="Kucing, ketuk untuk mendengar suaranya" transform="translate(95 246)">
  <rect x="-32" y="-62" width="66" height="66" fill="transparent"/><g class="aIn"><ellipse cx="0" cy="0" rx="25" ry="6" fill="#14533a" opacity=".3"/>
  <path d="M16 -8 q22 0 16 -22" stroke="#f0963c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-19 0 Q-21 -30 0 -32 Q21 -30 19 0 Z" fill="#f7a94e"/><path d="M-9 0 Q-9 -18 0 -20 Q9 -18 9 0 Z" fill="#fff1dc"/>
  <path d="M-21 -40 L-19 -61 L-4 -52 Z M21 -40 L19 -61 L4 -52 Z" fill="#f7a94e"/><path d="M-17 -46 L-16 -55 L-9 -51 Z M17 -46 L16 -55 L9 -51 Z" fill="#f9b7a4"/><ellipse cx="0" cy="-38" rx="22" ry="17.500" fill="#f7a94e"/>
  <path d="M0 -55 v8 M-7 -54 v6 M7 -54 v6" stroke="#dc7f28" stroke-width="3" stroke-linecap="round"/><circle cx="-9" cy="-39" r="3.600" fill="#27303a"/><circle cx="9" cy="-39" r="3.600" fill="#27303a"/><circle cx="-8" cy="-40.500" r="1.200" fill="#fff"/><circle cx="10" cy="-40.500" r="1.200" fill="#fff"/>
  <path d="M-2.500 -34 h5 l-2.500 3 z" fill="#d9583f"/><path d="M-5 -29 q2.500 2.500 5 -1 q2.500 3.500 5 1" stroke="#8a4a24" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M-15 -33 h-12 M-15 -30 l-11 3 M15 -33 h12 M15 -30 l11 3" stroke="#fff" stroke-width="1.300" stroke-linecap="round"/></g></g>`;

const chick = `<g id="aAyam" class="aTap" role="button" tabindex="0" aria-label="Anak ayam, ketuk untuk mendengar suaranya" transform="translate(292 256)">
  <rect x="-26" y="-50" width="52" height="54" fill="transparent"/><g class="aIn"><ellipse cx="0" cy="0" rx="19" ry="5" fill="#14533a" opacity=".3"/><path d="M-6 -8 v8 M6 -8 v8" stroke="#ef8a2b" stroke-width="3.500" stroke-linecap="round"/>
  <path d="M0 -44 q-6 -9 1 -10 q0 4 4 3 q1 5 -5 7 z" fill="#f2b92f"/><path d="M-20 -22 Q-20 -45 0 -45 Q20 -45 20 -22 Q20 -5 0 -5 Q-20 -5 -20 -22 Z" fill="#ffd84d"/><path d="M-20 -24 q-9 6 -3 13 q8 -2 9 -10 z M20 -24 q9 6 3 13 q-8 -2 -9 -10 z" fill="#f2b92f"/>
  <circle cx="-7" cy="-30" r="3" fill="#27303a"/><circle cx="7" cy="-30" r="3" fill="#27303a"/><path d="M-4.500 -26 h9 l-4.500 6 z" fill="#ef8a2b"/><circle cx="-12" cy="-24" r="2.800" fill="#f79b7b" opacity=".7"/><circle cx="12" cy="-24" r="2.800" fill="#f79b7b" opacity=".7"/></g></g>`;

const post = `<g transform="translate(330 176)"><ellipse cx="0" cy="0" rx="15" ry="4" fill="#14533a" opacity=".3"/><path d="M0 0 V-46" stroke="#fff" stroke-width="6" stroke-linecap="round"/><ellipse cx="0" cy="-2" rx="9" ry="3.500" fill="#fff"/>
  <g class="aDisc"><circle cx="0" cy="-62" r="23" fill="#fff"/><circle cx="0" cy="-62" r="18.500" fill="#1fb5a0"/><path d="M-9 -53 Q-10 -73 10 -72 Q11 -53 -9 -53 Z" fill="#d9fbe9"/><path d="M-10 -51 Q-3 -61 5 -67" stroke="#1fb5a0" stroke-width="2.500" fill="none" stroke-linecap="round"/></g></g>`;

const pin = `<g transform="translate(62 160)"><ellipse cx="0" cy="0" rx="9" ry="3" fill="#14533a" opacity=".3"/><g class="aPin"><path d="M0 -4 L-9 -22 A20 20 0 1 1 9 -22 Z" fill="#fff"/><circle cx="0" cy="-39" r="15.500" fill="#ff7a45"/><rect x="-3" y="-49" width="6" height="12" rx="3" fill="#fff"/><circle cx="0" cy="-32" r="3.200" fill="#fff"/></g></g>`;

$('awalTanah').innerHTML = ground;
$('awalTokoh').insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 390 270" preserveAspectRatio="xMidYMax meet">
  <g transform="translate(195 238)" aria-hidden="true"><ellipse class="aRing" rx="92" ry="24"/><ellipse class="aRing r2" rx="92" ry="24"/><ellipse rx="56" ry="14.500" fill="#fff" opacity=".45"/></g>
  <g aria-hidden="true">${pin}${post}</g>${kitten}
  <g transform="translate(195 240) scale(1.22)" aria-hidden="true">${kid}</g>${chick}
  <g id="aUhu" class="aTap" role="button" tabindex="0" aria-label="Uhu, ketuk untuk menyapa"><svg class="owl2d" x="56" y="28" width="82" height="92" viewBox="0 0 100 112">${owlInner('menyapa')}</svg></g></svg>`);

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
  const tap = (id, fn) => {
    const el = $(id), run = () => { el.classList.remove('hop'); void el.getBoundingClientRect(); el.classList.add('hop'); fn(); };
    el.addEventListener('click', run);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  };
  tap('aKucing', () => sound() && play('meow')); tap('aAyam', () => sound() && play('chirp')); tap('aUhu', greet);
  $('awalProfil').onclick = profile; $('btnLencana').onclick = badges; $('btnSuara').onclick = toggleVoice;
  for (const id of ['awalProfil', 'btnLencana', 'btnSuara']) $(id).disabled = false;
}
export function updateAwal({ lv, frac, title, avatar, voice }) {
  $('awalLv').textContent = `Level ${lv}`; $('awalGelar').textContent = title; $('awalXp').style.width = (frac * 100).toFixed(1) + '%';
  if (avatar) $('awalFoto').innerHTML = avatar;
  $('btnSuara').setAttribute('aria-pressed', voice); $('btnSuara').classList.toggle('mati', !voice);
  $('suaraTeks').textContent = voice ? 'Suara nyala' : 'Suara mati';
}
