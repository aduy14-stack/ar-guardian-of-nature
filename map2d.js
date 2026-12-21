// Peta petualangan 2D (tampilan "Peta"). Dipisah dari go.js agar mudah diganti,
// misalnya dengan peta dunia nyata. go.js memanggil drawMap() tiap bingkai dan mapView() untuk ketukan.
//
// g (data dari go.js): { R, P, hasFix, mode, acc, heading, walking, walkPhase, reach, stations, stationUsed,
//   missions:[{ref, c, done, revealed}], items:[{ref, revealed}], guide:{x,y}|null, guideSt:{x,y}|null, thumb(id) -> Image|null }

const deco = [];
for (let i = 0; i < 160; i++) deco.push({ u: Math.random() * 2 - 1, v: Math.random() * 2 - 1, k: Math.random(), s: 0.6 + Math.random() * 0.8 });

export function mapView(W, H, R) {
  const top = 150, bottom = 170; // ruang untuk HUD atas dan legenda bawah
  const cx = W / 2, cy = top + (H - top - bottom) / 2;
  const ppm = (Math.min(W, H - top - bottom) / 2 - 12) / (R * 1.08);
  return { cx, cy, ppm };
}
export const toScreen = (v, p) => ({ sx: v.cx + p.x * v.ppm, sy: v.cy - p.y * v.ppm });

function tree(ctx, x, y, s, dark) {
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x + 3 * s, y + 4 * s, 11 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = dark ? '#21412b' : '#2c5737';
  ctx.beginPath(); ctx.arc(x, y - 4 * s, 11 * s, 0, 7); ctx.fill();
  ctx.fillStyle = dark ? '#2d5638' : '#3b6e46';
  ctx.beginPath(); ctx.arc(x - 3 * s, y - 7 * s, 6 * s, 0, 7); ctx.fill();
}
function pin(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.9);
  ctx.bezierCurveTo(x - r * 1.1, y + r * 0.6, x - r, y - r * 1.1, x, y - r);
  ctx.bezierCurveTo(x + r, y - r * 1.1, x + r * 1.1, y + r * 0.6, x, y + r * 1.9);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = stroke; ctx.stroke();
}
function label(ctx, txt, x, y, bg = 'rgba(13,24,18,.72)', fg = '#f3ead6') {
  ctx.font = '600 11px Lexend, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + 12;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 9, w, 18, 9); ctx.fill();
  ctx.fillStyle = fg; ctx.fillText(txt, x, y + 0.5);
}

export function drawMap(ctx, W, H, t, g) {
  const R = g.R, v = mapView(W, H, R);
  // Medan: hijau hutan dengan garis kontur
  const bg = ctx.createRadialGradient(v.cx, v.cy, 10, v.cx, v.cy, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#4f7a4f'); bg.addColorStop(0.55, '#38603c'); bg.addColorStop(1, '#1d3524');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(243,234,214,.06)'; ctx.lineWidth = 1;
  for (let k = 1; k < 14; k++) { ctx.beginPath(); ctx.ellipse(v.cx + 30, v.cy - 20, k * 34, k * 27, 0.3, 0, 7); ctx.stroke(); }
  const c0 = toScreen(v, { x: 0, y: 0 });
  // Area aman (lingkaran bermain)
  const rr = R * v.ppm;
  const sg = ctx.createRadialGradient(c0.sx, c0.sy, rr * 0.2, c0.sx, c0.sy, rr);
  sg.addColorStop(0, 'rgba(243,234,214,.20)'); sg.addColorStop(1, 'rgba(243,234,214,.10)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(c0.sx, c0.sy, rr, 0, 7); ctx.fill();
  // Pepohonan dan rumput (pohon di luar area, rumput di dalam)
  const span = Math.max(W, H) / v.ppm;
  for (const d of deco) {
    const p = { x: d.u * span * 0.6, y: d.v * span * 0.6 }, { sx, sy } = toScreen(v, p);
    const inside = Math.hypot(p.x, p.y) < R;
    if (!inside && d.k > 0.45) tree(ctx, sx, sy, d.s, d.k > 0.8);
    else if (inside && d.k > 0.82) { ctx.fillStyle = 'rgba(160,200,120,.35)'; ctx.beginPath(); ctx.ellipse(sx, sy, 4, 2, 0, 0, 7); ctx.fill(); }
  }
  ctx.setLineDash([10, 8]); ctx.lineWidth = 2.5; ctx.strokeStyle = '#e3c789';
  ctx.beginPath(); ctx.arc(c0.sx, c0.sy, rr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, 'AREA AMAN', c0.sx, c0.sy - rr - 2, 'rgba(201,164,92,.92)', '#0f1d15');

  // Pos (checkpoint awal)
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(c0.sx, c0.sy + 10, 14, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9a45c'; ctx.beginPath(); ctx.moveTo(c0.sx - 13, c0.sy + 9); ctx.lineTo(c0.sx, c0.sy - 12); ctx.lineTo(c0.sx + 13, c0.sy + 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a4520'; ctx.beginPath(); ctx.moveTo(c0.sx - 4, c0.sy + 9); ctx.lineTo(c0.sx, c0.sy - 1); ctx.lineTo(c0.sx + 4, c0.sy + 9); ctx.fill();
  label(ctx, 'Pos', c0.sx, c0.sy + 22);

  // Garis petunjuk arah (hanya ke misi yang sudah terlihat, dan ke Pos Hijau terdekat bila kantong menipis)
  const P0 = g.hasFix ? toScreen(v, g.P) : null;
  const guide = (to, col) => {
    if (!P0 || !to) return;
    const q = toScreen(v, to);
    ctx.save(); ctx.setLineDash([3, 7]); ctx.lineDashOffset = -t / 60; ctx.lineCap = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.moveTo(P0.sx, P0.sy); ctx.lineTo(q.sx, q.sy); ctx.stroke(); ctx.restore();
  };
  guide(g.guideSt, 'rgba(120,200,190,.85)');
  guide(g.guide, 'rgba(227,199,137,.95)');

  // Pos Hijau
  for (const st of g.stations || []) {
    const { sx, sy } = toScreen(v, st), used = g.stationUsed(st);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(sx, sy + 12, 11, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = used ? '#77748a' : '#3c8f86'; ctx.beginPath(); ctx.arc(sx, sy, 12, 0, 7); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#f3ead6'; ctx.stroke();
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(t / 900) * 0.2); // daun
    ctx.fillStyle = '#f3ead6'; ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 6.5, 0.6, 0, 7); ctx.fill(); ctx.restore();
    label(ctx, used ? 'Pos Hijau · isi ulang' : 'Pos Hijau', sx, sy + 24);
  }
  if (g.hasFix) {
    // Sampah yang terlihat
    for (const it of g.items) {
      if (!it.revealed) continue;
      const { sx, sy } = toScreen(v, it.ref);
      ctx.fillStyle = 'rgba(169,224,179,.9)'; ctx.beginPath(); ctx.arc(sx, sy, 5 + Math.sin(t / 300) * 0.8, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0f1d15'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Misi
    for (const m of g.missions) {
      const { sx, sy } = toScreen(v, m.ref);
      if (m.done) {
        ctx.fillStyle = '#5d9a68'; ctx.beginPath(); ctx.arc(sx, sy, 11, 0, 7); ctx.fill();
        ctx.strokeStyle = '#f3ead6'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx - 1, sy + 4); ctx.lineTo(sx + 5, sy - 4); ctx.stroke();
        continue;
      }
      if (!m.revealed) continue;
      const near = Math.hypot(m.ref.x - g.P.x, m.ref.y - g.P.y) <= g.reach;
      const pr = 22 + (Math.sin(t / 300) + 1) * 5;
      ctx.strokeStyle = near ? 'rgba(227,199,137,.95)' : 'rgba(227,199,137,.5)'; ctx.lineWidth = near ? 3 : 2;
      ctx.beginPath(); ctx.arc(sx, sy, pr, 0, 7); ctx.stroke();
      pin(ctx, sx, sy - 22, 15, '#f7f1e3', '#c9a45c');
      const img = g.thumb(m.ref.id);
      if (img && img.complete && img.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.arc(sx, sy - 22, 13, 0, 7); ctx.clip(); ctx.drawImage(img, sx - 15, sy - 37, 30, 30); ctx.restore(); }
      label(ctx, near ? 'Ketuk untuk membantu' : m.c.name, sx, sy + 16, near ? 'rgba(201,164,92,.95)' : undefined, near ? '#0f1d15' : undefined);
    }
  }
  // Pemain
  if (P0) {
    const { sx, sy } = P0;
    if (g.mode === 'gps' && g.acc) {
      ctx.fillStyle = 'rgba(127,182,255,.13)'; ctx.beginPath(); ctx.arc(sx, sy, Math.min(g.acc, R * 2) * v.ppm, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(243,234,214,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.arc(sx, sy, g.reach * v.ppm, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    // kerucut arah pandang
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(g.heading);
    const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, 46); cg.addColorStop(0, 'rgba(127,182,255,.5)'); cg.addColorStop(1, 'rgba(127,182,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.closePath(); ctx.fill();
    const bob = g.walking ? Math.abs(Math.sin(g.walkPhase)) * 1.5 : 0;
    ctx.translate(0, -bob);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(1, 2, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#2f6fd6'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-4.5, 4); ctx.lineTo(0, 2); ctx.lineTo(4.5, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    label(ctx, 'Menunggu sinyal GPS…', W / 2, v.cy + 60);
  }
}
