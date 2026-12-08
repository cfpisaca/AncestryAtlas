// Precomputed click-target "blobs" for countries that are too small and/or
// too scattered to click reliably on WorldMap2D at its default zoom.
//
// This is NOT a simple "small country" list — it's deliberately restricted
// to countries with no other country within NEIGHBOR_SAFE_DISTANCE (8px in
// this map's own projected coordinates). That rule is what keeps the
// Caribbean, the European microstates (Monaco, San Marino, Liechtenstein,
// Andorra, Vatican City), and the Asian city-states/enclaves (Singapore,
// Bahrain, Hong Kong, Macau) off this list entirely: each of those sits
// right next to a bigger, easily-clickable neighbor, so a blob there would
// only ever overlap that neighbor or another tiny blob next to it — which is
// exactly the overlapping-circle clutter this is supposed to fix, not cause.
// What's left is genuinely isolated ocean nations/territories (Pacific
// atolls, Seychelles, Maldives, Bermuda, Pitcairn, etc.) where a blob has
// open water on every side and nothing to collide with.
//
// cx/cy/rx/ry are in WorldMap2D's own projected pixel space (geoNaturalEarth1
// fitSize([1280, 666], Sphere) — see WIDTH/HEIGHT there). rx/ry are set
// per-axis from each country's own projected bounding box (not a single
// radius), so a spread-out chain like the Cook Islands or Maldives renders
// as an elongated oval along its real orientation instead of a generic
// circle. Regenerate by rerunning the computation this was derived from if
// countries.json is ever replaced with different source data:
//
//   1. For every country with total projected area under 1.5px², find its
//      nearest other country by minimum vertex-to-vertex distance (brute
//      force over every projected ring vertex of every feature).
//   2. Drop it if that nearest distance is under 8px (NEIGHBOR_SAFE_DISTANCE).
//   3. Otherwise take its projected bounding box: if the box's longer side
//      is under 60px, rx/ry = clamp(6, 48, halfWidth/halfHeight + 4px
//      padding). Above 60px the spread is either a real ocean-scale distance
//      or a bounding-box antimeridian artifact (Kiribati's own box measures
//      1248px wide even though no individual island is more than a pixel) —
//      either way one shape can't sensibly enclose it, so it falls back to a
//      fixed 6px dot on its single largest island's own centroid instead
//      (Kiribati, Federated States of Micronesia, and the Saint Helena group
//      below all hit this case).
export interface IslandBlob {
  name: string
  cx: number
  cy: number
  rx: number
  ry: number
}

export const ISLAND_BLOBS: IslandBlob[] = [
  { name: 'Pitcairn Islands', cx: 196.5, cy: 433.48, rx: 6, ry: 6 },
  { name: 'Seychelles', cx: 821.68, cy: 361.88, rx: 21.98, ry: 15.24 },
  { name: 'Kiribati', cx: 80.55, cy: 325.39, rx: 6, ry: 6 },
  { name: 'Marshall Islands', cx: 1239.54, cy: 298.08, rx: 13.77, ry: 15.06 },
  { name: 'Bermuda', cx: 421.2, cy: 199.59, rx: 6, ry: 6 },
  { name: 'Saint Helena, Ascension and Tristan da Cunha', cx: 619.91, cy: 398.72, rx: 6, ry: 6 },
  { name: 'Faroe Islands', cx: 620.04, cy: 80.69, rx: 6, ry: 6 },
  { name: 'Cocos (Keeling) Islands', cx: 982.1, cy: 383.16, rx: 6, ry: 6 },
  { name: 'Norfolk Island', cx: 1213.32, cy: 452.8, rx: 6, ry: 6 },
  { name: 'Cook Islands', cx: 85.79, cy: 396.62, rx: 9.51, ry: 30.8 },
  { name: 'Tonga', cx: 27.04, cy: 409.22, rx: 8.64, ry: 16.16 },
  { name: 'Wallis and Futuna', cx: 15.67, cy: 389.66, rx: 7.24, ry: 6.29 },
  { name: 'Tuvalu', cx: 1271.17, cy: 364.06, rx: 9.88, ry: 11.7 },
  { name: 'Maldives', cx: 900.4, cy: 310.48, rx: 6, ry: 9.4 },
  { name: 'Nauru', cx: 1233.53, cy: 335.14, rx: 6, ry: 6 },
  { name: 'Federated States of Micronesia', cx: 1201.37, cy: 304.68, rx: 6, ry: 6 },
  { name: 'Niue', cx: 46.29, cy: 411.5, rx: 6, ry: 6 },
  { name: 'Palau', cx: 1111.81, cy: 310.28, rx: 9.77, ry: 14.59 },
  { name: 'Christmas Island', cx: 1013.73, cy: 376.21, rx: 6, ry: 6 },
  { name: 'Tokelau', cx: 28.81, cy: 368.27, rx: 6, ry: 6 },
]
