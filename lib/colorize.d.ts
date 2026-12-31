/**
 * A raw diff value produced by `diff()` (an object, array of diff tuples, or scalar value).
 * Passing `undefined` at runtime produces empty output.
 */
export type DiffObject = object | string;

/**
 * Formatting options for {@link colorize}, {@link colorizeToCallback}, and {@link colorizeToArray}.
 *
 * Runtime-only behavior (not reflected in this TypeScript interface): `null` and `undefined`
 * options are tolerated, and `maxElisions` (typed on `DiffOptions` in `json-diff`, default
 * `Infinity`) is honored by all three functions (`maxElisions: N` shows up to `N - 1` separate
 * `...` lines before collapsing a run of `n >= N` elisions into `... (n entries)`).
 */
export interface ColorizeOptions {
    /**
     * Custom line formatters keyed by diff prefix (`" "`, `"+"`, `"-"`).
     *
     * When {@link color} is not `false`, each defined `theme[prefix]` callback formats lines with
     * that prefix (including the leading prefix character) even without a TTY. Missing entries
     * fall back to ANSI colors when enabled, or plain text otherwise. Ignored when `color: false`.
     */
    theme?: Theme;
    /**
     * Controls ANSI color output in {@link colorize}.
     *
     * - `true`: force ANSI red/green escape codes even when stdout is not a TTY.
     * - `false`: disable both ANSI colors and {@link theme} callbacks.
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
 * Map from each single-character diff prefix ({@link ThemeType}) to its line formatter ({@link ThemeFunction}).
 */
export type Theme = Record<ThemeType, ThemeFunction>;

/**
 * Single-character diff line prefix: `" "` for unchanged/context lines, `"+"` for added/new lines,
 * and `"-"` for deleted/old lines.
 */
export type ThemeType = " " | "+" | "-";

/**
 * Formats one prefixed diff line (without trailing newline) and returns the formatted string.
 *
 * @param str - Diff line starting with `" "`, `"+"`, or `"-"`.
 * @returns Formatted line text.
 */
export type ThemeFunction = (str: string) => string;

/**
 * Callback invoked by {@link colorizeToCallback} once per formatted output line.
 */
export interface OutputCallback {
    /**
     * @param color - Single-character line prefix (`" "`, `"+"`, or `"-"`).
     * @param line - Indented line content without the leading prefix character or trailing newline.
     */
    (color: ThemeType, line: string): void;
}

/**
 * Walks a raw diff produced by `diff()` and invokes `output(color, line)` for every formatted line.
 *
 * Produces no calls when `diff` is `undefined`. Does not apply ANSI colors or `options.theme`;
 * honors `maxElisions` (default `Infinity`) at runtime if present on `options`.
 *
 * @param diff - Raw diff structure returned by `diff()`.
 * @param options - Formatting options (such as `maxElisions` at runtime).
 * @param output - Callback receiving each `(color, line)` pair.
 */
export function colorizeToCallback(diff: DiffObject, options: ColorizeOptions, output: OutputCallback): void;

/**
 * Formats a raw diff produced by `diff()` into a newline-terminated string.
 *
 * Returns `""` when `diff` is `undefined`. Applies `options.theme` (unless `options.color === false`),
 * ANSI red/green escape codes when color is enabled, or plain prefixed lines otherwise.
 *
 * @param diff - Raw diff structure returned by `diff()`.
 * @param options - Optional color, theme, and (at runtime) `maxElisions` settings.
 * @returns Formatted diff string with trailing newline, or `""` when `diff` is `undefined`.
 */
export function colorize(diff: DiffObject, options?: ColorizeOptions): string;

/**
 * Formats a raw diff produced by `diff()` into an array of plain prefixed lines
 * (`"${color}${line}"`, without ANSI escapes, `theme` formatting, or trailing newlines).
 *
 * Returns `[]` when `diff` is `undefined`. Honors `maxElisions` (default `Infinity`) at runtime
 * if present on `options`.
 *
 * @param diff - Raw diff structure returned by `diff()`.
 * @param options - Formatting options (such as `maxElisions` at runtime).
 * @returns Array of plain prefixed diff lines.
 */
export function colorizeToArray(diff: DiffObject, options: ColorizeOptions): string[];
