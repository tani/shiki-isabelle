import grammar from '../syntaxes/isabelle.tmLanguage.json' with { type: 'json' };

/**
 * Shiki language registration for Isabelle theory files.
 *
 * The grammar itself lives in `syntaxes/isabelle.tmLanguage.json`; Shiki
 * metadata (id, aliases) is added here, the same way tm-grammars does.
 *
 * @type {import('shiki').LanguageRegistration}
 */
export const isabelle = {
  ...grammar,
  name: 'isabelle',
  displayName: 'Isabelle',
  aliases: ['isar', 'thy'],
};
