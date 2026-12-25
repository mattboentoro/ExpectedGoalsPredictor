import express from 'express'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { maxShotBytes, predict } from './predictor.mjs'

const app = express()
const server = createServer(app)
const port = Number(process.env.PORT ?? 5173)
const host = process.argv.includes('--host') ? '0.0.0.0' : '127.0.0.1'

app.post('/predict', express.json({ limit: maxShotBytes }), async (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Send the shot as JSON.' })
  }

  const { status, body } = await predict(req.body)
  res.status(status).json(body)
})

if (process.argv.includes('--dev')) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } })
  app.use(vite.middlewares)
} else {
  const dist = join(import.meta.dirname, 'dist')
  if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build before npm start.')
  app.use(express.static(dist))
}

server.listen(port, host, () => {
  console.log(`ShotPulse is running at http://127.0.0.1:${port}`)
  if (host === '0.0.0.0') console.log(`On your network, use this computer's LAN IP on port ${port}.`)
})
