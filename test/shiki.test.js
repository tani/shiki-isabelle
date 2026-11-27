import { test } from 'vite-plus/test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { createOnigurumaEngine } from 'shiki/engine/oniguruma';
import githubDark from 'shiki/themes/github-dark.mjs';
import { isabelle, transformerIsabelleSymbols } from '../src/index.js';

/** @param {string} text */
const decode = (text) =>
  text
    .replaceAll('&#x3C;', '<')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#x26;', '&')
    .replaceAll('&amp;', '&');

const fixture = await readFile(new URL('./fixtures/Example.thy', import.meta.url), 'utf8');

const engines = {
  oniguruma: await createOnigurumaEngine(import('shiki/wasm')),
  javascript: createJavaScriptRegexEngine(),
};

for (const [engineName, engine] of Object.entries(engines)) {
  const highlighter = await createHighlighterCore({
    themes: [githubDark],
    langs: [isabelle],
    engine,
  });

  /**
   * Returns the innermost scope of the token covering `needle` in `line`.
   * @param {string} code
   * @param {string} needle
   */
  const scopeOf = (code, needle) => {
    const { tokens } = highlighter.codeToTokens(code, {
      lang: 'isabelle',
      theme: 'github-dark',
      includeExplanation: 'scopeName',
    });
    for (const token of tokens.flat()) {
      for (const part of token.explanation ?? []) {
        if (part.content.trim() === needle) return part.scopes.at(-1)?.scopeName;
      }
    }
    throw new Error(`no token ${JSON.stringify(needle)} in ${JSON.stringify(code)}`);
  };

  test(`[${engineName}] grammar scopes outer and inner syntax`, () => {
    assert.equal(
      scopeOf('theory Foo imports Main begin', 'theory'),
      'keyword.control.theory.isabelle',
    );
    assert.equal(scopeOf('theory Foo imports Main begin', 'Foo'), 'entity.name.namespace.isabelle');
    assert.equal(scopeOf('lemma foo [simp]: "x = x"', 'foo'), 'entity.name.function.isabelle');
    assert.equal(
      scopeOf('lemma foo [simp]: "x = x"', 'simp'),
      'entity.other.attribute-name.isabelle',
    );
    assert.equal(scopeOf('lemma "A"', 'lemma'), 'keyword.other.command.isabelle');
    assert.equal(
      scopeOf('fun f :: "nat \\<Rightarrow> nat" where', 'fun'),
      'storage.type.definition.isabelle',
    );
    assert.equal(
      scopeOf('fun f :: "nat \\<Rightarrow> nat" where', 'nat'),
      'support.type.isabelle',
    );
    assert.equal(scopeOf('  by (induction xs) auto', 'auto'), 'support.function.method.isabelle');
    assert.equal(scopeOf('"\\<forall>x. P x"', '\\<forall>'), 'keyword.operator.isabelle');
    assert.equal(scopeOf('"∀x. P x"', '∀'), 'keyword.operator.isabelle');
    assert.equal(scopeOf('"x\\<^sub>1 = y"', 'x\\<^sub>1'), 'variable.other.isabelle');
    assert.equal(scopeOf('"\\<alpha> = \\<beta>"', '\\<alpha>'), 'variable.other.isabelle');
    assert.equal(scopeOf('"(x::\'a) = y"', "'a"), 'variable.other.type.isabelle');
    assert.equal(scopeOf('(* a (* b *) c *) end', 'c'), 'comment.block.isabelle', 'nested comment');
    assert.equal(
      scopeOf('text \\<open>Some prose\\<close>', 'Some prose'),
      'comment.block.documentation.isabelle',
    );
    assert.equal(scopeOf('  sorry', 'sorry'), 'invalid.deprecated.proof.isabelle');
  });

  test(`[${engineName}] grammar scopes Isar proofs`, () => {
    assert.equal(scopeOf('  fixes p :: nat', 'nat'), 'support.type.isabelle');
    assert.equal(scopeOf('  fixes p :: nat', '::'), 'keyword.operator.type.isabelle');
    assert.equal(
      scopeOf('  finally show ?thesis by linarith', '?thesis'),
      'variable.other.schematic.isabelle',
    );
    assert.equal(
      scopeOf('  have p: "p > 1" by (rule prime_gt_1_nat)', 'p'),
      'entity.name.label.isabelle',
    );
    assert.equal(
      scopeOf('  have p: "p > 1" by (rule prime_gt_1_nat)', 'rule'),
      'support.function.method.isabelle',
    );
    assert.equal(
      scopeOf('  have p: "p > 1" by (rule prime_gt_1_nat)', 'prime_gt_1_nat'),
      'variable.other.fact.isabelle',
    );
    assert.equal(
      scopeOf('  by (induct xs rule: foo.induct)', 'rule'),
      'keyword.other.minor.isabelle',
    );
    assert.equal(scopeOf('  and sqrt_rat: "x = y"', 'sqrt_rat'), 'entity.name.label.isabelle');
    assert.equal(
      scopeOf('  imports Complex_Main "HOL-Library.Multiset"', 'Complex_Main'),
      'entity.name.namespace.isabelle',
    );
    assert.equal(
      scopeOf('  imports Complex_Main "HOL-Library.Multiset"', 'HOL-Library.Multiset'),
      'entity.name.namespace.isabelle',
    );
    assert.equal(scopeOf('"List.map f xs"', 'List.map'), 'variable.other.isabelle');
    assert.equal(scopeOf('"𝒜 ∪ ℬ"', '𝒜'), 'variable.other.isabelle');
    assert.equal(scopeOf('"x\\<in>A"', '\\<in>'), 'keyword.operator.isabelle');
  });

  test(`[${engineName}] transformer renders symbols in HTML`, () => {
    const html = highlighter.codeToHtml(fixture, {
      lang: 'isabelle',
      theme: 'github-dark',
      transformers: [transformerIsabelleSymbols()],
    });
    const text = html
      .replace(/<[^>]+>/g, '')
      .replaceAll('&#x3C;', '<')
      .replaceAll('&quot;', '"')
      .replaceAll('&#x27;', "'");
    assert.doesNotMatch(text, /\\</, 'no ASCII symbol left');
    assert.match(text, /section ‹Lists›/);
    assert.match(text, /"∀xs\. rev \(rev xs\) = xs" ― ‹classic›/);
    assert.match(text, /"f x₁ = \(λy\. x₁ \+ y²\) 0"/);
    assert.match(text, /"⟦A; B⟧ ⟹ A ∧ B ∧ \(∃xᵢⱼ\. P xᵢⱼ\)"/);
  });

  test(`[${engineName}] transformer keeps token colours when a script spans tokens`, () => {
    const { tokens: before } = highlighter.codeToTokens('"x\\<^bsub>ij\\<^esub> = 1"', {
      lang: 'isabelle',
      theme: 'github-dark',
    });
    const html = highlighter.codeToHtml('"x\\<^bsub>ij\\<^esub> = 1"', {
      lang: 'isabelle',
      theme: 'github-dark',
      transformers: [transformerIsabelleSymbols()],
    });
    const ijColor = before.flat().find((token) => token.content === 'ij')?.color;
    assert.ok(ijColor);
    assert.match(html, new RegExp(`<span style="color:${ijColor}">ᵢⱼ</span>`, 'i'));
  });

  test(`[${engineName}] overlay mode keeps the source as the text content`, () => {
    const html = highlighter.codeToHtml(fixture, {
      lang: 'isabelle',
      theme: 'github-dark',
      transformers: [transformerIsabelleSymbols({ mode: 'overlay' })],
    });
    // What a browser copies: the text nodes, i.e. the original source.
    assert.equal(decode(html.replace(/<[^>]+>/g, '')), fixture);
    const displays = [...html.matchAll(/data-display="([^"]*)"/g)].map((match) => match[1]);
    assert.ok(displays.includes('⟹'));
    assert.ok(displays.includes('₁'));
    assert.ok(displays.includes('ᵢⱼ'), 'a whole \\<^bsub>…\\<^esub> block is one symbol');
    assert.match(
      html,
      /<span class="isabelle-symbol" data-display="∀" style="color:[^"]+"><span class="isabelle-source">\\&#x3C;forall><\/span><\/span>/,
    );
  });

  test(`[${engineName}] transformer ignores other languages`, async () => {
    const html = highlighter.codeToHtml('\\<forall>', {
      lang: 'text',
      theme: 'github-dark',
      transformers: [transformerIsabelleSymbols()],
    });
    assert.match(html, /\\&#x3C;forall>/);
  });
}
