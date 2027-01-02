import { isIP } from 'node:net';

const IPV4_IN_IPV6 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;
const HEXTETS = 8;
const NETWORK_HEXTETS = 4;

/**
 * The address whose failures are counted together. One IPv6 customer owns a whole /64 and
 * can change address at will, so those count as one; IPv4 addresses count one by one.
 */
export function networkOf(ipAddress: string): string {
  const mapped = IPV4_IN_IPV6.exec(ipAddress);
  if (mapped?.[1]) return mapped[1];
  const [address = ''] = ipAddress.split('%');
  if (isIP(address) !== 6 || address.includes('.')) return ipAddress;

  const [head = '', tail] = address.split('::');
  const leading = head === '' ? [] : head.split(':');
  const trailing = tail === undefined || tail === '' ? [] : tail.split(':');
  const zeros = Array<string>(HEXTETS - leading.length - trailing.length).fill('0');
  return [...leading, ...zeros, ...trailing]
    .slice(0, NETWORK_HEXTETS)
    .map((hextet) => Number.parseInt(hextet, 16).toString(16))
    .join(':')
    .concat('::/64');
}
