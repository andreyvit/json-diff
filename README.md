# JSON structural diff

Does exactly what you think it does:

![Terminal diff showing removed values in red and added values in green](https://github.com/andreyvit/json-diff/raw/master/doc/screenshot.png)

## Installation

Use Node.js 18 or later. The package includes TypeScript declarations for `json-diff` and `json-diff/lib/colorize`.

The library has no runtime dependencies or Node.js built-ins. You can bundle it for browsers or import it in Deno 2 with `import jsonDiff from 'npm:json-diff'`. The CLI uses Node.js.

For the command-line tool:

```sh
    npm install -g json-diff
```

For use in a Node.js project:

```sh
npm install json-diff
```

## Usage

Simple:

```sh
    json-diff a.json b.json
```

Detailed:

```sh
    % json-diff --help

    Usage: json-diff [-vCjfoxnskKp] first.json second.json

    Arguments:
    <first.json>          Old file
    <second.json>         New file

    General options:
    -v, --verbose         Output progress info
    -C, --[no-]color      Colored output
    -j, --raw-json        Display raw JSON encoding of the diff
    -f, --full            Include the equal sections of the document, not just the deltas
        --max-elisions COUNT  Max number of ...s to show in a row in "deltas" mode (before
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
```

### Exit status

The CLI exits with `0` when the selected comparison finds no differences and `1` when it finds differences. Errors also return a nonzero status and write diagnostics to stderr.

- `--full` prints equal inputs and still exits with `0`.
- `--output-new-only` ignores deleted object keys. A changed value of `0`, `false`, `""` or `null` prints and exits with `1`.
- A key listed in both `--exclude-keys` and `--output-keys` supplies context only when another key differs. The diff shows its old value, or its new value with `--output-new-only`, if present.

### Color

Use `-C` or `--color` to force ANSI colors, even in a pipe. Use `--no-color` to disable them. The CLI defaults to plain text in pipes. Raw JSON always stays plain.

In JavaScript, `color: true` forces ANSI colors. Custom `theme` callbacks override the default formatting even without a terminal. Set `color: false` to disable both ANSI colors and custom formatting. With no explicit choice, the library and the CLI on a terminal check these settings in order.

1. `FORCE_COLOR=0` disables color. Any other defined value, including an empty string, enables it.
2. A nonempty `NO_COLOR` disables color.
3. `TERM=dumb` disables color.
4. Otherwise, color is enabled only when stdout is a TTY. Browsers without `process` default to plain text.

### CommonJS

```js
var jsonDiff = require('json-diff');

console.log(jsonDiff.diffString({ foo: 'bar' }, { foo: 'baz' }));
// Output:
//  {
// -  foo: "bar"
// +  foo: "baz"
//  }

// As above, but without console colors
console.log(jsonDiff.diffString({ foo: 'bar' }, { foo: 'baz' }, { color: false }));

// Raw output:
console.log(jsonDiff.diff({ foo: 'bar', b: 3 }, { foo: 'baz', b: 3 }));
// Output:
// { foo: { __old: 'bar', __new: 'baz' } }

// Passing in the "full" option:
console.log(jsonDiff.diff({ foo: 'bar', b: 3 }, { foo: 'baz', b: 3 }, { full: true }));
// Output:
// { foo: { __old: 'bar', __new: 'baz' }, b: 3 }
```

### ES modules

```js
import { diffString, diff } from 'json-diff';

console.log(diffString({ foo: 'bar' }, { foo: 'baz' }));
console.log(diff({ foo: 'bar' }, { foo: 'baz' }));
```

## Features

- colorized, diff-like output
- fuzzy matching of modified array elements (when array elements are object hierarchies)
- "keysOnly" option to compare only the json structure (keys), ignoring the values
- "full" option to output the entire json tree, not just the deltas
- "outputKeys" option to always output the given keys for an object that has differences
- reasonable test coverage (far from 100%, though)

## Output Language in Raw-json mode ("full" mode)

### ARRAYS

Unless two arrays are equal, all array elements are transformed into 2-tuple arrays:

- The first element is a one character string denoting the equality ('+', '-', '~', ' ')
- The second element is the old (-), new (+), altered sub-object (~), or unchanged (' ') value

```sh
    json-diff.js --full --raw-json <(echo '[1,7,3]') <(echo '[1,2,3]')
         [ [ " ", 1 ], [ "-", 7 ], [ "+", 2 ], [ " ", 3 ] ]
```

```sh
    json-diff.js --full --raw-json <(echo '[1,["a","b"],4]') <(echo '[1,["a","c"],4]')
         [ [ " ", 1 ], [ "~", [ [ " ", "a" ], [ "-", "b" ], [ "+", "c" ] ] ], [ " ", 4 ] ]
```

- If two arrays are equal, they are left as is.

### OBJECTS

**Object property values:**

- If equal, they are left as is
- Unequal scalar values are replaced by an object containing the old and new value:

```sh
    json-diff.js --full  --raw-json <(echo '{"a":4}') <(echo '{"a":5}')
        { "a": { "__old": 4, "__new": 5 } }
```

- Unequal arrays and objects are replaced by their diff:

```sh
    json-diff.js --full  --raw-json <(echo '{"a":[4,5]}') <(echo '{"a":[4,6]}')
        { "a": [ [ " ", 4 ], [ "-", 5 ], [ "+", 6 ] ] }
```

**Object property keys:**

- Object keys that are deleted or added between two objects are marked as such:

```sh
    json-diff.js --full  --raw-json <(echo '{"a":[4,5]}') <(echo '{"b":[4,5]}')
        { "a__deleted": [ 4, 5 ], "b__added": [ 4, 5 ] }
    json-diff.js --full  --raw-json <(echo '{"a":[4,5]}') <(echo '{"b":[4,6]}')
        { "a__deleted": [ 4, 5 ], "b__added": [ 4, 6 ] }
```

## Non-full mode

- In regular, delta-only (non-"full") mode, equal properties and values are omitted:

```sh
    json-diff.js --raw-json <(echo '{"a":4, "b":6}') <(echo '{"a":5,"b":6}')
        { "a": { "__old": 4, "__new": 5 } }
```

- Equal array elements are represented by a one-tuple containing only a space " ":

```sh
    json-diff.js --raw-json <(echo '[1,7,3]') <(echo '[1,2,3]')
        [ [ " " ], [ "-", 7 ], [ "+", 2 ], [ " " ] ]
```

## Contribution policy

Issues and pull requests are welcome. The maintainer decides which proposals to review, accept or reimplement. Only the repository owner has commit and publish access. Merging a pull request never grants either permission.

## Tests

```sh
npm ci --ignore-scripts
npm test
```

`npm test` runs `node --test`. CI covers Node.js 18, 20, 22, 24 and 26.

## Change Log

### 1.1.0

- The CLI drains large piped output, handles readers that close early, prints falsy updates, reports equal `--full` inputs correctly and ends verbose diagnostics with a newline.
- Color now respects `NO_COLOR`. Explicit `-C` and `color: true` work in pipes. The library no longer reads `process.argv`.
- Array matching prefers identical nested arrays and speeds up comparisons of objects at the same position (#124).
- Excluded keys can provide context through `outputKeys` without affecting comparison (#126).
- Prototype names and internal marker strings work as ordinary data. Precision rounding preserves inputs and dates. Options can be frozen or null, including when rendering elisions.
- The library works without Node.js built-ins or external dependencies. TypeScript declarations are included (#112). Node.js 18 or later is required. Tests now use `node --test` (#95).

Related browser and CLI issues include #129, #123, #122, #111, #100, #90, #82, #87, #6 and #130.

### Earlier versions

- 1.0.6 Comment out another debugging output.
- 1.0.5 Comment out debugging output(!)
- 1.0.4 Fix typo that broke -o/--output-keys
- 1.0.3 Change from cli-color to colors to reduce package size.
- 1.0.2 Add colorize and colorizeToCallback to module exports (Fix bug #103)
- 1.0.1 Bug fixes: Properly compare date objects; properly exclude keys with -x; improve README readability.
- 1.0.0 Properly distinguish list elements with identical strings of different types e.g. `["true"]` vs `[true]`, `["0"]` vs `[0]` (enabled by switching to a new difflib)
- 0.10.0 Add --exclude-keys
- 0.9.1 Fix bug #88
- 0.9.0 Add --output-new-only option
- 0.8.0 Add --keep-unchanged-values option
- 0.7.4 Fix bug #76
- 0.7.3 Revert use of ?? operator in 0.7.2 (which caused a breaking change)
- 0.7.2 Add --maxElisions and --precision options.
- 0.7.1 Add --output-keys option.
- 0.7.0 Add --sort option.
- 0.6.3 Fix ticket #68.
- 0.6.2 Provide examples of setting mode from code.
- 0.6.1 Return exit code 0. Update cli-color to the latest version.
- 0.6.0 Convert project code to ES6.
- 0.5.5 Fix bug in scalarize fuzzy compare logic.
- 0.4.0 Add --keys-only feature.

## License

© Andrey Tarantsov. Distributed under the MIT license.

Includes third-party code; see THIRD-PARTY-LICENSES.
