import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from '../../../shared/room-code';
import { useConnection } from '../realtime/useConnection';
import { useServerInfo } from '../realtime/useServerInfo';
import { ConnectionSticker } from '../ui/ConnectionSticker';
import { CrayonButton, CrayonLink } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { PaperCard } from '../ui/PaperCard';

const STEPS = ['1. Respondam', '2. Vejam as respostas', '3. Votem na mais engraçada'];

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
    <main className="paper-margin mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-[var(--margin-x)] pt-[max(40px,env(safe-area-inset-top))] pb-[max(32px,env(safe-area-inset-bottom))] sm:gap-12 lg:pt-16">
      <header className="flex flex-col gap-3">
        <Logo as="h1" />
        <p className="m-0 max-w-3xl text-[clamp(20px,2.4vw,30px)] leading-snug">
          Perguntas bobas, respostas melhores ainda. Todo mundo responde pelo celular e, no fim,
          vocês votam na mais engraçada.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-12 md:grid-cols-2 md:gap-14">
        <PaperCard color="postit" tilt={-1.5}>
          <div className="flex flex-col gap-4">
            <h2 className="m-0 text-[clamp(32px,3.4vw,44px)] leading-tight">Criar uma sala</h2>
            <p className="m-0 text-[clamp(19px,1.9vw,24px)] leading-snug">
              Você escreve as perguntas, mostra o QR Code na TV e seus amigos entram pelo celular.
            </p>
            <CrayonLink to="/criar" variant="red" className="mt-2 self-start">
              Criar sala
            </CrayonLink>
          </div>
        </PaperCard>

        <PaperCard color="sky" tilt={1.2} tape="rgb(61 174 107 / 0.7)">
          <form className="flex flex-col gap-4" onSubmit={handleJoin} noValidate>
            <h2 className="m-0 text-[clamp(32px,3.4vw,44px)] leading-tight">Entrar numa sala</h2>
            <label htmlFor={codeId} className="text-[clamp(19px,1.9vw,24px)] leading-snug">
              Digite o código que aparece na TV:
            </label>
            <div className="flex flex-wrap gap-3">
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
      </div>

      <section aria-labelledby="como-funciona" className="flex flex-wrap items-center gap-4">
        <h2 id="como-funciona" className="m-0 text-[clamp(26px,2.4vw,32px)]">
          Como funciona:
        </h2>
        <ol className="m-0 flex list-none flex-wrap gap-3 p-0">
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

      <footer className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-lg text-ink-soft">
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
