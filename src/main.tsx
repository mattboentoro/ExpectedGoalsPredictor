import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CircleAlert, CircleHelp } from 'lucide-react'
import { MatchSetup } from './Setup'
import { Recorder } from './Recorder'
import { Dialog } from './Dialog'
import { useMatch } from './useMatch'
import '@fontsource-variable/dm-sans'
import './styles.css'

function App() {
  const { match, dispatch, warning } = useMatch()
  const [guide, setGuide] = useState(false)
  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand"><img src="/mark.svg" alt="" />ShotPulse</div>
          <span className="tagline">Live xG recorder</span>
          <button className="guide-button" onClick={() => setGuide(true)}><CircleHelp />How it works</button>
        </div>
      </header>
      {warning && <p role="alert" className="warning"><CircleAlert size={18} />{warning}</p>}
      {match
        ? <Recorder match={match} dispatch={dispatch} />
        : <MatchSetup onStart={setup => dispatch({ type: 'start', setup, now: Date.now() })} />}
      {guide && (
        <Dialog title="How it works" onClose={() => setGuide(false)}>
          <ol className="guide">
            <li><strong>Set the starting sides.</strong> Place each team at the goal it defends in the first half.</li>
            <li><strong>Tap the shot location.</strong> In the dialog, check the team and shot details, choose Goal or No goal, then tap Save shot. To move the spot, tap the coordinates and pick a new location.</li>
            <li><strong>Follow the score.</strong> Expected goals (xG) add up the model's probabilities for every shot, scored or not. Retry missing predictions from the shot log.</li>
            <li><strong>Find a shot.</strong> Open Filter in the shot log and choose a team or All teams. Hover over a row or focus it with the keyboard to highlight the spot. Tap the row to bring the pitch into view.</li>
            <li><strong>Correct a shot.</strong> Tap its pencil to edit the details or location. Saving recalculates xG and keeps the original half and time. At full-time, shots can no longer be edited or deleted.</li>
            <li><strong>End the half.</strong> The teams switch sides immediately. Start the second half when play resumes. The clock shows time in the current half.</li>
          </ol>
          <p className="privacy">The current match is saved in this browser. Only shot features go to the predictor, not team names or results.</p>
        </Dialog>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
