import { useState } from 'react'
import { ArrowLeftRight, Check, Pipette, Play } from 'lucide-react'
import { leftDefender, opponent, setup, type Setup, type Side, type Team } from './match'
import { Kit, Pitch } from './Pitch'

const colors = [
  ['Blue', '#2862ef'], ['Red', '#ee443b'], ['Orange', '#ff8c25'], ['Yellow', '#ffd338'],
  ['Green', '#18a66b'], ['Purple', '#8c50df'], ['Black', '#202633'], ['White', '#ffffff'],
]

function TeamCard({ side, team, onChange }: {
  side: Side
  team: Team
  onChange: (team: Team) => void
}) {
  const role = side === 'home' ? 'Home' : 'Away'
  const custom = !colors.some(([, value]) => value === team.color)
  return (
    <section className="card team-card" aria-label={`${role} team`}>
      <label htmlFor={side} className="team-heading"><Kit color={team.color} />{role} team</label>
      <input id={side} className="name-input" autoComplete="off" maxLength={32} required pattern=".*\S.*"
        value={team.name} placeholder="Team name" onFocus={e => e.target.select()}
        onChange={e => onChange({ ...team, name: e.target.value })} />
      <fieldset className="kit-colors">
        <legend>Kit color</legend>
        <div className="palette">
          {colors.map(([name, color]) => (
            <label className="swatch" title={name} key={color}>
              <input type="radio" className="sr-only" name={`${side}-color`} aria-label={name}
                checked={team.color === color} onChange={() => onChange({ ...team, color })} />
              <span style={{ backgroundColor: color }}>
                {team.color === color && <Check strokeWidth={3.2} color={['White', 'Yellow', 'Orange'].includes(name) ? '#142e26' : '#fff'} />}
              </span>
            </label>
          ))}
          <label className={`swatch custom ${custom ? 'custom-active' : ''}`} title="Custom kit color">
            <input type="color" value={team.color} aria-label={`${role} custom kit color`}
              onChange={event => onChange({ ...team, color: event.target.value })} />
            <span style={custom ? { background: team.color } : undefined}><i><Pipette /></i></span>
          </label>
        </div>
      </fieldset>
    </section>
  )
}

export function MatchSetup({ onStart }: { onStart: (teams: Setup) => void }) {
  const [teams, setTeams] = useState<Setup>({
    home: { name: 'Home', color: colors[0][1] },
    away: { name: 'Away', color: colors[1][1] },
    homeStartsLeft: true,
  })
  const left = leftDefender(teams.homeStartsLeft, 'FirstHalf')
  return (
    <main className="setup">
      <h1>Match setup</h1>
      <p className="intro">Choose teams, kit colors and first-half sides.</p>
      <form className="setup-grid" onSubmit={event => {
        event.preventDefault()
        onStart(setup.parse(teams))
      }}>
        <TeamCard side="home" team={teams.home} onChange={home => setTeams({ ...teams, home })} />
        <TeamCard side="away" team={teams.away} onChange={away => setTeams({ ...teams, away })} />
        <section className="card side-card" aria-label="First-half sides">
          <Pitch>
            <div className="preview-teams" aria-live="polite">
              {[left, opponent(left)].map(side => (
                <div key={side} className="preview-team" role="group" aria-label={side === left ? 'Left goal' : 'Right goal'}>
                  <Kit color={teams[side].color} />
                  <strong>{teams[side].name.trim() || (side === 'home' ? 'Home' : 'Away')}</strong>
                </div>
              ))}
            </div>
            <button type="button" className="button secondary swap"
              onClick={() => setTeams({ ...teams, homeStartsLeft: !teams.homeStartsLeft })}>
              <ArrowLeftRight /> Swap sides
            </button>
          </Pitch>
          <button type="submit" className="button primary start"><Play fill="currentColor" />Start match</button>
        </section>
      </form>
    </main>
  )
}
