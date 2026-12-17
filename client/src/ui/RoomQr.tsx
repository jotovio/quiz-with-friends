import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface RoomQrProps {
  url: string;
  size?: string;
}

/** QR Code que leva direto para a tela de entrada da sala. */
export function RoomQr({ url, size = 'clamp(170px, 17vw, 300px)' }: RoomQrProps) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#2B2A33', light: '#FFFFFF' },
    })
      .then((markup) => {
        if (active) setSvg(markup);
      })
      .catch(() => {
        if (active) setSvg(null);
      });
    return () => {
      active = false;
    };
  }, [url]);

  return (
    <div
      className="relative shrink-0 -rotate-2 rounded-[18px] border-3 border-ink bg-white p-3 shadow-sticker"
      style={{ width: size }}
    >
      <span
        aria-hidden="true"
        className="tape"
        style={{ ['--tape-color' as string]: 'rgb(247 198 49 / 0.85)' }}
      />
      {svg ? (
        <div
          role="img"
          aria-label={`QR Code para entrar na sala: ${url}`}
          className="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          // O SVG é gerado aqui mesmo pela biblioteca de QR Code, a partir do endereço da sala.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="aspect-square w-full" />
      )}
    </div>
  );
}
