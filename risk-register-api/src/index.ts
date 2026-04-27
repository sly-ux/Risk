import 'dotenv/config'
import { createServer } from './server'
import { ensureSeeded } from './seed'

async function main() {
  const port = Number(process.env.PORT ?? 4000)
  const app = createServer()

  await ensureSeeded()

  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] listening on :${port}`)
  })
}

void main()

