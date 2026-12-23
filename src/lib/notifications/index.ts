import { generateId } from '@/lib/security';
import type { NotificationItem } from '@/types';
import { appendNotification } from '@/lib/db/store';
import { emitEvent } from '@/lib/db/events';

interface DispatchParams {
  recipientUserId?: string | null;
  isAdminAlert?: boolean;
  type:
    | 'booking_created'
    | 'booking_status'
    | 'order_created'
    | 'order_status'
    | 'payment_update';
  title: string;
  message: string;
  entityType?: 'order' | 'booking' | 'payment';
  entityId?: string;
  email?: string;
}

export async function dispatchNotification(params: DispatchParams): Promise<NotificationItem> {
  const hasResend = Boolean(process.env.RESEND_API_KEY && params.email);
  const item: NotificationItem = {
    id: generateId(),
    recipientUserId: params.recipientUserId ?? null,
    isAdminAlert: Boolean(params.isAdminAlert),
    type: params.type,
    title: params.title,
    message: params.message,
    entityType: params.entityType ?? null,
    entityId: params.entityId ?? null,
    isRead: false,
    channel: hasResend ? 'email' : 'in_app',
    deliveryStatus: hasResend ? 'sending' : 'delivered_in_app',
    createdAt: new Date().toISOString(),
  };

  if (hasResend && params.email) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_FROM_EMAIL || 'reservations@goldenbirdpushpak.com',
          to: [params.email],
          subject: params.title,
          text: params.message,
        }),
      });
      item.deliveryStatus = res.ok ? 'sent_email' : `email_failed_${res.status}`;
    } catch {
      item.deliveryStatus = 'email_error';
    }
  }

  await appendNotification(item);
  emitEvent({ type: 'notification', payload: item });
  return item;
}
