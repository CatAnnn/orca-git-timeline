import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import activate from '../src/worker.ts'

// All names, addresses, file content and refs in this repository are synthetic.
export function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'timeline test 数据 '))
  const repo = join(root, 'demo'),
    empty = join(root, 'empty'),
    linked = join(root, 'linked')
  mkdirSync(repo)
  mkdirSync(empty)
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: join(root, 'none'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Demo',
    GIT_COMMITTER_NAME: 'Demo',
    GIT_AUTHOR_EMAIL: 'demo@example.invalid',
    GIT_COMMITTER_EMAIL: 'demo@example.invalid',
  }
  const git = (...args) =>
    execFileSync('git', ['-C', repo, ...args], {
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  git('init', '-b', 'main')
  git('-C', empty, 'init', '-b', 'new')
  function commit(file, msg, author = 'Sky') {
    writeFileSync(join(repo, file), msg)
    git('add', '--', file)
    git('commit', '-m', msg, '--author=' + author + ' <demo@example.invalid>')
  }
  commit('index.html', '创建地图视图')
  commit('theme.css', '调整夜间配色', 'River')
  git('switch', '-c', 'feature/map')
  commit('layer.ts', '添加图层切换', 'Mina')
  commit('zoom.ts', '限制地图缩放范围', 'Mina')
  git('switch', 'main')
  commit('search.ts', '保留最近的搜索记录', 'Jamie')
  git('merge', '--no-ff', 'feature/map', '-m', 'Merge feature/map into main')
  git('tag', '-a', 'v0.9', '-m', 'Preview release')
  git('worktree', 'add', '--detach', linked, 'HEAD')
  git('switch', '-c', 'fix/route')
  commit('route.ts', '修正路径绘制顺序', 'Riley')
  git('switch', 'main')
  git('merge', '--no-ff', 'fix/route', '-m', '合并路线绘制修复')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*')
  git('config', 'branch.main.remote', 'origin')
  git('config', 'branch.main.merge', 'refs/heads/main')
  commit('locale.ts', '补全中文提示文案', 'River')
  commit('marker.ts', '支持自定义标记颜色', 'Sky')
  writeFileSync(join(repo, 'theme.css'), 'body { color: red }')
  writeFileSync(join(repo, 'marker.ts'), '// new')
  git('add', 'marker.ts')
  writeFileSync(join(repo, 'notes.md'), 'Notes')
  const handlers = {}
  let path = repo
  const context = () => ({ workspaceId: path })
  activate({
    host: {
      call: async (key) => {
        if (key === 'workspace.readContext') return context()
        if (key === 'workspace.list') return { workspaces: [{ id: path, path, hostId: 'local' }] }
        throw Error(key)
      },
    },
    panels: {
      handle: (key, h) => {
        handlers[key] = h
      },
    },
  })
  const request = (key, input) => handlers[key](input, { signal: new AbortController().signal })
  return {
    repo,
    empty,
    linked,
    root,
    git,
    context,
    focus: (p) => {
      path = p
    },
    request,
    page: (scope = 'auto', offset = 0, token) => request('timeline.page', { scope, offset, token }),
    close: () => rmSync(root, { recursive: true, force: true }),
  }
}
