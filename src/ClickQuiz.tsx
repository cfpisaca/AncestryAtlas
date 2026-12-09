import { useCallback, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Color } from 'three'
import CaribbeanDetailMap from './CaribbeanDetailMap'
import CaribbeanPreview from './CaribbeanPreview'
import { CONTINENT_BY_COUNTRY, COUNTRY_BY_TERRITORY, TERRITORIES_BY_COUNTRY, TERRITORY_PARENT } from './continents'
import GlobeStatus from './GlobeStatus'
import { LAND_COLOR as GLOBE_LAND_COLOR, useWorldGlobe, type CountryFeature } from './useWorldGlobe'
import WorldMap2D, { MAP_ASPECT_RATIO } from './WorldMap2D'

const CORRECT_COLOR = '#4ade80'
const WRONG_FLASH_COLOR = '#ef4444'
// Same two colors as THREE.Color instances, for the globe's paintCountry
// (which takes a Color, not a CSS string) — kept alongside the string
// versions 2D's countryFill prop uses, rather than converting on every call.
const CORRECT_COLOR_3D = new Color(CORRECT_COLOR)
const WRONG_FLASH_COLOR_3D = new Color(WRONG_FLASH_COLOR)
// How long a wrong click's red flash stays up before the country reverts to
// its normal color — long enough to register as feedback, short enough not
// to block the next attempt.
const WRONG_FLASH_MS = 500
// How long the detail modal stays open after a correct click, so the green
// "correct" fill on the country you just clicked is actually visible before
// the modal closes — matches WRONG_FLASH_MS so both outcomes hold for the
// same beat.
const CORRECT_CLOSE_DELAY_MS = 500

const chromeButtonStyle: CSSProperties = {
  position: 'absolute',
  top: 16,
  zIndex: 10,
  padding: '8px 14px',
  borderRadius: 8,
  border: '1px solid rgba(255, 255, 255, 0.2)',
  background: 'rgba(10, 19, 18, 0.85)',
  color: '#e3ece9',
  fontSize: 14,
  fontFamily: 'inherit',
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// A click-to-identify quiz on the flat 2D map: "Click: France" instead of
// typing it, built on top of WorldMap2D's generic onCountryClick/countryFill
// props. Only sovereign countries are guessable targets (same filter
// WorldQuiz uses), so the count matches the rest of the site's "197
// countries" — territories are never themselves a target, same as before.
// But they're not just inert clutter either: COUNTRY_BY_TERRITORY packages
// each territory with its sovereign parent exactly like the typing quizzes
// do (typing "Denmark" there completes Greenland too) — clicking Greenland
// here counts as clicking Denmark, and once Denmark's been found, Greenland
// (and every other of its territories) paints green too, via countryFill
// below.
function ClickQuiz() {
  const [pool, setPool] = useState<string[]>([])
  const [target, setTarget] = useState<string | null>(null)
  const [correct, setCorrect] = useState<Set<string>>(new Set())
  const [wrongFlash, setWrongFlash] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [countries, setCountries] = useState<CountryFeature[]>([])
  const [showCaribbeanDetail, setShowCaribbeanDetail] = useState(false)
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d')
  const wrongFlashTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const correctCloseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  // handleCountryClick (below) needs paintCountry, which useWorldGlobe only
  // returns once called — but useWorldGlobe needs a click callback to
  // register at call time. Breaking that circle: a stable forwarding
  // function goes in now, and the real handler (once it exists, a few lines
  // down) is kept in sync with this ref every render — same ref-forwarding
  // useWorldGlobe itself already does for the same reason.
  const handleCountryClickRef = useRef<(name: string) => void>(() => {})
  const {
    containerRef: globeContainerRef,
    paintCountry,
    isLoading: globeLoading,
    loadError: globeLoadError,
    retry: globeRetry,
  } = useWorldGlobe({ autoRotate: false, onCountryClick: (name) => handleCountryClickRef.current(name) })

  const handleCountriesLoaded = useCallback((loaded: CountryFeature[]) => {
    const guessableNames = loaded
      .map((c) => c.properties.NAME)
      .filter((name) => name in CONTINENT_BY_COUNTRY && !(name in TERRITORY_PARENT))
    const [first, ...rest] = shuffled(guessableNames)
    setTotal(guessableNames.length)
    setTarget(first ?? null)
    setPool(rest)
    setCountries(loaded)
  }, [])

  const restart = useCallback(() => {
    setCorrect(new Set())
    setWrongFlash(null)
    if (wrongFlashTimeout.current) clearTimeout(wrongFlashTimeout.current)
    const all = [...pool, ...(target ? [target] : []), ...correct]
    const [first, ...rest] = shuffled(all)
    setTarget(first ?? null)
    setPool(rest)
  }, [pool, target, correct])

  const handleCountryClick = useCallback(
    (name: string) => {
      if (!target) return
      // A click on a territory (Greenland, Puerto Rico, ...) counts as a
      // click on whichever sovereign country it's packaged with — see
      // COUNTRY_BY_TERRITORY. The flash below still lands on the actual
      // shape clicked, correct or wrong, so feedback stays right where you
      // clicked rather than jumping to the parent's own landmass.
      const effectiveName = COUNTRY_BY_TERRITORY[name] ?? name
      if (effectiveName === target) {
        setCorrect((prev) => new Set(prev).add(effectiveName))
        setPool((prevPool) => {
          const [next, ...rest] = shuffled(prevPool)
          setTarget(next ?? null)
          return rest
        })
        // The 2D map picks this up declaratively through countryFill below;
        // the globe has no such prop (paint is imperative), so it's painted
        // here instead — both views stay in sync regardless of which one is
        // actually visible right now, same as BlankMapPrototype keeps both
        // mounted rather than re-fetching/rebuilding on every view toggle.
        paintCountry(effectiveName, CORRECT_COLOR_3D)
        for (const territory of TERRITORIES_BY_COUNTRY[effectiveName] ?? []) paintCountry(territory, CORRECT_COLOR_3D)
        return
      }
      setWrongFlash(name)
      paintCountry(name, WRONG_FLASH_COLOR_3D)
      if (wrongFlashTimeout.current) clearTimeout(wrongFlashTimeout.current)
      wrongFlashTimeout.current = setTimeout(() => {
        setWrongFlash(null)
        paintCountry(name, GLOBE_LAND_COLOR)
      }, WRONG_FLASH_MS)
    },
    [target, paintCountry],
  )
  handleCountryClickRef.current = handleCountryClick

  const countryFill = useCallback(
    (name: string) => {
      const effectiveName = COUNTRY_BY_TERRITORY[name] ?? name
      if (correct.has(effectiveName)) return CORRECT_COLOR
      if (wrongFlash === name) return WRONG_FLASH_COLOR
      return undefined
    },
    [correct, wrongFlash],
  )

  // Same click handling as the main map, plus: a correct click here closes
  // the detail view, but not instantly — handleCountryClick advances `target`
  // in this same tick, so closing immediately meant the modal vanished
  // before the green "correct" fill was ever visible. A wrong click just
  // flashes red and leaves it open to try again, same as a wrong click
  // anywhere else.
  const handleCaribbeanDetailClick = useCallback(
    (name: string) => {
      const wasTarget = (COUNTRY_BY_TERRITORY[name] ?? name) === target
      handleCountryClick(name)
      if (wasTarget) {
        if (correctCloseTimeout.current) clearTimeout(correctCloseTimeout.current)
        correctCloseTimeout.current = setTimeout(() => setShowCaribbeanDetail(false), CORRECT_CLOSE_DELAY_MS)
      }
    },
    [handleCountryClick, target],
  )

  const closeCaribbeanDetail = useCallback(() => {
    if (correctCloseTimeout.current) clearTimeout(correctCloseTimeout.current)
    setShowCaribbeanDetail(false)
  }, [])

  const isComplete = total > 0 && correct.size === total

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        background: '#000',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <Link to="/" style={{ ...chromeButtonStyle, left: 16, textDecoration: 'none' }}>
        ← Back to Menu
      </Link>

      <button
        type="button"
        onClick={() => setViewMode((m) => (m === '2d' ? '3d' : '2d'))}
        style={{ ...chromeButtonStyle, right: 16, cursor: 'pointer' }}
      >
        Switch to {viewMode === '2d' ? '3D' : '2D'}
      </button>

      <div style={{ ...chromeButtonStyle, position: 'static', fontWeight: 600 }}>
        {isComplete ? `🎉 Complete! ${total}/${total}` : target ? `Click: ${target}` : 'Loading…'}
        {!isComplete && total > 0 && (
          <span style={{ marginLeft: 10, fontWeight: 400, color: 'rgba(227, 236, 233, 0.7)' }}>
            {correct.size} / {total}
          </span>
        )}
      </div>

      {isComplete && (
        <button
          type="button"
          onClick={restart}
          style={{ ...chromeButtonStyle, position: 'static', cursor: 'pointer', background: '#4ade80', color: '#0a1312', fontWeight: 700 }}
        >
          Play Again
        </button>
      )}

      <div
        style={{
          position: 'relative',
          width: '90%',
          maxWidth: 1100,
          aspectRatio: MAP_ASPECT_RATIO,
          borderRadius: 12,
          border: '1px solid rgba(255, 255, 255, 0.2)',
          background: 'rgba(255, 255, 255, 0.08)',
          overflow: 'hidden',
        }}
      >
        {/* Both views stay mounted at all times and are swapped with CSS
            display rather than conditional rendering — same reasoning as
            BlankMapPrototype: unmounting the globe would rebuild its merged
            land mesh (not cheap) on every single toggle. */}
        <div style={{ position: 'relative', width: '100%', height: '100%', display: viewMode === '2d' ? 'block' : 'none' }}>
          <WorldMap2D onCountriesLoaded={handleCountriesLoaded} onCountryClick={handleCountryClick} countryFill={countryFill} />

          {/* Always present, not just when the target happens to be a
              cramped Caribbean country — showing it conditionally would
              itself be a tell that the current target is in the Caribbean.
              2D-only: the inset exists to work around the flat projection
              cramming these islands together, which isn't a problem on the
              globe (just rotate/zoom in). */}
          {countries.length > 0 && !showCaribbeanDetail && (
            <CaribbeanPreview countries={countries} countryFill={countryFill} onExpand={() => setShowCaribbeanDetail(true)} />
          )}
        </div>
        <div style={{ position: 'relative', width: '100%', height: '100%', display: viewMode === '3d' ? 'block' : 'none' }}>
          <GlobeStatus isLoading={globeLoading} loadError={globeLoadError} retry={globeRetry} />
          <div ref={globeContainerRef} style={{ width: '100%', height: '100%' }} />
        </div>
      </div>

      {showCaribbeanDetail && (
        <CaribbeanDetailMap
          countries={countries}
          onCountryClick={handleCaribbeanDetailClick}
          countryFill={countryFill}
          onClose={closeCaribbeanDetail}
        />
      )}
    </div>
  )
}

export default ClickQuiz
