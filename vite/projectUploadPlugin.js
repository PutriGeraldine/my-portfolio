import fs from 'node:fs'
import path from 'node:path'

const MAX_BYTES = 6 * 1024 * 1024
const DATA_RELATIVE = 'public/data/extra-projects.json'
const IMAGE_DIR = 'public/assets/image/uploads'

const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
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

function dataPath(root) {
  return path.resolve(root, DATA_RELATIVE)
}

function readProjects(root) {
  const filePath = dataPath(root)
  if (!fs.existsSync(filePath)) return []
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  return Array.isArray(parsed) ? parsed : []
}

function writeProjects(root, projects) {
  const filePath = dataPath(root)
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, `${JSON.stringify(projects, null, 2)}\n`)
}

function cleanText(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanList(value, maxItems, maxItem) {
  const source = Array.isArray(value) ? value : String(value || '').split('\n')
  return source.map((item) => cleanText(item, maxItem)).filter(Boolean).slice(0, maxItems)
}

function imageExtension(type, bytes) {
  if (!IMAGE_TYPES[type] || bytes.length < 12) return ''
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

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

export function projectUploadPlugin() {
  return {
    name: 'project-upload',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0]
        if (url !== '/api/projects' && url !== '/api/projects/delete') {
          next()
          return
        }
        if (req.method !== 'POST') {
          next()
          return
        }

        try {
          const raw = await readBody(req)
          const body = JSON.parse(raw.toString('utf8') || '{}')
          const root = server.config.root

          if (url === '/api/projects/delete') {
            const id = cleanText(body.id, 80)
            writeProjects(root, readProjects(root).filter((project) => project.id !== id))
            sendJson(res, 200, { ok: true })
            return
          }

          const title = cleanText(body.title, 160)
          const date = cleanText(body.date, 80)
          const company = cleanText(body.company, 160)
          const description = cleanText(body.description, 2000)
          if (!title || !date || !company || !description) {
            sendJson(res, 400, { ok: false, message: 'Judul, tanggal, peran, dan penjelasan wajib diisi.' })
            return
          }

          const githubUrl = cleanText(body.githubUrl, 300)
          if (githubUrl && !/^https:\/\/.+/i.test(githubUrl)) {
            sendJson(res, 400, { ok: false, message: 'Link GitHub harus diawali https://' })
            return
          }

          let image = ''
          if (body.imageBase64) {
            const bytes = Buffer.from(String(body.imageBase64), 'base64')
            const extension = imageExtension(body.imageType, bytes)
            if (!extension) {
              sendJson(res, 400, { ok: false, message: 'Gambar harus JPG, PNG, WEBP, atau GIF.' })
              return
            }
            const fileName = `project-${Date.now()}.${extension}`
            const imageDir = path.resolve(root, IMAGE_DIR)
            fs.mkdirSync(imageDir, { recursive: true })
            fs.writeFileSync(path.join(imageDir, fileName), bytes)
            image = `/assets/image/uploads/${fileName}`
          }

          const project = {
            id: `extra-${Date.now()}`,
            date,
            title,
            company,
            description,
            highlights: cleanList(body.highlights, 8, 300),
            tech: cleanList(body.tech, 16, 40),
            githubUrl,
            image,
          }

          const projects = readProjects(root)
          projects.push(project)
          writeProjects(root, projects)
          sendJson(res, 200, { ok: true, project })
        } catch (error) {
          sendJson(res, error.status || 400, { ok: false, message: error.status === 413 ? 'File terlalu besar' : 'Data proyek tidak valid.' })
        }
      })
    },
  }
}
