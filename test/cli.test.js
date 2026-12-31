const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const cli = path.resolve(__dirname, '../bin/json-diff.js')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-diff-cli-'))
after(() => fs.rmSync(dir, { recursive: true, force: true }))

function files (a, b) {
  return [a, b].map((value, i) => {
    const file = path.join(dir, i + '.json')
    fs.writeFileSync(file, JSON.stringify(value))
    return file
  })
}

function run (args, status, env = {}, tty = false) {
  const prefix = tty ? ['-e', 'process.stdout.isTTY = true; require(process.argv[1])', '--'] : []
  const result = spawnSync(process.execPath, [...prefix, cli, ...args], {
    encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, env: { ...process.env, ...env }
  })
  if (result.error) throw result.error
  assert.equal(result.status, status, result.stderr)
  return result
}

test('exit status reflects equality independently of the output format', () => {
  const equal = files({ a: 1 }, { a: 1 })
  assert.equal(run(equal, 0).stdout, '')
  assert.match(run(['-v', ...equal], 0).stderr, /No diff\n$/)
  assert.equal(run(['--full', ...equal], 0).stdout, ' {\n   a: 1\n }\n')
  assert.equal(run(['--full', '--raw-json', ...equal], 0).stdout, '{\n  "a": 1\n}\n')
  const changed = files(1, 2)
  assert.equal(run(changed, 1).stdout, '-1\n+2\n')
  assert.deepEqual(JSON.parse(run(['--raw-json', ...changed], 1).stdout), { __old: 1, __new: 2 })
})

test('new-only prints falsy values and ignores object deletions', () => {
  for (const value of [0, false, '', null]) {
    const args = ['--output-new-only', ...files(1, value)]
    assert.equal(run(args, 1).stdout, ' ' + JSON.stringify(value) + '\n')
    assert.equal(run(['-j', ...args], 1).stdout, JSON.stringify(value) + '\n')
  }
  assert.equal(run(['-n', ...files({ a: 1 }, {})], 0).stdout, '')
})

const large = 'x'.repeat(1024 * 1024 + 1)
test('piped JSON drains completely', () => {
  const expected = JSON.stringify({ __old: 1, __new: large }, null, 2) + '\n'
  const { stdout } = run(['-j', ...files(1, large)], 1)
  assert.equal(Buffer.byteLength(stdout), Buffer.byteLength(expected))
  assert.equal(stdout, expected)
})

test('a reader closing early leaves no broken-pipe stack trace', async () => {
  const child = spawn(process.execPath, [cli, '-j', ...files(1, large)])
  let errors = ''
  child.stderr.on('data', chunk => { errors += chunk })
  child.stdout.once('data', () => child.stdout.destroy())
  const [code] = await once(child, 'close')
  assert.equal(errors, '')
  assert.equal(code, 1)
})

test('explicit color wins, pipes default to plain, TTYs honor the environment', () => {
  const args = files(1, 2)
  const plain = '-1\n+2\n'
  const ansi = '\u001b[31m-1\u001b[39m\n\u001b[32m+2\u001b[39m\n'
  const env = { NO_COLOR: undefined, FORCE_COLOR: undefined, TERM: 'xterm' }
  for (const flag of ['-C', '--color']) {
    assert.equal(run([flag, ...args], 1, { NO_COLOR: '1', FORCE_COLOR: '0' }).stdout, ansi)
  }
  assert.equal(run(['--no-color', ...args], 1, { FORCE_COLOR: '1' }, true).stdout, plain)
  assert.equal(run(args, 1, { FORCE_COLOR: '1' }).stdout, plain)
  assert.equal(run(args, 1, env, true).stdout, ansi)
  for (const override of [{ FORCE_COLOR: '0' }, { NO_COLOR: '1' }, { TERM: 'dumb' }]) {
    assert.equal(run(args, 1, { ...env, ...override }, true).stdout, plain)
  }
})

test('missing files and invalid JSON fail with diagnostics', () => {
  const [a, b] = files(1, 2)
  fs.unlinkSync(a)
  assert.match(run([a, b], 1).stderr, /ENOENT/)
  fs.writeFileSync(a, '{')
  assert.match(run([a, b], 1).stderr, /SyntaxError/)
})

test('--help exits 0 and documents exit status and color rules', () => {
  for (const flag of ['-h', '--help']) {
    const { stdout, stderr } = run([flag], 0)
    assert.equal(stderr, '')
    assert.match(stdout, /Usage: json-diff/)
    assert.match(stdout, /Exit status:[\s\S]*0 when equal, 1 when differences are found\.[\s\S]*usage errors exit 10\./)
    assert.match(stdout, /Color:[\s\S]*FORCE_COLOR, NO_COLOR and TERM=dumb/)
  }
})

test('lib/cli preserves custom dreamopt help hooks', () => {
  const libCli = path.resolve(__dirname, '../lib/cli.js')
  const script = [
    'const cli = require(process.argv[1])',
    'cli({ argv: ["--help"], help (text) {',
    '  process.stdout.write(text)',
    '  process.exit(41)',
    '} })'
  ].join('\n')
  const result = spawnSync(process.execPath, ['-e', script, libCli], { encoding: 'utf8' })
  if (result.error) throw result.error
  assert.equal(result.status, 41, result.stderr)
  assert.equal(result.stderr, '')
  assert.match(result.stdout, /Exit status:[\s\S]*Color:/)
})
