# shiki-isabelle

Isabelle/HOL syntax highlighting for [Shiki](https://shiki.style), with Isabelle
symbols (`\<forall>`, `\<Longrightarrow>`, `x\<^sub>1`, …) rendered as Unicode
(`∀`, `⟹`, `x₁`, …) using the table from Isabelle's `etc/symbols`.

```js
import { createHighlighter } from 'shiki';
import { isabelle, transformerIsabelleSymbols } from 'shiki-isabelle';

const highlighter = await createHighlighter({ themes: ['github-light'], langs: [isabelle] });

const html = highlighter.codeToHtml('lemma "\\<forall>x. P x \\<longrightarrow> P x\\<^sub>0"', {
  lang: 'isabelle', // aliases: 'isar', 'thy'
  theme: 'github-light',
  transformers: [transformerIsabelleSymbols()],
});
// lemma "∀x. P x ⟶ P x₀"
```

The grammar highlights the ASCII source; the transformer then rewrites token
text, so colours are unaffected by the rendering. Source that already uses
Unicode (`∀`, `‹…›`) is highlighted the same way.

## API

The package is plain JavaScript with TypeScript declarations (`types/`,
generated from the JSDoc), so every export below is typed in TypeScript.

### `isabelle`

A Shiki `LanguageRegistration` for Isabelle theory files: outer syntax
(theory header, commands, proof methods, attributes, document text,
`ML ‹…›` blocks, nested `(* … *)` comments, `\<comment> ‹…›`) and HOL inner
syntax inside `"…"` and cartouches (operators, binders, type annotations, type
and schematic variables, antiquotations). Works with both the Oniguruma and the
JavaScript regex engine.

### `transformerIsabelleSymbols(options?)`

| Option      | Default                       |                                                                                                                                                                                                                                            |
| ----------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`      | `'replace'`                   | `'replace'` replaces the token text with Unicode. `'overlay'` keeps the Isabelle source as the text and draws Unicode over it with CSS (see below).                                                                                        |
| `scripts`   | `'unicode'`                   | `'unicode'` renders `\<^sub>`/`\<^sup>` and `\<^bsub>…\<^esub>`/`\<^bsup>…\<^esup>` with Unicode sub/superscripts, falling back to Isabelle's glyphs (`⇩`, `⇧`, `⇘…⇙`, `⇗…⇖`) when a character has none. `'glyph'` always uses the glyphs. |
| `overrides` | `{}`                          | Renderings keyed by symbol name, e.g. `{ open: '⟨', close: '⟩' }`.                                                                                                                                                                         |
| `langs`     | `['isabelle', 'isar', 'thy']` | Languages the transformer applies to.                                                                                                                                                                                                      |

Token `offset`s still refer to the original source, so offset-based
decorations should be computed against the ASCII text.

#### Overlay mode: Unicode on screen, Isabelle source on copy

```js
import 'shiki-isabelle/style.css';

highlighter.codeToHtml(code, {
  lang: 'isabelle',
  theme: 'github-light',
  transformers: [transformerIsabelleSymbols({ mode: 'overlay' })],
});
```

Each symbol is emitted as

```html
<span class="isabelle-symbol" data-display="⟶"
  ><span class="isabelle-source">\<longrightarrow></span></span
>
```

and the stylesheet draws `data-display` while the source text stays in the
document, transparent and clipped to the glyph. Selecting highlights the
symbol, and copying yields `\<longrightarrow>` — no JavaScript involved. Without the stylesheet the
Isabelle source is shown unchanged.

Symbols use a proportional math font, so wide glyphs such as `⟶` and `⟹` get
their natural width as in Isabelle/jEdit instead of being squeezed into one
monospace cell. Customise with CSS variables:

| Variable                          | Default                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| `--isabelle-symbol-font`          | `'Isabelle DejaVu Sans Mono', 'STIX Two Math', 'Cambria Math', 'DejaVu Sans', serif` |
| `--isabelle-selection-background` | `Highlight`                                                                          |

Screen readers read the Isabelle source (`\<forall>`), not the symbol.

### `isabelleToUnicode(text, options?)` / `unicodeToIsabelle(text)`

String conversions without Shiki. `unicodeToIsabelle` does not reverse Unicode
sub/superscripts.

### `symbols`

The full table (`import { symbols } from 'shiki-isabelle/symbols'`): symbol
name → `{ code, groups, abbrevs }`.

### `shiki-isabelle/tmLanguage.json`

The bare TextMate grammar (`syntaxes/isabelle.tmLanguage.json`, scope
`source.isabelle`), for use outside Shiki — VS Code, other TextMate-based
highlighters, or Shiki's own grammar collection.

## Development

```sh
npm install --include=dev
npm run check                 # vp check (format + lint + JSDoc type check) + vp test (Vitest)
npm run typecheck             # type check only
npm run lint                  # oxlint via vp lint
npm run format                # oxfmt via vp fmt (writes files)
npm run generate:symbols      # refresh src/symbols.js from the Isabelle mirror
npm run build:grammar         # regenerate syntaxes/isabelle.tmLanguage.json
npm run build:types           # emit types/*.d.ts from the JSDoc (also runs on prepare)
```

The grammar is written in `grammar/isabelle.js`, which builds its symbol
regexes from the Isabelle symbol table, and compiled to
`syntaxes/isabelle.tmLanguage.json`. Edit the former and rebuild; a test fails
when the committed JSON is stale.

## Contributing the grammar to Shiki

`syntaxes/isabelle.tmLanguage.json` is kept ready for
[shikijs/textmate-grammars-themes](https://github.com/shikijs/textmate-grammars-themes),
which is where Shiki's built-in languages come from (Isabelle is in GitHub
Linguist, the usual bar for new grammars):

- self-contained: no includes of other grammars, all scopes end in `.isabelle`;
- every regex works with both Oniguruma and Shiki's JavaScript engine, and
  highlighting is unchanged after tm-grammars' regex optimizer;
- `samples/isabelle.sample` is real Isabelle code (from `HOL/Examples/Sqrt.thy`)
  with the source link on the last line, as tm-grammars requires.

Entry for `sources-grammars.ts`:

```ts
{
  name: 'isabelle',
  displayName: 'Isabelle',
  aliases: ['isar', 'thy'],
  source: 'https://github.com/<owner>/shiki-isabelle/blob/main/syntaxes/isabelle.tmLanguage.json',
  categories: ['general'],
},
```

Symbol rendering (`transformerIsabelleSymbols`) is not part of a grammar and
stays in this package.

## License

[BSD-3-Clause](LICENSE), the same licence as Isabelle. The symbol table
(`src/symbols.js`, and the symbol characters in the grammar) is derived from
Isabelle's `etc/symbols`, and `samples/isabelle.sample` from Isabelle's
`HOL/Examples/Sqrt.thy`; see [NOTICE](NOTICE).
