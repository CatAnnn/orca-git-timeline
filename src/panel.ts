import type { Commit, Detail, FileChange, Page, Problem, Ref } from './protocol.ts'
import { Graph, type Row } from './graph.ts'
import { css } from './styles.ts'

const icons = {
  arrow: 'M5 9l7 7 7-7',
  branch: 'M6 3v12m0 0c7 0 12-2 12-7M6 15a3 3 0 1 0 .01 0M18 2a3 3 0 1 0 .01 0',
  target: 'M12 2a10 10 0 1 0 .01 0M12 6a6 6 0 1 0 .01 0M12 11a1 1 0 1 0 .01 0',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  copy: 'M9 8h11v13H9zM5 16H3V3h11v2',
  close: 'M5 5l14 14M19 5L5 19',
  check: 'M4 12l5 5L20 6',
  remote: 'M6 19h12a5 5 0 0 0 0-10 7 7 0 0 0-13.5 2A4 4 0 0 0 6 19Z',
  tag: 'M3 3h9l9 9-9 9-9-9zM8 7a1 1 0 1 0 .01 0',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5',
}
type Icon = keyof typeof icons
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, number | string>) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
  return e
}
function icon(name: Icon, n = 16) {
  const s = svg('svg', {
    width: n,
    height: n,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.7,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  })
  s.append(svg('path', { d: icons[name] }))
  s.classList.add('icon-' + name)
  return s
}
function button(cls: string, title: string, click: () => void, symbol?: Icon) {
  const e = el('button', cls)
  e.title = title
  e.setAttribute('aria-label', title)
  e.onclick = click
  if (symbol) e.append(icon(symbol))
  return e
}
let en = false
const t = (zh: string, english: string) => (en ? english : zh)
function problem(code: Problem) {
  return {
    workspace: t('请先在 Orca 中选择本地工作区。', 'Select a local workspace in Orca.'),
    remote: t('只支持本机工作区，无法读取远程或网络路径。', 'Only local workspaces are supported.'),
    repository: t('当前文件夹不在 Git 工作区内。', 'This folder is outside a Git worktree.'),
    missingGit: t('未找到 Git，请检查 Orca 的 PATH。', 'Git was not found on the Orca PATH.'),
    tooLarge: t('数据超出读取上限，请缩小范围。', 'Data exceeds the read limit. Narrow the scope.'),
    failed: t(
      '无法读取，请检查仓库访问权限和 Git 版本后刷新。',
      'Check repository access and Git version, then refresh.',
    ),
    stale: t('工作区或引用已变化，请刷新。', 'Workspace or refs changed. Refresh to continue.'),
    timeout: t('读取超时，请重试。', 'Read timed out. Try again.'),
  }[code]
}
function hint(text: string) {
  return el('div', 'hint', text)
}
function date(c: Commit) {
  return new Date(c.date).toLocaleString(en ? 'en-GB' : 'zh-CN')
}
function files(parent: HTMLElement, items: FileChange[], count: number) {
  for (const f of items) {
    const split = f.path.lastIndexOf('/')
    const file = el('div', 'file')
    file.title = f.status + '  ' + f.path
    const color = /[A?]/.test(f.status) ? 'add' : /[DU]/.test(f.status) ? 'del' : ''
    file.append(
      icon('file', 13),
      el('span', 'filename cut', f.path.slice(split + 1)),
      el('span', 'dir cut', f.path.slice(0, Math.max(0, split))),
      el('span', 'status ' + color, f.status),
    )
    parent.append(file)
  }
  if (count > items.length) parent.append(hint(t('仅显示前 300 项', 'First 300 files shown')))
}
const colors = ['var(--blue)', 'var(--orange)', '#e09600', '#db3687', '#13a18b', '#935be4', '#499a34']
function track(row: Row, c: Commit, head: boolean) {
  const x = (i: number) => 11 + 12 * i
  const width = x(row.width - 1) + 11
  const chart = svg('svg', {
    width,
    height: 22,
    viewBox: '0 0 ' + width + ' 22',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  })
  chart.classList.add('graph')
  chart.style.width = 'calc(' + width + ' * var(--unit, 1px))'
  widest = Math.max(widest, width)
  const line = (d: string, color: number) =>
    chart.append(
      svg('path', { d, stroke: colors[color % colors.length], fill: 'none', 'stroke-width': 1.25 }),
    )
  for (const e of row.incoming) line('M' + x(e.from) + ' 0V11', e.color)
  for (const e of row.outgoing) {
    const a = x(e.from),
      b = x(e.to)
    line('M' + a + ' 11' + (a === b ? 'V22' : 'C' + a + ' 18 ' + b + ' 15 ' + b + ' 22'), e.color)
  }
  const color = colors[row.color % colors.length],
    cx = x(row.column)
  const circle = (r: number, fill: string, stroke: string = 'none', sw = 0) =>
    chart.append(svg('circle', { cx, cy: 11, r, fill, stroke, 'stroke-width': sw }))
  circle(head ? 7 : 5.6, 'var(--bg)')
  if (head) circle(5, 'var(--bg)', color, 2)
  else if (c.parents.length > 1) {
    circle(4.3, 'var(--bg)', color, 1.4)
    circle(2, color)
  } else circle(4, color)
  return chart
}
function pill(ref: Ref, mini = false) {
  const badge = el('span', 'pill ' + ref.kind + (mini ? ' mini' : ''))
  badge.title = ref.name
  badge.append(icon(ref.kind === 'local' ? 'target' : ref.kind, 14), el('span', 'cut', ref.name))
  return badge
}

const top = el('header', 'bar top'),
  changesBar = el('div', 'bar'),
  changes = el('div', 'files')
const timeline = el('div', 'bar timeline'),
  list = el('main'),
  details = el('section')
list.id = 'list'
details.id = 'detail'
document.head.append(el('style', '', css))
document.body.replaceChildren(top, changesBar, changes, timeline, list, details)

let page: Page | undefined, selected: Commit | undefined, detail: Detail | undefined
let error: Problem | undefined, detailError: Problem | undefined
let expanded = true,
  showFiles = true,
  busy = false,
  scope = 'auto'
let generation = 0,
  detailId = 0,
  controller: AbortController | undefined
let graph = new Graph()
let widest = 0
function fitTracks() {
  const scale = Math.min(1, (Math.max(1, list.clientWidth) * 0.32) / Math.max(1, widest))
  list.style.setProperty('--unit', scale + 'px')
  list.style.setProperty('--scale', String(scale))
}
new ResizeObserver(fitTracks).observe(list)
const badges = new Map<string, Ref[]>()
function fold(label: string, open: boolean, action: () => void) {
  const b = button('fold', label, action, 'arrow')
  b.setAttribute('aria-expanded', String(open))
  b.append(el('span', 'cut', label))
  return b
}
function toolbar() {
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  const branch = page ? page.branch || 'HEAD · ' + page.head.slice(0, 8) : t('当前工作区', 'Workspace')
  const name = el('span', 'cut fill', branch)
  name.title = branch + (page?.head ? '\nHEAD ' + page.head : '')
  const language = button('lang', en ? '切换到中文' : 'Switch to English', () => {
    en = !en
    render()
  })
  language.textContent = en ? '中文' : 'EN'
  top.replaceChildren(icon('branch'), name, language)
  const filesButton = fold(t('更改', 'Changes'), showFiles, () => {
    showFiles = !showFiles
    toolbar()
  })
  filesButton.append(el('span', 'count', String(page?.count ?? 0)))
  changesBar.replaceChildren(filesButton)
  changesBar.hidden = !page
  changes.hidden = !page || !showFiles
  const historyButton = fold(t('时间线', 'Timeline'), expanded, () => {
    expanded = !expanded
    toolbar()
  })
  const label = el('label', 'scope')
  const select = el('select')
  select.setAttribute('aria-label', t('历史范围', 'History scope'))
  const add = (value: string, text: string, target: HTMLElement = select) => {
    const o = el('option', '', text)
    o.value = value
    o.selected = value === scope
    target.append(o)
  }
  add('auto', t('自动', 'Auto'))
  add('head', t('当前分支', 'Current branch'))
  add('all', t('全部引用', 'All refs'))
  for (const kind of ['local', 'remote', 'tag'] as const) {
    const group = el('optgroup')
    group.label =
      kind === 'local' ? t('本地', 'Local') : kind === 'remote' ? t('远端', 'Remote') : t('标签', 'Tags')
    for (const ref of page?.refs ?? [])
      if (ref.kind === kind)
        add(
          'refs/' + { local: 'heads', remote: 'remotes', tag: 'tags' }[kind] + '/' + ref.name,
          ref.name,
          group,
        )
    if (group.children.length) select.append(group)
  }
  select.disabled = busy
  select.onchange = () => {
    scope = select.value
    expanded = true
    void load()
  }
  const value = select.selectedOptions[0]?.textContent || scope
  label.title = scope === 'auto' ? t('自动 · HEAD 和上游', 'Auto · HEAD and upstream') : value
  label.append(icon('branch', 14), el('span', 'cut', value), select)
  const locate = button(
    'tool',
    t('定位当前提交', 'Locate HEAD'),
    () => {
      expanded = true
      const c = page?.commits.find((c) => c.hash === page?.head)
      if (c) {
        toolbar()
        choose(c)
        list.querySelector('.chosen')?.scrollIntoView({ block: 'center' })
      } else {
        scope = 'head'
        void load(false, true)
      }
    },
    'target',
  )
  locate.disabled = !page?.head || busy
  const refresh = button(
    'tool',
    t('刷新', 'Refresh'),
    () => {
      void load()
    },
    'refresh',
  )
  refresh.disabled = busy
  timeline.replaceChildren(historyButton, label, locate, refresh)
  list.hidden = !expanded
  details.hidden = !expanded || !selected
}
function appendRows(commits: Commit[]) {
  const fragment = document.createDocumentFragment()
  for (const c of commits) {
    const head = c.hash === page?.head
    const refs = badges.get(c.hash) ?? []
    const labels = head
      ? [
          { hash: c.hash, kind: 'local' as const, name: page?.branch || 'HEAD' },
          ...refs.filter((r) => r.kind !== 'local' || r.name !== page?.branch),
        ]
      : refs
    const row = graph.step(c, head ? 0 : refs.some((r) => r.kind === 'remote') ? 1 : undefined)
    const tip = [
      c.title,
      c.author + ' · ' + date(c),
      c.hash,
      head ? 'HEAD' : '',
      ...refs.map((r) => r.name),
    ]
      .filter(Boolean)
      .join('\n')
    const b = button('commit' + (selected === c ? ' chosen' : ''), tip, () =>
      selected === c ? closeDetail() : choose(c),
    )
    b.dataset.hash = c.hash
    b.append(
      track(row, c, head),
      el('span', 'subject cut', c.title || c.hash.slice(0, 8)),
      el('span', 'author cut', c.author),
    )
    if (labels.length) {
      const group = el('span', 'refs')
      group.append(pill(labels[0]))
      if (labels[1]) group.append(pill(labels[1], true))
      b.append(group)
    }
    fragment.append(b)
  }
  list.append(fragment)
  fitTracks()
}
function footer() {
  list.querySelector('.footer')?.remove()
  const box = el('div', 'footer')
  if (busy) box.append(hint(t('正在读取 Git…', 'Reading Git…')))
  else if (error) box.append(hint(problem(error)))
  else if (page) {
    if (!page.commits.length) box.append(hint(t('此范围还没有提交。', 'No commits in this scope.')))
    if (page.more) {
      const more = button('more', t('加载更多', 'Load more'), () => {
        void load(true)
      })
      more.textContent = more.title
      box.append(more)
    }
    if (page.refsLimited) box.append(hint(t('仅列出部分引用', 'Some refs omitted')))
  }
  list.append(box)
}
function render() {
  toolbar()
  changes.replaceChildren()
  list.replaceChildren()
  graph = new Graph()
  widest = 0
  badges.clear()
  if (page) {
    if (!page.count) changes.append(hint(t('工作区干净', 'Working tree clean')))
    else files(changes, page.changes, page.count)
    for (const ref of page.refs) {
      const refs = badges.get(ref.hash) ?? []
      refs.push(ref)
      badges.set(ref.hash, refs)
    }
    appendRows(page.commits)
  }
  footer()
  renderDetail()
}
function closeDetail() {
  detailId++
  selected = undefined
  detail = undefined
  detailError = undefined
  list.querySelector('.chosen')?.classList.remove('chosen')
  details.hidden = true
  details.replaceChildren()
}
function renderDetail() {
  details.replaceChildren()
  details.hidden = !selected || !expanded
  if (!selected) return
  const c = selected
  const bar = el('div', 'bar')
  const hash = el('span', 'hash cut', c.hash)
  hash.title = c.hash
  const copy = button(
    'tool',
    t('复制完整哈希', 'Copy full hash'),
    async () => {
      try {
        await navigator.clipboard.writeText(c.hash)
        copy.replaceChildren(icon('check'))
      } catch {
        if (selected !== c) return
        let input = details.querySelector('input')
        if (!input) {
          input = el('input', 'manual')
          input.value = c.hash
          input.readOnly = true
          bar.after(hint(t('请按 Ctrl/Cmd+C 复制', 'Press Ctrl/Cmd+C to copy')), input)
        }
        input.focus()
        input.select()
      }
    },
    'copy',
  )
  bar.append(hash, copy, button('tool', t('关闭详情', 'Close details'), closeDetail, 'close'))
  details.append(
    bar,
    el('div', 'meta', c.author + ' · ' + date(c)),
    el('div', 'message', detail?.message || c.title),
  )
  const refs = el('div', 'labels')
  if (c.hash === page?.head) refs.append(el('strong', '', 'HEAD'))
  for (const ref of badges.get(c.hash) ?? []) refs.append(pill(ref))
  if (refs.children.length) details.append(refs)
  if (c.parents.length)
    details.append(
      el('div', 'meta', t('父提交 ', 'Parents ') + c.parents.map((p) => p.slice(0, 8)).join(' · ')),
    )
  if (detail) {
    details.append(
      el(
        'div',
        'meta',
        t('变更文件', 'Changed files') +
          ' · ' +
          detail.count +
          (c.parents.length > 1 ? t('（相对第一父提交）', ' (first parent)') : ''),
      ),
    )
    files(details, detail.files, detail.count)
  } else details.append(hint(detailError ? problem(detailError) : t('正在读取…', 'Loading…')))
}
async function choose(c: Commit) {
  closeDetail()
  selected = c
  const id = detailId
  list.querySelector('[data-hash="' + c.hash + '"]')?.classList.add('chosen')
  renderDetail()
  details.scrollTop = 0
  try {
    const result = await orca.plugin.request(
      'timeline.detail',
      { token: page!.token, hash: c.hash },
      { timeoutMs: 25000 },
    )
    if (id !== detailId) return
    if ('error' in result) detailError = result.error
    else detail = result.data
  } catch {
    if (id !== detailId) return
    detailError = 'failed'
  }
  renderDetail()
}
async function load(more = false, locate = false) {
  const id = ++generation
  controller?.abort()
  controller = new AbortController()
  busy = true
  error = undefined
  if (!more) {
    closeDetail()
    page = undefined
    render()
    list.scrollTop = 0
  } else {
    toolbar()
    footer()
  }
  try {
    const result = await orca.plugin.request(
      'timeline.page',
      { scope, offset: page?.commits.length ?? 0, ...(page ? { token: page.token } : {}) },
      { signal: controller.signal, timeoutMs: 30000 },
    )
    if (id !== generation) return
    busy = false
    if ('error' in result) {
      error = result.error
      if (error === 'stale' && !more && scope !== 'auto') {
        scope = 'auto'
        return load()
      }
    } else if (more && page) {
      page.more = result.data.more
      page.commits.push(...result.data.commits)
      list.querySelector('.footer')?.remove()
      appendRows(result.data.commits)
    } else page = result.data
  } catch {
    if (id !== generation) return
    busy = false
    error = 'failed'
  }
  if (more) {
    toolbar()
    footer()
  } else render()
  if (locate && page?.commits[0]) void choose(page.commits[0])
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDetail()
})
let active: string | undefined
orca.on('workspace.changed', ({ context }) => {
  const key = JSON.stringify([context?.workspaceId, context?.branch])
  if (active === key) return
  active = key
  scope = 'auto'
  void load()
})
render()
// A new subscription replays the current context. Fall back if delivery is delayed.
setTimeout(() => {
  if (active === undefined && !generation) void load()
}, 300)
