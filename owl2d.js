// Uhu si burung hantu, gaya maskot hijau tosca (perut krem-mint, duduk di atas buku terbuka).
// Digambar ulang sebagai SVG buatan sendiri dengan 7 ekspresi:
// diam, menyapa, senang, berpikir, kaget, sedih, tidur.
export const OWL_EXPR = ['diam', 'menyapa', 'senang', 'berpikir', 'kaget', 'sedih', 'tidur'];

const C = {
  body: '#22b07f', dark: '#178a62', ring: '#0f6b4b', belly: '#c9f2dc', chev: '#8fd8b5',
  beak: '#f2a43a', blush: '#f49bb0', book: '#c9f2dc', bookLine: '#8fd8b5', pupil: '#16251f',
};

function eyes(ex) {
  const L = 36, R = 64, Y = 44;
  const ring = `<circle cx="${L}" cy="${Y}" r="14" fill="${C.ring}"/><circle cx="${R}" cy="${Y}" r="14" fill="${C.ring}"/>`;
  if (ex === 'menyapa' || ex === 'senang') { // mata tersenyum (lengkung)
    return ring + [L, R].map(x => `<path d="M${x - 8} ${Y + 3} q8 -10 16 0" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round"/>`).join('');
  }
  if (ex === 'tidur') {
    return ring + [L, R].map(x => `<path d="M${x - 8} ${Y - 1} q8 8 16 0" stroke="#7fd6b0" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('');
  }
  const big = ex === 'kaget' ? 11 : 10, pr = ex === 'kaget' ? 3.2 : 5;
  const dx = ex === 'berpikir' ? 2.5 : 0, dy = ex === 'berpikir' ? -3 : ex === 'sedih' ? 3 : 0;
  let s = ring + [L, R].map(x => `<circle cx="${x}" cy="${Y}" r="${big}" fill="#fff"/>` +
    `<g class="pupil"><circle cx="${x + dx}" cy="${Y + dy}" r="${pr}" fill="${C.pupil}"/><circle cx="${x + dx + 1.6}" cy="${Y + dy - 1.8}" r="1.4" fill="#fff"/></g>`).join('');
  if (ex === 'sedih') { // kelopak atas turun miring
    s += `<path d="M${L - 11} ${Y - 12} H${L + 11} V${Y - 6} L${L - 11} ${Y} Z" fill="${C.ring}"/>` +
         `<path d="M${R - 11} ${Y - 12} H${R + 11} V${Y} L${R - 11} ${Y - 6} Z" fill="${C.ring}"/>` +
         `<path d="M${L - 11} ${Y} L${L + 11} ${Y - 6} M${R - 11} ${Y - 6} L${R + 11} ${Y}" stroke="${C.ring}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  if (ex === 'diam' || ex === 'berpikir') s += `<g class="lids" style="transform:scaleY(0)"><circle cx="${L}" cy="${Y}" r="11" fill="${C.body}"/><circle cx="${R}" cy="${Y}" r="11" fill="${C.body}"/></g>`;
  return s;
}
function brows(ex) {
  if (ex === 'kaget') return `<path d="M26 26 q10 -6 20 0 M54 26 q10 -6 20 0" stroke="${C.ring}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  if (ex === 'berpikir') return `<path d="M26 28 q10 -8 20 -2 M55 29 q9 -2 19 1" stroke="${C.ring}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  if (ex === 'sedih') return `<path d="M25 29 L45 23 M55 23 L75 29" stroke="${C.ring}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  return '';
}
function extras(ex) {
  if (ex === 'senang') return `<g class="spark"><path d="M8 22 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 z" fill="#ffe27a"/><path d="M88 14 l1.5 -4.5 l1.5 4.5 l4.5 1.5 l-4.5 1.5 l-1.5 4.5 l-1.5 -4.5 l-4.5 -1.5 z" fill="#ffe27a"/></g>`;
  if (ex === 'berpikir') return `<g class="think"><circle cx="80" cy="16" r="2.6" fill="#8fd8b5"/><circle cx="87" cy="9" r="3.4" fill="#8fd8b5"/><circle cx="95" cy="3.5" r="2.4" fill="#8fd8b5"/></g>`;
  if (ex === 'kaget') return `<g class="bang"><rect x="86" y="2" width="5" height="13" rx="2.5" fill="${C.beak}"/><circle cx="88.5" cy="19.5" r="2.8" fill="${C.beak}"/></g>`;
  if (ex === 'tidur') return `<g class="zzz" fill="#8fd8b5" font-family="sans-serif" font-weight="700"><text x="80" y="18" font-size="10">z</text><text x="88" y="9" font-size="13">z</text></g>`;
  return '';
}

// Isi SVG (viewBox 0 0 100 112)
export function owlInner(ex = 'diam') {
  if (!OWL_EXPR.includes(ex)) ex = 'diam';
  const blush = ex === 'menyapa' || ex === 'senang'
    ? `<ellipse cx="22" cy="56" rx="5" ry="3" fill="${C.blush}" opacity=".8"/><ellipse cx="78" cy="56" rx="5" ry="3" fill="${C.blush}" opacity=".8"/>` : '';
  const wingR = ex === 'menyapa'
    ? `<g class="wingR wave"><path d="M80 62 q20 -10 16 -30 q-10 6 -18 18 z" fill="${C.dark}"/></g>`
    : `<g class="wingR"><path d="M80 52 q12 16 4 40 q-8 -4 -10 -18 z" fill="${C.dark}"/></g>`;
  return `<g class="owlBody ex-${ex}">
    <path d="M24 30 L26 6 L40 20 Z" fill="${C.body}"/><path d="M76 30 L74 6 L60 20 Z" fill="${C.body}"/>
    <path d="M50 14 C80 14 88 36 86 60 C84 86 70 98 50 98 C30 98 16 86 14 60 C12 36 20 14 50 14 Z" fill="${C.body}"/>
    <g class="wingL"><path d="M20 52 q-12 16 -4 40 q8 -4 10 -18 z" fill="${C.dark}"/></g>${wingR}
    <ellipse cx="50" cy="76" rx="21" ry="20" fill="${C.belly}"/>
    <path d="M41 70 q4 3 8 0 M51 70 q4 3 8 0 M45 79 q5 3 10 0 M42 88 q4 2 8 0 M52 88 q4 2 8 0" stroke="${C.chev}" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${eyes(ex)}${brows(ex)}${blush}
    <path d="M46 55 L54 55 L50 63 Z" fill="${C.beak}"/>
    <path d="M40 98 v4 M44 98 v4 M56 98 v4 M60 98 v4" stroke="${C.beak}" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 102 Q32 96 50 103 Q68 96 86 102 L86 108 Q68 102 50 109 Q32 102 14 108 Z" fill="${C.book}"/>
    <path d="M50 103 V109 M22 103 Q36 99 47 104 M53 104 Q64 99 78 103" stroke="${C.bookLine}" stroke-width="1.4" fill="none"/>
    ${extras(ex)}
  </g>`;
}
export function owlSVG(ex = 'diam', size = 40) {
  return `<svg class="owl2d" viewBox="0 0 100 112" width="${size}" height="${Math.round(size * 1.12)}" aria-label="Uhu (${ex})">${owlInner(ex)}</svg>`;
}
