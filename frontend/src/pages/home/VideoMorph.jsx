import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { mediaUrl } from "@/lib/site";
import { drawBubble } from "@/components/MigratingFish";

// A silent film that plays once when it scrolls into view, then rests on its final frame.
// It is shown through two synchronised layers of the same footage. The fish layer follows the fish;
// the pendant layer is framed on the pendant. As the footage dissolves from one to the other, the
// layers cross-fade too, so the fish and the pendant occupy the same place at the centre and one
// simply becomes the other. Each layer keeps the footage's proportions (scaled evenly, never
// stretched) and is clamped so the widescreen box is always filled. Keys: [seconds, x, y, scale].
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// A continuous camera: a smooth (C1) cubic curve through the keys, timed to the footage, so the
// framing never stops and starts or changes pace abruptly between keys.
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

export function VideoMorph({ it }) {
  const fishVid = useRef(null);
  const pendVid = useRef(null);
  const fishLayer = useRef(null);
  const pendLayer = useRef(null);
  const fizz = useRef(null);
  const [ended, setEnded] = useState(false);
  const m = it.morph;

  useEffect(() => {
    const a = fishVid.current;
    const b = pendVid.current;
    const c = fizz.current;
    const ctx = c.getContext("2d");
    let curA = covered(framingAt(m.fish, 0));
    let curB = covered(framingAt(m.pendant, 0));
    let last = performance.now();
    let raf = 0;
    let t = 0;
    const bubbles = [];
    let nextBubble = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const time = a.currentTime || 0;
      // Keep the pendant layer in step with the fish layer (firmly while it is still hidden).
      if (!a.paused && Math.abs(b.currentTime - time) > (time < m.fade[0] - 0.3 ? 0.04 : 0.15)) b.currentTime = time;
      // A light follow on top of the path: imperceptible in playback, but a restart glides back.
      const f = Math.min(1, dt * 10);
      const wa = covered(framingAt(m.fish, time));
      const wb = covered(framingAt(m.pendant, time));
      curA = curA.map((v, i) => v + (wa[i] - v) * f);
      curB = curB.map((v, i) => v + (wb[i] - v) * f);
      place(fishLayer.current, curA);
      place(pendLayer.current, curB);
      pendLayer.current.style.opacity = ease(clamp((time - m.fade[0]) / (m.fade[1] - m.fade[0]))).toFixed(3);

      // Bubbles stream from the fish as it becomes the pendant, then thin out and fade away.
      // Those drifting over the diamonds catch a brief, tiny glint of light.
      const W = c.clientWidth;
      const H = c.clientHeight;
      if (c.width !== Math.round(W * 2)) {
        c.width = Math.round(W * 2);
        c.height = Math.round(H * 2);
      }
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const [b0, b1] = m.bubbles;
      if (!a.paused && time > b0 && time < b1 && t > nextBubble) {
        const p = (time - b0) / (b1 - b0);
        const live = Math.sin(Math.PI * Math.min(1, p * 1.25));
        nextBubble = t + 0.02 + (1 - live) * 0.14;
        const s = W / 600;
        const n = live > 0.6 && Math.random() < 0.4 ? 2 : 1;
        for (let j = 0; j < n; j += 1) {
          bubbles.push({ x: W * (0.5 + (Math.random() - 0.5) * 0.5), y: H * (0.5 + (Math.random() - 0.35) * 0.42), r: (1 + Math.random() * 2.6) * s, rise: (16 + Math.random() * 30) * s, wob: 1.5 + Math.random() * 1.5, ph: Math.random() * 6.28, born: t, life: 1.5 + Math.random() * 1.6, glint: 0.3 + Math.random() * 0.5 });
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
        const r = p.r * (1.2 + 1.3 * g);
        ctx.save();
        ctx.globalAlpha = 0.9 * g;
        ctx.fillStyle = "#fff";
        ctx.shadowColor = "rgba(255, 255, 255, 0.9)";
        ctx.shadowBlur = 4;
        ctx.beginPath();
        const cx = x - p.r * 0.3;
        const cy = y - p.r * 0.35;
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
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [m]);

  const playBoth = () => {
    const a = fishVid.current;
    const b = pendVid.current;
    b.currentTime = a.currentTime;
    Promise.all([a.play(), b.play()]).catch(() => setEnded(true));
  };
  useEffect(() => {
    const a = fishVid.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setEnded(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      playBoth();
    }, { threshold: 0.45 });
    io.observe(a);
    return () => io.disconnect();
  }, []);
  const replay = () => {
    fishVid.current.currentTime = 0;
    pendVid.current.currentTime = 0;
    setEnded(false);
    playBoth();
  };

  const video = (ref, extra) => (
    <video ref={ref} src={mediaUrl(it.video)} muted playsInline preload="auto" disablePictureInPicture className="block h-full w-full max-w-none" {...extra} />
  );
  return (
    <>
      <figure className="relative aspect-video w-full overflow-hidden bg-[#F4EBEB]" aria-label={it.alt} data-testid="creation-video-frame">
        <div ref={fishLayer} className="absolute" data-testid="creation-video-stage">
          {video(fishVid, { onEnded: () => setEnded(true), "data-testid": "creation-video" })}
        </div>
        <div ref={pendLayer} className="absolute" style={{ opacity: 0 }} data-testid="creation-video-pendant-layer">
          {video(pendVid, { "aria-hidden": "true" })}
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
