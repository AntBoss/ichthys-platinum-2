import { Reveal } from "@/components/Motion";

const INK = "#8A6E55";
const line = { fill: "none", stroke: INK, strokeWidth: 0.8, vectorEffect: "non-scaling-stroke", strokeLinecap: "round", strokeLinejoin: "round" };

// Engraved marquise outline with its table and facet lines, centred at (cx, cy).
function Marquise({ cx = 50, cy = 30, w = 80, h = 36, facets = true, fill = "none" }) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const t = cy - h / 2;
  const b = cy + h / 2;
  const tl = cx - w * 0.26;
  const tr = cx + w * 0.26;
  const tt = cy - h * 0.2;
  const tb = cy + h * 0.2;
  return (
    <g>
      <path d={`M${l},${cy} Q${cx},${t - h * 0.5} ${r},${cy} Q${cx},${b + h * 0.5} ${l},${cy} Z`} {...line} fill={fill} />
      {facets && (
        <>
          <path d={`M${tl},${cy} Q${cx},${tt - h * 0.12} ${tr},${cy} Q${cx},${tb + h * 0.12} ${tl},${cy} Z`} {...line} />
          <path d={`M${l},${cy} L${tl},${cy} M${r},${cy} L${tr},${cy} M${cx},${t} L${cx},${tt} M${cx},${b} L${cx},${tb} M${cx - w * 0.22},${t + h * 0.08} L${tl + w * 0.06},${cy - h * 0.1} M${cx + w * 0.22},${t + h * 0.08} L${tr - w * 0.06},${cy - h * 0.1} M${cx - w * 0.22},${b - h * 0.08} L${tl + w * 0.06},${cy + h * 0.1} M${cx + w * 0.22},${b - h * 0.08} L${tr - w * 0.06},${cy + h * 0.1}`} {...line} opacity="0.7" />
        </>
      )}
    </g>
  );
}

function ShapeArt() {
  return (
    <svg viewBox="0 0 100 60" className="h-14 w-24" aria-hidden="true">
      <Marquise />
    </svg>
  );
}

// Five stones from D (colourless) to faintly warm: the bracelet's stones sit at the very start.
function ColourArt() {
  const tints = ["none", "rgba(214,190,140,0.14)", "rgba(214,190,140,0.26)", "rgba(206,176,120,0.38)", "rgba(196,160,100,0.5)"];
  return (
    <svg viewBox="0 0 100 60" className="h-14 w-24" aria-hidden="true">
      {tints.map((f, i) => <Marquise key={i} cx={12 + i * 19} cy={26} w={16} h={8} facets={false} fill={f} />)}
      <path d="M12,40 L12,46 M6,52 L88,52" {...line} />
      <path d="M12,49 L14.5,52 L12,55 L9.5,52 Z" {...line} fill={INK} />
    </svg>
  );
}

// A loupe over a marquise: pure inside, as a flawless stone.
function ClarityArt() {
  return (
    <svg viewBox="0 0 100 60" className="h-14 w-24" aria-hidden="true">
      <Marquise cx={44} cy={28} w={52} h={22} />
      <circle cx="44" cy="28" r="22" {...line} />
      <path d="M60,44 L74,56" {...line} strokeWidth="2.2" />
    </svg>
  );
}

// A grading report: a ruled sheet with a marquise plot and a ribboned seal.
function CertificateArt() {
  return (
    <svg viewBox="0 0 100 60" className="h-14 w-24" aria-hidden="true">
      <path d="M28,4 L72,4 L72,56 L28,56 Z" {...line} />
      <path d="M34,12 L66,12 M34,18 L58,18 M34,42 L52,42 M34,47 L56,47" {...line} opacity="0.7" />
      <Marquise cx={46} cy={30} w={20} h={9} facets={false} />
      <circle cx="63" cy="45" r="5" {...line} />
      <path d="M60,49.5 L58.5,56 L61.5,54 L63,57 M66,49.5 L67.5,56 L64.5,54" {...line} />
    </svg>
  );
}

const IGI = [
  ["LG825661332", "https://www.igi.org/Verify-Your-Report/?r=825661332"],
  ["LG790627893", "https://www.igi.org/verify-your-report/?r=790627893"],
  ["LG790627892", "https://www.igi.org/verify-your-report/?r=790627892"],
];

const NOTES = [
  { Art: ShapeArt, title: "Marquise", text: "2.10 carats in three stones", extra: "2.32 carats total weight" },
  { Art: ColourArt, title: "Colour · D", text: "The highest grade, entirely colourless" },
  { Art: ClarityArt, title: "Clarity · FL & VVS2", text: "Flawless body, VVS2 tails" },
  { Art: CertificateArt, title: "IGI Certificates", text: "One report for each principal stone", links: IGI },
];

export function DiamondNotes() {
  return (
    <ul className="mt-10 max-w-sm shrink-0 space-y-6 border-t border-hairline pt-8 xl:mt-8 xl:w-64 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0" data-testid="diamond-notes">
      {NOTES.map(({ Art, title, text, extra, links }, i) => (
        <Reveal key={title} delay={0.1 + i * 0.08}>
          <li className="flex items-center gap-5 xl:flex-col xl:items-start xl:gap-2" data-testid={`diamond-note-${i}`}>
            <Art />
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-bordeaux">{title}</p>
              <p className="mt-1 text-sm text-ink/80">{text}</p>
              {extra && <p className="text-sm text-ink/80" data-testid={`diamond-note-${i}-extra`}>{extra}</p>}
              {links && (
                <ul className="mt-1 space-y-0.5">
                  {links.map(([n, href]) => (
                    <li key={n}>
                      <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm tracking-[0.04em] text-ink/80 underline decoration-bordeaux/40 underline-offset-4 transition-colors duration-500 hover:text-bordeaux hover:decoration-bordeaux" data-testid={`igi-report-${n}`}>{n}</a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        </Reveal>
      ))}
    </ul>
  );
}
