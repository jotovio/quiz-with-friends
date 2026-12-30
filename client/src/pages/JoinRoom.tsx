import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DEFAULT_AVATAR, AVATAR_COLORS, type AvatarChoice } from '../../../shared/avatars/catalog';
import type { RoomSummary } from '../../../shared/events';
import { LIMITS } from '../../../shared/game/limits';
import { normalizeRoomCode } from '../../../shared/room-code';
import { AvatarEditor } from '../avatars/AvatarEditor';
import { api } from '../session/api';
import { playerStorage } from '../session/storage';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { useTheme } from '../features/themes/theme';

type Lookup =
  { status: 'loading' } | { status: 'missing' } | { status: 'found'; room: RoomSummary };

function randomAvatar(): AvatarChoice {
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  return { ...DEFAULT_AVATAR, color: color?.id ?? DEFAULT_AVATAR.color };
}

export function JoinRoom() {
  const code = normalizeRoomCode(useParams().code ?? '');
  // Link do administrador que também joga: /entrar/CODIGO?adm=...
  const hostKey = useSearchParams()[0].get('adm') ?? undefined;
  const [lookup, setLookup] = useState<Lookup>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/rooms/${encodeURIComponent(code)}`, { signal: controller.signal })
      .then(async (response) =>
        setLookup(
          response.ok
            ? { status: 'found', room: (await response.json()) as RoomSummary }
            : { status: 'missing' },
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) setLookup({ status: 'missing' });
      });
    return () => controller.abort();
  }, [code]);

  // Já está nesta sala (por exemplo, recarregou a página): volta direto para ela.
  if (playerStorage.get(code)) return <Navigate to={`/sala/${code}`} replace />;

  if (lookup.status === 'loading') {
    return <Notice title="Procurando a sala...">Só um instante.</Notice>;
  }
  if (lookup.status === 'missing') {
    return (
      <Notice
        title="Sala não encontrada"
        actions={
          <CrayonLink to="/" variant="blue">
            Digitar outro código
          </CrayonLink>
        }
      >
        Não existe sala com o código <strong className="font-normal">{code}</strong>. Confira o
        código na TV e se o celular está no mesmo Wi-Fi do computador do jogo.
      </Notice>
    );
  }
  if (!lookup.room.acceptingPlayers && hostKey === undefined) {
    return (
      <Notice
        title="A sala está cheia"
        actions={
          <CrayonLink to="/" variant="white">
            Voltar ao início
          </CrayonLink>
        }
      >
        {`A sala ${lookup.room.roomName} já tem ${lookup.room.maxPlayers} jogadores.`}
      </Notice>
    );
  }

  return <JoinForm room={lookup.room} hostKey={hostKey} />;
}

function JoinForm({ room, hostKey }: { room: RoomSummary; hostKey: string | undefined }) {
  useTheme(room.theme);
  const navigate = useNavigate();
  const nameId = useId();
  const errorId = useId();
  const [avatar, setAvatar] = useState<AvatarChoice>(randomAvatar);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return setError('Escolha um apelido.');
    setSending(true);
    setError(null);
    const returnToken = playerStorage.returnToken(room.roomCode);
    const result = await api.join({
      roomCode: room.roomCode,
      name,
      avatar,
      ...(hostKey !== undefined ? { hostKey } : {}),
      ...(returnToken !== null ? { returnToken } : {}),
    });
    setSending(false);
    if (!result.ok) return setError(result.error.message);
    playerStorage.save({
      roomCode: result.roomCode,
      playerId: result.playerId,
      token: result.playerToken,
    });
    navigate(`/sala/${result.roomCode}`, { replace: true });
  }

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-lg flex-col gap-5 px-[var(--margin-x)] pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          aria-label="Voltar ao início"
          className="inline-flex min-h-11 min-w-0 items-center no-underline"
        >
          <Logo size="clamp(19px, 5.4vw, 32px)" />
        </Link>
        <span className="shrink-0 rotate-2 rounded-full border-2 border-ink bg-white px-3 py-0.5 text-lg whitespace-nowrap">
          Sala {room.roomCode}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-6" noValidate>
        <div>
          <h1 className="m-0 text-[clamp(36px,10vw,48px)] leading-tight">Quem é você?</h1>
          <p className="m-0 text-xl text-ink-soft">Entrando em: {room.roomName}</p>
        </div>

        {hostKey !== undefined && (
          <p
            data-testid="entrada-administrador"
            className="m-0 rounded-2xl border-2 border-ink bg-sky px-4 py-3 text-lg leading-snug"
          >
            Você vai jogar como administrador: responde e vota pelo celular, e os controles da
            partida continuam no computador.
          </p>
        )}
        {room.inProgress && (
          <p
            data-testid="entrada-no-meio"
            className="m-0 rounded-2xl border-2 border-dashed border-ink bg-white px-4 py-3 text-lg leading-snug"
          >
            A partida já começou: você entra agora e começa a jogar na próxima rodada.
          </p>
        )}

        <AvatarEditor value={avatar} onChange={setAvatar} disabled={sending} />

        <div className="flex flex-col gap-2">
          <label htmlFor={nameId} className="text-xl">
            Seu apelido
          </label>
          <input
            id={nameId}
            value={name}
            maxLength={LIMITS.playerNameMaxLength}
            autoComplete="nickname"
            enterKeyHint="go"
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            className="min-h-13 rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-4 text-2xl"
          />
          <span className="self-center text-base text-ink-soft">
            {[...name].length}/{LIMITS.playerNameMaxLength}
          </span>
          {error && <ErrorText id={errorId}>{error}</ErrorText>}
        </div>

        <CrayonButton type="submit" variant="green" className="mt-auto w-full" disabled={sending}>
          {sending ? 'Entrando...' : room.inProgress ? 'Entrar na sala' : 'Entrar no lobby'}
        </CrayonButton>
      </form>
    </main>
  );
}
