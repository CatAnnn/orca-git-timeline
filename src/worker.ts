import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { isAbsolute, delimiter, join } from 'node:path'
import { accessSync, constants } from 'node:fs'
import type { OrcaWorkerApi } from 'orca/worker'
import type {
  Commit,
  Detail,
  FileChange,
  Page,
  Problem,
  Query,
  Ref,
  Reply,
  Selection,
} from './protocol.ts'

const OID = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/
const SIZE = 60
class Failure extends Error {
  kind: Problem
  constructor(kind: Problem) {
    super(kind)
    this.kind = kind
  }
}
function fail(kind: Problem): never {
  throw new Failure(kind)
}

// No path, executable, revision expression or argument vector comes from the frame.
async function focused(orca: OrcaWorkerApi) {
  const ctx = await orca.host.call('workspace.readContext')
  if (!ctx?.workspaceId) fail('workspace')
  const { workspaces } = await orca.host.call('workspace.list')
  const w = workspaces.find((row) => row.id === ctx.workspaceId)
  if (!w) fail('workspace')
  if (
    (w.hostId !== null && w.hostId !== 'local') ||
    !isAbsolute(w.path) ||
    /^[\\/]{2}/.test(w.path) ||
    (process.platform === 'win32' && !/^[A-Za-z]:[\\/]/.test(w.path))
  )
    fail('remote')
  return w
}

function gitExecutable() {
  // Ignore relative entries and never let CreateProcess try the current directory.
  const exe = process.platform === 'win32' ? 'git.exe' : 'git'
  for (const entry of (process.env.PATH ?? '').split(delimiter)) {
    const dir = entry.replace(/^"|"$/g, '')
    if (!isAbsolute(dir) || /^[\\/]{2}/.test(dir)) continue
    const candidate = join(dir, exe)
    try {
      accessSync(candidate, constants.X_OK)
      return candidate
    } catch {
      continue
    }
  }
  fail('missingGit')
}
function runner(root: string, signal: AbortSignal) {
  const executable = gitExecutable()
  const env: NodeJS.ProcessEnv = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (
      /^(path|systemroot|windir|home|userprofile|programfiles(?:\(x86\))?|temp|tmp|localappdata|appdata|xdg_config_home)$/i.test(
        k,
      )
    )
      env[k] = v
  }
  Object.assign(env, {
    LC_ALL: 'C',
    GIT_TERMINAL_PROMPT: '0',
    GIT_ALLOW_PROTOCOL: 'none',
    GIT_NO_LAZY_FETCH: '1',
  })
  const base = [
    '--no-pager',
    '--no-optional-locks',
    '--no-lazy-fetch',
    '--no-replace-objects',
    '-C',
    root,
    '-c',
    'core.fsmonitor=false',
    '-c',
    'core.hooksPath=/dev/null',
    '-c',
    'log.showSignature=false',
    '-c',
    'color.ui=false',
    '-c',
    'core.untrackedCache=false',
    '-c',
    'maintenance.auto=false',
    '-c',
    'gc.auto=0',
  ]
  // Keep process cwd outside the selected tree, especially for Windows executable lookup.
  return (args: string[], optional = false) =>
    new Promise<string>((resolve, reject) => {
      execFile(
        executable,
        [...base, ...args],
        {
          env,
          shell: false,
          windowsHide: true,
          timeout: 10000,
          maxBuffer: 12 * 1024 * 1024,
          encoding: 'utf8',
          signal,
        },
        (err, out, stderr) => {
          if (!err) return resolve(out)
          if (optional && err.code === 1) return resolve('')
          const code = err.code
          reject(
            new Failure(
              code === 'ENOENT'
                ? 'missingGit'
                : err.killed || signal.aborted
                  ? 'timeout'
                  : code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
                    ? 'tooLarge'
                    : /not a git repository/i.test(stderr)
                      ? 'repository'
                      : 'failed',
            ),
          )
        },
      ).stdin?.end()
    })
}
type Git = ReturnType<typeof runner>
const clean = (s: string, n = 512) =>
  s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '�').slice(0, n)
function changes(raw: string, working: boolean) {
  const parts = raw.split('\0')
  const files: FileChange[] = []
  let count = 0
  for (let i = 0; i < parts.length && parts[i]; i++) {
    const record = parts[i]
    const status = working ? record.slice(0, 2) : record
    const path = working ? record.slice(3) : parts[++i]
    if (!path) fail('failed')
    count++
    if (count <= 300) files.push({ status, path: clean(path, 350) })
  }
  return { files, count }
}
async function status(git: Git) {
  // Even status may invoke external clean/process filters on changed tracked files.
  const names = await git(
    ['config', '--null', '--name-only', '--get-regexp', '^filter\\..*\\.(clean|process|required)$'],
    true,
  )
  const drivers = new Set(
    names
      .split('\0')
      .filter(Boolean)
      .map((s) => s.slice(0, s.lastIndexOf('.'))),
  )
  const overrides = [...drivers].flatMap((d) => [
    '-c',
    d + '.process=',
    '-c',
    d + '.clean=',
    '-c',
    d + '.required=false',
  ])
  return changes(
    await git([
      ...overrides,
      'status',
      '--porcelain=v1',
      '-z',
      '--no-renames',
      '-unormal',
      '--ignore-submodules=all',
    ]),
    true,
  )
}

async function snapshot(git: Git, identity: string) {
  if ((await git(['rev-parse', '--is-inside-work-tree'])).trim() !== 'true') fail('repository')
  const [oid, symbolic, raw] = await Promise.all([
    git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], true),
    git(['symbolic-ref', '--quiet', 'HEAD'], true),
    git([
      'for-each-ref',
      '--format=%(refname)%00%(objectname)%00%(objecttype)%00%(*objectname)%00%(*objecttype)%00%(upstream)%00%(symref)',
      'refs/heads',
      'refs/remotes',
      'refs/tags',
    ]),
  ])
  const head = oid.trim(),
    branch = symbolic.trim()
  if (head && !OID.test(head)) fail('failed')
  const token = createHash('sha256')
    .update(JSON.stringify([identity, head, branch, raw]))
    .digest('hex')
  const byName = new Map<string, Ref>()
  let upstream = ''
  for (const row of raw.split('\n')) {
    const [name, id, type, peeled, target, tracking, link] = row.split('\0')
    if (!name || link) continue
    const hash = type === 'commit' ? id : target === 'commit' ? peeled : ''
    if (!OID.test(hash)) continue
    const kind = name.startsWith('refs/heads/')
      ? 'local'
      : name.startsWith('refs/remotes/')
        ? 'remote'
        : 'tag'
    if (name === branch) upstream = tracking
    byName.set(name, { name: name.replace(/^refs\/(heads|remotes|tags)\//, ''), hash, kind })
  }
  return { head, branch, byName, upstream, token }
}

async function history(git: Git, state: Awaited<ReturnType<typeof snapshot>>, q: Query): Promise<Page> {
  const { head, branch, byName, upstream, token } = state
  const { scope, offset } = q
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset % SIZE !== 0 ||
    offset > 10000000 ||
    (offset > 0 && token !== q.token)
  )
    fail('stale')
  const tips: string[] = []
  if (scope === 'all') {
    if (head) tips.push(head)
    if (byName.size) tips.push('--branches', '--remotes', '--tags')
  } else if (scope === 'auto' || scope === 'head') {
    if (head) tips.push(head)
    const tracked = byName.get(upstream)
    if (scope === 'auto' && tracked && tracked.hash !== head) tips.push(tracked.hash)
  } else {
    const ref = byName.get(scope)
    if (!ref) fail('stale')
    tips.push(ref.hash)
  }
  const [raw, working] = await Promise.all([
    tips.length
      ? git([
          'log',
          '--topo-order',
          '--no-show-signature',
          '--no-notes',
          '--no-decorate',
          '--encoding=UTF-8',
          '-z',
          '--format=%H%x00%P%x00%an%x00%aI%x00%s',
          '--skip=' + offset,
          '-n',
          String(SIZE + 1),
          ...tips,
          '--',
        ])
      : '',
    offset === 0 ? status(git) : { files: [], count: 0 },
  ])
  const commits: Commit[] = []
  const fields = raw.split('\0')
  for (let i = 0; i < fields.length && fields[i]; i += 5) {
    const [hash, ancestry, author, date, title] = fields.slice(i, i + 5)
    const parents = ancestry ? ancestry.split(' ') : []
    if (!OID.test(hash) || !parents.every((p) => OID.test(p)) || title === undefined) fail('failed')
    commits.push({ hash, parents, author: clean(author, 96), date, title: clean(title, 420) })
  }
  // Keep current and upstream first even in a project with thousands of tags.
  const refs: Ref[] = []
  for (const name of new Set([branch, upstream, ...byName.keys()])) {
    const r = byName.get(name)
    if (r && r.name.length <= 180) refs.push(r)
    if (refs.length === 500) break
  }
  return {
    head,
    branch: clean(branch.replace(/^refs\/heads\//, ''), 180),
    token,
    scope,
    refs: offset ? [] : refs,
    refsLimited: byName.size > refs.length,
    changes: working.files,
    count: working.count,
    commits: commits.slice(0, SIZE),
    more: commits.length > SIZE,
  }
}
async function detail(git: Git, hash: string): Promise<Detail> {
  const raw = await git([
    'log',
    '-1',
    '--no-show-signature',
    '--no-notes',
    '--no-decorate',
    '--encoding=UTF-8',
    '--format=%H%x00%P%x00%B',
    hash,
    '--',
  ])
  const [id, ancestry, message] = raw.split('\0')
  if (id !== hash) fail('stale')
  const parent = ancestry.split(' ')[0]
  const args = parent && OID.test(parent) ? [parent, hash] : ['--root', hash]
  const diff = await git([
    'diff-tree',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
    '--no-commit-id',
    '--name-status',
    '-r',
    '-z',
    ...args,
    '--',
  ])
  return { message: clean(message.trim(), 12000), ...changes(diff, false) }
}
export default function activate(orca: OrcaWorkerApi) {
  async function read<T>(
    signal: AbortSignal,
    action: (git: Git, s: Awaited<ReturnType<typeof snapshot>>) => Promise<T>,
  ): Promise<Reply<T>> {
    try {
      const { id, path } = await focused(orca)
      const git = runner(path, signal)
      const state = await snapshot(git, JSON.stringify([id, path]))
      const data = await action(git, state)
      if ((await orca.host.call('workspace.readContext'))?.workspaceId !== id) fail('stale')
      if (Buffer.byteLength(JSON.stringify(data)) > 950000) fail('tooLarge')
      return { data }
    } catch (e) {
      return { error: e instanceof Failure ? e.kind : 'failed' }
    }
  }
  orca.panels.handle('timeline.page', (input: Query, { signal }) =>
    read(signal, (git, s) => history(git, s, input)),
  )
  orca.panels.handle('timeline.detail', (input: Selection, { signal }) =>
    read(signal, (git, s) => {
      if (input.token !== s.token || typeof input.hash !== 'string' || !OID.test(input.hash))
        fail('stale')
      return detail(git, input.hash)
    }),
  )
}
