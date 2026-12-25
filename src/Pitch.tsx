import { useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { ArrowLeftRight, Play } from 'lucide-react'
import { orientPoint, type Match, type Point } from './match'

export function Kit({ color }: { color: string }) {
  return (
    <svg className="kit" viewBox="0 0 96 88" aria-hidden="true" fill={color}>
      <path d="M33 4c5 8 25 8 30 0l18 8c3 1 4 4 5 7l8 20-17 8-6-12 2 46q-25 6-50 0l2-46-6 12-17-8 8-20q1-5 5-7Z"
        stroke="#162c2940" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M33 4q15 4 30 0c-2 12-9 15-15 15S35 16 33 4" fill="#0c172f" opacity=".42" />
      <path d="M15 12q11 9 10 23l-6 12-3-1 5-15ZM81 12Q70 21 71 35l6 12 3-1-5-15ZM25 33l7 8 1 42-10-2Zm46 0-7 8-1 42 10-2Z" fill="#000" opacity=".12" />
      <path d="M33 4q4 13 15 13T63 4M4 35l17 8m54 0 17-8" stroke="white" strokeWidth="4" fill="none" opacity=".9" />
      <path d="M30 7 15 14M66 7l15 7M24 78q24 5 48 0" stroke="white" strokeWidth="2.5" opacity=".5" fill="none" />
      <path d="M38 17q4 5 10 5v59l-10-1Zm19 0v63l5-1V12Z" fill="white" opacity=".08" />
      <path d="M53 27q4 1.5 8 0v5q0 2-4 4-4-2-4-4Z" fill="white" opacity=".9" />
    </svg>
  )
}

function GoalEnd() {
  return (
    <g>
      <path d="M0 303h-27v74H0" fill="url(#net)" strokeWidth="4" />
      <path d="M0 138.5h165v403H0M0 248.5h55v183H0M165 267a91.5 91.5 0 0 1 0 146M0 14a14 14 0 0 0 14-14M0 666a14 14 0 0 1 14 14" />
      <circle cx="110" cy="340" r="4.5" fill="currentColor" stroke="none" />
    </g>
  )
}

export function Pitch({ children }: { children: ReactNode }) {
  return (
    <div className="pitch">
      <svg className="turf" width="100%" height="100%" aria-hidden="true">
        <filter id="grass">
          <feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grass)" />
      </svg>
      <div className="playing-area">
        <svg className="lines" aria-hidden="true" viewBox="0 0 1050 680" preserveAspectRatio="none"
          stroke="currentColor" strokeWidth="3.3" fill="none">
          <defs>
            <pattern id="net" width="9" height="9" patternUnits="userSpaceOnUse">
              <path d="M0 9V0h9" strokeWidth="1.5" />
            </pattern>
          </defs>
          <path d="M0 0h1050v680H0ZM525 0v680" />
          <circle cx="525" cy="340" r="91.5" />
          <circle cx="525" cy="340" r="5" fill="currentColor" stroke="none" />
          <GoalEnd />
          <g transform="translate(1050 680) rotate(180)"><GoalEnd /></g>
        </svg>
        {children}
      </div>
    </div>
  )
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))
const center = { x: 50, y: 50 }
const place = ({ x, y }: Point) => ({ left: `${x}%`, top: `${y}%` })

type ShotMapProps = {
  ref: Ref<HTMLElement>
  match: Match
  highlightedId: number | null
  point?: Point
  onPick: (point: Point) => void
  onStartHalf: () => void
}

export function ShotMap({ ref, match, highlightedId, point, onPick, onStartHalf }: ShotMapProps) {
  const [aim, setAim] = useState<Point | null>(null)
  const canPick = match.phase !== 'FullTime' && (match.phase !== 'HalfTime' || !!point)

  function moveAim(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 5 : 1
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
    if (!dx && !dy) return
    event.preventDefault()
    const { x, y } = aim ?? point ?? center
    setAim({ x: clamp(x + dx), y: clamp(y + dy) })
  }

  return (
    <section className="shot-map" aria-label="Shot map" ref={ref}>
      <Pitch>
        {match.shots.map(shot => (
          <span key={shot.id} className={`marker ${shot.goal ? 'goal' : ''}`} data-highlighted={shot.id === highlightedId || undefined}
            style={{ ...place(orientPoint(shot, shot.period, match)), backgroundColor: match[shot.side].color }} />
        ))}
        {(aim || point) && <span className="crosshair" style={place(aim ?? point ?? center)} />}
        <button className="pitch-input" type="button" aria-label="Select shot location on the pitch"
          aria-describedby="pitch-hint" disabled={!canPick}
          onKeyDown={moveAim} onBlur={() => setAim(null)}
          onClick={event => {
            const rect = event.currentTarget.getBoundingClientRect()
            onPick(event.detail === 0 ? aim ?? point ?? center : {
              x: clamp((event.clientX - rect.left) / rect.width * 100),
              y: clamp((event.clientY - rect.top) / rect.height * 100),
            })
            setAim(null)
          }}
        />
        <span className="sr-only" id="pitch-hint">Use arrow keys to aim, Shift for larger steps, then Enter to select.</span>
        <span className="sr-only" aria-live="polite">{aim && `X ${aim.x.toFixed(1)}, Y ${aim.y.toFixed(1)}`}</span>
        {match.phase === 'HalfTime' && !canPick && (
          <div className="interval">
            <span><ArrowLeftRight size={18} /> Sides switched</span>
            <button className="button lime" onClick={onStartHalf}><Play fill="currentColor" />Start second half</button>
          </div>
        )}
      </Pitch>
    </section>
  )
}
