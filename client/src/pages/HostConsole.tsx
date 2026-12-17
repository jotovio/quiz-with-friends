import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LIMITS } from '../../../shared/game/limits';
import type { GameView } from '../../../shared/game/views';
import { QuestionStage } from '../features/answering/QuestionStage';
import { useConnection } from '../realtime/useConnection';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { PlayerSticker } from '../ui/PlayerSticker';
import { PHASE_LABELS } from '../ui/phases';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

export function HostConsole() {
  const room = useRoom(hostStorage.credentials());

  if (room.status === 'missing' || room.status === 'ended') {
    return (
      <Notice
        title={room.status === 'ended' ? 'A sala foi encerrada' : 'Nenhuma sala aberta'}
        actions={
          <CrayonLink to="/criar" variant="red">
            Criar uma sala
          </CrayonLink>
        }
      >
        Crie uma sala para receber os jogadores.
      </Notice>
    );
  }
  if (!room.update) {
    return <Notice title="Abrindo a sala...">Conectando ao servidor do jogo.</Notice>;
  }

  return <HostScreen view={room.update.view} displayToken={room.update.displayToken} />;
}

/** Console do administrador: escolhe o conteúdo conforme a fase e mantém o rodapé de controle. */
function HostScreen({ view, displayToken }: { view: GameView; displayToken: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function command(request: Parameters<typeof api.hostCommand>[0]) {
    setBusy(true);
    setError(null);
    const result = await api.hostCommand(request);
    setBusy(false);
    // Versão antiga quer dizer que alguém (ou o avanço automático) já mudou a partida: tudo certo.
    if (!result.ok && result.error.code !== 'stale_version') setError(result.error.message);
  }

  const versioned = (type: 'start_game' | 'close_question') =>
    void command({ expectedVersion: view.version, command: { type } });

  if (view.phase === 'answering') {
    const last = (view.currentQuestion?.index ?? 0) >= view.totalQuestions - 1;
    return (
      <HostFrame view={view} displayToken={displayToken} error={error} compact>
        <QuestionStage
          view={view}
          controls={
            <CrayonButton
              variant="blue"
              disabled={busy}
              onClick={() => versioned('close_question')}
            >
              {last ? 'Encerrar respostas' : 'Próxima pergunta'}
            </CrayonButton>
          }
        />
      </HostFrame>
    );
  }

  if (view.phase === 'lobby') {
    const active = view.players.filter((player) => player.status === 'active').length;
    return (
      <HostFrame
        view={view}
        displayToken={displayToken}
        error={error}
        actions={
          <CrayonButton
            variant="red"
            disabled={busy || active < LIMITS.minPlayers}
            onClick={() => versioned('start_game')}
          >
            Começar partida
          </CrayonButton>
        }
      >
        <HostLobby
          view={view}
          onKick={(playerId) => void command({ command: { type: 'kick_player', playerId } })}
        />
      </HostFrame>
    );
  }

  return (
    <HostFrame view={view} displayToken={displayToken} error={error}>
      <PaperCard color="postit" tilt={-1}>
        <div className="flex flex-col gap-3">
          <h2 className="anim-slap m-0 text-[clamp(32px,3.6vw,64px)] leading-tight">
            {view.phase === 'answers_closed'
              ? 'Todas as respostas chegaram!'
              : `Fase: ${PHASE_LABELS[view.phase]}`}
          </h2>
          <p className="m-0 text-[clamp(20px,1.9vw,34px)] leading-snug">
            As {view.totalQuestions} perguntas foram respondidas. A revelação e a votação chegam na
            próxima etapa do desenvolvimento.
          </p>
        </div>
      </PaperCard>
    </HostFrame>
  );
}

interface HostFrameProps {
  view: GameView;
  displayToken: string | null;
  error: string | null;
  children: ReactNode;
  /** Botões principais do rodapé (por exemplo, "Começar partida"). */
  actions?: ReactNode;
  /** Durante as perguntas, a tela fica toda para a pergunta: sem o título da sala. */
  compact?: boolean;
}

function HostFrame({
  view,
  displayToken,
  error,
  children,
  actions,
  compact = false,
}: HostFrameProps) {
  const navigate = useNavigate();
  const connection = useConnection();
  const [confirmClose, setConfirmClose] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  async function closeRoom() {
    const result = await api.closeRoom();
    if (!result.ok) return setCloseError(result.error.message);
    hostStorage.clear();
    navigate('/');
  }

  function openDisplay() {
    if (!displayToken) return;
    const url = `/tela?sala=${encodeURIComponent(view.roomCode)}&t=${encodeURIComponent(displayToken)}`;
    window.open(url, 'qwf-tela', 'noopener');
  }

  const message = error ?? closeError;

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1800px] flex-col gap-8 px-[var(--margin-x)] pt-[clamp(24px,4vw,60px)] pb-6">
      {!compact && (
        <header className="flex flex-col gap-2">
          <Logo size="clamp(30px, 4vw, 72px)" />
          <h1 className="m-0 text-[clamp(34px,4.2vw,72px)] leading-tight">{view.roomName}</h1>
        </header>
      )}

      {children}

      {message && <ErrorText>{message}</ErrorText>}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t-2 border-dashed border-ink-soft/40 pt-5">
        <ConnectionSticker status={connection} />
        <div className="flex flex-wrap gap-4">
          {confirmClose ? (
            <>
              <CrayonButton variant="red" onClick={() => void closeRoom()}>
                Sim, encerrar
              </CrayonButton>
              <CrayonButton variant="white" onClick={() => setConfirmClose(false)}>
                Continuar jogando
              </CrayonButton>
            </>
          ) : (
            <CrayonButton variant="white" onClick={() => setConfirmClose(true)}>
              Encerrar sala
            </CrayonButton>
          )}
          <CrayonButton variant="white" onClick={openDisplay} disabled={!displayToken}>
            Abrir tela da TV
          </CrayonButton>
          {actions}
        </div>
      </footer>
    </main>
  );
}

function HostLobby({ view, onKick }: { view: GameView; onKick: (playerId: string) => void }) {
  const players = view.players.filter((player) => player.status === 'active');
  const canStart = players.length >= LIMITS.minPlayers;

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-[clamp(32px,4vw,72px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section aria-labelledby="como-entrar" className="flex flex-col gap-5">
          <h2 id="como-entrar" className="m-0 text-[clamp(26px,2.4vw,42px)]">
            Entrem pelo celular
          </h2>
          <p className="m-0 max-w-2xl text-[clamp(20px,1.9vw,34px)] leading-snug">
            Aponte a câmera para o QR Code ou digite o código no site. Todos precisam estar no mesmo
            Wi-Fi.
          </p>
          <JoinInfo roomCode={view.roomCode} />
        </section>

        <section aria-labelledby="quem-chegou" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="quem-chegou" className="m-0 text-[clamp(28px,2.8vw,52px)]">
              Quem já chegou
            </h2>
            <span className="rotate-3 rounded-full border-3 border-ink bg-crayon-yellow px-5 py-1 text-[clamp(20px,1.8vw,32px)]">
              {players.length} de {view.settings.maxPlayers}
            </span>
          </div>
          {players.length === 0 ? (
            <p className="m-0 rounded-[20px] border-3 border-dashed border-ink-soft p-8 text-center text-[clamp(20px,1.8vw,30px)] text-ink-soft">
              Ninguém entrou ainda. Mostre o QR Code para os seus amigos!
            </p>
          ) : (
            <ul className="m-0 grid grid-cols-[repeat(auto-fill,minmax(clamp(130px,11vw,210px),1fr))] gap-[clamp(14px,1.6vw,28px)] p-0">
              {players.map((player, index) => (
                <PlayerSticker
                  key={player.id}
                  player={player}
                  tilt={TILTS[index % TILTS.length] ?? 0}
                  onKick={() => onKick(player.id)}
                />
              ))}
            </ul>
          )}
          <p className="m-0 text-xl text-ink-soft">
            {canStart
              ? `${view.totalQuestions} perguntas prontas. Quando todos chegarem, comece a partida.`
              : `Faltam jogadores: o mínimo é ${LIMITS.minPlayers}.`}
          </p>
        </section>
      </div>

      {view.questions && (
        <details className="max-w-3xl text-xl">
          <summary className="min-h-11 cursor-pointer">
            Ver as {view.questions.length} perguntas desta partida
          </summary>
          <ol className="mt-3 flex flex-col gap-2 pl-8">
            {view.questions.map((question) => (
              <li key={question.id}>{question.text}</li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
