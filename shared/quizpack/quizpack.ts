import { z } from 'zod';
import { APP_NAME } from '../config';
import { LIMITS } from '../game/limits';
import { textLength } from '../game/text';
import { ANSWER_TIME_MAX_SEC, ANSWER_TIME_MIN_SEC } from '../game/timing';

/*
 * Formato .quizpack: a configuração de uma sala (perguntas e opções) salva num
 * arquivo JSON, para preparar a partida com antecedência e importar depois.
 *
 * O arquivo vem de fora e é tratado como não confiável:
 * - o nome e a extensão do arquivo não importam, só o conteúdo;
 * - o tamanho é limitado antes de qualquer leitura;
 * - chaves perigosas (__proto__, constructor, prototype) derrubam a leitura;
 * - o esquema é estrito em todos os níveis: campo a mais, tipo errado ou valor
 *   fora do limite recusa o arquivo inteiro;
 * - nada do arquivo é executado ou interpretado como HTML: tudo é texto.
 *
 * Os textos não são corrigidos nem reformatados: o que foi exportado volta idêntico.
 */

export const QUIZPACK_FORMAT = 'quizpack';
export const QUIZPACK_VERSION = 4;
export const QUIZPACK_MAX_BYTES = 256 * 1024;
export const QUIZPACK_EXTENSION = '.quizpack';

/** Configuração da sala como fica no editor. */
export interface RoomConfig {
  /** Modo de jogo da sala. */
  mode: 'classic' | 'likely' | 'cards';
  name: string;
  hostName: string;
  settings: {
    maxPlayers: number;
    autoAdvance: boolean;
    allowEditAnswer: boolean;
    /** Segundos para responder cada pergunta; null é sem limite. */
    answerTimeLimitSec: number | null;
    votingTiming: 'end' | 'each';
    cardRating: 'normal' | 'adult';
    resetHandEachQuestion: boolean;
    handResetLimit: number | null;
    /** Tradicional: autores escondidos até o resultado de cada pergunta. */
    anonymousAnswers: boolean;
  };
  /** Textos das perguntas, na ordem, exatamente como foram digitados. */
  questions: string[];
}

export interface QuizpackInfo {
  exportedAt: string;
  appVersion: string;
}

export type QuizpackResult =
  { ok: true; config: RoomConfig; info: QuizpackInfo } | { ok: false; error: string };

// Caracteres de controle proibidos. Nas perguntas, quebra de linha, retorno e tabulação são permitidos.
// eslint-disable-next-line no-control-regex
const CONTROL_ANY = /[\u0000-\u001F\u007F-\u009F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_EXCEPT_LINES = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

function boundedText(
  max: number,
  what: string,
  options: { required: boolean; multiline: boolean },
) {
  return z
    .string({ error: `${what} precisa ser um texto.` })
    .refine((text) => textLength(text) <= max, `${what} passa de ${max} caracteres.`)
    .refine((text) => !options.required || text.trim().length > 0, `${what} está vazio.`)
    .refine(
      (text) => !(options.multiline ? CONTROL_EXCEPT_LINES : CONTROL_ANY).test(text),
      `${what} tem caracteres inválidos.`,
    );
}

const questionSchema = z
  .object({
    order: z.number({ error: 'A ordem da pergunta precisa ser um número.' }).int().min(1),
    text: boundedText(LIMITS.questionMaxLength, 'O texto da pergunta', {
      required: true,
      multiline: true,
    }),
  })
  .strict();

export const quizpackSchema = z
  .object({
    format: z.literal(QUIZPACK_FORMAT),
    version: z.literal(QUIZPACK_VERSION),
    metadata: z
      .object({
        application: z.literal(APP_NAME),
        appVersion: z
          .string()
          .regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, 'Versão do aplicativo inválida.'),
        exportedAt: z.iso.datetime({ error: 'Data de exportação inválida.' }),
      })
      .strict(),
    room: z
      .object({
        mode: z.enum(['classic', 'likely', 'cards'], { error: 'Modo de jogo desconhecido.' }),
        name: boundedText(LIMITS.roomNameMaxLength, 'O nome da sala', {
          required: false,
          multiline: false,
        }),
        hostName: boundedText(LIMITS.playerNameMaxLength, 'O nome do administrador', {
          required: false,
          multiline: false,
        }),
        settings: z
          .object({
            maxPlayers: z
              .number({ error: 'O máximo de jogadores precisa ser um número.' })
              .int('O máximo de jogadores precisa ser um número inteiro.')
              .min(
                LIMITS.minPlayers,
                `O máximo de jogadores precisa ser pelo menos ${LIMITS.minPlayers}.`,
              )
              .max(
                LIMITS.maxPlayersCap,
                `O máximo de jogadores pode ser no máximo ${LIMITS.maxPlayersCap}.`,
              ),
            autoAdvance: z.boolean({ error: 'A opção de avançar sozinho precisa ser sim ou não.' }),
            allowEditAnswer: z.boolean({
              error: 'A opção de trocar a resposta precisa ser sim ou não.',
            }),
            answerTimeLimitSec: z
              .number({ error: 'O tempo para responder precisa ser um número de segundos.' })
              .int('O tempo para responder precisa ser um número inteiro de segundos.')
              .min(
                ANSWER_TIME_MIN_SEC,
                `O tempo para responder precisa ser de pelo menos ${ANSWER_TIME_MIN_SEC} segundos.`,
              )
              .max(
                ANSWER_TIME_MAX_SEC,
                `O tempo para responder pode ser de no máximo ${ANSWER_TIME_MAX_SEC} segundos.`,
              )
              .nullable(),
            votingTiming: z.enum(['end', 'each'], { error: 'Momento da votação inválido.' }),
            cardRating: z.enum(['normal', 'adult'], { error: 'Modalidade das cartas inválida.' }),
            resetHandEachQuestion: z.boolean({
              error: 'A opção de reiniciar as cartas precisa ser sim ou não.',
            }),
            handResetLimit: z
              .number({ error: 'O limite de reinicializações precisa ser um número.' })
              .int()
              .min(0)
              .max(3, 'O limite de reinicializações pode ser no máximo 3.')
              .nullable(),
            anonymousAnswers: z.boolean({
              error: 'A opção de respostas anônimas precisa ser sim ou não.',
            }),
          })
          .strict(),
        questions: z
          .array(questionSchema)
          .max(LIMITS.maxQuestions, `O arquivo tem mais de ${LIMITS.maxQuestions} perguntas.`)
          .superRefine((questions, context) => {
            questions.forEach((question, index) => {
              if (question.order !== index + 1) {
                context.addIssue({
                  code: 'custom',
                  path: [index, 'order'],
                  message: 'As perguntas estão fora de ordem ou com numeração repetida.',
                });
              }
            });
          }),
      })
      .strict(),
  })
  .strict();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Migrações entre versões do formato: cada função recebe um arquivo da versão N
 * e devolve o mesmo conteúdo na versão N + 1, sem alterar o original. Se a estrutura
 * estiver estranha, a migração não mexe nela e o esquema recusa o arquivo depois.
 */
const MIGRATIONS: Record<number, (input: Record<string, unknown>) => Record<string, unknown>> = {
  // Versão 4: respostas anônimas. Arquivos antigos mostram os autores, como era antes.
  3: (input) => {
    const room = input.room;
    if (!isRecord(room) || !isRecord(room.settings)) return { ...input, version: 4 };
    return {
      ...input,
      version: 4,
      room: { ...room, settings: { ...room.settings, anonymousAnswers: false } },
    };
  },
  // Versão 3: modos de jogo e opções de votação e de cartas. Arquivos antigos são do
  // modo tradicional, com votação no final, como era antes.
  2: (input) => {
    const room = input.room;
    if (!isRecord(room) || !isRecord(room.settings)) return { ...input, version: 3 };
    return {
      ...input,
      version: 3,
      room: {
        ...room,
        // Um arquivo antigo não tinha modo; se tiver, é campo inesperado e será recusado.
        ...(Object.hasOwn(room, 'mode') ? { modoNaoEsperado: room.mode } : {}),
        mode: 'classic',
        settings: {
          ...room.settings,
          votingTiming: 'end',
          cardRating: 'normal',
          resetHandEachQuestion: false,
          handResetLimit: 1,
        },
      },
    };
  },
  // Versão 2: entrou o tempo para responder. Arquivos antigos ficam sem limite.
  1: (input) => {
    const room = input.room;
    if (!isRecord(room) || !isRecord(room.settings)) return { ...input, version: 2 };
    return {
      ...input,
      version: 2,
      room: { ...room, settings: { ...room.settings, answerTimeLimitSec: null } },
    };
  },
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

class ForbiddenKeyError extends Error {}

const FIELD_NAMES: Record<string, string> = {
  format: 'formato',
  version: 'versão',
  metadata: 'informações do arquivo',
  room: 'sala',
  settings: 'configurações',
  answerTimeLimitSec: 'tempo para responder',
  mode: 'modo de jogo',
  votingTiming: 'momento da votação',
  cardRating: 'modalidade das cartas',
  resetHandEachQuestion: 'reiniciar cartas a cada pergunta',
  handResetLimit: 'limite de reinicializações da mão',
  anonymousAnswers: 'respostas anônimas',
  questions: 'perguntas',
};

/** Indica se o campo apontado pelo caminho simplesmente não existe no arquivo. */
function isMissing(input: unknown, path: readonly PropertyKey[]): boolean {
  let current: unknown = input;
  for (const key of path) {
    if (typeof current !== 'object' || current === null) return false;
    if (!Object.hasOwn(current, key)) return true;
    current = (current as Record<PropertyKey, unknown>)[key];
  }
  return false;
}

/** Transforma o primeiro problema encontrado numa frase para o administrador. */
function describeIssue(issue: z.core.$ZodIssue, input: unknown): string {
  const [section, , index] = issue.path;
  const prefix =
    section === 'room' && issue.path[1] === 'questions' && typeof index === 'number'
      ? `Pergunta ${index + 1}: `
      : '';

  if (issue.code === 'unrecognized_keys') {
    return `O arquivo tem informações que este jogo não reconhece (${issue.keys.join(', ')}).`;
  }
  if (issue.code === 'invalid_type' && isMissing(input, issue.path)) {
    const field = String(issue.path[issue.path.length - 1] ?? '');
    return `${prefix}Falta a informação "${FIELD_NAMES[field] ?? field}" no arquivo.`;
  }
  return `${prefix}${issue.message}`;
}

/** Converte JSON recusando chaves que poderiam alterar objetos do próprio JavaScript. */
function safeJsonParse(text: string): unknown {
  return JSON.parse(text, (key, value: unknown) => {
    if (FORBIDDEN_KEYS.has(key)) throw new ForbiddenKeyError();
    return value;
  });
}

/**
 * Lê o conteúdo de um arquivo .quizpack. Nunca lança erro: devolve a configuração
 * pronta para o editor ou uma mensagem explicando por que o arquivo foi recusado.
 */
export function parseQuizpack(text: string): QuizpackResult {
  if (new TextEncoder().encode(text).length > QUIZPACK_MAX_BYTES) {
    return { ok: false, error: 'O arquivo é grande demais para uma configuração de sala.' };
  }

  let raw: unknown;
  try {
    raw = safeJsonParse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof ForbiddenKeyError
          ? 'O arquivo tem conteúdo não permitido e foi recusado.'
          : 'O arquivo está corrompido ou não é uma configuração de sala.',
    };
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'O arquivo não é uma configuração de sala.' };
  }

  let current = raw as Record<string, unknown>;
  if (current.format !== QUIZPACK_FORMAT) {
    return { ok: false, error: `O arquivo não é uma configuração do ${APP_NAME}.` };
  }
  const version = current.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'A versão do arquivo é inválida.' };
  }
  if (version > QUIZPACK_VERSION) {
    return {
      ok: false,
      error:
        'Este arquivo foi criado por uma versão mais nova do jogo. Atualize o jogo para importá-lo.',
    };
  }
  for (let step = version; step < QUIZPACK_VERSION; step += 1) {
    const migrate = MIGRATIONS[step];
    if (!migrate) return { ok: false, error: 'A versão do arquivo não é mais suportada.' };
    current = migrate(current);
  }

  const parsed = quizpackSchema.safeParse(current);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue ? describeIssue(issue, current) : 'O arquivo é inválido.' };
  }

  const { room, metadata } = parsed.data;
  return {
    ok: true,
    config: {
      mode: room.mode,
      name: room.name,
      hostName: room.hostName,
      settings: { ...room.settings },
      questions: room.questions.map((question) => question.text),
    },
    info: { exportedAt: metadata.exportedAt, appVersion: metadata.appVersion },
  };
}

/**
 * Monta o arquivo a partir do editor. Perguntas totalmente em branco ficam de fora;
 * as demais vão exatamente como estão. Devolve erro se algo não cabe no formato.
 */
export function buildQuizpack(
  config: RoomConfig,
  options: { now: Date; appVersion: string },
): { ok: true; json: string } | { ok: false; error: string } {
  const document = {
    format: QUIZPACK_FORMAT,
    version: QUIZPACK_VERSION,
    metadata: {
      application: APP_NAME,
      appVersion: options.appVersion,
      exportedAt: options.now.toISOString(),
    },
    room: {
      mode: config.mode,
      name: config.name,
      hostName: config.hostName,
      settings: {
        maxPlayers: config.settings.maxPlayers,
        autoAdvance: config.settings.autoAdvance,
        allowEditAnswer: config.settings.allowEditAnswer,
        answerTimeLimitSec: config.settings.answerTimeLimitSec,
        votingTiming: config.settings.votingTiming,
        cardRating: config.settings.cardRating,
        resetHandEachQuestion: config.settings.resetHandEachQuestion,
        handResetLimit: config.settings.handResetLimit,
        anonymousAnswers: config.settings.anonymousAnswers,
      },
      questions: config.questions
        .filter((text) => text.trim().length > 0)
        .map((text, index) => ({ order: index + 1, text })),
    },
  };

  const checked = quizpackSchema.safeParse(document);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    return {
      ok: false,
      error: issue ? describeIssue(issue, document) : 'Não foi possível exportar.',
    };
  }
  return { ok: true, json: `${JSON.stringify(document, null, 2)}\n` };
}

/** Nome sugerido para o arquivo, a partir do nome da sala. */
export function quizpackFileName(roomName: string): string {
  const slug = roomName
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `${slug || 'sala'}${QUIZPACK_EXTENSION}`;
}
