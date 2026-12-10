import { useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { Reveal, MaskLine } from "@/components/Motion";
import { TapHint } from "@/pages/home/BoxOpening";

// The clasp's two engraved faces, cut out of their photographs, over the empty plush they rest on.
const PLATE = "/ornaments/clasp-plate.webp";
const FRONT = "/ornaments/clasp-c.webp";
const BACK = "/ornaments/clasp-t.webp";
const face = "absolute inset-0 h-full w-full object-cover [backface-visibility:hidden]";

// A soft band of light passing over the engraved initial once the clasp has settled.
const InitialGlint = () => (
  <span className="clasp-glint" aria-hidden="true" data-testid="clasp-glint">
    <i />
    <svg viewBox="-10 -10 20 20" className="clasp-glint-star"><path d="M0,-10 L1.3,-1.3 L10,0 L1.3,1.3 L0,10 L-1.3,1.3 L-10,0 L-1.3,-1.3 Z" fill="#fff" /></svg>
  </span>
);

// The platinum lobster clasp: one side carries a C, the other a T. A tap turns it a smooth 180°
// about the chain, so the C face rotates away and the T face comes round, exactly as in the hand.
function Clasp() {
  const reduce = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [turns, setTurns] = useState(0);
  const [verb] = useState(() => (typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ? "Click" : "Tap"));
  const angle = useMotionValue(0);
  const turn = () => {
    const next = !flipped;
    setFlipped(next);
    setTurns((n) => n + 1);
    animate(angle, next ? 180 : 0, reduce ? { duration: 0 } : { duration: 1.6, ease: [0.65, 0, 0.35, 1] });
  };
  return (
    <button type="button" onClick={turn} aria-label={flipped ? "Turn the clasp to show the C" : "Turn the clasp to show the T"} className="relative isolate block aspect-[4/3] w-full cursor-pointer overflow-hidden bg-porcelain [transform:translateZ(0)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-bordeaux" style={{ touchAction: "manipulation" }} data-testid="clasp-flip-toggle">
      <img src={PLATE} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} aria-hidden="true" />
      <div className="absolute inset-0 [perspective:1600px]">
        <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateY: angle }}>
          <img src={FRONT} alt="The platinum lobster clasp, engraved with the initial C" decoding="async" className={face} draggable={false} data-testid="clasp-front" />
          <img src={BACK} alt="The reverse of the platinum lobster clasp, engraved with the initial T" decoding="async" className={face} style={{ transform: "rotateY(180deg)" }} draggable={false} data-testid="clasp-back" />
        </motion.div>
      </div>
      {turns > 0 && !reduce && <InitialGlint key={turns} />}
      {/* Kept mounted (no key) so the hint never blinks out while the clasp turns. */}
      <TapHint label={`${verb} to turn`} testId="clasp-flip-hint" instant />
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
