import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from '../../../shared/room-code';
import { useConnection } from '../realtime/useConnection';
import { useServerInfo } from '../realtime/useServerInfo';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { PaperCard } from '../ui/PaperCard';
import { MODE_LIST, ModeArt, RulesButton, type ModeInfo } from '../features/modes/modes';

const STEPS = ['1. Escolham o modo', '2. Respondam pelo celular', '3. Votem e vejam o pódio'];
const MODE_TILTS = [-1.2, 0.8, 0.7, -0.9];

export function Home() {
  const navigate = useNavigate();
  const status = useConnection();
  const info = useServerInfo();
  const codeId = useId();
  const errorId = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeRoomCode(code);
    if (!isValidRoomCode(normalized)) {
      setError(`O código tem ${ROOM_CODE_LENGTH} letras ou números. Confira na TV.`);
      return;
    }
    navigate(`/entrar/${normalized}`);
  }

  const lanUrl = info?.lanUrls[0];

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-6xl flex-col 3xl:max-w-[1840px] gap-10 px-[var(--margin-x)] pt-[max(40px,env(safe-area-inset-top))] pb-[max(32px,env(safe-area-inset-bottom))] sm:gap-12 lg:pt-16">
      <header className="flex flex-col items-center gap-3">
        <Logo as="h1" className="justify-center" />
        <p className="m-0 max-w-3xl text-[clamp(20px,2.4vw,30px)] leading-snug">
          Perguntas bobas, respostas melhores ainda. Todo mundo joga pelo celular!
        </p>
      </header>

      <section aria-labelledby="modos" className="flex flex-col gap-8">
        <div className="flex flex-col items-center gap-1">
          <h2 id="modos" className="m-0 text-[clamp(32px,3.4vw,44px)] leading-tight">
            Criar uma sala
          </h2>
          <p className="m-0 text-[clamp(19px,1.9vw,24px)] leading-snug text-ink-soft">
            Escolha o modo de jogo.
          </p>
        </div>
        {/* Uma coluna no celular, duas (2 × 2) na maioria das telas e as quatro lado a lado
            só onde cabem sem espremer os cartões. */}
        <ul className="m-0 grid list-none grid-cols-1 gap-x-10 gap-y-12 p-0 sm:grid-cols-2 3xl:grid-cols-4 3xl:gap-x-8">
          {MODE_LIST.map((mode, index) => (
            <ModeCard key={mode.id} mode={mode} tilt={MODE_TILTS[index] ?? 0} />
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <PaperCard color="white" tilt={1.2} tape="rgb(61 174 107 / 0.7)">
          <form className="flex flex-col items-center gap-4" onSubmit={handleJoin} noValidate>
            <h2 className="m-0 text-[clamp(32px,3.4vw,44px)] leading-tight">Entrar numa sala</h2>
            <label htmlFor={codeId} className="text-[clamp(19px,1.9vw,24px)] leading-snug">
              Digite o código que aparece na TV:
            </label>
            <div className="flex w-full flex-wrap justify-center gap-3">
              <input
                id={codeId}
                value={code}
                onChange={(event) => {
                  setCode(normalizeRoomCode(event.target.value).slice(0, ROOM_CODE_LENGTH));
                  setError(null);
                }}
                maxLength={ROOM_CODE_LENGTH + 2}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                placeholder="K7RX4P"
                aria-invalid={error !== null}
                aria-describedby={error ? errorId : undefined}
                className="h-14 w-full min-w-0 flex-1 basis-40 rounded-[14px_18px_12px_16px] border-3 border-ink bg-white px-4 font-hand text-[32px] tracking-[0.25em] uppercase placeholder:text-ink-soft/50"
              />
              <CrayonButton type="submit" variant="blue">
                Entrar
              </CrayonButton>
            </div>
            {error && (
              <p id={errorId} role="alert" className="m-0 text-lg text-crayon-red">
                {error}
              </p>
            )}
          </form>
        </PaperCard>

        <section aria-labelledby="como-funciona" className="flex flex-col items-center gap-4">
          <h2 id="como-funciona" className="m-0 text-[clamp(26px,2.4vw,32px)]">
            Como funciona:
          </h2>
          <ol className="m-0 flex list-none flex-wrap justify-center gap-3 p-0">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className="rounded-full border-2 border-ink bg-white px-5 py-1.5 text-[clamp(18px,1.7vw,22px)] whitespace-nowrap shadow-[3px_3px_0_var(--color-ink)]"
                style={{ rotate: `${index % 2 === 0 ? -1.5 : 1.5}deg` }}
              >
                {step}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-lg text-ink-soft">
        <ConnectionSticker status={status} />
        {lanUrl && (
          <span>
            Endereço na rede: <strong className="font-normal text-ink">{lanUrl}</strong>
          </span>
        )}
      </footer>
    </main>
  );
}

/**
 * Cartão de um modo de jogo, quase quadrado: desenho, nome, uma frase e, embaixo, os botões
 * de regras e de configurar (lado a lado quando cabem).
 */
function ModeCard({ mode, tilt }: { mode: ModeInfo; tilt: number }) {
  return (
    <li
      className={`relative flex flex-col items-center gap-4 px-[clamp(20px,3vw,36px)] pt-10 pb-7 shadow-paper sm:aspect-[5/4] 3xl:aspect-[4/5] ${mode.paper}`}
      style={{ rotate: `${tilt}deg` }}
      data-testid={`modo-${mode.slug}`}
    >
      <span
        aria-hidden="true"
        className="tape"
        style={{ ['--tape-color' as string]: mode.tape, rotate: `${tilt * -2}deg` }}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <ModeArt mode={mode.id} className="h-[clamp(72px,7vw,100px)] w-auto" />
        <h3
          className="m-0 text-[clamp(30px,3vw,42px)] leading-[1.1] text-balance [overflow-wrap:normal] [word-break:keep-all]"
          style={{ color: mode.accent }}
        >
          {mode.name}
        </h3>
        <p className="m-0 max-w-[18em] font-hand text-[clamp(21px,1.8vw,26px)] leading-snug text-balance">
          {mode.tagline}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
        <RulesButton mode={mode.id} className="text-[clamp(17px,1.4vw,20px)]" />
        <CrayonLink to={`/criar?modo=${mode.slug}`} variant={mode.button}>
          Configurar
          <span className="sr-only"> o modo {mode.name}</span>
        </CrayonLink>
      </div>
    </li>
  );
}
