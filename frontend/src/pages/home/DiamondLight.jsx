import { useEffect, useRef } from "react";

// Diamond light for a photograph, as under studio lighting:
// - Sparkle: sharp glints with fine tapered rays that swell to a peak and fade.
// - Fire: translucent spectral flashes that fill individual facets of each marquise (the facets
//   of a marquise brilliant cut, laid over each stone), their colours drifting through the spectrum
//   as if the light source were moving. A strong glint is sometimes joined by a burst of fire.
// Everything is masked to the diamonds; only the rays of the brightest glints may reach past them.
// `light`: { mask, natural: [w, h], box: [x, y, w, h] % of photo, size: [w, h] box px,
//            stones: [[cx, cy, halfLength, halfWidth, angleDeg]] box px, points: [[x, y]] % of box }

function coverBox(W, H, [nw, nh], focus, zoom) {
  const s = Math.max(W / nw, H / nh);
  const iw = nw * s;
  const ih = nh * s;
  const [fx, fy] = (focus || "50% 50%").split(" ").map((v) => parseFloat(v) / 100);
  const ox = W * fx;
  const oy = H * fy;
  return { x: ox + ((W - iw) * fx - ox) * zoom, y: oy + ((H - ih) * fy - oy) * zoom, w: iw * zoom, h: ih * zoom };
}

// The facets of a marquise brilliant: pavilion reflections under the table, star facets, and
// split bezel (girdle) facets, built in the stone's own frame.
function marquiseFacets([cx, cy, hl, hw, ang]) {
  const a = (ang * Math.PI) / 180;
  const at = (u, v) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)];
  const edge = (i, k) => {
    const th = (i / k) * Math.PI * 2;
    const t = Math.cos(th);
    return [t, Math.sign(Math.sin(th)) * Math.pow(Math.max(0, 1 - t * t), 0.7)];
  };
  const O = Array.from({ length: 16 }, (_, i) => { const [t, w] = edge(i, 16); return at(t * hl, w * hw); });
  const T = Array.from({ length: 8 }, (_, j) => { const [t, w] = edge(j, 8); return at(t * hl * 0.56, w * hw * 0.5); });
  const C = at(0, 0);
  const f = [];
  for (let j = 0; j < 8; j += 1) {
    const n = (j + 1) % 8;
    f.push([C, T[j], T[n]]);
    f.push([T[j], O[(2 * j + 1) % 16], T[n]]);
    f.push([T[j], O[(2 * j + 15) % 16], O[2 * j]]);
    f.push([T[j], O[2 * j], O[(2 * j + 1) % 16]]);
  }
  return f;
}

const ease = (p) => p * p * (3 - 2 * p);
const envelope = (t, rise) => (t < rise ? ease(t / rise) : (1 - (t - rise) / (1 - rise)) ** 1.6);

function drawFire(ctx, f, now) {
  const t = (now - f.born) / f.life;
  if (t <= 0 || t >= 1) return;
  const a = f.peak * envelope(t, 0.4);
  const hue = f.hue + f.drift * t; // the colours slide through the spectrum as the light moves
  const [x0, y0, x1, y1] = f.axis;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  [0, 0.5, 1].forEach((s, k) => g.addColorStop(s, `hsla(${(hue + k * 30) % 360}, 58%, ${68 + k * 3}%, ${(a * (k === 1 ? 1 : 0.55)).toFixed(3)})`));
  ctx.fillStyle = g;
  f.polys.forEach((p) => {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  });
}

function drawGlint(core, rays, f, now) {
  const t = (now - f.born) / f.life;
  if (t <= 0 || t >= 1) return;
  const a = f.peak * envelope(t, 0.35);
  const g = core.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.6);
  g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
  g.addColorStop(0.3, `rgba(255,255,255,${(a * 0.55).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  core.fillStyle = g;
  core.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6);
  if (!f.len) return;
  // Fine tapered rays: thin needles, brightest at the centre, vanishing at the tips.
  const L = f.len * (0.55 + 0.45 * envelope(t, 0.35));
  rays.save();
  rays.translate(f.x + f.ox, f.y + f.oy);
  rays.rotate(f.rot);
  [[0, 1], [Math.PI / 2, 0.8], [Math.PI / 4, 0.32], [-Math.PI / 4, 0.32]].forEach(([r, k]) => {
    rays.save();
    rays.rotate(r);
    const len = L * k;
    const w = Math.max(0.35, f.r * 0.32) * (k < 0.5 ? 0.7 : 1);
    const lg = rays.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)");
    lg.addColorStop(0.5, `rgba(255,255,255,${(a * 0.95).toFixed(3)})`);
    lg.addColorStop(1, "rgba(255,255,255,0)");
    rays.fillStyle = lg;
    rays.beginPath();
    rays.moveTo(-len, 0);
    rays.lineTo(0, -w);
    rays.lineTo(len, 0);
    rays.lineTo(0, w);
    rays.closePath();
    rays.fill();
    rays.restore();
  });
  rays.restore();
}

function sizeCanvas(c, dpr) {
  c.width = Math.round(c.clientWidth * dpr);
  c.height = Math.round(c.clientHeight * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// Soft twinkles: small blooms of white light that flicker across the stones between the glints.
function drawTwinkle(ctx, f, now) {
  const t = (now - f.born) / f.life;
  if (t <= 0 || t >= 1) return;
  const a = f.peak * (t < 0.2 ? t / 0.2 : (1 - (t - 0.2) / 0.8) ** 2);
  const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2);
  g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
  g.addColorStop(0.35, `rgba(255,255,255,${(a * 0.45).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(f.x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
}

const PAD = 24;

export function DiamondLight({ light, focus, zoom = 1 }) {
  const wrap = useRef(null);
  const layer = useRef(null);
  const canvas = useRef(null);
  const rayLayer = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const el = layer.current;
    let ctx = null;
    let rctx = null;
    let facets = [];
    let scale = 1;
    const fires = [];
    const glints = [];
    const twinkles = [];
    let nextTwinkle = 0;
    let nextFire = 0;
    let nextGlint = 0;
    let raf = 0;
    let visible = false;
    // Brilliance: while the photo is hovered, or for a few seconds after a tap, far more fire plays.
    let level = 0;
    let hovered = false;
    let tapUntil = 0;
    let lastMs = 0;
    const fig = wrap.current.closest("figure");
    const onEnter = (e) => { if (e.pointerType === "mouse") hovered = true; };
    const onLeave = (e) => { if (e.pointerType === "mouse") hovered = false; };
    const onDown = (e) => { if (e.pointerType !== "mouse") tapUntil = performance.now() / 1000 + 3; };
    fig.addEventListener("pointerenter", onEnter);
    fig.addEventListener("pointerleave", onLeave);
    fig.addEventListener("pointerdown", onDown);

    const fit = () => {
      const W = wrap.current.clientWidth;
      const H = wrap.current.clientHeight;
      const img = coverBox(W, H, light.natural, focus, zoom);
      const [bx, by, bw, bh] = light.box;
      const box = { left: img.x + (bx / 100) * img.w, top: img.y + (by / 100) * img.h, width: (bw / 100) * img.w, height: (bh / 100) * img.h };
      Object.assign(el.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      Object.assign(rayLayer.current.style, { left: `${box.left - PAD}px`, top: `${box.top - PAD}px`, width: `${box.width + PAD * 2}px`, height: `${box.height + PAD * 2}px` });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx = sizeCanvas(canvas.current, dpr);
      rctx = sizeCanvas(rayLayer.current, dpr);
      scale = box.width / light.size[0];
      facets = light.stones.map((s) => marquiseFacets(s).map((p) => p.map(([x, y]) => [x * scale, y * scale])));
    };

    const spawnFire = (now, near, strong, lift = 0) => {
      const st = Math.floor(Math.random() * facets.length);
      const list = near ? facets.flat() : facets[st];
      let i = Math.floor(Math.random() * list.length);
      if (near) {
        // the facet closest to the glint
        let best = Infinity;
        list.forEach((p, k) => {
          const cx = (p[0][0] + p[1][0] + p[2][0]) / 3;
          const cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
          const d = (cx - near[0]) ** 2 + (cy - near[1]) ** 2;
          if (d < best) { best = d; i = k; }
        });
      }
      // A delicate flash: a sliver of a single facet, drawn toward that facet's own centre so it
      // keeps the facet's angular shape; only occasionally does it reach a neighbour.
      const shrink = (p, k) => {
        const cx = (p[0][0] + p[1][0] + p[2][0]) / 3;
        const cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
        return p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
      };
      const polys = [shrink(list[i], 0.45 + lift * 0.25 + Math.random() * 0.25)];
      if (Math.random() < 0.12 + lift * 0.3) polys.push(shrink(list[(i + 4) % list.length], 0.4 + lift * 0.2 + Math.random() * 0.2));
      const xs = polys.flat().map((p) => p[0]);
      const ys = polys.flat().map((p) => p[1]);
      const th = Math.random() * Math.PI;
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 1;
      fires.push({ polys, axis: [cx - Math.cos(th) * r, cy - Math.sin(th) * r, cx + Math.cos(th) * r, cy + Math.sin(th) * r], hue: 250 + Math.random() * 120, drift: (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 80), peak: (strong ? 0.42 + Math.random() * 0.12 : 0.22 + Math.random() * 0.16) * (1 + lift * 0.55), life: 0.3 + Math.random() * 0.5, born: now });
    };

    const tick = (ms) => {
      const now = ms / 1000;
      const dt = Math.min(0.1, lastMs ? (ms - lastMs) / 1000 : 0);
      lastMs = ms;
      const want = hovered || now < tapUntil ? 1 : 0;
      level += (want - level) * Math.min(1, dt * (want ? 4 : 1.5));
      const w = el.clientWidth;
      const h = el.clientHeight;
      const unit = Math.max(scale, 0.85); // keep glints legible however small the photo is shown
      if (now > nextGlint && glints.length < 3) {
        nextGlint = now + (Math.random() < 0.18 ? 0.7 + Math.random() * 0.9 : 0.12 + Math.random() * 0.45);
        const [px, py] = light.points[Math.floor(Math.random() * light.points.length)];
        const x = (px / 100) * w;
        const y = (py / 100) * h;
        const peak = 0.6 + Math.random() * 0.4;
        const bright = peak > 0.82;
        const r = unit * (0.55 + Math.random() * 0.7);
        glints.push({ x, y, ox: PAD, oy: PAD, r, peak, len: bright ? unit * (5 + Math.random() * 6) : Math.random() < 0.6 ? unit * (2.2 + Math.random() * 2.4) : 0, rot: (Math.random() - 0.5) * 0.5, life: 0.35 + Math.random() * 0.55, born: now });
        if (bright && Math.random() < 0.5) spawnFire(now + 0.06, [x, y], true);
      }
      if (now > nextFire && fires.length < 4 + Math.round(level * 10)) {
        nextFire = now + (Math.random() < 0.15 * (1 - level) ? 0.6 + Math.random() * 0.8 : (0.1 + Math.random() * 0.35) / (1 + level * 5));
        spawnFire(now, null, Math.random() < 0.12 + level * 0.25, level);
      }
      if (now > nextTwinkle && twinkles.length < 4) {
        nextTwinkle = now + (Math.random() < 0.15 ? 0.8 + Math.random() * 1.2 : 0.08 + Math.random() * 0.36);
        const [px, py] = light.points[Math.floor(Math.random() * light.points.length)];
        twinkles.push({ x: ((px + (Math.random() - 0.5) * 1.2) / 100) * w, y: ((py + (Math.random() - 0.5) * 1.2) / 100) * h, r: Math.max(1.3, (w / 240) * (2 + Math.random() * 2.5)), life: 0.18 + Math.random() * 0.42, born: now, peak: 0.35 + Math.random() * 0.55 });
      }
      for (let i = twinkles.length - 1; i >= 0; i -= 1) if (now - twinkles[i].born > twinkles[i].life) twinkles.splice(i, 1);
      for (let i = fires.length - 1; i >= 0; i -= 1) if (now - fires[i].born > fires[i].life) fires.splice(i, 1);
      for (let i = glints.length - 1; i >= 0; i -= 1) if (now - glints[i].born > glints[i].life) glints.splice(i, 1);
      ctx.clearRect(0, 0, w, h);
      rctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);
      fires.forEach((f) => drawFire(ctx, f, now));
      twinkles.forEach((f) => drawTwinkle(ctx, f, now));
      glints.forEach((f) => drawGlint(ctx, rctx, f, now));
      if (visible) raf = requestAnimationFrame(tick);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap.current);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    });
    io.observe(wrap.current);
    return () => {
      fig.removeEventListener("pointerenter", onEnter);
      fig.removeEventListener("pointerleave", onLeave);
      fig.removeEventListener("pointerdown", onDown);
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [light, focus, zoom]);

  return (
    <div ref={wrap} className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div ref={layer} className="absolute" style={{ WebkitMaskImage: `url("${light.mask}")`, maskImage: `url("${light.mask}")`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" }} data-testid="diamond-light">
        <canvas ref={canvas} className="block h-full w-full" style={{ filter: "blur(0.25px)" }} />
      </div>
      <canvas ref={rayLayer} className="absolute" data-testid="diamond-light-rays" />
    </div>
  );
}
