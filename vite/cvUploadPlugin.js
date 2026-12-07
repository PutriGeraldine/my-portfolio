import fs from 'node:fs'
import path from 'node:path'

const MAX_BYTES = 8 * 1024 * 1024
const CV_RELATIVE = 'public/assets/pdf/CV_PutriGeraldineAlexsandraSihombing.pdf'

export function cvUploadPlugin() {
  return {
    name: 'cv-upload',
    configureServer(server) {
      server.middlewares.use('/api/cv', (req, res, next) => {
        if (req.method !== 'POST') {
          next()
          return
        }

        const chunks = []
        let size = 0
        let rejected = false

        req.on('data', (chunk) => {
          if (rejected) return
          size += chunk.length
          if (size > MAX_BYTES) {
            rejected = true
            res.statusCode = 413
            res.end('File terlalu besar')
            req.destroy()
            return
          }
          chunks.push(chunk)
        })

        req.on('end', () => {
          if (rejected) return
          const body = Buffer.concat(chunks)
          if (body.length < 5 || body.subarray(0, 5).toString('utf8') !== '%PDF-') {
            res.statusCode = 400
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end('Bukan file PDF')
            return
          }

          const filePath = path.resolve(server.config.root, CV_RELATIVE)
          fs.mkdirSync(path.dirname(filePath), { recursive: true })
          fs.writeFileSync(filePath, body)

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true }))
        })
      })
    },
  }
}
