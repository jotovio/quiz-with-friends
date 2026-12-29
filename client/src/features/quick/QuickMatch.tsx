import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LIMITS } from '../../../../shared/game/limits';
import type { GameMode, PackId } from '../../../../shared/game/types';
import { pickQuickQuestions, quickAvailable } from '../../../../shared/questions/quick';
import { api } from '../../session/api';
import { hostStorage } from '../../session/storage';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperDialog } from '../../ui/PaperDialog';
import { MODE_LIST, ModeArt } from '../modes/modes';
import { PackChips } from '../questions/PackChips';
import { lastTheme } from '../themes/theme';

/*
 * Partida rápida: modo e quantidade (e, se quiser, +18 e pacotes), e a sala já abre com as
 * perguntas do banco e as configurações padrão. A criação completa continua em /criar.
 */

const DEFAULT_COUNT = 8;
const HOST_NAME_KEY = 'qwf:host-name';

function savedHostName(): string {
  try {
    return localStorage.getItem(HOST_NAME_KEY)?.trim() || 'Administrador';
  } catch {
    return 'Administrador';
  }
}

export function QuickMatchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const countId = useId();
  const adultId = useId();
  const [mode, setMode] = useState<GameMode>('classic');
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [adult, setAdult] = useState(false);
  const [packs, setPacks] = useState<PackId[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [sending, setSending] = useState(false);
  const filter = adult ? 'all' : 'normal';
  const available = quickAvailable(mode, filter, packs);
  const max = Math.min(LIMITS.maxQuestions, available);

  async function create(replace: boolean) {
    setError(null);
    const pick = pickQuickQuestions(mode, count, filter, packs);
    if (!pick.ok) return setError(pick.message);
    setSending(true);
    const result = await api.createRoom({
      mode,
      roomName: 'Partida rápida',
      hostName: savedHostName(),
      questions: pick.questions.map(({ text, kind, rating, id }) => ({
        text,
        kind,
        rating,
        bankId: id,
      })),
      settings: {
        autoAdvance: true,
        questionTarget: count,
        theme: lastTheme(),
        packs,
        cardRating: adult ? 'adult' : 'normal',
      },
      replace,
    });
    setSending(false);
    if (!result.ok) {
      if (result.error.code === 'game_started') setConflict(true);
      else setError(result.error.message);
      return;
    }
    hostStorage.save({
      token: result.hostToken,
      roomCode: result.roomCode,
      displayToken: result.displayToken,
    });
    navigate('/host');
  }

  return (
    <PaperDialog
      open={open}
      title="Partida rápida"
      wide
      onClose={onClose}
      actions={
        conflict ? (
          <>
            <CrayonButton variant="white" onClick={() => setConflict(false)}>
              Voltar
            </CrayonButton>
            <CrayonButton variant="red" disabled={sending} onClick={() => void create(true)}>
              Encerrar e criar esta
            </CrayonButton>
          </>
        ) : (
          <>
            <CrayonButton variant="white" onClick={onClose}>
              Cancelar
            </CrayonButton>
            <CrayonButton
              variant="green"
              disabled={sending || max < 1}
              onClick={() => void create(false)}
            >
              {sending
                ? 'Criando...'
                : `Jogar com ${count} ${count === 1 ? 'pergunta' : 'perguntas'}`}
            </CrayonButton>
          </>
        )
      }
    >
      {conflict ? (
        <p className="corrido m-0">
          Já existe uma sala aberta neste computador. Se continuar, ela é encerrada para todos e a
          partida rápida abre no lugar dela.
        </p>
      ) : (
        <>
          <p className="m-0">Escolha o modo e quantas perguntas. O banco completa o resto.</p>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2">Modo de jogo</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MODE_LIST.map((item) => (
                <label
                  key={item.id}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-[14px_18px_12px_16px] border-2 px-2 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-crayon-blue ${item.paper} ${
                    mode === item.id ? 'border-ink shadow-sticker' : 'border-ink/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="modo-rapido"
                    value={item.id}
                    checked={mode === item.id}
                    onChange={() => {
                      setMode(item.id);
                      setError(null);
                    }}
                    className="sr-only"
                  />
                  <ModeArt mode={item.id} className="h-10 w-auto" />
                  <span className="text-lg leading-tight">{item.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            <label htmlFor={countId} className="flex items-center gap-3 text-xl">
              Quantidade de perguntas
              <input
                id={countId}
                type="number"
                inputMode="numeric"
                min={1}
                max={Math.max(1, max)}
                value={count}
                onChange={(event) => {
                  const next = Math.round(Number(event.target.value));
                  setCount(
                    Math.min(Math.max(1, Number.isFinite(next) ? next : 1), LIMITS.maxQuestions),
                  );
                  setError(null);
                }}
                className="min-h-12 w-24 rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-2 text-2xl"
              />
            </label>
            <label htmlFor={adultId} className="flex min-h-11 items-center gap-3 text-xl">
              <input
                id={adultId}
                type="checkbox"
                checked={adult}
                onChange={(event) => {
                  setAdult(event.target.checked);
                  setError(null);
                }}
                className="size-6 accent-crayon-red"
              />
              Incluir perguntas +18
            </label>
          </div>

          <details className="rounded-2xl border-2 border-dashed border-ink/40 bg-white px-3 py-2">
            <summary className="min-h-11 cursor-pointer py-2 text-lg">
              Escolher pacotes (opcional)
            </summary>
            <PackChips value={packs} onChange={setPacks} className="pb-2 text-lg" />
          </details>

          <p className="m-0 text-lg text-ink-soft" role="status">
            {available} {available === 1 ? 'pergunta disponível' : 'perguntas disponíveis'} com
            essas escolhas{adult ? ', incluindo +18' : ', só normais'}.
          </p>
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </PaperDialog>
  );
}

/** Guarda o nome usado na criação completa, para a partida rápida usar o mesmo. */
export function rememberHostName(name: string): void {
  try {
    if (name.trim()) localStorage.setItem(HOST_NAME_KEY, name.trim());
  } catch {
    // Sem armazenamento: a partida rápida usa "Administrador".
  }
}
