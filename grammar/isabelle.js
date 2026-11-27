// Source of syntaxes/isabelle.tmLanguage.json (run `npm run build:grammar`).
//
// The generated file is a plain, self-contained TextMate grammar: it includes
// no other grammars and every regex works with both Oniguruma and Shiki's
// JavaScript engine, so it can be used as-is by Shiki's tm-grammars.

import { symbols } from '../src/symbols.js';

// Every rule matches both the ASCII symbol form (`\<forall>`) and its Unicode
// rendering (`∀`), so pre-rendered theory files highlight the same way.

/**
 * @param {(name: string, groups: readonly string[]) => boolean} predicate
 * @returns {string[]}
 */
const namesWhere = (predicate) =>
  Object.entries(symbols)
    .filter(([name, { groups }]) => predicate(name, groups))
    .map(([name]) => name);

/** @param {string} value */
const escapeRegExp = (value) => value.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');

/** @param {string} char */
const escapeClassChar = (char) => char.replace(/[\\\]^-]/g, '\\$&');

/**
 * A character class for single code points, merging consecutive ones into
 * ranges (the mathematical letters are mostly contiguous blocks).
 * @param {readonly string[]} chars
 */
const charClass = (chars) => {
  const points = [...new Set(chars.map((char) => /** @type {number} */ (char.codePointAt(0))))];
  points.sort((a, b) => a - b);
  /** @type {string[]} */
  const parts = [];
  for (let i = 0; i < points.length;) {
    let j = i;
    while (j + 1 < points.length && points[j + 1] === points[j] + 1) j++;
    const from = escapeClassChar(String.fromCodePoint(points[i]));
    const to = escapeClassChar(String.fromCodePoint(points[j]));
    parts.push(j === i ? from : j === i + 1 ? from + to : `${from}-${to}`);
    i = j + 1;
  }
  return `[${parts.join('')}]`;
};

/**
 * A compact alternation of names: names that differ only in their last
 * character are folded into `prefix[chars]`.
 * @param {readonly string[]} names
 */
const nameAlternation = (names) => {
  /** @type {Map<string, string[]>} */
  const byPrefix = new Map();
  for (const name of names) {
    const prefix = name.slice(0, -1);
    byPrefix.set(prefix, [...(byPrefix.get(prefix) ?? []), name.slice(-1)]);
  }
  /** @type {string[]} */
  const parts = [];
  for (const [prefix, tails] of byPrefix) {
    if (tails.length >= 3) parts.push(escapeRegExp(prefix) + charClass(tails));
    else parts.push(...tails.map((tail) => escapeRegExp(prefix + tail)));
  }
  // Longest first, so that e.g. `Longrightarrow` wins over `Long…` prefixes.
  return parts.sort((a, b) => b.length - a.length).join('|');
};

/**
 * A regex alternative matching `\\<name>` or its Unicode code for each name.
 * @param {readonly string[]} names
 */
const symbolAlternative = (names) => {
  const ascii = `\\\\<(?:${nameAlternation(names)})>`;
  const codes = [...new Set(names.map((name) => symbols[name].code))];
  const unicode = codes.every((code) => Array.from(code).length === 1)
    ? charClass(codes)
    : codes.map(escapeRegExp).join('|');
  return `(?:${ascii}|${unicode})`;
};

const isLetter = (/** @type {string} */ name, /** @type {readonly string[]} */ groups) =>
  name !== 'lambda' && (groups.includes('letter') || groups.includes('greek'));

const LETTER_SYMBOL = symbolAlternative(namesWhere(isLetter));
const DIGIT_SYMBOL = symbolAlternative(namesWhere((_, groups) => groups.includes('digit')));
const OPERATOR_SYMBOL = symbolAlternative(
  namesWhere(
    (name, groups) =>
      name === 'lambda' ||
      (['logic', 'relation', 'operator', 'arrow', 'Z_Notation'].some((group) =>
        groups.includes(group),
      ) &&
        !groups.includes('punctuation')),
  ),
);
const PUNCTUATION_SYMBOL = symbolAlternative(
  namesWhere(
    (name, groups) => groups.includes('punctuation') && name !== 'open' && name !== 'close',
  ),
);
const SUBSCRIPT = '(?:\\\\<\\^(?:sub|sup)>|⇩|⇧)';

const LETTER = `(?:[A-Za-z]|${LETTER_SYMBOL})`;
const IDENT = `${LETTER}(?:${LETTER}|${DIGIT_SYMBOL}|[0-9_']|${SUBSCRIPT})*`;
// Qualified names (`List.map`): a dot continues the name only before another
// letter, which keeps the letter class from being repeated a third time.
const LONG_IDENT = `${LETTER}(?:${LETTER}|${DIGIT_SYMBOL}|[0-9_']|${SUBSCRIPT}|\\.(?=[A-Za-z\\\\]))*`;

const OPEN = '(?:\\\\<open>|‹)';
const CLOSE = '(?:\\\\<close>|›)';

/** Builds `\b(?:a|b|c)\b` for outer-syntax keyword lists. */
const words = (/** @type {readonly string[]} */ list) =>
  `(?<![\\w'.])(?:${list.map(escapeRegExp).join('|')})(?![\\w'])`;

const THEORY_KEYWORDS = ['theory', 'imports', 'keywords', 'abbrevs', 'begin', 'end'];

const DOCUMENT_COMMANDS = [
  'chapter',
  'section',
  'subsection',
  'subsubsection',
  'paragraph',
  'subparagraph',
  'text',
  'txt',
  'text_raw',
];

const ML_COMMANDS = [
  'ML',
  'ML_prf',
  'ML_val',
  'ML_command',
  'ML_export',
  'SML_export',
  'SML_import',
  'setup',
  'local_setup',
  'declaration',
  'syntax_declaration',
  'attribute_setup',
  'method_setup',
  'simproc_setup',
  'parse_translation',
  'print_translation',
  'typed_print_translation',
  'parse_ast_translation',
  'print_ast_translation',
  'oracle',
];

const THEOREM_COMMANDS = [
  'lemma',
  'theorem',
  'corollary',
  'proposition',
  'schematic_goal',
  'lemmas',
  'theorems',
  'named_theorems',
  'interpretation',
  'global_interpretation',
  'sublocale',
];

const DEFINITION_COMMANDS = [
  'definition',
  'abbreviation',
  'fun',
  'function',
  'primrec',
  'primcorec',
  'corec',
  'partial_function',
  'datatype',
  'codatatype',
  'nominal_datatype',
  'record',
  'typedef',
  'type_synonym',
  'typedecl',
  'consts',
  'axiomatization',
  'inductive',
  'inductive_set',
  'coinductive',
  'coinductive_set',
  'lift_definition',
  'quotient_type',
  'quotient_definition',
  'free_constructors',
  'locale',
  'class',
  'context',
  'bundle',
  'open_bundle',
  'instantiation',
  'overloading',
  'specification',
  'method',
  'experiment',
];

const OTHER_COMMANDS = [
  'instance',
  'subclass',
  'termination',
  'declare',
  'notation',
  'no_notation',
  'syntax',
  'no_syntax',
  'translations',
  'no_translations',
  'type_notation',
  'no_type_notation',
  'unbundle',
  'include',
  'including',
  'hide_const',
  'hide_type',
  'hide_fact',
  'hide_class',
  'value',
  'term',
  'typ',
  'thm',
  'prop',
  'find_theorems',
  'find_consts',
  'print_theorems',
  'print_cases',
  'print_statement',
  'export_code',
  'code_printing',
  'code_identifier',
  'code_datatype',
  'code_reserved',
  'setup_lifting',
  'nitpick',
  'nitpick_params',
  'sledgehammer',
  'sledgehammer_params',
  'quickcheck',
  'quickcheck_params',
  'nunchaku',
  'try',
  'try0',
  'export_generated_files',
  'generate_file',
  'qualified',
  'private',
];

const PROOF_COMMANDS = [
  'proof',
  'qed',
  'by',
  'apply',
  'apply_end',
  'done',
  'using',
  'unfolding',
  'with',
  'from',
  'then',
  'hence',
  'thus',
  'have',
  'show',
  'obtain',
  'fix',
  'assume',
  'presume',
  'define',
  'let',
  'note',
  'moreover',
  'ultimately',
  'also',
  'finally',
  'next',
  'case',
  'consider',
  'subgoal',
  'defer',
  'prefer',
  'back',
  'guess',
  'interpret',
  'supply',
  'write',
  'focus',
];

const PROOF_TERMINATORS = ['sorry', 'oops'];

const MINOR_KEYWORDS = [
  'and',
  'assumes',
  'shows',
  'fixes',
  'obtains',
  'where',
  'for',
  'is',
  'if',
  'in',
  'at',
  'defines',
  'notes',
  'constrains',
  'overloaded',
  'morphisms',
  'binds',
  'monos',
  'rewrites',
  'opening',
  'when',
  'structure',
  'infix',
  'infixl',
  'infixr',
  'output',
  'pervasive',
  'open',
  'arbitrary',
  'rule',
  'premises',
  'avoids',
  'parametric',
  'unchecked',
];

const PROOF_METHODS = [
  'auto',
  'simp',
  'simp_all',
  'blast',
  'force',
  'fastforce',
  'fast',
  'slowsimp',
  'bestsimp',
  'best',
  'metis',
  'meson',
  'smt',
  'argo',
  'arith',
  'linarith',
  'presburger',
  'algebra',
  'order',
  'iprover',
  'clarsimp',
  'clarify',
  'safe',
  'induct',
  'induction',
  'coinduct',
  'coinduction',
  'cases',
  'induct_tac',
  'case_tac',
  'rule_tac',
  'erule_tac',
  'drule_tac',
  'frule_tac',
  'rename_tac',
  'erule',
  'drule',
  'frule',
  'intro',
  'elim',
  'subst',
  'unfold',
  'fold',
  'insert',
  'assumption',
  'standard',
  'eval',
  'code_simp',
  'normalization',
  'unfold_locales',
  'intro_classes',
  'transfer',
  'transfer_prover',
  'lifting',
  'descending',
  'eventually_elim',
  'measurable',
  'sos',
  'approximation',
  'fact',
  'this',
  'rule',
  'contradiction',
  'succeed',
  'fail',
  'atomize',
  'atomize_elim',
  'nitpick',
  'sorry',
];

const INNER_KEYWORDS = [
  'if',
  'then',
  'else',
  'let',
  'in',
  'case',
  'of',
  'SOME',
  'THE',
  'ALL',
  'EX',
  'LEAST',
  'GREATEST',
  'Max',
  'Min',
  'Sup',
  'Inf',
];
const INNER_CONSTANTS = ['True', 'False', 'undefined'];
const BUILTIN_TYPES = [
  'bool',
  'nat',
  'int',
  'rat',
  'real',
  'complex',
  'list',
  'set',
  'option',
  'prop',
  'fun',
  'unit',
  'prod',
  'sum',
  'string',
  'char',
  'multiset',
];

export default {
  $schema: 'https://raw.githubusercontent.com/martinring/tmlanguage/master/tmlanguage.json',
  name: 'Isabelle',
  scopeName: 'source.isabelle',
  fileTypes: ['thy'],
  patterns: [{ include: '#outer' }],
  repository: {
    outer: {
      patterns: [
        { include: '#comment' },
        { include: '#formal-comment' },
        { include: '#document' },
        { include: '#ml' },
        { include: '#theory-header' },
        { include: '#theory-imports' },
        { include: '#named-command' },
        { include: '#fact-label' },
        { include: '#proof-method' },
        {
          name: 'keyword.control.theory.isabelle',
          match: words(THEORY_KEYWORDS),
        },
        {
          name: 'storage.type.definition.isabelle',
          match: words(DEFINITION_COMMANDS),
        },
        {
          name: 'keyword.control.proof.isabelle',
          match: words(PROOF_COMMANDS),
        },
        {
          name: 'invalid.deprecated.proof.isabelle',
          match: words(PROOF_TERMINATORS),
        },
        {
          name: 'keyword.other.command.isabelle',
          match: words([...THEOREM_COMMANDS, ...OTHER_COMMANDS]),
        },
        { include: '#outer-type' },
        { include: '#outer-bare-type' },
        {
          name: 'keyword.other.minor.isabelle',
          match: words(MINOR_KEYWORDS),
        },
        { include: '#attributes' },
        { include: '#string' },
        { include: '#term-cartouche' },
        { include: '#control-symbol' },
        { name: 'keyword.control.proof.isabelle', match: '(?<![.])\\.{1,2}(?![.])' },
        { include: '#number' },
        { include: '#type-variable' },
        { include: '#schematic-variable' },
        { include: '#symbol' },
        { name: 'keyword.operator.isabelle', match: '[|=:*+-]|::' },
      ],
    },

    comment: {
      name: 'comment.block.isabelle',
      begin: '\\(\\*',
      end: '\\*\\)',
      patterns: [{ include: '#comment' }],
    },

    'formal-comment': {
      name: 'comment.line.formal.isabelle',
      begin: '(?:\\\\<comment>|—|\\\\<\\^cancel>|⌦|\\\\<\\^marker>|✐)\\s*' + `(${OPEN})`,
      beginCaptures: { 1: { name: 'punctuation.definition.comment.begin.isabelle' } },
      end: CLOSE,
      endCaptures: { 0: { name: 'punctuation.definition.comment.end.isabelle' } },
      patterns: [{ include: '#text-cartouche-body' }],
    },

    document: {
      begin: `(${words(DOCUMENT_COMMANDS)})\\s*(?:(\\(in\\s+${LONG_IDENT}\\))\\s*)?(${OPEN})`,
      beginCaptures: {
        1: { name: 'keyword.other.document.isabelle' },
        2: { name: 'meta.target.isabelle' },
        3: { name: 'punctuation.definition.string.begin.isabelle' },
      },
      end: CLOSE,
      endCaptures: { 0: { name: 'punctuation.definition.string.end.isabelle' } },
      contentName: 'comment.block.documentation.isabelle',
      patterns: [{ include: '#text-cartouche-body' }],
    },

    'text-cartouche-body': {
      patterns: [
        { include: '#antiquotation' },
        { include: '#control-symbol' },
        {
          begin: OPEN,
          end: CLOSE,
          patterns: [{ include: '#text-cartouche-body' }],
        },
      ],
    },

    antiquotation: {
      begin: `(@\\{)(${IDENT})`,
      beginCaptures: {
        1: { name: 'punctuation.section.embedded.begin.isabelle' },
        2: { name: 'entity.name.function.antiquotation.isabelle' },
      },
      end: '\\}',
      endCaptures: { 0: { name: 'punctuation.section.embedded.end.isabelle' } },
      name: 'meta.embedded.antiquotation.isabelle',
      patterns: [{ include: '#string' }, { include: '#term-cartouche' }],
    },

    ml: {
      begin: `(${words(ML_COMMANDS)})\\s*(${OPEN})`,
      beginCaptures: {
        1: { name: 'keyword.other.ml.isabelle' },
        2: { name: 'punctuation.section.embedded.begin.isabelle' },
      },
      end: CLOSE,
      endCaptures: { 0: { name: 'punctuation.section.embedded.end.isabelle' } },
      contentName: 'source.ml.embedded.isabelle',
      patterns: [{ include: '#ml-body' }],
    },

    'ml-body': {
      patterns: [
        { include: '#comment' },
        { include: '#antiquotation' },
        { include: '#control-antiquotation' },
        {
          name: 'string.quoted.double.ml.isabelle',
          begin: '"',
          end: '"',
          patterns: [{ match: '\\\\.', name: 'constant.character.escape.isabelle' }],
        },
        {
          name: 'keyword.other.ml.isabelle',
          match: words([
            'val',
            'fun',
            'let',
            'in',
            'end',
            'local',
            'structure',
            'signature',
            'struct',
            'sig',
            'open',
            'if',
            'then',
            'else',
            'case',
            'of',
            'fn',
            'and',
            'datatype',
            'type',
            'exception',
            'raise',
            'handle',
            'andalso',
            'orelse',
          ]),
        },
        { begin: OPEN, end: CLOSE, patterns: [{ include: '#ml-body' }] },
      ],
    },

    'theory-header': {
      match: `(${words(['theory', 'locale', 'class', 'context', 'bundle', 'open_bundle', 'experiment'])})\\s+(${LONG_IDENT})`,
      captures: {
        1: { name: 'keyword.control.theory.isabelle' },
        2: { name: 'entity.name.namespace.isabelle' },
      },
    },

    'theory-imports': {
      begin: words(['imports']),
      beginCaptures: { 0: { name: 'keyword.control.theory.isabelle' } },
      end: `(?=${words(['keywords', 'abbrevs', 'begin'])})`,
      patterns: [
        { include: '#comment' },
        {
          name: 'string.quoted.double.isabelle',
          begin: '"',
          end: '"',
          contentName: 'entity.name.namespace.isabelle',
        },
        { name: 'entity.name.namespace.isabelle', match: LONG_IDENT },
      ],
    },

    // `have p: "…"`, `and sqrt_rat: "…"`: the label of a fact or assumption.
    'fact-label': {
      match: `(${words(['have', 'show', 'hence', 'thus', 'assume', 'presume', 'obtain', 'define', 'note', 'consider', 'and', 'where', 'assumes', 'shows', 'obtains', 'defines', 'fixes', 'interpret'])})\\s+(${LONG_IDENT})(?=\\s*(?:\\[[^\\]]*\\])?\\s*:(?!:))`,
      captures: {
        1: { patterns: [{ include: '$self' }] },
        2: { name: 'entity.name.label.isabelle' },
      },
    },

    'named-command': {
      match: `(${words([...THEOREM_COMMANDS, ...DEFINITION_COMMANDS])})\\s+(?:\\(\\s*(?:in|open)\\s+${LONG_IDENT}\\s*\\)\\s*)?(?!${words([...MINOR_KEYWORDS])})(${LONG_IDENT})`,
      captures: {
        1: { patterns: [{ include: '#outer-command-name' }] },
        2: { name: 'entity.name.function.isabelle' },
      },
    },

    'outer-command-name': {
      patterns: [
        { name: 'storage.type.definition.isabelle', match: words(DEFINITION_COMMANDS) },
        { name: 'keyword.other.command.isabelle', match: '.+' },
      ],
    },

    'proof-method': {
      // A method expression runs from `by`/`apply`/`proof` to the end of the line.
      begin: words(['by', 'apply', 'apply_end', 'proof']),
      beginCaptures: { 0: { name: 'keyword.control.proof.isabelle' } },
      end: `$|(?=${words(['qed', 'done', 'next', 'by'])})`,
      patterns: [
        { include: '#comment' },
        { include: '#formal-comment' },
        { include: '#string' },
        { include: '#term-cartouche' },
        { name: 'keyword.control.proof.isabelle', match: '-(?=\\s|$)' },
        { include: '#method-body' },
      ],
    },

    'method-body': {
      patterns: [
        {
          begin: '\\(',
          end: '\\)',
          patterns: [
            { include: '#comment' },
            { include: '#string' },
            { include: '#term-cartouche' },
            { include: '#attributes' },
            { include: '#method-body' },
          ],
        },
        {
          name: 'keyword.other.minor.isabelle',
          match:
            words([
              'add',
              'del',
              'only',
              'simp',
              'intro',
              'elim',
              'dest',
              'arbitrary',
              'rule',
              'taking',
              'in',
            ]) + '(?=\\s*:)',
        },
        { name: 'support.function.method.isabelle', match: words(PROOF_METHODS) },
        { name: 'keyword.operator.method.isabelle', match: '[,;|?+]|\\[\\d*\\]' },
        { name: 'variable.other.fact.isabelle', match: LONG_IDENT },
      ],
    },

    attributes: {
      begin: '\\[(?![|\\]])',
      end: '\\]',
      name: 'meta.attribute.isabelle',
      patterns: [
        { include: '#string' },
        { include: '#term-cartouche' },
        { name: 'entity.other.attribute-name.isabelle', match: `(?<=\\[|,)\\s*${LONG_IDENT}` },
        {
          name: 'keyword.other.minor.isabelle',
          match: words([
            'of',
            'OF',
            'where',
            'THEN',
            'symmetric',
            'rule_format',
            'unfolded',
            'folded',
            'simplified',
            'add',
            'del',
          ]),
        },
        { name: 'punctuation.separator.isabelle', match: ',' },
        { include: '#inner-atoms' },
      ],
    },

    string: {
      name: 'string.quoted.double.isabelle',
      begin: '"',
      beginCaptures: { 0: { name: 'punctuation.definition.string.begin.isabelle' } },
      end: '"',
      endCaptures: { 0: { name: 'punctuation.definition.string.end.isabelle' } },
      patterns: [{ include: '#inner' }],
    },

    'term-cartouche': {
      name: 'string.other.cartouche.isabelle',
      begin: OPEN,
      beginCaptures: { 0: { name: 'punctuation.definition.string.begin.isabelle' } },
      end: CLOSE,
      endCaptures: { 0: { name: 'punctuation.definition.string.end.isabelle' } },
      patterns: [
        { include: '#formal-comment' },
        { begin: OPEN, end: CLOSE, patterns: [{ include: '#inner' }] },
        { include: '#inner' },
      ],
    },

    // Inner syntax: HOL terms and types inside "…" or ‹…›.
    inner: {
      patterns: [
        { include: '#comment' },
        { include: '#formal-comment' },
        { include: '#control-antiquotation' },
        { name: 'constant.character.escape.isabelle', match: '\\\\"' },
        { include: '#type-annotation' },
        { include: '#inner-atoms' },
      ],
    },

    'inner-atoms': {
      patterns: [
        { name: 'keyword.other.inner.isabelle', match: words(INNER_KEYWORDS) },
        { name: 'constant.language.isabelle', match: words(INNER_CONSTANTS) },
        {
          name: 'keyword.operator.binder.isabelle',
          match: `\\\\<lambda>|λ|%(?=\\s*${IDENT}|\\s*\\()`,
        },
        { include: '#schematic-variable' },
        { include: '#type-variable' },
        { include: '#number' },
        { name: 'keyword.operator.isabelle', match: OPERATOR_SYMBOL },
        { name: 'punctuation.isabelle', match: PUNCTUATION_SYMBOL },
        {
          name: 'keyword.operator.isabelle',
          match: '-->|<-->|==>|=>|\\\\<\\^sub>|\\\\<\\^sup>|<->|->|<=|>=|~=|!=|[=<>&|~!+*/^@#-]+',
        },
        { name: 'variable.other.isabelle', match: LONG_IDENT },
        { include: '#control-symbol' },
      ],
    },

    'type-annotation': {
      begin: `(::|${symbolAlternative(['Colon'])})`,
      beginCaptures: { 0: { name: 'keyword.operator.type.isabelle' } },
      end: `(?=[),\\]"}]|${CLOSE}|\\s(?:${symbolAlternative(['and', 'or', 'Longrightarrow', 'longrightarrow', 'in', 'noteq'])}|[=<>&|]|-->|==>))|(?=\\.\\s)`,
      patterns: [
        { name: 'support.type.isabelle', match: words(BUILTIN_TYPES) },
        { include: '#type-variable' },
        {
          name: 'keyword.operator.type.isabelle',
          match: `=>|${symbolAlternative(['Rightarrow', 'times'])}|\\*`,
        },
        { name: 'entity.name.type.isabelle', match: LONG_IDENT },
        { begin: '\\(', end: '\\)', patterns: [{ include: '#type-annotation-body' }] },
      ],
    },

    // `name :: "type"` at the outer level: the quoted text is a type, not a term.
    'outer-type': {
      begin: `(::)\\s*(?:(")|(${OPEN}))`,
      beginCaptures: {
        1: { name: 'keyword.operator.type.isabelle' },
        2: { name: 'punctuation.definition.string.begin.isabelle' },
        3: { name: 'punctuation.definition.string.begin.isabelle' },
      },
      end: `"|${CLOSE}`,
      endCaptures: { 0: { name: 'punctuation.definition.string.end.isabelle' } },
      contentName: 'string.quoted.double.isabelle meta.type.isabelle',
      patterns: [{ include: '#comment' }, { include: '#type-annotation-body' }],
    },

    // `fixes p :: nat`: an unquoted type name after `::`.
    'outer-bare-type': {
      match: `(::)\\s*(?:(${words(BUILTIN_TYPES)})|(${LONG_IDENT}))`,
      captures: {
        1: { name: 'keyword.operator.type.isabelle' },
        2: { name: 'support.type.isabelle' },
        3: { name: 'entity.name.type.isabelle' },
      },
    },

    'schematic-variable': {
      name: 'variable.other.schematic.isabelle',
      match: `\\?${IDENT}(?:\\.\\d+)?`,
    },

    'type-annotation-body': {
      patterns: [
        { name: 'support.type.isabelle', match: words(BUILTIN_TYPES) },
        { include: '#type-variable' },
        {
          name: 'keyword.operator.type.isabelle',
          match: `=>|${symbolAlternative(['Rightarrow', 'times'])}|\\*`,
        },
        { name: 'entity.name.type.isabelle', match: LONG_IDENT },
        { begin: '\\(', end: '\\)', patterns: [{ include: '#type-annotation-body' }] },
      ],
    },

    'control-antiquotation': {
      begin: `(\\\\<\\^(?:term|typ|prop|const|const_name|type_name|class|thm|text|theory|locale|binding|method|cterm|ctyp|cprop|syntax_const|keyword|command_keyword|named_theorems|context|here|make_string|print|assert|tvar|var|Const|Const_|Const_fn|Type|Type_fn|instantiate)>|❙)\\s*(${OPEN})`,
      beginCaptures: {
        1: { name: 'entity.name.function.antiquotation.isabelle' },
        2: { name: 'punctuation.section.embedded.begin.isabelle' },
      },
      end: CLOSE,
      endCaptures: { 0: { name: 'punctuation.section.embedded.end.isabelle' } },
      patterns: [{ include: '#inner' }],
    },

    'control-symbol': {
      name: 'support.function.control.isabelle',
      match: '\\\\<\\^[A-Za-z][A-Za-z0-9_]*>',
    },

    'type-variable': {
      name: 'variable.other.type.isabelle',
      match: `\\?*'${IDENT}`,
    },

    number: {
      name: 'constant.numeric.isabelle',
      match: `(?<![\\w'.])(?:0x[0-9A-Fa-f]+|\\d+(?:\\.\\d+)?)(?![\\w'])`,
    },

    symbol: {
      patterns: [
        { name: 'keyword.operator.isabelle', match: OPERATOR_SYMBOL },
        { name: 'punctuation.isabelle', match: PUNCTUATION_SYMBOL },
      ],
    },
  },
};
