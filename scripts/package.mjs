import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const { id, version } = JSON.parse(readFileSync('orca-plugin.json', 'utf8'))
if (id !== 'git-timeline' || !/^\d+\.\d+\.\d+$/.test(version))
  throw Error('Expected a stable Git Timeline release')
const folder = resolve('dist', id + '-' + version)
const files = [
  'README.md',
  'orca-plugin.json',
  'src/panel.ts',
  'src/styles.ts',
  'src/graph.ts',
  'src/protocol.ts',
  'src/worker.ts',
]
mkdirSync(join(folder, 'src'), { recursive: true })
for (const file of readdirSync(folder, { recursive: true })) {
  if (file !== 'src' && !files.includes(file.replaceAll('\\', '/')))
    throw Error('Unexpected staging file: ' + file)
}
for (const file of files) copyFileSync(file, join(folder, file))
const archive = folder + '.zip'
// bsdtar (Windows, macOS and libarchive builds) chooses ZIP by extension.
execFileSync('tar', ['-a', '-cf', archive, ...files], { cwd: folder })
const zip = readFileSync(archive)
if (zip.toString('ascii', 0, 2) !== 'PK') throw Error('Use bsdtar with ZIP support')
for (const file of files) {
  const content = execFileSync('tar', ['-xOf', archive, file])
  if (!content.equals(readFileSync(file))) throw Error('Archive mismatch: ' + file)
}
console.log(folder, archive, createHash('sha256').update(zip).digest('hex'))
