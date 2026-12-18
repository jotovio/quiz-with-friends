import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LIMITS } from '../../../shared/game/limits';
import { formatTimeLimit } from '../../../shared/game/timing';
import type { GameView } from '../../../shared/game/views';
import { QuestionStage } from '../features/answering/QuestionStage';
import { RevealStage } from '../features/reveal/RevealStage';
import { Podium } from '../features/results/Podium';
import { RankingList } from '../features/results/RankingList';
import { ScoringNote } from '../features/results/ScoringNote';
import { LobbyQuestions } from '../features/lobby/LobbyQuestions';
import { ExportRoomDialog } from '../features/quizpack/RoomConfigDialogs';
import { useConnection } from '../realtime/useConnection';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { useWakeLock } from '../ui/useWakeLock';
import { isRoomSpeaker, useRoomSounds } from '../audio/useRoomSounds';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { SoundControl } from '../ui/SoundControl';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { PlayerSticker } from '../ui/PlayerSticker';

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

export function HostConsole() {
  const room = useRoom(hostStorage.credentials());
  useWakeLock();
  // Sem a tela da TV aberta, o console faz o papel de alto-falante da sala.
  useRoomSounds(
    room.update?.view ?? null,
    isRoomSpeaker('host', room.update?.displayOnline ?? false),
  );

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

type PhaseCommand =
  | 'start_game'
  | 'close_question'
  | 'start_reveal'
  | 'open_voting'
  | 'close_voting'
  | 'next_reveal'
  | 'show_ranking'
  | 'restart_game';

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

  /** Comandos que mudam de fase levam a versão: um clique duplo não pula duas fases. */
  const step = (type: PhaseCommand) =>
    void command({ expectedVersion: view.version, command: { type } });
  const viewQuestion = (index: number) =>
    void command({ expectedVersion: view.version, command: { type: 'view_question', index } });

  const button = (
    label: string,
    type: PhaseCommand,
    variant: 'red' | 'blue' | 'green' = 'blue',
  ) => (
    <CrayonButton variant={variant} disabled={busy} onClick={() => step(type)}>
      {label}
    </CrayonButton>
  );
  const frame = { view, displayToken, error };
  const last = view.questionIndex >= view.totalQuestions - 1;

  switch (view.phase) {
    case 'lobby': {
      const active = view.players.filter((player) => player.status === 'active').length;
      return (
        <HostFrame
          {...frame}
          actions={
            <CrayonButton
              variant="red"
              disabled={busy || active < LIMITS.minPlayers}
              onClick={() => step('start_game')}
            >
              Começar partida
            </CrayonButton>
          }
        >
          <HostLobby view={view} onCommand={(request) => void command(request)} />
        </HostFrame>
      );
    }

    case 'answering':
      return (
        <HostFrame {...frame} compact>
          <QuestionStage
            view={view}
            controls={button(last ? 'Encerrar respostas' : 'Próxima pergunta', 'close_question')}
          />
        </HostFrame>
      );

    case 'answers_closed':
      return (
        <HostFrame {...frame} actions={button('Começar a revelação', 'start_reveal', 'red')}>
          <PaperCard color="postit" tilt={-1}>
            <div className="flex flex-col gap-3">
              <h2 className="anim-slap m-0 text-[clamp(32px,3.6vw,64px)] leading-tight">
                Respostas encerradas!
              </h2>
              <p className="m-0 text-[clamp(20px,1.9vw,34px)] leading-snug">
                Agora as respostas aparecem na TV, uma pergunta por vez. Depois de ler, abra a
                votação: cada um escolhe a resposta mais engraçada pelo celular.
              </p>
            </div>
          </PaperCard>
        </HostFrame>
      );

    case 'revealing':
    case 'voting':
    case 'vote_closed': {
      const viewIndex = view.reveal?.index ?? view.questionIndex;
      const reviewing = viewIndex < view.questionIndex;
      const browse = view.phase !== 'voting' && (
        <>
          {viewIndex > 0 && (
            <CrayonButton
              variant="white"
              disabled={busy}
              onClick={() => viewQuestion(viewIndex - 1)}
            >
              ← Anterior
            </CrayonButton>
          )}
          {reviewing && (
            <CrayonButton
              variant="white"
              disabled={busy}
              onClick={() => viewQuestion(Math.min(viewIndex + 1, view.questionIndex))}
            >
              Seguinte →
            </CrayonButton>
          )}
        </>
      );
      let main = null;
      if (view.phase === 'revealing') main = button('Abrir votação', 'open_voting', 'red');
      if (view.phase === 'voting') main = button('Encerrar votação', 'close_voting', 'red');
      if (view.phase === 'vote_closed') {
        main = button(last ? 'Ver o pódio' : 'Próxima pergunta', 'next_reveal', 'red');
      }
      return (
        <HostFrame {...frame} compact>
          <RevealStage
            view={view}
            controls={
              <>
                {browse}
                {!reviewing && main}
              </>
            }
          />
        </HostFrame>
      );
    }

    case 'podium':
      return (
        <HostFrame
          {...frame}
          compact
          actions={button('Ver ranking completo', 'show_ranking', 'red')}
        >
          <h1 className="m-0 text-center text-[clamp(36px,4.4vw,80px)]">Pódio</h1>
          <Podium ranking={view.ranking ?? []} />
        </HostFrame>
      );

    default:
      return (
        <HostFrame {...frame} actions={button('Jogar de novo', 'restart_game', 'green')}>
          <section aria-labelledby="ranking-final" className="flex w-full max-w-4xl flex-col gap-5">
            <h2 id="ranking-final" className="m-0 text-[clamp(32px,3.6vw,64px)]">
              Ranking final
            </h2>
            <RankingList ranking={view.ranking ?? []} />
            <ScoringNote className="text-xl" />
            <p className="m-0 text-xl text-ink-soft">
              “Jogar de novo” volta para o lobby com as mesmas pessoas e perguntas. Dá para trocar
              as perguntas antes de começar.
            </p>
          </section>
        </HostFrame>
      );
  }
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
        <div className="flex flex-wrap items-center gap-4">
          <ConnectionSticker status={connection} />
          <SoundControl />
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
          {actions}
        </div>
      </footer>
    </main>
  );
}

function HostLobby({
  view,
  onCommand,
}: {
  view: GameView;
  onCommand: (request: Parameters<typeof api.hostCommand>[0]) => void;
}) {
  const onKick = (playerId: string) => onCommand({ command: { type: 'kick_player', playerId } });
  const players = view.players.filter((player) => player.status === 'active');
  const canStart = players.length >= LIMITS.minPlayers;
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<string | null>(null);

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
              ? `${view.totalQuestions} perguntas prontas (tempo para responder: ${formatTimeLimit(view.settings.answerTimeLimitSec).toLowerCase()}). Quando todos chegarem, comece a partida.`
              : `Faltam jogadores: o mínimo é ${LIMITS.minPlayers}.`}
          </p>
        </section>
      </div>

      {view.questions && <LobbyQuestions questions={view.questions} onCommand={onCommand} />}

      {view.questions && (
        <div className="flex flex-wrap items-center gap-4">
          <CrayonButton
            variant="white"
            onClick={() => {
              setExported(null);
              setExporting(true);
            }}
          >
            Exportar sala
          </CrayonButton>
          <p role="status" className="m-0 text-xl text-ink-green empty:hidden">
            {exported && `Configuração exportada no arquivo “${exported}”.`}
          </p>
          <ExportRoomDialog
            open={exporting}
            config={{
              name: view.roomName,
              hostName: view.hostName,
              settings: {
                maxPlayers: view.settings.maxPlayers,
                autoAdvance: view.settings.autoAdvance,
                allowEditAnswer: view.settings.allowEditAnswer,
                answerTimeLimitSec: view.settings.answerTimeLimitSec,
              },
              questions: view.questions.map((question) => question.text),
            }}
            onClose={() => setExporting(false)}
            onExported={(fileName) => {
              setExporting(false);
              setExported(fileName);
            }}
          />
        </div>
      )}
    </>
  );
}
