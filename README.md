# <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/andreyvit/json-diff/master/doc/mark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/andreyvit/json-diff/master/doc/mark-light.svg"><img alt="" src="https://raw.githubusercontent.com/andreyvit/json-diff/master/doc/mark-light.svg" height="26"></picture> json-diff

[![npm version](https://img.shields.io/npm/v/json-diff)](https://www.npmjs.com/package/json-diff)
[![CI](https://github.com/andreyvit/json-diff/actions/workflows/ci.yml/badge.svg)](https://github.com/andreyvit/json-diff/actions/workflows/ci.yml)

Structural diff for JSON. Does exactly what you think it does.

```diff
 {
-  debug: true
+  tls: true
-  port: 3000
+  port: 8080
   routes: [
     ...
-    "/v1/invoices"
+    "/v2/invoices"
   ]
 }
```

```sh
npm install -g json-diff   # CLI
npm install json-diff      # library
```

Node 18+ · Library code has no dependencies · Exits 0 equal, 1 diff · [CLI](#cli) · [JS API](#javascript-api) · [Exit status](#exit-status)

Ships TypeScript declarations for `json-diff` and `json-diff/lib/colorize`. The library code uses no Node.js built-ins or external dependencies, so you can bundle it for browsers or import it in Deno 2 (`import jsonDiff from 'npm:json-diff'`); npm still installs `dreamopt` for the CLI.

Limits: the CLI parses files with `JSON.parse`, so integers past `Number.MAX_SAFE_INTEGER` can lose precision and duplicate object keys collapse to the last value. Cyclic JavaScript objects are not supported, and input keys ending in `__added`/`__deleted` (or objects shaped like `{ __old, __new }`) can collide with the raw diff format.

## CLI

```sh
json-diff a.json b.json
```

Full usage (`json-diff --help`):

```text
Usage: json-diff [-vCjfoxnskKp] first.json second.json

Arguments:
  <first.json>          Old file
  <second.json>         New file

General options:
  -v, --verbose         Output progress info
  -C, --[no-]color      Colored output
  -j, --raw-json        Display raw JSON encoding of the diff
  -f, --full            Include the equal sections of the document, not just the deltas
      --max-elisions COUNT  Max number of ...'s to show in a row in "deltas" mode (before
                            collapsing them)

  -o, --output-keys KEYS  Always print this comma separated keys, with their value, if they are
                          part of an object with any diff

  -x, --exclude-keys KEYS  Exclude these comma separated keys from comparison on both files
  -n, --output-new-only   Output only the updated and new key/value pairs (without marking them as
                          such). If you need only the diffs from the old file, just exchange the
                          first and second json.

  -s, --sort            Sort primitive values in arrays before comparing
  -k, --keys-only       Compare only the keys, ignore the differences in values
  -K, --keep-unchanged-values   Instead of omitting values that are equal, output them as they are
  -p, --precision DECIMALS  Round all floating point numbers to this number of decimal places prior
                            to comparison

  -h, --help            Display this usage information

Exit status:
  0 when equal, 1 when differences are found.
  Missing files and invalid JSON also exit 1 (check stderr); usage errors exit 10.
  Diff output goes to stdout; errors and --verbose diagnostics go to stderr.

Color:
  Plain in pipes unless -C/--color is set (-j is always plain).
  On a terminal, honors FORCE_COLOR, NO_COLOR and TERM=dumb.
```

### Exit status

Exits `0` when the selected comparison finds no differences and `1` when it finds differences. Missing files and invalid JSON also exit `1` (check stderr); invalid CLI usage exits `10`. Diff output goes to stdout; errors and `--verbose` diagnostics go to stderr.

- `--full` prints equal inputs and still exits `0` (except `--full --keys-only` on equal scalar values, which prints nothing).
- `--output-new-only` ignores deleted object keys; a changed `0`, `false`, `""` or `null` still prints and exits `1`.
- A key in both `--exclude-keys` and `--output-keys` supplies context only when another key differs (old value by default, or new value with `--output-new-only`, if present).

### Color

Use `-C` / `--color` to force ANSI colors in a pipe, or `--no-color` to disable them. Pipes default to plain text; `-j` / `--raw-json` is always plain.

In JavaScript, `color: true` forces ANSI colors, custom `theme` callbacks format lines even without a TTY, and `color: false` disables both. When `color` is omitted, the library (and the CLI on a terminal) checks in order: `FORCE_COLOR` (`"0"` disables; any other defined value including `""` enables), nonempty `NO_COLOR` (disables), `TERM=dumb` (disables), then `process.stdout.isTTY`. Browsers without `process` default to plain text.

## JavaScript API

Root exports: `diff`, `diffString`, `colorize`, `colorizeToCallback` (subpath `json-diff/lib/colorize` also exports `colorizeToArray`).

- `diff(obj1, obj2, options?)`: returns the raw diff structure, or `undefined` when equal (unless `full: true`, except equal scalar values with `keysOnly: true`).
- `diffString(obj1, obj2, options?)`: returns the formatted diff string, or `""` when `diff()` returns `undefined`.
- `colorize(diff, options?)` / `colorizeToCallback(diff, options, output)`: format an existing raw diff.

See the JSDoc in [index.d.ts](https://github.com/andreyvit/json-diff/blob/master/index.d.ts) and [lib/colorize.d.ts](https://github.com/andreyvit/json-diff/blob/master/lib/colorize.d.ts) for all option defaults and interactions (`excludeKeys` + `outputKeys`, `keysOnly`, `outputNewOnly`, `precision`, `treatUndefinedAsMissing`, `maxElisions`, `theme`). `treatUndefinedAsMissing: true` is a JS-only option that treats `{ k: undefined }` as `{}` while leaving array entries intact.

To show unchanged properties as `...` in changed objects, pass `showElisionsForObjects: true` to `diffString` or `diff`. The latter keeps the key order for `colorize` in memory only. Serializing the diff still omits those properties.

For both objects and arrays, `maxElisions` controls when consecutive placeholders collapse. To customize the text, pass a callback such as `renderElision: count => count + ' éléments'` to `diffString` or the formatting functions. It receives the count and the threshold (default `Infinity`) and returns a string or an array of lines. The formatter handles indentation and prefixes.

ES modules:

```js
import { diff, diffString } from 'json-diff';

console.log(diffString({ foo: 'bar', b: 3 }, { foo: 'baz', b: 3 }, { color: false }));
//  {
// -  foo: "bar"
// +  foo: "baz"
//  }

console.log(diff({ foo: 'bar', b: 3 }, { foo: 'baz', b: 3 }));
// { foo: { __old: 'bar', __new: 'baz' } }

console.log(diff({ foo: 'bar', b: 3 }, { foo: 'baz', b: 3 }, { full: true }));
// { foo: { __old: 'bar', __new: 'baz' }, b: 3 }
```

CommonJS:

```js
const { diff, diffString } = require('json-diff');

console.log(diffString({ foo: 'bar' }, { foo: 'baz' }, { color: false }));
//  {
// -  foo: "bar"
// +  foo: "baz"
//  }

console.log(diff({ foo: 'bar' }, { foo: 'bar' }));
// undefined
```

## Raw diff format

`diff()` and `json-diff --raw-json` emit a JSON-serializable diff structure.

- **Objects:** unequal scalar values and values of different types (such as an array vs an object) become `{ "__old": old, "__new": new }`; added and deleted keys become `"<key>__added"` and `"<key>__deleted"`; unequal nested objects and arrays of the same type are replaced by their own diff. Delta mode omits unchanged keys; `--full` keeps them as-is.
- **Arrays:** equal arrays stay as-is (or are omitted in delta mode). Unequal arrays become lists of tuples: `["-", old]`, `["+", new]`, `["~", nestedDiff]`, and `[" "]` for elided equal items in delta mode (or `[" ", value]` in `--full` and `--keep-unchanged-values` modes). Fuzzy matching pairs modified objects inside arrays automatically.

```sh
json-diff --raw-json <(echo '{"a":4,"b":6}') <(echo '{"a":5,"b":6}')
# { "a": { "__old": 4, "__new": 5 } }
json-diff --raw-json <(echo '[1,7,3]') <(echo '[1,2,3]')
# [ [ " " ], [ "-", 7 ], [ "+", 2 ], [ " " ] ]
json-diff --full --raw-json <(echo '[1,["a","b"],4]') <(echo '[1,["a","c"],4]')
# [ [ " ", 1 ], [ "~", [ [ " ", "a" ], [ "-", "b" ], [ "+", "c" ] ] ], [ " ", 4 ] ]
```

## Contribution policy

Issues and pull requests are welcome. I decide which proposals to review, accept or reimplement. Only the repository owner has commit and publish access. Merging a pull request never grants either permission.

## Tests

```sh
npm ci --ignore-scripts
npm test
```

`npm test` runs `node --test`. CI covers Node.js 18, 20, 22, 24 and 26.

## Change log

### 1.2.0

- Added the `treatUndefinedAsMissing` option in the JavaScript API to treat own enumerable object properties with `undefined` values as missing keys (#99).
- Added a fast path that skips sequence matching for identical arrays of scalar values (#137).

### 1.1.1

- Upgraded `README.md` with light/dark `{±}` SVG marks, a copyable `diff` hero block, JSON parsing limits and aligned CLI/API examples.
- Added complete JSDoc to every interface, property, type and function in `index.d.ts` and `lib/colorize.d.ts` with no type changes.
- Added exit-status, stdout/stderr and color/pipe summaries to `json-diff --help`, locked in sync with `README.md` by automated tests.

### 1.1.0

- The CLI drains large piped output, handles readers that close early, prints falsy updates, reports equal `--full` inputs correctly and ends verbose diagnostics with a newline.
- Color now respects `NO_COLOR`. Explicit `-C` and `color: true` work in pipes. The library no longer reads `process.argv`.
- Array matching prefers identical nested arrays and speeds up comparisons of objects at the same position (#124). Excluded keys can provide context through `outputKeys` without affecting comparison (#126).
- Prototype names and internal marker strings work as ordinary data. Precision rounding preserves inputs and dates. Options can be frozen or null, including when rendering elisions.
- The library works without Node.js built-ins or external dependencies. TypeScript declarations are included (#112). Node.js 18 or later is required. Tests now use `node --test` (#95).

Related issues: #129, #123, #122, #111, #100, #90, #82, #87, #6, #130.

<details>
<summary>Earlier versions (0.4.0 to 1.0.6)</summary>

- 1.0.6 Comment out another debugging output.
- 1.0.5 Comment out debugging output(!)
- 1.0.4 Fix typo that broke `-o`/`--output-keys`.
- 1.0.3 Change from `cli-color` to `colors` to reduce package size.
- 1.0.2 Add `colorize` and `colorizeToCallback` to module exports (#103).
- 1.0.1 Properly compare `Date` objects; properly exclude keys with `-x`; improve README readability.
- 1.0.0 Properly distinguish list elements with identical strings of different types (e.g. `["true"]` vs `[true]`, `["0"]` vs `[0]`).
- 0.10.0 Add `--exclude-keys`.
- 0.9.1 Fix bug #88.
- 0.9.0 Add `--output-new-only`.
- 0.8.0 Add `--keep-unchanged-values`.
- 0.7.4 Fix bug #76.
- 0.7.3 Revert `??` operator from 0.7.2.
- 0.7.2 Add `--max-elisions` and `--precision`.
- 0.7.1 Add `--output-keys`.
- 0.7.0 Add `--sort`.
- 0.6.3 Fix ticket #68.
- 0.6.2 Provide examples of setting mode from code.
- 0.6.1 Return exit code 0. Update `cli-color`.
- 0.6.0 Convert project code to ES6.
- 0.5.5 Fix bug in scalarize fuzzy compare logic.
- 0.4.0 Add `--keys-only`.

</details>

## License

© Andrey Tarantsov. Distributed under the MIT license. Includes third-party code; see `THIRD-PARTY-LICENSES`.
