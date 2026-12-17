import os from 'node:os';
import type { IncomingHttpHeaders } from 'node:http';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function stripIpv6Prefix(address: string): string {
  return address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address;
}

/** Todos os IPs deste computador, em todas as placas de rede. */
function ownAddresses(): Set<string> {
  const addresses = new Set<string>();
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) addresses.add(stripIpv6Prefix(entry.address));
  }
  return addresses;
}

/**
 * Descobre de onde veio a conexão. Em desenvolvimento, as conexões passam pelo
 * proxy do Vite, então o endereço real vem no cabeçalho X-Forwarded-For.
 */
export function clientAddress(
  address: string,
  headers: IncomingHttpHeaders,
  trustProxy: boolean,
): string {
  const forwarded = headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return trustProxy && first ? first : address;
}

/** A conexão vem deste mesmo computador (pelo localhost ou por um dos IPs dele)? */
export function isLocalAddress(address: string, own: Set<string> = ownAddresses()): boolean {
  if (LOOPBACK.has(address)) return true;
  return own.has(stripIpv6Prefix(address));
}
