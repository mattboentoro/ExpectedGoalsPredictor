import { useEffect, useLayoutEffect, useRef, useState, type Dispatch } from 'react'
import { Check, Clock3, Flag, ListFilter, LoaderCircle, MapPin, MousePointer2, Pencil, Plus, RotateCw, Target, Trash2, UsersRound } from 'lucide-react'
import { elapsed, labels, leftDefender, opponent, orientPoint, timeLabel, totals, type Action, type Match, type Point, type Shot, type Side } from './match'
import { Kit, ShotMap } from './Pitch'
import { Dialog } from './Dialog'
import { ShotForm } from './ShotForm'

const phaseTitle = {
  FirstHalf: 'First half', HalfTime: 'Half-time', SecondHalf: 'Second half', FullTime: 'Full-time',
}

function Clock({ match }: { match: Match }) {
  const [now, setNow] = useState(Date.now)
  const { startedAt, stoppedAt } = match
  useEffect(() => {
    if (stoppedAt !== null) return
    let timer: number
    function tick() {
      window.clearTimeout(timer)
      if (document.hidden) return
      const current = Date.now()
      setNow(current)
      // Align to the half's next whole second, not to when the last callback ran.
      const offset = Math.max(0, current - startedAt) % 1000
      timer = window.setTimeout(tick, 1000 - offset)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [startedAt, stoppedAt])
  return <span className="clock" title="Time in this half"><Clock3 />{timeLabel(elapsed(match, now))}</span>
}

function StatRow({ match, label, home, away }: {
  match: Match
  label: 'Shots' | 'xG'
  home: number
  away: number
}) {
  const total = home + away
  const format = (value: number) => label === 'xG' ? value.toFixed(2) : value
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={2}>
          {label}
          <div className="stat-track" aria-hidden="true">
            {home > 0 && <span style={{ flexGrow: home / total, backgroundColor: match.home.color }} />}
            {away > 0 && <span style={{ flexGrow: away / total, backgroundColor: match.away.color }} />}
          </div>
        </th>
      </tr>
      <tr><td>{format(home)}</td><td>{format(away)}</td></tr>
    </tbody>
  )
}

function Scoreboard({ match }: { match: Match }) {
  const home = totals(match.shots, 'home')
  const away = totals(match.shots, 'away')
  const pending = home.pending + away.pending
  const failed = home.failed + away.failed
  return (
    <section className="card scoreboard" aria-label="Score and expected goals" aria-live="polite">
      <div className="score-line">
        {(['home', 'away'] as const).map(side => {
          const stats = side === 'home' ? home : away
          return (
            <div key={side} className="team-score" role="group" aria-label={match[side].name}>
              <Kit color={match[side].color} />
              <h2 className="score-name">{match[side].name}</h2>
              <strong className="goals">{stats.goals}<span className="sr-only"> {stats.goals === 1 ? 'goal' : 'goals'}</span></strong>
            </div>
          )
        })}
      </div>
      <table className="team-stats" aria-label="Match statistics">
        <thead className="sr-only">
          <tr><th scope="col">{match.home.name}</th><th scope="col">{match.away.name}</th></tr>
        </thead>
        <StatRow match={match} label="Shots" home={home.shots} away={away.shots} />
        <StatRow match={match} label="xG" home={home.xG} away={away.xG} />
      </table>
      {(pending > 0 || failed > 0) && (
        <div className="sync">
          {pending > 0 && <span><LoaderCircle className="spinner" />{pending} {pending === 1 ? 'prediction' : 'predictions'} pending</span>}
          {failed > 0 && <span className="error">Missing xG for {failed} {failed === 1 ? 'shot' : 'shots'}. Retry in the shot log.</span>}
        </div>
      )}
    </section>
  )
}

function ShotLog({ match, highlightedId, moving, onHighlight, onEdit, onRemove, onRetry }: {
  match: Match
  highlightedId: number | null
  moving: boolean
  onHighlight: (id: number | null, reveal?: boolean) => void
  onEdit: (shot: Shot) => void
  onRemove: (shot: Shot) => void
  onRetry: (shot: Shot) => void
}) {
  const [filter, setFilter] = useState<Side | 'all'>('all')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterName = filter === 'all' ? 'All teams' : match[filter].name
  const shots = match.shots.filter(shot => filter === 'all' || shot.side === filter).reverse()
  return (
    <aside className="card panel log" aria-label="Shot log" inert={moving}>
      <div className="row log-header">
        <h2>Shot log <span className="count" aria-live="polite">
          {filter === 'all' ? shots.length : `${shots.length} of ${match.shots.length}`}
        </span></h2>
        <button type="button" className="button secondary log-filter" aria-haspopup="dialog"
          aria-label={`Filter shot log: ${filterName}`} title={`Filter shot log: ${filterName}`}
          data-active={filter !== 'all' || undefined} onClick={() => setFilterOpen(true)}>
          <ListFilter /><span>{filter === 'all' ? 'Filter' : filterName}</span>
        </button>
      </div>
      {filterOpen && (
        <Dialog title="Filter shot log" onClose={() => setFilterOpen(false)}>
          <div className="filter-options">
            {(['all', 'home', 'away'] as const).map(key => {
              const team = key === 'all' ? null : match[key]
              return (
                <button key={key} type="button" className="button secondary" aria-pressed={filter === key}
                  title={team?.name} onClick={() => {
                    setFilter(key)
                    onHighlight(null)
                    setFilterOpen(false)
                  }}>
                  {team ? <Kit color={team.color} /> : <UsersRound />}
                  <span>{team?.name ?? 'All teams'}</span>
                  {filter === key && <Check />}
                </button>
              )
            })}
          </div>
        </Dialog>
      )}
      {shots.length === 0 ? (
        <div className="empty">
          <span className="target"><Target /><MousePointer2 fill="currentColor" /></span>
          <h3>{filter === 'all' ? 'No shots yet' : `No shots for ${match[filter].name}`}</h3>
          <p>{match.shots.length > 0 ? 'Choose All teams in the filter to see every shot.' :
            match.phase === 'FullTime' ? 'No shots were recorded in this match.' :
            match.phase === 'HalfTime' ? 'Start the second half to record shots.' :
            'Tap the pitch where a shot was taken to log it here.'}</p>
        </div>
      ) : (
        <ol className="entries" key={filter}>
          {shots.map(shot => {
            const team = match[shot.side]
            const prediction = shot.prediction
            return (
              <li key={shot.id} data-highlighted={shot.id === highlightedId || undefined}
                onPointerMove={event => {
                  if (event.pointerType !== 'touch' && shot.id !== highlightedId) onHighlight(shot.id)
                }}
                onPointerLeave={event => {
                  if (event.pointerType !== 'touch' && !event.currentTarget.contains(document.activeElement)) onHighlight(null)
                }}>
                <div className="entry">
                  <button type="button" className="locate" onFocus={() => onHighlight(shot.id)}
                    onBlur={() => onHighlight(null)} onClick={event => {
                      event.currentTarget.focus({ preventScroll: true })
                      onHighlight(shot.id, true)
                    }}>
                    <span className="sr-only">Show shot on pitch: </span>
                    <Kit color={team.color} />
                    <span className="entry-info">
                      <span><strong>{team.name}</strong>{shot.goal && <span className="goal-tag">Goal</span>}</span>
                      <small>{shot.period === 'FirstHalf' ? 'H1' : 'H2'} {timeLabel(shot.seconds)} &middot; {labels[shot.bodyPart]} &middot; {labels[shot.playType]}</small>
                    </span>
                    {typeof prediction === 'number' && <strong className="entry-xg">{prediction.toFixed(2)} xG</strong>}
                    {prediction === 'pending' && <span className="wait"><LoaderCircle className="spinner" />xG</span>}
                  </button>
                  {match.phase !== 'FullTime' && (
                    <div className="entry-actions">
                      <button type="button" className="icon-button" title="Edit shot" aria-haspopup="dialog"
                        aria-label={`Edit ${team.name} shot at ${timeLabel(shot.seconds)}`} onClick={() => onEdit(shot)}>
                        <Pencil />
                      </button>
                      <button type="button" className="icon-button remove" title="Remove shot" onClick={() => onRemove(shot)}
                        aria-label={`Remove ${team.name} shot at ${timeLabel(shot.seconds)}`}><Trash2 /></button>
                    </div>
                  )}
                </div>
                {typeof prediction === 'object' && (
                  <div className="row entry-error">
                    <p role="alert" className="error">{prediction.error}</p>
                    <button className="retry" onClick={() => onRetry(shot)}><RotateCw />Retry xG</button>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      <div className="legend">
        <span><i className="marker" />Shot</span>
        <span><i className="marker goal" />Goal</span>
      </div>
    </aside>
  )
}

type Confirmation = { title: string; text: string; action: string; apply: () => void }
type ShotDraft = { point: Point; moving: boolean } & (
  | { original: null; takenAt: number }
  | { original: Shot }
)

export function Recorder({ match, dispatch }: { match: Match; dispatch: Dispatch<Action> }) {
  const [draft, setDraft] = useState<ShotDraft | null>(null)
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const [highlightedId, setHighlightedId] = useState<number | null>(null)
  const recorder = useRef<HTMLElement>(null)
  const shotMap = useRef<HTMLElement>(null)
  const paused = match.phase === 'HalfTime'
  const finished = match.phase === 'FullTime'
  const first = match.phase === 'FirstHalf'
  const left = leftDefender(match.homeStartsLeft, match.phase)
  const right = opponent(left)
  const displayPoint = draft?.original ? orientPoint(draft.point, draft.original.period, match) : draft?.point

  useLayoutEffect(() => {
    if (draft && !draft.moving) return
    if (window.matchMedia('(min-width: 560px) and (max-height: 540px)').matches) {
      recorder.current?.scrollIntoView()
    } else if (draft?.moving || window.matchMedia('(max-width: 900px)').matches) {
      window.scrollTo(0, 0)
    }
  }, [draft])

  function pickLocation(point: Point) {
    setHighlightedId(null)
    if (!draft) {
      setDraft({ original: null, point, takenAt: Date.now(), moving: false })
    } else {
      const savedPoint = draft.original ? orientPoint(point, draft.original.period, match) : point
      setDraft({ ...draft, point: savedPoint, moving: false })
    }
  }

  function advance() {
    setHighlightedId(null)
    dispatch({ type: 'advance', now: Date.now() })
  }

  function confirmEnd() {
    if (finished) {
      setConfirm({
        title: 'Set up a new match?', action: 'New match',
        text: 'This will clear the current score and shot log from this device.',
        apply: () => {
          dispatch({ type: 'reset' })
          window.scrollTo(0, 0)
        },
      })
    } else {
      setConfirm({
        title: first ? 'End the first half?' : 'End the match?',
        text: first ? 'The teams will switch sides. Play stays paused until you start the second half.'
          : 'You can still review the score and shot log, but you cannot add, edit or delete shots after full-time.',
        action: first ? 'End half' : 'End match',
        apply: advance,
      })
    }
  }

  return (
    <main className="recorder" ref={recorder}>
      <div className="row match-toolbar">
        {draft?.moving ? (
          <>
            <strong role="status">Tap the new shot location</strong>
            <button className="button secondary" onClick={() => setDraft({ ...draft, moving: false })}>Back to shot</button>
          </>
        ) : (
          <>
            <div className="match-status">
              <h1>{phaseTitle[match.phase]}</h1>
              {finished && <span className="status stopped">Final</span>}
              {!paused && !finished && (
                <>
                  <Clock key={match.startedAt} match={match} />
                  <span className="status">Live</span>
                </>
              )}
            </div>
            {!paused && (
              <button className={`button ${finished ? 'primary' : 'secondary'}`} onClick={confirmEnd}>
                {finished ? <Plus /> : <Flag />}{finished ? 'New match' : first ? 'End half' : 'End match'}
              </button>
            )}
          </>
        )}
      </div>
      <div className="live-layout">
        <div className="match-field">
          <div className="defenders" role="group" aria-label="Defending sides">
            <span><Kit color={match[left].color} /><b>{match[left].name}</b></span>
            <span><b>{match[right].name}</b><Kit color={match[right].color} /></span>
          </div>
          <ShotMap ref={shotMap} match={match} highlightedId={highlightedId} point={displayPoint}
            onStartHalf={advance} onPick={pickLocation} />
          <Scoreboard match={match} />
        </div>
        <ShotLog match={match} highlightedId={highlightedId} moving={!!draft?.moving}
          onHighlight={(id, reveal) => {
            setHighlightedId(id)
            if (reveal) shotMap.current?.scrollIntoView({ block: 'nearest' })
          }}
          onEdit={shot => {
            setHighlightedId(null)
            setDraft({ original: shot, point: { x: shot.x, y: shot.y }, moving: false })
          }}
          onRetry={shot => dispatch({ type: 'prediction', target: shot, value: 'pending' })}
          onRemove={shot => setConfirm({
            title: 'Remove this shot?', action: 'Remove shot',
            text: `The ${shot.goal ? 'goal and ' : ''}xG for this ${match[shot.side].name} shot will be removed from the totals.`,
            apply: () => {
              setHighlightedId(null)
              dispatch({ type: 'remove', id: shot.id })
            },
          })} />
      </div>
      {draft && displayPoint && (
        <Dialog title={draft.original ? 'Edit shot' : 'Log shot'} className="shot-dialog"
          open={!draft.moving} onClose={() => setDraft(null)}
          headerAction={
            <button type="button" className="coords" title="Change shot location" aria-label="Change shot location"
              onClick={() => setDraft({ ...draft, moving: true })}>
              <MapPin size={14} />X {displayPoint.x.toFixed(1)} &nbsp; Y {displayPoint.y.toFixed(1)}<Pencil size={12} />
            </button>
          }>
          <ShotForm match={match} point={displayPoint} initial={draft.original} onCancel={() => setDraft(null)} onSave={details => {
            if (draft.original) {
              dispatch({ type: 'edit', id: draft.original.id, details, point: draft.point })
            } else {
              dispatch({ type: 'record', details, point: draft.point, takenAt: draft.takenAt })
            }
            setDraft(null)
          }} />
        </Dialog>
      )}
      {confirm && (
        <Dialog title={confirm.title} onClose={() => setConfirm(null)}>
          <p>{confirm.text}</p>
          <div className="dialog-actions">
            <button className="button secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="button primary" onClick={() => { confirm.apply(); setConfirm(null) }}>{confirm.action}</button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
