import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { BURGUNDY, clamp, drawBubble, rnd, smooth, swim } from "@/components/MigratingFish";
import { drawKoi3D } from "@/components/koi3d";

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
    speed: 40 * Math.min(1, vw / 1440),
    ph: rnd(0, TAU),
    fl: rnd(0, TAU),
    seed: rnd(0, TAU),
    age: 0,
    alpha: 0,
    rollDir: Math.random() < 0.5 ? -1 : 1,
    // Spontaneous: some crossings have no roll at all, others roll anywhere along the way.
    nextRoll: Math.random() < 0.25 ? Infinity : rnd(1.5, 8.5),
    rollEnd: 0,
    rollDur: 1.6,
    rollAct: 0,
    bubbleAt: 0.4,
    pal: BURGUNDY,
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
    // A slow emergence, then an easy, continuous gain in pace. Speeds scale with the header's
    // width, so a phone crossing takes as long, and feels as unhurried, as a desktop one.
    const pace = () => Math.min(1, vw / 1440);
    const cruise = () => clamp(vw / 7, 45, 230);
    let raf = 0;
    let last = performance.now();
    let t = 0;
    // The koi waits, unseen just off-screen, until the page has finished loading and the browser is
    // delivering steady frames, so its entrance is never caught in the page's start-up work.
    let started = false;
    let steady = 0;
    let dtS = 1 / 60;

    const frame = (now) => {
      const raw = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!started) {
        steady = raw < 0.024 ? steady + 1 : 0;
        t += raw;
        if ((document.readyState === "complete" && steady >= 24) || t > 5) started = true;
        raf = requestAnimationFrame(frame);
        return;
      }
      // A softly averaged time step: an occasional slow frame is absorbed over the next few,
      // instead of showing as a jump or a stall in the koi's motion.
      dtS += (raw - dtS) * 0.12;
      const dt = dtS;
      t += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, h);
      const out = rtl ? k.x < -k.L * 2.4 : k.x > vw + k.L * 2.4;
      if (!out) {
        k.age += dt;
        k.alpha = smooth(clamp(k.age / 0.8));
        // Nearly straight: only a soft, irregular meander around its course, kept to the header's middle.
        const drift = 0.07 * Math.sin(k.age * 0.9 + k.seed) + 0.04 * Math.sin(k.age * 2.1 + k.seed * 2);
        const pull = clamp((h / 2 - k.y) / h, -0.2, 0.2);
        k.heading = k.base + drift * (rtl ? -1 : 1) + (rtl ? -pull : pull);
        // Between full barrel rolls: either a half roll (onto its back and back again) or a slow
        // glide on its side with fins spread; then the next full roll.
        if (k.age > k.nextRoll && !k.rollEnd) {
          const r = Math.random();
          const kind = r < 0.45 ? "full" : r < 0.75 ? "half" : "glide";
          k.rollKind = kind !== "full" && kind === k.rollKind ? "full" : kind;
          k.rollStart = k.age;
          k.rollDur = k.rollKind === "glide" ? rnd(2.6, 3.4) : k.rollKind === "half" ? rnd(1.6, 2) : rnd(1.5, 1.9);
          k.rollEnd = k.age + k.rollDur;
        }
        if (k.rollEnd) {
          const p = clamp((k.age - k.rollStart) / (k.rollDur + 0.6));
          k.rollAct = Math.sin(Math.PI * p) * (k.rollKind === "glide" ? 0.25 : 1);
          if (p >= 1) {
            k.rollAct = 0;
            k.rollEnd = 0;
            k.rollDir = Math.random() < 0.7 ? k.rollDir : -k.rollDir;
            k.nextRoll = Math.random() < 0.35 ? Infinity : k.age + rnd(1.5, 7);
          }
        }
        const v0 = 40 * pace();
        const glide = k.rollEnd && k.rollKind === "glide" ? Math.sin(Math.PI * clamp((k.age - k.rollStart) / k.rollDur)) : 0;
        const want = (v0 + (cruise() - v0) * smooth(clamp(k.age / 5)) * (1 + 0.12 * k.rollAct)) * (1 - 0.25 * glide);
        // Livelier bubbles during a roll, a lighter trickle otherwise.
        swim(k, want, dt, bubbles, t, k.rollEnd > 0 || Math.sin(k.age * 1.3 + k.seed) > 0.4);
        for (let i = bubbles.length - 1; i >= 0; i -= 1) if (t - bubbles[i].born > bubbles[i].life) bubbles.splice(i, 1);
        bubbles.forEach((b) => drawBubble(ctx, b, t - b.born, 0, 0));
        drawKoi3D(ctx, k);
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
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true" data-testid="header-fish-layer">
      <Swim rtl={rtl.current} />
    </div>
  );
}
