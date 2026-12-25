import { useState, type SubmitEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import {
  bodyParts, details, flags, labels, leftDefender, opponent, playTypes,
  type Details, type Match, type Point, type Side,
} from './match'
import { Kit } from './Pitch'

const groups = [['technique', 'Technique'], ['chance', 'Chance'], ['buildUp', 'Build-up']] as const
const choiceLabels = { ...labels, 'no-goal': 'No goal', goal: 'Goal' }
const fields = {
  bodyPart: { title: 'Body part', options: bodyParts },
  playType: { title: 'Play type', options: playTypes },
  outcome: { title: 'Was it a goal?', options: ['no-goal', 'goal'] },
} as const

function SingleChoice<T extends keyof typeof fields>({ name, initial }: {
  name: T
  initial?: (typeof fields)[T]['options'][number]
}) {
  const { title, options } = fields[name]
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="choices">
        {options.map(value => (
          <label key={value}>
            <input className="sr-only" type="radio" name={name} value={value}
              defaultChecked={value === initial} required />
            <span>{choiceLabels[value]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function ShotForm({ match, point, initial, onSave, onCancel }: {
  match: Match
  point: Point
  initial: Details | null
  onSave: (details: Details) => void
  onCancel: () => void
}) {
  const [chosen, setChosen] = useState<Side | null>(initial?.side ?? null)
  const [error, setError] = useState('')
  const left = leftDefender(match.homeStartsLeft, match.phase)
  const side = chosen ?? (point.x >= 50 ? left : opponent(left))

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const outcome = data.get('outcome')
    if (outcome !== 'goal' && outcome !== 'no-goal') {
      setError('Choose Goal or No goal to record this shot.')
      return
    }
    const result = details.safeParse({
      side, goal: outcome === 'goal',
      bodyPart: data.get('bodyPart'), playType: data.get('playType'),
      technique: data.getAll('technique'), chance: data.getAll('chance'), buildUp: data.getAll('buildUp'),
    })
    if (result.success) onSave(result.data)
    else setError('Check the shot details and try again.')
  }

  return (
    <form className="shot-form" aria-label={initial ? 'Edit shot' : 'Log shot'} onSubmit={save}>
      <div className="shot-fields">
        <fieldset>
          <legend>Shooting team</legend>
          <div className="choices teams">
            {(['home', 'away'] as const).map(key => (
              <label key={key} title={match[key].name}>
                <input className="sr-only" type="radio" name="side" value={key}
                  checked={side === key} onChange={() => setChosen(key)} />
                <span><Kit color={match[key].color} /><b>{match[key].name}</b></span>
              </label>
            ))}
          </div>
        </fieldset>
        <SingleChoice name="bodyPart" initial={initial?.bodyPart ?? 'RightFoot'} />
        <SingleChoice name="playType" initial={initial?.playType ?? 'RegularPlay'} />
        {groups.map(([name, title]) => (
          <fieldset key={name}>
            <legend>{title}</legend>
            <div className="chips">
              {flags[name].map(value => (
                <label key={value}>
                  <input className="sr-only" type="checkbox" name={name} value={value}
                    defaultChecked={initial?.[name].some(flag => flag === value)} />
                  <span><Plus /><Check />{labels[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <SingleChoice name="outcome" initial={initial ? (initial.goal ? 'goal' : 'no-goal') : undefined} />
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="shot-actions">
        <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button primary save-shot"><Check />{initial ? 'Save changes' : 'Save shot'}</button>
      </div>
    </form>
  )
}
