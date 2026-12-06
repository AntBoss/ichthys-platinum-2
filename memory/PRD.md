# MAISON ZAIR — PRD

## Original problem statement
Design and develop a fully functional, exceptionally refined, high-end luxury jewelry website for MAISON ZAIR, exclusively showcasing one piece: The Ichthys Bracelet — Pièce Unique (platinum; ~2.1 ct total D, FL–VVS2 HPHT laboratory-grown marquise diamonds; 32 natural pavé diamonds ~1.1–1.3 mm tracing the Ichthys symbol; platinum cable chain). A private-exhibition feel (Cartier / VCA / Boucheron / Chaumet editorial refinement, original identity), palette 85% ivory / 10% charcoal-platinum / 5% burgundy, high-contrast serif. Pages: Home, The Ichthys, The Making Of, The Presentation, The Maison, Contact, Privacy, Terms, Cookies. Private Enquiry instead of cart, editable availability, no fabricated claims, placeholders for unverified data. PWA, advanced SEO + AI discoverability, WCAG 2.2 AA, performance targets, legal drafts, secure admin CMS, deployment docs and pre-launch checklist. (Full brief supplied by the user in the first message.)

## User choices
- Admin: single owner email + password login
- Enquiries: saved to private admin inbox only (no email)
- Missing imagery: uploaded CAD rendering where it fits + clearly labelled placeholders
- Domain: not yet chosen, "something like zair.com" → configured as https://zair.com placeholder

## Architecture
React (CRA/craco) + Tailwind + framer-motion + Lenis + react-helmet-async; FastAPI + MongoDB; Emergent object storage for media. Content defaults in `frontend/src/lib/defaults.js`, owner overrides in Mongo `site_content` (history in `content_history`). PWA via `public/sw.js` (versioned caches, network-first pages, never caches enquiries/admin, offline content flagged so availability is hidden).

## User personas
- Discerning private client / collector viewing the piece and enquiring.
- The owner managing content, media, availability and enquiries.
- Search engines and AI assistants extracting accurate facts.

## Implemented (2026-12-04, iteration 6)
- Generated wrist and in-box conceptual renderings (from owner renderings as reference, labelled "Conceptual rendering"); added to product gallery.
- The Creation reduced to exactly 5 renderings: slate (full width) → wrist + box (side-by-side half-width pair, staggered) → principal marquise (half-width split) → pavé Ichthys (half-width split). New "half" layout value in Admin → Home → Creation.

## Implemented (2026-12-04, iteration 5)
- Added two owner-supplied images (AI-generated per filenames, labelled "Conceptual rendering"): slate view (Creation full-bleed #2, product gallery #2) and suede pavé-Ichthys view (Creation split "The Pavé Ichthys", product gallery pavé slot, final stage of The Story of Two Lines).

## Implemented (2026-12-04, iteration 4: bracelet-first homepage)
- New studio rendering (owner upload, public asset) as full-bleed hero with masked typography (Maison Zair / The Ichthys / Pièce Unique), slow scale-in, scroll + pointer parallax.
- Homepage order: Hero → The Creation (5 editable full-width/split shots, crops of the two owner renderings, labelled) → Materials & Details → The Story Behind the Creation (typographic) → ἸΧΘΥΣ origins → The Story of Two Lines → marquee → The Making Of → The Presentation → In brief → Closing.
- New rendering added as first product gallery image; hero image preloaded.

## Implemented (2026-12-04, iteration 3)
- Pavé stage: conceptual SVG illustration of 32 stones placed along the exact emblem centrelines on a platinum version of the original strokes, labelled "Conceptual illustration · not the actual setting"; replaced automatically by Admin → Story → Pavé Image upload.
- Dedicated page /the-story-of-two-lines (Article + Breadcrumb JSON-LD, own share image story-og.jpg, Web Share / copy-link button, in sitemap and footer; product page links to it).
- Viewing controls: pause/continue mid-draw, Slow viewing (×2.4), jump to each moment (Her line / His line / One symbol / In diamonds), replay; reduced-motion shows final state.

## Implemented (2026-12-04, iteration 2: personal & Christian storytelling)
- Emblem split pixel-exactly into "Her line" (upper arc) and "His line" (lower arc) → /public/emblem/*.png (union == original; no redrawing).
- Home: new ἸΧΘΥΣ origins section (acrostic, Roman-era persecution context, "line in the sand" presented as tradition with disclaimer) and "The Story of Two Lines" animated sequence (her line → his line → union + signature → pavé stage; uploadable pavé macro image, replay, reduced-motion static).
- Copy reworked across Home intro, materials, closing (signature "Two lines. Two hands. One faith. One creation."), marquee, product description/summary/FAQ (+3 questions), Making Of chapters I/II/VII, Presentation, Maison, SEO, llms.txt, noscript. The girl remains unnamed.
- Product page "The Meaning" block linking to /#the-story-of-two-lines. GFS Didot added for Greek glyphs.

## Implemented (2026-12-04)
- Editorial site: kinetic hero (masked line reveal, marquise-clipped CAD render, pointer 3D tilt + scroll parallax, drawn burgundy outline), slow marquee, intro, materials, craft preview, packaging preview with inscription, closing.
- The Ichthys page: hero + key facts, availability badge, enquiry CTA, gallery (10 slots + 360 placeholder) with lightbox, specs accordion with "Pending verification" markers, FAQ (8 Q&As), in-brief summary.
- Making Of (7 chapters with video/caption/transcript support), Presentation, Maison, Contact (validated enquiry form, consent checkbox, honeypot, reference number), Privacy/Terms/Cookie drafts with review notice, 404.
- Admin CMS (/admin): login, generic editor for every section, uploads (images/video/vtt), enquiries inbox (status, delete, CSV), password change, IndexNow ping.
- SEO: per-page titles/descriptions/canonicals/OG/Twitter, JSON-LD (Organization, WebSite, Product without Offer, FAQPage, BreadcrumbList, ImageObject, VideoObject when videos exist), robots.txt (search + AI-search allowed, training crawlers configurable), sitemap.xml, llms.txt, noscript factual HTML.
- PWA: manifest, icons (192/512/maskable/apple), offline page, service worker.
- Security: bcrypt + JWT httpOnly cookies, lockout, rate limiting, origin checks, security headers, noindex on API/admin.
- Docs: /app/DEPLOYMENT.md, /app/PRELAUNCH_CHECKLIST.md.

## 2026-12-04 updates
- Homepage: Creation = 5 renderings (half-width wrist/box pair), image labels removed per owner, Story of Two Lines controls reduced to Restart only, copy edits (Sex and the City inscription homage, "a person"), marquee "CT · Ichthys", Materials glyph "PT" centred with "D", footer symbol/tagline removed.
- Underwater ornament system: /app/frontend/src/components/Ornament.jsx + /public/ornaments/*.webp (12 transparent sepia line-art pieces: from the owner's 2 reference illustrations + 6 generated matching variations). Placed in Creation, Intro, Origins, Craft, Packaging, Closing, Footer, Ichthys description, Making Of header, Presentation header, Maison header/statement, Story page closing. Unadorned: hero, Materials, Two Lines, marquee, Contact, Legal.
- Story of Two Lines emblem: tail (start) of her-line rebuilt as a clean anti-aliased mitre along the corner bisector; stray fringe pixels and his-line's vertical tick removed; his-line extends slightly under her-line to stop a hairline seam at the joint. Union identical to original emblem; assets cache-busted to ?v=7.
- Story ending pendant: owner's latest pavé pendant render (2026-12-05), cut out onto transparency so it sits on the page ivory (/public/emblem/pendant-pave.webp?v=2). Glint softened for this brighter render. Emblem → pendant is now a slow overlapping dissolve driven by the story timeline (emblem fades, softens and recedes over 2.2 s; pendant settles in from a gentle blur over 2.6 s, starting 0.7 s later; caption crossfades rather than swapping). Box hint reads "Click to …" on mouse devices, "Tap to …" on touch. Added slow glint: a light band clipped to the pendant silhouette sweeps left→right every 9 s, with small four-point sparkles blooming on diamonds as it passes (off under reduced motion).
- Home "I couldn't help but wonder": the two box photos are one frame (/pages/home/BoxOpening.jsx). The box starts closed; tapping it opens it with a 1.6 s eased crossfade and tapping again closes it. Scrolling never changes it. A breathing double ring labelled "Tap to close / Tap to open" invites the tap, and a thin Closed / Open line shows the state. Reduced motion shows both photos side by side.
- 2026-12-05: Removed The Ichthys, The Making Of and The Presentation pages (files, routes, nav, footer, home links, admin tabs, sitemap, llms.txt, IndexNow list). Old URLs redirect to "/". Hero "Discover the Creation" now scrolls to #the-creation. Their content stays in the CMS data, unused.
- 2026-12-05: Footer simplified (Maison + Legal columns centred, left-aligned; hidden on Home only); Privacy Policy merged into Terms of Service (/privacy-policy → /terms-of-service#privacy); Cookie Policy link also opens cookie preferences. IGI Certificates note (3 report links) added to DiamondNotes. New "A Personal Signature" section under the CT/Ichthys marquee (/pages/home/PersonalSignature.jsx): owner's C/T clasp photos as one card that turns with the same dissolve as the box (crossfade + gentle scale/blur, 1.6 s), with a soft glint passing over the engraved initial after each turn, and the same breathing tap hint. Beneath it, "More Than Meets the Eye" (/pages/home/Inscription.jsx): the side-profile photo zooms into the principal marquise's girdle through a loupe vignette and resolves into the "I LOVE YOU MUNCHKIN" inscription close-up (2.4 s); clicking again reverses it. "I LOVE YOU MUNCHKIN." in its paragraph writes itself letter by letter on first view. "Life is sweeter with you." (Craft section) has a burgundy line-art rose vine (/public/ornaments/rose-garland.webp) woven through the words. A behind layer plus masked front strands grow left to right once on first view, The vine grows over 3.4 s (0.5 s delay) and the quote is static from the start. The four roses are separate pieces (rose-g-*.webp over rose-garland-base.webp) that bloom as the vine reaches them and open slightly on hover (desktop) or on tap (phones). The drawing's 23 leaves are separate pieces (/ornaments/leaf-N.webp over rose-garland-vine.webp). Each click or tap drops 1–3 random remaining leaves on randomized natural paths. Fallen leaves stay gone until a page refresh (module-level store, survives remounts), and once none are left a click only blooms the roses. Every tap or click also makes all four roses gently swell and settle, endlessly repeatable, alongside any leaf fall. The leaf-fall remnants (outline, stems, hatching around each leaf) were erased from the vine (now rose-garland-vine-v2.webp). A faint pulsing ring sits centred just beneath the phrase until the first touch. The phrase responds from the moment it is on screen, with no wait for the bloom; an early tap finishes the bloom. While the vine is still growing, only leaves that have already appeared can fall. There is no cooldown: the pulse restarts from its current size, and the first leaf moves the instant it is touched. Box: the first time it is opened after page load, a random school of 4–7 solid porcelain-filled engraved fish (fish-solo-filled.webp, filled with the footer colour #F2EEE7) is already clustered around the pendant and swims diagonally up and out on randomized paths. It never replays until refresh. Once the box is fully open, the fish appear around the pendant, swim up out of the box and curve down the page on a full-window canvas layer (components/MigratingFish.jsx, lib/escapedFish.js). They stay semi-transparent and visible the whole way. Joining is a true handoff. Near its place in the circle, a fish slows to the school's pace and morphs into the exact pose and look the school draws (schoolPose). The school then takes it over at its exact position, speed and heading, in front of the letters, and its usual spring carries it into the circle, so nothing fades out and nothing pops in. The school briefly swirls tighter and faster to welcome each newcomer. Each release has 3 to 5 fish, and they start swimming as soon as they appear. Most explore within the visible screen. Those that leave the screen slip back in from a side, level with the box. Wide turns always arc outward, and each fish leaves a tiny, quickly fading wake drawn with drawCurrent. The quote is darker (bordeaux-deep) and slightly larger with a stronger ivory halo (/pages/home/RoseFrame.jsx). New "A Pond of Its Own" section (/pages/home/PondDisc.jsx) sits directly under the Inscription and follows the same layout. It shows the owner's cream suede disc photo, background removed (/ornaments/pond-disc.webp, transparent, object-contain, resting directly on the page, with a faint two-layer warm drop shadow beneath it), in a 4:3 frame with a slow zoom on hover, an eyebrow "The Suede Disc", and the owner's paragraph.
- 2026-12-06: Box fish replaced by procedurally drawn pink butterfly koi (components/MigratingFish.jsx). They use fine rose-brown ink over translucent pink washes, with scales, gill line, eyes, barbels and blush markings. Their path-following spine lets the body, forked veil tail, long pectoral and pelvic fins and ruffled dorsal flow and lag through every turn. Each release has 3–5 koi, once per page load. Sequence: they twirl up from the pendant in rising pirouette loops, explore, then curve down to ZAIR at slightly slower speeds than before, re-entering from the sides if they leave the screen. They trail small inked bubbles that rise, waver and fade. Entering the water triggers a small footer splash (smaller ripple rings via onSplash/splashAt in lib/escapedFish.js) and the school's welcome swirl. The koi then stay pink, living in the overlay in pond-local coordinates, loosely circling the logo on independent paths (some against the school) with occasional slow pirouettes. The footer school no longer adopts migrants. Water-line wakes behind released fish were replaced by the bubbles. Tap indicator removed from the rose phrase; the suede disc image is static.







## Backlog
- P0: Owner supplies real photography/video, verified specs and legal details; final domain.
- P1: Build-time prerendering for full SSR-equivalent HTML; self-host fonts; responsive image variants (AVIF/WebP srcset) generated on upload.
- P2: 360° turntable viewer once image sequence exists; optional email notification for enquiries; optional consented analytics.

## Next tasks
- Collect real assets & verified data from owner; set domain; run pre-launch checklist.
