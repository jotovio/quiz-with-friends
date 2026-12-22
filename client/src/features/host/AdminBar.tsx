import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { ReviewDialog } from './ReviewDialog';

/** Botão do menu: mesmo traço dos botões do jogo, um pouco menor para caber tudo. */
function BarButton({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-12 items-center justify-center rounded-sketch border-3 border-ink bg-white px-3 font-hand text-[clamp(18px,1.35vw,24px)] leading-tight whitespace-nowrap shadow-sticker transition-transform hover:-rotate-1 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

interface AdminBarProps {
  view: GameView;
  displayToken: string | null;
  /** Ações da fase atual (por exemplo, "Começar partida"). Ficam em destaque, à direita. */
  actions?: ReactNode;
  onCommand: (request: HostRequest) => void;
}

/**
 * Menu fixo do administrador, sempre no pé da tela. Reúne a conexão, o som, as
 * perguntas, a exportação, a tela da TV, encerrar a sala e a ação principal da fase.
 * Em telas estreitas, quebra em duas linhas, e a ação principal continua à mão.
 * A altura do menu é publicada em --admin-bar-h, para o conteúdo não ficar escondido.
 */
export function AdminBar({ view, displayToken, actions, onCommand }: AdminBarProps) {
  const navigate = useNavigate();
  const connection = useConnection();
  const ref = useRef<HTMLElement>(null);
  const [dialog, setDialog] = useState<'questions' | 'export' | 'close' | 'review' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const lobby = view.phase === 'lobby';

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

  return (
    <>
      <nav
        ref={ref}
        aria-label="Controles do administrador"
        className="fixed inset-x-0 bottom-0 z-50 border-t-3 border-ink bg-paper/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_18px_rgb(43_42_51/0.12)] backdrop-blur-sm"
      >
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-x-3 gap-y-3 px-[max(16px,calc(var(--margin-x)*0.6))] py-3">
          <div className="flex items-center gap-3">
            <ConnectionSticker status={connection} />
            <SoundControl compact />
          </div>

          <div className="order-3 flex w-full flex-wrap items-center gap-3 lg:order-none lg:w-auto">
            {lobby && (
              <BarButton onClick={() => setDialog('questions')}>Editar perguntas</BarButton>
            )}
            {view.review && (
              <BarButton onClick={() => setDialog('review')}>Rever votação</BarButton>
            )}
            <BarButton onClick={() => setDialog('export')} disabled={!view.questions}>
              Exportar sala
            </BarButton>
            <BarButton onClick={openDisplay} disabled={!displayToken}>
              Abrir tela da TV
            </BarButton>
            <BarButton onClick={() => setDialog('close')}>Encerrar sala</BarButton>
          </div>

          {actions && (
            <div className="ml-auto flex flex-wrap justify-end gap-3 [&_button]:min-h-12 [&_button]:px-5 [&_button]:text-[clamp(22px,1.7vw,30px)]">
              {actions}
            </div>
          )}
        </div>
        {notice && (
          <p role="status" className="m-0 pb-2 text-center text-lg text-ink-green">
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
        {view.questions && <LobbyQuestions questions={view.questions} onCommand={onCommand} />}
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
            },
            questions: view.questions.map((question) => question.text),
          }}
          onClose={() => setDialog(null)}
          onExported={(fileName) => {
            setDialog(null);
            setNotice(`Configuração exportada no arquivo “${fileName}”.`);
          }}
        />
      )}

      <ReviewDialog view={view} open={dialog === 'review'} onClose={() => setDialog(null)} />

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
