import { useEffect, useRef } from "react";

// Quiet diamond light for a photograph: brief scintillation (tiny white flashes) and fire
// (pin-points of spectral colour) at random facets, timing and strength. A mask traced around the
// three marquise stones and the pavé confines every flash to the diamonds; the photo is untouched.
// `light`: { mask, natural: [w, h], box: [x, y, w, h] in % of the photo, points: [[x, y] in % of box] }
const HUES = [8, 32, 52, 140, 200, 262];

function coverBox(W, H, [nw, nh], focus, zoom) {
  const s = Math.max(W / nw, H / nh);
  const iw = nw * s;
  const ih = nh * s;
  const [fx, fy] = (focus || "50% 50%").split(" ").map((v) => parseFloat(v) / 100);
  const ox = W * fx;
  const oy = H * fy;
  return { x: ox + ((W - iw) * fx - ox) * zoom, y: oy + ((H - ih) * fy - oy) * zoom, w: iw * zoom, h: ih * zoom };
}

function drawFlash(ctx, f, now) {
  const t = (now - f.born) / f.life;
  if (t <= 0 || t >= 1) return;
  const env = t < 0.2 ? t / 0.2 : (1 - (t - 0.2) / 0.8) ** 2;
  const a = f.peak * env;
  if (f.fire) {
    // Dispersion: two neighbouring hues, a hair apart, as light splits in a facet.
    [f.hue, f.hue + 24].forEach((h, k) => {
      const g = ctx.createRadialGradient(f.x + k * f.r * 0.7, f.y, 0, f.x + k * f.r * 0.7, f.y, f.r * 1.3);
      g.addColorStop(0, `hsla(${h}, 95%, 64%, ${(a * 0.7).toFixed(3)})`);
      g.addColorStop(1, `hsla(${h}, 95%, 64%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(f.x - f.r * 2, f.y - f.r * 2, f.r * 5, f.r * 4);
    });
    return;
  }
  const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2);
  g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
  g.addColorStop(0.35, `rgba(255,255,255,${(a * 0.45).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(f.x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
  if (f.rays) {
    // Only the strongest flashes show the faintest hint of rays.
    ctx.strokeStyle = `rgba(255,255,255,${(a * 0.5).toFixed(3)})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(f.x - f.r * 3.2, f.y);
    ctx.lineTo(f.x + f.r * 3.2, f.y);
    ctx.moveTo(f.x, f.y - f.r * 3.2);
    ctx.lineTo(f.x, f.y + f.r * 3.2);
    ctx.stroke();
  }
}

export function DiamondLight({ light, focus, zoom = 1 }) {
  const wrap = useRef(null);
  const layer = useRef(null);
  const canvas = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const el = layer.current;
    const c = canvas.current;
    const ctx = c.getContext("2d");
    const flashes = [];
    let next = 0;
    let raf = 0;
    let visible = false;

    const fit = () => {
      const W = wrap.current.clientWidth;
      const H = wrap.current.clientHeight;
      const img = coverBox(W, H, light.natural, focus, zoom);
      const [bx, by, bw, bh] = light.box;
      Object.assign(el.style, { left: `${img.x + (bx / 100) * img.w}px`, top: `${img.y + (by / 100) * img.h}px`, width: `${(bw / 100) * img.w}px`, height: `${(bh / 100) * img.h}px` });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(el.clientWidth * dpr);
      c.height = Math.round(el.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const tick = (ms) => {
      const now = ms / 1000;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (now > next && flashes.length < 4) {
        // Irregular gaps: mostly a few tenths of a second, sometimes a longer rest.
        next = now + (Math.random() < 0.15 ? 0.8 + Math.random() * 1.2 : 0.08 + Math.random() * 0.36);
        const [px, py] = light.points[Math.floor(Math.random() * light.points.length)];
        const fire = Math.random() < 0.28;
        const peak = 0.35 + Math.random() * 0.55;
        flashes.push({ x: ((px + (Math.random() - 0.5) * 1.2) / 100) * w, y: ((py + (Math.random() - 0.5) * 1.2) / 100) * h, r: Math.max(1.3, (w / 240) * (2 + Math.random() * 2.5)), life: 0.18 + Math.random() * 0.42, born: now, peak, fire, hue: HUES[Math.floor(Math.random() * HUES.length)], rays: !fire && peak > 0.8 });
      }
      for (let i = flashes.length - 1; i >= 0; i -= 1) if (now - flashes[i].born > flashes[i].life) flashes.splice(i, 1);
      ctx.clearRect(0, 0, w, h);
      flashes.forEach((f) => drawFlash(ctx, f, now));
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
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [light, focus, zoom]);

  return (
    <div ref={wrap} className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div ref={layer} className="absolute" style={{ WebkitMaskImage: `url("${light.mask}")`, maskImage: `url("${light.mask}")`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" }} data-testid="diamond-light">
        <canvas ref={canvas} className="block h-full w-full" />
      </div>
    </div>
  );
}
