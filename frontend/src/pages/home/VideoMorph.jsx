import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { mediaUrl } from "@/lib/site";
import { drawBubble } from "@/components/MigratingFish";
import { MARQUISE_MESH } from "@/lib/marquiseMesh";

// A silent film that plays once when it scrolls into view. The camera follows the leaping fish and
// brings it to the centre, and from there the illustration itself becomes the jewel:
// a mesh morph carries the body into the principal marquise, the tail lobes into the two tail stones
// and the fins into the claws and pavé, while the drawn line work gives way to platinum and diamond
// from the centre outwards, so the chain emerges last. The fish and the pendant share one fixed focal
// point, so nothing pans. The film's final frame then rests, with its slow glint.
// Camera keys: [seconds, x, y, scale]; the footage is scaled evenly (never stretched) and clamped
// so the widescreen box is always filled.
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const SRC_W = 1280;
const SRC_H = 720;

// A continuous camera: a smooth (C1) cubic curve through the keys, timed to the footage.
function framingAt(keys, time) {
  const n = keys.length;
  if (time <= keys[0][0]) return keys[0].slice(1);
  if (time >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 1;
  while (time > keys[i][0]) i += 1;
  const [t0, ...p0] = keys[i - 1];
  const [t1, ...p1] = keys[i];
  const h = t1 - t0;
  const slope = (j, k) => {
    if (j <= 0 || j >= n - 1) return 0;
    const [ta, ...a] = keys[j - 1];
    const [tb, ...b] = keys[j];
    const [tc, ...c] = keys[j + 1];
    return ((b[k] - a[k]) / (tb - ta) + (c[k] - b[k]) / (tc - tb)) / 2;
  };
  const s = (time - t0) / h;
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1;
  const h10 = s ** 3 - 2 * s ** 2 + s;
  const h01 = -2 * s ** 3 + 3 * s ** 2;
  const h11 = s ** 3 - s ** 2;
  return p0.map((v, k) => h00 * v + h10 * h * slope(i - 1, k) + h01 * p1[k] + h11 * h * slope(i, k));
}

// Keep the focus point where the scaled footage still covers the whole box.
const covered = ([x, y, k]) => {
  const m = 0.5 - 0.5 / k;
  return [clamp(x, 0.5 - m, 0.5 + m), clamp(y, 0.5 - m, 0.5 + m), k];
};

const place = (el, [x, y, k]) => {
  el.style.width = `${k * 100}%`;
  el.style.height = `${k * 100}%`;
  el.style.left = `${50 - x * k * 100}%`;
  el.style.top = `${50 - y * k * 100}%`;
};

// Film pixels to box pixels for a given framing.
const onScreen = (pts, [x, y, k], W, H) => pts.map(([u, v]) => [W * (0.5 - x * k + (u / SRC_W) * k), H * (0.5 - y * k + (v / SRC_H) * k)]);

// Draw an image through the mesh: every triangle of the image is carried by its own affine map.
function drawWarp(ctx, img, src, dst, dpr) {
  MARQUISE_MESH.tris.forEach(([a, b, c]) => {
    const [u0, v0] = src[a];
    const [u1, v1] = src[b];
    const [u2, v2] = src[c];
    const [x0, y0] = dst[a];
    const [x1, y1] = dst[b];
    const [x2, y2] = dst[c];
    const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
    if (Math.abs(den) < 1e-6) return;
    const ma = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den;
    const mc = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den;
    const me = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / den;
    const mb = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den;
    const md = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den;
    const mf = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / den;
    // Clip a hair outside the triangle so neighbouring triangles meet without seams.
    const cx = (x0 + x1 + x2) / 3;
    const cy = (y0 + y1 + y2) / 3;
    const grow = ([px, py]) => {
      const dx = px - cx;
      const dy = py - cy;
      const l = Math.hypot(dx, dy) || 1;
      return [px + (dx / l) * 0.8, py + (dy / l) * 0.8];
    };
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    [dst[a], dst[b], dst[c]].map(grow).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(ma * dpr, mb * dpr, mc * dpr, md * dpr, me * dpr, mf * dpr);
    ctx.drawImage(img, 0, 0, SRC_W, SRC_H);
    ctx.restore();
  });
}

// A tiny four-point star of light. On bright stones a faint cool halo keeps its rays legible.
function star(ctx, cx, cy, r, alpha, halo = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#fff";
  ctx.shadowColor = halo ? "rgba(120, 132, 160, 0.6)" : "rgba(255, 255, 255, 0.9)";
  ctx.shadowBlur = halo ? 5 : 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.16, cy - r * 0.16);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + r * 0.16, cy + r * 0.16);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.16, cy + r * 0.16);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - r * 0.16, cy - r * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function Glint({ it }) {
  return (
    // The same slow glint as the pendant in the story, clipped to the diamonds of the final frame.
    <div className="on-light pointer-events-none absolute inset-0" aria-hidden="true">
      <span className="pave-glint on-light" style={{ WebkitMaskImage: `url("${it.glintMask}")`, maskImage: `url("${it.glintMask}")` }} data-testid="creation-video-glint"><i /></span>
      {(it.sparks || []).map(([x, y, sz]) => (
        <svg key={`${x}-${y}`} viewBox="-10 -10 20 20" className="pave-spark" style={{ left: `${x}%`, top: `${y}%`, width: sz, height: sz, animationDelay: `${(1.6 + 9 * (0.06 + 0.52 * (x / 100))).toFixed(2)}s` }}>
          <path d="M0,-10 L1.4,-1.4 L10,0 L1.4,1.4 L0,10 L-1.4,1.4 L-10,0 L-1.4,-1.4 Z" fill="#fff" />
        </svg>
      ))}
    </div>
  );
}

// Make sure a canvas matches its box at the device's resolution.
function fit(c, dpr) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  return [W, H];
}

export function VideoMorph({ it }) {
  const fishVid = useRef(null);
  const fishLayer = useRef(null);
  const pendLayer = useRef(null);
  const morphCanvas = useRef(null);
  const fizz = useRef(null);
  const phase = useRef("video");
  const sparkleAt = useRef(-10);
  const sparkle = () => {
    const now = performance.now() / 1000;
    if (phase.current === "done" && now - sparkleAt.current > 1.4) sparkleAt.current = now;
  };
  const [ended, setEnded] = useState(false);
  const m = it.morph;

  useEffect(() => {
    const a = fishVid.current;
    const mc = morphCanvas.current;
    const c = fizz.current;
    const mctx = mc.getContext("2d");
    const ctx = c.getContext("2d");
    const still = document.createElement("canvas");
    still.width = SRC_W;
    still.height = SRC_H;
    const mix = document.createElement("canvas");
    const mixCtx = mix.getContext("2d");
    const jewel = new Image();
    jewel.src = m.still;
    let cur = covered(framingAt(m.fish, 0));
    let from = cur;
    let last = performance.now();
    let raf = 0;
    let t = 0;
    let mt = 0;
    let body = [];
    const bubbles = [];
    let nextBubble = 0;
    const [f0, f1] = MARQUISE_MESH.fixed;
    // The fish's own momentum at the hand-off (box widths per second), carried on into the morph.
    const vel = m.velocity;
    place(pendLayer.current, m.final);

    const renderMorph = (p, W, H, dpr) => {
      // Everything moves at once: the camera keeps its slow push, the fish carries on along its
      // leap, and its shape flows into the jewel, starting at full pace and settling gently.
      const e = 1 - (1 - p) ** 2.4;
      const base = framingAt(m.fish, m.at);
      const cam = covered(framingAt(m.fish, m.at + mt).map((v, i) => v - base[i] + from[i]));
      const glide = 0.55 * (1 - Math.exp(-mt / 0.55));
      const s0 = onScreen(MARQUISE_MESH.fish, cam, W, H).map(([x, y], i) => (i >= f0 && i <= f1 ? [x, y] : [x + vel[0] * W * glide, y + vel[1] * H * glide]));
      const s1 = onScreen(MARQUISE_MESH.pendant, m.final, W, H);
      const d = s0.map(([x, y], i) => [x + (s1[i][0] - x) * e, y + (s1[i][1] - y) * e]);
      body = d.filter((_, i) => i < f0 || i > f1);
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, mc.width, mc.height);
      drawWarp(mctx, still, MARQUISE_MESH.fish, d, dpr);
      // Platinum and diamond take over from the centre outwards: the stones first, the chain last.
      if (mix.width !== mc.width || mix.height !== mc.height) {
        mix.width = mc.width;
        mix.height = mc.height;
      }
      mixCtx.setTransform(1, 0, 0, 1, 0, 0);
      mixCtx.globalCompositeOperation = "source-over";
      mixCtx.clearRect(0, 0, mix.width, mix.height);
      if (jewel.complete && jewel.naturalWidth) drawWarp(mixCtx, jewel, MARQUISE_MESH.pendant, d, dpr);
      mixCtx.globalCompositeOperation = "destination-in";
      mixCtx.setTransform(dpr * W * 0.5625, 0, 0, dpr * H * 0.9, dpr * W * 0.5, dpr * H * 0.56);
      const g = mixCtx.createRadialGradient(0, 0, 0, 0, 0, 1.2);
      const q = 1.5 * p - 0.3;
      for (let i = 0; i <= 12; i += 1) {
        const dist = i / 10;
        g.addColorStop(i / 12, `rgba(0,0,0,${ease(clamp((q - 0.45 * dist) / 0.6)).toFixed(3)})`);
      }
      mixCtx.fillStyle = g;
      mixCtx.fillRect(-4, -4, 8, 8);
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.drawImage(mix, 0, 0);
      // As the jewel takes its final form, its facets begin to scintillate, very lightly.
      const [fx, fy, fk] = m.final;
      (it.sparks || []).forEach(([sx, sy, sz], i) => {
        const w = clamp((p - 0.62 - (i % 4) * 0.05) / 0.16);
        if (w <= 0 || w >= 1) return;
        mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        star(mctx, W * (0.5 - fx * fk + (sx / 100) * fk), H * (0.5 - fy * fk + (sy / 100) * fk), sz * 0.45 * (W / 720) * (0.6 + 0.6 * Math.sin(Math.PI * w)), 0.85 * Math.sin(Math.PI * w), true);
      });
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const [W, H] = fit(c, dpr);
      fit(mc, dpr);
      let bubbleP = -1;
      if (phase.current === "video") {
        const time = a.currentTime || 0;
        const want = covered(framingAt(m.fish, time));
        const f = Math.min(1, dt * 10);
        cur = cur.map((v, i) => v + (want[i] - v) * f);
        place(fishLayer.current, cur);
        // A few bubbles already slip from the fish just before it begins to change.
        if (time > m.at - 0.45) bubbleP = 0;
        if (time >= m.at && !a.paused) {
          a.pause();
          still.getContext("2d").drawImage(a, 0, 0, SRC_W, SRC_H);
          from = cur;
          mt = 0;
          phase.current = "morph";
          mc.style.opacity = "1";
        }
      }
      if (phase.current === "morph") {
        mt += dt;
        const p = clamp(mt / m.length);
        renderMorph(p, W, H, dpr);
        bubbleP = p;
        if (p >= 1) {
          phase.current = "done";
          pendLayer.current.style.opacity = "1";
          mc.style.opacity = "0";
          setEnded(true);
        }
      }

      // Bubbles stream from the fish's body as it becomes the jewel, swelling at the heart of the
      // change, then thin out and fade. Those drifting over the diamonds catch a tiny glint of light.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (bubbleP >= 0 && bubbleP < 0.92 && t > nextBubble) {
        const live = bubbleP === 0 ? 0.25 : 0.25 + 0.75 * Math.sin(Math.PI * clamp(bubbleP / 0.92));
        nextBubble = t + 0.008 + (1 - live) * 0.03;
        const s = W / 600;
        const n = 1 + Math.round(live * (2 + Math.random() * 3));
        for (let j = 0; j < n; j += 1) {
          const src = phase.current === "morph" && body.length && Math.random() < 0.75 ? body[Math.floor(Math.random() * body.length)] : [W * (0.5 + (Math.random() - 0.5) * 0.5), H * (0.5 + (Math.random() - 0.3) * 0.4)];
          const tiny = Math.random() < 0.45;
          bubbles.push({ x: src[0] + (Math.random() - 0.5) * 30 * s, y: src[1] + (Math.random() - 0.5) * 24 * s, r: (tiny ? 0.6 + Math.random() * 1 : 1.2 + Math.random() * 2.6) * s, rise: (tiny ? 22 + Math.random() * 30 : 14 + Math.random() * 24) * s, wob: 1.2 + Math.random() * 2, ph: Math.random() * 6.28, born: t, life: 1.2 + Math.random() * 1.6, glint: 0.3 + Math.random() * 0.5 });
        }
      }
      for (let i = bubbles.length - 1; i >= 0; i -= 1) if (t - bubbles[i].born > bubbles[i].life) bubbles.splice(i, 1);
      bubbles.forEach((p) => {
        const age = t - p.born;
        drawBubble(ctx, p, age, 0, 0);
        const x = p.x + Math.sin(age * p.wob + p.ph) * 2.2;
        const y = p.y - p.rise * age;
        const over = Math.abs(x / W - 0.5) < 0.27 && Math.abs(y / H - 0.5) < 0.2;
        const q = (age / p.life - p.glint) / 0.12;
        if (!over || q < 0 || q > 1) return;
        const g = Math.sin(Math.PI * q);
        star(ctx, x - p.r * 0.3, y - p.r * 0.35, p.r * (1.2 + 1.3 * g), 0.9 * g);
      });
      // Hovering over or tapping the finished pendant wakes a soft ripple of sparkle across its stones.
      const since = now / 1000 - sparkleAt.current;
      if (phase.current === "done" && since < 1.6) {
        const [fx, fy, fk] = m.final;
        (it.sparks || []).forEach(([sx, sy, sz], i) => {
          const w = clamp((since - (sx / 100) * 0.5 - (i % 3) * 0.08) / 0.7);
          if (w <= 0 || w >= 1) return;
          const g = Math.sin(Math.PI * w);
          const px = W * (0.5 - fx * fk + (sx / 100) * fk);
          const py = H * (0.5 - fy * fk + (sy / 100) * fk);
          const r = sz * (W / 720) * (0.45 + 0.75 * g);
          const bloom = ctx.createRadialGradient(px, py, 0, px, py, r * 0.55);
          bloom.addColorStop(0, `rgba(255,255,255,${(0.75 * g).toFixed(3)})`);
          bloom.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = bloom;
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
          star(ctx, px, py, r, 0.95 * g, true);
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [m, it.sparks]);

  const finish = () => {
    phase.current = "done";
    pendLayer.current.style.opacity = "1";
    setEnded(true);
  };
  useEffect(() => {
    const a = fishVid.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      a.play().catch(finish);
    }, { threshold: 0.45 });
    io.observe(a);
    return () => io.disconnect();
  }, []);
  const replay = () => {
    const a = fishVid.current;
    a.currentTime = 0;
    phase.current = "video";
    pendLayer.current.style.opacity = "0";
    morphCanvas.current.style.opacity = "0";
    setEnded(false);
    a.play().catch(finish);
  };

  return (
    <>
      <figure className="relative aspect-video w-full overflow-hidden bg-[#F4EBEB]" aria-label={it.alt} onPointerEnter={sparkle} onClick={sparkle} data-testid="creation-video-frame">
        <div ref={fishLayer} className="absolute" data-testid="creation-video-stage">
          <video ref={fishVid} src={mediaUrl(it.video)} muted playsInline preload="auto" disablePictureInPicture className="block h-full w-full max-w-none" onEnded={finish} data-testid="creation-video" />
        </div>
        <canvas ref={morphCanvas} className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: 0 }} aria-hidden="true" data-testid="creation-video-morph" />
        <div ref={pendLayer} className="absolute" style={{ opacity: 0 }} data-testid="creation-video-pendant-layer">
          <img src={m.still} alt="" className="block h-full w-full max-w-none" draggable="false" />
          {ended && it.glintMask && <Glint it={it} />}
        </div>
        <canvas ref={fizz} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" data-testid="creation-video-bubbles" />
      </figure>
      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={replay}
          tabIndex={ended ? 0 : -1}
          aria-hidden={!ended}
          className={`inline-flex items-center gap-2 text-[0.66rem] uppercase tracking-[0.26em] text-ink transition-[opacity,color] duration-[1400ms] ease-out hover:text-bordeaux ${ended ? "opacity-100" : "pointer-events-none opacity-0"}`}
          data-testid="creation-video-replay"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.2} /> Restart
        </button>
      </div>
    </>
  );
}
