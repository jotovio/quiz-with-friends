import { useState } from 'react';
import type { GameMode, GameSettings, QuestionKind } from '../../../../shared/game/types';
import { CrayonButton, type ButtonVariant } from '../../ui/CrayonButton';
import { PaperDialog } from '../../ui/PaperDialog';

/** As configurações de votação que mudam o texto das regras. */
export type VoteRules = Pick<GameSettings, 'allowOwnAnswerVote' | 'allowSelfVote'>;

/** Uma etapa das regras: texto fixo ou montado a partir das regras de votação da sala. */
export type RuleStep = string | ((rules: VoteRules | null) => string);

/** Frase sobre votar na própria resposta (ou carta), conforme a sala. */
export function ownAnswerRule(rules: VoteRules | null, noun = 'resposta'): string {
  if (rules === null) {
    return `Por padrão, não vale votar na própria ${noun}; o administrador pode liberar.`;
  }
  return rules.allowOwnAnswerVote
    ? `Você também pode votar na sua própria ${noun}.`
    : `Não é permitido votar na própria ${noun}.`;
}

/** Frase sobre escolher a si mesmo nas perguntas de votação, conforme a sala. */
export function selfVoteRule(rules: VoteRules | null): string {
  if (rules === null) {
    return 'Por padrão, vale escolher seu próprio nome; o administrador pode mudar isso.';
  }
  return rules.allowSelfVote
    ? 'Você pode escolher seu próprio nome.'
    : 'Você não pode escolher a si mesmo.';
}

/** Texto final de uma etapa das regras. */
export function ruleText(step: RuleStep, rules: VoteRules | null): string {
  return typeof step === 'string' ? step : step(rules);
}

/** O que cada modo mostra para as pessoas: nome, explicação e a identidade visual. */
export interface ModeInfo {
  id: GameMode;
  /** Como o modo aparece no endereço da página de criação (?modo=...). */
  slug: string;
  name: string;
  /** Uma frase para o cartão do modo. */
  tagline: string;
  /** Regras completas, na janela "Entenda as regras". */
  rules: {
    /** Parágrafo de abertura. */
    intro: string;
    /**
     * Como a partida acontece, passo a passo. Uma etapa pode depender das regras de votação da
     * sala; sem sala (na tela inicial), ela descreve o padrão e diz que dá para mudar.
     */
    steps: RuleStep[];
    /** Detalhes que costumam gerar dúvida. */
  };
  /** Fundo do cartão, cor de destaque e cor do texto sobre o destaque. */
  paper: string;
  accent: string;
  tape: string;
  /** Cor do botão Configurar na tela inicial, a mesma família de cor do cartão. */
  button: ButtonVariant;
  /** Texto de exemplo para as perguntas. */
  placeholder: string;
  /** Aviso na TV durante as respostas. */
  answerHint: string;
}

export const MODES: Record<GameMode, ModeInfo> = {
  classic: {
    id: 'classic',
    slug: 'tradicional',
    name: 'Tradicional',
    tagline: 'Cada um escreve a sua resposta.',
    rules: {
      intro:
        'Você escreve as perguntas, todos respondem pelo celular com o que vier à cabeça e a turma vota na melhor resposta.',
      steps: [
        'A pergunta aparece na TV e cada um escreve a sua resposta no celular.',
        'Depois, as respostas aparecem na TV, uma pergunta por vez.',
        (rules) =>
          `Cada um vota pelo celular na resposta que achou melhor. ${ownAnswerRule(rules)}`,
        'No fim, o pódio mostra quem recebeu mais votos.',
      ],
    },
    paper: 'bg-postit',
    accent: 'var(--color-crayon-red)',
    tape: 'rgb(236 111 169 / 0.75)',
    button: 'red',
    placeholder: 'Qual seria o pior nome possível para um cachorro?',
    answerHint: 'Respondam pelo celular!',
  },
  likely: {
    id: 'likely',
    slug: 'quem-e-mais-provavel',
    name: 'Quem é Mais Provável?',
    tagline: 'As respostas são as pessoas da roda.',
    rules: {
      intro:
        'Você escreve situações e cada um escolhe, pelo celular, quem da turma tem mais cara de fazer aquilo.',
      steps: [
        'A situação aparece na TV.',
        (rules) => `Cada um escolhe uma pessoa da roda no celular. ${selfVoteRule(rules)}`,
        'O resultado mostra a pessoa mais escolhida e quantos votos cada um recebeu.',
        'No fim, o pódio mostra quem foi escolhido mais vezes.',
      ],
    },
    paper: 'bg-sky',
    accent: 'var(--color-crayon-blue)',
    tape: 'rgb(247 198 49 / 0.8)',
    button: 'blue',
    placeholder: 'Quem é mais provável de esquecer o próprio aniversário?',
    answerHint: 'Escolham alguém pelo celular!',
  },
  cards: {
    id: 'cards',
    slug: 'cartas-sem-filtro',
    name: 'Cartas Sem Filtro',
    tagline: 'Responda com uma das cartas da sua mão.',
    rules: {
      intro:
        'Você escreve as perguntas e cada jogador recebe cartas com respostas prontas. Vale escolher a que encaixa melhor, ou a pior possível.',
      steps: [
        'Cada um recebe três cartas no celular. Só você vê a sua mão.',
        'A pergunta aparece na TV e cada um joga uma carta.',
        'As cartas aparecem na TV sem mostrar quem jogou cada uma.',
        (rules) =>
          `Todos votam na carta que acharam melhor, e os autores aparecem quando a votação termina. ${ownAnswerRule(rules, 'carta')}`,
      ],
    },
    paper: 'bg-[#F4E9FF]',
    accent: 'var(--color-crayon-purple)',
    tape: 'rgb(61 174 107 / 0.7)',
    button: 'purple',
    placeholder: 'O segredo de um churrasco perfeito é ______.',
    answerHint: 'Escolham uma carta pelo celular!',
  },
  custom: {
    id: 'custom',
    slug: 'personalizado',
    name: 'Personalizado',
    tagline: 'Misture escrita, cartas e votação na mesma partida.',
    rules: {
      intro:
        'Você monta a partida do seu jeito: cada pergunta tem o seu tipo, e o jogo troca de mecânica sozinho a cada uma.',
      steps: [
        'Escrita: cada um escreve uma resposta no celular, e todos votam na melhor.',
        (rules) =>
          `Cartas: cada um joga uma carta da própria mão, e todos votam na melhor. Nas duas: ${ownAnswerRule(rules).toLowerCase()}`,
        (rules) =>
          `Votação: cada um escolhe uma pessoa da roda, e a contagem já é o resultado. ${selfVoteRule(rules)}`,
        'No fim, o pódio soma os pontos de todas as perguntas.',
      ],
    },
    paper: 'bg-[#E4F6E8]',
    accent: 'var(--color-crayon-green)',
    tape: 'rgb(236 111 169 / 0.7)',
    button: 'green',
    placeholder: 'Escreva a pergunta...',
    answerHint: 'Respondam pelo celular!',
  },
};

/** Tipos de pergunta: nome, explicação curta e dica para a TV. */
export const KINDS: Record<
  QuestionKind,
  { name: string; short: string; answerHint: string; placeholder: string }
> = {
  write: {
    name: 'Escrita',
    short: 'Cada um escreve a resposta.',
    answerHint: 'Respondam pelo celular!',
    placeholder: 'Qual seria o pior nome possível para um cachorro?',
  },
  cards: {
    name: 'Cartas',
    short: 'Cada um responde com uma carta da mão.',
    answerHint: 'Escolham uma carta pelo celular!',
    placeholder: 'O segredo de um churrasco perfeito é ______.',
  },
  vote: {
    name: 'Votação',
    short: 'Cada um escolhe alguém da roda.',
    answerHint: 'Escolham alguém pelo celular!',
    placeholder: 'Quem é mais provável de esquecer o próprio aniversário?',
  },
};

/** Ícone do tipo de pergunta (sempre acompanhado do nome, nunca só a cor). */
export function KindIcon({ kind, className = '' }: { kind: QuestionKind; className?: string }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {kind === 'write' && (
        <>
          <path d="M4 20l1-4L16 5l3 3L8 19z" {...stroke} />
          <path d="M14 7l3 3" {...stroke} />
        </>
      )}
      {kind === 'cards' && (
        <>
          <rect x="7" y="3" width="12" height="17" rx="2" {...stroke} />
          <path d="M5 6v13a2 2 0 0 0 2 2h9" {...stroke} />
        </>
      )}
      {kind === 'vote' && (
        <>
          <circle cx="12" cy="8" r="3.5" {...stroke} />
          <path d="M5 20c1-4 4-6 7-6s6 2 7 6" {...stroke} />
        </>
      )}
    </svg>
  );
}

/** Etiqueta do tipo de pergunta: ícone e nome. */
export function KindTag({ kind, className = '' }: { kind: QuestionKind; className?: string }) {
  const colors = { write: 'bg-postit', cards: 'bg-[#F4E9FF]', vote: 'bg-sky' } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2 py-0.5 leading-none whitespace-nowrap ${colors[kind]} ${className}`}
    >
      <KindIcon kind={kind} className="size-[1.1em]" />
      {KINDS[kind].name}
    </span>
  );
}

/** Etiqueta da classificação: "Normal" ou "+18". */
export function RatingTag({
  rating,
  className = '',
}: {
  rating: 'normal' | 'adult';
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border-2 px-2 py-0.5 leading-none whitespace-nowrap ${
        rating === 'adult'
          ? 'border-crayon-red bg-crayon-red text-white'
          : 'border-ink-soft/60 bg-white text-ink-soft'
      } ${className}`}
    >
      {rating === 'adult' ? '+18' : 'Normal'}
    </span>
  );
}

export const MODE_LIST: ModeInfo[] = [MODES.classic, MODES.likely, MODES.cards, MODES.custom];

/** O modo pelo endereço (?modo=...), aceitando o nome em português ou o identificador. */
export function modeFromSlug(slug: string | null): GameMode | null {
  if (!slug) return null;
  const found = MODE_LIST.find((mode) => mode.slug === slug || mode.id === slug);
  return found?.id ?? null;
}

/** Selo com o nome do modo, para o lobby e o console. */
export function ModeBadge({ mode, className = '' }: { mode: GameMode; className?: string }) {
  const info = MODES[mode];
  return (
    <span
      data-testid="modo-da-sala"
      className={`inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-1 whitespace-nowrap ${info.paper} ${className}`}
    >
      <ModeArt mode={mode} className="h-[1.3em] w-auto" />
      Modo {info.name}
    </span>
  );
}

/**
 * Botão "Entenda as regras": as explicações longas ficam numa janela, e a tela continua limpa.
 */
export function RulesButton({
  mode,
  className = '',
  settings = null,
}: {
  mode: GameMode;
  className?: string;
  /** Regras de votação da sala; sem sala (tela inicial), as regras descrevem o padrão. */
  settings?: VoteRules | null;
}) {
  const [open, setOpen] = useState(false);
  const info = MODES[mode];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-1 leading-tight whitespace-nowrap transition-transform hover:-rotate-1 ${className}`}
      >
        <span
          aria-hidden="true"
          className="flex size-[1.4em] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-crayon-yellow font-hand text-[0.85em] leading-none"
        >
          ?
        </span>
        Entenda as regras
        <span className="sr-only"> do modo {info.name}</span>
      </button>
      <PaperDialog
        open={open}
        title={info.name}
        onClose={() => setOpen(false)}
        actions={
          <CrayonButton variant="green" onClick={() => setOpen(false)}>
            Entendi
          </CrayonButton>
        }
      >
        <RulesGuide mode={mode} settings={settings} />
      </PaperDialog>
    </>
  );
}

/** Desenho de cada modo, no traço de caneta do caderno. */
export function ModeArt({ mode, className = '' }: { mode: GameMode; className?: string }) {
  const stroke = {
    fill: 'none',
    stroke: 'var(--color-ink)',
    strokeWidth: 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (mode === 'classic') {
    // Folha pautada com um lápis escrevendo.
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
        <path d="M14 10h66l6 6v64H14z" {...stroke} fill="#fff" />
        <path d="M24 30h48M24 44h48M24 58h30" {...stroke} stroke="var(--color-paper-line)" />
        <path d="M24 30h40M24 44h28" {...stroke} stroke="var(--color-crayon-blue)" />
        <path d="M70 72l34-34 8 8-34 34-11 3z" {...stroke} fill="var(--color-crayon-yellow)" />
        <path d="M100 42l8 8" {...stroke} />
        <path d="M70 72l-3 11 11-3" {...stroke} fill="var(--color-crayon-red)" />
      </svg>
    );
  }
  if (mode === 'custom') {
    // Uma folha, uma carta e uma carinha misturadas, com um sinal de mais.
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
        <g transform="rotate(-10 30 50)">
          <path d="M10 22h34l4 4v42H10z" {...stroke} fill="#fff" />
          <path d="M17 36h22M17 46h22M17 56h14" {...stroke} stroke="var(--color-crayon-blue)" />
        </g>
        <g transform="rotate(12 72 48)">
          <rect x="54" y="16" width="32" height="46" rx="5" {...stroke} fill="var(--color-ink)" />
          <path d="M61 28h18M61 36h12" {...stroke} stroke="#fff" strokeWidth={2.5} />
        </g>
        <circle cx="96" cy="66" r="13" {...stroke} fill="var(--color-crayon-yellow)" />
        <path d="M91 63v1M101 63v1" {...stroke} strokeWidth={4} />
        <path d="M91 70q5 4 10 0" {...stroke} strokeWidth={2.5} />
        <path d="M58 72v14M51 79h14" {...stroke} stroke="var(--color-crayon-red)" strokeWidth={4} />
      </svg>
    );
  }
  if (mode === 'likely') {
    // Três carinhas e uma seta apontando para uma delas.
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
        <circle cx="24" cy="58" r="14" {...stroke} fill="var(--color-crayon-yellow)" />
        <circle cx="60" cy="58" r="14" {...stroke} fill="var(--color-crayon-pink)" />
        <circle cx="96" cy="58" r="14" {...stroke} fill="var(--color-crayon-green)" />
        {[24, 60, 96].map((x) => (
          <g key={x}>
            <path d={`M${x - 5} 55v1M${x + 5} 55v1`} {...stroke} strokeWidth={4} />
            <path d={`M${x - 5} 63q5 4 10 0`} {...stroke} strokeWidth={2.5} />
          </g>
        ))}
        <path d="M60 8v26M50 24l10 12 10-12" {...stroke} stroke="var(--color-crayon-red)" />
      </svg>
    );
  }
  // Três cartas em leque.
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden="true">
      <g transform="rotate(-16 60 80)">
        <rect x="34" y="14" width="40" height="58" rx="6" {...stroke} fill="#fff" />
      </g>
      <g transform="rotate(14 60 80)">
        <rect x="46" y="14" width="40" height="58" rx="6" {...stroke} fill="#fff" />
      </g>
      <rect x="40" y="10" width="40" height="58" rx="6" {...stroke} fill="var(--color-ink)" />
      <path d="M48 24h22M48 32h16M48 40h20" {...stroke} stroke="#fff" strokeWidth={2.5} />
      <path d="M60 58l3 -6 3 6-3 3z" fill="var(--color-crayon-pink)" stroke="none" />
    </svg>
  );
}

/**
 * As regras de um modo como um pequeno guia: a abertura em destaque e as etapas numeradas em
 * blocos ligados por uma linha. Só as regras: nada de observações extras aqui.
 */
function RulesGuide({ mode, settings }: { mode: GameMode; settings: VoteRules | null }) {
  const info = MODES[mode];
  return (
    <div className="flex flex-col gap-6">
      <div
        className={`flex flex-col items-center gap-3 rounded-[16px_20px_14px_18px] border-2 border-ink px-5 py-4 sm:flex-row sm:gap-5 ${info.paper}`}
      >
        <ModeArt mode={mode} className="h-16 w-auto shrink-0" />
        <p className="corrido m-0 flex-1">{info.rules.intro}</p>
      </div>

      <section aria-labelledby={`regras-${info.slug}`} className="flex flex-col gap-3">
        <h3
          id={`regras-${info.slug}`}
          className="m-0 text-[1.3em] leading-tight"
          style={{ color: info.accent }}
        >
          Como funciona
        </h3>
        <ol className="relative m-0 flex list-none flex-col gap-3 p-0">
          {/* Linha tracejada que liga as etapas, atrás dos números. */}
          <span
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-[calc(0.75rem+19px)] border-l-2 border-dashed border-ink-soft/50"
          />
          {info.rules.steps
            .map((rule) => ruleText(rule, settings))
            .map((step, index) => (
              <li
                key={step}
                className="relative flex items-center gap-4 rounded-[14px_18px_12px_16px] border-2 border-ink/80 bg-white px-3 py-3 shadow-[2px_2px_0_var(--color-ink)]"
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-ink font-hand text-[1.15em] leading-none ${info.paper}`}
                >
                  <span className="sr-only">Etapa </span>
                  {index + 1}
                </span>
                <span className="corrido min-w-0 flex-1">{step}</span>
              </li>
            ))}
        </ol>
      </section>
    </div>
  );
}
