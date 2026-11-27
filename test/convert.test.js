import { test } from 'vite-plus/test';
import assert from 'node:assert/strict';
import { isabelleToUnicode, unicodeToIsabelle, symbols } from '../src/index.js';

test('renders symbols from the Isabelle table', () => {
  assert.equal(
    isabelleToUnicode(
      '\\<forall>x. P x \\<longrightarrow> (\\<exists>y. Q y) \\<Longrightarrow> \\<lbrakk>A; B\\<rbrakk>',
    ),
    '∀x. P x ⟶ (∃y. Q y) ⟹ ⟦A; B⟧',
  );
  assert.equal(isabelleToUnicode('\\<lambda>\\<alpha>. \\<alpha> \\<in> \\<A>'), 'λα. α ∈ 𝒜');
  assert.equal(isabelleToUnicode('\\<open>text\\<close>'), '‹text›');
});

test('keeps unknown symbols and plain text unchanged', () => {
  assert.equal(isabelleToUnicode('a \\<foo> b \\< c'), 'a \\<foo> b \\< c');
  assert.equal(isabelleToUnicode(''), '');
});

test('renders sub- and superscripts with Unicode characters', () => {
  assert.equal(isabelleToUnicode('x\\<^sub>1 + y\\<^sup>2 + z\\<^sub>\\<beta>'), 'x₁ + y² + zᵦ');
  assert.equal(isabelleToUnicode('x\\<^bsub>ij\\<^esub> y\\<^bsup>n+1\\<^esup>'), 'xᵢⱼ yⁿ⁺¹');
});

test('falls back to Isabelle glyphs when no Unicode script form exists', () => {
  assert.equal(isabelleToUnicode('x\\<^sub>b'), 'x⇩b');
  assert.equal(isabelleToUnicode('x\\<^bsub>ab\\<^esub>'), 'x⇘ab⇙');
  assert.equal(isabelleToUnicode('x\\<^bsub>i'), 'x⇘i', 'unterminated block');
  assert.equal(isabelleToUnicode('x\\<^sub>'), 'x⇩');
});

test('glyph mode follows etc/symbols literally', () => {
  assert.equal(
    isabelleToUnicode('x\\<^sub>1 y\\<^bsup>2\\<^esup>', { scripts: 'glyph' }),
    'x⇩1 y⇗2⇖',
  );
});

test('overrides replace or add renderings', () => {
  assert.equal(
    isabelleToUnicode('\\<open>a\\<close> \\<mysym>', {
      overrides: { open: '⟨', close: '⟩', mysym: '★' },
    }),
    '⟨a⟩ ★',
  );
});

test('unicodeToIsabelle reverses plain symbols', () => {
  assert.equal(
    unicodeToIsabelle('∀x. x ∈ A ⟶ x ∉ B'),
    '\\<forall>x. x \\<in> A \\<longrightarrow> x \\<notin> B',
  );
  assert.equal(unicodeToIsabelle('𝒜 ⟹ ‹t›'), '\\<A> \\<Longrightarrow> \\<open>t\\<close>');
});

test('every symbol round-trips through unicodeToIsabelle', () => {
  const plain = Object.keys(symbols).filter((name) => !name.startsWith('^'));
  for (const name of plain) {
    const unicode = isabelleToUnicode(`\\<${name}>`);
    assert.equal(isabelleToUnicode(unicodeToIsabelle(unicode)), unicode, name);
  }
});
