import { useId, type ReactNode } from 'react';
import { InfoTip } from '../../ui/InfoTip';

/*
 * Peças das configurações da sala: grupos com título e opções em "fichas" iguais, cada
 * uma com o nome, o "i" com a explicação e o controle. As fichas se arrumam lado a lado
 * quando cabem e viram uma coluna no celular.
 */

const GROUP_COLORS = {
  postit: 'bg-postit',
  sky: 'bg-sky',
  white: 'bg-white',
  purple: 'bg-[#F4E9FF]',
  green: 'bg-[#E4F6E8]',
} as const;

export type GroupColor = keyof typeof GROUP_COLORS;

/** Grupo de configurações: um papel com título, ícone e as fichas dentro. */
export function SettingGroup({
  title,
  icon,
  color = 'white',
  wide = false,
  narrowTiles = false,
  children,
}: {
  title: string;
  icon?: ReactNode;
  color?: GroupColor;
  /** Ocupa a largura toda (quando sobra um grupo sozinho na linha). */
  wide?: boolean;
  /** Fichas curtas (campos pequenos): cabem duas lado a lado mesmo num grupo estreito. */
  narrowTiles?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-col gap-4 rounded-[18px_24px_16px_22px] border-2 border-ink/85 px-[clamp(14px,2.4vw,24px)] pt-4 pb-5 shadow-[3px_3px_0_var(--color-ink)] ${GROUP_COLORS[color]} ${wide ? 'lg:col-span-2' : ''}`}
    >
      <h2
        id={titleId}
        className="m-0 inline-flex items-center justify-center gap-2 text-[clamp(26px,2.6vw,32px)] leading-tight"
      >
        {icon}
        {title}
      </h2>
      <div
        className={`grid flex-1 gap-3 ${
          narrowTiles
            ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))]'
            : 'grid-cols-[repeat(auto-fit,minmax(min(100%,15.5rem),1fr))]'
        }`}
      >
        {children}
      </div>
    </section>
  );
}

/** Ficha de uma opção com campo (texto, número, lista): nome e "i" em cima, campo embaixo. */
export function FieldSetting({
  label,
  tip,
  tipLabel,
  htmlFor,
  children,
  wide = false,
}: {
  label: string;
  tip: string;
  /** Nome do "i" para leitores de tela; o padrão é "Sobre a opção: <nome>". */
  tipLabel?: string;
  htmlFor: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`${TILE} flex-col ${wide ? 'col-span-full' : ''}`}>
      <span className="inline-flex items-center justify-center gap-2">
        <label htmlFor={htmlFor}>{label}</label>
        <InfoTip label={tipLabel ?? `Sobre a opção: ${label.toLowerCase()}`} text={tip} />
      </span>
      {children}
    </div>
  );
}

/** Ficha de uma opção de ligar e desligar: a caixa, o nome e o "i", numa linha só. */
export function ToggleSetting({
  label,
  tip,
  tipLabel,
  checked,
  onChange,
  children,
}: {
  label: string;
  tip: string;
  tipLabel?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Opções que dependem desta, mostradas dentro da mesma ficha. */
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className={`${TILE} flex-col ${children ? 'col-span-full' : ''}`}>
      <span className="inline-flex items-center justify-center gap-3">
        <input
          id={id}
          type="checkbox"
          className="size-6 shrink-0 accent-crayon-green"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <label htmlFor={id} className="leading-snug">
          {label}
        </label>
        <InfoTip label={tipLabel ?? `Sobre a opção: ${label.toLowerCase()}`} text={tip} />
      </span>
      {children}
    </div>
  );
}

/** Ficha com uma escolha entre poucas opções (botões de rádio lado a lado). */
export function ChoiceSetting<T extends string>({
  label,
  tip,
  tipLabel,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  tip: string;
  tipLabel?: string;
  name: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={`${TILE} m-0 flex-col`}>
      <legend className="float-left mb-1 w-full p-0">
        <span className="inline-flex items-center justify-center gap-2">
          {label}
          <InfoTip label={tipLabel ?? `Sobre a opção: ${label.toLowerCase()}`} text={tip} />
        </span>
      </legend>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
        {options.map(([option, text]) => (
          <label key={option} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={name}
              className="size-6 accent-crayon-green"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Opção que depende de outra, dentro da mesma ficha, separada por uma linha. */
export function DependentSetting({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 flex w-full flex-col items-center gap-2 border-t-2 border-dashed border-ink-soft/40 pt-3">
      {children}
    </div>
  );
}

const TILE =
  'flex min-w-0 items-center justify-center gap-2 rounded-[12px_16px_10px_14px] border-2 border-ink/15 bg-white/75 px-4 py-3 text-[clamp(18px,1.7vw,20px)]';
