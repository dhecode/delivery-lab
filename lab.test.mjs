import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from './server.mjs'
import { suggest } from './triage.mjs'

test('abstain on unfamiliar or conflicting signals', () => {
  assert.equal(suggest('grey screen').team, 'Manual review')
  assert.equal(suggest('smtp disk').team, 'Manual review')
})
test('rank familiar symptoms', () => {
  assert.equal(suggest('postgres pool timeout').team, 'Database')
  assert.equal(suggest('mail bounce').team, 'Delivery')
  assert.equal(suggest('quota exceeded').team, 'Storage')
})
for (const type of ['approvals','incidents']) {
  test(type + ' validates, stores and protects the first decision', async t => {
    const server = build()
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
    t.after(() => server.close())
    const url = 'http://127.0.0.1:' + server.address().port + '/api/' + type
    const send = (method,body) => fetch(url,{method,body:JSON.stringify(body),
      headers:{'Content-Type':'application/json'}})
    assert.equal((await send('POST',{})).status,400)
    const result = await send('POST',{subject:'Invoice',detail:'smtp rejected'})
    assert.equal(result.status,201)
    const {id} = await result.json()
    const status = type === 'approvals' ? 'Approved' : 'Resolved'
    const decision = {id,status,note:'Checked'}
    const results = await Promise.all([send('PATCH',decision),send('PATCH',decision)])
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
    const [row] = await (await fetch(url)).json()
    assert.equal(row.status,status)
    if (type === 'incidents') assert.equal(row.hint.team,'Delivery')
  })
}
