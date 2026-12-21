// Penggambaran peta medan nyata (gaya game jalan-jalan): tanah hijau, jalan krem,
// gedung timbul, air biru, taman, lapangan. Hanya menggambar; data dari medan.js.

const COL = {
  ground: ['#a6dc97', '#8fcf85'],
  park: '#86cc78', wood: '#6fb766', school: '#c7e5a6', pitch: '#74c27a', plaza: '#eee6c8', parking: '#cfd6d4',
  water: '#58c3ee', waterEdge: '#9fe0fa',
  roadEdge: '#7f9f8a', road: '#fbf3d2', path: '#f3e6b4', steps: '#d9c28a',
  bTop: '#e9e4f6', bSide: '#b3abd0', bEdge: '#9a91bd',
  barrier: '#7b5a3c',
};

// tp(p) -> {sx, sy}; ppm = piksel per meter
export function drawTerrain(ctx, feats, tp, ppm, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.ground[0]); g.addColorStop(1, COL.ground[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!feats) return;
  const path = (f) => {
    ctx.beginPath();
    for (const ring of [...f.rings, ...(f.holes || [])]) ring.forEach((p, i) => { const s = tp(p); i ? ctx.lineTo(s.sx, s.sy) : ctx.moveTo(s.sx, s.sy); });
  };
  const fill = (k, color, stroke) => {
    for (const f of feats) if (f.k === k) {
      path(f); ctx.fillStyle = color; ctx.fill('evenodd');
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
    }
  };
  const lines = (k, color, wMin, dash) => {
    for (const f of feats) if (f.k === k) {
      ctx.lineWidth = Math.max(wMin, f.w * ppm); ctx.strokeStyle = color; ctx.setLineDash(dash || []);
      path(f); ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  fill('school', COL.school); fill('park', COL.park); fill('wood', COL.wood); fill('pitch', COL.pitch, 'rgba(255,255,255,.7)');
  fill('plaza', COL.plaza); fill('parking', COL.parking);
  fill('water', COL.water, COL.waterEdge);
  // sungai / selokan
  for (const f of feats) if (f.k === 'waterline') { ctx.lineWidth = Math.max(3, f.w * ppm); ctx.strokeStyle = COL.water; path(f); ctx.stroke(); }
  // jalan: tepi dulu, lalu isi
  for (const f of feats) if (f.k === 'road') { ctx.lineWidth = Math.max(7, f.w * ppm) + 4; ctx.strokeStyle = COL.roadEdge; path(f); ctx.stroke(); }
  lines('road', COL.road, 7);
  lines('path', COL.path, 4, [Math.max(6, ppm * 1.5), Math.max(4, ppm)]);
  lines('steps', COL.steps, 4, [2, 3]);
  // gedung timbul (sisi bawah lalu atap)
  const lift = Math.max(3, Math.min(9, ppm * 0.9));
  for (const f of feats) if (f.k === 'building') {
    ctx.save(); ctx.translate(0, lift * 0.6); path(f); ctx.fillStyle = COL.bSide; ctx.fill('evenodd'); ctx.restore();
    ctx.save(); ctx.translate(0, -lift * 0.4); path(f); ctx.fillStyle = COL.bTop; ctx.fill('evenodd');
    ctx.strokeStyle = COL.bEdge; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  }
  lines('barrier', COL.barrier, 2.5);
}

// Redupkan dunia di luar area bermain
export function dimOutside(ctx, c0, rPx, W, H) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(c0.sx, c0.sy, rPx, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(20,50,30,.28)'; ctx.fill('evenodd');
  ctx.restore();
}

export function drawAttribution(ctx, text, W, H, bottom = 84) {
  ctx.save();
  ctx.font = '600 10px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(W - tw - 4, H - bottom - 16, tw, 15);
  ctx.fillStyle = '#334'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(text, W - 9, H - bottom - 8.5);
  ctx.restore();
}

// Versi ringkas untuk radar mini: gedung & air sebagai blok, jalan sebagai garis
export function drawRadarTerrain(rctx, feats, toR, sc) {
  if (!feats) return;
  const path = (f) => { rctx.beginPath(); for (const ring of f.rings) ring.forEach((p, i) => { const q = toR(p); i ? rctx.lineTo(q.x, q.y) : rctx.moveTo(q.x, q.y); }); };
  rctx.lineJoin = 'round'; rctx.lineCap = 'round';
  for (const f of feats) if (f.k === 'road' || f.k === 'path') { rctx.lineWidth = Math.max(1.5, f.w * sc); rctx.strokeStyle = 'rgba(250,240,200,.45)'; path(f); rctx.stroke(); }
  for (const f of feats) if (f.k === 'water') { path(f); rctx.fillStyle = 'rgba(90,195,240,.6)'; rctx.fill(); }
  for (const f of feats) if (f.k === 'building') { path(f); rctx.fillStyle = 'rgba(225,220,245,.55)'; rctx.fill(); }
  for (const f of feats) if (f.k === 'barrier') { rctx.lineWidth = 1.5; rctx.strokeStyle = 'rgba(200,150,110,.8)'; path(f); rctx.stroke(); }
}
