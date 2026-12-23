import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const db = await readDb();
  const customers = db.users
    .filter((u) => u.role === 'customer')
    .map((u) => {
      const bookings = db.bookings.filter(
        (b) => b.userId === u.id || b.guestEmail.toLowerCase() === u.email.toLowerCase()
      );
      const orders = db.orders.filter((o) => o.userId === u.id);
      const totalSpend =
        bookings
          .filter((b) => !['cancelled', 'rejected'].includes(b.status))
          .reduce((sum, b) => sum + b.totalAmount, 0) +
        orders
          .filter((o) => !['Cancelled', 'Rejected'].includes(o.status))
          .reduce((sum, o) => sum + o.totalAmount, 0);

      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone || '—',
        isActive: u.isActive,
        createdAt: u.createdAt,
        bookingCount: bookings.length,
        orderCount: orders.length,
        totalSpend,
        recentBookings: bookings.slice(0, 5).map((b) => ({
          id: b.id,
          bookingReference: b.bookingReference,
          roomName: b.roomName,
          checkIn: b.checkIn,
          status: b.status,
          totalAmount: b.totalAmount,
        })),
        recentOrders: orders.slice(0, 5).map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          orderType: o.orderType,
          status: o.status,
          totalAmount: o.totalAmount,
        })),
      };
    });

  return NextResponse.json({ customers });
}
