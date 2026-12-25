import { maxShotBytes, predict } from '../../predictor.mjs'

export const config = { path: '/predict', method: 'POST' }

export default async function handler(request) {
  if (request.method !== config.method) {
    return new Response(null, { status: 405, headers: { Allow: config.method } })
  }
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') {
    return Response.json({ error: 'Send the shot as JSON.' }, { status: 415 })
  }

  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > maxShotBytes) {
    return Response.json({ error: 'Shot data is too large.' }, { status: 413 })
  }

  let shot
  try {
    shot = JSON.parse(new TextDecoder().decode(bytes))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 })
  }
  if (shot === null || typeof shot !== 'object') {
    return Response.json({ error: 'Expected JSON shot data.' }, { status: 400 })
  }

  const { status, body } = await predict(shot)
  return Response.json(body, { status })
}
