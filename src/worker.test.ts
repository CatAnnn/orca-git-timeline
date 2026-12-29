import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as worker from './worker'
import { Graph } from './graph'
import type { Commit } from './protocol'

test('rejects a panel-supplied directory without a focused workspace', async () => {
  const host = mockHost({ results: { 'workspace.readContext': null } })
  const w = await mountWorker(worker, { host })
  const injection = { scope: 'all', offset: 0, path: process.cwd() }
  assert.deepEqual(await w.request('timeline.page', injection), { error: 'workspace' })
  assert.deepEqual(w.refusals, [])
  await w.deactivate()
})
test('remote workspace paths are never used for local Git', async () => {
  const host = mockHost({
    results: {
      'workspace.readContext': { workspaceId: 'A', branch: 'main', displayName: 'demo', terminals: [] },
      'workspace.list': {
        workspaces: [
          {
            id: 'A',
            kind: 'worktree',
            name: 'demo',
            branch: 'main',
            hostId: 'ssh:example',
            path: process.cwd(),
          },
        ],
        truncated: false,
      },
    },
  })
  const w = await mountWorker(worker, { host })
  assert.deepEqual(await w.request('timeline.page', { scope: 'auto', offset: 0 }), { error: 'remote' })
  assert.deepEqual(w.refusals, [])
  await w.deactivate()
})
test('octopus merge joins at one root with no dangling lanes', () => {
  const g = new Graph()
  const row = (hash: string, ...parents: string[]) => g.step({ hash, parents } as Commit)
  assert.equal(row('merge', 'a', 'b', 'c').width, 3)
  row('b', 'root')
  row('a', 'root')
  row('c', 'root')
  assert.equal(row('root').incoming.length, 1)
  assert.deepEqual(g.lanes, [])
})
