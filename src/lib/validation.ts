import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(20).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const roomSchema = z.object({
  roomNumber: z.string().trim().min(1, 'Room number is required').max(20),
  name: z.string().trim().min(3, 'Room name is required').max(120),
  category: z.enum(['Deluxe', 'Superior', 'Executive', 'Suite', 'Royal Suite', 'Family']),
  shortDescription: z.string().trim().min(10).max(240),
  description: z.string().trim().min(20).max(3000),
  pricePerNight: z.coerce.number().positive('Price must be positive').max(500000),
  maxOccupancy: z.coerce.number().int().min(1).max(16),
  bedType: z.string().trim().min(2).max(80),
  sizeSqft: z.coerce.number().int().min(100).max(10000),
  floor: z.coerce.number().int().min(0).max(100),
  viewType: z.string().trim().max(100).default('Garden View'),
  amenities: z.array(z.string().trim().min(1)).default([]),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1),
        altText: z.string().trim().default(''),
        isPrimary: z.boolean().default(false),
      })
    )
    .default([]),
});

export const bookingCreateSchema = z.object({
  roomId: z.string().min(1, 'Please select a room'),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid check-in date'),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid check-out date'),
  guests: z.coerce.number().int().min(1, 'At least 1 guest required').max(16),
  guestName: z.string().trim().min(2, 'Full name is required').max(120),
  guestEmail: z.string().email('Enter a valid email address'),
  guestPhone: z.string().trim().min(8, 'Enter a valid phone number').max(20),
  couponCode: z.string().trim().max(40).optional().nullable(),
  specialRequests: z.string().trim().max(600).optional().nullable(),
  paymentMethod: z.enum(['pay_at_hotel', 'razorpay']).default('pay_at_hotel'),
});

export const tableSchema = z.object({
  tableNumber: z.string().trim().min(1, 'Table number is required').max(20),
  name: z.string().trim().min(2, 'Table name is required').max(100),
  capacity: z.coerce.number().int().min(1).max(30),
  section: z.string().trim().min(2).max(80),
  isActive: z.boolean().default(true),
});

export const foodItemSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  name: z.string().trim().min(2, 'Dish name is required').max(120),
  shortDescription: z.string().trim().min(6).max(240),
  description: z.string().trim().min(12).max(2000),
  price: z.coerce.number().positive('Price must be positive').max(100000),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isPopular: z.boolean().default(false),
  isRecommended: z.boolean().default(false),
  spiceLevel: z.enum(['mild', 'medium', 'spicy']).default('medium'),
  preparationTimeMins: z.coerce.number().int().min(5).max(180).default(20),
  calories: z.coerce.number().int().min(0).max(5000).optional().nullable(),
  allergens: z.array(z.string().trim().min(1)).default([]),
  ingredients: z.array(z.string().trim().min(1)).default([]),
  imageUrl: z.string().trim().min(1).optional(),
});

export const orderItemInputSchema = z.object({
  foodItemId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(50),
});

export const orderCreateSchema = z.object({
  mode: z.enum(['qr', 'delivery']),
  items: z.array(orderItemInputSchema).min(1, 'Your cart is empty'),
  couponCode: z.string().trim().max(40).optional().nullable(),
  paymentMethod: z.enum(['cash', 'razorpay']).default('cash'),
  notes: z.string().trim().max(400).optional().nullable(),
  // QR confirmation only (NEVER trusted as an ID source; checked against HttpOnly verified QR cookie)
  confirmLocation: z.boolean().optional(),
  // Delivery fields (REQUIRED only when mode === 'delivery')
  customerName: z.string().trim().max(120).optional(),
  customerPhone: z.string().trim().max(20).optional(),
  deliveryAddress: z.string().trim().max(500).optional(),
  deliveryInstructions: z.string().trim().max(400).optional(),
});

export const orderStatusPatchSchema = z.object({
  status: z.enum([
    'New',
    'Accepted',
    'Preparing',
    'Ready',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Rejected',
  ]),
  note: z.string().trim().max(300).optional(),
  expectedVersion: z.number().int().optional(),
});

export const bookingStatusPatchSchema = z.object({
  status: z.enum([
    'pending',
    'confirmed',
    'checked_in',
    'checked_out',
    'cancellation_requested',
    'cancelled',
    'rejected',
  ]),
  note: z.string().trim().max(300).optional(),
});

export const gallerySchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(['Hotel', 'Rooms', 'Dining', 'Pool & Spa', 'Events']),
  url: z.string().trim().min(1),
  altText: z.string().trim().max(200).default(''),
  isFeatured: z.boolean().default(false),
});

export const couponValidateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.coerce.number().nonnegative(),
  scope: z.enum(['food', 'room']),
});
