import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { ThrowEvent, ThrowItem } from '../../../../shared/game/types';
import type { PublicPlayer } from '../../../../shared/game/views';
import { audio } from '../../audio/AudioManager';
import { serverNow } from '../../realtime/clock';
import { socket } from '../../realtime/socket';

/*
 * Lançamentos no pódio. O servidor sorteia o objeto e manda o mesmo evento para todos;
 * cada aparelho calcula a trajetória no próprio layout, a partir do alvo na própria tela
 * (o avatar com data-throw-target), e por isso o mesmo lançamento aparece igual em telas
 * de tamanhos diferentes.
 *
 * Regra para quem não está vendo o pódio (lista completa aberta): o lançamento não é
 * animado ali, para nunca acertar outra coisa; aparece só o aviso de texto.
 */

/** Quanto tempo um lançamento fica na tela: voo, impacto, escorrimento e sumiço. */
const FLIGHT_MS = 700;
const STAY_MS = 2_600;
const FADE_MS = 700;
export const THROW_TOTAL_MS = FLIGHT_MS + STAY_MS + FADE_MS;
/** Eventos que chegam atrasados demais (por exemplo, depois de reconectar) não são animados. */
const TOO_OLD_MS = 4_000;
/** Limite de lançamentos animados ao mesmo tempo num aparelho. */
const MAX_ACTIVE = 24;

export const ITEM_NAMES: Record<ThrowItem, string> = {
  tomato: 'um tomate',
  egg: 'um ovo',
  slipper: 'um chinelo',
  poop: 'um cocô',
};

export interface ThrowFeed {
  /** Lançamentos na tela agora (os próprios, os de todos e os ainda sem resposta). */
  events: ThrowEvent[];
  /** Mostra na hora um lançamento deste celular, antes da resposta do servidor. */
  addLocal: (event: ThrowEvent) => void;
  /** O servidor recusou: o lançamento some sem deixar nada preso na tela. */
  dropLocal: (id: string) => void;
}

/**
 * Lançamentos desta partida, cada um uma vez só (pelo id), enquanto estão na tela.
 * O lançamento do próprio celular aparece na hora (com o tomate); quando o mesmo evento volta
 * do servidor, só o objeto sorteado é atualizado, sem recomeçar a animação.
 */
export function useThrows(round: number): ThrowFeed {
  const [events, setEvents] = useState<ThrowEvent[]>([]);
  const seen = useRef(new Set<string>());

  const timers = useRef(new Set<number>());

  const show = useCallback((event: ThrowEvent) => {
    // Só os ids recentes importam (um lançamento não volta depois de alguns segundos): os
    // mais antigos saem primeiro (o Set guarda a ordem de chegada).
    if (seen.current.size > 500) {
      for (const old of [...seen.current].slice(0, 250)) seen.current.delete(old);
    }
    seen.current.add(event.id);
    setEvents((list) => [...list, event].slice(-MAX_ACTIVE));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setEvents((list) => list.filter((item) => item.id !== event.id));
    }, THROW_TOTAL_MS + 200);
    timers.current.add(timer);
  }, []);

  // Ao sair da tela de resultados, nenhum temporizador fica pendurado.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  useEffect(() => {
    const onThrow = (event: ThrowEvent) => {
      if (event.round !== round) return;
      if (seen.current.has(event.id)) {
        // O próprio lançamento voltando: vale o objeto que o servidor sorteou.
        setEvents((list) => list.map((item) => (item.id === event.id ? event : item)));
        return;
      }
      if (serverNow() - event.at > TOO_OLD_MS) return;
      show(event);
    };
    socket.on('podium:throw', onThrow);
    return () => {
      socket.off('podium:throw', onThrow);
    };
  }, [round, show]);

  const dropLocal = useCallback(
    (id: string) => setEvents((list) => list.filter((item) => item.id !== id)),
    [],
  );

  return { events, addLocal: show, dropLocal };
}

/** Número estável a partir do id do lançamento: todos os aparelhos sorteiam o mesmo desvio. */
function hash(text: string): number {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value / 4_294_967_295;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface ThrowLayerProps {
  events: ThrowEvent[];
  players: PublicPlayer[];
  /** Área do pódio: só os alvos dentro dela podem ser atingidos. */
  stage: RefObject<HTMLElement | null>;
  /** false quando a lista completa está aberta: sem animação, só o aviso. */
  animate: boolean;
}

/** Camada por cima da tela que anima os lançamentos e mostra quem jogou o quê em quem. */
export function ThrowLayer({ events, players, stage, animate }: ThrowLayerProps) {
  const name = (id: string) => players.find((player) => player.id === id)?.name ?? 'Alguém';
  const last = events.at(-1);
  return (
    <>
      {animate && events.map((event) => <Flight key={event.id} event={event} stage={stage} />)}
      <p
        role="status"
        aria-live="polite"
        data-testid="aviso-de-lancamento"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--admin-bar-h,0px)+16px)] z-[60] m-0 flex justify-center px-4"
      >
        {last && (
          <span
            key={last.id}
            className="anim-pop rounded-full border-2 border-ink bg-white px-4 py-1 text-[clamp(16px,1.4vw,26px)] shadow-sticker"
          >
            {last.item === 'tomato' ? '' : 'Que isso?! '}
            {name(last.byId)} jogou {ITEM_NAMES[last.item]} em {name(last.targetId)}!
          </span>
        )}
      </p>
    </>
  );
}

/**
 * Um lançamento nesta tela.
 *
 * Por que não guardar coordenadas: o voo é desenhado numa camada fixa na tela (coordenadas
 * da janela), mas o alvo mora na página e se mexe com a rolagem, com contêineres que rolam,
 * com o redimensionamento e com a rotação do celular. Medir o alvo uma vez só fazia o tomate
 * ir para onde o avatar ESTAVA. Agora:
 * - o voo recalcula, a cada quadro, onde o avatar está naquele instante e segue até ele;
 * - a mancha não fica na camada fixa: ela é desenhada dentro do próprio avatar (portal), então
 *   anda junto com ele em qualquer rolagem, transformação ou mudança de tamanho, fica presa ao
 *   círculo do avatar (sem cobrir nome nem pontos) e some com ele.
 * Se o avatar sair da tela durante o voo (por exemplo, a lista completa foi aberta), o
 * lançamento é descartado nesta tela: nada acerta um espaço vazio nem fica preso.
 */
function Flight({ event, stage }: { event: ThrowEvent; stage: RefObject<HTMLElement | null> }) {
  // Sem o alvo visível quando o lançamento chega, nada é desenhado nesta tela.
  const [start] = useState(() => findTarget(event.targetId, stage.current));
  // Com o movimento reduzido, não há voo: a mancha aparece direto no alvo.
  const [hit, setHit] = useState<HTMLElement | null>(() => (reducedMotion() ? start : null));
  const [lost, setLost] = useState(false);
  const projectile = useRef<HTMLDivElement>(null);

  // O efeito depende só do id e do alvo: quando o servidor confirma o objeto sorteado, o
  // evento muda (o desenho troca), mas o voo continua de onde estava.
  const { id, targetId } = event;
  useEffect(() => {
    if (!start || hit) return;
    const spread = (hash(id) - 0.5) * 0.5;
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const element = findTarget(targetId, stage.current);
      const sprite = projectile.current;
      if (!element) {
        setLost(true);
        return;
      }
      if (!sprite) return;
      const rect = element.getBoundingClientRect();
      // Origem: a parte de baixo da tela (a "mão" de quem joga), recalculada a cada quadro,
      // para acompanhar o redimensionamento e a rotação do celular.
      const from = { x: window.innerWidth * (0.5 + spread), y: window.innerHeight + 40 };
      const to = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const raw = Math.min(1, (now - began) / FLIGHT_MS);
      const t = raw * raw * (3 - 2 * raw);
      const peak = Math.min(from.y, to.y) - Math.max(120, window.innerHeight * 0.22);
      const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ((from.x + to.x) / 2) + t * t * to.x;
      const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * peak + t * t * to.y;
      sprite.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${1.7 - t * 1.05}) rotate(${t * 620}deg)`;
      sprite.style.opacity = '1';
      if (raw >= 1) {
        setHit(element);
        audio.play('splat');
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [id, targetId, stage, start, hit]);

  if (!start || lost) return null;
  if (hit) return createPortal(<Impact item={event.item} seed={hash(event.id)} />, hit);
  return (
    <div
      aria-hidden="true"
      data-throw-flight=""
      className="pointer-events-none fixed inset-0 z-[55] overflow-hidden"
    >
      <div ref={projectile} className="absolute top-0 left-0 size-[clamp(40px,5vw,84px)] opacity-0">
        <ItemSprite item={event.item} />
      </div>
    </div>
  );
}

/** O avatar alvo do lançamento nesta tela, se estiver visível. */
function findTarget(targetId: string, root: HTMLElement | null): HTMLElement | null {
  const target = root?.querySelector<HTMLElement>(`[data-throw-target="${CSS.escape(targetId)}"]`);
  if (!target) return null;
  const rect = target.getBoundingClientRect();
  return rect.width === 0 || rect.height === 0 ? null : target;
}

/** Mancha (ou marca) dentro do círculo do avatar atingido: escorre e some sozinha. */
function Impact({ item, seed }: { item: ThrowItem; seed: number }) {
  const look = SPLATS[item];
  return (
    <span
      aria-hidden="true"
      data-throw-impact=""
      className="throw-impact pointer-events-none absolute inset-0 z-10 block overflow-hidden rounded-full"
      style={{ animationDelay: `${STAY_MS}ms`, animationDuration: `${FADE_MS}ms` }}
    >
      <svg viewBox="0 0 100 100" className="throw-splat absolute inset-0 size-full">
        {look.blob(seed)}
      </svg>
      {look.drips &&
        [0.28, 0.46, 0.62, 0.74].map((position, index) => (
          <span
            key={position}
            className="throw-drip absolute top-[48%] rounded-b-full"
            style={{
              left: `${(position + (seed - 0.5) * 0.1) * 100}%`,
              width: `${7 + ((index * 3 + seed * 10) % 5)}%`,
              height: `${32 + ((index * 17 + seed * 40) % 24)}%`,
              background: look.color,
              animationDelay: `${120 + index * 90}ms`,
            }}
          />
        ))}
      {item === 'slipper' && (
        <span className="anim-pop absolute inset-0 flex items-center justify-center font-hand text-[clamp(22px,3vw,56px)] text-crayon-red [text-shadow:2px_2px_0_#fff]">
          PÁ!
        </span>
      )}
    </span>
  );
}

const SPLATS: Record<
  ThrowItem,
  { color: string; drips: boolean; blob: (seed: number) => ReactNode }
> = {
  tomato: {
    color: '#D93A2B',
    drips: true,
    blob: (seed) => (
      <>
        <path d={splatPath(seed, 34)} fill="#D93A2B" opacity="0.92" />
        <circle cx="44" cy="46" r="2" fill="#F7D46B" />
        <circle cx="56" cy="52" r="2" fill="#F7D46B" />
        <circle cx="50" cy="40" r="1.6" fill="#F7D46B" />
        <path
          d="M46 30q4-5 8 0"
          stroke="#3DAE6B"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
  },
  egg: {
    color: '#F4C430',
    drips: true,
    blob: (seed) => (
      <>
        <path
          d={splatPath(seed, 36)}
          fill="#FFFDF4"
          stroke="#E9E2CC"
          strokeWidth="1"
          opacity="0.95"
        />
        <circle cx="50" cy="50" r="14" fill="#F4C430" />
        <circle cx="46" cy="46" r="4" fill="#FFE58A" />
      </>
    ),
  },
  poop: {
    color: '#7A4B24',
    drips: true,
    blob: (seed) => (
      <>
        <path d={splatPath(seed, 32)} fill="#7A4B24" opacity="0.93" />
        <path
          d="M34 34l-4-6M64 32l3-7M50 28v-7"
          stroke="#9AA04A"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </>
    ),
  },
  slipper: {
    color: 'transparent',
    drips: false,
    blob: () => (
      <g transform="rotate(-24 50 50)">
        <ellipse cx="50" cy="52" rx="17" ry="32" fill="#3B7DD8" opacity="0.85" />
        <ellipse cx="50" cy="52" rx="12" ry="26" fill="#FFFFFF" opacity="0.5" />
        <path
          d="M38 40q12 12 24 0"
          stroke="#F7C631"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    ),
  },
};

/** Contorno irregular de mancha, igual em todos os aparelhos para o mesmo lançamento. */
function splatPath(seed: number, radius: number): string {
  const points = 14;
  const parts: string[] = [];
  for (let index = 0; index < points; index += 1) {
    const angle = (index / points) * Math.PI * 2;
    const wobble = 0.72 + ((Math.sin(seed * 97 + index * 2.3) + 1) / 2) * 0.5;
    const r = radius * (index % 2 === 0 ? wobble : wobble * 0.78);
    const x = 50 + Math.cos(angle) * r;
    const y = 50 + Math.sin(angle) * r;
    parts.push(`${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `${parts.join(' ')}Z`;
}

/** Desenho do objeto em voo. */
export function ItemSprite({
  item,
  className = 'size-full',
}: {
  item: ThrowItem;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {item === 'tomato' && (
        <>
          <circle cx="50" cy="56" r="36" fill="#E4432F" stroke="#2B2A33" strokeWidth="4" />
          <path
            d="M32 46q6-10 14-8"
            stroke="#FFB4A6"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M50 24l-8-10 8 5 8-5-8 10 12-2-10 6 10 6-12-3z"
            fill="#3DAE6B"
            stroke="#2B2A33"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </>
      )}
      {item === 'egg' && (
        <>
          <ellipse
            cx="50"
            cy="54"
            rx="28"
            ry="36"
            fill="#FFF8E7"
            stroke="#2B2A33"
            strokeWidth="4"
          />
          <path
            d="M38 40q4-8 10-9"
            stroke="#FFFFFF"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
      {item === 'slipper' && (
        <g transform="rotate(-20 50 50)">
          <ellipse
            cx="50"
            cy="52"
            rx="20"
            ry="40"
            fill="#3B7DD8"
            stroke="#2B2A33"
            strokeWidth="4"
          />
          <path
            d="M34 40q16 16 32 0"
            stroke="#F7C631"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          <path d="M50 52v-14" stroke="#F7C631" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {item === 'poop' && (
        <>
          <path
            d="M20 80q-6-14 12-18q-4-14 12-18q2-14 14-12q-2 10 8 14q14 2 10 16q14 4 8 18z"
            fill="#7A4B24"
            stroke="#2B2A33"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="42" cy="62" r="4" fill="#fff" />
          <circle cx="58" cy="62" r="4" fill="#fff" />
          <circle cx="42" cy="63" r="2" fill="#2B2A33" />
          <circle cx="58" cy="63" r="2" fill="#2B2A33" />
        </>
      )}
    </svg>
  );
}
