import { useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { Reveal, MaskLine } from "@/components/Motion";
import { TapHint } from "@/pages/home/BoxOpening";

const FRONT = "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/cfbfab2f0083f479_Engraved%20Silver%20C%20Clasp%20on%20Chain.png";
const BACK = "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/f219a12b3bb142ff_Silver%20Clasp%20with%20Engraved%20T.png";
const face = "absolute inset-0 h-full w-full object-cover";

// A soft band of light passing over the engraved initial once the clasp has settled.
const InitialGlint = () => (
  <span className="clasp-glint" aria-hidden="true" data-testid="clasp-glint">
    <i />
    <svg viewBox="-10 -10 20 20" className="clasp-glint-star"><path d="M0,-10 L1.3,-1.3 L10,0 L1.3,1.3 L0,10 L-1.3,1.3 L-10,0 L-1.3,-1.3 Z" fill="#fff" /></svg>
  </span>
);

// The platinum lobster clasp: one side carries a C, the other a T. A tap turns it over with the
// same dissolve as the jewellery box, and its hint fades back in afterwards, just like the box's.
function Clasp() {
  const reduce = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [turns, setTurns] = useState(0);
  const [verb] = useState(() => (typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ? "Click" : "Tap"));
  const p = useMotionValue(0);
  const backOpacity = useTransform(p, [0, 1], [0, 1]);
  const backScale = useTransform(p, [0, 1], [1.05, 1]);
  const frontScale = useTransform(p, [0, 1], [1, 1.03]);
  const frontBlur = useTransform(p, (v) => `blur(${(v * 3).toFixed(2)}px)`);
  const turn = () => {
    const next = !flipped;
    setFlipped(next);
    setTurns((n) => n + 1);
    animate(p, next ? 1 : 0, reduce ? { duration: 0 } : { duration: 1.6, ease: [0.65, 0, 0.35, 1] });
  };
  return (
    <button type="button" onClick={turn} aria-label={flipped ? "Turn the clasp to show the C" : "Turn the clasp to show the T"} className="relative isolate block aspect-[4/3] w-full cursor-pointer overflow-hidden bg-porcelain [transform:translateZ(0)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-bordeaux" style={{ touchAction: "manipulation" }} data-testid="clasp-flip-toggle">
      <motion.img src={FRONT} alt="The platinum lobster clasp, engraved with the initial C" decoding="async" className={face} style={{ scale: frontScale, filter: frontBlur }} draggable={false} data-testid="clasp-front" />
      <motion.img src={BACK} alt="The reverse of the platinum lobster clasp, engraved with the initial T" decoding="async" className={face} style={{ opacity: backOpacity, scale: backScale }} draggable={false} data-testid="clasp-back" />
      {turns > 0 && !reduce && <InitialGlint key={turns} />}
      <TapHint key={turns} label={`${verb} to turn`} testId="clasp-flip-hint" />
    </button>
  );
}

export function PersonalSignature() {
  return (
    <section className="relative isolate overflow-x-clip py-28 lg:py-40" data-testid="home-signature">
      <div className="shell">
        <Reveal className="mx-auto max-w-3xl">
          <Clasp />
        </Reveal>
        <div className="mx-auto mt-16 max-w-xl text-center">
          <Reveal><p className="eyebrow mb-8">The Clasp</p></Reveal>
          {/* Its own stable layer, so the clasp's blur and scale never make mobile browsers repaint it away. */}
          <h2 className="font-display text-[clamp(2.2rem,4.6vw,4rem)] font-light leading-tight [backface-visibility:hidden] [transform:translateZ(0)]" data-testid="signature-heading">
            <MaskLine inView>A Personal <span className="italic text-bordeaux">Signature</span></MaskLine>
          </h2>
          <Reveal delay={0.15}>
            <p className="body-copy mt-8" data-testid="signature-text">
              Delicately engraved upon the platinum lobster clasp are her initials. A discreet yet deeply personal detail, forever connecting the piece to the woman for whom it was conceived. A signature hidden in plain sight, belonging uniquely to her.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
