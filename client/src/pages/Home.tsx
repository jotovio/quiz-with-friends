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
import { QuickMatchDialog } from '../features/quick/QuickMatch';

const STEPS = ['1. Escolham o modo', '2. Respondam pelo celular', '3. Votem e vejam o pódio'];

export function Home() {
  const navigate = useNavigate();
  const status = useConnection();
  const info = useServerInfo();
  const codeId = useId();
  const errorId = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [quick, setQuick] = useState(false);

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

      <section aria-labelledby="partida-rapida" className="mx-auto w-full max-w-3xl">
        <PaperCard color="postit" tilt={-0.8} tape="rgb(59 125 216 / 0.6)">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between sm:gap-6">
            <div className="flex flex-col items-center gap-1 sm:items-start">
              <h2 id="partida-rapida" className="m-0 text-[clamp(30px,3.2vw,42px)] leading-tight">
                Partida rápida
              </h2>
              <p className="m-0 text-[clamp(18px,1.8vw,22px)] leading-snug sm:text-left">
                Escolha o modo e a quantidade: as perguntas saem do banco.
              </p>
            </div>
            <CrayonButton variant="green" onClick={() => setQuick(true)} className="shrink-0">
              Jogar agora
            </CrayonButton>
          </div>
        </PaperCard>
        <QuickMatchDialog open={quick} onClose={() => setQuick(false)} />
      </section>

      <section aria-labelledby="modos" className="flex flex-col gap-8">
        <div className="flex flex-col items-center gap-1">
          <h2 id="modos" className="m-0 text-[clamp(32px,3.4vw,44px)] leading-tight">
            Criar uma sala
          </h2>
          <p className="m-0 text-[clamp(19px,1.9vw,24px)] leading-snug text-ink-soft">
            Ou monte a sala personalizada: escolha o modo de jogo.
          </p>
        </div>
        {/* Quatro quadrados iguais: uma coluna no celular, 2 × 2 a partir do tablet deitado e os quatro
            numa linha só em telas largas. As colunas têm sempre a mesma largura (e as linhas a
            mesma altura), e os cartões não ficam tortos, para começar e terminar alinhados. */}
        <ul className="m-0 mx-auto grid w-full max-w-[24rem] list-none auto-rows-fr grid-cols-1 gap-10 p-0 lg:max-w-[60rem] lg:grid-cols-2 3xl:max-w-none 3xl:grid-cols-4 3xl:gap-8">
          {MODE_LIST.map((mode) => (
            <ModeCard key={mode.id} mode={mode} />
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
 * Cartão de um modo de jogo: um quadrado, igual nos quatro modos. Tudo dentro dele é medido
 * pela largura do próprio cartão (unidades cqw), então o desenho, o nome, a frase e os dois
 * botões ficam sempre nas mesmas posições e cabem no quadrado em qualquer tela. O nome e a
 * frase têm espaço reservado para duas linhas, para os botões não mudarem de altura de um
 * cartão para o outro.
 */
function ModeCard({ mode }: { mode: ModeInfo }) {
  return (
    <li
      className={`@container relative flex min-w-0 flex-col aspect-square shadow-paper ${mode.paper}`}
      data-testid={`modo-${mode.slug}`}
    >
      <span
        aria-hidden="true"
        className="tape"
        style={{ ['--tape-color' as string]: mode.tape, rotate: '-2deg' }}
      />
      <div className="flex flex-1 flex-col items-center justify-between gap-[2.5cqw] px-[7cqw] pt-[8cqw] pb-[6.5cqw] text-center">
        <ModeArt mode={mode.id} className="h-[clamp(52px,16cqw,104px)] w-auto shrink-0" />
        <h3
          className="m-0 flex min-h-[2.16em] items-center justify-center text-[clamp(26px,8.4cqw,46px)] leading-[1.08] text-balance [overflow-wrap:normal]"
          style={{ color: mode.accent }}
        >
          {mode.name}
        </h3>
        <p className="m-0 flex min-h-[2.7em] items-center justify-center font-hand text-[clamp(18px,5.3cqw,28px)] leading-[1.35] text-balance">
          {mode.tagline}
        </p>
        <div className="flex flex-col items-center gap-[2.5cqw]">
          <RulesButton mode={mode.id} className="text-[clamp(16px,4.6cqw,24px)]" />
          <CrayonLink
            to={`/criar?modo=${mode.slug}`}
            variant={mode.button}
            className="min-h-[clamp(46px,12.5cqw,66px)]! px-[clamp(20px,7cqw,40px)]! text-[clamp(21px,6cqw,32px)]!"
          >
            Configurar
            <span className="sr-only"> o modo {mode.name}</span>
          </CrayonLink>
        </div>
      </div>
    </li>
  );
}
