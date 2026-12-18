import { useSearchParams } from 'react-router-dom';
import type { Credentials } from '../../../shared/events';
import type { GameView } from '../../../shared/game/views';
import { normalizeRoomCode } from '../../../shared/room-code';
import { QuestionStage } from '../features/answering/QuestionStage';
import { RevealStage } from '../features/reveal/RevealStage';
import { Podium } from '../features/results/Podium';
import { RankingList } from '../features/results/RankingList';
import { ScoringNote } from '../features/results/ScoringNote';
import { useRoomSounds } from '../audio/useRoomSounds';
import { useRoom } from '../session/useRoom';
import { SoundControl } from '../ui/SoundControl';
import { useWakeLock } from '../ui/useWakeLock';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { PlayerSticker } from '../ui/PlayerSticker';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

/** Tela da TV: só mostra, não controla nada. Aberta pelo console com um token de leitura. */
export function Display() {
  const [params] = useSearchParams();
  const roomCode = normalizeRoomCode(params.get('sala') ?? '');
  const token = params.get('t') ?? '';
  const credentials: Credentials | null =
    roomCode && token ? { role: 'display', roomCode, token } : null;
  const room = useRoom(credentials);
  useWakeLock();
  // A TV é o alto-falante da sala.
  useRoomSounds(room.update?.view ?? null, true);

  if (room.status === 'missing' || room.status === 'ended') {
    return (
      <Notice title={room.status === 'ended' ? 'A sala foi encerrada' : 'Tela sem sala'}>
        Abra a tela da TV pelo botão “Abrir tela da TV”, no console do administrador.
      </Notice>
    );
  }
  if (!room.update) return <Notice title="Conectando...">Abrindo a tela da TV.</Notice>;

  const { view, hostOnline } = room.update;

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1800px] flex-col gap-8 px-[var(--margin-x)] py-[clamp(24px,4vw,64px)]">
      {!hostOnline && (
        <p
          role="status"
          className="m-0 self-start rounded-2xl border-2 border-dashed border-[#A35E00] bg-white px-5 py-2 text-[clamp(20px,1.8vw,32px)] text-[#8A4F00]"
        >
          {view.hostName} está desconectado. A partida continua quando ele voltar.
        </p>
      )}
      <DisplayContent view={view} />
      <div className="fixed right-4 bottom-4 opacity-80 focus-within:opacity-100 hover:opacity-100">
        <SoundControl />
      </div>
    </main>
  );
}

function DisplayContent({ view }: { view: GameView }) {
  if (view.phase === 'answering') return <QuestionStage view={view} />;
  if (view.phase === 'revealing' || view.phase === 'voting' || view.phase === 'vote_closed') {
    return <RevealStage view={view} />;
  }
  if (view.phase === 'podium') {
    return (
      <>
        <h1 className="m-0 text-center text-[clamp(40px,5vw,96px)]">Pódio</h1>
        <Podium ranking={view.ranking ?? []} />
      </>
    );
  }
  if (view.phase === 'ranking' || view.phase === 'finished') {
    return (
      <section
        aria-labelledby="ranking-tv"
        className="mx-auto flex w-full max-w-5xl flex-col gap-6"
      >
        <h1 id="ranking-tv" className="m-0 text-[clamp(40px,5vw,96px)]">
          Ranking final
        </h1>
        <RankingList ranking={view.ranking ?? []} size="clamp(22px, 2.4vw, 46px)" />
        <ScoringNote className="text-[clamp(18px,1.6vw,30px)]" />
      </section>
    );
  }

  if (view.phase === 'lobby') {
    const players = view.players.filter((player) => player.status === 'active');
    return (
      <>
        <header className="flex flex-col gap-2">
          <Logo size="clamp(30px, 4vw, 76px)" />
          <h1 className="m-0 text-[clamp(34px,4.4vw,80px)] leading-tight">{view.roomName}</h1>
        </header>
        <div className="grid grid-cols-1 items-start gap-[clamp(32px,4vw,80px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <section className="flex flex-col gap-5">
            <p className="m-0 max-w-3xl text-[clamp(22px,2.2vw,42px)] leading-snug">
              Entre pelo celular: aponte a câmera para o QR Code ou digite o código.
            </p>
            <JoinInfo roomCode={view.roomCode} />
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
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10">
      <Logo size="clamp(30px, 4vw, 76px)" />
      <div className="w-full max-w-5xl">
        <PaperCard color="postit" tilt={-1.2}>
          <div className="flex flex-col gap-4">
            <h1 className="anim-slap m-0 text-[clamp(40px,5vw,96px)] leading-tight">
              Respostas encerradas!
            </h1>
            <p className="m-0 text-[clamp(22px,2.2vw,42px)] leading-snug">
              Em instantes, as respostas aparecem aqui.
            </p>
          </div>
        </PaperCard>
      </div>
    </div>
  );
}
