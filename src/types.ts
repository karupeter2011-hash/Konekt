import type { Timestamp } from 'firebase/firestore';

export type ServiceGroup = 'mobility' | 'stays' | 'market' | 'care' | 'lifestyle';
export type AvailabilityStatus = 'available' | 'busy' | 'offline';
export type PaymentCodeType = 'momo' | 'airtel' | 'atm' | 'cash' | 'card' | 'custom';
export type PaymentStatus = 'unpaid' | 'awaiting_verification' | 'paid' | 'refunded';
export type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

export interface AppConfig {
  appName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  regionLabel: string;
  currencyCode: string;
  supportPhone: string;
  supportWhatsapp: string;
  emergencyHotline: string;
  announcement: string;
  footerText: string;
  updatedAt?: Timestamp;
}

export interface ServiceCategory {
  id: string;
  name: string;
  localSubtitle: string;
  description: string;
  iconKey: string;
  groupKey: ServiceGroup;
  startingPriceLabel: string;
  sortOrder: number;
  isEmergency: boolean;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface PaymentMethod {
  id: string;
  name: string;
  codeType: PaymentCodeType;
  merchantCode: string;
  accountName: string;
  ussdHint: string;
  instructions: string;
  sortOrder: number;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface Provider {
  id: string;
  ownerId: string;
  businessName: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  primaryServiceId: string;
  serviceIds: string[];
  location: string;
  availability: AvailabilityStatus;
  workingHours: string;
  priceLabel: string;
  bio: string;
  verified: boolean;
  featured: boolean;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProviderPrivate {
  id: string;
  ownerId: string;
  email: string;
  idReference: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Booking {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  providerId: string;
  providerOwnerId: string;
  providerName: string;
  serviceId: string;
  serviceName: string;
  pickupLocation: string;
  scheduledFor: string;
  notes: string;
  amountEstimate: string;
  paymentMethodId: string;
  paymentMethodName: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminRecord {
  id: string;
  email: string;
  label: string;
  addedBy: string;
  createdAt?: Timestamp;
}

export type AppView = 'discover' | 'bookings' | 'provider' | 'developer';

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function slugifyId(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function formatPhoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function formatWhatsAppHref(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
