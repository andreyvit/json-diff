const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { diff, diffString } = require('../lib/index')

const root = path.resolve(__dirname, '..')
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n')
const cli = path.join(root, 'bin/json-diff.js')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-diff-readme-'))
after(() => fs.rmSync(dir, { recursive: true, force: true }))
fs.mkdirSync(path.join(dir, 'node_modules'))
fs.symlinkSync(root, path.join(dir, 'node_modules', 'json-diff'), 'junction')

function extractFences (markdown, lang) {
  const blocks = []
  const re = new RegExp('^```' + lang + '\\n([\\s\\S]*?)^```$', 'gm')
  for (const match of markdown.matchAll(re)) {
    blocks.push(match[1].replace(/\n$/, ''))
  }
  return blocks
}

function githubSlug (heading) {
  return heading
    .replace(/<[^>]+>/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
}

test('README hero diff block matches real diffString output', () => {
  const diffBlocks = extractFences(readme, 'diff')
  assert.equal(diffBlocks.length, 1)

  const before = {
    name: 'billing-api',
    port: 3000,
    debug: true,
    retries: 2,
    routes: ['/health', '/v1/invoices']
  }
  const afterObj = {
    name: 'billing-api',
    port: 8080,
    retries: 2,
    tls: true,
    routes: ['/health', '/v2/invoices']
  }

  assert.equal(diffBlocks[0] + '\n', diffString(before, afterObj, { color: false }))
})

test('README JavaScript snippets execute and match their documented output', () => {
  const jsBlocks = extractFences(readme, 'js')
  assert.equal(jsBlocks.length, 2)

  const snippetEnv = { ...process.env, FORCE_COLOR: '0' }
  delete snippetEnv.NO_COLOR

  jsBlocks.forEach((source, index) => {
    const isEsm = /^\s*import\s+/m.test(source)
    const ext = isEsm ? '.mjs' : '.cjs'
    const file = path.join(dir, `snippet-${index}${ext}`)
    fs.writeFileSync(file, source + '\n')

    const expectedLines = source
      .split('\n')
      .filter(line => line.startsWith('// '))
      .map(line => line.slice(3))
    assert.ok(expectedLines.length > 0, `snippet ${index} must document expected output`)

    const result = spawnSync(process.execPath, [file], { encoding: 'utf8', env: snippetEnv })
    if (result.error) throw result.error
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stderr, '')

    const actualLines = result.stdout
      .replace(/\r\n/g, '\n')
      .split('\n')
      .filter(line => line !== '')
    assert.deepEqual(actualLines, expectedLines)
  })
})

test('README --help block matches live CLI --help output', () => {
  const helpBlocks = extractFences(readme, 'text')
  assert.equal(helpBlocks.length, 1)

  const result = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  assert.equal(helpBlocks[0], result.stdout.replace(/\r\n/g, '\n').trimEnd())
})

test('README raw diff examples match diff() output', () => {
  const shBlocks = extractFences(readme, 'sh')
  const rawBlock = shBlocks.find(block => block.includes('--raw-json'))
  assert.ok(rawBlock, 'expected raw diff sh example block in README')

  const lines = rawBlock.split('\n')
  let checked = 0
  for (let i = 0; i < lines.length; i += 2) {
    const cmd = lines[i]
    const expectedLine = lines[i + 1]
    const match = cmd.match(/^json-diff\s+(?:(--full)\s+)?--raw-json\s+<\(echo '(.+)'\)\s+<\(echo '(.+)'\)$/)
    assert.ok(match, `unexpected raw diff command format: ${cmd}`)
    assert.ok(expectedLine && expectedLine.startsWith('# '), `missing expected output comment after: ${cmd}`)

    const options = match[1] ? { full: true } : {}
    const a = JSON.parse(match[2])
    const b = JSON.parse(match[3])
    const expected = JSON.parse(expectedLine.slice(2))
    assert.deepEqual(diff(a, b, options), expected)
    checked++
  }
  assert.equal(checked, 3)
})

test('README anchors resolve to headings and SVG marks use pure paths', () => {
  const slugs = new Set()
  const counts = new Map()
  const withoutFences = readme.replace(/^```[\s\S]*?^```$/gm, '')

  for (const match of withoutFences.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const base = githubSlug(match[1])
    const count = counts.get(base) || 0
    counts.set(base, count + 1)
    slugs.add(count === 0 ? base : `${base}-${count}`)
  }

  const anchors = [...withoutFences.matchAll(/\]\(#([^)]+)\)/g)].map(m => m[1])
  assert.ok(anchors.length >= 3, 'expected jump links in README')
  for (const anchor of anchors) {
    assert.ok(slugs.has(anchor), `broken README anchor: #${anchor}`)
  }

  assert.ok(!readme.includes('\u2014'), 'README must not contain em dashes')
  assert.ok(!readme.includes('screenshot.png'), 'README must not reference screenshot.png')

  for (const name of ['doc/mark-light.svg', 'doc/mark-dark.svg']) {
    const svg = fs.readFileSync(path.join(root, name), 'utf8')
    const tags = [...svg.matchAll(/<([a-zA-Z][\w:-]*)\b/g)].map(m => m[1].toLowerCase())
    assert.equal(tags[0], 'svg', `${name} must start with <svg>`)
    assert.ok(tags.includes('path'), `${name} must contain <path> elements`)
    assert.ok(
      tags.every(tag => tag === 'svg' || tag === 'path'),
      `${name} must contain only <svg> and <path> elements, found: ${tags.join(', ')}`
    )
  }
})
