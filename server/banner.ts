import QRCode from 'qrcode';
import { APP_NAME } from '../shared/config';

interface BannerOptions {
  localUrl: string;
  lanUrls: string[];
  dev: boolean;
}

/** Mostra no terminal onde o jogo está e um QR Code para os celulares. */
export async function printBanner({ localUrl, lanUrls, dev }: BannerOptions): Promise<void> {
  const lines = [
    '',
    `  ${APP_NAME} está no ar${dev ? ' (modo de desenvolvimento)' : ''}!`,
    '',
    `  Neste computador:  ${localUrl}`,
  ];

  const [mainUrl, ...otherUrls] = lanUrls;

  if (mainUrl) {
    lines.push(`  Na rede local:     ${mainUrl}`);
    for (const url of otherUrls) lines.push(`  Outras redes:      ${url}`);
    lines.push('', '  Os amigos podem escanear este QR Code (mesmo Wi-Fi):', '');
    console.log(lines.join('\n'));
    console.log(await QRCode.toString(mainUrl, { type: 'terminal', small: true }));
  } else {
    lines.push(
      '',
      '  Não encontrei uma rede local. Verifique se o computador está conectado ao Wi-Fi.',
      '',
    );
    console.log(lines.join('\n'));
  }

  console.log('  Para encerrar, pressione Ctrl+C.\n');
}
