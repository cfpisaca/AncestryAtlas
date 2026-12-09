import { BORDER_COLOR, CARIBBEAN_CANVAS_SIZE, LAND_COLOR, OCEAN_COLOR, useCaribbeanIslands } from './caribbeanRegion'
import type { CountryFeature } from './useWorldGlobe'

interface CaribbeanPreviewProps {
  countries: CountryFeature[]
  countryFill?: (name: string) => string | undefined
  onExpand: () => void
}

// A small picture-in-picture preview tucked into a corner of the main map —
// the real Caribbean countries are too tiny to click there, so this gives a
// visual hint ("here's a closer look") that expands into CaribbeanDetailMap
// on click, rather than a plain text button floating below the map.
function CaribbeanPreview({ countries, countryFill, onExpand }: CaribbeanPreviewProps) {
  const { path, visibleCountries } = useCaribbeanIslands(countries)

  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label="Open detailed Caribbean map"
      title="Caribbean islands are cramped here — click for a closer look"
      style={{
        position: 'absolute',
        left: 12,
        bottom: 12,
        zIndex: 10,
        width: 110,
        height: 110,
        padding: 0,
        border: '1px solid rgba(255, 255, 255, 0.35)',
        borderRadius: 10,
        overflow: 'hidden',
        cursor: 'pointer',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.5)',
        background: OCEAN_COLOR,
      }}
    >
      <svg
        viewBox={`0 0 ${CARIBBEAN_CANVAS_SIZE} ${CARIBBEAN_CANVAS_SIZE}`}
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        {visibleCountries.map((country) => {
          const name = country.properties.NAME
          return (
            <path
              key={name}
              d={path(country) ?? undefined}
              fill={countryFill?.(name) ?? LAND_COLOR}
              stroke={BORDER_COLOR}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>
    </button>
  )
}

export default CaribbeanPreview
