import type { GameMode } from '../../../../shared/game/types';

/** O que cada modo mostra para as pessoas: nome, explicação e a identidade visual. */
export interface ModeInfo {
  id: GameMode;
  /** Como o modo aparece no endereço da página de criação (?modo=...). */
  slug: string;
  name: string;
  /** Uma frase para o cartão do modo. */
  tagline: string;
  description: string;
  /** Passos curtos, do jeito que a partida acontece. */
  steps: string[];
  /** Fundo do cartão, cor de destaque e cor do texto sobre o destaque. */
  paper: string;
  accent: string;
  tape: string;
  button: 'red' | 'blue' | 'green';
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
    description:
      'Você escreve as perguntas, todo mundo responde com o que vier à cabeça e vocês votam na resposta mais engraçada.',
    steps: ['Respondam', 'Vejam as respostas', 'Votem na mais engraçada'],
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
    description:
      'Você escreve situações e cada um escolhe, pelo celular, quem da turma tem mais cara de fazer aquilo. Vale escolher a si mesmo.',
    steps: ['Leiam a situação', 'Escolham alguém da roda', 'Vejam quem foi o mais votado'],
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
    description:
      'Você escreve as perguntas e cada jogador recebe cartas com respostas prontas. Escolha a que encaixa melhor (ou pior) e vote na carta mais engraçada.',
    steps: ['Olhem a mão de cartas', 'Joguem uma carta', 'Votem na mais engraçada'],
    paper: 'bg-[#F4E9FF]',
    accent: 'var(--color-crayon-purple)',
    tape: 'rgb(61 174 107 / 0.7)',
    button: 'green',
    placeholder: 'O segredo de um churrasco perfeito é ______.',
    answerHint: 'Escolham uma carta pelo celular!',
  },
};

export const MODE_LIST: ModeInfo[] = [MODES.classic, MODES.likely, MODES.cards];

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
