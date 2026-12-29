import { useId, useState, type ReactNode } from 'react';
import {
  ANSWER_TIME_MAX_SEC,
  ANSWER_TIME_MIN_SEC,
  ANSWER_TIME_PRESETS,
  formatTimeLimit,
} from '../../../../shared/game/timing';

interface TimeLimitFieldProps {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Avisa se o tempo personalizado digitado é válido (para bloquear a criação da sala). */
  onValidityChange?: (valid: boolean) => void;
  inputClass: string;
  /** Explicação ("i") ao lado do nome do campo. */
  tip?: ReactNode;
}

const isPreset = (value: number | null) =>
  value !== null && (ANSWER_TIME_PRESETS as readonly number[]).includes(value);

/** Escolha do tempo para responder: opções prontas, sem limite ou um tempo personalizado. */
export function TimeLimitField({
  value,
  onChange,
  onValidityChange,
  inputClass,
  tip,
}: TimeLimitFieldProps) {
  const selectId = useId();
  const customId = useId();
  const hintId = useId();
  const [custom, setCustom] = useState(value !== null && !isPreset(value));
  const [customText, setCustomText] = useState(value !== null ? String(value) : '75');

  const parsed = Number(customText);
  const customValid =
    /^\d+$/.test(customText) && parsed >= ANSWER_TIME_MIN_SEC && parsed <= ANSWER_TIME_MAX_SEC;
  const selected = custom ? 'custom' : value === null ? 'none' : String(value);

  return (
    <div className="flex flex-col gap-2 text-xl">
      <span className="inline-flex items-center justify-center gap-2">
        <label htmlFor={selectId}>Tempo para responder</label>
        {tip}
      </span>
      <select
        id={selectId}
        className={inputClass}
        value={selected}
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'custom') {
            setCustom(true);
            onValidityChange?.(customValid);
            if (customValid) onChange(parsed);
            return;
          }
          setCustom(false);
          onValidityChange?.(true);
          onChange(next === 'none' ? null : Number(next));
        }}
      >
        <option value="none">Sem limite</option>
        {ANSWER_TIME_PRESETS.map((seconds) => (
          <option key={seconds} value={seconds}>
            {formatTimeLimit(seconds)}
          </option>
        ))}
        <option value="custom">Personalizado</option>
      </select>
      {custom && (
        <>
          <label htmlFor={customId} className="text-lg">
            Segundos por pergunta
          </label>
          <input
            id={customId}
            type="number"
            inputMode="numeric"
            min={ANSWER_TIME_MIN_SEC}
            max={ANSWER_TIME_MAX_SEC}
            step={1}
            className={inputClass}
            value={customText}
            aria-describedby={hintId}
            aria-invalid={!customValid}
            onChange={(event) => {
              const text = event.target.value;
              setCustomText(text);
              const seconds = Number(text);
              const valid =
                /^\d+$/.test(text) &&
                seconds >= ANSWER_TIME_MIN_SEC &&
                seconds <= ANSWER_TIME_MAX_SEC;
              onValidityChange?.(valid);
              if (valid) onChange(seconds);
            }}
          />
          <span
            id={hintId}
            className={`text-base ${customValid ? 'text-ink-soft' : 'text-crayon-red'}`}
          >
            De {ANSWER_TIME_MIN_SEC} a {ANSWER_TIME_MAX_SEC} segundos
            {customValid ? ` (${formatTimeLimit(parsed)})` : '.'}
          </span>
        </>
      )}
    </div>
  );
}
