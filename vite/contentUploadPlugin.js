import fs from 'node:fs'
import path from 'node:path'

const MAX_BYTES = 10 * 1024 * 1024

const COLLECTIONS = {
  '/api/education': {
    dataFile: 'public/data/extra-education.json',
    imageDir: 'public/assets/image/uploads',
    imagePublic: '/assets/image/uploads',
  },
  '/api/certificates': {
    dataFile: 'public/data/extra-certificates.json',
    imageDir: 'public/assets/image/uploads',
    imagePublic: '/assets/image/uploads',
    fileDir: 'public/sertificate/uploads',
    filePublic: '/sertificate/uploads',
  },
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let rejected = false
    req.on('data', (chunk) => {
      if (rejected) return
      size += chunk.length
      if (size > MAX_BYTES) {
        rejected = true
        const error = new Error('File terlalu besar')
        error.status = 413
        reject(error)
        req.destroy()
      } else {
        chunks.push(chunk)
      }
    })
    req.on('end', () => {
      if (!rejected) resolve(Buffer.concat(chunks))
    })
    req.on('error', reject)
  })
}

function readList(root, relative) {
  const filePath = path.resolve(root, relative)
  if (!fs.existsSync(filePath)) return []
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  return Array.isArray(parsed) ? parsed : []
}

function writeList(root, relative, items) {
  const filePath = path.resolve(root, relative)
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, `${JSON.stringify(items, null, 2)}\n`)
}

function cleanText(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanList(value, maxItems, maxItem) {
  const source = Array.isArray(value) ? value : []
  return source.map((item) => cleanText(item, maxItem)).filter(Boolean).slice(0, maxItems)
}

function imageExtension(type, bytes) {
  if (bytes.length < 12) return ''
  const header = bytes.subarray(0, 12)
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47
  const isGif = header.subarray(0, 4).toString('ascii') === 'GIF8'
  const isWebp = header.subarray(0, 4).toString('ascii') === 'RIFF' && header.subarray(8, 12).toString('ascii') === 'WEBP'
  if (type === 'image/jpeg' && isJpeg) return 'jpg'
  if (type === 'image/png' && isPng) return 'png'
  if (type === 'image/gif' && isGif) return 'gif'
  if (type === 'image/webp' && isWebp) return 'webp'
  return ''
}

function saveBinary(root, directory, publicPath, prefix, extension, bytes) {
  const fileName = `${prefix}-${Date.now()}.${extension}`
  const dir = path.resolve(root, directory)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, fileName), bytes)
  return `${publicPath}/${fileName}`
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

function saveImage(root, config, body) {
  if (!body.imageBase64) return ''
  const bytes = Buffer.from(String(body.imageBase64), 'base64')
  const extension = imageExtension(body.imageType, bytes)
  if (!extension) {
    const error = new Error('Gambar harus JPG, PNG, WEBP, atau GIF.')
    error.status = 400
    throw error
  }
  return saveBinary(root, config.imageDir, config.imagePublic, 'upload', extension, bytes)
}

export function contentUploadPlugin() {
  return {
    name: 'content-upload',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] || ''
        const isDelete = url.endsWith('/delete')
        const baseUrl = isDelete ? url.slice(0, -'/delete'.length) : url
        const config = COLLECTIONS[baseUrl]
        if (!config || req.method !== 'POST') {
          next()
          return
        }

        try {
          const body = JSON.parse((await readBody(req)).toString('utf8') || '{}')
          const root = server.config.root
          if (isDelete) {
            const id = cleanText(body.id, 80)
            writeList(root, config.dataFile, readList(root, config.dataFile).filter((item) => item.id !== id))
            sendJson(res, 200, { ok: true })
            return
          }

          const date = cleanText(body.date, 80)
          if (!date) {
            sendJson(res, 400, { ok: false, message: 'Tanggal wajib diisi.' })
            return
          }

          const logo = saveImage(root, config, body)
          let item = null

          if (baseUrl === '/api/education') {
            const title = cleanText(body.title, 160)
            const degree = cleanText(body.degree, 160)
            if (!title || !degree) {
              sendJson(res, 400, { ok: false, message: 'Nama sekolah dan program wajib diisi.' })
              return
            }
            item = {
              id: `edu-${Date.now()}`,
              title,
              date,
              score: cleanText(body.score, 40),
              location: cleanText(body.location, 160),
              degree,
              highlights: cleanList(body.highlights, 8, 240).map((text) => ({ icon: '🎓', text })),
              logo,
              chips: cleanList(body.chips, 4, 40),
            }
          } else {
            const title = cleanText(body.title, 160)
            const issuer = cleanText(body.issuer, 120)
            const description = cleanText(body.description, 800)
            if (!title || !issuer || !description) {
              sendJson(res, 400, { ok: false, message: 'Judul, penyelenggara, dan penjelasan wajib diisi.' })
              return
            }
            let file = ''
            if (body.fileBase64) {
              const bytes = Buffer.from(String(body.fileBase64), 'base64')
              if (bytes.length < 5 || bytes.subarray(0, 5).toString('utf8') !== '%PDF-') {
                sendJson(res, 400, { ok: false, message: 'Berkas sertifikat harus PDF.' })
                return
              }
              file = saveBinary(root, config.fileDir, config.filePublic, 'certificate', 'pdf', bytes)
            }
            item = {
              id: `cert-${Date.now()}`,
              title,
              issuer,
              date,
              type: cleanText(body.type, 80),
              description,
              skills: cleanList(body.skills, 12, 40),
              logo,
              file,
              badge: cleanText(body.badge, 40),
            }
          }

          const items = readList(root, config.dataFile)
          items.push(item)
          writeList(root, config.dataFile, items)
          sendJson(res, 200, { ok: true, item })
        } catch (error) {
          sendJson(res, error.status || 400, { ok: false, message: error.message || 'Data tidak valid.' })
        }
      })
    },
  }
}
