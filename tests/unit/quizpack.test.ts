import { describe, expect, it } from 'vitest';
import {
  buildQuizpack,
  parseQuizpack,
  QUIZPACK_MAX_BYTES,
  quizpackFileName,
  type ConfigQuestion,
  type RoomConfig,
} from '../../shared/quizpack/quizpack';
import { findBankQuestion } from '../../shared/questions/catalog';

/** Uma pergunta do banco exatamente como está no catálogo. */
const fromBank = (id: string): ConfigQuestion => {
  const original = findBankQuestion(id)!;
  return { text: original.text, kind: original.kind, rating: original.rating, bankId: id };
};

/** Pergunta de cartas normal (o tipo do modo da sala de exemplo). */
const card = (text: string, extra: Partial<ConfigQuestion> = {}): ConfigQuestion => ({
  text,
  kind: 'cards',
  rating: 'normal',
  ...extra,
});

/** JSON solto, para os testes adulterarem o arquivo à vontade. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonDocument = Record<string, any>;

const NOW = new Date('2026-12-18T10:00:00.000Z');

const CONFIG: RoomConfig = {
  name: 'Churrasco do sábado',
  hostName: 'João',
  mode: 'cards',
  settings: {
    maxPlayers: 8,
    autoAdvance: false,
    allowEditAnswer: true,
    answerTimeLimitSec: 45,
    votingTiming: 'each',
    cardRating: 'adult',
    resetHandEachQuestion: true,
    handResetLimit: null,
    anonymousAnswers: true,
    anonymousVotes: true,
    allowSelfVote: false,
    allowOwnAnswerVote: true,
    shuffleOrder: 'bank',
    questionTarget: 10,
    theme: 'kraft',
    hostPlays: true,
    packs: ['amigos', 'faculdade'],
  },
  questions: [
    card('Qual seria o pior nome para um cachorro?'),
    card('  Espaços  no começo, no meio   e no fim  ', { rating: 'adult' }),
    card('Complete a frase:\n"Eu nunca..."\n\nResponda rápido!'),
    card('Acentuação: ação, pão, você, crème brûlée, ñ, ü — e emoji 🐶🎉'),
    card('Pontuação estranha?!... (sim) [não] {talvez} <b>negrito?</b> & "aspas" \'simples\'', {
      rating: 'adult',
    }),
    card('Tabulação\taqui'),
    fromBank('cn001'),
    fromBank('ca002'),
  ],
};

function exported(config: RoomConfig = CONFIG): string {
  const result = buildQuizpack(config, { now: NOW, appVersion: '1.1.0' });
  if (!result.ok) throw new Error(result.error);
  return result.json;
}

/** Arquivo exportado com uma alteração, para simular arquivos adulterados. */
function tampered(change: (document: JsonDocument) => void): string {
  const document = JSON.parse(exported()) as JsonDocument;
  change(document);
  return JSON.stringify(document);
}

function rejectionOf(text: string): string {
  const result = parseQuizpack(text);
  if (result.ok) throw new Error('O arquivo deveria ter sido recusado.');
  return result.error;
}

describe('exportar e importar (.quizpack)', () => {
  it('a ida e volta devolve tudo idêntico: textos, ordem e configurações', () => {
    const result = parseQuizpack(exported());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config).toEqual(CONFIG);
    expect(result.info).toEqual({ exportedAt: NOW.toISOString(), appVersion: '1.1.0' });
  });

  it('o arquivo tem o formato e a versão, e não tem jogadores, respostas nem votos', () => {
    const document = JSON.parse(exported()) as JsonDocument;
    expect(document.format).toBe('quizpack');
    expect(document.version).toBe(7);
    expect(document.room.settings.answerTimeLimitSec).toBe(45);
    expect(document.room.questions[2]).toEqual({ order: 3, ...CONFIG.questions[2] });
    expect(exported()).not.toMatch(/"(players|answers|votes|scores|\w*token)"/i);
  });

  it('perguntas em branco do editor ficam de fora, sem mexer nas outras', () => {
    const result = parseQuizpack(
      exported({ ...CONFIG, questions: [card('Primeira?'), card('   '), card('Segunda?')] }),
    );
    expect(result.ok && result.config.questions).toEqual([card('Primeira?'), card('Segunda?')]);
  });

  it('aceita sala sem nome e sem perguntas (rascunho no começo)', () => {
    const result = parseQuizpack(exported({ ...CONFIG, name: '', hostName: '', questions: [] }));
    expect(result.ok).toBe(true);
  });

  it('o nome do arquivo não importa: o conteúdo é que vale', () => {
    // O mesmo conteúdo, "renomeado", é aceito; a função nem recebe o nome do arquivo.
    expect(parseQuizpack(exported()).ok).toBe(true);
    expect(quizpackFileName('Churrasco do Sábado!!')).toBe('churrasco-do-sabado.quizpack');
    expect(quizpackFileName('')).toBe('sala.quizpack');
  });

  /** Volta o documento atual para o formato da versão 4 (antes dos tipos de pergunta). */
  const toV4 = (d: JsonDocument) => {
    d.version = 4;
    for (const key of [
      'allowSelfVote',
      'allowOwnAnswerVote',
      'shuffleOrder',
      'questionTarget',
      'anonymousVotes',
      'theme',
      'hostPlays',
      'packs',
    ]) {
      delete d.room.settings[key];
    }
    for (const question of d.room.questions) {
      delete question.kind;
      delete question.rating;
      delete question.bankId;
    }
  };

  /** Volta o documento atual para o formato da versão 2 (antes dos modos de jogo). */
  const toV2 = (d: JsonDocument) => {
    toV4(d);
    d.version = 2;
    delete d.room.mode;
    for (const key of [
      'votingTiming',
      'cardRating',
      'resetHandEachQuestion',
      'handResetLimit',
      'anonymousAnswers',
    ]) {
      delete d.room.settings[key];
    }
  };

  it('arquivos da versão 2 viram o modo tradicional com votação no final', () => {
    const result = parseQuizpack(tampered(toV2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.mode).toBe('classic');
    expect(result.config.settings).toMatchObject({
      votingTiming: 'end',
      cardRating: 'normal',
      resetHandEachQuestion: false,
      handResetLimit: 1,
      answerTimeLimitSec: 45,
    });
    // Um arquivo da versão 2 com "mode" é um campo inesperado para aquela versão.
    expect(
      rejectionOf(
        tampered((d) => {
          toV2(d);
          d.room.mode = 'cards';
        }),
      ),
    ).toMatch(/não reconhece/);
  });

  it('arquivos da versão 3 (antes das respostas anônimas) mostram os autores', () => {
    const result = parseQuizpack(
      tampered((d) => {
        toV4(d);
        d.version = 3;
        delete d.room.settings.anonymousAnswers;
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.settings.anonymousAnswers).toBe(false);
    expect(result.config.mode).toBe('cards');
    // Na versão atual, a opção é obrigatória e precisa ser sim ou não.
    expect(rejectionOf(tampered((d) => delete d.room.settings.anonymousAnswers))).toMatch(
      /respostas anônimas/,
    );
    expect(rejectionOf(tampered((d) => (d.room.settings.anonymousAnswers = 'sim')))).toMatch(
      /respostas anônimas/,
    );
  });

  it('modo e opções de cartas inválidos são recusados', () => {
    expect(rejectionOf(tampered((d) => (d.room.mode = 'roleta')))).toMatch(/Modo de jogo/);
    expect(rejectionOf(tampered((d) => (d.room.settings.handResetLimit = 9)))).toMatch(
      /no máximo 3/,
    );
    expect(rejectionOf(tampered((d) => (d.room.settings.cardRating = 'extremo')))).toMatch(
      /Modalidade/,
    );
  });

  it('arquivos da versão 1 (sem tempo para responder) são migrados para "sem limite"', () => {
    const v1 = tampered((d) => {
      toV2(d);
      d.version = 1;
      delete d.room.settings.answerTimeLimitSec;
    });
    const result = parseQuizpack(v1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.settings.answerTimeLimitSec).toBeNull();
    // Viram perguntas normais de escrita (o modo tradicional), com os mesmos textos.
    expect(result.config.questions).toEqual(
      CONFIG.questions.map((question) => ({
        text: question.text,
        kind: 'write',
        rating: 'normal',
      })),
    );
    // A migração não abre brecha: campo estranho num arquivo antigo continua recusado.
    const v1Extra = tampered((d) => {
      toV2(d);
      d.version = 1;
      delete d.room.settings.answerTimeLimitSec;
      d.room.settings.bonus = 99;
    });
    expect(rejectionOf(v1Extra)).toMatch(/bonus/);
  });

  it('aceita "sem limite" de tempo e recusa tempos fora da faixa', () => {
    expect(
      parseQuizpack(
        exported({ ...CONFIG, settings: { ...CONFIG.settings, answerTimeLimitSec: null } }),
      ).ok,
    ).toBe(true);
    expect(rejectionOf(tampered((d) => (d.room.settings.answerTimeLimitSec = 5)))).toMatch(
      /pelo menos 10/,
    );
    expect(rejectionOf(tampered((d) => (d.room.settings.answerTimeLimitSec = 601)))).toMatch(
      /no máximo 600/,
    );
    expect(rejectionOf(tampered((d) => (d.room.settings.answerTimeLimitSec = '30')))).toMatch(
      /número de segundos/,
    );
    expect(rejectionOf(tampered((d) => delete d.room.settings.answerTimeLimitSec))).toMatch(
      /Falta a informação "tempo para responder"/,
    );
  });

  it('aceita o arquivo com a marca BOM que alguns editores colocam no começo', () => {
    expect(parseQuizpack(`\uFEFF${exported()}`).ok).toBe(true);
  });
});

describe('arquivos inválidos são recusados com uma mensagem clara', () => {
  it('JSON malformado ou vazio', () => {
    expect(rejectionOf('{"format": "quizpack",')).toMatch(/corrompido/);
    expect(rejectionOf('')).toMatch(/corrompido/);
    expect(rejectionOf('[]')).toMatch(/não é uma configuração/);
    expect(rejectionOf('"texto"')).toMatch(/não é uma configuração/);
  });

  it('outro formato ou versão desconhecida', () => {
    expect(rejectionOf(tampered((d) => (d.format = 'kahoot')))).toMatch(/não é uma configuração/);
    expect(rejectionOf(tampered((d) => (d.version = 8)))).toMatch(/versão mais nova/);
    expect(rejectionOf(tampered((d) => (d.version = '1')))).toMatch(/versão do arquivo é inválida/);
    expect(rejectionOf(tampered((d) => (d.version = 0)))).toMatch(/versão do arquivo é inválida/);
  });

  it('propriedades inesperadas em qualquer nível', () => {
    expect(rejectionOf(tampered((d) => (d.extra = 1)))).toMatch(/não reconhece \(extra\)/);
    expect(rejectionOf(tampered((d) => (d.room.players = [])))).toMatch(/players/);
    expect(rejectionOf(tampered((d) => (d.room.settings.pontosEmDobro = true)))).toMatch(
      /pontosEmDobro/,
    );
    expect(rejectionOf(tampered((d) => (d.room.questions[0].answer = 'x')))).toMatch(/answer/);
  });

  it('chaves que poderiam alterar objetos do JavaScript', () => {
    const base = exported();
    for (const key of ['__proto__', 'constructor', 'prototype']) {
      const attack = base.replace('"room": {', `"room": { "${key}": { "isAdmin": true },`);
      expect(rejectionOf(attack)).toMatch(/não permitido/);
    }
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('campos obrigatórios ausentes e tipos errados', () => {
    expect(rejectionOf(tampered((d) => delete d.room.settings.maxPlayers))).toMatch(/Falta/);
    expect(rejectionOf(tampered((d) => (d.room.settings.autoAdvance = 'sim')))).toMatch(
      /sim ou não/,
    );
    expect(rejectionOf(tampered((d) => (d.room.settings.maxPlayers = 12.5)))).toMatch(/inteiro/);
    expect(rejectionOf(tampered((d) => (d.room.questions[0].text = 42)))).toMatch(/Pergunta 1/);
    expect(rejectionOf(tampered((d) => (d.metadata.exportedAt = 'ontem')))).toMatch(/Data/);
  });

  it('valores fora dos limites do jogo', () => {
    expect(rejectionOf(tampered((d) => (d.room.settings.maxPlayers = 500)))).toMatch(/no máximo/);
    expect(rejectionOf(tampered((d) => (d.room.settings.maxPlayers = 1)))).toMatch(/pelo menos/);
    expect(rejectionOf(tampered((d) => (d.room.questions[1].text = 'x'.repeat(201))))).toMatch(
      /Pergunta 2: .*200 caracteres/,
    );
    expect(rejectionOf(tampered((d) => (d.room.questions[0].text = '   ')))).toMatch(/vazio/);
    expect(rejectionOf(tampered((d) => (d.room.name = 'x'.repeat(41))))).toMatch(/40 caracteres/);
    expect(
      rejectionOf(
        tampered((d) => {
          d.room.questions = Array.from({ length: 51 }, (_, i) => ({
            order: i + 1,
            text: 'Q?',
            kind: 'cards',
            rating: 'normal',
          }));
        }),
      ),
    ).toMatch(/mais de 50 perguntas/);
  });

  it('ordem com lacunas ou repetida', () => {
    expect(rejectionOf(tampered((d) => (d.room.questions[1].order = 5)))).toMatch(/fora de ordem/);
    expect(rejectionOf(tampered((d) => (d.room.questions[1].order = 1)))).toMatch(/fora de ordem/);
  });

  it('caracteres de controle escondidos', () => {
    expect(rejectionOf(tampered((d) => (d.room.questions[0].text = 'Oi\u0000?')))).toMatch(
      /caracteres inválidos/,
    );
    expect(rejectionOf(tampered((d) => (d.room.name = 'Sala\nnova')))).toMatch(
      /caracteres inválidos/,
    );
  });

  it('arquivo grande demais é recusado antes de ser interpretado', () => {
    const huge = `{"format":"quizpack","padding":"${'x'.repeat(QUIZPACK_MAX_BYTES)}"}`;
    expect(rejectionOf(huge)).toMatch(/grande demais/);
  });

  it('HTML e scripts nas perguntas são só texto: voltam iguais, sem nada ser executado', () => {
    const text = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    const result = parseQuizpack(exported({ ...CONFIG, questions: [card(text)] }));
    expect(result.ok && result.config.questions[0]?.text).toBe(text);
  });
});

describe('exportar e importar salas de cada modo (versão 5 e 6)', () => {
  const base = CONFIG.settings;
  const room = (mode: RoomConfig['mode'], questions: ConfigQuestion[]): RoomConfig => ({
    ...CONFIG,
    mode,
    settings: { ...base, votingTiming: 'end', allowSelfVote: true, allowOwnAnswerVote: false },
    questions,
  });
  const roundTrip = (config: RoomConfig) => {
    const result = parseQuizpack(exported(config));
    if (!result.ok) throw new Error(result.error);
    return result.config;
  };

  const classic = room('classic', [
    fromBank('wn010'),
    { text: 'O que nunca se diz no primeiro encontro?', kind: 'write', rating: 'adult' },
  ]);
  const cards = room('cards', [
    fromBank('cn004'),
    { text: 'Minha terapeuta desistiu por causa de ______.', kind: 'cards', rating: 'adult' },
  ]);
  const likely = room('likely', [
    { text: 'Quem dormiria no próprio aniversário?', kind: 'vote', rating: 'normal' },
    fromBank('va003'),
  ]);
  const custom: RoomConfig = {
    ...room('custom', [
      { text: 'Escrita minha?', kind: 'write', rating: 'normal' },
      fromBank('va011'),
      fromBank('cn020'),
      fromBank('wa005'),
      { text: 'Carta minha ______.', kind: 'cards', rating: 'adult' },
      { text: 'Votação minha?', kind: 'vote', rating: 'normal' },
    ]),
    settings: {
      ...base,
      votingTiming: 'each',
      allowSelfVote: false,
      allowOwnAnswerVote: true,
      shuffleOrder: 'all',
      questionTarget: 12,
    },
  };

  it.each([
    ['tradicional', classic],
    ['de cartas', cards],
    ['de votação (Quem é Mais Provável?)', likely],
    ['personalizada com os três tipos', custom],
  ])(
    'sala %s: exporta e importa igual, com tipos, classificações, ordem e configurações',
    (_, config) => {
      const back = roundTrip(config);
      expect(back).toEqual(config);
      expect(back.questions.map((question) => question.text)).toEqual(
        config.questions.map((question) => question.text),
      );
      expect(back.questions.map((question) => question.rating)).toEqual(
        config.questions.map((question) => question.rating),
      );
      expect(back.settings.allowSelfVote).toBe(config.settings.allowSelfVote);
      expect(back.settings.allowOwnAnswerVote).toBe(config.settings.allowOwnAnswerVote);
    },
  );

  it('a sala personalizada guarda os três tipos na ordem certa, sem perder nenhuma', () => {
    const back = roundTrip(custom);
    expect(back.mode).toBe('custom');
    expect(back.questions.map((question) => question.kind)).toEqual([
      'write',
      'vote',
      'cards',
      'write',
      'cards',
      'vote',
    ]);
    expect(back.settings).toMatchObject({ shuffleOrder: 'all', questionTarget: 12 });
  });

  it('fora do Personalizado, uma pergunta de outro tipo é recusada', () => {
    const document = JSON.parse(exported(classic)) as JsonDocument;
    document.room.questions[1].kind = 'vote';
    expect(rejectionOf(JSON.stringify(document))).toMatch(/não combina com o modo/);
  });

  it('tipo, classificação e origem inválidos são recusados com uma mensagem clara', () => {
    const change = (edit: (d: JsonDocument) => void) => {
      const document = JSON.parse(exported(custom)) as JsonDocument;
      edit(document);
      return rejectionOf(JSON.stringify(document));
    };
    expect(change((d) => (d.room.questions[0].kind = 'desenho'))).toMatch(
      /escrita, cartas ou votação/,
    );
    expect(change((d) => (d.room.questions[0].rating = '+21'))).toMatch(/normal ou \+18/);
    expect(change((d) => delete d.room.questions[0].rating)).toMatch(/classificação/);
    expect(change((d) => (d.room.questions[0].bankId = 'xyz'))).toMatch(/origem/);
    expect(change((d) => (d.room.questions[2].bankId = 'va011'))).toMatch(/duas vezes/);
    expect(change((d) => (d.room.settings.shuffleOrder = 'sempre'))).toMatch(/embaralhar/);
    expect(change((d) => (d.room.settings.questionTarget = 0))).toMatch(/pelo menos 1/);
    expect(change((d) => (d.room.settings.allowSelfVote = 'sim'))).toMatch(/si mesmo/);
  });

  it('arquivos da versão 4 viram perguntas normais do tipo do modo, com as regras de antes', () => {
    const document = JSON.parse(exported(likely)) as JsonDocument;
    document.version = 4;
    for (const key of [
      'allowSelfVote',
      'allowOwnAnswerVote',
      'shuffleOrder',
      'questionTarget',
      'anonymousVotes',
      'theme',
      'hostPlays',
      'packs',
    ]) {
      delete document.room.settings[key];
    }
    for (const question of document.room.questions) {
      delete question.kind;
      delete question.rating;
      delete question.bankId;
    }
    const result = parseQuizpack(JSON.stringify(document));
    if (!result.ok) throw new Error(result.error);
    expect(result.config.questions.every((q) => q.kind === 'vote' && q.rating === 'normal')).toBe(
      true,
    );
    expect(result.config.settings).toMatchObject({
      allowSelfVote: true,
      allowOwnAnswerVote: false,
      shuffleOrder: 'off',
      questionTarget: null,
    });
    // Um arquivo da versão 4 não tinha o modo Personalizado.
    document.room.mode = 'custom';
    expect(rejectionOf(JSON.stringify(document))).toMatch(/tipo da pergunta/);
  });
});

describe('versão 6: votação anônima, perguntas do banco e quantidade desejada', () => {
  const base: RoomConfig = {
    ...CONFIG,
    mode: 'classic',
    settings: { ...CONFIG.settings, questionTarget: 3, anonymousVotes: true },
    questions: [fromBank('wn001'), { text: 'Minha?', kind: 'write', rating: 'normal' }],
  };

  it('a votação anônima vai e volta no arquivo', () => {
    const result = parseQuizpack(exported(base));
    expect(result.ok && result.config.settings.anonymousVotes).toBe(true);
  });

  it('uma pergunta do banco alterada é recusada, com a mensagem certa', () => {
    const document = JSON.parse(exported(base)) as JsonDocument;
    document.room.questions[0].text = 'Texto mexido?';
    expect(rejectionOf(JSON.stringify(document))).toMatch(/igual à original/);
    document.room.questions[0].text = base.questions[0]!.text;
    document.room.questions[0].rating = 'adult';
    expect(rejectionOf(JSON.stringify(document))).toMatch(/igual à original/);
  });

  it('mais perguntas do que a quantidade desejada é recusado', () => {
    const document = JSON.parse(exported(base)) as JsonDocument;
    document.room.settings.questionTarget = 1;
    expect(rejectionOf(JSON.stringify(document))).toMatch(/mais do que a quantidade desejada/);
  });

  it('arquivos da versão 5 ganham a votação anônima desligada e não perdem perguntas', () => {
    const document = JSON.parse(exported(base)) as JsonDocument;
    document.version = 5;
    delete document.room.settings.anonymousVotes;
    for (const key of ['theme', 'hostPlays', 'packs']) delete document.room.settings[key];
    // Na 1.5.0 dava para mudar a classificação de uma pergunta do banco...
    document.room.questions[0].rating = 'adult';
    // ...e ficar com mais perguntas do que a quantidade desejada.
    document.room.settings.questionTarget = 1;
    const result = parseQuizpack(JSON.stringify(document));
    if (!result.ok) throw new Error(result.error);
    expect(result.config.settings.anonymousVotes).toBe(false);
    expect(result.config.settings.questionTarget).toBe(2);
    expect(result.config.questions[0]).toEqual({
      text: base.questions[0]!.text,
      kind: 'write',
      rating: 'adult',
    });
    expect(result.config.questions[1]).toEqual(base.questions[1]);
  });

  it('arquivos da versão 6 ganham o caderno, o administrador fora do jogo e todos os pacotes', () => {
    const document = JSON.parse(exported(base)) as JsonDocument;
    document.version = 6;
    for (const key of ['theme', 'hostPlays', 'packs']) delete document.room.settings[key];
    const result = parseQuizpack(JSON.stringify(document));
    if (!result.ok) throw new Error(result.error);
    expect(result.config.settings).toMatchObject({
      theme: 'notebook',
      hostPlays: false,
      packs: [],
    });
    expect(result.config.questions).toEqual(base.questions);
  });

  it('tema, administrador jogador e pacotes inválidos são recusados', () => {
    const tamper = (change: (d: JsonDocument) => void) => {
      const document = JSON.parse(exported(base)) as JsonDocument;
      change(document);
      return rejectionOf(JSON.stringify(document));
    };
    expect(tamper((d) => (d.room.settings.theme = 'neon'))).toMatch(/tema visual/);
    expect(tamper((d) => (d.room.settings.hostPlays = 'sim'))).toMatch(/Eu também vou jogar/);
    expect(tamper((d) => (d.room.settings.packs = ['amigos', 'amigos']))).toMatch(/repetidos/);
    expect(tamper((d) => (d.room.settings.packs = ['piratas']))).toMatch(/pacotes/);
  });
});
