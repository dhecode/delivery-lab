import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { suggest } from './triage.mjs'

export function build(file = ':memory:') {
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE IF NOT EXISTS work (
    id INTEGER PRIMARY KEY, kind TEXT, subject TEXT, detail TEXT,
    status TEXT, note TEXT DEFAULT '', created TEXT DEFAULT CURRENT_TIMESTAMP
  )`)
  const list = db.prepare('SELECT * FROM work WHERE kind=? ORDER BY id DESC')
  const add = db.prepare('INSERT INTO work(kind,subject,detail,status) VALUES(?,?,?,?)')
  const finish = db.prepare(`UPDATE work SET status=?, note=?
    WHERE id=? AND kind=? AND status IN ('Pending','Open')`)
  const page = readFileSync(new URL('index.html', import.meta.url))
  const server = createServer(async (req, res) => {
    function send(code, data) {
      res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    const kind = req.url.slice(1)
    if (['', 'approvals','incidents'].includes(kind) && req.method === 'GET') {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'})
      return res.end(page)
    }
    const match = /^api\/(approvals|incidents)$/.exec(kind)
    if (!match) return send(404, 'Unknown route')
    const type = match[1]
    const approval = type === 'approvals'
    try {
      if (req.method === 'GET') return send(200, list.all(type).map(row => approval ? row :
        {...row, hint:suggest(row.detail)}))
      if (!['POST','PATCH'].includes(req.method)) return send(405, 'Unsupported method')
      if (req.headers['content-type'] !== 'application/json') return send(415,'Expected JSON')
      let body = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        body += part
        if (body.length > 4096) return send(413,'Request too large')
      }
      const data = JSON.parse(body)
      const valid = (v, limit) => typeof v === 'string' && v.trim() && v.length <= limit
      if (req.method === 'POST') {
        if (!valid(data?.subject,100) || !valid(data?.detail,600)) return send(400,'Check both fields')
        const detail = data.detail.trim()
        const result = add.run(type, data.subject.trim(), detail, approval ? 'Pending' : 'Open')
        return send(201, {id:result.lastInsertRowid})
      }
      const choices = approval ? ['Approved','Changes requested'] : ['Resolved']
      if (!choices.includes(data?.status) || !Number.isSafeInteger(data.id) || !valid(data.note,300))
        return send(400, 'Enter a valid decision and note')
      const result = finish.run(data.status, data.note.trim(), data.id, type)
      return result.changes ? send(200,'Saved') : send(409,'Already decided or missing. Refresh to check.')
    } catch (error) {
      return error instanceof SyntaxError ? send(400,'Invalid JSON') : send(500,'Could not save')
    }
  })
  server.on('close', () => db.close())
  return server
}

if (import.meta.main) {
  const server = build('work.sqlite')
  server.listen(4812,'127.0.0.1', () => console.log('http://127.0.0.1:4812'))
}
