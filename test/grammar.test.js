// Checks that syntaxes/isabelle.tmLanguage.json stays acceptable as a
// stand-alone grammar for Shiki's tm-grammars.

import { test } from 'vite-plus/test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { OUTPUT, renderGrammar } from '../scripts/build-grammar.js';

const json = await readFile(OUTPUT, 'utf8');
const grammar = JSON.parse(json);

/**
 * Collects every value stored under `key` anywhere in `value`.
 * @param {unknown} value
 * @param {string} key
 * @returns {string[]}
 */
const collect = (value, key) => {
  /** @type {string[]} */
  const found = [];
  JSON.stringify(value, (k, v) => {
    if (k === key && typeof v === 'string') found.push(v);
    return v;
  });
  return found;
};

test('the committed JSON grammar is up to date', () => {
  assert.equal(json, renderGrammar(), 'run `npm run build:grammar`');
});

test('the grammar has the top-level fields tm-grammars reads', () => {
  assert.equal(grammar.scopeName, 'source.isabelle');
  assert.equal(grammar.name, 'Isabelle');
  assert.deepEqual(grammar.fileTypes, ['thy']);
  assert.ok(Array.isArray(grammar.patterns) && grammar.patterns.length > 0);
});

test('the grammar is self-contained', () => {
  for (const include of collect(grammar, 'include')) {
    assert.ok(include === '$self' || include.startsWith('#'), `external include ${include}`);
    if (include.startsWith('#')) {
      assert.ok(Object.hasOwn(grammar.repository, include.slice(1)), `missing rule ${include}`);
    }
  }
});

test('every scope name ends with .isabelle', () => {
  const rules = { patterns: grammar.patterns, repository: grammar.repository };
  const scopes = [...collect(rules, 'name'), ...collect(rules, 'contentName')];
  for (const scope of scopes.flatMap((names) => names.split(' '))) {
    assert.match(scope, /\.isabelle$/);
  }
});

test('the upstream sample follows the tm-grammars format', async () => {
  const sample = await readFile(new URL('../samples/isabelle.sample', import.meta.url), 'utf8');
  const lines = sample.trimEnd().split('\n');
  assert.match(lines.at(-1) ?? '', /^\(\* From https:\/\/\S+ \*\)$/);
  for (const [index, line] of lines.entries()) {
    assert.ok(!line.includes('\t'), `tab on line ${index + 1}`);
    assert.ok(line.length < 100 || index === lines.length - 1, `line ${index + 1} too long`);
  }
});
