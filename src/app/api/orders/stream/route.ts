import { NextRequest } from 'next/server';
import { subscribeEvents } from '@/lib/db/events';
import { getOrderAccessTokens, getSession, isAdminRole } from '@/lib/auth';
import { readDb } from '@/lib/db/store';
import { verifyTokenHash } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get('orderNumber');
  const session = await getSession();
  const isAdmin = Boolean(session && isAdminRole(session.role));

  if (!isAdmin && !orderNumber) {
    return new Response('Unauthorized', { status: 403 });
  }

  if (!isAdmin && orderNumber) {
    const db = await readDb();
    const order = db.orders.find((o) => o.orderNumber === orderNumber);
    if (!order) return new Response('Not Found', { status: 404 });
    const tokens = await getOrderAccessTokens();
    const candidate = req.nextUrl.searchParams.get('token') || tokens[orderNumber];
    const isOwner = session && order.userId === session.userId;
    const hasToken = candidate && verifyTokenHash(candidate, order.accessTokenHash);
    if (!isOwner && !hasToken) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // Stream closed
        }
      };

      // Instruct browser EventSource to reconnect cleanly after graceful close
      try {
        controller.enqueue(encoder.encode(`retry: 10000\n\n`));
      } catch {
        // Ignore
      }
      send({ type: 'connected', ts: Date.now() });

      const unsub = subscribeEvents((event) => {
        if (isAdmin) {
          send(event);
        } else if (
          event.type === 'order_updated' &&
          event.payload.orderNumber === orderNumber
        ) {
          send(event);
        }
      });

      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: keep-alive\n\n`));
        } catch {
          // Ignore closed stream
        }
      }, 15000);

      // Gracefully close before Vercel serverless timeout (avoids 300s errors)
      const autoClose = setTimeout(() => {
        if (closed) return;
        closed = true;
        cleanup?.();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }, 25000);

      cleanup = () => {
        closed = true;
        clearInterval(heartbeat);
        clearTimeout(autoClose);
        unsub();
      };
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
