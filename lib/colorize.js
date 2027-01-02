const { extendedTypeOf, renderKeys } = require('./util')

const Theme = {
  ' ': s => s,
  '+': s => `\u001b[32m${s}\u001b[39m`,
  '-': s => `\u001b[31m${s}\u001b[39m`
}

function defaultColor () {
  try {
    const runtime = globalThis.process
    if (!runtime) return false
    const env = runtime.env || {}
    if (env.FORCE_COLOR !== undefined) return env.FORCE_COLOR !== '0'
    if (env.NO_COLOR != null && env.NO_COLOR !== '') return false
    if (env.TERM === 'dumb') return false
    return Boolean(runtime.stdout && runtime.stdout.isTTY)
  } catch (err) {
    // Sandboxed runtimes may deny access to environment variables.
    return false
  }
}

const subcolorizeToCallback = function (options, key, diff, output, color, indent) {
  let subvalue
  const prefix = key ? `${key}: ` : ''
  const subindent = indent + '  '

  const outputElisions = (n) => {
    const maxElisions = options.maxElisions === undefined ? Infinity : options.maxElisions
    if (options.renderElision) {
      const lines = options.renderElision(n, maxElisions)
      for (const line of typeof lines === 'string' ? [lines] : lines) {
        output(' ', subindent + line)
      }
    } else if (n < maxElisions) {
      for (let i = 0; i < n; i++) {
        output(' ', subindent + '...')
      }
    } else {
      output(' ', subindent + `... (${n} entries)`)
    }
  }

  switch (extendedTypeOf(diff)) {
    case 'object':
      if (('__old' in diff) && ('__new' in diff) && (Object.keys(diff).length === 2)) {
        subcolorizeToCallback(options, key, diff.__old, output, '-', indent)
        return subcolorizeToCallback(options, key, diff.__new, output, '+', indent)
      } else {
        output(color, `${indent}${prefix}{`)
        let elisionCount = 0
        for (const subkey of diff[renderKeys] || Object.keys(diff)) {
          if (!Object.hasOwn(diff, subkey)) {
            elisionCount++
            continue
          }
          if (elisionCount) outputElisions(elisionCount)
          elisionCount = 0
          let m
          subvalue = diff[subkey]
          if ((m = subkey.match(/^(.*)__deleted$/))) {
            subcolorizeToCallback(options, m[1], subvalue, output, '-', subindent)
          } else if ((m = subkey.match(/^(.*)__added$/))) {
            subcolorizeToCallback(options, m[1], subvalue, output, '+', subindent)
          } else {
            subcolorizeToCallback(options, subkey, subvalue, output, color, subindent)
          }
        }
        if (elisionCount) outputElisions(elisionCount)
        return output(color, `${indent}}`)
      }

    case 'array': {
      output(color, `${indent}${prefix}[`)

      let looksLikeDiff = true
      for (const item of diff) {
        if ((extendedTypeOf(item) !== 'array') || !((item.length === 2) || ((item.length === 1) && (item[0] === ' '))) || !(typeof (item[0]) === 'string') || (item[0].length !== 1) || !([' ', '-', '+', '~'].includes(item[0]))) {
          looksLikeDiff = false
        }
      }

      if (looksLikeDiff) {
        let op
        let elisionCount = 0
        for ([op, subvalue] of diff) {
          if (op === ' ' && subvalue == null) {
            elisionCount++
          } else {
            if (elisionCount > 0) {
              outputElisions(elisionCount)
            }
            elisionCount = 0

            if (![' ', '~', '+', '-'].includes(op)) {
              throw new Error(`Unexpected op '${op}' in ${JSON.stringify(diff, null, 2)}`)
            }
            if (op === '~') { op = ' ' }
            subcolorizeToCallback(options, '', subvalue, output, op, subindent)
          }
        }
        if (elisionCount > 0) {
          outputElisions(elisionCount)
        }
      } else {
        for (subvalue of diff) {
          subcolorizeToCallback(options, '', subvalue, output, color, subindent)
        }
      }

      return output(color, `${indent}]`)
    }

    default:
      if (diff === 0 || diff === null || diff === false || diff === '' || diff) {
        return output(color, indent + prefix + JSON.stringify(diff))
      }
  }
}

const colorizeToCallback = (diff, options, output) =>
  subcolorizeToCallback(options || {}, '', diff, output, ' ', '')

const colorizeToArray = function (diff, options) {
  const output = []
  colorizeToCallback(diff, options, (color, line) => output.push(`${color}${line}`))
  return output
}

const colorize = function (diff, options) {
  options = options || {}
  const useColor = options.color == null ? defaultColor() : options.color
  const output = []
  colorizeToCallback(diff, options, (color, line) => {
    const text = color + line
    if (options.color !== false && options.theme && options.theme[color] != null) {
      output.push(options.theme[color](text) + '\n')
    } else if (useColor) {
      output.push(Theme[color](text) + '\n')
    } else {
      output.push(text + '\n')
    }
  })
  return output.join('')
}

module.exports = { colorize, colorizeToArray, colorizeToCallback }
