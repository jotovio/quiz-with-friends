import { useSearchParams } from 'react-router-dom';
import type { Credentials } from '../../../shared/events';
import type { GameView } from '../../../shared/game/views';
import { normalizeRoomCode } from '../../../shared/room-code';
import { QuestionStage } from '../features/answering/QuestionStage';
import { RevealStage } from '../features/reveal/RevealStage';
import { ResultsStage } from '../features/results/ResultsStage';
import { useRoomSounds } from '../audio/useRoomSounds';
import { useRoom } from '../session/useRoom';
import { SoundControl } from '../ui/SoundControl';
import { useWakeLock } from '../ui/useWakeLock';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { TvLobby } from '../features/lobby/TvLobby';
import { useTheme } from '../features/themes/theme';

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
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1800px] flex-col gap-[clamp(16px,2.4vh,32px)] px-[var(--margin-x)] py-[clamp(18px,3vh,48px)]">
      {!hostOnline && (
        <p
          role="status"
          className="m-0 self-center rounded-2xl border-2 border-dashed border-warn bg-white px-5 py-2 text-[clamp(20px,1.8vw,32px)] text-warn-deep"
        >
          {view.hostName} está sem conexão. A partida continua assim que voltar.
        </p>
      )}
      <DisplayContent view={view} />
      <div className="fixed right-4 bottom-4 z-50 opacity-80 focus-within:opacity-100 hover:opacity-100">
        <SoundControl />
      </div>
    </main>
  );
}

function DisplayContent({ view }: { view: GameView }) {
  useTheme(view.settings.theme);
  if (view.phase === 'answering') return <QuestionStage view={view} />;
  if (view.phase === 'revealing' || view.phase === 'voting' || view.phase === 'vote_closed') {
    return <RevealStage view={view} />;
  }
  if (view.phase === 'podium') return <ResultsStage view={view} live />;
  if (view.phase === 'ranking' || view.phase === 'finished') {
    return <ResultsStage view={view} live={false} />;
  }

  if (view.phase === 'lobby') return <TvLobby view={view} />;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10">
      <Logo size="clamp(30px, 4vw, 76px)" />
      <div className="w-full max-w-5xl">
        <PaperCard color="postit" tilt={-1.2}>
          <div className="flex flex-col gap-4">
            <h1 className="anim-slap m-0 text-[clamp(40px,5vw,96px)] leading-tight">
              {view.mode === 'likely' ? 'Todos escolheram!' : 'Respostas encerradas!'}
            </h1>
            <p className="m-0 text-[clamp(22px,2.2vw,42px)] leading-snug">
              {view.mode === 'likely'
                ? 'Em instantes, os resultados aparecem aqui.'
                : view.mode === 'cards'
                  ? 'Em instantes, as cartas aparecem aqui.'
                  : 'Em instantes, as respostas aparecem aqui.'}
            </p>
          </div>
        </PaperCard>
      </div>
    </div>
  );
}
