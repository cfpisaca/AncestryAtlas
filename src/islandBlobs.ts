// Precomputed click-target "blobs" for countries that are too small and/or
// too scattered to click reliably on WorldMap2D, even after zooming all the
// way in (8x, WorldMap2D's own scaleExtent cap).
//
// 1. Sovereign/guessable only. Pulled from the same CONTINENT_BY_COUNTRY
//    minus TERRITORY_PARENT filter ClickQuiz itself uses to build its
//    target pool — a blob on a territory (Bermuda, French Polynesia,
//    Pitcairn...) would be pure clutter, since "Click: Bermuda" can never
//    actually be the prompt.
//
// 2. Every other guessable country under 5px² of total projected area is a
//    candidate; what it gets then depends on its nearest other country
//    (any country, any size, by minimum vertex-to-vertex distance):
//
//    - Nothing within 8px: genuinely isolated. Gets the full oval
//      treatment in rule 3 below (Tuvalu, Seychelles, Palau, ...).
//
//    - Something within 8px that's itself tiny AND also guessable (i.e. it
//      would be a candidate for a blob of its own): adding a blob here
//      would only ever overlap that equally-small neighbor's own blob,
//      which is exactly the overlapping-circle clutter this is supposed to
//      fix, not cause — so it's left with no blob at all, same as before
//      this feature existed. This is the Caribbean chain (Grenada/Saint
//      Vincent/Saint Lucia/Dominica/Antigua/Saint Kitts, each a couple of
//      px from another equally tiny guessable island).
//
//      A tiny neighbor that ISN'T guessable (a territory, filtered out by
//      rule 1) doesn't count here — there's no competing target to collide
//      with, so the blob goes ahead. Samoa and Comoros both sit a couple
//      of pixels from a same-size sibling territory (American Samoa,
//      Mayotte, neither a quiz target), so both get the normal oval
//      treatment despite looking just as cramped as the Caribbean chain.
//      Genuinely unsolved: several of the actual Caribbean countries
//      (Barbados, Saint Lucia, Dominica...) are still only 6-14px even at
//      8x zoom, i.e. legitimately hard to click — but one-blob-per-country can't fix that without
//      recreating the overlap problem, since the whole chain is that small
//      and that close together. Left as a known gap rather than papering
//      over it with something that'll just cause the next complaint.
//
//    - Something within 8px that's a real landmark (area ≥ 30px², so
//      obviously a normal full-size country) AND the candidate itself is
//      still under ~15px on its shorter side even at 8x zoom: this is
//      Monaco/Vatican City/San Marino/Liechtenstein/Andorra/Malta/
//      Singapore/Bahrain — each is small enough that knowing which big
//      neighbor it's next to doesn't actually help you *click* it, so it
//      gets a small fixed 6px dot on its own largest-part centroid. (A
//      landmark neighbor that's already big enough to click without help —
//      Luxembourg next to Germany, São Tomé off the African coast — skips
//      this; the "too small to click" condition is what triggers it, not
//      mere proximity to something large.) These dots render on top of
//      every country path (see WorldMap2D), not underneath like the ocean
//      ovals, specifically so clicking them isn't at the mercy of whichever
//      side of the enclave happens to face open water instead of the big
//      neighbor's own territory.
//
// 3. One oval per country, always — even for the genuinely-isolated case.
//    A country's own islands are grouped by single-linkage clustering (any
//    two parts within 50px merge) first, so a single stray islet on the far
//    side of the map can't drag the oval's size or position toward open
//    ocean; then only the cluster holding the most total land area is kept.
//    This is why Kiribati — whose Gilbert/Phoenix/Line groups are genuinely
//    thousands of km apart, and whose combined bounding box measures 1248px
//    wide purely from crossing the antimeridian — still gets exactly one
//    oval, sized and placed from its Gilbert Islands group alone (the most
//    land and the capital, Tarawa), rather than either three separate ovals
//    or one dot/circle that tries to average three places at once. Every
//    other isolated country in this list happens to be a single cluster
//    already, so this only visibly changes Kiribati.
//
// cx/cy/rx/ry are in WorldMap2D's own projected pixel space (geoNaturalEarth1
// fitSize([1280, 666], Sphere) — see WIDTH/HEIGHT there). Oval rx/ry come
// from each cluster's own projected bounding box (half-width/half-height + 4px
// padding, clamped to [6, 52]), so a spread-out chain like the Maldives or
// Federated States of Micronesia renders as an elongated oval along its real
// orientation instead of a generic circle; the small landmark-adjacent dots
// are a fixed rx=ry=6 instead, since there's no "real extent" to trace for a
// single compact enclave — just a bigger target.
//
// Regenerate by rerunning this derivation if countries.json or
// continents.ts's guessable-country list is ever replaced with different
// source data.
export interface IslandBlob {
  name: string
  cx: number
  cy: number
  rx: number
  ry: number
}

export const ISLAND_BLOBS: IslandBlob[] = [
  { name: 'Seychelles', cx: 821.68, cy: 361.88, rx: 21.98, ry: 15.24 },
  { name: 'Kiribati', cx: 86.92, cy: 346.87, rx: 20.7, ry: 37.3 },
  { name: 'Marshall Islands', cx: 1239.54, cy: 298.08, rx: 13.77, ry: 15.06 },
  { name: 'Cape Verde', cx: 555.71, cy: 267.09, rx: 8.66, ry: 8.91 },
  { name: 'Tonga', cx: 27.04, cy: 409.22, rx: 8.64, ry: 16.16 },
  { name: 'Tuvalu', cx: 1271.17, cy: 364.06, rx: 9.88, ry: 11.7 },
  { name: 'Maldives', cx: 900.4, cy: 310.48, rx: 6, ry: 9.4 },
  { name: 'Nauru', cx: 1233.53, cy: 335.14, rx: 6, ry: 6 },
  { name: 'Federated States of Micronesia', cx: 1173.91, cy: 302.43, rx: 49.04, ry: 12.89 },
  { name: 'Palau', cx: 1111.81, cy: 310.28, rx: 9.77, ry: 14.59 },
  { name: 'Samoa', cx: 33.44, cy: 389.64, rx: 6.56, ry: 6 },
  { name: 'Comoros', cx: 794.95, cy: 381.86, rx: 6.28, ry: 6.1 },
  // Landmark-adjacent dots (rule 2's third case) — fixed 6px, rendered on
  // top of every country path, not underneath.
  { name: 'Monaco', cx: 663.85, cy: 152.57, rx: 6, ry: 6 },
  // Vatican City and San Marino are only ~8px apart (both embedded in
  // Italy) — at the usual 6px radius their dots overlap each other by
  // several px, so these two are shrunk to 4px instead, just enough to
  // stop overlapping while still being a large improvement over their
  // actual sub-pixel coastlines.
  { name: 'Vatican City', cx: 680.49, cy: 160.07, rx: 4, ry: 4 },
  { name: 'San Marino', cx: 680.07, cy: 151.77, rx: 4, ry: 4 },
  { name: 'Liechtenstein', cx: 670.22, cy: 138.8, rx: 6, ry: 6 },
  { name: 'Andorra', cx: 645.06, cy: 157.46, rx: 6, ry: 6 },
  { name: 'Malta', cx: 688.18, cy: 184.83, rx: 6, ry: 6 },
  { name: 'Singapore', cx: 1009.08, cy: 327.41, rx: 6, ry: 6 },
  { name: 'Bahrain', cx: 813.97, cy: 225.55, rx: 6, ry: 6 },
]
