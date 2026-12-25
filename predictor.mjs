const predictor = 'https://g4n3ok8ir2.execute-api.us-west-2.amazonaws.com/predict'
export const maxShotBytes = 4 * 1024

export async function predict(shot) {
  const timeout = AbortSignal.timeout(32_000)
  try {
    const result = await fetch(predictor, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(shot),
      signal: timeout,
      redirect: 'error',
    })
    return { status: result.status, body: await result.json() }
  } catch (error) {
    console.error('Prediction request failed:', error)
    return {
      status: timeout.aborted ? 504 : 502,
      body: { error: 'The xG service did not respond.' },
    }
  }
}
