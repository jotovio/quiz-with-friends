import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LIMITS } from '../../../shared/game/limits';
import type { GameView } from '../../../shared/game/views';
import { useConnection } from '../realtime/useConnection';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { PlayerSticker } from '../ui/PlayerSticker';
import { PHASE_LABELS } from '../ui/phases';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

export function HostConsole() {
  const room = useRoom(hostStorage.credentials());
  const connection = useConnection();

  if (room.status === 'missing' || (room.status === 'ended' && room.endReason !== null)) {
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

  return (
    <HostLobby
      view={room.update.view}
      displayToken={room.update.displayToken}
      connection={connection}
    />
  );
}

function HostLobby({
  view,
  displayToken,
  connection,
}: {
  view: GameView;
  displayToken: string | null;
  connection: ReturnType<typeof useConnection>;
}) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const players = view.players.filter((player) => player.status === 'active');
  const canStart = view.phase === 'lobby' && players.length >= LIMITS.minPlayers;
  const inLobby = view.phase === 'lobby';

  async function command(request: Parameters<typeof api.hostCommand>[0]) {
    setBusy(true);
    setError(null);
    const result = await api.hostCommand(request);
    setBusy(false);
    if (!result.ok) setError(result.error.message);
  }

  async function closeRoom() {
    const result = await api.closeRoom();
    if (!result.ok) return setError(result.error.message);
    hostStorage.clear();
    navigate('/');
  }

  function openDisplay() {
    if (!displayToken) return;
    const url = `/tela?sala=${encodeURIComponent(view.roomCode)}&t=${encodeURIComponent(displayToken)}`;
    window.open(url, 'qwf-tela', 'noopener');
  }

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1700px] flex-col gap-8 px-[var(--margin-x)] pt-[clamp(24px,4vw,60px)] pb-8">
      <header className="flex flex-col gap-2">
        <Logo size="clamp(30px, 4vw, 72px)" />
        <h1 className="m-0 text-[clamp(34px,4.2vw,72px)] leading-tight">{view.roomName}</h1>
      </header>

      <div className="grid grid-cols-1 items-start gap-[clamp(32px,4vw,72px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section aria-labelledby="como-entrar" className="flex flex-col gap-5">
          <h2 id="como-entrar" className="m-0 text-[clamp(26px,2.4vw,42px)]">
            {inLobby ? 'Entrem pelo celular' : 'Partida em andamento'}
          </h2>
          {inLobby ? (
            <>
              <p className="m-0 max-w-2xl text-[clamp(20px,1.9vw,34px)] leading-snug">
                Aponte a câmera para o QR Code ou digite o código no site. Todos precisam estar no
                mesmo Wi-Fi.
              </p>
              <JoinInfo roomCode={view.roomCode} />
            </>
          ) : (
            <p className="m-0 max-w-2xl text-[clamp(20px,1.9vw,34px)] leading-snug">
              Fase atual: <strong className="font-normal">{PHASE_LABELS[view.phase]}</strong>. As
              telas de perguntas, revelação e votação chegam na próxima etapa do desenvolvimento.
            </p>
          )}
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
                  {...(inLobby
                    ? {
                        onKick: () =>
                          void command({ command: { type: 'kick_player', playerId: player.id } }),
                      }
                    : {})}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      {view.questions && inLobby && (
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

      {error && <ErrorText>{error}</ErrorText>}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t-2 border-dashed border-ink-soft/40 pt-5">
        <div className="flex flex-wrap items-center gap-4">
          <ConnectionSticker status={connection} />
          {inLobby && (
            <span className="text-xl text-ink-soft">
              {canStart
                ? `${view.totalQuestions} perguntas prontas`
                : `Faltam jogadores: o mínimo é ${LIMITS.minPlayers}.`}
            </span>
          )}
        </div>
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
          {inLobby && (
            <CrayonButton
              variant="red"
              disabled={!canStart || busy}
              onClick={() =>
                void command({ expectedVersion: view.version, command: { type: 'start_game' } })
              }
            >
              Começar partida
            </CrayonButton>
          )}
        </div>
      </footer>
    </main>
  );
}
