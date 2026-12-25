import { useEffect, useReducer, useRef, useState } from 'react'
import { z } from 'zod'
import { matchSchema, predictionInput, probability, updateMatch, type Shot } from './match'

// Keep the original key so matches saved before the rename still load.
const storageKey = 'shotline:current:v1'
const storageWarning = 'Storage is unavailable. Keep this tab open to retain the match.'
const predictionResponse = z.object({ goalProbability: probability })

function restore() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return { match: null, warning: '' }
    const saved = matchSchema.safeParse(JSON.parse(raw))
    if (saved.success) return { match: saved.data, warning: '' }
  } catch (error) {
    if (!(error instanceof SyntaxError)) return { match: null, warning: storageWarning }
  }
  return { match: null, warning: 'The saved match could not be read. Starting a match will replace it.' }
}

async function predict(shot: Shot, homeStartsLeft: boolean, signal: AbortSignal) {
  const response = await fetch('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(predictionInput(shot, homeStartsLeft)),
    signal,
  })
  if (!response.ok) throw new Error(`xG request failed (${response.status}).`)
  const result = predictionResponse.safeParse(await response.json())
  if (!result.success) throw new Error('Invalid probability from the xG service.')
  return result.data.goalProbability
}

export function useMatch() {
  const [initial] = useState(restore)
  const [match, dispatch] = useReducer(updateMatch, initial.match)
  const [warning, setWarning] = useState(initial.warning)
  const previous = useRef(initial.match)

  useEffect(() => {
    if (previous.current === match) return
    previous.current = match
    try {
      if (match) localStorage.setItem(storageKey, JSON.stringify(match))
      else localStorage.removeItem(storageKey)
      setWarning('')
    } catch {
      setWarning(storageWarning)
    }
  }, [match])

  // Keep recording during a cold start. Resolve one request at a time, including after reload.
  const next = match?.shots.find(s => s.prediction === 'pending')
  const homeStartsLeft = match?.homeStartsLeft
  useEffect(() => {
    if (!next || homeStartsLeft === undefined) return
    const controller = new AbortController()
    let active = true
    const timeout = window.setTimeout(() => controller.abort(), 35_000)
    predict(next, homeStartsLeft, controller.signal).then(value => {
      if (active) dispatch({ type: 'prediction', target: next, value })
    }).catch((error: unknown) => {
      if (!active) return
      const message = controller.signal.aborted ? 'xG request timed out.'
        : error instanceof TypeError ? 'Could not reach the xG service.'
        : error instanceof SyntaxError ? 'Invalid response from the xG service.'
        : error instanceof Error ? error.message : 'Prediction failed.'
      dispatch({ type: 'prediction', target: next, value: { error: message } })
    })
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [next, homeStartsLeft])

  return { match, dispatch, warning }
}
