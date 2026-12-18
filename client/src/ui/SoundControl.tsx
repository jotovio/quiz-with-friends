import { useId } from 'react';
import { audio } from '../audio/AudioManager';
import { useAudio } from '../audio/useAudio';

const ICON_ON = 'M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z';
const ICON_OFF = 'M4 9v6h4l5 4V5L8 9H4zm12 0 5 6m0-6-5 6';

function SpeakerIcon({ off }: { off: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={off ? ICON_OFF : ICON_ON} />
    </svg>
  );
}

const pill =
  'inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 text-lg';

/**
 * Controle de som: ativar (o navegador exige um toque antes de tocar qualquer som),
 * ligar e desligar, e o volume. `compact` mostra só o botão (celular).
 */
export function SoundControl({ compact = false }: { compact?: boolean }) {
  const state = useAudio();
  const volumeId = useId();
  if (!state.supported) return null;

  if (!state.unlocked) {
    return (
      <button type="button" className={pill} onClick={() => audio.unlock()}>
        <SpeakerIcon off />
        Ativar som
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        className={pill}
        aria-pressed={!state.muted}
        onClick={() => audio.setMuted(!state.muted)}
      >
        <SpeakerIcon off={state.muted} />
        {state.muted ? 'Som desligado' : 'Som ligado'}
      </button>
      {!compact && (
        <>
          <label htmlFor={volumeId} className="sr-only">
            Volume
          </label>
          <input
            id={volumeId}
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={state.muted}
            value={Math.round(state.volume * 100)}
            onChange={(event) => audio.setVolume(Number(event.target.value) / 100)}
            className="w-28 accent-crayon-blue disabled:opacity-40"
          />
        </>
      )}
    </div>
  );
}
