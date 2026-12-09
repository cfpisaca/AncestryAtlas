import { useMemo } from 'react'
import { geoBounds, geoMercator, geoPath, type GeoPath } from 'd3'
import type { Feature, Polygon } from 'geojson'
import type { CountryFeature } from './useWorldGlobe'

// Shared between CaribbeanDetailMap (the full modal) and CaribbeanPreview (the
// corner thumbnail that opens it) — same projection, same filtered country
// list, same viewBox size, just rendered at different CSS sizes. Keeping the
// geo math in one place means the thumbnail is a true small preview of the
// modal rather than a separately-tuned lookalike.
export const OCEAN_COLOR = '#0b1f2e'
export const LAND_COLOR = '#143347'
export const BORDER_COLOR = 'rgba(227, 236, 233, 0.35)'

export const CARIBBEAN_CANVAS_SIZE = 800

// Lon/lat window covering every country in CRAMPED_CARIBBEAN (Grenada north
// to Saint Kitts and Nevis) plus Trinidad and a bit of surrounding context
// (the ABC islands, Puerto Rico's edge, Martinique/Guadeloupe), fit to its
// own dedicated 800x800 canvas instead of the ~1/60th-width sliver these
// countries get on the shared 1280px world map. That dedicated resolution —
// not a synthetic blob — is what makes them individually clickable here.
const LON_RANGE: [number, number] = [-64.2, -58.3]
const LAT_RANGE: [number, number] = [10.2, 18.3]

// Ring order matters here beyond usual GeoJSON convention: d3-geo's
// spherical algorithms (fitExtent included) take a ring's inside to be
// whichever side is "small," determined by winding — get it backwards and
// a tiny box like this one is read as "everywhere except this box," which
// silently fits the projection to the whole world instead (this bit once;
// going SW→NW→NE→SE, not SW→SE→NE→NW, is what keeps it reading as the
// small region it's supposed to be).
const CARIBBEAN_BOUNDS: Feature<Polygon> = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [LON_RANGE[0], LAT_RANGE[0]],
        [LON_RANGE[0], LAT_RANGE[1]],
        [LON_RANGE[1], LAT_RANGE[1]],
        [LON_RANGE[1], LAT_RANGE[0]],
        [LON_RANGE[0], LAT_RANGE[0]],
      ],
    ],
  },
}

interface CaribbeanIslands {
  path: GeoPath
  visibleCountries: CountryFeature[]
}

export function useCaribbeanIslands(countries: CountryFeature[]): CaribbeanIslands {
  const path = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [40, 40],
        [CARIBBEAN_CANVAS_SIZE - 40, CARIBBEAN_CANVAS_SIZE - 40],
      ],
      CARIBBEAN_BOUNDS,
    )
    return geoPath(projection)
  }, [])

  // Without this, a huge country (Russia, Canada, the USA...) still gets
  // projected through this same tightly-zoomed scale — its real shape is
  // many times bigger than the whole visible canvas, so whatever sliver of
  // its edge sweeps through the viewBox renders as a giant, world-engulfing
  // shape that buries the actual Caribbean islands underneath it. Only
  // countries whose own lon/lat bounds actually overlap this window belong
  // here at all.
  const visibleCountries = useMemo(
    () =>
      countries.filter((country) => {
        const [[minLon, minLat], [maxLon, maxLat]] = geoBounds(country)
        return maxLon >= LON_RANGE[0] && minLon <= LON_RANGE[1] && maxLat >= LAT_RANGE[0] && minLat <= LAT_RANGE[1]
      }),
    [countries],
  )

  return { path, visibleCountries }
}
