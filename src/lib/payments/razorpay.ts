import { verifyHmacSha256 } from '@/lib/security';
import { SERVER_CONFIG } from '@/lib/config';

export interface RazorpayOrderResult {
  configured: boolean;
  orderId?: string;
  amountPaise?: number;
  currency?: string;
  keyId?: string;
  message?: string;
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!SERVER_CONFIG.hasRazorpay || !keyId || !keySecret) {
    return {
      configured: false,
      message:
        'Razorpay sandbox/live keys are not configured. Set NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local to enable online payments.',
    };
  }

  const amountPaise = Math.round(params.amountInr * 100);
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: params.receipt.slice(0, 40),
      notes: params.notes ?? {},
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay order creation failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { id: string; amount: number; currency: string };
  return {
    configured: true,
    orderId: data.id,
    amountPaise: data.amount,
    currency: data.currency,
    keyId,
  };
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  return verifyHmacSha256(payload, params.razorpaySignature, secret);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return false;
  return verifyHmacSha256(rawBody, signature, webhookSecret);
}
