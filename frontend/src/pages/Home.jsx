import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useContent } from "@/lib/content";
import { abs, mediaUrl, paragraphs } from "@/lib/site";
import { Seo } from "@/components/Seo";
import { Reveal, MaskLine, Hairline, ClipReveal, PageFade } from "@/components/Motion";
import { Frame } from "@/components/Media";
import { Marquee } from "@/components/Marquee";
import { Ornament } from "@/components/Ornament";
import { HeroBracelet } from "@/pages/home/HeroBracelet";
import { Creation } from "@/pages/home/Creation";
import { Origins } from "@/pages/home/Origins";
import { StoryOfTwoLines } from "@/pages/home/StoryOfTwoLines";
import { BoxOpening } from "@/pages/home/BoxOpening";
import { PersonalSignature } from "@/pages/home/PersonalSignature";
import { Inscription } from "@/pages/home/Inscription";
import { PondDisc } from "@/pages/home/PondDisc";
import { RoseFrame } from "@/pages/home/RoseFrame";

const MATERIALS = [
  { n: "I", glyph: "PT", title: "Platinum", text: "Platinum throughout the metal construction, from setting to cable chain." },
  { n: "II", glyph: "D", title: "D Colour Marquise Diamonds", text: "Approximately 2.1 carats total of HPHT laboratory-grown marquise-cut diamonds, FL to VVS2." },
  { n: "III", glyph: "32", title: "Natural Pavé Diamonds", text: "Thirty-two natural diamonds of VS clarity and G+ color trace the Ichthys symbol: fourteen at 1.1 mm and eighteen at 1.3 mm, totaling 0.22 carats." },
  { n: "IV", glyph: "1/1", title: "Pièce Unique", text: "A single creation, conceived for one person and existing as a piece entirely its own." },
];

function Intro({ c }) {
  return (
    <section className="relative isolate overflow-x-clip" data-testid="home-intro">
      <Ornament name="single-fish" from="left" opacity={0.55} className="left-0 top-8 w-[46%] sm:w-[30%] lg:top-24 lg:w-[20%]" />
      <Ornament name="ruffle-coral" from="bottom" opacity={0.5} flip className="bottom-0 right-0 hidden w-[17%] max-w-[280px] lg:block" />
      <div className="shell flex flex-col items-center py-32 text-center lg:py-48">
      <Reveal><p className="eyebrow mb-10">{c.introEyebrow}</p></Reveal>
      <h2 className="font-display text-[clamp(2.4rem,5.4vw,5rem)] font-light leading-[1.02]">
        <MaskLine inView>{c.introTitle}</MaskLine>
        <MaskLine inView delay={0.12} className="italic text-bordeaux">{c.introTitleItalic}</MaskLine>
      </h2>
      <div className="mx-auto mt-12 max-w-2xl space-y-6">
        {paragraphs(c.introText).map((t, i) => (
          <Reveal key={i} delay={0.2 + i * 0.1}><p className={i === 0 ? "lede text-ink" : "body-copy text-lg"}>{t}</p></Reveal>
        ))}
      </div>
      </div>
    </section>
  );
}

function Materials() {
  return (
    <section className="bg-porcelain py-28 lg:py-40" data-testid="home-materials">
      <div className="shell grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-32">
            <p className="eyebrow mb-6">Composition</p>
            <h2 className="font-display text-4xl font-light leading-tight sm:text-5xl">Four defining<br /><span className="italic">characteristics</span></h2>
          </div>
        </div>
        <ol className="lg:col-span-8">
          {MATERIALS.map((m, i) => (
            <li key={m.n} className="group relative" data-testid={`material-${i}`}>
              <Hairline delay={i * 0.08} className="!bg-ink/20" />
              <Reveal delay={i * 0.06} className="grid grid-cols-1 gap-x-6 py-10 sm:grid-cols-[10rem_1fr] sm:items-center sm:py-12">
                <span className="font-display text-6xl font-light leading-none text-bordeaux transition-transform duration-700 group-hover:translate-x-2 sm:text-center sm:text-7xl">{m.glyph}</span>
                <div className="mt-4 sm:mt-0">
                  <h3 className="font-display text-2xl sm:text-3xl">{m.title}</h3>
                  <p className="body-copy mt-3 max-w-md">{m.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Craft({ c }) {
  return (
    <section className="relative isolate overflow-x-clip" data-testid="home-craft">
      <Ornament name="pair-fish" from="right" opacity={0.55} className="right-0 top-6 w-[50%] sm:w-[34%] lg:top-14 lg:w-[24%]" />
      <div className="shell py-28 lg:py-44">
      <div className="mb-14 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
        <Reveal><p className="eyebrow mb-8">The Making Of</p></Reveal>
        <h2 className="font-display text-[clamp(2.4rem,6vw,5.5rem)] font-light leading-none">
          <MaskLine inView>From Two Lines</MaskLine>
          <MaskLine inView delay={0.1} className="italic">to One Piece</MaskLine>
        </h2>
        </div>
        <div className="max-w-sm">
          <Reveal><p className="body-copy">{c.craftText}</p></Reveal>
          {c.craftSentiment && <RoseFrame text={c.craftSentiment} />}
        </div>
      </div>
      <ClipReveal>
        <Frame src={c.craftMedia} poster={c.craftPoster} alt="Production footage of The Ichthys" label="Production footage of The Ichthys at the bench" ratio="aspect-[4/5] sm:aspect-[21/9]" />
      </ClipReveal>
      </div>
    </section>
  );
}

function Packaging({ c, inscription }) {
  return (
    <section className="relative isolate overflow-x-clip bg-porcelain py-28 lg:py-40" data-testid="home-packaging">
      <Ornament name="coral-left" from="bottom" opacity={0.55} className="bottom-0 left-0 hidden w-[10%] max-w-[170px] lg:block" />
      <div className="shell grid items-center gap-14 lg:grid-cols-12">
        <div className="lg:col-span-6 lg:col-start-1">
          <BoxOpening open={c.packagingImage} closed={c.packagingImageClosed} />
        </div>
        <div className="lg:col-span-5 lg:col-start-8">
          <Reveal><p className="eyebrow mb-8">{c.packagingTitle}</p></Reveal>
          {inscription && (
            <p className="font-display text-[clamp(2rem,4.2vw,3.6rem)] font-light italic leading-tight text-bordeaux">
              <MaskLine inView>{inscription}</MaskLine>
            </p>
          )}
          <div className="mt-8 max-w-md space-y-5" data-testid="packaging-text">
            {paragraphs(c.packagingText).map((t, i) => <Reveal key={i} delay={0.15 + i * 0.08}><p className="body-copy">{t}</p></Reveal>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function Closing({ symbol, signature }) {
  const parts = (signature || "").split(/(?<=\.)\s+/);
  return (
    <section className="relative isolate overflow-x-clip" data-testid="home-closing">
      <Ornament name="reef-drift" from="right" opacity={0.7} className="-right-2 bottom-0 w-[72%] sm:w-[46%] lg:w-[38%]" />
      <div className="shell flex flex-col items-center py-32 text-center lg:py-48">
      <Reveal><img src={mediaUrl(symbol)} alt="The Ichthys symbol" className="w-28 sm:w-36" loading="lazy" decoding="async" /></Reveal>
      <h2 className="mt-14 font-display text-[clamp(2.2rem,5.5vw,5rem)] font-light leading-[1.05]">
        <MaskLine inView>{parts.slice(0, 2).join(" ")}</MaskLine>
        <MaskLine inView delay={0.12} className="italic text-bordeaux">{parts.slice(2).join(" ")}</MaskLine>
      </h2>
      <Reveal delay={0.3} className="mt-14">
        <Link to="/contact" className="btn-maison" data-testid="closing-enquire-btn">Private Enquiry</Link>
      </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  const { content } = useContent();
  const { home, brand, product, presentation, story } = content;
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }), 400);
    return () => clearTimeout(t);
  }, [hash]);
  const org = { "@context": "https://schema.org", "@type": "WebPage", name: content.seo.home.title, url: abs("/"), about: { "@type": "Organization", name: "Maison Zair" }, description: brand.summary };
  return (
    <PageFade>
      <Seo page="home" path="/" image={home.heroImage} jsonLd={[org]} />
      <HeroBracelet c={home} product={product} />
      <Creation c={home} />
      <Materials />
      <Intro c={home} />
      <Origins s={story} />
      <StoryOfTwoLines s={story} />
      <Marquee />
      <PersonalSignature />
      <Inscription />
      <PondDisc />
      <Craft c={home} />
      <Packaging c={home} inscription={presentation.showInscription ? presentation.inscription : ""} />
      <Closing symbol={brand.symbol} signature={story.signature} />
    </PageFade>
  );
}
