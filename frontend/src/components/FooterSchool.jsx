import { useEffect, useRef } from "react";
import { getMigrants, onSplash } from "@/lib/escapedFish";
import { clamp, drawBubble, drawKoi, rnd, steer, swim } from "@/components/MigratingFish";
import { useReducedMotion } from "framer-motion";

const INK = "#8A6E55";
export const FISH_SRC = "/ornaments/fish-solo.webp";
const TAU = Math.PI * 2;

/* How the school draws a fish heading (dx, dy) at depth z: tilt, edge-on turn, size and opacity. */
export function schoolPose(dx, dy, z) {
  const depth = 0.78 + 0.26 * z;
  const turn = Math.sign(dx || 1) * Math.max(0.14, Math.abs(dx));
  const rot = Math.max(-0.35, Math.min(0.35, Math.atan2(dy, Math.abs(dx) + 0.35))) * Math.sign(dx || 1);
  return { rot, sx: turn * depth, sy: depth, alpha: 0.42 + 0.4 * (z + 1) / 2 };
}

/* The original engraving, bent by a travelling body wave (head steady, tail sweeping). */
export function drawFish(ctx, img, w, phase) {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const s = w / sw;
  const h = sh * s;
  const STRIPS = 28;
  const step = sw / STRIPS;
  for (let i = 0; i < STRIPS; i += 1) {
    const sx = i * step;
    const u = 1 - (sx + step / 2) / sw;
    const y = Math.sin(phase - u * 2.5) * (0.15 + 2.2 * u * u) * (w / 110);
    ctx.drawImage(img, sx, 0, step + 0.8, sh, sx * s - w / 2, y - h / 2, (step + 0.8) * s, h);
  }
}

function makeSchool(n) {
  const r = Math.random;
  return Array.from({ length: n }, (_, i) => ({
    lag: i * (0.07 + r() * 0.05) + (r() - 0.5) * 0.06,
    rad: 0.86 + r() * 0.28,
    lift: (r() - 0.5) * 0.7,
    size: 0.8 + r() * 0.35,
    seed: r() * TAU,
    beat: 1.1 + r() * 0.5,
    phase: r() * TAU,
    ox: 0,
    oy: 0,
    vx: 0,
    vy: 0,
  }));
}

export function FooterSchool({ logoSrc }) {
  const reduce = useReducedMotion();
  const wrap = useRef(null);
  const back = useRef(null);
  const front = useRef(null);
  const logoRef = useRef(null);
  const pointer = useRef(null);
  const clicks = useRef([]);
  const track = (e) => {
    const r = wrap.current.getBoundingClientRect();
    pointer.current = { ...pointer.current, x: e.clientX - r.left, y: e.clientY - r.top, keep: null };
  };
  // A click (or tap) drops "food": a ripple spreads and the school crowds in more eagerly.
  const feed = (e) => {
    track(e);
    pointer.current.fed = performance.now();
    clicks.current.push({ x: pointer.current.x, y: pointer.current.y });
  };
  // Touch has no hover: keep the food where it was tapped for a few seconds.
  const leave = (e) => {
    if (e.pointerType === "mouse") {
      pointer.current = null;
      return;
    }
    const id = performance.now();
    if (pointer.current) pointer.current.keep = id;
    setTimeout(() => {
      if (pointer.current?.keep === id) pointer.current = null;
    }, 3500);
  };

  useEffect(() => {
    if (reduce) return undefined;
    const fish = new Image();
    fish.src = FISH_SRC;
    const logo = new Image();
    logo.src = logoSrc;
    const school = makeSchool(7 + Math.floor(Math.random() * 3));
    let swirl = 0;
    let swirlEnd = 0;
    const ripples = [];
    const koiBubbles = [];
    let raf = 0;
    let running = false;
    let last = performance.now();
    let t = 0;
    let orbit = Math.random() * TAU;
    let dims = null;

    const measure = () => {
      const el = wrap.current;
      const lg = logoRef.current;
      if (!el || !lg) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = el.offsetWidth;
      const H = el.offsetHeight;
      [back.current, front.current].forEach((c) => {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      });
      const lr = lg.getBoundingClientRect();
      const wr = el.getBoundingClientRect();
      // The pond's upper edge is the footer's burgundy line, which sits above this wrapper's top.
      const line = el.closest("footer")?.getBoundingClientRect().top ?? wr.top;
      const top = Math.max(0, line - wr.top + 1);
      dims = { W, H, dpr, top, lx: lr.left - wr.left, ly: lr.top - wr.top, lw: lr.width, lh: lr.height };
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (dims && fish.naturalWidth) {
        const { W, H, dpr, top, lx, ly, lw, lh } = dims;
        const cx = lx + lw / 2;
        const cy = ly + lh / 2;
        const R = lw * 0.5;
        const tilt = Math.max(0.42, (lh * 0.9) / R);
        const fishW = Math.max(40, Math.min(100, lw * 0.085));
        // Each newcomer is welcomed: the school briefly quickens and gathers into a tighter swirl.
        swirl += ((t < swirlEnd ? 1 : 0) - swirl) * Math.min(1, dt * 1.4);
        // Rhythmic, gently surging orbit.
        const spin = 0.2 * (1 + 0.18 * Math.sin(t * 0.55)) * (1 + 2.4 * swirl);
        orbit += dt * spin;

        const bctx = back.current.getContext("2d");
        const fctx = front.current.getContext("2d");
        [bctx, fctx].forEach((c) => {
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.clearRect(0, 0, W, H);
          c.globalAlpha = 1;
          c.globalCompositeOperation = "source-over";
          // Nothing is ever drawn above the burgundy line.
          c.save();
          c.beginPath();
          c.rect(0, top, W, H - top);
          c.clip();
        });

        const placed = school.map((f) => {
          // Each fish drifts a little ahead or behind, wider or tighter, in its own rhythm.
          const th = orbit - f.lag + 0.06 * Math.sin(t * 0.37 + f.seed);
          const rr = R * (f.rad + 0.05 * Math.sin(t * 0.29 + f.seed * 2)) * (1 - 0.17 * swirl);
          const z = Math.sin(th);
          const x = cx + rr * Math.cos(th);
          const y = cy + rr * tilt * 0.5 * z + lh * (f.lift * (1 - 0.45 * swirl) + 0.12 * Math.sin(t * 0.45 + f.seed));
          const dx = -Math.sin(th);
          const dy = tilt * 0.5 * Math.cos(th);
          f.front = Math.max(0, (f.front ?? 0) - dt / 3);
          // The cursor is food: every fish in the pond rushes to it, crowds in very close and keeps
          // circling it, jostling on small, irregular loops. Without the cursor, a damped spring
          // eases each fish back into its circle around the logo.
          const cur = pointer.current;
          let tx = 0;
          let ty = 0;
          // Startled by a click: each fish darts away from the splash at its own moment, speed
          // and angle, then regains composure and swims back to the food.
          const startled = f.startleEnd > t;
          if (startled && t >= f.startleAt && !f.kicked) {
            f.kicked = true;
            const ex = x + f.ox - f.spx;
            const ey = y + f.oy - f.spy;
            const d = Math.hypot(ex, ey);
            // Fish right at the splash burst outward in every direction; others flee straight away.
            const base = d < fishW * 1.5 ? Math.random() * TAU : Math.atan2(ey, ex);
            const ux = Math.cos(base);
            const uy = Math.sin(base);
            f.vx += (ux * Math.cos(f.spin) - uy * Math.sin(f.spin)) * f.burst;
            f.vy += (ux * Math.sin(f.spin) + uy * Math.cos(f.spin)) * f.burst * 0.75;
          }
          const w = cur && !startled ? 1 : 0;
          if (cur) {
            const excited = cur.fed && performance.now() - cur.fed < 1600 ? 1.6 : 1;
            const a = t * (2.1 + f.beat * 0.8) * excited * (f.seed > Math.PI ? 1 : -1) + f.seed;
            const ring = fishW * (0.12 + f.rad * 0.22 + 0.08 * Math.sin(t * 2.3 + f.seed) + 0.05 * Math.sin(t * 5.1 + f.seed * 3));
            tx = cur.x + Math.cos(a) * ring - x;
            ty = cur.y + Math.sin(a) * ring * 0.75 - y;
          }
          f.pull = (f.pull ?? 0) + (w - (f.pull ?? 0)) * Math.min(1, dt * (startled ? 9 : w > (f.pull ?? 0) ? 2.4 : 1.2));
          const k = f.pull;
          const home = startled ? 0 : 1;
          // Only fish keep a sliver of space from each other (never from the cursor).
          let sx = 0;
          let sy = 0;
          if (k > 0.05) {
            school.forEach((o) => {
              if (o === f || o.lx == null || f.lx == null) return;
              const ex = f.lx - o.lx;
              const ey = (f.ly - o.ly) * 1.6;
              const d = Math.hypot(ex, ey) || 1;
              const room = fishW * 0.32;
              if (d < room) {
                sx += (ex / d) * (1 - d / room) * 260;
                sy += (ey / d) * (1 - d / room) * 180;
              }
            });
          }
          // Relaxed return: a soft, well-damped spring; graceful pursuit: a moderate one.
          const fx = (1 - k) * -1.6 * home * f.ox + k * 12 * (tx - f.ox) - (startled ? 2.2 : 2.6 + k * 3) * f.vx + sx * k;
          const fy = (1 - k) * -1.6 * home * f.oy + k * 12 * (ty - f.oy) - (startled ? 2.2 : 2.6 + k * 3) * f.vy + sy * k;
          f.vx += fx * dt;
          f.vy += fy * dt;
          // Speed hierarchy: relaxed (orbit pace) < pursuit < startled. Speeds above the current
          // limit are eased down rather than clipped, so nothing ever lurches.
          const sp = Math.hypot(f.vx, f.vy);
          const relaxed = R * 0.2;
          const vmax = startled ? fishW * 18 : w ? fishW * 7 : relaxed * 0.7;
          if (sp > vmax) {
            const s = 1 + (vmax / sp - 1) * Math.min(1, dt * (startled ? 20 : 3));
            f.vx *= s;
            f.vy *= s;
          }
          f.ox += f.vx * dt;
          f.oy += f.vy * dt;
          // Stay inside the pond: near its edges a fish is eased back in and turns along the
          // edge, and it can never cross it, so no fish is ever cut off by the frame.
          {
            // Margins measured from the fish's real drawn size at its largest depth.
            const half = fishW * f.size * 1.04 * 0.5;
            const mx = half * 1.5;
            const my = half * 1.1;
            const px = x + f.ox;
            const py = y + f.oy;
            const ex = px < mx ? mx - px : px > W - mx ? W - mx - px : 0;
            const ey = py < top + my ? top + my - py : py > H - my ? H - my - py : 0;
            const e = Math.min(1, dt * 8);
            if (ex) { f.ox += ex * e; if (Math.sign(f.vx) !== Math.sign(ex)) f.vx *= 1 - e; }
            if (ey) { f.oy += ey * e; if (Math.sign(f.vy) !== Math.sign(ey)) f.vy *= 1 - e; }
            f.ox = clamp(x + f.ox, half * 1.05, W - half * 1.05) - x;
            f.oy = clamp(y + f.oy, top + half * 0.7, H - half * 0.7) - y;
          }
          // Heading follows the fish's real motion, smoothed so turns are graceful.
          const hx = dx * R * 0.2 + f.vx;
          const hy = dy * R * 0.2 + f.vy;
          const hn = Math.hypot(hx, hy) || 1;
          const ease = Math.min(1, dt * (startled ? 14 : 6));
          f.hx = (f.hx ?? hx / hn) + (hx / hn - (f.hx ?? hx / hn)) * ease;
          f.hy = (f.hy ?? hy / hn) + (hy / hn - (f.hy ?? hy / hn)) * ease;
          const hm = Math.hypot(f.hx, f.hy) || 1;
          f.lx = x + f.ox;
          f.ly = y + f.oy;
          // Startled fish stay in full view (in front of the letters) so the escape reads clearly.
          const lift = Math.max(startled ? 1 : k, f.front);
          return { f, x: x + f.ox, y: y + f.oy, z: z + lift * (1 - z) * (0.9 + 0.1 * f.front), dx: f.hx / hm, dy: f.hy / hm };
        });

        // Feeding ripples: delicate rings of wavy water lines expanding from each click.
        while (clicks.current.length) {
          const c = clicks.current.shift();
          ripples.push({ x: c.x, y: c.y, born: t, ph: Math.random() * TAU });
          school.forEach((f) => {
            f.startleAt = t + Math.random() * 0.08;
            f.startleEnd = f.startleAt + 0.75 + Math.random() * 0.5;
            f.spx = c.x;
            f.spy = c.y;
            f.burst = fishW * (6 + Math.random() * 4);
            f.spin = (Math.random() - 0.5) * 1.6;
            f.kicked = false;
          });
          // The koi dart from the splash too, each in its own direction, then settle back.
          getMigrants().forEach((k) => {
            if (k.stage !== "pond") return;
            k.startleEnd = t + rnd(0.8, 1.3);
            const away = Math.atan2(cy + k.y - c.y, cx + k.x - c.x);
            k.heading = (Math.hypot(cx + k.x - c.x, cy + k.y - c.y) < fishW * 1.5 ? Math.random() * TAU : away) + rnd(-0.6, 0.6);
            k.speed = fishW * rnd(5, 7);
          });
        }
        for (let i = ripples.length - 1; i >= 0; i -= 1) if (t - ripples[i].born > 2.4) ripples.splice(i, 1);
        ripples.forEach((rp) => {
          [0, 0.28, 0.6].forEach((delay, j) => {
            const age = (t - rp.born - delay) / 1.7;
            if (age <= 0 || age >= 1) return;
            const e = 1 - (1 - age) ** 3;
            const rad = fishW * (0.25 + 2.4 * e) * (1 - j * 0.12) * (rp.size ?? 1);
            fctx.save();
            fctx.globalAlpha = 0.55 * (1 - age) ** 1.4;
            fctx.strokeStyle = INK;
            fctx.lineWidth = 0.8;
            fctx.beginPath();
            for (let s = 0; s <= 64; s += 1) {
              const an = (s / 64) * TAU;
              const wob = 1 + 0.035 * Math.sin(an * 5 + rp.ph + t * 2.2) + 0.02 * Math.sin(an * 9 - t * 3);
              const px = rp.x + Math.cos(an) * rad * wob;
              const py = rp.y + Math.sin(an) * rad * 0.42 * wob;
              if (s === 0) fctx.moveTo(px, py);
              else fctx.lineTo(px, py);
            }
            fctx.stroke();
            fctx.restore();
          });
        });

        placed
          .sort((a, b) => a.z - b.z)
          .forEach(({ f, x, y, z, dx, dy }) => {
            const ctx = z > 0 ? fctx : bctx;
            f.phase += dt * TAU * f.beat * (0.9 + 0.2 * Math.sin(t * 0.55));
            // Depth: nearer fish are larger and clearer; at the sides they turn edge-on.
            const p = schoolPose(dx, dy, z);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(p.rot);
            ctx.scale(p.sx, p.sy);
            ctx.globalAlpha = p.alpha;
            drawFish(ctx, fish, fishW * f.size, f.phase);
            ctx.restore();
          });

        // The pink koi: loosely following the school's circle with more freedom of their own,
        // passing behind the letters and back, drawn to the cursor and startled by splashes alike.
        getMigrants().forEach((k) => {
          if (k.stage !== "pond") return;
          if (k.lag == null) {
            k.lag = orbit - Math.atan2(k.y / (tilt * 0.5), k.x);
            k.rad = 0.78 + Math.random() * 0.36;
            k.liftK = (Math.random() - 0.5) * 0.6;
            k.front = 1;
            k.pull = 0;
            k.nextSpin = t + rnd(4, 10);
            k.spinUntil = 0;
          }
          const th = orbit - k.lag + 0.35 * Math.sin(t * 0.17 + k.seed) + 0.2 * Math.sin(t * 0.41 + k.seed * 2);
          const rr = R * (k.rad + 0.12 * Math.sin(t * 0.23 + k.seed));
          const z = Math.sin(th);
          let tx = rr * Math.cos(th);
          let ty = rr * tilt * 0.5 * z + lh * (k.liftK + 0.15 * Math.sin(t * 0.3 + k.seed));
          const cur = pointer.current;
          // Never let a koi slip out of the pond: at its edges it gives up fleeing and turns back.
          const px = cx + k.x;
          const py = cy + k.y;
          // The butterfly tail trails up to ~1.9 body lengths, so the soft edge sits well inside.
          const mxK = k.L * 2;
          const myK = k.L * 1.3;
          const edge = px < mxK || px > W - mxK || py < top + myK || py > H - myK;
          if (edge) k.startleEnd = 0;
          const startled = k.startleEnd > t;
          if (cur) {
            const a = t * 1.3 * k.dir + k.seed;
            const ring = fishW * (0.55 + 0.2 * Math.sin(t * 1.7 + k.seed));
            tx = cur.x - cx + Math.cos(a) * ring;
            ty = cur.y - cy + Math.sin(a) * ring * 0.75;
          }
          k.pull += ((cur || startled ? 1 : 0) - k.pull) * Math.min(1, dt * 1.6);
          const d = Math.hypot(tx - k.x, ty - k.y);
          let want = R * spin * k.rad * 1.1 + clamp(d / R) * fishW * 2.2;
          if (cur) want = fishW * (1.6 + 2.6 * clamp(d / (fishW * 4)));
          if (t > k.nextSpin) {
            k.spinUntil = t + rnd(1.4, 2.2);
            k.nextSpin = k.spinUntil + rnd(8, 16);
          }
          if (startled) {
            want = fishW * 2;
            k.heading += Math.sin(t * 3 + k.seed) * 0.8 * dt;
          } else if (t < k.spinUntil && !cur) {
            k.heading += k.dir * 3.2 * dt;
          } else if (!edge) {
            steer(k, tx, ty, dt, cur ? 0.15 : 0.5);
          }
          if (edge) {
            // Turn gracefully back towards the middle of the pond instead of crossing the frame.
            const back = Math.atan2((top + H) / 2 - py, W / 2 - px);
            const diff = Math.atan2(Math.sin(back - k.heading), Math.cos(back - k.heading));
            k.heading += clamp(diff * Math.min(1, dt * 3), -3 * dt, 3 * dt);
            want = Math.min(want, fishW * 2);
          }
          swim(k, want, dt, koiBubbles, t, false);
          k.x = clamp(cx + k.x, k.L * 0.9, W - k.L * 0.9) - cx;
          k.y = clamp(cy + k.y, top + k.L * 0.5, H - k.L * 0.5) - cy;
          k.front = Math.max(0, k.front - dt / 3);
          const zf = z + k.front * (1 - z);
          const zz = zf + k.pull * (1 - zf);
          k.L += ((k.Lf ?? k.L) * (0.78 + 0.26 * zz) / 1.04 - k.L) * Math.min(1, dt * 1.5);
          drawKoi(zz > 0 ? fctx : bctx, k, -cx, -cy);
        });
        for (let i = koiBubbles.length - 1; i >= 0; i -= 1) if (t - koiBubbles[i].born > koiBubbles[i].life) koiBubbles.splice(i, 1);
        koiBubbles.forEach((b) => drawBubble(fctx, b, t - b.born, -cx, -cy));

        // Fish behind the wordmark are hidden where its letters pass in front of them.
        if (logo.naturalWidth) {
          bctx.globalCompositeOperation = "destination-out";
          bctx.globalAlpha = 1;
          bctx.drawImage(logo, lx, ly, lw, lh);
          bctx.globalCompositeOperation = "source-over";
        }
        bctx.restore();
        fctx.restore();
      }
      if (!visible) running = false;
      if (running) raf = requestAnimationFrame(frame);
    };
    let visible = false;

    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap.current);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    }, { rootMargin: "120px" });
    io.observe(wrap.current);
    // A koi from the jewellery box entering the water: a small splash, and the school welcomes it.
    const unsplash = onSplash((x, y) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      ripples.push({ x: x - window.scrollX - r.left, y: y - window.scrollY - r.top, born: t, ph: Math.random() * TAU, size: 0.55 });
      swirlEnd = t + 2.4;
    });
    return () => {
      unsplash();
      stop();
      ro.disconnect();
      io.disconnect();
    };
  }, [reduce, logoSrc]);

  return (
    <div ref={wrap} onPointerMove={track} onPointerDown={feed} onPointerLeave={leave} className="relative translate-y-6 py-16 sm:translate-y-12 sm:py-20" data-testid="footer-school">
      {!reduce && <canvas ref={back} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" data-testid="footer-school-back" />}
      <img ref={logoRef} src={logoSrc} alt="" aria-hidden="true" className="relative z-10 mx-auto w-full max-w-[1100px] opacity-[0.07]" loading="lazy" decoding="async" />
      {!reduce && <canvas ref={front} className="pointer-events-none absolute inset-0 z-20 h-full w-full" aria-hidden="true" data-testid="footer-school-front" />}
    </div>
  );
}
