export type UserRole = 'customer' | 'staff' | 'admin' | 'super_admin';

export type RoomCategory =
  | 'Deluxe'
  | 'Superior'
  | 'Executive'
  | 'Suite'
  | 'Royal Suite'
  | 'Family';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancellation_requested'
  | 'cancelled'
  | 'rejected';

export type OrderType = 'QR_ROOM' | 'QR_TABLE' | 'DELIVERY';

export type OrderStatus =
  | 'New'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Rejected';

export type PaymentStatus =
  | 'pending'
  | 'authorized'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'cash_on_delivery'
  | 'pay_at_hotel';

export type PaymentMethod = 'razorpay' | 'cash' | 'pay_at_hotel' | 'card_at_desk';

export type QrTargetType = 'room' | 'table';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface RoomImage {
  id: string;
  roomId: string;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface Room {
  id: string;
  slug: string;
  roomNumber: string;
  name: string;
  category: RoomCategory;
  shortDescription: string;
  description: string;
  pricePerNight: number;
  maxOccupancy: number;
  bedType: string;
  sizeSqft: number;
  floor: number;
  amenities: string[];
  isAvailable: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  viewType: string;
  rating: number;
  reviewCount: number;
  images: RoomImage[];
  createdAt: string;
  updatedAt: string;
}

export interface RoomBooking {
  id: string;
  bookingReference: string;
  roomId: string;
  roomName: string;
  roomNumber: string;
  roomImage?: string;
  userId?: string | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  pricePerNight: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  specialRequests?: string | null;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  cancellationReason?: string | null;
  accessTokenHash?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantTable {
  id: string;
  tableNumber: string;
  name: string;
  capacity: number;
  section: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QrCodeRecord {
  id: string;
  token: string;
  targetType: QrTargetType;
  roomId?: string | null;
  tableId?: string | null;
  label: string;
  locationCode: string; // e.g., "101" or "T-01"
  isActive: boolean;
  scanCount: number;
  lastScannedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VerifiedQrSession {
  qrCodeId: string;
  targetType: QrTargetType;
  locationCode: string;
  label: string;
  roomId?: string | null;
  tableId?: string | null;
  verifiedAt: string;
}

export interface FoodCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FoodImage {
  id: string;
  foodItemId: string;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface FoodItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  isPopular: boolean;
  isRecommended: boolean;
  spiceLevel: 'mild' | 'medium' | 'spicy';
  preparationTimeMins: number;
  calories?: number;
  allergens: string[];
  ingredients: string[];
  rating: number;
  reviewCount: number;
  images: FoodImage[];
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  appliesTo: 'all' | 'room' | 'food';
  usageLimit?: number | null;
  usageCount: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export interface OrderItem {
  id: string;
  orderId: string;
  foodItemId: string;
  name: string;
  imageUrl?: string;
  isVeg: boolean;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  status: OrderStatus;
  userId?: string | null;
  qrCodeId?: string | null;
  roomId?: string | null;
  roomNumber?: string | null;
  tableId?: string | null;
  tableNumber?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  deliveryInstructions?: string | null;
  items: OrderItem[];
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  accessTokenHash: string;
  notes?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryEntry {
  id: string;
  entityType: 'order' | 'booking' | 'payment';
  entityId: string;
  fromStatus?: string | null;
  toStatus: string;
  changedBy?: string | null;
  changedByName: string;
  note?: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  entityType: 'order' | 'booking';
  entityId: string;
  referenceNumber: string;
  provider: 'razorpay' | 'cash' | 'pay_at_hotel';
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  providerSignature?: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  refundAmount: number;
  refundReference?: string | null;
  failureReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  userId?: string | null;
  guestName: string;
  guestTitle: string;
  rating: number;
  comment: string;
  targetType: 'hotel' | 'room' | 'food';
  targetId?: string | null;
  isPublished: boolean;
  createdAt: string;
}

export interface GalleryImage {
  id: string;
  title: string;
  category: 'Hotel' | 'Rooms' | 'Dining' | 'Pool & Spa' | 'Events';
  url: string;
  altText: string;
  sortOrder: number;
  isFeatured: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientUserId?: string | null;
  isAdminAlert: boolean;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  channel: 'in_app' | 'email' | 'sms';
  deliveryStatus: string;
  createdAt: string;
}

export interface HotelSettings {
  hotelName: string;
  taxRateRooms: number;
  taxRateFood: number;
  serviceChargePercent: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  cashPaymentEnabled: boolean;
  onlinePaymentEnabled: boolean;
  updatedAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  rooms: Room[];
  bookings: RoomBooking[];
  tables: RestaurantTable[];
  qrCodes: QrCodeRecord[];
  categories: FoodCategory[];
  foodItems: FoodItem[];
  coupons: Coupon[];
  orders: Order[];
  statusHistory: StatusHistoryEntry[];
  payments: PaymentRecord[];
  reviews: Review[];
  gallery: GalleryImage[];
  notifications: NotificationItem[];
  settings: HotelSettings;
}

export interface CartItem {
  foodItemId: string;
  slug: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  imageUrl?: string;
}
