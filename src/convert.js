import { symbols } from './symbols.js';

/**
 * How `\<^sub>`, `\<^sup>` and the `\<^bsub>…\<^esub>` / `\<^bsup>…\<^esup>`
 * blocks are rendered.
 *
 * - `'unicode'` (default): use Unicode sub/superscript characters (`x\<^sub>1`
 *   → `x₁`). When a character has no Unicode sub/superscript form, fall back to
 *   Isabelle's own glyphs (`⇩`, `⇧`, `⇘…⇙`, `⇗…⇖`).
 * - `'glyph'`: always use Isabelle's glyphs, exactly as listed in `etc/symbols`.
 *
 * @typedef {'unicode' | 'glyph'} ScriptMode
 */

/**
 * @typedef {object} ConvertOptions
 * @property {ScriptMode} [scripts] Rendering of sub/superscripts. Defaults to `'unicode'`.
 * @property {Readonly<Record<string, string>>} [overrides]
 *   Extra or replacement renderings keyed by symbol name without `\<`/`>`,
 *   e.g. `{ 'open': '⟨', 'close': '⟩' }`.
 */

/**
 * A piece of the converted text together with the source range it came from.
 * `literal` segments are copied verbatim (one output character per source
 * character), so they may be split at arbitrary positions.
 *
 * @typedef {object} Segment
 * @property {number} start Source start offset (inclusive).
 * @property {number} end Source end offset (exclusive).
 * @property {string} text Rendered text.
 * @property {boolean} literal Whether `text` equals the source slice.
 * @property {number} group Start offset of the construct the segment belongs
 *   to. Segments rendered from one construct (`x\<^sub>1`'s `\<^sub>1`, a whole
 *   `\<^bsub>…\<^esub>` block) share it; any other segment has its own.
 */

const SUBSCRIPTS = toMap(
  '0123456789+-=()aehijklmnoprstuvxβγρφχ',
  '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ',
);
const SUPERSCRIPTS = toMap(
  '0123456789+-=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVWαβγδφχθ',
  '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵅᵝᵞᵟᵠᵡᶿ',
);

/** @type {Readonly<Record<string, { table: ReadonlyMap<string, string>, close?: string }>>} */
const SCRIPT_CONTROLS = {
  '^sub': { table: SUBSCRIPTS },
  '^sup': { table: SUPERSCRIPTS },
  '^bsub': { table: SUBSCRIPTS, close: '^esub' },
  '^bsup': { table: SUPERSCRIPTS, close: '^esup' },
};

const SYMBOL = /\\<(\^?[A-Za-z][A-Za-z0-9_']*)>/y;
const SYMBOL_START = '\\<';

/**
 * @param {string} from
 * @param {string} to
 * @returns {ReadonlyMap<string, string>}
 */
function toMap(from, to) {
  // Split by code point, not UTF-16 unit, so every character pairs up correctly.
  const keys = Array.from(from);
  const values = Array.from(to);
  if (keys.length !== values.length) throw new Error('script table length mismatch');
  return new Map(keys.map((key, index) => [key, values[index]]));
}

/**
 * Splits `text` into contiguous segments covering it completely, rendering
 * every known `\<name>` symbol as Unicode. Unknown symbols are kept verbatim.
 *
 * @param {string} text
 * @param {ConvertOptions} [options]
 * @returns {Segment[]}
 */
export function scanSymbols(text, options = {}) {
  const { scripts = 'unicode', overrides = {} } = options;

  /** @param {string} name */
  const render = (name) => (Object.hasOwn(overrides, name) ? overrides[name] : symbols[name]?.code);

  /**
   * Reads one symbol at `pos`.
   * @param {number} pos
   * @returns {{ name: string, end: number } | undefined}
   */
  const symbolAt = (pos) => {
    SYMBOL.lastIndex = pos;
    const match = SYMBOL.exec(text);
    return match ? { name: match[1], end: SYMBOL.lastIndex } : undefined;
  };

  /**
   * Reads one script argument at `pos`: a symbol or a single code point.
   * @param {number} pos
   * @returns {{ text: string, end: number } | undefined}
   */
  const atomAt = (pos) => {
    const symbol = symbolAt(pos);
    if (symbol) {
      const code = render(symbol.name);
      return code === undefined || symbol.name.startsWith('^')
        ? undefined
        : { text: code, end: symbol.end };
    }
    const char = text.codePointAt(pos);
    if (char === undefined || char === 0x0a || char === 0x0d) return undefined;
    const value = String.fromCodePoint(char);
    return { text: value, end: pos + value.length };
  };

  /** @type {Segment[]} */
  const segments = [];
  let pos = 0;
  while (pos < text.length) {
    const symbol = symbolAt(pos);
    if (!symbol) {
      const next = text.indexOf(SYMBOL_START, pos + 1);
      const end = next === -1 ? text.length : next;
      segments.push({ start: pos, end, text: text.slice(pos, end), literal: true, group: pos });
      pos = end;
      continue;
    }

    const control = scripts === 'unicode' ? SCRIPT_CONTROLS[symbol.name] : undefined;
    if (control) {
      const scripted = control.close
        ? scriptBlock(symbol.end, control.table, control.close)
        : scriptAtom(symbol.end, control.table);
      if (scripted) {
        const group = pos;
        segments.push(
          { start: pos, end: symbol.end, text: '', literal: false, group },
          ...scripted.segments.map((segment) => ({ ...segment, group })),
        );
        pos = scripted.end;
        continue;
      }
    }

    const code = render(symbol.name);
    segments.push(
      code === undefined
        ? {
            start: pos,
            end: symbol.end,
            text: text.slice(pos, symbol.end),
            literal: true,
            group: pos,
          }
        : { start: pos, end: symbol.end, text: code, literal: false, group: pos },
    );
    pos = symbol.end;
  }
  return segments;

  /**
   * @param {number} pos
   * @param {ReadonlyMap<string, string>} table
   * @returns {{ segments: Segment[], end: number } | undefined}
   */
  function scriptAtom(pos, table) {
    const atom = atomAt(pos);
    const scripted = atom && table.get(atom.text);
    return atom && scripted
      ? {
          segments: [{ start: pos, end: atom.end, text: scripted, literal: false, group: pos }],
          end: atom.end,
        }
      : undefined;
  }

  /**
   * Converts a `\<^bsub>…\<^esub>` block only when every character inside has
   * a Unicode form; otherwise the caller falls back to glyphs.
   *
   * @param {number} pos
   * @param {ReadonlyMap<string, string>} table
   * @param {string} close
   * @returns {{ segments: Segment[], end: number } | undefined}
   */
  function scriptBlock(pos, table, close) {
    /** @type {Segment[]} */
    const inner = [];
    while (pos < text.length) {
      const symbol = symbolAt(pos);
      if (symbol?.name === close) {
        inner.push({ start: pos, end: symbol.end, text: '', literal: false, group: pos });
        return { segments: inner, end: symbol.end };
      }
      const scripted = scriptAtom(pos, table);
      if (!scripted) return undefined;
      inner.push(...scripted.segments);
      pos = scripted.end;
    }
    return undefined;
  }
}

/**
 * Renders Isabelle symbols (`\<forall>`, `\<Longrightarrow>`, `x\<^sub>1`, …)
 * as Unicode, following Isabelle's `etc/symbols` table.
 *
 * @param {string} text
 * @param {ConvertOptions} [options]
 * @returns {string}
 */
export function isabelleToUnicode(text, options) {
  return scanSymbols(text, options)
    .map((segment) => segment.text)
    .join('');
}

/** @type {ReadonlyMap<string, string> | undefined} */
let reverseTable;

/**
 * Replaces Unicode characters that have an Isabelle symbol with the
 * corresponding `\<name>` form. Unicode sub/superscript characters are not
 * reversed.
 *
 * @param {string} text
 * @returns {string}
 */
export function unicodeToIsabelle(text) {
  reverseTable ??= new Map(
    Object.entries(symbols)
      .filter(([name]) => !name.startsWith('^'))
      .reverse() // the first entry in etc/symbols wins for duplicated codes
      .map(([name, { code }]) => [code, `\\<${name}>`]),
  );
  const table = reverseTable;
  return Array.from(text, (char) => table.get(char) ?? char).join('');
}
