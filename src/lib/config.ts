export const BRAND = {
  name: 'Golden Bird Hotel Pushpak',
  shortName: 'Golden Bird',
  tagline: 'Pushpak Heritage & Fine Dining',
  description:
    'A sanctuary of warm Indian hospitality, serene luxury suites, and heritage culinary craft.',
  phone: '+91 294 248 9000',
  email: 'reservations@goldenbirdpushpak.com',
  address: 'Pushpak Heritage Enclave, Lakefront Boulevard, Udaipur, Rajasthan 313001',
  hours: {
    checkIn: '2:00 PM',
    checkOut: '12:00 PM',
    restaurant: '7:00 AM – 11:30 PM Daily',
  },
  social: {
    instagram: 'https://instagram.com',
    facebook: 'https://facebook.com',
    twitter: 'https://x.com',
  },
} as const;

export const SERVER_CONFIG = {
  get siteUrl() {
    return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  },
  get hasFirebase() {
    const hasServiceJson = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    const hasSeparate = Boolean(
      (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY
    );
    return hasServiceJson || hasSeparate;
  },
  get hasSupabase() {
    return Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  },
  get hasRazorpay() {
    return Boolean(
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET
    );
  },
  get isDemoMode() {
    if (this.hasFirebase || this.hasSupabase) {
      return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
    }
    return true;
  },
};

export const COOKIE_NAMES = {
  session: 'gbhp_session',
  qrContext: 'gbhp_qr_ctx',
  orderTokens: 'gbhp_order_tokens',
} as const;

export const ORDER_STATUS_SEQUENCE = [
  'New',
  'Accepted',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Delivered',
] as const;

export const ALLOWED_ORDER_TRANSITIONS: Record<string, string[]> = {
  New: ['Accepted', 'Rejected', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready', 'Cancelled'],
  Ready: ['Out for Delivery', 'Delivered'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Cancelled: [],
  Rejected: [],
};
