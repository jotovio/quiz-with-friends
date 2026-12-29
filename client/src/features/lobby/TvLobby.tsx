import type { GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { JoinInfo } from '../../ui/JoinInfo';
import { Logo } from '../../ui/Logo';
import { BoardBackdrop } from '../board/BoardBackdrop';
import { ModeBadge } from '../modes/modes';
import { NightStrip } from '../results/Awards';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

/** Tamanho de cada jogador conforme a quantidade: com muita gente, todos diminuem juntos. */
function chipSize(count: number): { avatar: string; width: string; font: string } {
  if (count <= 8) {
    return {
      avatar: 'clamp(44px, min(4.8vw, 8vh), 116px)',
      width: 'clamp(120px, 9vw, 210px)',
      font: 'clamp(18px, min(1.5vw, 2.6vh), 34px)',
    };
  }
  if (count <= 16) {
    return {
      avatar: 'clamp(46px, 3.8vw, 92px)',
      width: 'clamp(100px, 7.2vw, 170px)',
      font: 'clamp(18px, 1.3vw, 30px)',
    };
  }
  return {
    avatar: 'clamp(42px, 3.4vw, 80px)',
    width: 'clamp(86px, 5.8vw, 140px)',
    font: 'clamp(16px, 1.05vw, 24px)',
  };
}

/**
 * Lobby da TV em duas faixas: em cima, a entrada (QR grande, código e instruções), que é o
 * destaque e nunca diminui por causa dos jogadores; embaixo, quem já chegou, numa fileira
 * que quebra em mais linhas quando a sala enche, sem cortar nomes.
 */
export function TvLobby({ view }: { view: GameView }) {
  const players = view.players.filter((player) => player.status === 'active');
  const size = chipSize(players.length);

  return (
    <>
      <BoardBackdrop />
      <header className="flex flex-col items-center gap-[clamp(4px,0.6vw,14px)]">
        <Logo size="clamp(30px, min(3.8vw, 7vh), 92px)" as="h1" className="justify-center" />
        <div className="flex flex-wrap items-center justify-center gap-x-[0.8em] gap-y-1 text-[clamp(18px,1.4vw,30px)]">
          <p className="m-0 font-hand text-[1.8em] leading-tight text-ink">{view.roomName}</p>
          <ModeBadge mode={view.mode} />
        </div>
      </header>

      <section
        aria-label="Como entrar"
        className="flex flex-1 items-center justify-center py-[clamp(4px,1.2vh,28px)]"
      >
        <JoinInfo roomCode={view.roomCode} tv />
      </section>

      <section
        aria-labelledby="tela-jogadores"
        className="flex flex-col gap-[clamp(10px,1.2vw,24px)] border-t-3 border-dashed border-ink-soft/50 pt-[clamp(10px,1.2vw,26px)]"
      >
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <h2 id="tela-jogadores" className="m-0 text-[clamp(26px,2.4vw,52px)] leading-tight">
            Quem já chegou
          </h2>
          <span className="rotate-3 rounded-full border-3 border-ink bg-crayon-yellow px-5 py-0.5 text-[clamp(20px,1.7vw,34px)]">
            {players.length} de {view.settings.maxPlayers}
          </span>
        </div>
        {players.length === 0 ? (
          <p className="m-0 rounded-[20px] border-3 border-dashed border-ink-soft p-6 text-center text-[clamp(20px,1.7vw,34px)] text-ink-soft">
            Ninguém entrou ainda. Aponte a câmera para o QR Code!
          </p>
        ) : (
          <ul
            data-testid="fileira-de-jogadores"
            className="m-0 flex list-none flex-wrap items-start justify-center gap-[clamp(10px,1.2vw,26px)] p-0"
          >
            {players.map((player, index) => (
              <li
                key={player.id}
                className={`anim-slap flex flex-col items-center gap-1 rounded-[18px_22px_16px_20px] border-2 border-ink bg-white px-2 pt-2 pb-2 text-center shadow-sticker ${player.connected ? '' : 'opacity-60'}`}
                style={{ width: size.width, rotate: `${TILTS[index % TILTS.length] ?? 0}deg` }}
              >
                <Avatar avatar={player.avatar} size={size.avatar} />
                <span
                  className="w-full pb-[0.12em] leading-snug break-words"
                  style={{ fontSize: size.font }}
                >
                  {player.name}
                </span>
                {!player.connected && (
                  <span className="text-[clamp(13px,0.9vw,18px)] text-warn">reconectando...</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <NightStrip night={view.night} className="text-[clamp(17px,1.3vw,28px)]" />
      </section>
    </>
  );
}
