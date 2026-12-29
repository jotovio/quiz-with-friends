import type { ReactNode } from 'react';
import { useServerInfo } from '../realtime/useServerInfo';
import { CodeTiles } from './CodeTiles';
import { RoomQr } from './RoomQr';

/** Endereço que os celulares usam para entrar: o IP da rede local, se houver. */
export function useJoinUrl(roomCode: string): { url: string; onLan: boolean } {
  const info = useServerInfo();
  const lan = info?.lanUrls[0];
  const base = lan ?? window.location.origin;
  return { url: `${base}/entrar/${roomCode}`, onLan: Boolean(lan) };
}

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="inline-flex max-w-full items-center whitespace-nowrap gap-[0.5em] rounded-full border-2 border-ink/70 bg-white/85 py-[0.25em] pr-[0.9em] pl-[0.3em]">
      <span
        aria-hidden="true"
        className="flex size-[1.5em] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-crayon-yellow font-hand text-[0.85em] leading-none"
      >
        {number}
      </span>
      <span className="min-w-0 leading-snug">{children}</span>
    </li>
  );
}

/**
 * Bloco "como entrar", usado no lobby da TV e do console: o QR Code em destaque e, ao lado,
 * o código da sala, o endereço e os três passos, tudo centralizado. Em telas estreitas, um
 * embaixo do outro.
 */
export function JoinInfo({ roomCode, tv = false }: { roomCode: string; tv?: boolean }) {
  const { url, onLan } = useJoinUrl(roomCode);
  const isLocalhost = /localhost|127\.0\.0\.1/.test(url);

  return (
    <div
      data-testid={tv ? 'entrada-da-sala' : undefined}
      className={`flex flex-col items-center justify-center ${
        tv ? 'gap-[clamp(24px,3.4vw,80px)] lg:flex-row' : 'gap-[clamp(20px,2.4vw,48px)] md:flex-row'
      }`}
    >
      <RoomQr
        url={url}
        size={tv ? 'clamp(220px, min(30vw, 42vh), 600px)' : 'clamp(200px, 19vw, 380px)'}
      />
      <div
        className={`flex min-w-0 flex-col items-center ${
          tv
            ? 'gap-[clamp(10px,1.2vw,26px)] text-[clamp(19px,1.5vw,36px)]'
            : 'gap-[0.8em] text-[clamp(18px,1.4vw,28px)]'
        }`}
      >
        <div className="flex flex-col items-center gap-[0.3em]">
          <span className="text-[0.8em] text-ink-soft">Código da sala</span>
          <CodeTiles
            code={roomCode}
            size={tv ? 'clamp(38px, 3.8vw, 92px)' : 'clamp(28px, 2.6vw, 54px)'}
            wrap={false}
          />
          <span className="text-[max(14px,0.72em)] break-all text-ink-soft">{url}</span>
        </div>
        <ol
          aria-label="Como entrar na sala"
          className="m-0 flex list-none flex-col items-center gap-[0.5em] p-0"
        >
          <Step number={1}>
            {tv ? 'Aponte a câmera do celular para o QR Code.' : 'Aponte a câmera para o QR Code.'}
          </Step>
          <Step number={2}>Ou abra o endereço e digite o código.</Step>
          <Step number={3}>Todos precisam estar no mesmo Wi-Fi.</Step>
        </ol>
        {!onLan && isLocalhost && (
          <p className="m-0 max-w-[26em] text-[max(14px,0.7em)] text-[#A35E00]">
            Não encontrei a rede local. Confira se o computador está conectado ao Wi-Fi.
          </p>
        )}
      </div>
    </div>
  );
}
