import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { BURGUNDY, clamp, drawBubble, drawKoi, rnd, smooth, swim } from "@/components/MigratingFish";

const TAU = Math.PI * 2;

/* A burgundy butterfly koi crossing the header on a nearly straight course, trailing bubbles and
   now and then turning over in a barrel roll about its own long axis as it carries on swimming. */
function makeKoi(vw, h, rtl) {
  const L = vw < 1024 ? 40 : 52;
  const heading = rtl ? Math.PI : 0;
  const x = rtl ? vw + L * 0.4 : -L * 0.4;
  const y = h / 2 + rnd(-4, 4);
  return {
    L,
    x,
    y,
    heading,
    base: heading,
    speed: 40,
    ph: rnd(0, TAU),
    fl: rnd(0, TAU),
    seed: rnd(0, TAU),
    age: 0,
    alpha: 0,
    roll: 0,
    rollDir: Math.random() < 0.5 ? -1 : 1,
    nextRoll: rnd(2.2, 3.6),
    rollEnd: 0,
    bubbleAt: 0.4,
    pal: BURGUNDY,
    marks: Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => [rnd(0.2, 0.8), rnd(-0.5, 0.5), rnd(0.35, 0.7)]),
    hist: [{ x, y }, { x: x - Math.cos(heading) * L * 2.5, y }],
  };
}

function Swim({ rtl }) {
  const ref = useRef(null);
  useEffect(() => {
    const cvs = ref.current;
    const ctx = cvs.getContext("2d");
    let vw = cvs.offsetWidth;
    let h = cvs.offsetHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      vw = cvs.offsetWidth;
      h = cvs.offsetHeight;
      cvs.width = Math.round(vw * dpr);
      cvs.height = Math.round(h * dpr);
    };
    size();
    window.addEventListener("resize", size);
    const k = makeKoi(vw, h, rtl);
    const bubbles = [];
    // A slow emergence, then an easy, continuous gain in pace across the page.
    const cruise = clamp(vw / 7, 120, 230);
    let raf = 0;
    let last = performance.now();
    let t = 0;
    const DELAY = 0.5;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, h);
      const out = rtl ? k.x < -k.L * 2.4 : k.x > vw + k.L * 2.4;
      if (t > DELAY && !out) {
        k.age += dt;
        k.alpha = 0.85 * smooth(clamp(k.age / 0.8));
        // Nearly straight: only a soft, irregular meander around its course, kept to the header's middle.
        const drift = 0.07 * Math.sin(k.age * 0.9 + k.seed) + 0.04 * Math.sin(k.age * 2.1 + k.seed * 2);
        const pull = clamp((h / 2 - k.y) / h, -0.2, 0.2);
        k.heading = k.base + drift * (rtl ? -1 : 1) + (rtl ? -pull : pull);
        // The barrel roll: one full turn about the long axis, eased in and out, then onward.
        if (k.age > k.nextRoll && !k.rollEnd) {
          k.rollStart = k.age;
          k.rollEnd = k.age + rnd(1.1, 1.5);
        }
        if (k.rollEnd) {
          const p = clamp((k.age - k.rollStart) / (k.rollEnd - k.rollStart));
          k.roll = k.rollDir * TAU * smooth(smooth(p));
          if (p >= 1) {
            k.roll = 0;
            k.rollEnd = 0;
            k.rollDir = Math.random() < 0.7 ? k.rollDir : -k.rollDir;
            k.nextRoll = k.age + rnd(2.8, 5.5);
          }
        }
        const want = 40 + (cruise - 40) * smooth(clamp(k.age / 5)) * (k.rollEnd ? 1.15 : 1);
        // Livelier bubbles during a roll, a lighter trickle otherwise.
        swim(k, want, dt, bubbles, t, k.rollEnd > 0 || Math.sin(k.age * 1.3 + k.seed) > 0.4);
        for (let i = bubbles.length - 1; i >= 0; i -= 1) if (t - bubbles[i].born > bubbles[i].life) bubbles.splice(i, 1);
        bubbles.forEach((b) => drawBubble(ctx, b, t - b.born, 0, 0));
        drawKoi(ctx, k, 0, 0);
      } else if (out) {
        // Gone from view: no more bubbles; the last ones rise and fade out.
        for (let i = bubbles.length - 1; i >= 0; i -= 1) if (t - bubbles[i].born > bubbles[i].life) bubbles.splice(i, 1);
        bubbles.forEach((b) => drawBubble(ctx, b, t - b.born, 0, 0));
      }
      if (out && !bubbles.length) return;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, [rtl]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" data-testid="header-fish" data-direction={rtl ? "rtl" : "ltr"} />;
}

// Alternates direction with each new page visited (idempotent per path, safe under StrictMode).
let lastPath = null;
let rightToLeft = true;
const directionFor = (path) => {
  if (path !== lastPath) {
    lastPath = path;
    rightToLeft = !rightToLeft;
  }
  return rightToLeft;
};

export function HeaderFish({ path }) {
  const reduce = useReducedMotion();
  const rtl = useRef(null);
  if (rtl.current == null) rtl.current = directionFor(path);
  if (reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" data-testid="header-fish-layer">
      <Swim rtl={rtl.current} />
    </div>
  );
}
