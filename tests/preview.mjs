import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
import { fixture } from './fixture.mjs'

const f = fixture()
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true })
  const p = await browser.newPage({
    viewport: { width: 354, height: 540 },
    deviceScaleFactor: 1.5,
    offline: true,
  })
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  await p.exposeFunction('request', f.request)
  await p.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html class="light"><body><script type="module" src="/panel.ts"></script></body></html>',
      })
    if (!['/panel.ts', '/graph.ts', '/styles.ts'].includes(path)) return route.abort()
    const body = stripTypeScriptTypes(readFileSync('src' + path, 'utf8'))
    return route.fulfill({ contentType: 'text/javascript', body })
  })
  await p.addInitScript(() => {
    window.orca = {
      plugin: { request: window.request },
      on: (k, fn) => {
        window.switchContext = fn
      },
    }
  })
  await p.goto('https://preview.invalid/')
  await p.waitForSelector('.commit')
  mkdirSync('preview', { recursive: true })
  async function shot(name) {
    await p.mouse.move(0, 0)
    assert.equal(
      await p.evaluate(() =>
        [document.body, ...document.querySelectorAll('.bar,.commit,#list,.files,#detail')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      ),
      true,
    )
    await p.screenshot({ path: 'preview/' + name + '.png' })
  }
  await shot('light')
  await p.setViewportSize({ width: 260, height: 515 })
  await p.evaluate(() => (document.documentElement.className = 'dark'))
  await shot('dark-narrow')
  await p.locator('.commit').nth(2).click()
  await p.waitForSelector('#detail .file')
  await shot('merge')
  await p.click('button[title="复制完整哈希"]')
  await p.waitForSelector('#detail input,#detail .icon-check')
  await p.keyboard.press('Escape')
  await p.click('button[title="更改"]')
  await p.click('button[title="时间线"]')
  assert.equal(await p.locator('#list').isVisible(), false)
  await p.click('button[title="时间线"]')
  await p.click('.lang')
  await p.selectOption('select', 'refs/heads/feature/map')
  await p.waitForSelector('.commit')
  assert.equal(await p.locator('.commit').count(), 4)
  await p.click('button[title="Locate HEAD"]')
  await p.waitForSelector('#detail .file')
  assert.equal(await p.locator('#detail .hash').textContent(), f.git('rev-parse', 'HEAD'))
  f.focus(f.empty)
  await p.evaluate(() => window.switchContext({ context: { workspaceId: 'new' } }))
  await p.getByText('No commits in this scope.').waitFor()
  f.focus(f.repo)
  for (let i = 0; i < 80; i++) writeFileSync(join(f.repo, 'sample-' + i + '.txt'), 'demo')
  f.git('commit', '--allow-empty', '-m', '<img src=x onerror=alert(1)>')
  await p.evaluate(() => window.switchContext({ context: { workspaceId: 'demo' } }))
  await p.waitForSelector('.commit')
  assert.equal(await p.locator('img').count(), 0)
  assert.match(await p.locator('.subject').first().textContent(), /^<img/)
  await p.click('button[title="Changes"]')
  assert.ok((await p.locator('#list').boundingBox()).height > 230)
  const tree = f.git('rev-parse', 'HEAD^{tree}')
  const tips = Array.from({ length: 10 }, (_, i) =>
    f.git('commit-tree', tree, '-p', 'HEAD^', '-m', 'Parallel track ' + i),
  )
  const merge = f.git(
    'commit-tree',
    tree,
    ...tips.flatMap((id) => ['-p', id]),
    '-m',
    'Join ten development branches',
  )
  f.git('update-ref', 'refs/heads/feature/extra-long-branch-name-for-preview', merge)
  f.git('symbolic-ref', 'HEAD', 'refs/heads/feature/extra-long-branch-name-for-preview')
  await p.setViewportSize({ width: 216, height: 480 })
  await p.evaluate(() => window.switchContext({ context: { workspaceId: 'demo', branch: 'feature' } }))
  await p.waitForSelector('.commit')
  await shot('stress')
  assert.deepEqual(errors, [])
  console.log(
    'Preview passed (offline): themes, width, details, copy or manual selection, folds, language, branch, HEAD, workspace change, HTML safety, 80+ changes',
  )
} finally {
  await browser?.close()
  f.close()
}
