import os from 'node:os';

export interface LanAddress {
  interfaceName: string;
  address: string;
}

type InterfaceMap = NodeJS.Dict<os.NetworkInterfaceInfo[]>;

/** Adaptadores virtuais que nunca são a rede onde estão os celulares. */
const VIRTUAL_INTERFACE =
  /^(lo|docker|br-|veth|virbr|vboxnet|vmnet|tun|tap|wg|tailscale|zt|utun|anpi|awdl|llw)|virtualbox|vmware|hyper-v|vethernet|wsl|loopback|bluetooth/i;

const WIRELESS_INTERFACE = /^(wl|wlan|wi-?fi|wireless|en0$)|wi-?fi|wireless|wlan/i;
const WIRED_INTERFACE = /^(eth|en|eno|enp|ens)|ethernet/i;

export function isPrivateIPv4(address: string): boolean {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts as [number, number, number, number];
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

function interfaceRank(name: string): number {
  if (WIRELESS_INTERFACE.test(name)) return 0;
  if (WIRED_INTERFACE.test(name)) return 1;
  return 2;
}

function rangeRank(address: string): number {
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  return 2;
}

/**
 * Lista os IPv4 privados deste computador que provavelmente estão na mesma
 * rede dos celulares, do mais provável para o menos provável. Adaptadores de
 * Docker, VPN e máquinas virtuais ficam de fora.
 */
export function findLanAddresses(interfaces: InterfaceMap = os.networkInterfaces()): LanAddress[] {
  const found: LanAddress[] = [];

  for (const [interfaceName, entries] of Object.entries(interfaces)) {
    if (!entries || VIRTUAL_INTERFACE.test(interfaceName)) continue;
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal || !isPrivateIPv4(entry.address)) continue;
      found.push({ interfaceName, address: entry.address });
    }
  }

  return found.sort(
    (x, y) =>
      interfaceRank(x.interfaceName) - interfaceRank(y.interfaceName) ||
      rangeRank(x.address) - rangeRank(y.address),
  );
}

/**
 * Endereços completos para os jogadores. A variável de ambiente HOST_IP
 * força um IP específico, caso a detecção automática escolha a rede errada.
 */
export function buildLanUrls(port: number, forcedIp = process.env.HOST_IP): string[] {
  if (forcedIp) return [`http://${forcedIp}:${port}`];
  return findLanAddresses().map(({ address }) => `http://${address}:${port}`);
}
