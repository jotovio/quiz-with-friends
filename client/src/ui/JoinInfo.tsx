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

/** Bloco "como entrar": QR Code, código e endereço. Usado no console e na TV. */
export function JoinInfo({ roomCode }: { roomCode: string }) {
  const { url, onLan } = useJoinUrl(roomCode);
  const isLocalhost = /localhost|127\.0\.0\.1/.test(url);

  return (
    <div className="flex flex-wrap items-center gap-[clamp(20px,3vw,48px)]">
      <RoomQr url={url} />
      <div className="flex min-w-0 flex-col gap-3">
        <span className="text-[clamp(20px,1.8vw,32px)]">Código da sala</span>
        <CodeTiles code={roomCode} />
        <span className="text-[clamp(16px,1.3vw,24px)] break-all text-ink-soft">{url}</span>
        {!onLan && isLocalhost && (
          <span className="max-w-sm text-lg text-[#A35E00]">
            Não encontrei a rede local. Confira se o computador está conectado ao Wi-Fi.
          </span>
        )}
      </div>
    </div>
  );
}
