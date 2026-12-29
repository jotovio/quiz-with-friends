import { useId } from 'react';
import type { ThemeId } from '../../../../shared/game/types';
import { InfoTip } from '../../ui/InfoTip';
import { THEME_INFO, THEME_LIST } from './theme';

/**
 * Miniatura de um tema: a superfície de verdade (as mesmas cores de styles.css), com um papel
 * de pergunta e um botão por cima. Serve para escolher pelo que se vê, não só pelo nome.
 */
export function ThemePreview({ theme, className = '' }: { theme: ThemeId; className?: string }) {
  return (
    <div
      data-theme-preview={theme}
      aria-hidden="true"
      className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-[8%] overflow-hidden rounded-[10px] border-2 border-ink/70 p-[8%] ${className}`}
      style={{ ['--line-gap' as string]: '12px' }}
    >
      <span className="w-full rotate-[-2deg] rounded-[4px] border border-ink bg-postit px-2 py-1 text-[13px] leading-tight shadow-[2px_2px_0_var(--color-ink)]">
        Qual o pior nome para um bar?
      </span>
      <span className="rounded-full border border-ink bg-crayon-green-deep px-3 py-0.5 text-[12px] leading-tight text-white">
        Enviar
      </span>
      <span className="absolute bottom-[6%] left-[8%] font-hand text-[14px] leading-none text-ink">
        Aa
      </span>
    </div>
  );
}

/** Escolha do tema da partida: quatro prévias, uma delas marcada (como botões de opção). */
export function ThemePicker({
  value,
  onChange,
  tip,
}: {
  value: ThemeId;
  onChange: (theme: ThemeId) => void;
  tip: string;
}) {
  const name = useId();
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0"
      data-testid="escolha-do-tema"
    >
      <legend className="mb-2 flex items-center justify-center gap-2 text-[clamp(19px,1.8vw,22px)]">
        Tema visual da partida
        <InfoTip label="Sobre a opção: tema visual da partida" text={tip} />
      </legend>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {THEME_LIST.map((theme) => {
          const info = THEME_INFO[theme];
          const checked = value === theme;
          return (
            <label
              key={theme}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-[14px_18px_12px_16px] border-2 bg-white p-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-crayon-blue ${
                checked ? 'border-ink shadow-[3px_3px_0_var(--color-ink)]' : 'border-ink/30'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={theme}
                checked={checked}
                onChange={() => onChange(theme)}
                className="sr-only"
              />
              <ThemePreview theme={theme} />
              <span className="flex items-center gap-1 text-[clamp(17px,1.5vw,20px)] leading-tight">
                {checked && (
                  <span aria-hidden="true" className="text-crayon-green">
                    ✓
                  </span>
                )}
                {info.name}
              </span>
              <span className="text-[max(14px,0.85em)] leading-snug text-ink-soft">
                {info.description}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
