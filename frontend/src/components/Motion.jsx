import { motion, useReducedMotion } from "framer-motion";
import { EASE } from "@/lib/site";

export function Reveal({ children, delay = 0, y = 28, className = "", as = "div" }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  if (reduce) return <M className={className}>{children}</M>;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 1.1, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

export function MaskLine({ children, delay = 0, className = "", inView = false }) {
  const reduce = useReducedMotion();
  const trigger = inView ? { whileInView: "show", viewport: { once: true, amount: 0.1 } } : { animate: "show" };
  return (
    <motion.span className={`block ${className}`} initial={reduce ? false : "hidden"} {...trigger}>
      {/* Extra room below for descenders (the "y" of Ichthys), offset by an equal negative margin so no box moves. */}
      <span className="-mb-[0.14em] block overflow-hidden pb-[0.22em]">
        <motion.span
          className="block will-change-transform"
          // Far enough below the mask that no ascender peeks through before the line rises.
          variants={{ hidden: { y: "160%" }, show: { y: "0%" } }}
          transition={{ duration: 1.35, ease: EASE, delay }}
        >
          {children}
        </motion.span>
      </span>
    </motion.span>
  );
}

export function Hairline({ className = "", delay = 0, vertical = false }) {
  const reduce = useReducedMotion();
  const axis = vertical ? "scaleY" : "scaleX";
  return (
    <motion.div
      aria-hidden="true"
      className={`${vertical ? "w-px h-full" : "h-px w-full"} bg-hairline ${className}`}
      style={{ transformOrigin: vertical ? "top" : "left" }}
      initial={reduce ? false : { [axis]: 0 }}
      whileInView={{ [axis]: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 1.6, ease: EASE, delay }}
    />
  );
}

export function ClipReveal({ children, className = "", delay = 0 }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.12 }}>
      <motion.div
        className="h-full w-full"
        variants={{ hidden: { clipPath: "inset(100% 0% 0% 0%)" }, show: { clipPath: "inset(0% 0% 0% 0%)" } }}
        transition={{ duration: 1.6, ease: EASE, delay }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function PageFade({ children }) {
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, ease: EASE }}>
      {children}
    </motion.div>
  );
}
