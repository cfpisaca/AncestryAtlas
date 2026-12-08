import { useEffect, useMemo, useRef, useState } from 'react'
import { geoNaturalEarth1, geoPath, select, zoom, zoomIdentity } from 'd3'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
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

// JetPunk's trick for micro-states (Nauru, Tuvalu, etc.): their real
// coastline is a pixel or less wide at this map's scale, and for scattered
// island nations the individual islands are too small/far apart to read as
// one country at all. Anything under this total projected area (viewBox
// px², at the default un-zoomed scale) gets a translucent circle "blob"
// rendered underneath its real path — both as a bigger click target and as
// a visible territory outline where the real coastline alone doesn't read
// as one.
//
// Area, not bounding-box size, is what decides eligibility — a bounding box
// alone mistakes "spread out" for "big": Tuvalu/Marshall Islands/Kiribati
// are scattered atolls whose combined bounding box spans a huge chunk of
// the Pacific even though every individual island inside is sub-pixel.
// Measured against real country areas (Nauru/Tuvalu/Kiribati cluster under
// ~1.2px², Comoros and up are 2px²+ and have an actually-clickable
// landmass), 1.5 sits in the gap between them.
const MIN_CLICKABLE_AREA = 1.5

// For an eligible country whose islands are genuinely local (bounding-box
// span under this), the blob is sized to enclose that whole span, so it
// reads as "this circle is the country" rather than a same-size dot
// everywhere. Above this span the spread is either a real ocean-scale
// distance (Kiribati's Gilbert/Line/Phoenix groups) or a bounding-box
// antimeridian artifact (Kiribati's own bbox measures 1248px wide this
// way, though no individual part is anywhere near that) — either way, one
// circle can't sensibly enclose it, so it falls back to a small fixed-size
// dot on the largest single island instead, same as a point-like
// single-island state (Nauru, Monaco) gets.
const ENCLOSE_MAX_SPAN = 60
const MIN_BLOB_RADIUS = 6
const MAX_BLOB_RADIUS = 48
// Extra radius beyond the bounding box's own half-diagonal so the circle
// has a little breathing room past the outermost island, instead of being
// flush against it.
const BLOB_PADDING = 4
const BLOB_COLOR = 'rgba(227, 236, 233, 0.18)'

// A scattered country's own centroid (area-weighted across every island)
// can land in open ocean between its parts — useless as a click target.
// The largest individual part's own centroid always lands on (or very
// near) actual land, so dot-mode blobs use that instead.
function largestPartCentroid(country: CountryFeature): [number, number] {
  if (country.geometry.type === 'Polygon') return path.centroid(country)
  let bestArea = -1
  let bestCoordinates: (typeof country.geometry.coordinates)[number] | null = null
  for (const coordinates of country.geometry.coordinates) {
    const area = Math.abs(path.area({ type: 'Polygon', coordinates }))
    if (area > bestArea) {
      bestArea = area
      bestCoordinates = coordinates
    }
  }
  return bestCoordinates ? path.centroid({ type: 'Polygon', coordinates: bestCoordinates }) : path.centroid(country)
}

interface ClickTargetBlob {
  name: string
  cx: number
  cy: number
  r: number
}

function clickTargetBlob(country: CountryFeature): ClickTargetBlob | null {
  const area = Math.abs(path.area(country))
  if (!Number.isFinite(area) || area >= MIN_CLICKABLE_AREA) return null

  const bounds = path.bounds(country)
  const [[x0, y0], [x1, y1]] = bounds
  const width = x1 - x0
  const height = y1 - y0
  const span = Math.max(width, height)

  if (Number.isFinite(span) && span > 0 && span <= ENCLOSE_MAX_SPAN) {
    const r = Math.min(MAX_BLOB_RADIUS, Math.max(MIN_BLOB_RADIUS, Math.hypot(width / 2, height / 2) + BLOB_PADDING))
    return { name: country.properties.NAME, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r }
  }

  const [cx, cy] = largestPartCentroid(country)
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null
  return { name: country.properties.NAME, cx, cy, r: MIN_BLOB_RADIUS }
}

interface WorldMap2DProps {
  // Fired once, the first time the country data finishes loading — lets a
  // caller (e.g. a click-quiz) build its own guessable-names pool without
  // this component needing to know anything about quiz logic itself.
  onCountriesLoaded?: (countries: CountryFeature[]) => void
  onCountryClick?: (name: string) => void
  // Per-country fill override. Falls back to the default LAND_COLOR for any
  // name it doesn't return a color for (or when the prop itself is omitted).
  countryFill?: (name: string) => string | undefined
}

// Fills whatever box its parent gives it, at the fixed WIDTH:HEIGHT ratio
// above (the box should match MAP_ASPECT_RATIO, or the SVG will letterbox
// inside it). With no props this is just a static blank map, same as
// before; onCountryClick/countryFill are what turn it into something
// interactive (e.g. ClickQuiz) without duplicating the projection/zoom/pan
// plumbing in a second component.
function WorldMap2D({ onCountriesLoaded, onCountryClick, countryFill }: WorldMap2DProps) {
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
  // translateExtent + extent both set to the map's own [0,0]-[WIDTH,HEIGHT]
  // bounds clamps panning the same way e.g. Google Maps does: the content
  // can never be dragged far enough to show empty space past its edges, so
  // it can't be panned out of the box it's sitting in.
  //
  // The transform is applied straight to the <g> DOM node instead of going
  // through React state, so dragging/zooming never triggers a re-render —
  // that was the other source of lag (177 path elements re-rendering per tick).
  useEffect(() => {
    const svg = svgRef.current
    const group = groupRef.current
    if (!svg || !group) return
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .translateExtent([[0, 0], [WIDTH, HEIGHT]])
      .extent([[0, 0], [WIDTH, HEIGHT]])
      .on('zoom', (event) => {
        group.setAttribute('transform', event.transform.toString())
      })
    select(svg).call(behavior)
    return () => {
      select(svg).on('.zoom', null)
    }
  }, [])

  // Only worth computing (and only rendered) when clicks actually matter —
  // the blank sandbox has nothing to click, so it stays exactly as before.
  const clickTargetBlobs = useMemo(() => {
    if (!onCountryClick) return []
    return countries.flatMap((country) => clickTargetBlob(country) ?? [])
  }, [countries, onCountryClick])

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ width: '100%', height: '100%', background: OCEAN_COLOR, cursor: 'grab', display: 'block' }}
    >
      <g ref={groupRef} transform={zoomIdentity.toString()}>
        <path d={SPHERE_PATH} fill={OCEAN_COLOR} />
        {clickTargetBlobs.map(({ name, cx, cy, r }) => (
          <circle
            key={`blob-${name}`}
            data-country={name}
            cx={cx}
            cy={cy}
            r={r}
            fill={countryFill?.(name) ?? BLOB_COLOR}
            stroke={BORDER_COLOR}
            strokeWidth={0.75}
            vectorEffect="non-scaling-stroke"
            onClick={() => onCountryClick?.(name)}
            style={{ cursor: 'pointer' }}
          />
        ))}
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
      </g>
    </svg>
  )
}

export default WorldMap2D
