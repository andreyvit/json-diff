const renderKeys = Symbol('renderKeys')

const extendedTypeOf = function (obj) {
  const result = typeof obj
  if (obj == null) {
    return 'null'
  } else if (Array.isArray(obj)) {
    return 'array'
  } else if (result === 'object' && obj instanceof Date) {
    return 'date'
  } else {
    return result
  }
}

function setOwn (obj, key, value) {
  if (key === '__proto__' || key in obj) {
    Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true })
  } else {
    obj[key] = value
  }
}

function roundObj (data, precision) {
  return prepareObj(data, precision, false)
}

function prepareObj (data, precision, stripUndefined, seen = new WeakMap()) {
  if (precision !== undefined && Number.isFinite(data) && !Number.isInteger(data)) return +data.toFixed(precision)
  if (data === null || typeof data !== 'object' || data instanceof Date) return data
  if (seen.has(data)) return seen.get(data)

  let copy
  if (Array.isArray(data)) {
    copy = data.map(value => prepareObj(value, precision, stripUndefined, seen))
  } else {
    const keys = Object.keys(data)
    if (!keys.length) return data
    copy = Object.create(Object.getPrototypeOf(data))
    for (const key of keys) {
      const value = data[key]
      if (stripUndefined && value === undefined) continue
      setOwn(copy, key, prepareObj(value, precision, stripUndefined, seen))
    }
  }
  seen.set(data, copy)
  return copy
}

module.exports = { renderKeys, extendedTypeOf, prepareObj, roundObj, setOwn }
