import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { serverNow } from '../../realtime/clock';

/*
 * Abertura de cada pergunta, no estilo das transições do PowerPoint:
 *
 * 1. Cobrir: a folha da pergunta nova entra da esquerda e cobre a anterior.
 * 2. Parada: o número da pergunta, grande, e a barra de progresso no meio da tela.
 * 3. Transformar: número e barra deslizam e encolhem até o lugar deles no cabeçalho,
 *    e o resto da tela (pergunta, contagem, quem respondeu) aparece.
 *
 * São os elementos de verdade do jogo que se movem; nada de enfeites inventados.
 * Tudo é calculado a partir do horário do servidor: todos os aparelhos ficam no mesmo
 * ponto, e quem recarrega a página no meio continua de onde parou, sem recomeçar.
 * Só transform e opacity são animados, e com movimento reduzido nada se mexe.
 */

/** Horário do servidor já passou? Atualiza sozinho quando chegar. */
export function useReached(at: number): boolean {
  const [reached, setReached] = useState(() => serverNow() >= at);
  useEffect(() => {
    if (reached) return;
    const timer = setTimeout(() => setReached(true), Math.max(0, at - serverNow()));
    return () => clearTimeout(timer);
  }, [at, reached]);
  return reached;
}

export interface IntroControls {
  /** A abertura está acontecendo agora (desenhar com as classes de animação). */
  playing: boolean;
  /** A pergunta já abriu para respostas. */
  opened: boolean;
  /** Classe para o que aparece só no fim (pergunta, contagem, botões). */
  fadeClass: string;
  numberRef: RefObject<HTMLSpanElement | null>;
  progressRef: RefObject<HTMLDivElement | null>;
}

interface MorphTarget {
  /** Altura do centro, em fração da área visível do palco. */
  y: number;
  /** Escala desejada (o número) ou largura final em fração do palco (a barra). */
  scale?: number;
  widthFraction?: number;
  /** Escala vertical fixa (a barra fica mais grossa, mas não do tamanho da largura). */
  scaleY?: number;
}

/** Calcula de onde o elemento vem (o meio do palco) até o lugar final dele. */
function setMorphStart(element: HTMLElement | null, stage: HTMLElement, target: MorphTarget) {
  if (!element) return;
  const box = element.getBoundingClientRect();
  const area = stage.getBoundingClientRect();
  if (box.width === 0 || area.width === 0) return;
  const visibleHeight = Math.min(area.height, window.innerHeight - Math.max(0, area.top));
  const scaleX = target.widthFraction
    ? (area.width * target.widthFraction) / box.width
    : Math.min(target.scale ?? 1, (area.width * 0.9) / box.width);
  const scaleY = target.scaleY ?? scaleX;
  const dx = area.left + area.width / 2 - (box.left + box.width / 2);
  const dy = area.top + visibleHeight * target.y - (box.top + box.height / 2);
  element.style.setProperty('--from-x', `${dx}px`);
  element.style.setProperty('--from-y', `${dy}px`);
  element.style.setProperty('--from-sx', String(scaleX));
  element.style.setProperty('--from-sy', String(scaleY));
}

interface QuestionIntroProps {
  /** Quando a pergunta começou (início da abertura), pelo relógio do servidor. */
  startedAt: number;
  /** Quando a pergunta libera as respostas. */
  opensAt: number;
  className?: string;
  /** Tamanho do número no meio da tela, em vezes o tamanho do cabeçalho. */
  numberScale?: number;
  children: (intro: IntroControls) => ReactNode;
}

/**
 * Palco de uma pergunta com a abertura animada. Use uma `key` diferente por pergunta,
 * para a abertura acontecer de novo a cada pergunta.
 */
export function QuestionIntro({
  startedAt,
  opensAt,
  className = '',
  numberScale = 2.6,
  children,
}: QuestionIntroProps) {
  const duration = Math.max(0, opensAt - startedAt);
  // Medido uma vez, ao montar: é isso que permite continuar do ponto certo depois de recarregar.
  const [elapsed] = useState(() => serverNow() - startedAt);
  const opened = useReached(opensAt);
  // Terminada a abertura, as classes saem; como a animação já parou no estado final, nada pula.
  const playing = duration > 0 && elapsed < duration && !opened;

  const stageRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!playing || !stage) return;
    // Alinha as linhas do caderno da folha nova com as do fundo da página.
    stage.style.backgroundPositionY = `${-(stage.getBoundingClientRect().top + window.scrollY)}px`;
    setMorphStart(numberRef.current, stage, { y: 0.4, scale: numberScale });
    setMorphStart(progressRef.current, stage, { y: 0.58, widthFraction: 0.7, scaleY: 1.8 });
  }, [playing, numberScale]);

  const style = {
    '--intro-ms': `${duration}ms`,
    '--intro-delay': `${-Math.max(0, elapsed)}ms`,
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={`${className} ${playing ? 'intro-cover paper-sheet' : ''}`}
      style={playing ? style : undefined}
      data-intro={playing ? 'playing' : 'done'}
    >
      {children({
        playing,
        opened,
        fadeClass: playing ? 'intro-fade' : '',
        numberRef,
        progressRef,
      })}
    </div>
  );
}

/** Classe do número e da barra que se transformam do meio da tela até o cabeçalho. */
export const morphClass = (playing: boolean) => (playing ? 'intro-morph' : '');
