import { useRef, useState, type ChangeEvent } from 'react';
import { KindTag, MODES, RatingTag } from '../modes/modes';
import { APP_VERSION } from '../../../../shared/config';
import { formatTimeLimit } from '../../../../shared/game/timing';
import {
  buildQuizpack,
  parseQuizpack,
  QUIZPACK_MAX_BYTES,
  quizpackFileName,
  type RoomConfig,
} from '../../../../shared/quizpack/quizpack';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperDialog } from '../../ui/PaperDialog';

/** Entrega um texto ao navegador como arquivo para baixar. */
function downloadText(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  // O download já começou; o endereço temporário pode ser liberado logo depois.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Resumo do que está (ou vai entrar) no arquivo. Todo texto aparece como texto puro. */
function ConfigSummary({ config, exportedAt }: { config: RoomConfig; exportedAt?: string }) {
  const questions = config.questions.filter((question) => question.text.trim().length > 0);
  const adult = questions.filter((question) => question.rating === 'adult').length;
  const shown = questions.slice(0, 5);
  return (
    <div
      className="flex flex-col gap-3 rounded-[14px_18px_12px_16px] border-2 border-ink bg-white p-4"
      data-testid="resumo-configuracao"
    >
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-ink-soft">Modo</dt>
        <dd className="m-0">{MODES[config.mode].name}</dd>
        <dt className="text-ink-soft">Sala</dt>
        <dd className="m-0 break-words">{config.name.trim() || 'Sem nome'}</dd>
        <dt className="text-ink-soft">Administrador</dt>
        <dd className="m-0 break-words">{config.hostName.trim() || 'Sem nome'}</dd>
        <dt className="text-ink-soft">Jogadores</dt>
        <dd className="m-0">até {config.settings.maxPlayers}</dd>
        <dt className="text-ink-soft">Tempo</dt>
        <dd className="m-0">{formatTimeLimit(config.settings.answerTimeLimitSec)}</dd>
        <dt className="text-ink-soft">Opções</dt>
        <dd className="m-0">
          {config.settings.autoAdvance ? 'avança sozinho' : 'avanço manual'};{' '}
          {config.settings.allowEditAnswer ? 'pode trocar a resposta' : 'resposta não muda'}
          {config.settings.anonymousVotes ? '; votação anônima' : ''}
          {config.settings.questionTarget !== null
            ? `; ${config.settings.questionTarget} perguntas desejadas`
            : ''}
        </dd>
        {exportedAt && (
          <>
            <dt className="text-ink-soft">Exportado em</dt>
            <dd className="m-0">{new Date(exportedAt).toLocaleString('pt-BR')}</dd>
          </>
        )}
      </dl>
      <p className="m-0 font-bold">
        {plural(questions.length, 'pergunta', 'perguntas')}
        {adult > 0 && ` (${adult} +18)`}
      </p>
      {shown.length > 0 && (
        <ol className="m-0 flex flex-col gap-2 p-0">
          {shown.map((question, index) => (
            <li key={index} className="flex flex-col items-center gap-1 break-words">
              <span className="whitespace-pre-line">{question.text}</span>
              <span className="flex flex-wrap justify-center gap-1 text-sm">
                {config.mode === 'custom' && <KindTag kind={question.kind} />}
                <RatingTag rating={question.rating} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {questions.length > shown.length && (
        <p className="m-0 text-ink-soft">
          e mais {plural(questions.length - shown.length, 'pergunta', 'perguntas')}.
        </p>
      )}
    </div>
  );
}

interface ExportDialogProps {
  open: boolean;
  config: RoomConfig;
  onClose: () => void;
  onExported: (fileName: string) => void;
}

export function ExportRoomDialog({ open, config, onClose, onExported }: ExportDialogProps) {
  const [error, setError] = useState<string | null>(null);

  function close() {
    setError(null);
    onClose();
  }

  function confirm() {
    const result = buildQuizpack(config, { now: new Date(), appVersion: APP_VERSION });
    if (!result.ok) {
      setError(`Não foi possível exportar. ${result.error}`);
      return;
    }
    const fileName = quizpackFileName(config.name);
    downloadText(fileName, result.json);
    setError(null);
    onExported(fileName);
  }

  return (
    <PaperDialog
      open={open}
      title="Exportar configuração da sala"
      onClose={close}
      actions={
        <>
          <CrayonButton variant="white" onClick={close}>
            Cancelar
          </CrayonButton>
          <CrayonButton variant="green" onClick={confirm}>
            Confirmar exportação
          </CrayonButton>
        </>
      }
    >
      <p className="m-0">
        Vamos salvar um arquivo <strong>.quizpack</strong> com a configuração desta sala: o nome, as
        opções e as perguntas, na ordem e exatamente como foram escritas. Depois é só importar esse
        arquivo para montar a mesma sala de novo, neste ou em outro computador.
      </p>
      <p className="m-0 text-ink-soft">
        Jogadores, respostas, votos e pontos não vão no arquivo. Perguntas em branco ficam de fora.
      </p>
      <ConfigSummary config={config} />
      {error && <ErrorText>{error}</ErrorText>}
    </PaperDialog>
  );
}

interface ImportDialogProps {
  open: boolean;
  /** O editor já tem algo escrito: avisar antes de substituir. */
  hasData: boolean;
  onClose: () => void;
  onImport: (config: RoomConfig) => void;
}

type ImportState =
  | { step: 'choose' }
  | { step: 'reading' }
  | { step: 'error'; message: string }
  | { step: 'preview'; config: RoomConfig; exportedAt: string };

export function ImportRoomDialog({ open, hasData, onClose, onImport }: ImportDialogProps) {
  const [state, setState] = useState<ImportState>({ step: 'choose' });
  const inputRef = useRef<HTMLInputElement>(null);

  function close() {
    setState({ step: 'choose' });
    onClose();
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Limpa a escolha para que o mesmo arquivo possa ser escolhido de novo.
    event.target.value = '';
    if (!file) return;

    // O nome e a extensão não contam: só o conteúdo decide se o arquivo vale.
    if (file.size > QUIZPACK_MAX_BYTES) {
      setState({
        step: 'error',
        message: 'O arquivo é grande demais para uma configuração de sala.',
      });
      return;
    }
    setState({ step: 'reading' });
    let text: string;
    try {
      text = await file.text();
    } catch {
      setState({ step: 'error', message: 'Não foi possível ler o arquivo.' });
      return;
    }
    const result = parseQuizpack(text);
    setState(
      result.ok
        ? { step: 'preview', config: result.config, exportedAt: result.info.exportedAt }
        : { step: 'error', message: result.error },
    );
  }

  const chooseButton = (label: string) => (
    <CrayonButton
      variant="blue"
      disabled={state.step === 'reading'}
      onClick={() => inputRef.current?.click()}
    >
      {label}
    </CrayonButton>
  );

  return (
    <PaperDialog
      open={open}
      title="Importar configuração da sala"
      onClose={close}
      actions={
        <>
          <CrayonButton variant="white" onClick={close}>
            Cancelar
          </CrayonButton>
          {state.step === 'preview' ? (
            <CrayonButton
              variant={hasData ? 'red' : 'green'}
              onClick={() => {
                onImport(state.config);
                setState({ step: 'choose' });
              }}
            >
              {hasData ? 'Substituir e importar' : 'Importar'}
            </CrayonButton>
          ) : (
            chooseButton(state.step === 'error' ? 'Escolher outro arquivo' : 'Selecionar arquivo')
          )}
        </>
      }
    >
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label="Arquivo de configuração da sala"
        onChange={(event) => void handleFile(event)}
      />

      {state.step === 'preview' ? (
        <>
          <p className="m-0">Confira o que está no arquivo antes de importar:</p>
          <ConfigSummary config={state.config} exportedAt={state.exportedAt} />
          {hasData && (
            <p
              role="alert"
              className="m-0 rounded-xl border-2 border-crayon-red bg-white p-3 text-crayon-red"
            >
              Atenção: o nome da sala, as opções e as perguntas que estão no editor agora serão
              substituídos pelos do arquivo.
            </p>
          )}
          <p className="m-0 text-ink-soft">
            Nenhuma sala é criada agora: depois de importar, revise e crie a sala quando quiser.
          </p>
        </>
      ) : (
        <>
          <p className="m-0">
            Escolha um arquivo <strong>.quizpack</strong> exportado por este jogo. Antes de qualquer
            mudança, você verá um resumo do que está nele.
          </p>
          <p className="m-0 text-ink-soft">
            Se o arquivo estiver danificado ou não for uma configuração de sala, nada no editor será
            alterado.
          </p>
          {state.step === 'reading' && <p className="m-0">Lendo o arquivo...</p>}
          {state.step === 'error' && (
            <ErrorText>Não foi possível importar: {state.message}</ErrorText>
          )}
        </>
      )}
    </PaperDialog>
  );
}
