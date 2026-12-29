import test from 'node:test'
import assert from 'node:assert/strict'
import fs, { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { fixture } from './fixture.mjs'
import { Graph } from '../src/graph.ts'

const f = fixture()
test.after(f.close)
test('missing Git on host PATH', async (t) => {
  const probe = t.mock.method(fs, 'accessSync', () => { throw new Error('unavailable') })
  try {
    syncBuiltinESMExports()
    assert.equal((await f.page()).error, 'missingGit')
  } finally {
    probe.mock.restore()
    syncBuiltinESMExports()
  }
})
test('read status, decorations, selected ref, merge and root changes; leave index untouched', async () => {
  const index = join(f.repo, '.git', 'index'),
    before = readFileSync(index)
  const result = await f.page()
  assert.ok(result.data, JSON.stringify(result))
  const { head, branch, commits, refs, changes, token } = result.data
  assert.equal(branch, 'main')
  assert.equal(head, f.git('rev-parse', 'HEAD'))
  assert.deepEqual(
    changes.map((c) => [c.status, c.path]),
    [
      ['M ', 'marker.ts'],
      [' M', 'theme.css'],
      ['??', 'notes.md'],
    ],
  )
  assert.equal(refs.find((r) => r.kind === 'remote').name, 'origin/main')
  assert.equal(refs.find((r) => r.kind === 'tag').hash, f.git('rev-parse', 'v0.9^{}'))
  assert.equal((await f.page('refs/heads/feature/map')).data.commits.length, 4)
  for (const [commit, file] of [
    [commits[2], 'route.ts'],
    [commits.at(-1), 'index.html'],
  ]) {
    const d = await f.request('timeline.detail', { hash: commit.hash, token })
    assert.equal(d.data.files[0].path, file)
  }
  assert.deepEqual(readFileSync(index), before)
})
test('normal status counts one untracked directory for multiple files', async () => {
  const folder = join(f.repo, 'drafts')
  mkdirSync(folder)
  for (const file of ['one', 'two', 'three']) writeFileSync(join(folder, file), 'sample')
  const { count, changes } = (await f.page()).data
  assert.equal(count, 4)
  assert.deepEqual(changes.filter((c) => c.path.startsWith('drafts/')), [{ status: '??', path: 'drafts/' }])
})
test('workspace switch, detached linked tree, unborn and ordinary folders', async () => {
  const { token, head } = (await f.page()).data
  f.focus(f.linked)
  assert.equal((await f.request('timeline.detail', { hash: head, token })).error, 'stale')
  const { data } = await f.page()
  assert.equal(data.branch, '')
  assert.equal(data.head, f.git('rev-parse', 'v0.9^{}'))
  f.focus(f.empty)
  assert.deepEqual((await f.page()).data.commits, [])
  f.focus(f.root)
  assert.equal((await f.page()).error, 'repository')
  f.focus(f.repo)
})
test('rejects expressions and options, does not run configured filters', async () => {
  const marker = join(f.repo, 'FILTER_RAN')
  f.git('config', 'filter.probe.clean', 'touch FILTER_RAN')
  writeFileSync(join(f.repo, '.gitattributes'), 'theme.css filter=probe\n')
  const { token } = (await f.page()).data
  assert.equal(existsSync(marker), false)
  assert.equal((await f.page('--output=bogus')).error, 'stale')
  assert.equal((await f.request('timeline.detail', { hash: 'HEAD:notes.md', token })).error, 'stale')
  assert.equal((await f.page('auto', -60, token)).error, 'stale')
})
test('real split across page boundary, same order as Git, stale pages refused', async () => {
  // Create 57 commits without touching the working tree. First page ends on a merge.
  let tip = f.git('rev-parse', 'HEAD')
  const tree = f.git('rev-parse', 'HEAD^{tree}')
  for (let i = 0; i < 57; i++) tip = f.git('commit-tree', tree, '-p', tip, '-m', 'Test ' + i)
  f.git('update-ref', 'refs/heads/main', tip)
  const first = (await f.page('all')).data
  assert.equal(first.more, true)
  assert.equal(first.commits.at(-1).parents.length, 2)
  const second = (await f.page('all', 60, first.token)).data
  const all = [...first.commits, ...second.commits]
  assert.deepEqual(
    all.map((c) => c.hash),
    f.git('rev-list', '--topo-order', 'HEAD', '--branches', '--remotes', '--tags').split('\n'),
  )
  const g = new Graph()
  first.commits.forEach((c) => g.step(c))
  assert.equal(g.lanes.length, 2)
  assert.equal(g.step(second.commits[0]).incoming.length, 2)
  second.commits.slice(1).forEach((c) => g.step(c))
  assert.deepEqual(g.lanes, [])
  f.git('tag', 'changed')
  assert.equal((await f.page('all', 60, first.token)).error, 'stale')
})
