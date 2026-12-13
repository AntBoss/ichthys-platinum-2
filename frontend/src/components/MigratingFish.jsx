import { useEffect, useRef, useState } from "react";
import { getMigrants, inFlight, splashAt, subscribe } from "@/lib/escapedFish";

// Pink butterfly koi released from the jewellery box: they twirl up out of the box, drift down the
// page trailing bubbles, splash into the water around ZAIR and keep dancing there for the visit.
// Drawn in the page's engraved-line manner: fine rose-brown ink over soft, translucent pink washes.
const TAU = Math.PI * 2;
const INK = "rgba(112, 52, 60, 0.78)";
const INK_SOFT = "rgba(112, 52, 60, 0.34)";
const WATER = "#8A6E55";
const BODY = "rgba(238, 190, 192, 0.72)";
const MARK = "rgba(214, 138, 148, 0.42)";
const FIN = "rgba(242, 200, 202, 0.24)";
const FIN_INK = "rgba(112, 52, 60, 0.55)";
const FLIGHT_ALPHA = 0.88;
const PINK = { ink: INK, inkSoft: INK_SOFT, body: BODY, mark: MARK, fin: FIN, finInk: FIN_INK };
// The same koi in the maison's burgundy, for the header.
export const BURGUNDY = {
  ink: "rgba(66, 16, 31, 0.85)",
  inkSoft: "rgba(66, 16, 31, 0.4)",
  body: "rgba(101, 28, 50, 0.62)",
  mark: "rgba(66, 16, 31, 0.5)",
  fin: "rgba(101, 28, 50, 0.2)",
  finInk: "rgba(66, 16, 31, 0.6)",
  belly: "rgba(150, 70, 92, 0.5)",
};
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (p) => p * p * (3 - 2 * p);
export const rnd = (a, b) => a + Math.random() * (b - a);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Half-width of the body along its length (0 = snout, 1 = root of the tail), as seen from above.
const PROFILE = [[0, 0.1], [0.04, 0.55], [0.14, 0.88], [0.3, 1], [0.46, 0.94], [0.62, 0.72], [0.78, 0.45], [0.9, 0.27], [1, 0.2]];
const halfWidth = (s) => {
  for (let i = 1; i < PROFILE.length; i += 1) {
    const [s1, w1] = PROFILE[i];
    const [s0, w0] = PROFILE[i - 1];
    if (s <= s1) return w0 + (w1 - w0) * smooth((s - s0) / (s1 - s0));
  }
  return PROFILE[PROFILE.length - 1][1];
};

/* ---------- where the pond is ---------- */
function pond() {
  const img = document.querySelector('[data-testid="footer-school"] img');
  if (!img) return null;
  const r = img.getBoundingClientRect();
  if (!r.width) return null;
  const line = img.closest("footer")?.getBoundingClientRect().top ?? r.top;
  return { x: r.left + window.scrollX + r.width / 2, y: r.top + window.scrollY + r.height / 2, top: line + window.scrollY, R: r.width / 2, ry: Math.max(r.height * 0.9, r.width * 0.2), vis: r.bottom > -200 && r.top < window.innerHeight + 200 };
}

/* ---------- the spine: the body follows the path its head has swum ---------- */
function record(k) {
  const h = k.hist[0];
  if (!h || Math.hypot(k.x - h.x, k.y - h.y) > 1.2) k.hist.unshift({ x: k.x, y: k.y });
  let len = 0;
  for (let i = 1; i < k.hist.length; i += 1) {
    len += Math.hypot(k.hist[i].x - k.hist[i - 1].x, k.hist[i].y - k.hist[i - 1].y);
    if (len > k.L * 2.3 + 30) {
      k.hist.length = i + 1;
      break;
    }
  }
}

function along(k, d) {
  const H = k.hist;
  let acc = 0;
  for (let i = 1; i < H.length; i += 1) {
    const seg = Math.hypot(H[i].x - H[i - 1].x, H[i].y - H[i - 1].y);
    if (acc + seg >= d && seg > 0) {
      const f = (d - acc) / seg;
      return { x: H[i - 1].x + (H[i].x - H[i - 1].x) * f, y: H[i - 1].y + (H[i].y - H[i - 1].y) * f };
    }
    acc += seg;
  }
  const a = H[H.length - 1];
  const b = H[H.length - 2] || { x: a.x + Math.cos(k.heading), y: a.y + Math.sin(k.heading) };
  const n = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  return { x: a.x + ((a.x - b.x) / n) * (d - acc), y: a.y + ((a.y - b.y) / n) * (d - acc) };
}

// Points along the spine with their normals and a travelling body wave.
function spine(k, from, to, n, wave) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) pts.push(along(k, k.L * (from + ((to - from) * i) / n)));
  return pts.map((p, i) => {
    const q = pts[Math.min(n, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const tx = q.x - o.x;
    const ty = q.y - o.y;
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    const s = from + ((to - from) * i) / n;
    const lat = wave(s);
    return { x: p.x + nx * lat, y: p.y + ny * lat, nx, ny, s };
  });
}

/* ---------- drawing ---------- */
const smoothPath = (ctx, pts, close) => {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i += 1) {
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  const e = pts[pts.length - 1];
  ctx.lineTo(e[0], e[1]);
  if (close) ctx.closePath();
};

function drawFin(ctx, edgeOut, edgeIn, rays, C) {
  ctx.beginPath();
  smoothPath(ctx, [...edgeOut, ...[...edgeIn].reverse()], true);
  ctx.fillStyle = C.fin;
  ctx.fill();
  ctx.strokeStyle = C.finInk;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  // Fine rays, like the engraved fins elsewhere on the page.
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.5;
  rays.forEach((f) => {
    ctx.beginPath();
    const ray = edgeOut.map((p, i) => [edgeIn[i][0] + (p[0] - edgeIn[i][0]) * f, edgeIn[i][1] + (p[1] - edgeIn[i][1]) * f]);
    smoothPath(ctx, ray, false);
    ctx.stroke();
  });
}

export function drawKoi(ctx, k, ox, oy) {
  const L = k.L;
  const W = L * 0.15;
  const ph = k.ph;
  const fl = k.fl;
  const wave = (s) => Math.sin(ph - s * 5.5) * L * 0.045 * s * s;
  const body = spine(k, 0, 1, 14, wave);
  const tail = spine(k, 0.94, 1.85, 12, (s) => wave(Math.min(s, 1)) + Math.sin(fl * 1.15 - (s - 1) * 4.2) * L * 0.1 * (s - 0.94) ** 1.3);
  const C = k.pal || PINK;
  // Barrel roll about the long axis: everything off the spine is foreshortened by cos(roll), and
  // flips side as the fish turns over; the dorsal ridge swings across the body with sin(roll).
  const roll = k.roll || 0;
  const cr = Math.cos(roll);
  const c = Math.sign(cr || 1) * Math.max(0.14, Math.abs(cr));
  const sr = Math.sin(roll);
  const P = (p, off) => [p.x + p.nx * off * c - ox, p.y + p.ny * off * c - oy];
  const Q = (p, off) => [p.x + p.nx * off - ox, p.y + p.ny * off - oy];

  ctx.save();
  ctx.globalAlpha = k.alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Butterfly tail: two long, softly forked veils that ripple a beat behind the body.
  [-1, 1].forEach((side) => {
    const out = tail.map((p, i) => {
      const u = i / (tail.length - 1);
      const spread = W * (0.25 + 1.3 * Math.sin(u * Math.PI * 0.55)) * (1 + 0.25 * Math.sin(fl * 1.7 - u * 5 + side));
      return P(p, side * spread);
    });
    const inn = tail.map((p, i) => {
      const u = i / (tail.length - 1);
      return P(p, side * W * (0.1 + 0.12 * u) * (1 + 0.6 * Math.sin(fl * 1.3 - u * 4 + side * 2)));
    });
    drawFin(ctx, out, inn, [0.25, 0.5, 0.75], C);
  });

  // Long pectoral and pelvic fins trail back from the body, fluttering on their own.
  [[0.18, 0.5, 1.45, 0], [0.55, 0.3, 0.75, 1.7]].forEach(([at, len, size, lag]) => {
    const seg = spine(k, at, at + len, 8, (s) => wave(Math.min(1, s)));
    [-1, 1].forEach((side) => {
      const out = seg.map((p, i) => {
        const u = i / (seg.length - 1);
        const flare = W * size * (Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.08)) * 0.85 + 0.25 * u) * (1 + 0.32 * Math.sin(fl * 1.9 - u * 3.6 + side * 0.9 + lag));
        return P(p, side * (W * halfWidth(Math.min(1, p.s)) * 0.9 + flare));
      });
      const inn = seg.map((p) => P(p, side * W * halfWidth(Math.min(1, p.s)) * 0.85));
      drawFin(ctx, out, inn, [0.3, 0.55, 0.8], C);
    });
  });

  // Body: a soft pink wash, a few deeper blush markings and a fine inked outline.
  const left = body.map((p) => P(p, W * halfWidth(p.s)));
  const right = body.map((p) => P(p, -W * halfWidth(p.s)));
  ctx.beginPath();
  smoothPath(ctx, [...left, ...[...right].reverse()], true);
  ctx.fillStyle = cr < 0 && C.belly ? C.belly : C.body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = C.mark;
  // Markings sit on the back: they slide off and fade as the fish rolls over to its belly.
  ctx.globalAlpha = k.alpha * Math.max(0, cr);
  k.marks.forEach(([s, off, r]) => {
    const p = body[Math.round(s * 14)];
    const [mx, my] = P(p, off * W);
    ctx.beginPath();
    ctx.ellipse(mx, my, r * W, r * W * 0.7, Math.atan2(p.ny, p.nx), 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = k.alpha;
  // Engraved scales: tiny arcs in rows down the back.
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.45;
  for (let i = 3; i <= 12; i += 1) {
    const p = body[i];
    const hw = W * halfWidth(p.s);
    for (let j = -2; j <= 2; j += 1) {
      const off = (j + (i % 2) * 0.5) * hw * 0.34;
      if (Math.abs(off) > hw * 0.8) continue;
      const [sx, sy] = P(p, off);
      const a = Math.atan2(-p.nx, p.ny);
      ctx.beginPath();
      ctx.arc(sx, sy, hw * 0.2, a - 1.2, a + 1.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.beginPath();
  smoothPath(ctx, [...left, ...[...right].reverse()], true);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Dorsal fin: a fine ruffled ribbon running down the spine.
  ctx.beginPath();
  smoothPath(ctx, body.slice(4, 12).map((p, i) => Q(p, Math.sin(fl * 2.2 - i * 0.9) * W * 0.16 * c + sr * W * halfWidth(p.s) * 0.9)), false);
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Head: gill line, eyes and two fine barbels.
  const g = body[3];
  ctx.beginPath();
  smoothPath(ctx, [-0.7, -0.35, 0, 0.35, 0.7].map((f) => {
    const [x, y] = P(g, f * W * halfWidth(g.s));
    return [x - g.ny * Math.abs(f) * W * 0.25, y + g.nx * Math.abs(f) * W * 0.25];
  }), false);
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = 0.55;
  ctx.stroke();
  const e = body[1];
  ctx.fillStyle = C.ink;
  [-1, 1].forEach((side) => {
    const [x, y] = P(e, side * W * halfWidth(e.s) * 0.62);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.9, W * 0.09), 0, TAU);
    ctx.fill();
  });
  const m = body[0];
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 0.5;
  [-1, 1].forEach((side) => {
    const [x0, y0] = P(m, side * W * 0.12);
    const fx = -m.ny;
    const fy = m.nx;
    const sway = Math.sin(fl * 1.4 + side) * 0.35;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const sc = side * c;
    ctx.quadraticCurveTo(x0 + (fx * 0.3 + m.nx * sc) * W * 0.9, y0 + (fy * 0.3 + m.ny * sc) * W * 0.9, x0 + (fx * (0.2 + sway) + m.nx * sc * 1.6) * W, y0 + (fy * (0.2 + sway) + m.ny * sc * 1.6) * W);
    ctx.stroke();
  });
  ctx.restore();
}

// Bubbles: tiny inked rings with a glint, rising, wavering and fading like the water lines.
export function drawBubble(ctx, b, age, ox, oy) {
  const p = age / b.life;
  const x = b.x - ox + Math.sin(age * b.wob + b.ph) * 2.2;
  const y = b.y - oy - b.rise * age;
  const r = b.r * (1 + 0.25 * p);
  ctx.save();
  ctx.globalAlpha = 0.6 * Math.min(1, age * 4) * (1 - p) ** 1.3;
  ctx.fillStyle = "rgba(255, 252, 248, 0.45)";
  ctx.strokeStyle = WATER;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.42, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
}

/* ---------- swimming ---------- */
export function steer(k, tx, ty, dt, wanderAmt) {
  const d = Math.hypot(tx - k.x, ty - k.y) || 1;
  const wander = (0.45 * Math.sin(k.age * 1.1 + k.seed) + 0.2 * Math.sin(k.age * 2.7 + k.seed * 2)) * wanderAmt;
  let diff = wrapAngle(Math.atan2(ty - k.y, tx - k.x) + wander - k.heading);
  if (Math.abs(diff) > 1.6) diff = k.side * Math.abs(diff);
  k.heading += clamp(diff * Math.min(1, dt * 2.2), -k.turn * dt, k.turn * dt);
  return d;
}

function reenter(k) {
  const s = Math.random() < 0.5 ? -1 : 1;
  const vh = window.innerHeight;
  const nx = window.scrollX + (s < 0 ? -k.L : window.innerWidth + k.L);
  const ny = window.scrollY + clamp(k.boxMid - window.scrollY, vh * 0.25, vh * 0.75) + rnd(-50, 50);
  k.x = nx;
  k.y = ny;
  k.heading = s < 0 ? rnd(0.1, 0.45) : Math.PI - rnd(0.1, 0.45);
  k.hist = [{ x: k.x, y: k.y }, { x: k.x - Math.cos(k.heading) * k.L * 2.5, y: k.y - Math.sin(k.heading) * k.L * 2.5 }];
  k.side = -s;
  k.returned = true;
  if (k.stage !== "migrate") toMigrate(k);
}

function toMigrate(k) {
  k.stage = "migrate";
  const p = pond();
  k.d0 = p ? Math.hypot(p.x - k.x, p.y - k.y) : 2000;
  k.vmax = clamp(k.d0 / 8, 340, 820) * k.cruise;
  k.L0 = k.L;
  k.shrink = 0;
}

// Shared swimming: eased speed, travelling body wave and fin flutter, the spine's path, bubbles.
export function swim(k, want, dt, bubbles, t, busy) {
  k.speed += (want - k.speed) * Math.min(1, dt * 1.2);
  k.x += Math.cos(k.heading) * k.speed * dt;
  k.y += Math.sin(k.heading) * k.speed * dt;
  k.ph += dt * (4 + k.speed / 70);
  k.fl += dt * (3.2 + k.speed / 160);
  record(k);
  // A trickle of bubbles: livelier while dancing and travelling, sparse once settled.
  if (t > k.bubbleAt) {
    k.bubbleAt = t + (busy ? rnd(0.12, 0.32) : rnd(0.9, 1.8));
    const n = Math.random() < 0.3 ? 2 : 1;
    for (let i = 0; i < n; i += 1) {
      bubbles.push({ x: k.x + rnd(-4, 4), y: k.y + rnd(-4, 4), r: rnd(1.1, 2.9) * clamp(k.L / 70, 0.7, 1.3), rise: rnd(14, 30), wob: rnd(1.5, 3), ph: rnd(0, TAU), born: t, life: rnd(1.4, 2.6) });
    }
  }
}

function step(k, dt, P, bubbles, t) {
  k.age += dt;
  k.alpha = FLIGHT_ALPHA * smooth(clamp((k.age - k.reveal) / 0.4));
  if (k.age < k.reveal) return;
  let want;
  if (k.stage === "twirl") {
    // An underwater pirouette: tight spinning loops that rise and drift outward as they unwind.
    const p = clamp((k.age - k.reveal) / k.twirl);
    k.heading += k.spin * (1 - p) ** 1.1 * dt + Math.sin(k.age * 2 + k.seed) * 0.6 * dt;
    k.x += k.side * k.drift * (1 - p * 0.6) * dt;
    k.y -= k.lift * (1 - p * 0.5) * dt;
    want = k.pace * 0.75;
    if (p >= 1) k.stage = "explore";
  } else if (k.stage === "explore") {
    const d = steer(k, k.explore.x, k.explore.y, dt, clamp(1));
    want = k.pace;
    if (d < 70 || k.age > k.reveal + k.twirl + k.roam) toMigrate(k);
  } else if (k.stage === "migrate") {
    if (!P) return;
    const tx = P.x + k.home.x * P.R;
    // Splash spots never sit above the footer's burgundy line.
    const ty = Math.max(P.top + Math.max(40, k.L * 1.4), P.y + k.home.y * P.ry);
    const d = steer(k, tx, ty, dt, clamp(Math.hypot(tx - k.x, ty - k.y) / 700));
    want = k.vmax * clamp(d / 520, 0.28, 1);
    // Nearing the pond, the koi gently shrinks towards a size just above the school's fish.
    const fishW = clamp(P.R * 2 * 0.085, 40, 100);
    k.Lf = fishW * 0.7 * (0.95 + 0.15 * (k.seed / TAU));
    k.shrink = Math.max(k.shrink, smooth(clamp((1 - d / k.d0 - 0.3) / 0.7)));
    k.L = k.L0 + (k.Lf - k.L0) * k.shrink;
    // It dives in only on reaching its own spot, so splashes land at varying heights across the logo.
    // Wide enough to fit the koi's turning circle, so none is left looping around its spot.
    const near = Math.hypot(tx - k.x, ty - k.y) < Math.max(28, P.ry * 0.22, (k.speed / k.turn) * 1.2);
    const inside = near && ((k.x - P.x) / P.R) ** 2 + ((k.y - P.y) / P.ry) ** 2 < 0.9;
    if (inside) {
      // Into the water: a small splash, and the footer pond takes the koi from here.
      if (P.vis) splashAt(k.x, k.y);
      k.joined = true;
      k.stage = "pond";
      k.x -= P.x;
      k.y -= P.y;
      k.hist = k.hist.map((h) => ({ x: h.x - P.x, y: h.y - P.y }));
      return;
    }
  }
  if (k.stage !== "twirl") {
    const vx = k.x - window.scrollX;
    const vy = k.y - window.scrollY;
    if (!k.returned && (vx < -k.L || vx > window.innerWidth + k.L || vy < -k.L)) reenter(k);
  }
  swim(k, want, dt, bubbles, t, true);
}

/* ---------- layer ---------- */
// A full-window layer above the page, so the koi are never clipped on their way to the pond.
export function MigratingFish() {
  const [on, setOn] = useState(inFlight);
  const ref = useRef(null);
  useEffect(() => {
    return subscribe(() => setOn(inFlight()));
  }, []);
  useEffect(() => {
    if (!on) return undefined;
    const c = ref.current;
    const ctx = c.getContext("2d");
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(window.innerWidth * dpr);
      c.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);
    const bubbles = [];
    let last = performance.now();
    let raf = 0;
    let t = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const P = pond();
      const koi = getMigrants().filter((k) => !k.joined);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      koi.forEach((k) => step(k, dt, P, bubbles, t));
      for (let i = bubbles.length - 1; i >= 0; i -= 1) if (t - bubbles[i].born > bubbles[i].life) bubbles.splice(i, 1);
      const sx = window.scrollX;
      const sy = window.scrollY;
      bubbles.forEach((b) => drawBubble(ctx, b, t - b.born, sx, sy));
      // Koi that have just entered the water are drawn by the footer pond from here on.
      koi.forEach((k) => {
        if (!k.joined && k.age >= k.reveal) drawKoi(ctx, k, sx, sy);
      });
      if (koi.some((k) => !k.joined) || bubbles.length) raf = requestAnimationFrame(frame);
      else setOn(false);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, [on]);
  if (!on) return null;
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[60] h-full w-full" aria-hidden="true" data-testid="migrating-fish" />;
}
