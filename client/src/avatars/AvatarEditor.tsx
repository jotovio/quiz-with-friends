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

/** Escolha de personagem, cor e acessório, com o personagem atualizando na hora. */
export function AvatarEditor({ value, onChange, disabled = false }: AvatarEditorProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-center">
        <Avatar
          avatar={value}
          size="clamp(140px, 42vw, 190px)"
          label="Seu personagem"
          className="-rotate-3"
        />
      </div>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={disabled}>
        <legend className="mb-2 p-0 text-xl">Personagem</legend>
        <div className="grid grid-cols-4 gap-2">
          {AVATAR_BASES.map((base) => {
            const selected = base.id === value.base;
            return (
              <button
                key={base.id}
                type="button"
                aria-label={base.label}
                aria-pressed={selected}
                onClick={() => onChange({ ...value, base: base.id })}
                className={`flex flex-col items-center gap-1 rounded-[14px_18px_12px_16px] border-2 border-ink min-w-0 px-1 pt-1 pb-1.5 text-[clamp(13px,3.6vw,16px)] leading-tight shadow-[2px_2px_0_var(--color-ink)] ${
                  selected ? 'bg-crayon-yellow' : 'bg-white'
                }`}
              >
                <Avatar avatar={{ ...value, base: base.id }} size="48px" />
                <span aria-hidden="true" className="max-w-full break-words">
                  {base.label}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={disabled}>
        <legend className="mb-2 p-0 text-xl">Cor</legend>
        <div className="flex flex-wrap gap-3">
          {AVATAR_COLORS.map((color) => {
            const selected = color.id === value.color;
            return (
              <button
                key={color.id}
                type="button"
                aria-label={color.label}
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
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={disabled}>
        <legend className="mb-2 p-0 text-xl">Acessório</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_ACCESSORIES.map((accessory) => {
            const selected = accessory.id === value.accessory;
            return (
              <button
                key={accessory.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...value, accessory: accessory.id })}
                className={`min-h-11 rounded-[14px_18px_12px_16px] border-2 border-ink px-4 text-xl shadow-[2px_2px_0_var(--color-ink)] ${
                  selected ? 'bg-crayon-yellow' : 'bg-white'
                }`}
              >
                {accessory.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
