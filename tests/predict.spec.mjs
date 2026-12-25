import { mock } from 'node:test'
import { test, expect } from '@playwright/test'
import handler from '../netlify/functions/predict.mjs'

const url = 'https://shotpulse.example/predict'
const shot = {
  x: 88, y: 50, period: 'FirstHalf', bodyPart: 'RightFoot',
  playType: 'RegularPlay', technique: [], chance: [], buildUp: [],
}

function post(body = JSON.stringify(shot), headers = {}) {
  return handler(new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
    body,
  }))
}

test.afterEach(() => mock.restoreAll())

test('the function forwards only the JSON shot and returns the predictor response', async () => {
  const upstream = mock.method(globalThis, 'fetch', async () => Response.json({ goalProbability: 0.27 }))
  const response = await post(JSON.stringify(shot), { Authorization: 'test', Cookie: 'sid=test' })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ goalProbability: 0.27 })
  const [destination, options] = upstream.mock.calls[0].arguments
  expect(destination).toBe('https://g4n3ok8ir2.execute-api.us-west-2.amazonaws.com/predict')
  expect(options.method).toBe('POST')
  expect(options.redirect).toBe('error')
  expect(options.headers).toEqual({ 'Content-Type': 'application/json' })
  expect(JSON.parse(options.body)).toEqual(shot)
})

test('the function rejects invalid requests before contacting the predictor', async () => {
  const upstream = mock.method(globalThis, 'fetch', async () => Response.json({}))
  expect((await handler(new Request(url))).status).toBe(405)
  expect((await post('{}', { 'Content-Type': 'text/plain' })).status).toBe(415)
  expect((await post('{')).status).toBe(400)
  expect((await post('null')).status).toBe(400)
  expect((await post(JSON.stringify({ x: '\u00e9'.repeat(2048) }))).status).toBe(413)
  expect(upstream.mock.callCount()).toBe(0)
})

test('the function preserves upstream JSON errors and distinguishes failures from timeouts', async () => {
  const upstream = mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Invalid shot' }, { status: 422 }))
  const response = await post()
  expect(response.status).toBe(422)
  expect(await response.json()).toEqual({ error: 'Invalid shot' })

  mock.method(console, 'error', () => {})
  upstream.mock.mockImplementation(async () => new Response('Bad upstream response'))
  expect((await post()).status).toBe(502)
  mock.method(AbortSignal, 'timeout', () => AbortSignal.abort())
  upstream.mock.mockImplementation(async (_, { signal }) => signal.throwIfAborted())
  expect((await post()).status).toBe(504)
})
