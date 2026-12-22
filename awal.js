// Menu awal: pemandangan peta (langit ikut jam di HP), tokoh, dan lembar "Siap berangkat?" / "Cara main".
// Hanya tampilan. Janji, luas area, dan tombol mulai tetap diurus go.js.
import { owlInner } from './owl2d.js';
import { CHAR } from './characters.js';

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

// ---------- Tim penjaga (versi B): pemain, siswi, Dimas, Kevin, Bu Siti, Pak Yohanes ----------
const face = (skin, { cheek = '#f09a86', mouth = 'open' } = {}) => `
  <ellipse cx="-10" cy="-105" rx="3.700" ry="4.900" fill="#27303a"/><ellipse cx="10" cy="-105" rx="3.700" ry="4.900" fill="#27303a"/><circle cx="-8.600" cy="-107" r="1.500" fill="#fff"/><circle cx="11.400" cy="-107" r="1.500" fill="#fff"/>
  ${mouth === 'open' ? '<path d="M-8 -96 q8 10 16 0 z" fill="#b5422f"/>' : '<path d="M-7 -96 q7 6 14 0" stroke="#8a3a2a" stroke-width="2.200" fill="none" stroke-linecap="round"/>'}
  <circle cx="-18" cy="-97" r="4" fill="${cheek}" opacity=".6"/><circle cx="18" cy="-97" r="4" fill="${cheek}" opacity=".6"/>`;
const shade = `<ellipse cx="0" cy="-1" rx="32" ry="7" fill="#14533a" opacity=".32"/>`;
const shoes = (c) => `<path d="M-25 -3 q0 -10 12 -10 q9 0 9 10 z M25 -3 q0 -10 -12 -10 q-9 0 -9 10 z" fill="${c}"/>`;
const arm = (d, c, hx, hy, skin) => `<path d="${d}" stroke="${c}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="${hx}" cy="${hy}" r="7.200" fill="${skin}"/>`;
const shirt = (c) => `<path d="M-24 -76 Q-23 -86 -12 -86 H12 Q23 -86 24 -76 L25 -38 Q0 -32 -25 -38 Z" fill="${c}"/>`;

const siswi = `${shade}${shoes('#27303a')}<path d="M-22 -44 L-28 -9 Q0 -3 28 -9 L22 -44 Z" fill="#c9302c"/><path d="M-10 -40 L-13 -7 M10 -40 L13 -7" stroke="#a3211f" stroke-width="2"/>
  ${shirt('#fff')}<path d="M-3 -62 h6 l2 16 l-5 5 l-5 -5 z" fill="#c9302c"/>${arm('M-21 -74 L-31 -56 L-17 -50', '#f4f7f8', -14, -50, '#e2ab7f')}
  <circle cx="0" cy="-106" r="29.500" fill="#fff"/><path d="M-29 -102 Q-36 -74 -22 -67 Q0 -56 22 -67 Q36 -74 29 -102 Z" fill="#fff"/><path d="M-24 -74 Q0 -60 24 -74" stroke="#d5e4e6" stroke-width="2" fill="none"/>
  <ellipse cx="0" cy="-104" rx="22.500" ry="21.500" fill="#e8b48a"/><path d="M-21 -112 Q0 -132 21 -112" stroke="#dfeaec" stroke-width="3" fill="none"/>${face('')}
  <g class="aArmL">${arm('M20 -74 L36 -60', '#f4f7f8', 39, -57, '#e2ab7f')}<path d="M28 -60 h24 l-3.500 20 h-17 z" fill="#d9774a"/><rect x="26" y="-63" width="28" height="7" rx="3" fill="#e88c5e"/><path d="M40 -62 V-82" stroke="#3c9a4e" stroke-width="3"/><path d="M40 -72 q-17 1 -17 -14 q16 -2 17 14 z M40 -78 q0 -18 17 -18 q1 17 -17 18 z" fill="#6fd66b"/></g>`;

const dimas = `${shade}<path d="M-12 -40 V-12 M12 -40 V-12" stroke="#c9302c" stroke-width="16.500"/>${shoes('#27303a')}
  ${arm('M20 -74 L34 -52', '#f4f7f8', 36, -47, '#c98d5f')}${shirt('#fff')}<path d="M-9 -86 L0 -76 L9 -86" fill="none" stroke="#d5e4e6" stroke-width="3"/><path d="M-3 -76 h6 l2 22 l-5 6 l-5 -6 z" fill="#c9302c"/><rect x="8" y="-68" width="10" height="10" rx="2" fill="#eef3f4"/>
  <g class="aArm k">${arm('M-20 -76 L-40 -96', '#f4f7f8', -44, -101, '#c98d5f')}</g>
  <circle cx="-26" cy="-105" r="5.500" fill="#b97e52"/><circle cx="26" cy="-105" r="5.500" fill="#b97e52"/><circle cx="0" cy="-107" r="26.500" fill="#cf9467"/><path d="M-27 -110 q6 -2 8 -10 h38 q2 8 8 10 v-10 h-54 z" fill="#231713"/>${face('', { cheek: '#d9654a' })}
  <path d="M-28 -117 Q-28 -141 0 -141 Q28 -141 28 -117 Z" fill="#d6312c"/><path d="M-9 -118 Q-9 -140 0 -141 Q9 -140 9 -118 Z" fill="#fff"/><path d="M-30 -117 Q0 -128 30 -117 Q26 -108 0 -111 Q-26 -108 -30 -117 Z" fill="#b7221f"/><circle cx="0" cy="-141" r="2.500" fill="#b7221f"/>`;

const kevin = `${shade}<path d="M-12 -40 V-12 M12 -40 V-12" stroke="#c9302c" stroke-width="16.500"/>${shoes('#27303a')}
  ${arm('M-20 -74 L-34 -52', '#f4f7f8', -36, -47, '#f0c7a0')}${shirt('#fff')}<path d="M-9 -86 L0 -76 L9 -86" fill="none" stroke="#d5e4e6" stroke-width="3"/><path d="M-3 -76 h6 l2 22 l-5 6 l-5 -6 z" fill="#c9302c"/>
  ${arm('M20 -74 L36 -54', '#f4f7f8', 38, -49, '#f0c7a0')}<path d="M27 -44 Q22 -18 27 -8 Q39 -2 52 -8 Q56 -20 49 -44 Q38 -50 27 -44 Z" fill="#2d9c5c"/><path d="M27 -44 Q38 -52 49 -44" stroke="#1f7f43" stroke-width="3" fill="none"/><path d="M34 -17 l4.500 -9 l5 9 z" fill="none" stroke="#fff" stroke-width="2.800" stroke-linejoin="round"/>
  <circle cx="-26" cy="-105" r="5.500" fill="#e6b98d"/><circle cx="26" cy="-105" r="5.500" fill="#e6b98d"/><circle cx="0" cy="-107" r="26.500" fill="#f6d0ab"/>${face('')}
  <path d="M-28 -106 Q-33 -138 0 -139 Q33 -138 28 -106 Q24 -110 23 -118 Q14 -114 10 -121 Q3 -113 -5 -120 Q-10 -113 -16 -119 Q-24 -114 -28 -106 Z" fill="#2b1d18"/><path d="M-14 -131 Q0 -137 12 -132" stroke="#5a443b" stroke-width="3" fill="none" stroke-linecap="round"/>`;

const buSiti = `<ellipse cx="0" cy="-1" rx="38" ry="8" fill="#14533a" opacity=".32"/><path d="M-20 -3 q0 -8 9 -8 h22 q9 0 9 8 z" fill="#7a5236"/>
  ${arm('M-24 -86 L-41 -62', '#8cc0dc', -43, -56, '#d9a074')}<path d="M-26 -88 Q-24 -100 0 -100 Q24 -100 26 -88 L35 -10 Q0 0 -35 -10 Z" fill="#9fcde6"/><path d="M-10 -52 L-15 -8 M10 -52 L15 -8" stroke="#84b8d4" stroke-width="2.500"/>
  <g class="aArm">${arm('M23 -88 L42 -106', '#8cc0dc', 46, -111, '#d9a074')}</g>
  <g transform="translate(0 -20)"><circle cx="0" cy="-106" r="30" fill="#7b3fb0"/><path d="M-29 -104 Q-42 -66 -20 -54 L0 -36 L20 -54 Q42 -66 29 -104 Z" fill="#7b3fb0"/><path d="M-22 -72 Q2 -54 24 -76 M-14 -60 Q4 -50 18 -62" stroke="#63309a" stroke-width="2.500" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="-104" rx="22.500" ry="21.500" fill="#dba67b"/><path d="M-21 -111 Q0 -132 21 -111" stroke="#9058c4" stroke-width="3.500" fill="none"/>
  <path d="M-15 -103 q5 -7 10 0 M5 -103 q5 -7 10 0" stroke="#27303a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-18 -100 l-3 2 M18 -100 l3 2 M-13 -92 q-2 3 0 6 M13 -92 q2 3 0 6" stroke="#b57f55" stroke-width="1.600" stroke-linecap="round" fill="none"/><path d="M-8 -95 q8 9 16 0 z" fill="#b5422f"/><circle cx="-16" cy="-96" r="3.800" fill="#e0785c" opacity=".55"/><circle cx="16" cy="-96" r="3.800" fill="#e0785c" opacity=".55"/></g>`;

const pakYohanes = `<ellipse cx="0" cy="-1" rx="36" ry="8" fill="#14533a" opacity=".32"/><path d="M-13 -58 V-12 M13 -58 V-12" stroke="#b58553" stroke-width="19"/>${shoes('#fff')}
  <path d="M48 -2 V-148" stroke="#a8713f" stroke-width="5" stroke-linecap="round"/><path d="M40 -20 h16 l8 19 h-32 z" fill="#f2b92f"/><path d="M42 -2 v-9 M48 -2 v-11 M54 -2 v-9" stroke="#cf8f14" stroke-width="2"/><rect x="40" y="-25" width="16" height="6" rx="2" fill="#d6312c"/>
  <path d="M-30 -100 Q-28 -110 -14 -110 H14 Q28 -110 30 -100 L29 -54 Q0 -47 -29 -54 Z" fill="#27506e"/><path d="M-11 -110 L0 -98 L11 -110" fill="#1d3f58"/><path d="M0 -98 v14" stroke="#1d3f58" stroke-width="2.500"/>
  ${arm('M-26 -98 L-40 -80', '#27506e', -30, -60, '#e3b48c')}<path d="M-40 -78 L-31 -62" stroke="#e3b48c" stroke-width="10" stroke-linecap="round"/>
  ${arm('M26 -98 L41 -84', '#27506e', 48, -72, '#e3b48c')}
  <g transform="translate(0 -22)"><circle cx="-26" cy="-105" r="5.500" fill="#d4a37a"/><circle cx="26" cy="-105" r="5.500" fill="#d4a37a"/><circle cx="0" cy="-107" r="26.500" fill="#e9bd96"/>${face('')}
  <g fill="#fff" fill-opacity=".25" stroke="#27303a" stroke-width="2.400"><circle cx="-10.500" cy="-105" r="8.500"/><circle cx="10.500" cy="-105" r="8.500"/><path d="M-2 -106 q2 -2 4 0" fill="none"/></g>
  <path d="M-28 -110 Q-31 -137 2 -138 Q31 -137 28 -110 Q24 -113 23 -121 Q6 -119 -10 -126 Q-20 -122 -23 -119 Q-24 -113 -28 -110 Z" fill="#1f1815"/></g>`;

const orang = (id, nama, x, y, s, isi) => `<g id="${id}" class="aTap" role="button" tabindex="0" aria-label="${nama}, ketuk untuk menyapa" transform="translate(${x} ${y}) scale(${s})"><g class="aIn">${isi}</g></g>`;

$('awalTanah').innerHTML = ground;
$('awalTokoh').insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 390 290" preserveAspectRatio="xMidYMax meet">
  <g transform="translate(195 262)" aria-hidden="true"><ellipse class="aRing" rx="130" ry="24"/><ellipse class="aRing r2" rx="130" ry="24"/></g>
  ${orang('oSiti', 'Bu Siti', 116, 204, 1.08, buSiti)}${orang('oYohanes', 'Pak Yohanes', 262, 206, 1.1, pakYohanes)}
  ${orang('oDimas', 'Dimas', 58, 248, 1.04, dimas)}${orang('oKevin', 'Kevin', 326, 248, 1.04, kevin)}
  ${orang('oPemain', 'Penjaga Alam', 156, 274, 1.06, kid)}${orang('oSiswi', 'Siswi penjaga', 238, 274, 1.1, siswi)}
  <g id="aUhu" class="aTap" role="button" tabindex="0" aria-label="Uhu, ketuk untuk menyapa"><svg class="owl2d" x="4" y="14" width="64" height="72" viewBox="0 0 100 112">${owlInner('menyapa')}</svg></g></svg>`);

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
export function initAwal({ greet, profile, badges, toggleVoice }) {
  const tap = (id, fn) => {
    const el = $(id), run = () => { el.classList.remove('hop'); void el.getBoundingClientRect(); el.classList.add('hop'); fn(); };
    el.addEventListener('click', run);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  };
  tap('aUhu', () => greet('Halo, aku Uhu! Ketuk Mulai jelajah, lalu kita jaga alam bersama.'));
  const anak = CHAR['4c'].voice;
  tap('oPemain', () => greet('Aku siap menjaga alam. Kamu ikut, kan?', anak));
  tap('oSiswi', () => greet('Bibit ini mau kutanam. Yuk, rawat bersama!', anak));
  tap('oDimas', () => greet('Hai, aku Dimas! Ayo jelajahi halaman sekolah.', anak));
  tap('oKevin', () => greet('Aku Kevin. Kita pungut sampah bareng, yuk!', anak));
  tap('oSiti', () => greet('Assalamualaikum, Nak. Hati-hati di jalan, ya.', CHAR['4a'].voice));
  tap('oYohanes', () => greet('Selamat datang! Ayo kerja bakti bersama.', CHAR['4b'].voice));
  $('awalProfil').onclick = profile; $('btnLencana').onclick = badges; $('btnSuara').onclick = toggleVoice;
  for (const id of ['awalProfil', 'btnLencana', 'btnSuara']) $(id).disabled = false;
}
export function updateAwal({ lv, frac, title, avatar, voice }) {
  $('awalLv').textContent = `Level ${lv}`; $('awalGelar').textContent = title; $('awalXp').style.width = (frac * 100).toFixed(1) + '%';
  if (avatar) $('awalFoto').innerHTML = avatar;
  $('btnSuara').setAttribute('aria-pressed', voice); $('btnSuara').classList.toggle('mati', !voice);
  $('suaraTeks').textContent = voice ? 'Suara nyala' : 'Suara mati';
}
