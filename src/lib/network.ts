import os from 'os';
import type { NextRequest } from 'next/server';

function getLocalLanIp(): string | null {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];

  for (const name of Object.keys(nets)) {
    const entries = nets[name];
    if (!entries) continue;
    for (const net of entries) {
      if (net.family !== 'IPv4' || net.internal) continue;
      if (net.address.startsWith('169.254.')) continue; // skip link-local
      // Prefer typical Wi-Fi / LAN ranges (192.168.x.x, 10.x.x.x)
      if (net.address.startsWith('192.168.') || net.address.startsWith('10.')) {
        return net.address;
      }
      candidates.push(net.address);
    }
  }
  return candidates[0] ?? null;
}

/**
 * Resolves a phone-scannable base URL for QR codes.
 * - In production with NEXT_PUBLIC_SITE_URL set to a real domain, uses that URL.
 * - In local dev when accessed via localhost/127.0.0.1, automatically swaps in the
 *   host PC's Wi-Fi LAN IPv4 address (e.g. http://192.168.31.241:3000) so mobile
 *   phones on the same Wi-Fi don't hit "This site can't be reached".
 */
export function getQrBaseUrl(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');
  if (
    configured &&
    !configured.includes('localhost') &&
    !configured.includes('127.0.0.1')
  ) {
    return configured;
  }

  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto');
  const hostHeader = forwardedHost || req.headers.get('host') || req.nextUrl.host;
  const proto = forwardedProto || req.nextUrl.protocol.replace(/:$/, '') || 'http';

  const isLocalHost =
    hostHeader.startsWith('localhost') || hostHeader.startsWith('127.0.0.1');

  if (isLocalHost) {
    const lanIp = getLocalLanIp();
    if (lanIp) {
      const portMatch = hostHeader.match(/:(\d+)$/);
      const port = portMatch ? `:${portMatch[1]}` : '';
      return `http://${lanIp}${port}`;
    }
  }

  return `${proto}://${hostHeader}`;
}
