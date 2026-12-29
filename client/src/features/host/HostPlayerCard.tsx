import type { GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { useJoinUrl } from '../../ui/JoinInfo';
import { RoomQr } from '../../ui/RoomQr';

/** Endereço do link do administrador que também joga. */
export function useHostJoinUrl(roomCode: string, hostJoinKey: string): string {
  const { url } = useJoinUrl(roomCode);
  return `${url}?adm=${encodeURIComponent(hostJoinKey)}`;
}

/**
 * "Eu também vou jogar": o administrador escaneia este QR Code com o próprio celular (ou abre o
 * link em outra aba) e entra como jogador. Os controles continuam aqui no console.
 */
export function HostPlayerCard({ view, hostJoinKey }: { view: GameView; hostJoinKey: string }) {
  const url = useHostJoinUrl(view.roomCode, hostJoinKey);
  const me = view.players.find(
    (player) => player.isHost && (player.status === 'active' || player.status === 'waiting'),
  );

  return (
    <section
      aria-labelledby="eu-tambem-jogo"
      data-testid="cartao-administrador-jogador"
      className="flex w-full flex-col items-center gap-3 rounded-[18px_22px_16px_20px] border-3 border-ink bg-sky px-5 py-4 text-center"
    >
      <h2 id="eu-tambem-jogo" className="m-0 text-[clamp(22px,1.9vw,32px)] leading-tight">
        Você também joga
      </h2>
      {me ? (
        <p role="status" className="m-0 flex items-center gap-3 text-[clamp(18px,1.4vw,24px)]">
          <Avatar avatar={me.avatar} size="44px" />
          Você está na sala como <strong className="font-normal">{me.name}</strong>
          {me.connected ? '' : ' (sem conexão)'}
        </p>
      ) : (
        <p className="m-0 text-[clamp(17px,1.3vw,22px)] leading-snug">
          Escaneie com o seu celular para entrar como jogador. Os controles continuam aqui.
        </p>
      )}
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <RoomQr url={url} size="clamp(140px, 11vw, 200px)" />
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-white px-4 text-[clamp(17px,1.3vw,22px)] text-ink underline-offset-4"
        >
          Jogar neste computador (nova aba)
        </a>
      </div>
      <p className="m-0 text-[max(14px,0.9em)] text-ink-soft">
        Este link é só seu: ele não aparece na TV nem para os outros jogadores.
      </p>
    </section>
  );
}
