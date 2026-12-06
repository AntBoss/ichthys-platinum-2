import { Reveal, MaskLine } from "@/components/Motion";

const DISC = "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/9fe93691a0c254b5_suede%20disc%20pendant%20infinity.webp";

// The cream suede disc that accompanies the bracelet, set out like the sections above it.
export function PondDisc() {
  return (
    <section className="relative isolate overflow-x-clip pb-28 lg:pb-40" data-testid="home-pond-disc">
      <div className="shell">
        <Reveal className="mx-auto max-w-3xl">
          <div className="group relative aspect-[4/3] w-full overflow-hidden bg-porcelain" data-testid="pond-disc-figure">
            <img
              src={DISC}
              alt="The Ichthys resting in a figure of eight on its handcrafted cream suede disc, shaped like a pond"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1800ms] ease-out group-hover:scale-[1.04]"
              data-testid="pond-disc-image"
            />
          </div>
        </Reveal>
        <div className="mx-auto mt-16 max-w-xl text-center">
          <Reveal><p className="eyebrow mb-8">The Suede Disc</p></Reveal>
          <h2 className="font-display text-[clamp(2.2rem,4.6vw,4rem)] font-light leading-tight" data-testid="pond-disc-heading">
            <MaskLine inView>A Pond <span className="italic text-bordeaux">of Its Own</span></MaskLine>
          </h2>
          <Reveal delay={0.15}>
            <p className="body-copy mt-8" data-testid="pond-disc-text">
              Handcrafted in cream suede, the accompanying jewelry disc draws inspiration from the gentle form of a pond. Conceived as a natural resting place for the Ichthys, it extends the aquatic symbolism of the creation beyond the bracelet itself. Even when not worn, the piece has a little world of its own.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
