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
    <li className="flex items-start gap-[0.6em]">
      <span
        aria-hidden="true"
        className="flex size-[1.6em] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-crayon-yellow font-hand text-[0.85em] leading-none"
      >
        {number}
      </span>
      <span className="min-w-0 pt-[0.1em] leading-snug">{children}</span>
    </li>
  );
}

/**
 * Bloco "como entrar", usado no lobby da TV e do console: o QR Code em destaque e, alinhados
 * com ele, os três passos para entrar. Em telas largas, QR e passos ficam lado a lado,
 * centralizados no meio; em telas estreitas, um embaixo do outro.
 */
export function JoinInfo({ roomCode, tv = false }: { roomCode: string; tv?: boolean }) {
  const { url, onLan } = useJoinUrl(roomCode);
  const isLocalhost = /localhost|127\.0\.0\.1/.test(url);

  if (tv) {
    // Na TV, a entrada é o destaque: QR bem grande e, ao lado, o código e os passos.
    return (
      <div
        data-testid="entrada-da-sala"
        className="flex flex-col items-center justify-center gap-[clamp(24px,3.4vw,80px)] lg:flex-row"
      >
        <RoomQr url={url} size="clamp(260px, min(36vw, 52vh), 680px)" />
        <div className="flex min-w-0 flex-col gap-[clamp(14px,1.6vw,34px)] text-[clamp(20px,1.9vw,44px)]">
          <div className="flex flex-col gap-[0.35em]">
            <span className="text-[0.8em] text-ink-soft">Código da sala</span>
            <CodeTiles code={roomCode} size="clamp(40px, 4.6vw, 110px)" wrap={false} />
          </div>
          <ol
            aria-label="Como entrar na sala"
            className="m-0 flex max-w-[24em] list-none flex-col gap-[0.7em] p-0"
          >
            <Step number={1}>Aponte a câmera do celular para o QR Code.</Step>
            <Step number={2}>
              <span className="flex flex-col gap-[0.2em]">
                Ou abra o endereço e digite o código:
                <span className="text-[0.75em] break-all text-ink-soft">{url}</span>
              </span>
            </Step>
            <Step number={3}>Todos precisam estar no mesmo Wi-Fi.</Step>
            {!onLan && isLocalhost && (
              <li className="text-[0.7em] text-[#A35E00]">
                Não encontrei a rede local. Confira se o computador está conectado ao Wi-Fi.
              </li>
            )}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-[clamp(20px,3vw,56px)] md:flex-row md:items-center md:justify-center">
      <RoomQr url={url} size="clamp(220px, 21vw, 400px)" />
      <ol
        aria-label="Como entrar na sala"
        className="m-0 flex w-full max-w-[22em] min-w-0 list-none flex-col gap-[0.9em] p-0 text-[clamp(19px,1.55vw,32px)] md:w-auto md:flex-1"
      >
        <Step number={1}>Aponte a câmera para o QR Code.</Step>
        <Step number={2}>
          <span className="flex flex-col gap-[0.4em]">
            Ou digite o código no site.
            <CodeTiles code={roomCode} size="clamp(24px, 2.3vw, 50px)" wrap={false} />
            <span className="text-[0.7em] break-all text-ink-soft">{url}</span>
          </span>
        </Step>
        <Step number={3}>Todos precisam estar no mesmo Wi-Fi.</Step>
        {!onLan && isLocalhost && (
          <li className="text-[0.7em] text-[#A35E00]">
            Não encontrei a rede local. Confira se o computador está conectado ao Wi-Fi.
          </li>
        )}
      </ol>
    </div>
  );
}
