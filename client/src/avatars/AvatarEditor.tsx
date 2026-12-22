import type { ReactNode } from 'react';
import {
  AVATAR_ACCESSORIES,
  AVATAR_BASES,
  AVATAR_COLORS,
  type AvatarChoice,
} from '../../../shared/avatars/catalog';
import { Avatar } from './Avatar';

interface AvatarEditorProps {
  value: AvatarChoice;
  onChange: (avatar: AvatarChoice) => void;
  disabled?: boolean;
}

const ACCESSORY_GROUPS = [
  { id: 'cabeca', label: 'Na cabeça' },
  { id: 'rosto', label: 'No rosto' },
] as const;

/** Uma seção do editor, com o título centralizado e as opções em grade equilibrada. */
function Section({
  title,
  children,
  disabled,
}: {
  title: string;
  children: ReactNode;
  disabled: boolean;
}) {
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-col items-center gap-3 border-0 p-0"
      disabled={disabled}
    >
      <legend className="mx-auto mb-3 p-0 text-center text-[clamp(22px,5.4vw,26px)] leading-tight">
        <span className="border-b-3 border-crayon-yellow px-1">{title}</span>
      </legend>
      {children}
    </fieldset>
  );
}

/** Peça de escolha com o personagem em miniatura e o nome embaixo, sempre do mesmo tamanho. */
function Tile({
  label,
  selected,
  onClick,
  children,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      className={`flex w-[5.6rem] flex-col items-center gap-1 rounded-[14px_18px_12px_16px] border-2 border-ink px-1 pt-1.5 pb-1.5 text-[15px] leading-tight shadow-[2px_2px_0_var(--color-ink)] transition-transform active:scale-95 ${
        selected ? 'bg-crayon-yellow' : 'bg-white'
      }`}
    >
      {children}
      <span aria-hidden="true" className="flex min-h-[2.5em] max-w-full items-center break-words">
        {label}
      </span>
    </button>
  );
}

/**
 * Escolha de personagem, cor e acessório, com o personagem atualizando na hora.
 * Tudo centralizado: cada categoria tem o seu título e as opções quebram em linhas
 * centralizadas, sem sobra de um lado só.
 */
export function AvatarEditor({ value, onChange, disabled = false }: AvatarEditorProps) {
  return (
    <div className="flex flex-col items-center gap-7">
      <Avatar
        avatar={value}
        size="clamp(140px, 42vw, 190px)"
        label="Seu personagem"
        className="-rotate-3"
      />

      <Section title="Personagem" disabled={disabled}>
        {/* Largura de no máximo quatro peças: as linhas ficam equilibradas (4 + 3). */}
        <div className="flex max-w-[calc(4*5.6rem+3*0.5rem)] flex-wrap justify-center gap-2">
          {AVATAR_BASES.map((base) => (
            <Tile
              key={base.id}
              label={base.label}
              selected={base.id === value.base}
              onClick={() => onChange({ ...value, base: base.id })}
            >
              <Avatar avatar={{ ...value, base: base.id }} size="52px" />
            </Tile>
          ))}
        </div>
      </Section>

      <Section title="Cor" disabled={disabled}>
        {/* No máximo sete cores por linha (7 + 6); no celular, quebra em linhas centralizadas. */}
        <div className="flex max-w-[calc(7*2.75rem+6*0.75rem)] flex-wrap justify-center gap-3">
          {AVATAR_COLORS.map((color) => {
            const selected = color.id === value.color;
            return (
              <button
                key={color.id}
                type="button"
                aria-label={color.label}
                title={color.label}
                aria-pressed={selected}
                onClick={() => onChange({ ...value, color: color.id })}
                className="size-11 rounded-full border-2 border-ink transition-transform hover:scale-110"
                style={{
                  background: color.hex,
                  boxShadow: selected
                    ? '0 0 0 3px var(--color-paper), 0 0 0 6px var(--color-ink)'
                    : 'none',
                }}
              />
            );
          })}
        </div>
      </Section>

      <Section title="Acessório" disabled={disabled}>
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            aria-pressed={value.accessory === 'nenhum'}
            onClick={() => onChange({ ...value, accessory: 'nenhum' })}
            className={`min-h-11 rounded-[14px_18px_12px_16px] border-2 border-ink px-5 text-xl shadow-[2px_2px_0_var(--color-ink)] ${
              value.accessory === 'nenhum' ? 'bg-crayon-yellow' : 'bg-white'
            }`}
          >
            Sem acessório
          </button>
          {ACCESSORY_GROUPS.map((group) => (
            <div key={group.id} className="flex flex-col items-center gap-2">
              <h4 className="m-0 text-lg font-normal text-ink-soft">{group.label}</h4>
              <div
                className="flex max-w-[calc(3*5.6rem+2*0.5rem)] flex-wrap justify-center gap-2"
                role="group"
                aria-label={group.label}
              >
                {AVATAR_ACCESSORIES.filter((item) => item.group === group.id).map((item) => (
                  <Tile
                    key={item.id}
                    label={item.label}
                    selected={item.id === value.accessory}
                    onClick={() => onChange({ ...value, accessory: item.id })}
                  >
                    <Avatar avatar={{ ...value, accessory: item.id }} size="52px" />
                  </Tile>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
