import { BORDER_COLOR, CARIBBEAN_CANVAS_SIZE, LAND_COLOR, OCEAN_COLOR, useCaribbeanIslands } from './caribbeanRegion'
import type { CountryFeature } from './useWorldGlobe'

interface CaribbeanDetailMapProps {
  countries: CountryFeature[]
  onCountryClick: (name: string) => void
  countryFill?: (name: string) => string | undefined
  onClose: () => void
}

function CaribbeanDetailMap({ countries, onCountryClick, countryFill, onClose }: CaribbeanDetailMapProps) {
  const { path, visibleCountries } = useCaribbeanIslands(countries)

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#0a1312',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: 12,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          maxWidth: '90vw',
          maxHeight: '90vh',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            color: '#e3ece9',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <strong>Caribbean — click a country</strong>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              borderRadius: 6,
              color: '#e3ece9',
              cursor: 'pointer',
              padding: '4px 10px',
              fontSize: 14,
              fontFamily: 'inherit',
            }}
          >
            ✕ Close
          </button>
        </div>
        <svg
          viewBox={`0 0 ${CARIBBEAN_CANVAS_SIZE} ${CARIBBEAN_CANVAS_SIZE}`}
          style={{
            width: CARIBBEAN_CANVAS_SIZE,
            maxWidth: '85vw',
            maxHeight: '75vh',
            height: 'auto',
            background: OCEAN_COLOR,
            borderRadius: 8,
            display: 'block',
          }}
        >
          {visibleCountries.map((country) => {
            const name = country.properties.NAME
            return (
              <path
                key={name}
                data-country={name}
                d={path(country) ?? undefined}
                fill={countryFill?.(name) ?? LAND_COLOR}
                stroke={BORDER_COLOR}
                strokeWidth={0.75}
                vectorEffect="non-scaling-stroke"
                onClick={() => onCountryClick(name)}
                style={{ cursor: 'pointer' }}
              />
            )
          })}
        </svg>
      </div>
    </div>
  )
}

export default CaribbeanDetailMap
