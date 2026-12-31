const fs = require('fs')

const { diffWithMeta } = require('./core')
const { colorize } = require('./colorize')

module.exports = function (argv) {
  const options = require('dreamopt')(
    [
      'Usage: json-diff [-vCjfoxnskKp] first.json second.json',
      '  <first.json>              Old file #var(file1) #required',
      '  <second.json>             New file #var(file2) #required',
      'General options:',
      '  -v, --verbose           Output progress info',
      '  -C, --[no-]color        Colored output',
      '  -j, --raw-json          Display raw JSON encoding of the diff #var(raw)',
      '  -f, --full              Include the equal sections of the document, not just the deltas #var(full)',
      '  --max-elisions COUNT    Max number of ...\'s to show in a row in "deltas" mode (before collapsing them) #var(maxElisions)',
      '  -o, --output-keys KEYS  Always print this comma separated keys, with their value, if they are part of an object with any diff #var(outputKeys)',
      '  -x, --exclude-keys KEYS  Exclude these comma separated keys from comparison on both files #var(excludeKeys)',
      '  -n, --output-new-only   Output only the updated and new key/value pairs (without marking them as such). If you need only the diffs from the old file, just exchange the first and second json. #var(outputNewOnly)',
      '  -s, --sort              Sort primitive values in arrays before comparing #var(sort)',
      '  -k, --keys-only         Compare only the keys, ignore the differences in values #var(keysOnly)',
      '  -K, --keep-unchanged-values  Instead of omitting values that are equal, output them as they are #var(keepUnchangedValues)',
      '  -p, --precision DECIMALS  Round all floating point numbers to this number of decimal places prior to comparison',
      '  -h, --help              Display this usage information',
      (v, o, syntax) => {
        const usage =
          syntax.toUsageString().trim() +
          '\n\n' +
          'Exit status:\n' +
          '  0 when equal, 1 when differences are found.\n' +
          '  Missing files and invalid JSON also exit 1 (check stderr); usage errors exit 10.\n' +
          '  Diff output goes to stdout; errors and --verbose diagnostics go to stderr.\n\n' +
          'Color:\n' +
          '  Plain in pipes unless -C/--color is set (-j is always plain).\n' +
          '  On a terminal, honors FORCE_COLOR, NO_COLOR and TERM=dumb.\n'
        if (argv && !Array.isArray(argv) && typeof argv.help === 'function') {
          return argv.help(usage, syntax)
        }
        process.stdout.write(usage)
        process.exit(0)
      }
    ],
    argv
  )

  options.outputKeys = options.outputKeys ? options.outputKeys.split(',') : []
  options.excludeKeys = options.excludeKeys ? options.excludeKeys.split(',') : []

  if (options.verbose) {
    process.stderr.write(`${JSON.stringify(options, null, 2)}\n`)
  }

  if (options.verbose) {
    process.stderr.write('Loading files...\n')
  }
  const data1 = fs.readFileSync(options.file1, 'utf8')
  const data2 = fs.readFileSync(options.file2, 'utf8')

  if (options.verbose) {
    process.stderr.write('Parsing old file...\n')
  }
  const json1 = JSON.parse(data1)

  if (options.verbose) {
    process.stderr.write('Parsing new file...\n')
  }
  const json2 = JSON.parse(data2)

  if (options.verbose) {
    process.stderr.write('Running diff...\n')
  }

  const { equal, result } = diffWithMeta(json1, json2, options)

  if (options.color == null && !process.stdout.isTTY) {
    options.color = false
  }

  process.exitCode = equal ? 0 : 1
  if (result !== undefined) {
    process.stdout.on('error', err => {
      if (err.code !== 'EPIPE') throw err
    })
    if (options.raw) {
      if (options.verbose) {
        process.stderr.write('Serializing JSON output...\n')
      }
      process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    } else {
      if (options.verbose) {
        process.stderr.write('Producing colored output...\n')
      }
      const colorizeOptions = {
        color: options.color,
        maxElisions: options.maxElisions
      }
      process.stdout.write(colorize(result, colorizeOptions))
    }
  } else if (options.verbose) {
    process.stderr.write('No diff\n')
  }
}
