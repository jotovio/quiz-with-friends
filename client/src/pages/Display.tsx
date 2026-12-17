import { useSearchParams } from 'react-router-dom';
import type { Credentials } from '../../../shared/events';
import { normalizeRoomCode } from '../../../shared/room-code';
import { useRoom } from '../session/useRoom';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { PlayerSticker } from '../ui/PlayerSticker';
import { PHASE_LABELS } from '../ui/phases';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

/** Tela da TV: só mostra, não controla nada. Aberta pelo console com um token de leitura. */
export function Display() {
  const [params] = useSearchParams();
  const roomCode = normalizeRoomCode(params.get('sala') ?? '');
  const token = params.get('t') ?? '';
  const credentials: Credentials | null =
    roomCode && token ? { role: 'display', roomCode, token } : null;
  const room = useRoom(credentials);

  if (room.status === 'missing' || room.status === 'ended') {
    return (
      <Notice title={room.status === 'ended' ? 'A sala foi encerrada' : 'Tela sem sala'}>
        Abra a tela da TV pelo botão “Abrir tela da TV”, no console do administrador.
      </Notice>
    );
  }
  if (!room.update) return <Notice title="Conectando...">Abrindo a tela da TV.</Notice>;

  const { view, hostOnline } = room.update;
  const players = view.players.filter((player) => player.status === 'active');

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1800px] flex-col gap-8 px-[var(--margin-x)] py-[clamp(24px,4vw,64px)]">
      <header className="flex flex-col gap-2">
        <Logo size="clamp(30px, 4vw, 76px)" />
        <h1 className="m-0 text-[clamp(34px,4.4vw,80px)] leading-tight">{view.roomName}</h1>
      </header>

      <div className="grid grid-cols-1 items-start gap-[clamp(32px,4vw,80px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-5">
          {view.phase === 'lobby' ? (
            <>
              <p className="m-0 max-w-3xl text-[clamp(22px,2.2vw,42px)] leading-snug">
                Entre pelo celular: aponte a câmera para o QR Code ou digite o código.
              </p>
              <JoinInfo roomCode={view.roomCode} />
            </>
          ) : (
            <p className="m-0 text-[clamp(26px,2.6vw,48px)] leading-snug">
              A partida começou: {PHASE_LABELS[view.phase]}.
            </p>
          )}
          {!hostOnline && (
            <p role="status" className="m-0 text-[clamp(20px,1.8vw,32px)] text-[#A35E00]">
              O administrador está desconectado. Aguardando ele voltar...
            </p>
          )}
        </section>

        <section aria-labelledby="tela-jogadores" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="tela-jogadores" className="m-0 text-[clamp(30px,3vw,56px)]">
              Quem já chegou
            </h2>
            <span className="rotate-3 rounded-full border-3 border-ink bg-crayon-yellow px-5 py-1 text-[clamp(22px,2vw,34px)]">
              {players.length} de {view.settings.maxPlayers}
            </span>
          </div>
          <ul className="m-0 grid grid-cols-[repeat(auto-fill,minmax(clamp(140px,12vw,230px),1fr))] gap-[clamp(14px,1.6vw,30px)] p-0">
            {players.map((player, index) => (
              <PlayerSticker
                key={player.id}
                player={player}
                tilt={TILTS[index % TILTS.length] ?? 0}
              />
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
