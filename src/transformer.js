import { scanSymbols } from './convert.js';

/**
 * How rendered symbols reach the output.
 *
 * - `'replace'` (default): token text is replaced by its Unicode rendering.
 *   Works everywhere, but copying the code yields Unicode.
 * - `'overlay'`: token text stays the Isabelle source (`\<forall>`); each
 *   rendered symbol becomes its own `<span class="isabelle-symbol"
 *   data-display="∀">` and `shiki-isabelle/style.css` draws the Unicode on top.
 *   Selecting and copying yield the source. Without the stylesheet the source
 *   is shown as is.
 *
 * @typedef {'replace' | 'overlay'} SymbolMode
 */

/**
 * @typedef {import('./convert.js').ConvertOptions & {
 *   langs?: readonly string[],
 *   mode?: SymbolMode,
 * }} TransformerIsabelleSymbolsOptions
 */

/** @typedef {import('shiki').ThemedToken} ThemedToken */
/** @typedef {import('./convert.js').Segment} Segment */

export const SYMBOL_CLASS = 'isabelle-symbol';
export const SOURCE_CLASS = 'isabelle-source';

/**
 * Shiki transformer that renders Isabelle symbols such as `\<forall>` and
 * `x\<^sub>1` as Unicode (`∀`, `x₁`) after highlighting, so token colours are
 * still decided by the grammar on the original source.
 *
 * Only code in one of `langs` (default: `isabelle` and its aliases) is
 * touched. Token `offset`s keep pointing into the original source.
 *
 * @param {TransformerIsabelleSymbolsOptions} [options]
 * @returns {import('shiki').ShikiTransformer}
 */
export function transformerIsabelleSymbols(options = {}) {
  const { langs = ['isabelle', 'isar', 'thy'], mode = 'replace', ...convertOptions } = options;
  const enabled = new Set(langs);
  const convert = mode === 'overlay' ? overlayLine : replaceLine;
  return {
    name: 'shiki-isabelle:symbols',
    tokens(lines) {
      if (!enabled.has(this.options.lang)) return;
      return lines.map((line) => convert(line, convertOptions));
    },
    span(hast, _line, _col, _lineElement, token) {
      if (mode !== 'overlay' || !token.htmlAttrs?.['data-display']) return;
      // The source text goes into an inner span that the stylesheet makes
      // transparent and clips to the rendered glyph.
      hast.children = [
        {
          type: 'element',
          tagName: 'span',
          properties: { class: SOURCE_CLASS },
          children: hast.children,
        },
      ];
    },
  };
}

/**
 * Concatenated text of a line and the start offset of each token within it.
 * @param {ThemedToken[]} tokens
 */
function lineSource(tokens) {
  /** @type {number[]} */
  const starts = [];
  let offset = 0;
  for (const token of tokens) {
    starts.push(offset);
    offset += token.content.length;
  }
  return { source: tokens.map((token) => token.content).join(''), starts };
}

/**
 * Index of the token containing `pos`.
 * @param {readonly number[]} starts
 * @param {number} pos
 */
function tokenAt(starts, pos) {
  let index = 0;
  while (index + 1 < starts.length && starts[index + 1] <= pos) index++;
  return index;
}

/**
 * Converts the symbols of one line, assigning each rendered segment to the
 * token its source started in. Tokens that become empty (for example a token
 * holding only `\<^sub>`) are dropped.
 *
 * @param {ThemedToken[]} tokens
 * @param {import('./convert.js').ConvertOptions} options
 * @returns {ThemedToken[]}
 */
function replaceLine(tokens, options) {
  const { source, starts } = lineSource(tokens);
  if (!source.includes('\\<')) return tokens;
  const contents = tokens.map(() => '');

  for (const segment of scanSymbols(source, options)) {
    const index = tokenAt(starts, segment.start);
    if (!segment.literal) {
      contents[index] += segment.text;
      continue;
    }
    // Literal text may cross token boundaries: split it back along them.
    let pos = segment.start;
    let at = index;
    while (pos < segment.end) {
      const tokenEnd = at + 1 < tokens.length ? starts[at + 1] : source.length;
      const end = Math.min(segment.end, tokenEnd);
      contents[at] += source.slice(pos, end);
      pos = end;
      if (pos === tokenEnd) at++;
    }
  }

  return tokens
    .map((token, i) => ({ ...token, content: contents[i] }))
    .filter((token) => token.content !== '');
}

/**
 * Splits a line so that every rendered construct is a token of its own,
 * holding the source text and carrying the rendering in `data-display`.
 * Literal text keeps the original tokens.
 *
 * @param {ThemedToken[]} tokens
 * @param {import('./convert.js').ConvertOptions} options
 * @returns {ThemedToken[]}
 */
function overlayLine(tokens, options) {
  const { source, starts } = lineSource(tokens);
  if (!source.includes('\\<')) return tokens;

  /**
   * A piece of `tokens[index]`, from `start` to `end` in line coordinates.
   * @param {number} index
   * @param {number} start
   * @param {number} end
   * @returns {ThemedToken}
   */
  const slice = (index, start, end) => ({
    ...tokens[index],
    content: source.slice(start, end),
    offset: tokens[index].offset + (start - starts[index]),
  });

  /** @type {ThemedToken[]} */
  const result = [];
  const segments = scanSymbols(source, options);
  for (let i = 0; i < segments.length;) {
    const first = segments[i];
    if (first.literal) {
      let pos = first.start;
      while (pos < first.end) {
        const index = tokenAt(starts, pos);
        const tokenEnd = index + 1 < tokens.length ? starts[index + 1] : source.length;
        const end = Math.min(first.end, tokenEnd);
        result.push(slice(index, pos, end));
        pos = end;
      }
      i++;
      continue;
    }

    /** @type {Segment[]} */
    const group = [];
    while (i < segments.length && segments[i].group === first.group && !segments[i].literal) {
      group.push(segments[i++]);
    }
    const end = group.at(-1)?.end ?? first.end;
    // Colour the construct like the text it renders (`ij` in `\<^bsub>ij\<^esub>`).
    const shown = group.find((segment) => segment.text !== '') ?? first;
    const token = slice(tokenAt(starts, shown.start), first.start, end);
    token.htmlAttrs = {
      ...token.htmlAttrs,
      class: [token.htmlAttrs?.class, SYMBOL_CLASS].filter(Boolean).join(' '),
      'data-display': group.map((segment) => segment.text).join(''),
    };
    result.push(token);
  }
  return result;
}
