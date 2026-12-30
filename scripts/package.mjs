import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const { id, version, publisher, license, cover, screenshots } = JSON.parse(readFileSync('orca-plugin.json', 'utf8'))
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
if (id !== 'git-timeline' || !/^\d+\.\d+\.\d+$/.test(version))
  throw Error('Expected a stable Git Timeline release')
if (publisher !== 'catannn' || license !== 'MIT' || pkg.license !== license ||
    lock.packages[''].license !== license || pkg.version !== version ||
    lock.version !== version || lock.packages[''].version !== version)
  throw Error('Inconsistent publisher, version or license')
const folder = resolve('dist', id + '-' + version)
const images = ['images/cover.png', 'images/light.png', 'images/dark.png']
const media = [cover, ...screenshots]
if (media.length !== images.length ||
    media.some((item, i) => item.path !== images[i] || !item.alt?.trim()))
  throw Error('Expected the release cover and screenshots with alt text')
const files = [
  ...images,
  'LICENSE',
  'README.md',
  'orca-plugin.json',
  'src/panel.ts',
  'src/styles.ts',
  'src/graph.ts',
  'src/protocol.ts',
  'src/worker.ts',
]
for (const dir of ['src', 'images']) mkdirSync(join(folder, dir), { recursive: true })
for (const file of readdirSync(folder, { recursive: true })) {
  if (file !== 'src' && file !== 'images' && !files.includes(file.replaceAll('\\', '/')))
    throw Error('Unexpected staging file: ' + file)
}
for (const file of files) copyFileSync(file, join(folder, file))
const archive = folder + '.zip'
// bsdtar (Windows, macOS and libarchive builds) chooses ZIP by extension.
execFileSync('tar', ['-a', '-cf', archive, ...files], { cwd: folder })
const zip = readFileSync(archive)
if (zip.toString('ascii', 0, 2) !== 'PK') throw Error('Use bsdtar with ZIP support')
for (const file of files) {
  const content = execFileSync('tar', ['-xOf', archive, file], { maxBuffer: 2 * 1024 * 1024 })
  if (!content.equals(readFileSync(file))) throw Error('Archive mismatch: ' + file)
}
const digest = createHash('sha256').update(zip).digest('hex')
writeFileSync(resolve('dist', 'SHA256SUMS'), digest + '  ' + basename(archive) + '\n')
console.log(folder, archive, digest)
