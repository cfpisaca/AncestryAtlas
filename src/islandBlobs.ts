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
// 2. A candidate is any guessable country whose biggest single landmass is
//    still cramped even at 8x zoom. Total projected area alone is a bad
//    proxy for this: a scattered chain of many small islands can add up to
//    a moderate total while no single piece of it is big enough to read as
//    the country. Vanuatu is the clearest example — 11 separate islands,
//    13.76px² of total area (above what an area-only cutoff used to
//    require), but the single biggest island is only 2.1x4.3px, ~17px on
//    its long side even zoomed all the way in. Solomon Islands and Bahamas
//    are the same shape of problem. What a candidate gets then depends on
//    its nearest other country (any country, any size, by minimum
//    vertex-to-vertex distance):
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
//      obviously a normal full-size country) AND the candidate's own
//      derived oval (rule 3) would still clamp to (or near) the 6px
//      minimum on both axes — i.e. there's no real "shape" left to trace,
//      just a point: this is Monaco/Vatican City/San Marino/
//      Liechtenstein/Andorra/Malta/Singapore/Bahrain, each small enough
//      that knowing which big neighbor it's next to doesn't actually help
//      you *click* it, so it gets a small fixed 4px dot on its own
//      largest-part centroid (shrunk from an original 6px — at that size
//      several of these visibly outsized the small-but-real countries
//      next to them, e.g. Bahrain's dot dwarfing the Qatar peninsula
//      beside it at moderate zoom; 4px is still a large improvement over
//      the sub-pixel reality without reading as "this country is bigger
//      than it is"). (Luxembourg next to Germany/Belgium/France
//      is the one landmark-adjacent case that's excluded entirely instead
//      — its own shape is ~20px on its shorter side even at 8x zoom,
//      already big enough to click without help, so neither a dot nor an
//      oval gets added.) These dots render on top of every country path
//      (see WorldMap2D), not underneath like the ocean ovals, specifically
//      so clicking them isn't at the mercy of whichever side of the
//      enclave happens to face open water instead of the big neighbor's
//      own territory.
//
//      A landmark neighbor that's close but NOT cramped on its own terms —
//      Solomon Islands is 1.73px from Papua New Guinea, São Tomé and
//      Príncipe is 6.73px from Equatorial Guinea — just gets the ordinary
//      rule 3 oval. Being next to something big is neutral-to-helpful for
//      *finding* the country; it only becomes a problem worth a dot when
//      the candidate is so small there's no real oval to draw in the
//      first place.
//
// 3. One oval per country, always — even for the genuinely-isolated case.
//    A country's own islands are grouped by single-linkage clustering (any
//    two parts within 50px merge, by true point-to-point distance — bbox-
//    to-bbox distance is NOT equivalent and can over-merge concave/spread
//    shapes, which is how an earlier pass here got Kiribati wrong); then
//    one cluster is kept as "the" oval.
//
//    That choice is the most total land area, EXCEPT where it visibly
//    picks the wrong place — which is exactly what happened to Kiribati at
//    first: its Line Islands group (Kiritimati/Christmas Island alone is
//    the single largest atoll in the country by land area) beat its Gilbert
//    Islands group (the capital, Tarawa, and the real population center) on
//    raw area, 0.72px² to 0.36px², so the "most area" rule put the oval
//    thousands of km from where every other Pacific micro-state blob
//    already sits (Nauru/Marshall Islands/Tuvalu are all right next to the
//    Gilbert group) — and, worse, the Line Islands cluster is one big
//    atoll's lagoon, so the oval ended up mostly empty water with barely a
//    speck of real coastline inside it. The Gilbert cluster has 25 parts
//    to the Line cluster's 6 — "most parts" is a better tiebreaker than
//    "most area" when a single oversized island can otherwise outvote an
//    entire populated archipelago. Kiribati now uses its Gilbert Islands
//    cluster, centered 2.5px east of that cluster's own bbox center (still
//    well within it — the real islands only span ±7px around their centroid
//    against a 16.93px rx) so the oval clears Nauru's dot instead of just
//    touching it, and as a side effect now fully contains the real Gilbert
//    chain for the first time (the untouched bbox-centered oval clipped a
//    couple of its own outermost points).
//
//    Bahamas hit a related but different problem: its real territory is one
//    continuous NW-SE chain with no natural cluster gap, and it's sandwiched
//    between two large countries, one at each end — Grand Bahama/Bimini in
//    the north sit only ~3.5px from Florida, Great Inagua in the south only
//    ~3.4px from Cuba. Enclosing the whole chain (or even just trimming one
//    end) made the oval bleed into whichever neighbor was still included.
//    There's no "wrong cluster" to swap to here — it's all one real
//    cluster — so both ends are dropped by hand instead, keeping only the
//    central islands (Andros, New Providence/Nassau, Eleuthera) that have
//    room to breathe on both sides. Same trade-off as Kiribati: a blob
//    covering the recognizable middle of the country beats a geometrically
//    complete one that swallows part of a neighboring country.
//
// cx/cy/rx/ry are in WorldMap2D's own projected pixel space (geoNaturalEarth1
// fitSize([1280, 666], Sphere) — see WIDTH/HEIGHT there). Oval rx/ry come
// from each cluster's own projected bounding box (half-width/half-height + 4px
// padding, clamped to [6, 52]), so a spread-out chain like the Maldives or
// Federated States of Micronesia renders as an elongated oval along its real
// orientation instead of a generic circle; the small landmark-adjacent dots
// are a fixed rx=ry=4 instead, since there's no "real extent" to trace for a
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
  { name: 'Kiribati', cx: 1258.16, cy: 332.02, rx: 16.93, ry: 15.94 },
  { name: 'Marshall Islands', cx: 1239.54, cy: 298.08, rx: 13.77, ry: 15.06 },
  { name: 'Cape Verde', cx: 555.71, cy: 267.09, rx: 8.66, ry: 8.91 },
  // ry trimmed from the padded-fit 16.16 (real Tongatapu-to-Vavaʻu chain is
  // 24.32px tall, so even 14.16 still clears it with 2px to spare) — at the
  // full padding it touched Samoa's oval just to the north.
  { name: 'Tonga', cx: 27.04, cy: 409.22, rx: 8.64, ry: 14.16 },
  { name: 'Tuvalu', cx: 1271.17, cy: 364.06, rx: 9.88, ry: 11.7 },
  { name: 'Maldives', cx: 900.4, cy: 310.48, rx: 6, ry: 9.4 },
  { name: 'Nauru', cx: 1233.53, cy: 335.14, rx: 6, ry: 6 },
  { name: 'Federated States of Micronesia', cx: 1173.91, cy: 302.43, rx: 49.04, ry: 12.89 },
  { name: 'Palau', cx: 1111.81, cy: 310.28, rx: 9.77, ry: 14.59 },
  { name: 'Samoa', cx: 33.44, cy: 389.64, rx: 6.56, ry: 6 },
  { name: 'Comoros', cx: 794.95, cy: 381.86, rx: 6.28, ry: 6.1 },
  { name: 'Vanuatu', cx: 1228.96, cy: 401.71, rx: 7.07, ry: 16.28 },
  { name: 'Mauritius', cx: 850.72, cy: 396.53, rx: 14.95, ry: 25.02 },
  { name: 'Bahamas', cx: 374.35, cy: 231.39, rx: 9.3, ry: 7.82 },
  { name: 'Solomon Islands', cx: 1211.26, cy: 370.95, rx: 20.35, ry: 14.8 },
  { name: 'São Tomé and Príncipe', cx: 664.76, cy: 329.45, rx: 6, ry: 7.45 },
  // Fiji doesn't actually fail rule 2's "biggest landmass still cramped at
  // 8x zoom" test — Viti Levu alone is ~40x32px there, well above the
  // cramped threshold — so it was correctly left off this list at first.
  // Added anyway on request: Viti Levu/Vanua Levu still read as two small
  // flecks among several real archipelagos and blobs in the same stretch of
  // ocean (Vanuatu, Tonga, Solomon Islands all nearby), so a blob still
  // helps you find it fast even though it doesn't need the bigger click
  // target. Oval covers the 3-part main-island cluster (bbox-derived, same
  // as rule 3); the 4th part — a sliver off in the far west of this map's
  // projected space — is the same part of Fiji's territory that crosses
  // the antimeridian, not a second landmass, so it's excluded same as any
  // other far-flung outlier.
  { name: 'Fiji', cx: 1266.49, cy: 405.72, rx: 9.74, ry: 10.22 },
  // Landmark-adjacent dots (rule 2's third case) — fixed 4px, rendered on
  // top of every country path, not underneath.
  { name: 'Monaco', cx: 663.85, cy: 152.57, rx: 4, ry: 4 },
  // Vatican City and San Marino are only ~8px apart (both embedded in
  // Italy) — at the base 4px radius their dots would already be close to
  // touching, so these two are shrunk further to 3px, just enough to stay
  // clearly separated while still being a large improvement over their
  // actual sub-pixel coastlines.
  { name: 'Vatican City', cx: 680.49, cy: 160.07, rx: 3, ry: 3 },
  { name: 'San Marino', cx: 680.07, cy: 151.77, rx: 3, ry: 3 },
  { name: 'Liechtenstein', cx: 670.22, cy: 138.8, rx: 4, ry: 4 },
  { name: 'Andorra', cx: 645.06, cy: 157.46, rx: 4, ry: 4 },
  { name: 'Malta', cx: 688.18, cy: 184.83, rx: 4, ry: 4 },
  { name: 'Singapore', cx: 1009.08, cy: 327.41, rx: 4, ry: 4 },
  { name: 'Bahrain', cx: 813.97, cy: 225.55, rx: 4, ry: 4 },
]
