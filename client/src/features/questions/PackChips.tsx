import type { PackId } from '../../../../shared/game/types';
import { PACKS } from '../../../../shared/questions/packs';
import { InfoTip } from '../../ui/InfoTip';

/**
 * Escolha dos pacotes temáticos do banco: botões que ligam e desligam cada pacote. Sem nenhum
 * marcado, vale o banco inteiro ("Todos").
 */
export function PackChips({
  value,
  onChange,
  tip,
  className = '',
}: {
  value: readonly PackId[];
  onChange: (packs: PackId[]) => void;
  tip?: string;
  className?: string;
}) {
  const toggle = (id: PackId) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  return (
    <div
      role="group"
      aria-label="Pacotes de perguntas"
      data-testid="pacotes"
      className={`flex flex-col items-center gap-2 ${className}`}
    >
      <span className="flex items-center gap-2">
        Pacotes de perguntas
        {tip && <InfoTip label="Sobre a opção: pacotes de perguntas" text={tip} />}
      </span>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          aria-pressed={value.length === 0}
          onClick={() => onChange([])}
          className={`min-h-11 rounded-full border-2 border-ink px-4 ${value.length === 0 ? 'bg-ink text-white' : 'bg-white text-ink'}`}
        >
          Todos
        </button>
        {PACKS.map((pack) => {
          const on = value.includes(pack.id);
          return (
            <button
              key={pack.id}
              type="button"
              aria-pressed={on}
              title={pack.description}
              onClick={() => toggle(pack.id)}
              className={`min-h-11 rounded-full border-2 border-ink px-4 ${on ? 'bg-ink text-white' : 'bg-white text-ink'}`}
            >
              {on && <span aria-hidden="true">✓ </span>}
              {pack.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
