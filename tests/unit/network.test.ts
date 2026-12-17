import type os from 'node:os';
import { describe, expect, it } from 'vitest';
import { buildLanUrls, findLanAddresses, isPrivateIPv4 } from '../../server/network';

function ipv4(address: string, internal = false): os.NetworkInterfaceInfo {
  return {
    address,
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '00:00:00:00:00:00',
    internal,
    cidr: `${address}/24`,
  };
}

function ipv6(address: string): os.NetworkInterfaceInfo {
  return {
    address,
    netmask: 'ffff:ffff:ffff:ffff::',
    family: 'IPv6',
    mac: '00:00:00:00:00:00',
    internal: false,
    cidr: `${address}/64`,
    scopeid: 0,
  };
}

describe('isPrivateIPv4', () => {
  it.each(['192.168.0.15', '10.0.0.4', '172.16.5.1', '172.31.255.254'])('aceita %s', (ip) => {
    expect(isPrivateIPv4(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '172.32.0.1', '169.254.10.2', '127.0.0.1', '192.168.0', 'abc'])(
    'recusa %s',
    (ip) => {
      expect(isPrivateIPv4(ip)).toBe(false);
    },
  );
});

describe('findLanAddresses', () => {
  it('ignora loopback, Docker, máquinas virtuais, VPN e IPv6', () => {
    const result = findLanAddresses({
      lo: [ipv4('127.0.0.1', true)],
      docker0: [ipv4('172.17.0.1')],
      'br-1a2b3c': [ipv4('172.18.0.1')],
      'vEthernet (WSL)': [ipv4('172.20.0.1')],
      'VirtualBox Host-Only Network': [ipv4('192.168.56.1')],
      tailscale0: [ipv4('10.8.0.2')],
      wlp2s0: [ipv4('192.168.0.15'), ipv6('fe80::1')],
    });

    expect(result).toEqual([{ interfaceName: 'wlp2s0', address: '192.168.0.15' }]);
  });

  it('prefere o Wi-Fi ao cabo, e o cabo a outros adaptadores', () => {
    const result = findLanAddresses({
      'Conexão Local* 2': [ipv4('10.1.1.5')],
      Ethernet: [ipv4('10.0.0.20')],
      'Wi-Fi': [ipv4('192.168.1.40')],
    });

    expect(result.map((entry) => entry.interfaceName)).toEqual([
      'Wi-Fi',
      'Ethernet',
      'Conexão Local* 2',
    ]);
  });

  it('retorna vazio quando não há rede local', () => {
    expect(findLanAddresses({ lo: [ipv4('127.0.0.1', true)] })).toEqual([]);
  });
});

describe('buildLanUrls', () => {
  it('usa o IP forçado quando informado', () => {
    expect(buildLanUrls(3000, '192.168.0.99')).toEqual(['http://192.168.0.99:3000']);
  });
});
