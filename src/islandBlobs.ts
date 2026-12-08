// Precomputed click-target "blobs" for countries that are too small and/or
// too scattered to click reliably on WorldMap2D at its default zoom.
//
// Three rules, derived by comparing against two JetPunk reference
// screenshots (which blob isolated ocean nations like Tuvalu/Maldives/
// Seychelles but never the Caribbean or Monaco/Singapore/Vatican-style
// enclaves):
//
// 1. Sovereign/guessable only. Pulled from the same CONTINENT_BY_COUNTRY
//    minus TERRITORY_PARENT filter ClickQuiz itself uses to build its
//    target pool — a blob on a territory (Bermuda, French Polynesia,
//    Pitcairn...) would be pure clutter, since "Click: Bermuda" can never
//    actually be the prompt.
//
// 2. No other country within NEIGHBOR_SAFE_DISTANCE (8px in this map's own
//    projected coordinates), checked against every country regardless of
//    sovereignty. This is what keeps the Caribbean, the European
//    microstates, and the Asian city-states/enclaves off this list: each
//    sits right next to another landmass (a big one — France, Italy, China,
//    Malaysia — or, just as disqualifying, a cluster of other equally tiny
//    ones), so a blob there would only ever overlap something already
//    visible. It's also why Samoa and Comoros are NOT on this list despite
//    being small and remote-looking: each sits a couple of pixels from a
//    same-size sibling territory (American Samoa, Mayotte) that the real
//    coastline already renders — zooming to that cluster finds them fine.
//
// 3. Per-cluster, not per-country. A country's own islands are grouped by
//    single-linkage clustering (any two parts within MERGE_DISTANCE merge)
//    before sizing a blob — so Kiribati, whose Gilbert/Phoenix/Line groups
//    are genuinely thousands of km apart (and whose combined bounding box
//    measures 1248px wide purely from crossing the antimeridian), gets
//    three separate, sensibly-sized blobs instead of one undersized dot or
//    one absurdly large circle. Everything else in this list happens to be
//    compact enough to stay a single cluster.
//
// cx/cy/rx/ry are in WorldMap2D's own projected pixel space (geoNaturalEarth1
// fitSize([1280, 666], Sphere) — see WIDTH/HEIGHT there). rx/ry come from
// each cluster's own projected bounding box (half-width/half-height + 4px
// padding, clamped to [6, 52]), so a spread-out chain like the Maldives or
// Federated States of Micronesia renders as an elongated oval along its
// real orientation instead of a generic circle.
//
// Regenerate by rerunning this derivation if countries.json or
// continents.ts's guessable-country list is ever replaced with different
// source data: for every guessable country under 5px² of total projected
// area, cluster its parts (merge distance 50px), drop any cluster whose
// nearest other country (by minimum vertex-to-vertex distance, any
// country) is under 8px away, and size what's left as described above.
export interface IslandBlob {
  name: string
  cx: number
  cy: number
  rx: number
  ry: number
}

export const ISLAND_BLOBS: IslandBlob[] = [
  { name: 'Seychelles', cx: 821.68, cy: 361.88, rx: 21.98, ry: 15.24 },
  { name: 'Kiribati', cx: 1255.66, cy: 332.02, rx: 16.93, ry: 15.94 },
  { name: 'Kiribati', cx: 86.92, cy: 346.87, rx: 20.7, ry: 37.3 },
  { name: 'Kiribati', cx: 26, cy: 348.34, rx: 9.98, ry: 7.99 },
  { name: 'Marshall Islands', cx: 1239.54, cy: 298.08, rx: 13.77, ry: 15.06 },
  { name: 'Cape Verde', cx: 555.71, cy: 267.09, rx: 8.66, ry: 8.91 },
  { name: 'Tonga', cx: 27.04, cy: 409.22, rx: 8.64, ry: 16.16 },
  { name: 'Tuvalu', cx: 1271.17, cy: 364.06, rx: 9.88, ry: 11.7 },
  { name: 'Maldives', cx: 900.4, cy: 310.48, rx: 6, ry: 9.4 },
  { name: 'Nauru', cx: 1233.53, cy: 335.14, rx: 6, ry: 6 },
  { name: 'Federated States of Micronesia', cx: 1173.91, cy: 302.43, rx: 49.04, ry: 12.89 },
  { name: 'Palau', cx: 1111.81, cy: 310.28, rx: 9.77, ry: 14.59 },
]
