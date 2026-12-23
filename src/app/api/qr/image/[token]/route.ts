import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { readDb } from '@/lib/db/store';
import { getQrBaseUrl } from '@/lib/network';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = await readDb();
  const qr = db.qrCodes.find((q) => q.token === token);
  if (!qr) {
    return NextResponse.json({ error: 'QR token not found' }, { status: 404 });
  }

  const origin = getQrBaseUrl(req);
  const targetUrl = `${origin}/qr/${encodeURIComponent(qr.token)}`;
  const download = req.nextUrl.searchParams.get('download') === '1';

  const pngBuffer = await QRCode.toBuffer(targetUrl, {
    type: 'png',
    width: 600,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#14261E',
      light: '#FDFBF7',
    },
  });

  const filename = `pushpak-${qr.targetType}-${qr.locationCode}.png`.replace(/[^a-zA-Z0-9._-]/g, '-');

  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'no-store',
      ...(download ? { 'Content-Disposition': `attachment; filename="${filename}"` } : {}),
    },
  });
}
