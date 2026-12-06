import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";

const EASE = [0.22, 1, 0.36, 1];
const GROW = 3.4;
const DELAY = 0.5;
const VINE = "/ornaments/rose-garland-vine-v2.webp";
// The vine grows from left to right, as if it were being drawn through the words.
const grow = {
  hidden: { clipPath: "inset(0 100% 0 0)", opacity: 0 },
  shown: { clipPath: "inset(0 0% 0 0)", opacity: 0.6, transition: { duration: GROW, delay: DELAY, ease: EASE } },
};
// Thin windows where the vine passes in front of the letters, so it reads as woven through them.
const WEAVE = "linear-gradient(90deg, transparent 0 22%, #000 22.5% 25%, transparent 25.5% 31%, #000 31.5% 34%, transparent 34.5% 57%, #000 57.5% 60%, transparent 60.5% 72%, #000 72.5% 75%, transparent 75.5%)";
// The roses on the vine, as [file, left%, top%, width%, height%] of the garland. Each blooms as the vine reaches it.
const ROSES = [["l", 1.86, 3.79, 8.64, 45.5], ["lb", 10.84, 1.9, 4.23, 25.59], ["m", 49.28, 19.91, 3.9, 22.75], ["r", 91.96, 24.64, 8.04, 46.45]];
// Every leaf of the drawing, cut from the same illustration, as [left%, top%, width%, height%].
const LEAVES = [[2.964, 60.664, 2.286, 6.635], [5.588, 64.455, 1.185, 10.427], [8.383, 52.133, 2.371, 18.009], [11.092, 50.237, 1.524, 15.64], [15.072, 62.085, 2.964, 12.322], [20.491, 34.123, 1.439, 11.374], [22.185, 43.602, 1.948, 6.635], [33.192, 59.242, 2.371, 23.697], [31.499, 81.517, 2.202, 13.27], [44.708, 41.706, 2.371, 18.957], [44.708, 72.512, 1.101, 9.953], [53.175, 65.403, 1.016, 12.322], [55.8, 53.081, 1.863, 9.953], [57.07, 6.635, 1.948, 16.114], [60.881, 27.488, 2.286, 15.64], [63.082, 27.962, 2.117, 8.531], [75.445, 45.972, 1.439, 12.796], [86.198, 33.175, 1.863, 18.009], [88.654, 27.488, 1.609, 18.009], [88.908, 45.972, 2.794, 9.479], [89.754, 62.559, 2.202, 8.531], [88.23, 75.355, 1.524, 12.796], [91.109, 75.355, 1.609, 13.744]];

// Leaves that have fallen stay gone for the rest of the visit; only a page refresh restores them.
const fallen = new Set();
let hinted = false;

const rand = (a, b) => a + Math.random() * (b - a);
const pos = (l, t, w, h) => ({ left: `${l}%`, top: `${t}%`, width: `${w}%`, height: `${h}%` });

// Each touch makes every rose breathe: a soft swell and settle, each at its own moment.
const Rose = ({ id, left, top, w, h, settled, open, beat }) => {
  const swell = useMotionValue(1);
  useEffect(() => {
    if (!beat) return undefined;
    const run = animate(swell, [null, 1.13, 0.97, 1.02, 1], { duration: 1.5, delay: Math.random() * 0.05, ease: [[0.2, 0.7, 0.4, 1], "easeInOut", "easeInOut", "easeOut"], times: [0, 0.3, 0.62, 0.84, 1] });
    return () => run.stop();
  }, [beat, swell]);
  return (
    <motion.div className="absolute" style={{ ...pos(left, top, w, h), scale: swell }} data-testid={`rose-pulse-${id}`}>
      <motion.img
        src={`/ornaments/rose-g-${id}.webp`}
        alt=""
        aria-hidden="true"
        draggable="false"
        className="h-full w-full max-w-none select-none"
        animate={settled ? (open ? "open" : "shown") : undefined}
        variants={{
          hidden: { opacity: 0, scale: 0.4, rotate: -25 },
          shown: { opacity: 0.7, scale: 1, rotate: 0, transition: { duration: settled ? 1.1 : 1.6, delay: settled ? 0 : DELAY + GROW * 0.55 * ((left + w / 2) / 100), ease: EASE } },
          open: { opacity: 0.85, scale: 1.16, rotate: 6, transition: { duration: 1.1, ease: EASE } },
        }}
        data-testid={`rose-bloom-${id}`}
      />
    </motion.div>
  );
};

// A random, unhurried path for one falling leaf: it loosens, sways from side to side and turns as it drifts down.
const fallPath = (first) => {
  const dir = Math.random() < 0.5 ? -1 : 1;
  const sway = rand(14, 34);
  const turn = rand(120, 320) * dir;
  return {
    animate: {
      x: [0, dir * rand(2, 6), -dir * sway * 0.6, dir * sway, -dir * sway * 0.4, dir * rand(10, 40)],
      y: [0, rand(5, 10), rand(45, 70), rand(95, 130), rand(150, 190), rand(210, 260)],
      rotate: [0, dir * rand(6, 14), turn * 0.35, turn * 0.6, turn * 0.85, turn],
      opacity: [0.7, 0.75, 0.75, 0.7, 0.4, 0],
    },
    // The first leaf lets go the instant it is touched; any companions follow a breath later.
    transition: { duration: rand(5.5, 8.5), delay: first ? 0 : rand(0.08, 0.35), ease: "easeInOut", times: [0, 0.04, 0.3, 0.53, 0.78, 1] },
  };
};

function Leaf({ i, falling, first, onGone }) {
  const [l, t, w, h] = LEAVES[i];
  const path = useRef(null);
  if (falling && !path.current) path.current = fallPath(first);
  return (
    <motion.img
      src={`/ornaments/leaf-${i}.webp`}
      alt=""
      aria-hidden="true"
      draggable="false"
      className="absolute max-w-none select-none"
      style={{ ...pos(l, t, w, h), transformOrigin: "50% 0%" }}
      variants={{ hidden: { opacity: 0 }, shown: { opacity: 0.7, transition: { duration: 1.2, delay: DELAY + GROW * 0.6 * ((l + w / 2) / 100) } } }}
      animate={falling ? path.current.animate : undefined}
      transition={falling ? path.current.transition : undefined}
      onAnimationComplete={() => { if (falling) onGone(i); }}
      data-testid={`rose-leaf-${i}`}
    />
  );
}

// A faint breathing ring centred just beneath the phrase, showing that it can be touched.
const Hint = () => (
  <motion.span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[calc(100%-0.6rem)] h-7 w-7 -translate-x-1/2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.4 }} data-testid="rose-tap-hint">
    <span className="box-tap-ring absolute inset-0 rounded-full border border-bordeaux/35" />
    <span className="box-tap-ring absolute inset-0 rounded-full border border-bordeaux/35 [animation-delay:1.2s]" />
    <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bordeaux/40" />
  </motion.span>
);

const box = "pointer-events-none absolute left-1/2 top-1/2 aspect-[1181/211] w-[118%] -translate-x-1/2 -translate-y-[46%]";

// "Life is sweeter with you", with a rose vine twined through the words. The words are always there; only the flowers move.
export function RoseFrame({ text }) {
  const reduce = useReducedMotion();
  const [settled, setSettled] = useState(false);
  const timer = useRef(null);
  const entered = useRef(0);
  useEffect(() => () => { clearTimeout(timer.current); }, []);
  const onEnter = () => {
    if (!entered.current) entered.current = performance.now();
    if (!timer.current) timer.current = setTimeout(() => setSettled(true), (DELAY + GROW + 1.6) * 1000);
  };
  const [open, setOpen] = useState(false);
  const [falling, setFalling] = useState(() => new Set());
  const firsts = useRef(new Set());
  const [beat, setBeat] = useState(0);
  const [showHint, setShowHint] = useState(!hinted);
  const touch = useRef(false);
  const remaining = LEAVES.map((_, i) => i).filter((i) => !fallen.has(i));
  // While the vine is still growing, only leaves that have already appeared can fall.
  const shownLeaves = () => {
    if (settled || reduce) return remaining;
    const age = entered.current ? (performance.now() - entered.current) / 1000 : 0;
    return remaining.filter((i) => age > DELAY + GROW * 0.6 * ((LEAVES[i][0] + LEAVES[i][2] / 2) / 100) + 0.6);
  };

  const dropLeaves = (pool) => {
    const order = [...pool].sort(() => Math.random() - 0.5);
    const picks = order.slice(0, Math.min(order.length, 1 + Math.floor(Math.random() * 3)));
    picks.forEach((i) => fallen.add(i));
    firsts.current.add(picks[0]);
    setFalling((f) => new Set([...f, ...picks]));
  };
  const onTap = () => {
    const pool = shownLeaves();
    if (!settled) {
      clearTimeout(timer.current);
      setSettled(true);
    }
    hinted = true;
    setShowHint(false);
    if (touch.current) setOpen((o) => !o);
    if (!reduce) setBeat((b) => b + 1);
    if (!reduce && pool.length) dropLeaves(pool);
  };
  const onGone = (i) => {
    setFalling((f) => { const n = new Set(f); n.delete(i); return n; });
  };

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label={`${text} Touch to let the leaves fall`}
      className="relative mx-auto mt-2 w-fit cursor-pointer touch-manipulation select-none px-3 py-6 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-bordeaux sm:px-10"
      initial={reduce ? "shown" : "hidden"}
      whileInView="shown"
      onViewportEnter={onEnter}
      viewport={{ once: true, amount: 0.4 }}
      onPointerDown={(e) => { touch.current = e.pointerType !== "mouse"; }}
      onHoverStart={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
      onHoverEnd={(e) => { if (e.pointerType === "mouse") setOpen(false); }}
      onClick={onTap}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); touch.current = false; onTap(); } }}
      data-testid="craft-rose-frame"
    >
      <motion.div className={box} variants={{ hidden: {}, shown: {}, open: {} }}>
        <motion.img src={VINE} alt="" aria-hidden="true" draggable="false" loading="lazy" decoding="async" className="h-full w-full max-w-none select-none" variants={grow} data-testid="rose-garland" />
        {LEAVES.map((_, i) => ((!fallen.has(i) || falling.has(i)) ? <Leaf key={i} i={i} falling={falling.has(i)} first={firsts.current.has(i)} onGone={onGone} /> : null))}
        {ROSES.map(([id, left, top, w, h]) => <Rose key={id} id={id} left={left} top={top} w={w} h={h} settled={settled} open={open && !reduce} beat={beat} />)}
      </motion.div>
      <p className="relative whitespace-nowrap font-display text-[1.6rem] italic text-bordeaux-deep [text-shadow:0_0_3px_#FAF8F4,0_0_6px_#FAF8F4,0_0_10px_#FAF8F4,0_0_16px_#FAF8F4,0_0_22px_#FAF8F4] sm:text-[2.1rem]" data-testid="craft-sentiment">{text}</p>
      <motion.img src={VINE} alt="" aria-hidden="true" draggable="false" loading="lazy" decoding="async" className={`${box} max-w-none select-none`} style={{ WebkitMaskImage: WEAVE, maskImage: WEAVE }} variants={grow} />
      {settled && showHint && !reduce && <Hint />}
      {/* Invisible extension of the touch area so the whole hint below the phrase is tappable. */}
      <span aria-hidden="true" className="absolute inset-x-0 top-full h-6" data-testid="rose-tap-area" />
    </motion.div>
  );
}
