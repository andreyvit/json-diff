const { diffWithMeta } = require('./core')
const { colorize, colorizeToCallback } = require('./colorize')

function diff (obj1, obj2, options) {
  return diffWithMeta(obj1, obj2, options).result
}

function diffString (obj1, obj2, options = {}) {
  return colorize(diff(obj1, obj2, options), options)
}

module.exports = { diff, diffString, colorize, colorizeToCallback }
