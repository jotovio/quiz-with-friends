import { BoardBackdrop } from '../features/board/BoardBackdrop';
import { DrawingMode } from '../features/board/DrawingMode';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AvatarChoice } from '../../../shared/avatars/catalog';
import type { GameView } from '../../../shared/game/views';
import { normalizeRoomCode } from '../../../shared/room-code';
import { Avatar } from '../avatars/Avatar';
import { AvatarEditor } from '../avatars/AvatarEditor';
import { api } from '../session/api';
import { playerStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { PhoneShell } from '../ui/PhoneShell';
import { PlayerAnswer } from '../features/answering/PlayerAnswer';
import { PlayerReveal } from '../features/reveal/PlayerReveal';
import { PlayerResults } from '../features/results/PlayerResults';
import { ErrorText, Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { ModeBadge, RulesButton } from '../features/modes/modes';
import { useTheme } from '../features/themes/theme';

const END_MESSAGES = {
  kicked: ['Você foi removido da sala', 'O administrador tirou você desta partida.'],
  room_closed: ['A sala foi encerrada', 'O administrador fechou a sala.'],
  invalid: ['Sua sessão nesta sala acabou', 'Entre de novo pelo código da sala.'],
  left: ['Você saiu da sala', 'Até a próxima!'],
} as const;

export function PlayerRoom() {
  const code = normalizeRoomCode(useParams().code ?? '');
  const credentials = playerStorage.credentials(code);
  const room = useRoom(credentials);
  const sessionOver = room.status === 'missing' || room.status === 'ended';

  // Sessão encerrada: esquece a credencial para o aparelho poder entrar de novo depois.
  useEffect(() => {
    if (sessionOver) playerStorage.clear(code);
  }, [sessionOver, code]);

  if (!credentials) return <Navigate to={`/entrar/${code}`} replace />;

  if (sessionOver) {
    const [title, text] = END_MESSAGES[room.endReason ?? 'invalid'];
    return (
      <Notice
        title={title}
        actions={
          <CrayonLink to="/" variant="blue">
            Voltar ao início
          </CrayonLink>
        }
      >
        {text}
      </Notice>
    );
  }

  if (!room.update)
    return <Notice title="Entrando na sala...">Conectando ao servidor do jogo.</Notice>;

  const { view, hostOnline } = room.update;
  return <PlayerScreen view={view} hostOnline={hostOnline} />;
}

/** Escolhe a tela do celular conforme a fase da partida. */
function PlayerScreen({ view, hostOnline }: { view: GameView; hostOnline: boolean }) {
  useTheme(view.settings.theme);
  const shell = { roomCode: view.roomCode, hostOnline, hostName: view.hostName };

  if (view.phase === 'lobby') return <PlayerLobby view={view} shell={shell} />;
  // Chegou com a partida em andamento: acompanha e espera a vez de entrar.
  if (view.me?.waiting) {
    return (
      <PhoneShell {...shell}>
        <LateArrival view={view} />
      </PhoneShell>
    );
  }

  let content: ReactNode;
  switch (view.phase) {
    case 'answering':
      content = <PlayerAnswer view={view} />;
      break;
    case 'revealing':
    case 'voting':
    case 'vote_closed':
      content = <PlayerReveal view={view} />;
      break;
    case 'podium':
    case 'ranking':
    case 'finished':
      // Ao mudar de fase, o celular acompanha a TV (pódio ou lista); depois, cada um alterna.
      content = <PlayerResults key={view.phase} view={view} />;
      break;
    default:
      content = <PlayerWaiting view={view} />;
  }
  return <PhoneShell {...shell}>{content}</PhoneShell>;
}

/** Entre as fases: quando não há nada para fazer no celular, o jogador olha para a TV. */
function PlayerWaiting({ view }: { view: GameView }) {
  const podium = view.phase === 'podium';
  return (
    <PaperCard color="postit" tilt={-1.2}>
      <div className="flex flex-col items-center gap-3">
        <h1 className="anim-slap m-0 text-[clamp(32px,9vw,44px)] leading-tight">
          {podium
            ? 'Olhe para a TV!'
            : view.mode === 'likely'
              ? 'Todos escolheram!'
              : 'Respostas encerradas!'}
        </h1>
        <p className="m-0 text-xl">
          {podium
            ? 'O pódio está sendo revelado. Seu resultado aparece aqui logo depois.'
            : `${view.mode === 'likely' ? 'Os resultados' : view.mode === 'cards' ? 'As cartas' : 'As respostas'} vão aparecer na TV, uma pergunta por vez.`}
        </p>
      </div>
    </PaperCard>
  );
}

const PHASE_LABELS: Partial<Record<GameView['phase'], string>> = {
  answering: 'Respondendo',
  answers_closed: 'Respostas encerradas',
  voting: 'Votação aberta',
  vote_closed: 'Resultado da pergunta',
  podium: 'Pódio',
  ranking: 'Lista completa',
  finished: 'Partida encerrada',
};

/** Quem chegou no meio: vê quem está jogando, em que pé está a partida e quando entra. */
function LateArrival({ view }: { view: GameView }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const playing = view.players.filter((player) => player.status === 'active');
  const nextQuestion = view.me?.waiting === 'question';
  const index = view.reveal?.index ?? view.questionIndex;
  const stage = PHASE_LABELS[view.phase] ?? 'Em andamento';

  async function leave() {
    const result = await api.playerCommand({ type: 'leave' });
    if (!result.ok) return setError(result.error.message);
    playerStorage.clear(view.roomCode);
    navigate('/', { replace: true });
  }

  return (
    <div className="flex flex-col gap-4" data-testid="espera-proxima-rodada">
      <PaperCard color="postit" tilt={-1.2}>
        <div className="flex flex-col items-center gap-3">
          <h1 className="anim-slap m-0 text-[clamp(30px,8.5vw,42px)] leading-tight">
            Você chegou no meio da partida!
          </h1>
          <p className="m-0 text-xl leading-snug">
            {nextQuestion
              ? 'Entre e acompanhe a rodada atual. Você começará a jogar na próxima pergunta.'
              : 'Acompanhe pela TV: esta partida está no fim, e você entra na próxima.'}
          </p>
        </div>
      </PaperCard>

      <p
        role="status"
        className="m-0 rounded-2xl border-2 border-ink bg-white px-4 py-3 text-xl leading-snug"
      >
        Agora: {stage}
        {view.phase !== 'podium' && view.phase !== 'ranking' && view.phase !== 'finished'
          ? ` · pergunta ${index + 1} de ${view.totalQuestions}`
          : ''}
      </p>

      <section aria-labelledby="jogando-agora" className="flex flex-col gap-3">
        <h2 id="jogando-agora" className="m-0 text-[26px]">
          Jogando agora ({playing.length})
        </h2>
        <ul className="m-0 flex flex-wrap justify-center gap-3 p-0">
          {playing.map((player) => (
            <li
              key={player.id}
              className="flex list-none items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-4 pl-1 text-xl"
            >
              <Avatar avatar={player.avatar} size="40px" />
              {player.name}
            </li>
          ))}
        </ul>
      </section>

      <button
        type="button"
        onClick={() => void leave()}
        className="min-h-11 self-center text-xl text-ink-soft underline decoration-dashed underline-offset-4"
      >
        Desistir e sair da sala
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

interface ShellProps {
  roomCode: string;
  hostOnline: boolean;
  hostName: string;
}

function PlayerLobby({ view, shell }: { view: GameView; shell: ShellProps }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState<AvatarChoice | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const me = view.players.find((player) => player.id === view.me?.playerId);
  const others = view.players.filter(
    (player) => player.status === 'active' && player.id !== me?.id,
  );
  if (!me) return null;

  async function saveAvatar() {
    if (!editing) return;
    const result = await api.playerCommand({ type: 'update_avatar', avatar: editing });
    if (!result.ok) return setError(result.error.message);
    setEditing(null);
  }

  async function leave() {
    const result = await api.playerCommand({ type: 'leave' });
    if (!result.ok) return setError(result.error.message);
    playerStorage.clear(view.roomCode);
    navigate('/', { replace: true });
  }

  const leaveControls = confirmLeave ? (
    <span className="flex gap-2">
      <CrayonButton variant="red" onClick={() => void leave()} className="min-h-12 px-4 text-2xl">
        Sair mesmo
      </CrayonButton>
      <CrayonButton
        variant="white"
        onClick={() => setConfirmLeave(false)}
        className="min-h-12 px-4 text-2xl"
      >
        Ficar
      </CrayonButton>
    </span>
  ) : (
    <button
      type="button"
      onClick={() => setConfirmLeave(true)}
      className="min-h-11 text-xl text-ink-soft underline decoration-dashed underline-offset-4"
    >
      Sair da sala
    </button>
  );

  return (
    <PhoneShell {...shell} footer={leaveControls}>
      <BoardBackdrop />
      {drawing && <DrawingMode playerId={me.id} onClose={() => setDrawing(false)} />}
      <div>
        <h1 className="m-0 text-[clamp(32px,9vw,44px)] leading-tight">{view.roomName}</h1>
        <div className="my-2 flex flex-wrap items-center justify-center gap-2">
          <ModeBadge mode={view.mode} className="text-lg" />
          <RulesButton mode={view.mode} className="text-lg" settings={view.settings} />
        </div>
        <p role="status" className="m-0 text-xl text-ink-soft">
          Aguardando {view.hostName} começar a partida.
        </p>
      </div>

      {editing ? (
        <PaperCard color="white" tilt={0} tape={null}>
          <div className="flex flex-col gap-5">
            <AvatarEditor value={editing} onChange={setEditing} />
            <div className="flex flex-wrap justify-center gap-3">
              <CrayonButton variant="green" onClick={() => void saveAvatar()}>
                Salvar
              </CrayonButton>
              <CrayonButton variant="white" onClick={() => setEditing(null)}>
                Cancelar
              </CrayonButton>
            </div>
          </div>
        </PaperCard>
      ) : (
        <PaperCard color="postit" tilt={-1.5}>
          <div className="flex items-center justify-center gap-4">
            <Avatar avatar={me.avatar} size="96px" label={`Avatar de ${me.name}`} />
            <div className="flex min-w-0 flex-col items-center gap-1">
              <span className="truncate text-[28px] leading-tight">{me.name}</span>
              <button
                type="button"
                onClick={() => setEditing(me.avatar)}
                className="min-h-11 self-center text-xl underline decoration-dashed underline-offset-4"
              >
                Trocar personagem
              </button>
            </div>
          </div>
        </PaperCard>
      )}

      <button
        type="button"
        onClick={() => setDrawing(true)}
        className="inline-flex min-h-12 items-center gap-3 self-center rounded-full border-2 border-dashed border-ink bg-white/80 px-5 text-xl"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />
        </svg>
        Desenhar no quadro enquanto espera
      </button>

      <section aria-labelledby="outros" className="flex flex-col gap-3">
        <h2 id="outros" className="m-0 text-[28px]">
          Também estão aqui ({others.length})
        </h2>
        {others.length === 0 ? (
          <p className="m-0 text-xl text-ink-soft">Você é o primeiro a chegar!</p>
        ) : (
          <ul className="m-0 flex flex-wrap justify-center gap-3 p-0">
            {others.map((player) => (
              <li
                key={player.id}
                className={`anim-slap flex list-none items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-4 pl-1 text-xl ${player.connected ? '' : 'opacity-60'}`}
              >
                <Avatar avatar={player.avatar} size="40px" />
                {player.name}
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <ErrorText>{error}</ErrorText>}
    </PhoneShell>
  );
}
