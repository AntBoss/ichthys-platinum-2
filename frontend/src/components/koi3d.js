import { clamp, drawFin, halfWidth, smooth, smoothPath, spine } from "@/components/MigratingFish";

/* A butterfly koi drawn as a body with real volume. Each point of the spine carries an elliptical
   cross-section (wider than it is tall) that is rolled about the long axis and projected onto the
   page, so a barrel roll turns the back, the far flank and the pale underside towards the viewer
   while the silhouette stays rounded. The roll travels from the head to the tail, and the fins and
   veils lag further behind it, as if held back by the water. */
const TAU = Math.PI * 2;
const DEPTH = 0.8; // cross-section height relative to its width

// Roll angle of the body at time tau (the head leads, so later parts read an earlier time).
// Full: one whole turn. Half: over onto its back and back again. Glide: eases onto its side,
// holds there while it glides, then rights itself.
export function rollAt(k, tau) {
  if (k.rollStart == null) return 0;
  const p = clamp((tau - k.rollStart) / k.rollDur);
  if (k.rollKind === "half") return k.rollDir * Math.PI * (1 - Math.cos(TAU * p)) * 0.5;
  if (k.rollKind === "glide") return k.rollDir * 1.15 * smooth(clamp(p / 0.28)) * smooth(clamp((1 - p) / 0.28));
  return k.rollDir * TAU * smooth(p);
}

// A point given in cross-section coordinates (lateral X, dorsal Y) after rolling by f.
const lat = (X, Y, c, s) => X * c - Y * s;
const dep = (X, Y, c, s) => X * s + Y * c;

export function drawKoi3D(ctx, k) {
  const { L, ph, fl, pal: C } = k;
  const W = L * 0.15;
  const act = k.rollAct || 0;
  // The body bends and undulates more while it turns over.
  const wave = (s) => Math.sin(ph - s * 5.5) * L * 0.045 * s * s * (1 + act) + Math.sin(k.age * 6.5 - s * 4) * L * 0.03 * act * s;
  const body = spine(k, 0, 1, 18, wave);
  const at = (p, d) => [p.x + p.nx * d, p.y + p.ny * d];
  const sec = body.map((p) => {
    const w = W * halfWidth(p.s);
    const h = w * DEPTH;
    const f = rollAt(k, k.age - p.s * 0.22);
    const c = Math.cos(f);
    const s = Math.sin(f);
    return { p, w, h, c, s, ext: Math.hypot(w * c, h * s) };
  });

  ctx.save();
  ctx.globalAlpha = k.alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Butterfly veils: horizontal membranes that trail the roll, billowing as they turn edge-on.
  const tail = spine(k, 0.94, 1.85, 12, (s) => wave(Math.min(s, 1)) + Math.sin(fl * 1.15 - (s - 1) * 4.2) * L * 0.1 * (s - 0.94) ** 1.3);
  const veils = [];
  [-1, 1].forEach((side) => {
    const out = [];
    const inn = [];
    tail.forEach((p, i) => {
      const u = i / (tail.length - 1);
      const f = rollAt(k, k.age - 0.26 - u * 0.32);
      const c = Math.cos(f);
      const s = Math.sin(f);
      const billow = W * (0.25 + 0.55 * u) * Math.sin(fl * 1.3 - u * 4 + side * 2);
      const spread = W * (0.25 + 1.3 * Math.sin(u * Math.PI * 0.55)) * (1 + 0.25 * Math.sin(fl * 1.7 - u * 5 + side));
      const spreadIn = W * (0.1 + 0.12 * u) * (1 + 0.6 * Math.sin(fl * 1.3 - u * 4 + side * 2));
      out.push(at(p, lat(side * spread, billow, c, s)));
      inn.push(at(p, lat(side * spreadIn, billow * 0.3, c, s)));
    });
    veils.push({ out, inn });
  });

  // Pectoral and pelvic fins: set low on each flank, they follow the roll a beat late.
  const fins = [];
  [[0.18, 0.5, 1.45, 0], [0.55, 0.3, 0.75, 1.7]].forEach(([from, len, size, lag]) => {
    const seg = spine(k, from, from + len, 8, (s) => wave(Math.min(1, s)));
    [-1, 1].forEach((side) => {
      const dx = side * Math.cos(0.4);
      const dy = -Math.sin(0.4);
      let depth = 0;
      const out = [];
      const inn = [];
      seg.forEach((p, i) => {
        const u = i / (seg.length - 1);
        const w = W * halfWidth(Math.min(1, p.s));
        const f = rollAt(k, k.age - p.s * 0.22 - 0.14 - lag * 0.04);
        const c = Math.cos(f);
        const s = Math.sin(f);
        const ax = side * w * 0.9;
        const ay = -w * DEPTH * 0.35;
        const flare = W * size * (Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.08)) * 0.85 + 0.25 * u);
        const flutter = W * size * 0.35 * Math.sin(fl * 1.9 - u * 3.6 + side * 0.9 + lag);
        const ox = ax + dx * flare - dy * flutter;
        const oy = ay + dy * flare + dx * flutter;
        out.push(at(p, lat(ox, oy, c, s)));
        inn.push(at(p, lat(ax * 0.95, ay, c, s)));
        depth += dep(ox, oy, c, s);
      });
      fins.push({ out, inn, front: depth > 0 });
    });
  });
  // Dorsal fin: a ruffled membrane standing up from the back; seen from the side mid-roll.
  const dorsal = { tip: [], base: [], up: 0 };
  sec.slice(5, 14).forEach((q, i) => {
    const df = W * 0.6 * Math.sin((Math.PI * (i + 0.5)) / 9);
    const rf = W * 0.16 * Math.sin(fl * 2.2 - i * 0.9);
    dorsal.tip.push(at(q.p, lat(rf, q.h + df, q.c, q.s)));
    dorsal.base.push(at(q.p, lat(0, q.h * 0.9, q.c, q.s)));
    dorsal.up += q.c;
  });
  const drawDorsal = () => drawFin(ctx, dorsal.tip, dorsal.base, [0.5], C);
  const outline = [...sec.map((q) => at(q.p, q.ext)), ...sec.map((q) => at(q.p, -q.ext)).reverse()];

  // An opaque backing in the header's ivory under every part of the fish (veils, fins, dorsal
  // fin and body), so the translucent fins keep their look while nothing behind shows through:
  // the whole koi sits above the header lettering.
  ctx.fillStyle = C.backing;
  ctx.strokeStyle = C.backing;
  ctx.lineWidth = 1.6;
  [...veils, ...fins, { out: dorsal.tip, inn: dorsal.base }].forEach((f) => {
    ctx.beginPath();
    smoothPath(ctx, [...f.out, ...[...f.inn].reverse()], true);
    ctx.fill();
    ctx.stroke();
  });
  ctx.beginPath();
  smoothPath(ctx, outline, true);
  ctx.fill();
  ctx.stroke();

  veils.forEach((f) => drawFin(ctx, f.out, f.inn, [0.25, 0.5, 0.75], C));
  fins.filter((f) => !f.front).forEach((f) => drawFin(ctx, f.out, f.inn, [0.3, 0.55, 0.8], C));
  if (dorsal.up < 0) drawDorsal();

  // The body: rounded silhouette, then the pale belly as it turns into view, a rim of shade and a
  // soft sheen that slides across the back, so it always reads as volume, never as a flat cutout.
  ctx.beginPath();
  smoothPath(ctx, outline, true);
  ctx.fillStyle = C.body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const band = sec.map((q) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (let j = 0; j <= 12; j += 1) {
      const th = -Math.PI + (Math.PI * j) / 12;
      const X = q.w * Math.cos(th);
      const Y = q.h * Math.sin(th);
      if (dep(X, Y, q.c, q.s) <= 0) continue;
      const l = lat(X, Y, q.c, q.s);
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    if (lo > hi) lo = hi = lat(0, -q.h, q.c, q.s) > 0 ? q.ext : -q.ext;
    return { q, lo, hi };
  });
  ctx.beginPath();
  smoothPath(ctx, [...band.map((b) => at(b.q.p, b.lo)), ...band.map((b) => at(b.q.p, b.hi)).reverse()], true);
  ctx.fillStyle = C.belly;
  ctx.fill();
  // Lateral lines along each flank and the ridge of the back, drawn only where they face us.
  const ridge = (X, Y) => {
    ctx.beginPath();
    let pen = false;
    sec.forEach((q, i) => {
      if (i < 2 || i > 16) return;
      const x = X * q.w;
      const y = Y * q.h;
      if (dep(x, y, q.c, q.s) <= 0) {
        pen = false;
        return;
      }
      const [px, py] = at(q.p, lat(x, y, q.c, q.s));
      if (pen) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      pen = true;
    });
    ctx.stroke();
  };
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.45;
  ridge(0.97, 0.1);
  ridge(-0.97, 0.1);
  ridge(0, 1);
  // Sheen: the part of the surface turned most directly towards the viewer.
  ctx.beginPath();
  smoothPath(ctx, sec.slice(1, 16).map((q) => {
    const th = Math.atan2(q.h * q.c, q.w * q.s);
    return at(q.p, lat(q.w * Math.cos(th), q.h * Math.sin(th), q.c, q.s) * 0.7);
  }), false);
  ctx.strokeStyle = C.sheen;
  ctx.lineWidth = W * 0.35;
  ctx.stroke();
  ctx.beginPath();
  smoothPath(ctx, outline, true);
  ctx.strokeStyle = C.rim;
  ctx.lineWidth = W * 0.7;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  smoothPath(ctx, outline, true);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  fins.filter((f) => f.front).forEach((f) => drawFin(ctx, f.out, f.inn, [0.3, 0.55, 0.8], C));
  if (dorsal.up >= 0) drawDorsal();

  // Head: the gill arc and each eye appear only on the side turned towards us.
  const g = sec[4];
  ctx.beginPath();
  let pen = false;
  for (let j = 0; j <= 14; j += 1) {
    const th = -0.5 + ((Math.PI + 1) * j) / 14;
    const X = g.w * Math.cos(th) * 0.98;
    const Y = g.h * Math.sin(th) * 0.98;
    if (dep(X, Y, g.c, g.s) <= 0) {
      pen = false;
      continue;
    }
    const back = W * 0.25 * Math.abs(Math.cos(th));
    const [x, y] = at(g.p, lat(X, Y, g.c, g.s));
    const px = x - g.p.ny * back;
    const py = y + g.p.nx * back;
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.55;
  ctx.stroke();
  const e = sec[1];
  ctx.fillStyle = C.ink;
  [Math.PI / 2 - 0.8, Math.PI / 2 + 0.8].forEach((th) => {
    const X = e.w * Math.cos(th);
    const Y = e.h * Math.sin(th);
    const d = dep(X, Y, e.c, e.s) / (e.h || 1);
    if (d <= 0.1) return;
    const [x, y] = at(e.p, lat(X, Y, e.c, e.s));
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.9, W * 0.09) * (0.55 + 0.45 * Math.min(1, d)), 0, TAU);
    ctx.fill();
  });
  // Barbels, rolling with the snout.
  const m = sec[0];
  const fx = -m.p.ny;
  const fy = m.p.nx;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 0.5;
  [-1, 1].forEach((side) => {
    const sway = Math.sin(fl * 1.4 + side) * 0.35;
    const [x0, y0] = at(m.p, lat(side * W * 0.12, -m.h * 0.3, m.c, m.s));
    const l1 = lat(side * W * 0.9, -W * 0.3, m.c, m.s);
    const l2 = lat(side * W * 1.6, -W * 0.5, m.c, m.s);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + fx * 0.27 * W + m.p.nx * l1, y0 + fy * 0.27 * W + m.p.ny * l1, x0 + fx * (0.2 + sway) * W + m.p.nx * l2, y0 + fy * (0.2 + sway) * W + m.p.ny * l2);
    ctx.stroke();
  });
  ctx.restore();
}
