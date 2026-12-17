import { AVATAR_COLORS, type AvatarChoice } from '../../../shared/avatars/catalog';

interface AvatarProps {
  avatar: AvatarChoice;
  /** Tamanho em CSS (por exemplo, "64px" ou "clamp(80px, 12vw, 160px)"). */
  size?: string;
  /** Texto para leitores de tela; sem ele, o avatar é tratado como decoração. */
  label?: string;
  className?: string;
}

const INK = '#2B2A33';

/** Personagem em forma de adesivo, com o acessório colado por cima. */
export function Avatar({ avatar, size = '64px', label, className = '' }: AvatarProps) {
  const color = AVATAR_COLORS.find((item) => item.id === avatar.color)?.hex ?? '#F59E2B';
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
      {...a11y}
    >
      <circle cx="52" cy="57" r="43" fill={INK} opacity="0.12" />
      <circle cx="50" cy="54" r="43" fill="#FFFFFF" stroke="#E4DFD2" strokeWidth="1" />
      <circle cx="50" cy="56" r="34" fill={color} stroke={INK} strokeWidth="2.5" />
      <ellipse cx="36" cy="63" rx="5" ry="3" fill="#FF7FA8" opacity="0.55" />
      <ellipse cx="64" cy="63" rx="5" ry="3" fill="#FF7FA8" opacity="0.55" />
      <circle cx="40" cy="51" r="4.5" fill={INK} />
      <circle cx="60" cy="51" r="4.5" fill={INK} />
      <circle cx="41.5" cy="49.5" r="1.4" fill="#FFFFFF" />
      <circle cx="61.5" cy="49.5" r="1.4" fill="#FFFFFF" />
      <path
        d="M42 64 Q50 72 58 64"
        fill="none"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {avatar.accessory === 'chapeu' && (
        <g>
          <polygon
            points="50,3 36,29 64,29"
            fill="#3B7DD8"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M41 20 L59 20" stroke="#F7C631" strokeWidth="3" />
          <circle cx="50" cy="4" r="4.5" fill="#E8483B" stroke={INK} strokeWidth="2" />
        </g>
      )}
      {avatar.accessory === 'oculos' && (
        <g>
          <circle
            cx="40"
            cy="51"
            r="9"
            fill="#FFFFFF"
            fillOpacity="0.25"
            stroke={INK}
            strokeWidth="2.5"
          />
          <circle
            cx="60"
            cy="51"
            r="9"
            fill="#FFFFFF"
            fillOpacity="0.25"
            stroke={INK}
            strokeWidth="2.5"
          />
          <path d="M49 50 Q50 48 51 50" fill="none" stroke={INK} strokeWidth="2.5" />
        </g>
      )}
      {avatar.accessory === 'coroa' && (
        <g>
          <polygon
            points="33,30 35,12 43,22 50,8 57,22 65,12 67,30"
            fill="#F7C631"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="24" r="2.5" fill="#E8483B" />
        </g>
      )}
      {avatar.accessory === 'laco' && (
        <g>
          <polygon
            points="66,26 56,16 58,32"
            fill="#EC6FA9"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon
            points="66,26 78,14 78,34"
            fill="#EC6FA9"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="66" cy="25" r="3.2" fill="#D24A8C" stroke={INK} strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}
