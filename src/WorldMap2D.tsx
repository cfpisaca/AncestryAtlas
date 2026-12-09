import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { geoNaturalEarth1, geoPath, select, zoom, zoomIdentity } from 'd3'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { ISLAND_BLOBS } from './islandBlobs'
import type { CountryFeature } from './useWorldGlobe'

const WIDTH = 1280
// geoNaturalEarth1's projected sphere outline isn't 16:9 — it's ~1.923:1
// (measured via fitSize into a large square and reading back the bounds).
// Matching the box's own aspect ratio to that exactly, instead of an
// arbitrary 16:9, is what makes fitSize touch all four edges with zero
// leftover letterboxing — exported as MAP_ASPECT_RATIO so any page placing
// this in a box can match it.
const HEIGHT = 666
export const MAP_ASPECT_RATIO = `${WIDTH} / ${HEIGHT}`

// Same ocean/land colors as EmptyGlobe's blank state, so a plain (no-props)
// render of this still reads as the same "blank slate" concept.
const OCEAN_COLOR = '#0b1f2e'
const LAND_COLOR = '#143347'
const BORDER_COLOR = 'rgba(227, 236, 233, 0.25)'

// Projection/path only depend on WIDTH/HEIGHT, which never change, so build
// them once at module scope instead of on every render — recomputing a
// geoPath for ~177 countries on every zoom/pan tick is what was causing lag.
const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'Sphere' })
const path = geoPath(projection)
const SPHERE_PATH = path({ type: 'Sphere' }) ?? undefined

// Exposed so a caller that needs to draw its own overlay in this exact
// coordinate space (e.g. WorldQuiz's 2D "show missing countries" hint dots)
// can project a lon/lat into the same pixel space this map's own paths use,
// without duplicating the projection setup above.
export function projectPoint(lng: number, lat: number): [number, number] | null {
  return projection([lng, lat])
}
export { WIDTH as MAP_WIDTH, HEIGHT as MAP_HEIGHT }

// JetPunk's trick for micro-states (Nauru, Tuvalu, etc.): their real
// coastline is a pixel or less wide at this map's scale, and for scattered
// island nations the individual islands are too small/far apart to read as
// one country at all. ISLAND_BLOBS (see islandBlobs.ts for how it's derived
// and why it's a fixed, precomputed list rather than a runtime size check)
// gives those countries a translucent oval "blob" rendered underneath their
// real path — both as a bigger click target and as a visible territory
// outline where the real coastline alone doesn't read as one.
const BLOB_COLOR = 'rgba(227, 236, 233, 0.18)'

interface WorldMap2DProps {
  // Fired once, the first time the country data finishes loading — lets a
  // caller (e.g. a click-quiz) build its own guessable-names pool without
  // this component needing to know anything about quiz logic itself.
  onCountriesLoaded?: (countries: CountryFeature[]) => void
  onCountryClick?: (name: string) => void
  // Per-country fill override. Falls back to the default LAND_COLOR for any
  // name it doesn't return a color for (or when the prop itself is omitted).
  countryFill?: (name: string) => string | undefined
  // Rendered last, inside the same zoom/pan-transformed <g> as the country
  // paths — lets a caller (e.g. WorldQuiz's "show missing countries" hint
  // dots) draw its own overlay in this map's coordinate space (via
  // projectPoint) that pans/zooms along with everything else, instead of
  // sitting in a separate layer that drifts out of alignment the moment the
  // map is panned or zoomed.
  children?: ReactNode
}

// Fills whatever box its parent gives it, at the fixed WIDTH:HEIGHT ratio
// above (the box should match MAP_ASPECT_RATIO, or the SVG will letterbox
// inside it). With no props this is just a static blank map, same as
// before; onCountryClick/countryFill are what turn it into something
// interactive (e.g. ClickQuiz) without duplicating the projection/zoom/pan
// plumbing in a second component.
function WorldMap2D({ onCountriesLoaded, onCountryClick, countryFill, children }: WorldMap2DProps) {
  const [countries, setCountries] = useState<CountryFeature[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const groupRef = useRef<SVGGElement>(null)
  const onCountriesLoadedRef = useRef(onCountriesLoaded)
  onCountriesLoadedRef.current = onCountriesLoaded

  useEffect(() => {
    let cancelled = false
    fetch(`${import.meta.env.BASE_URL}data/countries.json`)
      .then((res) => res.json())
      .then((topology: Topology) => {
        if (cancelled) return
        const collection = feature(topology, topology.objects.countries as GeometryCollection)
        const loaded = collection.features as CountryFeature[]
        setCountries(loaded)
        onCountriesLoadedRef.current?.(loaded)
      })
      .catch(() => {
        // Prototype route — a failed fetch just leaves the map empty,
        // no retry/error UI needed yet the way the real quiz modes have.
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Wheel to zoom, drag to pan — mirrors the 3D globe's built-in orbit
  // controls so the two prototypes are a fair comparison. Scale is capped
  // at 1x min (can't zoom out past the default fit) and 8x max.
  //
  // extent is the real visible viewport ([0,0]-[WIDTH,HEIGHT]) and stays
  // exact. translateExtent (the content bound panning is clamped to) gets a
  // PAN_MARGIN pad beyond that same box — without it, a country sitting
  // near the antimeridian (Tuvalu, ~9px from the right edge at x=1271) can
  // never be centered in the viewport at max zoom: centering it needs half
  // a viewport-width of content on each side (WIDTH/(2*8) = 80px at 8x),
  // which doesn't exist past the map's own edge, so the hard clamp used to
  // pin it flush against the frame instead, cutting off half the blob.
  // Padding the content bound (ocean-colored background shows through the
  // overscroll, so it's visually seamless) gives just enough room to
  // actually center near-edge content instead of pinning it to the frame.
  //
  // The transform is applied straight to the <g> DOM node instead of going
  // through React state, so dragging/zooming never triggers a re-render —
  // that was the other source of lag (177 path elements re-rendering per tick).
  useEffect(() => {
    const svg = svgRef.current
    const group = groupRef.current
    if (!svg || !group) return
    const PAN_MARGIN = 100
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .translateExtent([[-PAN_MARGIN, -PAN_MARGIN], [WIDTH + PAN_MARGIN, HEIGHT + PAN_MARGIN]])
      .extent([[0, 0], [WIDTH, HEIGHT]])
      .on('zoom', (event) => {
        group.setAttribute('transform', event.transform.toString())
      })
    select(svg).call(behavior)
    return () => {
      select(svg).on('.zoom', null)
    }
  }, [])

  // Only rendered when clicks actually matter — the blank sandbox has
  // nothing to click, so it stays exactly as before.
  const clickTargetBlobs = useMemo(() => (onCountryClick ? ISLAND_BLOBS : []), [onCountryClick])

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ width: '100%', height: '100%', background: OCEAN_COLOR, cursor: 'grab', display: 'block' }}
    >
      <g ref={groupRef} transform={zoomIdentity.toString()}>
        <path d={SPHERE_PATH} fill={OCEAN_COLOR} />
        {countries.map((country) => {
          const name = country.properties.NAME
          return (
            <path
              key={name}
              data-country={name}
              d={path(country) ?? undefined}
              fill={countryFill?.(name) ?? LAND_COLOR}
              stroke={BORDER_COLOR}
              strokeWidth={0.5}
              vectorEffect="non-scaling-stroke"
              onClick={onCountryClick ? () => onCountryClick(name) : undefined}
              style={onCountryClick ? { cursor: 'pointer' } : undefined}
            />
          )
        })}
        {/* Rendered after (on top of) every country path — a landmark-
            adjacent dot (Monaco next to France, etc.) needs to be clickable
            regardless of which side faces the big neighbor's own territory
            instead of open water; the isolated ocean ovals don't overlap any
            other country's path anyway, so the order doesn't affect them. */}
        {clickTargetBlobs.map(({ name, cx, cy, rx, ry }, index) => (
          <ellipse
            key={`blob-${name}-${index}`}
            data-country={name}
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill={countryFill?.(name) ?? BLOB_COLOR}
            onClick={() => onCountryClick?.(name)}
            style={{ cursor: 'pointer' }}
          />
        ))}
        {children}
      </g>
    </svg>
  )
}

export default WorldMap2D
