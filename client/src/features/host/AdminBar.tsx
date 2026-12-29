import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { HostRequest } from '../../../../shared/events';
import type { GameView } from '../../../../shared/game/views';
import { useConnection } from '../../realtime/useConnection';
import { api } from '../../session/api';
import { hostStorage } from '../../session/storage';
import { ConnectionSticker } from '../../ui/ConnectionSticker';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperDialog } from '../../ui/PaperDialog';
import { SoundControl } from '../../ui/SoundControl';
import { LobbyQuestions } from '../lobby/LobbyQuestions';
import { ExportRoomDialog } from '../quizpack/RoomConfigDialogs';
import { NightBoard } from '../results/Awards';
import { HostPlayerCard } from './HostPlayerCard';
import { ReviewDialog } from './ReviewDialog';

/** Botão do menu: mesmo traço dos botões do jogo, um pouco menor para caber tudo. */
function BarButton({
  children,
  onClick,
  disabled = false,
  expanded,
  controls,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Para o botão que abre o menu de ferramentas. */
  expanded?: boolean;
  controls?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      className="inline-flex min-h-12 items-center justify-center rounded-sketch border-3 border-ink bg-white px-3 font-hand text-[clamp(18px,1.35vw,24px)] leading-tight whitespace-nowrap shadow-sticker transition-transform hover:-rotate-1 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

type Dialog = 'questions' | 'export' | 'close' | 'review' | 'player' | 'night' | 'reset';

interface AdminBarProps {
  view: GameView;
  displayToken: string | null;
  /** Código do link do administrador que também joga (null quando ele não joga). */
  hostJoinKey?: string | null;
  /** Ações da fase atual (por exemplo, "Começar partida"). Ficam em destaque, à direita. */
  actions?: ReactNode;
  onCommand: (request: HostRequest) => void;
}

/**
 * Menu fixo do administrador, sempre no pé da tela, centralizado. Reúne a conexão, o som, as
 * perguntas, a exportação, a tela da TV, encerrar a sala e a ação principal da fase.
 * Em telas menores, as ferramentas ficam em "Mais opções" e a ação principal continua à mão.
 * A altura do menu é publicada em --admin-bar-h, para o conteúdo não ficar escondido.
 */
export function AdminBar({
  view,
  displayToken,
  hostJoinKey = null,
  actions,
  onCommand,
}: AdminBarProps) {
  const navigate = useNavigate();
  const connection = useConnection();
  const ref = useRef<HTMLElement>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  // Em telas menores, as ferramentas ficam num menu, e o rodapé mostra só o essencial.
  const [menu, setMenu] = useState(false);
  const menuId = useId();
  const lobby = view.phase === 'lobby';
  const pick = (next: Dialog) => {
    setMenu(false);
    setDialog(next);
  };

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const publish = () =>
      document.documentElement.style.setProperty('--admin-bar-h', `${bar.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--admin-bar-h');
    };
  }, []);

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

  const tools = (
    <>
      {lobby && <BarButton onClick={() => pick('questions')}>Editar perguntas</BarButton>}
      {view.review && <BarButton onClick={() => pick('review')}>Rever votação</BarButton>}
      {hostJoinKey && !lobby && (
        <BarButton onClick={() => pick('player')}>Meu link de jogador</BarButton>
      )}
      {view.night && <BarButton onClick={() => pick('night')}>Placar da noite</BarButton>}
      <BarButton onClick={() => pick('export')} disabled={!view.questions}>
        Exportar sala
      </BarButton>
      <BarButton
        onClick={() => {
          setMenu(false);
          openDisplay();
        }}
        disabled={!displayToken}
      >
        Abrir tela da TV
      </BarButton>
      <BarButton onClick={() => pick('close')}>Encerrar sala</BarButton>
    </>
  );

  return (
    <>
      <nav
        ref={ref}
        aria-label="Controles do administrador"
        className="fixed inset-x-0 bottom-0 z-50 border-t-3 border-ink bg-paper/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_18px_rgb(43_42_51/0.12)] backdrop-blur-sm"
      >
        {menu && (
          <div
            id={menuId}
            className="absolute inset-x-0 bottom-full flex flex-wrap justify-center gap-3 border-t-3 border-ink bg-paper/95 px-4 py-3 backdrop-blur-sm xl:hidden"
          >
            {tools}
          </div>
        )}
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-center gap-x-4 gap-y-3 px-[max(12px,calc(var(--margin-x)*0.6))] py-3">
          <div className="flex items-center gap-3">
            <ConnectionSticker status={connection} />
            <SoundControl compact />
          </div>

          <div className="hidden flex-wrap items-center justify-center gap-3 xl:flex">{tools}</div>
          <span className="xl:hidden">
            <BarButton onClick={() => setMenu((open) => !open)} expanded={menu} controls={menuId}>
              {menu ? 'Fechar opções' : 'Mais opções'}
            </BarButton>
          </span>

          {actions && (
            <div className="flex flex-wrap justify-center gap-3 [&_button]:min-h-12 [&_button]:px-5 [&_button]:text-[clamp(22px,1.7vw,30px)]">
              {actions}
            </div>
          )}
        </div>
        {notice && (
          <p role="status" className="m-0 pb-2 text-lg text-ink-green">
            {notice}
          </p>
        )}
      </nav>

      <PaperDialog
        open={dialog === 'questions'}
        title="Editar perguntas"
        wide
        onClose={() => setDialog(null)}
        actions={
          <CrayonButton variant="green" onClick={() => setDialog(null)}>
            Pronto
          </CrayonButton>
        }
      >
        {view.questions && (
          <LobbyQuestions
            mode={view.mode}
            settings={view.settings}
            questions={view.questions}
            onCommand={onCommand}
          />
        )}
      </PaperDialog>

      {view.questions && (
        <ExportRoomDialog
          open={dialog === 'export'}
          config={{
            name: view.roomName,
            hostName: view.hostName,
            mode: view.mode,
            settings: {
              maxPlayers: view.settings.maxPlayers,
              autoAdvance: view.settings.autoAdvance,
              allowEditAnswer: view.settings.allowEditAnswer,
              answerTimeLimitSec: view.settings.answerTimeLimitSec,
              votingTiming: view.settings.votingTiming,
              cardRating: view.settings.cardRating,
              resetHandEachQuestion: view.settings.resetHandEachQuestion,
              handResetLimit: view.settings.handResetLimit,
              anonymousVotes: view.settings.anonymousVotes,
              anonymousAnswers: view.settings.anonymousAnswers,
              allowSelfVote: view.settings.allowSelfVote,
              allowOwnAnswerVote: view.settings.allowOwnAnswerVote,
              shuffleOrder: view.settings.shuffleOrder,
              questionTarget: view.settings.questionTarget,
              theme: view.settings.theme,
              hostPlays: view.settings.hostPlays,
              packs: view.settings.packs,
            },
            // Os dados atuais da sala, com as perguntas adicionadas ou editadas no lobby.
            questions: view.questions.map(({ text, kind, rating, bankId }) => ({
              text,
              kind,
              rating,
              ...(bankId !== undefined ? { bankId } : {}),
            })),
          }}
          onClose={() => setDialog(null)}
          onExported={(fileName) => {
            setDialog(null);
            setNotice(`Configuração exportada no arquivo “${fileName}”.`);
          }}
        />
      )}

      <ReviewDialog view={view} open={dialog === 'review'} onClose={() => setDialog(null)} />

      {hostJoinKey && (
        <PaperDialog
          open={dialog === 'player'}
          title="Meu link de jogador"
          onClose={() => setDialog(null)}
          actions={
            <CrayonButton variant="green" onClick={() => setDialog(null)}>
              Pronto
            </CrayonButton>
          }
        >
          {dialog === 'player' && <HostPlayerCard view={view} hostJoinKey={hostJoinKey} />}
        </PaperDialog>
      )}

      <PaperDialog
        open={dialog === 'night'}
        title="Placar da noite"
        wide
        // Fechar esta janela para abrir a confirmação não pode fechar a confirmação também.
        onClose={() => setDialog((current) => (current === 'night' ? null : current))}
        actions={
          <>
            <CrayonButton variant="white" onClick={() => setDialog('reset')}>
              Zerar placar
            </CrayonButton>
            <CrayonButton variant="green" onClick={() => setDialog(null)}>
              Fechar
            </CrayonButton>
          </>
        }
      >
        <p className="corrido m-0">
          Os pontos de todas as partidas seguidas desta sala, somados. Quem faltou a uma partida
          continua com o que já tinha; quem chegou agora começa do zero.
        </p>
        {dialog === 'night' && <NightBoard night={view.night} size="20px" />}
      </PaperDialog>

      <PaperDialog
        open={dialog === 'reset'}
        title="Zerar o placar da noite?"
        onClose={() => setDialog(null)}
        actions={
          <>
            <CrayonButton variant="white" onClick={() => setDialog(null)}>
              Cancelar
            </CrayonButton>
            <CrayonButton
              variant="red"
              onClick={() => {
                setDialog(null);
                onCommand({ command: { type: 'reset_night' } });
                setNotice('Placar da noite zerado. A próxima partida começa uma noite nova.');
              }}
            >
              Zerar placar
            </CrayonButton>
          </>
        }
      >
        <p className="corrido m-0">
          Os pontos somados de {view.night?.matches ?? 0}{' '}
          {view.night?.matches === 1 ? 'partida' : 'partidas'} saem do placar da noite. O resultado
          de cada partida não muda, e quem está na sala continua nela.
        </p>
      </PaperDialog>

      <PaperDialog
        open={dialog === 'close'}
        title="Encerrar a sala?"
        onClose={() => setDialog(null)}
        actions={
          <>
            <CrayonButton variant="white" onClick={() => setDialog(null)}>
              Continuar jogando
            </CrayonButton>
            <CrayonButton variant="red" onClick={() => void closeRoom()}>
              Sim, encerrar
            </CrayonButton>
          </>
        }
      >
        <p className="m-0">
          Todos os jogadores saem da sala e a partida é apagada. Se quiser guardar as perguntas, use
          “Exportar sala” antes.
        </p>
        {closeError && <ErrorText>{closeError}</ErrorText>}
      </PaperDialog>
    </>
  );
}
