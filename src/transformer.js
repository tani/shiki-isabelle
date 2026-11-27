import { scanSymbols } from './convert.js';

/**
 * @typedef {import('./convert.js').ConvertOptions & {
 *   langs?: readonly string[],
 * }} TransformerIsabelleSymbolsOptions
 */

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
  const { langs = ['isabelle', 'isar', 'thy'], ...convertOptions } = options;
  const enabled = new Set(langs);
  return {
    name: 'shiki-isabelle:symbols',
    tokens(lines) {
      if (!enabled.has(this.options.lang)) return;
      return lines.map((line) => convertLine(line, convertOptions));
    },
  };
}

/**
 * Converts the symbols of one line, assigning each rendered segment to the
 * token its source started in. Tokens that become empty (for example a token
 * holding only `\<^sub>`) are dropped.
 *
 * @param {import('shiki').ThemedToken[]} tokens
 * @param {import('./convert.js').ConvertOptions} options
 * @returns {import('shiki').ThemedToken[]}
 */
function convertLine(tokens, options) {
  const source = tokens.map((token) => token.content).join('');
  if (!source.includes('\\<')) return tokens;

  /** @type {number[]} */
  const starts = [];
  let offset = 0;
  for (const token of tokens) {
    starts.push(offset);
    offset += token.content.length;
  }
  const contents = tokens.map(() => '');

  let index = 0;
  for (const segment of scanSymbols(source, options)) {
    while (index + 1 < tokens.length && starts[index + 1] <= segment.start) index++;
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
