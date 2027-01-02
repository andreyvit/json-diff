/**
 * Options controlling structural comparison in {@link diff} and {@link diffString}.
 *
 * At runtime, `null`, `undefined`, and frozen objects are accepted (though TypeScript types the
 * parameter as `DiffOptions | undefined`). The `options` object is never mutated.
 */
export interface DiffOptions {
    /**
     * CLI-only option that writes progress diagnostics to stderr.
     * Ignored by {@link diff} and {@link diffString}.
     *
     * @default false
     */
    verbose?: boolean;
    /**
     * CLI-only option that prints the raw diff structure as JSON instead of formatted text.
     * Ignored by {@link diff} and {@link diffString}; call {@link diff} directly to get the raw diff object.
     *
     * @default false
     */
    raw?: boolean;
    /**
     * Compare only object keys (structure) and ignore scalar value changes, type changes (such as
     * scalar vs object or object vs array), and extra items when a replaced array span changes length.
     *
     * In arrays, replacement spans are paired positionally by `obj1` length and compared recursively
     * by keys. When combined with {@link full}, unchanged object keys keep their value from `obj1`,
     * while equal scalar comparisons still return `undefined` (printing nothing in {@link diffString}).
     *
     * @default false
     */
    keysOnly?: boolean;
    /**
     * Include unchanged object properties and unchanged array items (`[" ", value]`) in the diff
     * instead of omitting them.
     *
     * When inputs are equal, {@link diff} returns the unchanged value instead of `undefined`, except
     * that combining `full` with {@link keysOnly} still returns `undefined` (and prints nothing) on
     * equal scalar values, and keys in {@link excludeKeys} are omitted when equal objects are diffed.
     *
     * @default false
     */
    full?: boolean;
    /**
     * Sort array elements before computing array diffs.
     *
     * Uses `Array.prototype.sort()` (lexicographical string order for primitives; objects are
     * replaced by comparison tokens prior to sorting).
     *
     * @default false
     */
    sort?: boolean;
    /**
     * Object keys to include with their value whenever their parent object has any difference,
     * even if those keys did not change.
     *
     * If a key is also listed in {@link excludeKeys}, it does not trigger a diff and is emitted only
     * as context when another key in the same object differs (equal-object match scores still count
     * total own keys, including excluded keys). It shows the own value from `obj1`, or from `obj2`
     * when {@link outputNewOnly} is `true`.
     *
     * @default []
     */
    outputKeys?: string[];
    /**
     * Object keys to exclude from comparison on both inputs at all nesting depths.
     *
     * Combine with {@link outputKeys} to display an excluded key as context without letting it
     * trigger a diff (equal-object match scores still count total own keys). Under {@link full},
     * excluded keys are omitted when equal objects are diffed, while inside wholly added or deleted
     * subtrees they remain part of the added or deleted value.
     *
     * @default []
     */
    excludeKeys?: string[];
    /**
     * In delta mode ({@link full} is `false`), include unchanged array elements as `[" ", value]`
     * instead of eliding them as `[" "]` (`...`).
     *
     * Does not include unchanged object properties; use {@link full} or {@link outputKeys} for objects.
     *
     * @default false
     */
    keepUnchangedValues?: boolean;
    /**
     * Emit only added and updated values without `__old`/`__new` or `__added` markers, and ignore
     * deleted object keys.
     *
     * For objects, deleted keys are skipped (so an object with only deletions compares equal),
     * added keys use their plain property name, and changed scalars or mismatched-type values
     * (including falsy values `0`, `false`, `""`, and `null`) become the new value. For arrays,
     * deletions and insertions still produce `["-", old]` and `["+", new]` tuples. Swap `obj1` and
     * `obj2` to get old-only diffs.
     *
     * @default false
     */
    outputNewOnly?: boolean;
    /**
     * Include placeholders for unchanged properties of changed objects when formatted.
     * This keeps the display order in memory without changing the serialized diff.
     *
     * @default false
     */
    showElisionsForObjects?: boolean;
    /**
     * Threshold for collapsing consecutive elided entries (`...`) when formatting output in
     * {@link diffString} and `colorize`.
     *
     * `maxElisions: N` shows up to `N - 1` separate `...` lines before collapsing a run of `n >= N`
     * elisions into `... (n entries)`.
     *
     * @default Infinity
     */
    maxElisions?: number;
    /**
     * Number of decimal places to round finite non-integer numbers to (via `Number.prototype.toFixed`)
     * before comparing.
     *
     * Rounding runs on copied data, so `obj1` and `obj2` are never mutated and integers and `Date`
     * instances stay unchanged, while the diff output contains the rounded values.
     *
     * @default undefined
     */
    precision?: number;
    /**
     * Recursively ignore own enumerable string-keyed object properties whose value is `undefined`,
     * treating them as missing keys on both inputs (JS-only option; no CLI flag since JSON cannot
     * represent `undefined`).
     *
     * Preserves array elements (including `undefined` entries), sparse array holes, `null`, `Date`
     * instances, class prototypes, and top-level `undefined`. Does not mutate `obj1` or `obj2`;
     * returned values (including {@link full} output) are copies without stripped keys. Reads and
     * copies all own enumerable string keys, including those in {@link excludeKeys} (so getters or
     * cycles under excluded keys are still traversed, matching {@link precision}).
     *
     * @default false
     */
    treatUndefinedAsMissing?: boolean;
}

/**
 * Options for {@link diffString}, extending {@link DiffOptions} with color control.
 *
 * At runtime, all properties on `options` are forwarded to `colorize`, so {@link maxElisions} and
 * custom `theme` callbacks (typed on `ColorizeOptions` in `json-diff/lib/colorize`, not on this
 * interface) are also honored.
 */
export interface DiffStringOptions extends DiffOptions {
    /** Format a run of omitted entries as one or more lines, without indentation or prefixes. */
    renderElision?: import("./lib/colorize").ColorizeOptions["renderElision"];
    /**
     * Controls ANSI color output when formatting the diff.
     *
     * - `true`: force ANSI red/green escape codes even when stdout is not a TTY.
     * - `false`: disable both ANSI colors and any custom `theme` callbacks.
     * - `undefined` (omitted): auto-detect in order: `FORCE_COLOR` (`"0"` disables; any other
     *   defined value including `""` enables) > nonempty `NO_COLOR` (disables) > `TERM=dumb`
     *   (disables) > `process.stdout.isTTY`. Defaults to plain text in browsers or when
     *   environment access is denied.
     *
     * @default undefined
     */
    color?: boolean;
}

/**
 * Computes the structural diff between `obj1` and `obj2`.
 *
 * Returns `undefined` when the inputs are equal unless `options.full` is `true` (and not combined
 * with `keysOnly: true` on equal scalar values), in which case the unchanged structure is returned.
 * For unequal inputs, returns a raw diff structure: `{ __old, __new }` for unequal scalar values or
 * values of different types such as an array vs an object (or the new value when `outputNewOnly` is
 * `true`), objects with `<key>__added`, `<key>__deleted`, and nested diffs, and array tuples
 * `[" " | "-" | "+" | "~", value?]` (with `[" "]` marking elided equal elements in delta mode).
 *
 * Accepts plain JSON values as well as `Date` instances (compared by timestamp). Does not mutate
 * inputs (even when `precision` or `treatUndefinedAsMissing` is set). Cyclic objects are not
 * supported.
 *
 * @param obj1 - Original (old) value.
 * @param obj2 - Updated (new) value.
 * @param options - Optional comparison settings.
 * @returns The raw diff structure, or `undefined` when equal (unless `full: true`).
 */
export function diff(obj1: unknown, obj2: unknown, options?: DiffOptions): any;

/**
 * Computes the structural diff between `obj1` and `obj2` and formats it as a human-readable
 * diff string (equivalent to `colorize(diff(obj1, obj2, options), options)`).
 *
 * Returns `""` when {@link diff} returns `undefined` (no differences found in delta mode, or
 * equal scalar values under `full: true` + `keysOnly: true`).
 *
 * @param obj1 - Original (old) value.
 * @param obj2 - Updated (new) value.
 * @param options - Optional comparison and color formatting settings.
 * @returns Formatted diff string with trailing newline, or `""` when there is no diff.
 */
export function diffString(obj1: unknown, obj2: unknown, options?: DiffStringOptions): string;

export { colorize, colorizeToCallback } from "./lib/colorize";
