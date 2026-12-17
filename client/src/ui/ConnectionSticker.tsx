import type { ConnectionStatus } from '../realtime/useConnection';

const LABELS: Record<ConnectionStatus, { text: string; dot: string }> = {
  conectado: { text: 'Conectado ao servidor', dot: 'bg-crayon-green' },
  conectando: { text: 'Conectando...', dot: 'bg-crayon-yellow' },
  desconectado: { text: 'Sem conexão com o servidor', dot: 'bg-crayon-red' },
};

/** Etiqueta que mostra se este aparelho está falando com o servidor do jogo. */
export function ConnectionSticker({ status }: { status: ConnectionStatus }) {
  const { text, dot } = LABELS[status];
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-1 text-lg"
    >
      <span aria-hidden="true" className={`size-3 rounded-full border-2 border-ink ${dot}`} />
      {text}
    </span>
  );
}
