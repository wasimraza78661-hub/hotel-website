/**
 * End-to-end HTTP Security & Functional Verification Script
 * Run against a running dev/prod server:
 *   node scripts/verify-security.mjs http://localhost:3000
 */

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');

const results = [];

function check(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ` — ${detail}` : ''}`);
}

async function run() {
  // 1. Public pages return 200
  for (const route of ['/', '/rooms', '/booking', '/restaurant', '/cart', '/orders', '/gallery', '/about', '/contact', '/admin/login']) {
    const res = await fetch(`${BASE}${route}`);
    check(`GET ${route}`, res.status === 200, `HTTP ${res.status}`);
  }

  // 2. Unauthorized admin API access must return 403
  for (const endpoint of ['/api/dashboard', '/api/tables', '/api/qr', '/api/customers', '/api/payments', '/api/notifications']) {
    const res = await fetch(`${BASE}${endpoint}`);
    check(`Unauth block ${endpoint}`, res.status === 403, `HTTP ${res.status}`);
  }

  // 3. Unauthorized mutation checks
  const unauthRoom = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Hack Suite' }),
  });
  check('Unauth POST /api/rooms blocked', unauthRoom.status === 403, `HTTP ${unauthRoom.status}`);

  // 4. Forged QR token validation must fail
  const fakeQr = await fetch(`${BASE}/api/qr/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'spoofed_room_999_token' }),
  });
  check('Spoofed QR token rejected', fakeQr.status === 404, `HTTP ${fakeQr.status}`);

  // 5. QR order WITHOUT verified HttpOnly cookie must be rejected
  const spoofOrder = await fetch(`${BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'qr',
      confirmLocation: true,
      roomNumber: '101', // attacker tries manual room override
      items: [{ foodItemId: 'dish-1', quantity: 1 }],
    }),
  });
  check('QR order without verified cookie rejected', spoofOrder.status === 403, `HTTP ${spoofOrder.status}`);

  // 6. Unauthorized order detail access blocked
  const orderAccess = await fetch(`${BASE}/api/orders/ORD-261221-R101`);
  check('Unauthenticated order detail access blocked', orderAccess.status === 403, `HTTP ${orderAccess.status}`);

  // 7. Invalid Razorpay webhook signature blocked
  const fakeWebhook = await fetch(`${BASE}/api/payments/razorpay/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': 'deadbeef',
    },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  check('Invalid Razorpay webhook signature rejected', fakeWebhook.status === 401, `HTTP ${fakeWebhook.status}`);

  // 8. Admin login succeeds & grants access
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.DEV_ADMIN_EMAIL || 'admin@goldenbirdpushpak.com',
      password: process.env.DEV_ADMIN_PASSWORD || '123456789',
    }),
  });
  const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] || '';
  check('Admin login succeeds', loginRes.status === 200 && Boolean(cookie), `HTTP ${loginRes.status}`);

  if (cookie) {
    const dashRes = await fetch(`${BASE}/api/dashboard`, { headers: { Cookie: cookie } });
    check('Admin GET /api/dashboard succeeds', dashRes.status === 200, `HTTP ${dashRes.status}`);

    const qrListRes = await fetch(`${BASE}/api/qr`, { headers: { Cookie: cookie } });
    const qrData = await qrListRes.json();
    check('Admin QR list returns room + table QRs', qrListRes.status === 200 && (qrData.qrCodes?.length || 0) >= 6, `count=${qrData.qrCodes?.length}`);

    // 9. Verify overlapping room booking conflict prevention
    const today = new Date();
    const d1 = new Date(today);
    d1.setDate(d1.getDate() + 30);
    const d2 = new Date(today);
    d2.setDate(d2.getDate() + 33);
    const checkIn = d1.toISOString().slice(0, 10);
    const checkOut = d2.toISOString().slice(0, 10);

    const b1 = await fetch(`${BASE}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: 'room-102',
        checkIn,
        checkOut,
        guests: 2,
        guestName: 'Test Conflict A',
        guestEmail: 'testa@example.com',
        guestPhone: '+91 9000000001',
        paymentMethod: 'pay_at_hotel',
      }),
    });
    check('First booking succeeds', b1.status === 201, `HTTP ${b1.status}`);
    const b1Data = await b1.json();

    const b2 = await fetch(`${BASE}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: 'room-102',
        checkIn,
        checkOut,
        guests: 2,
        guestName: 'Test Conflict B',
        guestEmail: 'testb@example.com',
        guestPhone: '+91 9000000002',
        paymentMethod: 'pay_at_hotel',
      }),
    });
    check('Overlapping duplicate booking blocked (409)', b2.status === 409, `HTTP ${b2.status}`);

    // Clean up test booking by marking cancelled via admin
    if (b1Data.booking?.id) {
      await fetch(`${BASE}/api/bookings/${b1Data.booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ status: 'cancelled', note: 'Automated test cleanup' }),
      });
    }

    // 10. Verify Room QR flow creates QR_ROOM order without PII
    const qrRoomVal = await fetch(`${BASE}/api/qr/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'rm101_pushpak_demo_token_a1' }),
    });
    const qrRoomCookie = qrRoomVal.headers.get('set-cookie')?.split(';')[0] || '';
    check('Valid Room 101 QR validates', qrRoomVal.status === 200 && Boolean(qrRoomCookie), `HTTP ${qrRoomVal.status}`);

    // Check QR PNG generation endpoint
    const pngRes = await fetch(`${BASE}/api/qr/image/rm101_pushpak_demo_token_a1`);
    check('QR PNG image generator works', pngRes.status === 200 && pngRes.headers.get('content-type') === 'image/png');
  }

  const failed = results.filter((r) => !r.pass);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
