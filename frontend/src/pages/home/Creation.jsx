import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { mediaUrl } from "@/lib/site";
import { ClipReveal, MaskLine, Reveal } from "@/components/Motion";
import { Ornament } from "@/components/Ornament";
import { DiamondNotes } from "@/pages/home/DiamondNotes";

function Shot({ it, ratio, priority = false }) {
  if (it.video) return <VideoShot it={it} />;
  const zoom = Number(it.zoom) || 1;
  return (
    <figure className={`group relative w-full overflow-hidden ${it.contain ? "bg-porcelain" : it.dark ? "bg-ink" : "bg-[#F4EBEB]"} ${ratio}`}>
      <div className="absolute inset-0 transition-transform duration-[2200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]">
        <img
          src={mediaUrl(it.src)}
          alt={it.alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={`h-full w-full ${it.contain ? "object-contain mix-blend-multiply" : "object-cover"}`}
          style={{ objectPosition: it.focus || "50% 50%", transform: `scale(${zoom})`, transformOrigin: it.focus || "50% 50%" }}
        />
      </div>
    </figure>
  );
}

// A silent film that plays once when it scrolls into view, then rests on its final frame.
// `frames` is a camera path over the film's own time: [seconds, focus x, focus y, scale]. The focus
// point is held at the centre of the widescreen box, scaled evenly (never stretched), and the
// framing glides between the keys so it follows the fish, then settles on the pendant.
const ease = (p) => p * p * (3 - 2 * p);
function framingAt(keys, time) {
  if (time <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i += 1) {
    if (time <= keys[i][0]) {
      const [t0, ...a] = keys[i - 1];
      const [t1, ...b] = keys[i];
      const p = ease((time - t0) / (t1 - t0));
      return a.map((v, k) => v + (b[k] - v) * p);
    }
  }
  return keys[keys.length - 1].slice(1);
}

function VideoShot({ it }) {
  const ref = useRef(null);
  const stage = useRef(null);
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const v = ref.current;
    const s = stage.current;
    const keys = it.frames || [[0, 0.5, 0.5, 1]];
    let cur = framingAt(keys, 0);
    let last = performance.now();
    let raf = 0;
    const apply = ([x, y, k]) => {
      s.style.width = `${k * 100}%`;
      s.style.height = `${k * 100}%`;
      s.style.left = `${50 - x * k * 100}%`;
      s.style.top = `${50 - y * k * 100}%`;
    };
    apply(cur);
    // A soft follow on top of the eased path, so even a restart glides back instead of jumping.
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const want = framingAt(keys, v.currentTime || 0);
      cur = cur.map((c, i) => c + (want[i] - c) * Math.min(1, dt * 5));
      apply(cur);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [it.frames]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      v.play().catch(() => setEnded(true));
    }, { threshold: 0.45 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  const replay = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    setEnded(false);
    v.play().catch(() => setEnded(true));
  };
  return (
    <>
      <figure className="relative aspect-video w-full overflow-hidden bg-[#F4EBEB]" data-testid="creation-video-frame">
        <div ref={stage} className="absolute" data-testid="creation-video-stage">
          <video
            ref={ref}
            src={mediaUrl(it.video)}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-label={it.alt}
            onEnded={() => setEnded(true)}
            className="block h-full w-full max-w-none"
            data-testid="creation-video"
          />
          {ended && it.glintMask && (
            // The same slow glint as the pendant in the story, clipped to the diamonds of the final frame.
            <div className="on-light pointer-events-none absolute inset-0" aria-hidden="true">
            <span className="pave-glint on-light" style={{ WebkitMaskImage: `url("${it.glintMask}")`, maskImage: `url("${it.glintMask}")` }} data-testid="creation-video-glint"><i /></span>
            {(it.sparks || []).map(([x, y, sz]) => (
              <svg key={`${x}-${y}`} viewBox="-10 -10 20 20" className="pave-spark" style={{ left: `${x}%`, top: `${y}%`, width: sz, height: sz, animationDelay: `${(1.6 + 9 * (0.06 + 0.52 * (x / 100))).toFixed(2)}s` }}>
                <path d="M0,-10 L1.4,-1.4 L10,0 L1.4,1.4 L0,10 L-1.4,1.4 L-10,0 L-1.4,-1.4 Z" fill="#fff" />
              </svg>
            ))}
            </div>
          )}
        </div>
      </figure>
      <div className="mt-5 flex justify-center">
        <button type="button" onClick={replay} className={`inline-flex items-center gap-2 text-[0.66rem] uppercase tracking-[0.26em] text-ink transition-colors hover:text-bordeaux ${ended ? "opacity-100" : "opacity-60"}`} data-testid="creation-video-replay">
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.2} /> Restart
        </button>
      </div>
    </>
  );
}

function Full({ it, i }) {
  return (
    <div className="py-6 lg:py-10" data-testid={`creation-item-${i}`}>
      <ClipReveal><Shot it={it} ratio="aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/9]" /></ClipReveal>
    </div>
  );
}

function Split({ it, i, reverse }) {
  const wide = it.notes && !reverse;
  return (
    <div className="shell grid items-center gap-10 py-14 lg:grid-cols-12 lg:gap-12 lg:py-24" data-testid={`creation-item-${i}`}>
      <ClipReveal className={`${wide ? "lg:col-span-5" : "lg:col-span-6"} ${reverse ? "lg:order-2 lg:col-start-7" : ""}`}>
        <Shot it={it} ratio="aspect-[4/5] lg:aspect-square" />
      </ClipReveal>
      <div className={wide ? "lg:col-span-7 lg:col-start-6" : `lg:col-span-4 ${reverse ? "lg:order-1 lg:col-start-2" : "lg:col-start-8"}`}>
        <h3 className="font-display text-4xl font-light leading-tight sm:text-5xl"><MaskLine inView>{it.title}</MaskLine></h3>
        <div className={it.notes ? "xl:flex xl:items-start xl:gap-12" : ""}>
          {it.text && (
            <div className="mt-6 max-w-sm space-y-4">
              {it.text.split(/\n\s*\n/).map((t, k) => <Reveal key={k} delay={0.15 + k * 0.06}><p className="body-copy">{t}</p></Reveal>)}
            </div>
          )}
          {it.notes && <DiamondNotes />}
        </div>
      </div>
    </div>
  );
}

function Pair({ items, start }) {
  return (
    <div className="shell grid gap-10 py-10 sm:grid-cols-2 sm:gap-5 lg:gap-8 lg:py-16" data-testid={`creation-pair-${start}`}>
      {items.map((it, k) => (
        <div key={k} className={k === 1 ? "sm:mt-24 lg:mt-40" : ""} data-testid={`creation-item-${start + k}`}>
          <ClipReveal><Shot it={it} ratio="aspect-[4/5]" /></ClipReveal>
          <div className="mt-5">
            <p className="font-display text-xl italic text-ink">{it.title}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function rows(items) {
  const out = [];
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].layout === "half") {
      const pair = items[i + 1]?.layout === "half" ? [items[i], items[i + 1]] : [items[i]];
      out.push({ type: "pair", items: pair, start: i });
      i += pair.length - 1;
    } else out.push({ type: items[i].layout, it: items[i], start: i });
  }
  return out;
}

export function Creation({ c }) {
  const items = Array.isArray(c.creation) ? c.creation.filter((it) => it?.src) : [];
  return (
    <section id="the-creation" className="relative isolate overflow-x-clip pb-16 pt-28 lg:pb-24 lg:pt-40" aria-labelledby="creation-title" data-testid="home-creation">
      <Ornament name="reef-school" from="right" opacity={0.5} className="right-0 top-5 w-[60%] sm:w-[40%] lg:top-8 lg:w-[32%]" />
      <div className="shell mb-14 grid gap-6 lg:mb-20 lg:grid-cols-12">
        <Reveal className="lg:col-span-3"><p className="eyebrow">{c.creationEyebrow}</p></Reveal>
        <h2 id="creation-title" className="font-display text-[clamp(1.8rem,3.4vw,3rem)] font-light leading-snug lg:col-span-8">
          <MaskLine inView>{c.creationIntro}</MaskLine>
        </h2>
      </div>
      {rows(items).map((r) =>
        r.type === "pair" ? <Pair key={r.start} items={r.items} start={r.start} /> : r.type === "full" ? <Full key={r.start} it={r.it} i={r.start} /> : <Split key={r.start} it={r.it} i={r.start} reverse={r.type === "split-reverse"} />,
      )}
    </section>
  );
}
