import { z } from 'zod'

const team = z.object({
  name: z.string().trim().min(1).max(32),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})
export const setup = z.object({ home: team, away: team, homeStartsLeft: z.boolean() })
export type Setup = z.infer<typeof setup>
export type Team = z.infer<typeof team>
export type Side = 'home' | 'away'
export type Point = { x: number; y: number }

export const bodyParts = ['RightFoot', 'LeftFoot', 'Head', 'OtherBodyPart'] as const
export const playTypes = [
  'RegularPlay', 'SetPiece', 'Penalty', 'DirectFreekick', 'FromCorner', 'DirectCorner', 'ThrowinSetPiece',
] as const
export const flags = {
  technique: ['FirstTouch', 'Volley'],
  chance: ['BigChance', 'OneOnOne', 'FastBreak'],
  buildUp: ['Assisted', 'IndividualPlay', 'KeyPass'],
} as const

export const labels = {
  RightFoot: 'Right foot', LeftFoot: 'Left foot', Head: 'Head', OtherBodyPart: 'Other',
  RegularPlay: 'Regular play', FromCorner: 'From corner', DirectCorner: 'Direct corner',
  SetPiece: 'Set piece', DirectFreekick: 'Direct free kick', ThrowinSetPiece: 'Throw-in set piece',
  Penalty: 'Penalty', FirstTouch: 'First touch', Volley: 'Volley', BigChance: 'Big chance',
  OneOnOne: 'One-on-one', FastBreak: 'Fast break', Assisted: 'Assisted',
  IndividualPlay: 'Individual play', KeyPass: 'Key pass',
}

export const details = z.object({
  side: z.enum(['home', 'away']),
  bodyPart: z.enum(bodyParts),
  playType: z.enum(playTypes),
  technique: z.array(z.enum(flags.technique)),
  chance: z.array(z.enum(flags.chance)),
  buildUp: z.array(z.enum(flags.buildUp)),
  goal: z.boolean(),
})
export type Details = z.infer<typeof details>

const percentage = z.number().min(0).max(100)
export const probability = z.number().min(0).max(1)
const shot = details.extend({
  id: z.number().int(),
  x: percentage,
  y: percentage,
  period: z.enum(['FirstHalf', 'SecondHalf']),
  seconds: z.number().int().nonnegative(),
  prediction: z.union([probability, z.literal('pending'), z.object({ error: z.string() })]),
})
export type Shot = z.infer<typeof shot>
export const matchSchema = setup.extend({
  phase: z.enum(['FirstHalf', 'HalfTime', 'SecondHalf', 'FullTime']),
  startedAt: z.number(),
  stoppedAt: z.number().nullable(),
  shots: z.array(shot),
})
export type Match = z.infer<typeof matchSchema>

export function leftDefender(homeStartsLeft: boolean, phase: Match['phase']): Side {
  const homeOnLeft = phase === 'FirstHalf' ? homeStartsLeft : !homeStartsLeft
  return homeOnLeft ? 'home' : 'away'
}

export function opponent(side: Side): Side {
  return side === 'home' ? 'away' : 'home'
}

function flipPoint({ x, y }: Point): Point {
  return { x: 100 - x, y: 100 - y }
}

// A half-turn converts both from the recorded half to the current view and back.
export function orientPoint(point: Point, period: Shot['period'], match: Match): Point {
  const sameEnds = leftDefender(match.homeStartsLeft, period) === leftDefender(match.homeStartsLeft, match.phase)
  return sameEnds ? point : flipPoint(point)
}

export function predictionInput(shot: Shot, homeStartsLeft: boolean) {
  const { period, bodyPart, playType, technique, chance, buildUp } = shot
  // A queued shot can be sent after the teams have changed ends.
  const attacksRight = shot.side === leftDefender(homeStartsLeft, period)
  const { x, y } = attacksRight ? shot : flipPoint(shot)
  return { x, y, period, bodyPart, playType, technique, chance, buildUp }
}

export function totals(shots: Shot[], side: Side) {
  const result = { shots: 0, goals: 0, xG: 0, pending: 0, failed: 0 }
  for (const shot of shots) {
    if (shot.side !== side) continue
    result.shots++
    if (shot.goal) result.goals++
    if (typeof shot.prediction === 'number') result.xG += shot.prediction
    else if (shot.prediction === 'pending') result.pending++
    else result.failed++
  }
  return result
}

export function elapsed(match: Match, now: number) {
  return Math.max(0, Math.floor(((match.stoppedAt ?? now) - match.startedAt) / 1000))
}

export function timeLabel(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export type Action =
  | { type: 'start'; setup: Setup; now: number }
  | { type: 'advance'; now: number }
  | { type: 'record'; details: Details; point: Point; takenAt: number }
  | { type: 'edit'; id: number; details: Details; point: Point }
  | { type: 'prediction'; target: Shot; value: Shot['prediction'] }
  | { type: 'remove'; id: number }
  | { type: 'reset' }

export function updateMatch(match: Match | null, action: Action): Match | null {
  if (action.type === 'start') {
    return { ...action.setup, phase: 'FirstHalf', startedAt: action.now, stoppedAt: null, shots: [] }
  }
  if (!match) return null
  if (match.phase === 'FullTime' && (action.type === 'edit' || action.type === 'remove')) return match
  switch (action.type) {
    case 'advance':
      switch (match.phase) {
        case 'FirstHalf': return { ...match, phase: 'HalfTime', stoppedAt: action.now }
        case 'HalfTime': return { ...match, phase: 'SecondHalf', startedAt: action.now, stoppedAt: null }
        case 'SecondHalf': return { ...match, phase: 'FullTime', stoppedAt: action.now }
        case 'FullTime': return match
      }
    case 'record': {
      if (match.phase !== 'FirstHalf' && match.phase !== 'SecondHalf') return match
      const entry: Shot = {
        ...action.details, ...action.point,
        id: (match.shots.at(-1)?.id ?? 0) + 1,
        period: match.phase,
        seconds: elapsed(match, action.takenAt),
        prediction: 'pending',
      }
      return { ...match, shots: [...match.shots, entry] }
    }
    case 'edit':
      return {
        ...match,
        shots: match.shots.map(s => s.id === action.id
          ? { ...s, ...action.details, ...action.point, prediction: 'pending' }
          : s),
      }
    case 'prediction':
      // An edit replaces the shot object, so a late response for the old version cannot win.
      return {
        ...match,
        shots: match.shots.map(s => s === action.target ? { ...s, prediction: action.value } : s),
      }
    case 'remove':
      return { ...match, shots: match.shots.filter(s => s.id !== action.id) }
    case 'reset':
      return null
  }
}
