import type { ReactNode } from 'react';
import { useConnection } from '../realtime/useConnection';
import { ConnectionSticker } from './ConnectionSticker';
import { SoundControl } from './SoundControl';
import { Logo } from './Logo';

interface PhoneShellProps {
  roomCode: string;
  /** Texto do canto, no lugar do código da sala (por exemplo, "Pergunta 3 de 10"). */
  children: ReactNode;
  footer?: ReactNode;
  /** O administrador está conectado? Quando não, aparece um aviso no topo. */
  hostOnline: boolean;
  hostName: string;
}

/** Moldura das telas do celular: logo, código da sala, aviso de conexão e rodapé. */
export function PhoneShell({ roomCode, children, footer, hostOnline, hostName }: PhoneShellProps) {
  const connection = useConnection();
  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-lg flex-col gap-5 px-[var(--margin-x)] pt-[max(20px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-3">
        <Logo size="clamp(19px, 5.4vw, 32px)" className="min-w-0" />
        <span className="shrink-0 rotate-2 rounded-full border-2 border-ink bg-white px-3 py-0.5 text-lg whitespace-nowrap">
          Sala {roomCode}
        </span>
      </div>

      {!hostOnline && (
        <p
          role="status"
          className="m-0 rounded-2xl border-2 border-dashed border-[#A35E00] bg-white px-4 py-2 text-lg text-[#8A4F00]"
        >
          {hostName} saiu por um instante. A partida continua quando ele voltar.
        </p>
      )}

      {children}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
        <ConnectionSticker status={connection} />
        <SoundControl compact />
        {footer}
      </footer>
    </main>
  );
}
