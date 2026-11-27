// Writes syntaxes/isabelle.tmLanguage.json from grammar/isabelle.js.
//
// The JSON file is the distributable grammar: the package imports it, and it
// is the file to reference from Shiki's tm-grammars (sources-grammars.ts).

import { writeFile } from 'node:fs/promises';
import grammar from '../grammar/isabelle.js';

export const OUTPUT = new URL('../syntaxes/isabelle.tmLanguage.json', import.meta.url);

/** @returns {string} */
export function renderGrammar() {
  return `${JSON.stringify(grammar, null, 2)}\n`;
}

if (import.meta.main) {
  const json = renderGrammar();
  await writeFile(OUTPUT, json);
  console.log(`Wrote ${OUTPUT.pathname} (${(json.length / 1024).toFixed(1)} KiB)`);
}
