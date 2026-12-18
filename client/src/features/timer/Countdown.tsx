import { remainingMs } from '../../../../shared/clock';
import { useServerNow } from '../../realtime/clock';

interface CountdownProps {
  opensAt: number;
  deadline: number;
  /** Tamanho da tela: a TV mostra bem grande; o celular, compacto. */
  size: 'tv' | 'phone';
}

/** Segundos que ainda faltam, arredondados para cima (mostra 1 até o último instante). */
export function secondsLeft(deadline: number, now: number): number {
  return Math.ceil(remainingMs(deadline, now) / 1_000);
}

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Contagem regressiva da pergunta. É só um desenho calculado a partir do prazo que o
 * servidor definiu: quem fecha a pergunta quando o tempo acaba é o servidor.
 * Recarregar a página continua a contagem do ponto certo.
 */
export function Countdown({ opensAt, deadline, size }: CountdownProps) {
  const now = useServerNow(200);
  const total = Math.max(1, deadline - opensAt);
  const left = secondsLeft(deadline, Math.max(now, opensAt));
  const fraction = Math.min(1, remainingMs(deadline, Math.max(now, opensAt)) / total);
  const urgent = left <= 10;
  const over = left === 0;
  const big = size === 'tv';

  return (
    <div
      role="timer"
      aria-label={over ? 'Tempo esgotado' : `Tempo restante: ${left} segundos`}
      data-testid="contagem"
      data-seconds={left}
      className={`flex items-center gap-3 ${big ? 'min-w-[clamp(220px,22vw,420px)]' : 'w-full'}`}
    >
      <span
        aria-hidden="true"
        className={`font-hand leading-none tabular-nums ${
          big ? 'text-[clamp(36px,4vw,84px)]' : 'text-[34px]'
        } ${urgent ? 'text-crayon-red' : 'text-ink'} ${urgent && !over ? 'countdown-urgent' : ''}`}
      >
        {over ? 'Tempo!' : clock(left)}
      </span>
      <span
        aria-hidden="true"
        className={`relative flex-1 overflow-hidden rounded-full border-2 border-ink bg-white ${
          big ? 'h-[clamp(14px,1.4vw,26px)]' : 'h-4'
        }`}
      >
        <span
          className={`absolute inset-y-0 left-0 origin-left rounded-full transition-transform duration-200 ease-linear ${
            urgent ? 'bg-crayon-red' : 'bg-crayon-green'
          }`}
          style={{ width: '100%', transform: `scaleX(${fraction})` }}
        />
      </span>
    </div>
  );
}
