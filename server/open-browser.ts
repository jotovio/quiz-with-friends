import { spawn } from 'node:child_process';

/** Abre o endereço no navegador padrão. Falhas são ignoradas: o endereço já está no terminal. */
export function openBrowser(url: string): void {
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url.replace(/&/g, '^&')]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];

  try {
    const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true });
    child.on('error', () => undefined);
    child.unref();
  } catch {
    // Sem navegador disponível (por exemplo, num servidor sem interface gráfica).
  }
}
