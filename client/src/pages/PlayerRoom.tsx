import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AvatarChoice } from '../../../shared/avatars/catalog';
import type { GameView } from '../../../shared/game/views';
import { normalizeRoomCode } from '../../../shared/room-code';
import { Avatar } from '../avatars/Avatar';
import { AvatarEditor } from '../avatars/AvatarEditor';
import { useConnection } from '../realtime/useConnection';
import { api } from '../session/api';
import { playerStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';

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

  return <PlayerLobby view={room.update.view} hostOnline={room.update.hostOnline} />;
}

function PlayerLobby({ view, hostOnline }: { view: GameView; hostOnline: boolean }) {
  const navigate = useNavigate();
  const connection = useConnection();
  const [editing, setEditing] = useState<AvatarChoice | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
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

  const waiting = !hostOnline
    ? `${view.hostName} saiu por um instante. Aguardando voltar...`
    : view.phase === 'lobby'
      ? `Aguardando ${view.hostName} começar a partida.`
      : 'A partida começou! As telas das perguntas chegam na próxima etapa do desenvolvimento.';

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-lg flex-col gap-6 px-[var(--margin-x)] pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-3">
        <Logo size="clamp(24px, 7vw, 34px)" />
        <span className="rotate-2 rounded-full border-2 border-ink bg-white px-3 py-0.5 text-lg">
          Sala {view.roomCode}
        </span>
      </div>

      <div>
        <h1 className="m-0 text-[clamp(32px,9vw,44px)] leading-tight">{view.roomName}</h1>
        <p role="status" className="m-0 text-xl text-ink-soft">
          {waiting}
        </p>
      </div>

      {editing ? (
        <PaperCard color="white" tilt={0} tape={null}>
          <div className="flex flex-col gap-5">
            <AvatarEditor value={editing} onChange={setEditing} />
            <div className="flex flex-wrap gap-3">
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
          <div className="flex items-center gap-4">
            <Avatar avatar={me.avatar} size="96px" label={`Avatar de ${me.name}`} />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="truncate text-[28px] leading-tight">{me.name}</span>
              {view.phase === 'lobby' && (
                <button
                  type="button"
                  onClick={() => setEditing(me.avatar)}
                  className="min-h-11 self-start text-xl underline decoration-dashed underline-offset-4"
                >
                  Trocar personagem
                </button>
              )}
            </div>
          </div>
        </PaperCard>
      )}

      <section aria-labelledby="outros" className="flex flex-col gap-3">
        <h2 id="outros" className="m-0 text-[28px]">
          Também estão aqui ({others.length})
        </h2>
        {others.length === 0 ? (
          <p className="m-0 text-xl text-ink-soft">Você é o primeiro a chegar!</p>
        ) : (
          <ul className="m-0 flex flex-wrap gap-3 p-0">
            {others.map((player) => (
              <li
                key={player.id}
                className={`flex list-none items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-4 pl-1 text-xl ${player.connected ? '' : 'opacity-60'}`}
              >
                <Avatar avatar={player.avatar} size="40px" />
                {player.name}
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <ErrorText>{error}</ErrorText>}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <ConnectionSticker status={connection} />
        {view.phase === 'lobby' &&
          (confirmLeave ? (
            <span className="flex gap-2">
              <CrayonButton
                variant="red"
                onClick={() => void leave()}
                className="min-h-12 px-4 text-2xl"
              >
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
          ))}
      </footer>
    </main>
  );
}
