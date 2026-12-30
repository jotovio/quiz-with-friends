import { useState, type ReactNode } from 'react';
import { LIMITS } from '../../../shared/game/limits';
import { formatTimeLimit } from '../../../shared/game/timing';
import type { HostRequest } from '../../../shared/events';
import { modeHasKind, type GameView } from '../../../shared/game/views';
import { QuestionStage } from '../features/answering/QuestionStage';
import { RevealStage } from '../features/reveal/RevealStage';
import { NightStrip } from '../features/results/Awards';
import { ResultsStage } from '../features/results/ResultsStage';
import { BoardBackdrop } from '../features/board/BoardBackdrop';
import { AdminBar } from '../features/host/AdminBar';
import { HostPlayerCard } from '../features/host/HostPlayerCard';
import { useTheme } from '../features/themes/theme';
import { KINDS, ModeBadge, RulesButton } from '../features/modes/modes';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { useRoom } from '../session/useRoom';
import { useWakeLock } from '../ui/useWakeLock';
import { isRoomSpeaker, useRoomSounds } from '../audio/useRoomSounds';
import { CrayonButton, CrayonLink, type ButtonVariant } from '../ui/CrayonButton';
import { JoinInfo } from '../ui/JoinInfo';
import { Logo } from '../ui/Logo';
import { ErrorText, Notice } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { PaperDialog } from '../ui/PaperDialog';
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
          <CrayonLink to="/criar" variant="green">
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
    <HostScreen
      view={room.update.view}
      displayToken={room.update.displayToken}
      hostJoinKey={room.update.hostJoinKey ?? null}
    />
  );
}

type PhaseCommand =
  | 'start_game'
  | 'close_question'
  | 'start_reveal'
  | 'close_voting'
  | 'next_reveal'
  | 'show_ranking'
  | 'show_podium'
  | 'restart_game';

/** Console do administrador: escolhe o conteúdo conforme a fase e mantém o rodapé de controle. */
function HostScreen({
  view,
  displayToken,
  hostJoinKey,
}: {
  view: GameView;
  displayToken: string | null;
  hostJoinKey: string | null;
}) {
  useTheme(view.settings.theme);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // "Eu também vou jogar" ligado, mas o administrador ainda não entrou pelo link dele.
  const hostMissing =
    view.phase === 'lobby' &&
    view.settings.hostPlays &&
    !view.players.some((player) => player.isHost && player.status === 'active');
  const [confirmStart, setConfirmStart] = useState(false);
  // Entrou com o aviso aberto (ou a partida começou): o aviso não vale mais.
  if (confirmStart && !hostMissing) setConfirmStart(false);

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

  const button = (label: string, type: PhaseCommand, variant: ButtonVariant = 'blue') => (
    <CrayonButton variant={variant} disabled={busy} onClick={() => step(type)}>
      {label}
    </CrayonButton>
  );
  const frame = {
    view,
    displayToken,
    hostJoinKey,
    error,
    onCommand: (request: HostRequest) => void command(request),
  };
  const last = view.questionIndex >= view.totalQuestions - 1;

  switch (view.phase) {
    case 'lobby': {
      const active = view.players.filter((player) => player.status === 'active').length;
      return (
        <HostFrame
          {...frame}
          actions={
            <CrayonButton
              variant="green"
              disabled={busy || active < LIMITS.minPlayers}
              onClick={() => (hostMissing ? setConfirmStart(true) : step('start_game'))}
            >
              Começar partida
            </CrayonButton>
          }
        >
          <HostLobby
            view={view}
            hostJoinKey={hostJoinKey}
            onCommand={(request) => void command(request)}
          />
          <PaperDialog
            open={confirmStart && hostMissing}
            title="Começar sem você?"
            onClose={() => setConfirmStart(false)}
            actions={
              <>
                <CrayonButton
                  variant="white"
                  disabled={busy || active < LIMITS.minPlayers}
                  onClick={() => {
                    setConfirmStart(false);
                    step('start_game');
                  }}
                >
                  Começar sem mim
                </CrayonButton>
                <CrayonButton variant="green" onClick={() => setConfirmStart(false)}>
                  Voltar e entrar
                </CrayonButton>
              </>
            }
          >
            <p className="corrido m-0">
              Você marcou “Eu também vou jogar”, mas ainda não entrou na sala como jogador. Volte e
              use o QR Code do cartão “Você também joga”.
            </p>
            <p className="corrido m-0">
              Se começar agora, dá para entrar depois por “Meu link de jogador”, no menu: você joga
              a partir da próxima pergunta, se ainda houver alguma.
            </p>
          </PaperDialog>
        </HostFrame>
      );
    }

    case 'answering':
      return (
        <HostFrame {...frame} compact>
          <QuestionStage
            view={view}
            controls={button(
              // Com votação a cada pergunta, fechar leva ao resultado desta pergunta.
              last || view.settings.votingTiming === 'each'
                ? view.mode === 'likely'
                  ? 'Encerrar escolhas'
                  : 'Encerrar respostas'
                : 'Próxima pergunta',
              'close_question',
            )}
          />
        </HostFrame>
      );

    case 'answers_closed':
      return (
        <HostFrame
          {...frame}
          actions={button(
            view.mode === 'likely' ? 'Ver os resultados' : 'Começar a revelação',
            'start_reveal',
            'green',
          )}
        >
          <div className="flex flex-1 items-center justify-center">
            <div className="w-full max-w-4xl">
              <PaperCard color="postit" tilt={-1}>
                <div className="flex flex-col items-center gap-3">
                  <h2 className="anim-slap m-0 text-[clamp(32px,3.6vw,64px)] leading-tight">
                    {view.mode === 'likely' ? 'Todos escolheram!' : 'Respostas encerradas!'}
                  </h2>
                  <p className="m-0 text-[clamp(20px,1.9vw,34px)] leading-snug">
                    {view.mode === 'likely'
                      ? 'Os resultados vão aparecer na TV, uma situação por vez.'
                      : view.mode === 'cards'
                        ? 'As cartas vão aparecer na TV, uma pergunta por vez.'
                        : 'As respostas vão aparecer na TV, uma pergunta por vez.'}
                  </p>
                </div>
              </PaperCard>
            </div>
          </div>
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
      if (view.phase === 'voting') main = button('Encerrar votação', 'close_voting', 'green');
      if (view.phase === 'vote_closed') {
        main = button(last ? 'Ver o pódio' : 'Próxima pergunta', 'next_reveal', 'green');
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
          actions={button('Ver lista completa', 'show_ranking', 'blue')}
        >
          <ResultsStage view={view} live size="console" />
        </HostFrame>
      );

    default:
      return (
        <HostFrame
          {...frame}
          actions={
            <>
              {button('Voltar ao pódio', 'show_podium', 'blue')}
              {button('Jogar de novo', 'restart_game', 'green')}
            </>
          }
        >
          <ResultsStage view={view} live={false} size="console" />
          <p className="m-0 text-xl text-ink-soft">
            “Jogar de novo” volta para o lobby com as mesmas pessoas e perguntas.
          </p>
        </HostFrame>
      );
  }
}

interface HostFrameProps {
  view: GameView;
  displayToken: string | null;
  hostJoinKey: string | null;
  error: string | null;
  onCommand: (request: HostRequest) => void;
  children: ReactNode;
  /** Botões principais do rodapé (por exemplo, "Começar partida"). */
  actions?: ReactNode;
  /** Durante as perguntas, a tela fica toda para a pergunta: sem o título da sala. */
  compact?: boolean;
}

function HostFrame({
  view,
  displayToken,
  hostJoinKey,
  error,
  children,
  actions,
  onCommand,
  compact = false,
}: HostFrameProps) {
  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-[1800px] flex-col gap-8 px-[var(--margin-x)] pt-[clamp(24px,4vw,60px)] pb-[calc(var(--admin-bar-h,110px)+28px)]">
      {!compact && (
        <header className="flex flex-col items-center gap-2 text-center">
          <Logo size="clamp(30px, 4vw, 72px)" className="justify-center" />
          <h1 className="m-0 text-[clamp(30px,3.4vw,60px)] leading-tight">{view.roomName}</h1>
          {view.phase === 'lobby' && (
            <div className="flex flex-wrap items-center justify-center gap-3 text-[clamp(18px,1.5vw,26px)]">
              <ModeBadge mode={view.mode} />
              <RulesButton mode={view.mode} settings={view.settings} />
            </div>
          )}
        </header>
      )}

      {children}

      {error && <ErrorText>{error}</ErrorText>}

      <AdminBar
        view={view}
        displayToken={displayToken}
        hostJoinKey={hostJoinKey}
        actions={actions}
        onCommand={onCommand}
      />
    </main>
  );
}

function HostLobby({
  view,
  hostJoinKey,
  onCommand,
}: {
  view: GameView;
  hostJoinKey: string | null;
  onCommand: (request: Parameters<typeof api.hostCommand>[0]) => void;
}) {
  const onKick = (playerId: string) => onCommand({ command: { type: 'kick_player', playerId } });
  const players = view.players.filter((player) => player.status === 'active');
  const canStart = players.length >= LIMITS.minPlayers;
  const settings = view.settings;
  const total = view.totalQuestions;
  // Resumo da sala em etiquetas curtas, no lugar de uma frase comprida.
  const summary = [
    `${total} ${total === 1 ? (view.mode === 'likely' ? 'situação' : 'pergunta') : view.mode === 'likely' ? 'situações' : 'perguntas'}`,
    settings.answerTimeLimitSec === null
      ? 'Sem limite de tempo'
      : `${formatTimeLimit(settings.answerTimeLimitSec)} por pergunta`,
    settings.votingTiming === 'each'
      ? view.mode === 'likely'
        ? 'Resultado a cada pergunta'
        : 'Votação a cada pergunta'
      : view.mode === 'likely'
        ? 'Resultados no final'
        : 'Votação no final',
    ...(modeHasKind(view.mode, 'cards', view.questions)
      ? [settings.cardRating === 'adult' ? 'Cartas +18' : 'Cartas normais']
      : []),
    ...(view.mode === 'custom' && view.questions
      ? (['write', 'cards', 'vote'] as const).flatMap((kind) => {
          const count = view.questions!.filter((question) => question.kind === kind).length;
          return count > 0 ? [`${count} de ${KINDS[kind].name.toLowerCase()}`] : [];
        })
      : []),
    ...(settings.anonymousAnswers && modeHasKind(view.mode, 'write', view.questions)
      ? ['Respostas anônimas']
      : []),
    ...(settings.anonymousVotes ? ['Votação anônima'] : []),
    ...(modeHasKind(view.mode, 'vote', view.questions)
      ? [settings.allowSelfVote ? 'Pode votar em si mesmo' : 'Não vota em si mesmo']
      : []),
    ...((modeHasKind(view.mode, 'write', view.questions) ||
      modeHasKind(view.mode, 'cards', view.questions)) &&
    settings.allowOwnAnswerVote
      ? ['Pode votar na própria resposta']
      : []),
    ...(settings.shuffleOrder !== 'off'
      ? [settings.shuffleOrder === 'all' ? 'Ordem embaralhada' : 'Banco embaralhado']
      : []),
  ];

  return (
    <>
      <BoardBackdrop />
      <div className="grid grid-cols-1 items-center gap-[clamp(32px,4vw,72px)] xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section aria-labelledby="como-entrar" className="flex flex-col items-center gap-5">
          <h2 id="como-entrar" className="m-0 text-[clamp(26px,2.4vw,42px)]">
            Entrem pelo celular
          </h2>
          <JoinInfo roomCode={view.roomCode} />
          {hostJoinKey && <HostPlayerCard view={view} hostJoinKey={hostJoinKey} />}
        </section>

        <section aria-labelledby="quem-chegou" className="flex flex-col items-center gap-6">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <h2 id="quem-chegou" className="m-0 text-[clamp(28px,2.8vw,52px)]">
              Quem já chegou
            </h2>
            <span className="rotate-3 rounded-full border-3 border-ink bg-crayon-yellow px-5 py-1 text-[clamp(20px,1.8vw,32px)]">
              {players.length} de {settings.maxPlayers}
            </span>
          </div>
          {players.length === 0 ? (
            <p className="m-0 w-full rounded-[20px] border-3 border-dashed border-ink-soft p-8 text-[clamp(20px,1.8vw,30px)] text-ink-soft">
              Ninguém entrou ainda. Mostre o QR Code para os seus amigos!
            </p>
          ) : (
            <ul className="m-0 flex w-full flex-wrap justify-center gap-[clamp(14px,1.6vw,28px)] p-0">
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
          <ul
            aria-label="Resumo da sala"
            className="m-0 flex list-none flex-wrap justify-center gap-2 p-0 text-[clamp(17px,1.3vw,22px)]"
          >
            {summary.map((item) => (
              <li
                key={item}
                className="rounded-full border-2 border-ink-soft/60 bg-white/80 px-3 py-0.5"
              >
                {item}
              </li>
            ))}
          </ul>
          <NightStrip night={view.night} className="text-[clamp(17px,1.3vw,22px)]" />
          {!canStart && (
            <p role="status" className="m-0 text-xl text-ink-soft">
              Faltam jogadores: o mínimo é {LIMITS.minPlayers}.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
