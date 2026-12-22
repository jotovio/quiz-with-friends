import type { ReactNode } from 'react';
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

/*
 * Todos os personagens seguem o mesmo molde: cabeça com contorno de caneta no centro
 * (50, 56), topo da cabeça por volta de y = 22, o mesmo rosto e o mesmo adesivo branco
 * por trás. Por isso qualquer acessório encaixa em qualquer personagem.
 */

/** Partes que ficam atrás da cabeça (orelhas). */
function behindHead(base: AvatarChoice['base'], color: string): ReactNode {
  if (base === 'gatinho') {
    return (
      <g>
        <polygon
          points="20,40 24,12 44,26"
          fill={color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon
          points="80,40 76,12 56,26"
          fill={color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon points="25,32 27,19 36,26" fill="#FF7FA8" opacity="0.7" />
        <polygon points="75,32 73,19 64,26" fill="#FF7FA8" opacity="0.7" />
      </g>
    );
  }
  if (base === 'coelhinho') {
    // Orelhas compridas, ainda dentro do desenho (o topo fica em y = 4).
    return (
      <g>
        <ellipse
          cx="35"
          cy="22"
          rx="8.5"
          ry="19"
          transform="rotate(-10 35 22)"
          fill={color}
          stroke={INK}
          strokeWidth="2.5"
        />
        <ellipse
          cx="65"
          cy="22"
          rx="8.5"
          ry="19"
          transform="rotate(10 65 22)"
          fill={color}
          stroke={INK}
          strokeWidth="2.5"
        />
        <ellipse
          cx="35"
          cy="22"
          rx="3.8"
          ry="13"
          transform="rotate(-10 35 22)"
          fill="#FF7FA8"
          opacity="0.6"
        />
        <ellipse
          cx="65"
          cy="22"
          rx="3.8"
          ry="13"
          transform="rotate(10 65 22)"
          fill="#FF7FA8"
          opacity="0.6"
        />
      </g>
    );
  }
  if (base === 'sapinho') {
    // Calombos dos olhos em cima da cabeça (os olhos de verdade são os do rosto de todos).
    return (
      <g>
        <circle cx="32" cy="31" r="12" fill={color} stroke={INK} strokeWidth="2.5" />
        <circle cx="68" cy="31" r="12" fill={color} stroke={INK} strokeWidth="2.5" />
        <circle cx="29" cy="27" r="3.5" fill="#FFFFFF" opacity="0.55" />
        <circle cx="65" cy="27" r="3.5" fill="#FFFFFF" opacity="0.55" />
      </g>
    );
  }
  if (base === 'robozinho') {
    return (
      <g>
        <path d="M50 22 V10" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="50" cy="8" r="4.5" fill="#E8483B" stroke={INK} strokeWidth="2" />
        <rect
          x="11"
          y="48"
          width="7"
          height="16"
          rx="3"
          fill={color}
          stroke={INK}
          strokeWidth="2.2"
        />
        <rect
          x="82"
          y="48"
          width="7"
          height="16"
          rx="3"
          fill={color}
          stroke={INK}
          strokeWidth="2.2"
        />
      </g>
    );
  }
  if (base === 'ursinho') {
    return (
      <g>
        <circle cx="25" cy="29" r="11" fill={color} stroke={INK} strokeWidth="2.5" />
        <circle cx="75" cy="29" r="11" fill={color} stroke={INK} strokeWidth="2.5" />
        <circle cx="25" cy="29" r="5" fill="#FFFFFF" opacity="0.45" />
        <circle cx="75" cy="29" r="5" fill="#FFFFFF" opacity="0.45" />
      </g>
    );
  }
  return null;
}

/** A cabeça (ou o corpo inteiro, no caso do fantasminha). */
function head(base: AvatarChoice['base'], color: string): ReactNode {
  if (base === 'fantasminha') {
    return (
      <path
        d="M16 56 A34 34 0 0 1 84 56 V84 Q78.3 92 72.7 84 T61.3 84 T50 84 T38.7 84 T27.3 84 T16 84 Z"
        fill={color}
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    );
  }
  if (base === 'robozinho') {
    return (
      <rect
        x="18"
        y="23"
        width="64"
        height="64"
        rx="16"
        fill={color}
        stroke={INK}
        strokeWidth="2.5"
      />
    );
  }
  return <circle cx="50" cy="56" r="34" fill={color} stroke={INK} strokeWidth="2.5" />;
}

/** Acessórios por cima do personagem. */
function accessory(id: AvatarChoice['accessory']): ReactNode {
  switch (id) {
    case 'chapeu':
      return (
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
      );
    case 'oculos':
      return (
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
      );
    case 'coroa':
      return (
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
      );
    case 'laco':
      return (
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
      );
    case 'bone':
      return (
        <g>
          <path
            d="M22 34 A28 26 0 0 1 78 34 Z"
            fill="#E8483B"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M70 33 Q86 31 92 37 Q80 39 68 37 Z"
            fill="#E8483B"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="9" r="3" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
          <path d="M50 12 V33" stroke="#FFFFFF" strokeWidth="2" opacity="0.7" />
        </g>
      );
    case 'fone':
      return (
        <g>
          <path
            d="M18 54 Q18 16 50 16 Q82 16 82 54"
            fill="none"
            stroke={INK}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M18 54 Q18 16 50 16 Q82 16 82 54"
            fill="none"
            stroke="#8A5CD1"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="9"
            y="46"
            width="13"
            height="20"
            rx="6"
            fill="#8A5CD1"
            stroke={INK}
            strokeWidth="2.5"
          />
          <rect
            x="78"
            y="46"
            width="13"
            height="20"
            rx="6"
            fill="#8A5CD1"
            stroke={INK}
            strokeWidth="2.5"
          />
        </g>
      );
    case 'flor':
      return (
        <g>
          {[0, 72, 144, 216, 288].map((angle) => (
            <ellipse
              key={angle}
              cx="30"
              cy="22"
              rx="5"
              ry="8"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="1.8"
              transform={`rotate(${angle} 30 30)`}
            />
          ))}
          <circle cx="30" cy="30" r="5" fill="#F7C631" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'bigode':
      return (
        <path
          d="M50 60 Q42 55 35 59 Q30 62 27 58 Q29 66 37 65 Q45 64 50 61 Q55 64 63 65 Q71 66 73 58 Q70 62 65 59 Q58 55 50 60 Z"
          fill="#5A3A22"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'oculos-escuros':
      return (
        <g>
          <path
            d="M29 46 H48 Q48 58 39 58 Q30 58 29 46 Z M52 46 H71 Q70 58 61 58 Q52 58 52 46 Z"
            fill={INK}
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M48 47 Q50 45 52 47" fill="none" stroke={INK} strokeWidth="2.5" />
          <path
            d="M33 49 L37 49"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M56 49 L60 49"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.8"
          />
        </g>
      );
    case 'sardas':
      return (
        <g fill="#8A4B2A" opacity="0.75">
          {[
            [31, 60],
            [35, 57],
            [38, 61],
            [62, 61],
            [65, 57],
            [69, 60],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />
          ))}
        </g>
      );
    case 'mascara':
      // Máscara de herói, com furos para os olhos continuarem aparecendo.
      return (
        <path
          d="M24 50 Q26 42 40 43 Q47 44 50 47 Q53 44 60 43 Q74 42 76 50 Q74 58 62 58 Q54 58 50 54 Q46 58 38 58 Q26 58 24 50 Z M34.5 51 A5.5 5.5 0 1 0 45.5 51 A5.5 5.5 0 1 0 34.5 51 Z M54.5 51 A5.5 5.5 0 1 0 65.5 51 A5.5 5.5 0 1 0 54.5 51 Z"
          fill="#E8483B"
          fillRule="evenodd"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      );
    case 'curativo':
      return (
        <g transform="rotate(-24 66 66)">
          <rect
            x="57"
            y="62"
            width="19"
            height="8"
            rx="4"
            fill="#F3C9A0"
            stroke={INK}
            strokeWidth="1.8"
          />
          <rect x="63.5" y="62" width="6" height="8" fill="#E7B486" />
          <circle cx="60.5" cy="66" r="0.8" fill={INK} opacity="0.5" />
          <circle cx="72.5" cy="66" r="0.8" fill={INK} opacity="0.5" />
        </g>
      );
    default:
      return null;
  }
}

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
      data-avatar={`${avatar.base}-${avatar.color}-${avatar.accessory}`}
      {...a11y}
    >
      <circle cx="52" cy="57" r="43" fill={INK} opacity="0.12" />
      <circle cx="50" cy="54" r="43" fill="#FFFFFF" stroke="#E4DFD2" strokeWidth="1" />
      {behindHead(avatar.base, color)}
      {head(avatar.base, color)}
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
      {accessory(avatar.accessory)}
    </svg>
  );
}
