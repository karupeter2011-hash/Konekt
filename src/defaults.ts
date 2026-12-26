import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { AppConfig, PaymentMethod, ServiceCategory } from './types';

export const APP_IMAGES = {
  hero: `${import.meta.env.BASE_URL}src/assets/images/hero_kampala_mobility_1798315941832.jpg`,
  mobility: `${import.meta.env.BASE_URL}src/assets/images/cat_boda_transport_1798315943732.jpg`,
  market: `${import.meta.env.BASE_URL}src/assets/images/cat_market_katale_1798315942281.jpg`,
  stays: `${import.meta.env.BASE_URL}src/assets/images/cat_stays_airbnb_1798315942631.jpg`,
  care: `${import.meta.env.BASE_URL}src/assets/images/cat_mobile_care_1798315943492.jpg`,
  icon: `${import.meta.env.BASE_URL}src/assets/images/app_icon_konekt_1798315942560.jpg`,
} as const;

export const DEFAULT_APP_CONFIG: AppConfig = {
  appName: 'Konekt',
  tagline: 'Rides, stays, market errands, repairs, and emergency care in one place.',
  heroTitle: 'Trusted local services, one tap away.',
  heroSubtitle:
    'Book boda rides, car rides, airport pickups, hotels, Airbnb stays, mu katale vendors, sightseeing, mobile mechanics, medical attendants, boutiques, shopping, and rentals. Pay smoothly with MoMo Pay, Airtel Money, or ATM.',
  regionLabel: 'Kampala & Beyond',
  currencyCode: 'UGX',
  supportPhone: '+256 700 000 000',
  supportWhatsapp: '+256 700 000 000',
  emergencyHotline: '+256 700 911 911',
  announcement: '',
  footerText: 'Konekt Services — Install on your phone for quick offline access.',
};

export const DEFAULT_SERVICES: ServiceCategory[] = [
  {
    id: 'boda-rides',
    name: 'Boda Rides',
    localSubtitle: 'Fast city & neighborhood trips',
    description: 'Reliable motorcycle taxi riders with helmets for quick commutes, parcels, and short errands.',
    iconKey: 'bike',
    groupKey: 'mobility',
    startingPriceLabel: 'From UGX 3,000',
    sortOrder: 1,
    isEmergency: false,
    active: true,
  },
  {
    id: 'car-rides',
    name: 'Car Rides',
    localSubtitle: 'Private town sedans & vans',
    description: 'Comfortable private car rides across town, meetings, family visits, and late-night pickups.',
    iconKey: 'car',
    groupKey: 'mobility',
    startingPriceLabel: 'From UGX 15,000',
    sortOrder: 2,
    isEmergency: false,
    active: true,
  },
  {
    id: 'airport-pickups',
    name: 'Airport Pickups',
    localSubtitle: 'Entebbe transfers & drop-offs',
    description: 'Scheduled arrivals and departures with flight tracking and meet-and-greet drivers.',
    iconKey: 'plane',
    groupKey: 'mobility',
    startingPriceLabel: 'From UGX 80,000',
    sortOrder: 3,
    isEmergency: false,
    active: true,
  },
  {
    id: 'hotel-booking',
    name: 'Hotel Booking',
    localSubtitle: 'Business & leisure rooms',
    description: 'Connect directly with vetted hotels for nightly rooms, conference stays, and group bookings.',
    iconKey: 'building',
    groupKey: 'stays',
    startingPriceLabel: 'From UGX 95,000 / night',
    sortOrder: 4,
    isEmergency: false,
    active: true,
  },
  {
    id: 'market-vending',
    name: 'Market Vending',
    localSubtitle: 'Mu Katale fresh produce',
    description: 'Order matooke, mangoes, greens, spices, and household staples straight from local market vendors.',
    iconKey: 'basket',
    groupKey: 'market',
    startingPriceLabel: 'Market price + delivery',
    sortOrder: 5,
    isEmergency: false,
    active: true,
  },
  {
    id: 'airbnb',
    name: 'Airbnb',
    localSubtitle: 'Furnished homes & apartments',
    description: 'Short-let apartments, studios, and family villas with kitchenettes, Wi-Fi, and flexible check-in.',
    iconKey: 'home',
    groupKey: 'stays',
    startingPriceLabel: 'From UGX 120,000 / night',
    sortOrder: 6,
    isEmergency: false,
    active: true,
  },
  {
    id: 'sightseeing',
    name: 'Sightseeing',
    localSubtitle: 'Local guides & day tours',
    description: 'City cultural walks, heritage sites, lakeside excursions, and custom weekend road trips.',
    iconKey: 'compass',
    groupKey: 'lifestyle',
    startingPriceLabel: 'From UGX 60,000 / tour',
    sortOrder: 7,
    isEmergency: false,
    active: true,
  },
  {
    id: 'mobile-mechanic',
    name: 'Mobile Mechanic',
    localSubtitle: 'Roadside repair & servicing',
    description: 'Skilled technicians dispatched to your home, office, or roadside for jump-starts, tires, and diagnostics.',
    iconKey: 'wrench',
    groupKey: 'care',
    startingPriceLabel: 'Callout from UGX 30,000',
    sortOrder: 8,
    isEmergency: false,
    active: true,
  },
  {
    id: 'medical-emergencies',
    name: 'Medical Emergencies',
    localSubtitle: 'Urgent attendants & responders',
    description: 'Fast contact with trained emergency medical attendants, first-aid nurses, and ambulance dispatch.',
    iconKey: 'ambulance',
    groupKey: 'care',
    startingPriceLabel: 'Urgent dispatch',
    sortOrder: 9,
    isEmergency: true,
    active: true,
  },
  {
    id: 'mobile-boutique',
    name: 'Mobile Boutique',
    localSubtitle: 'Doorstep fashion & tailoring',
    description: 'Browse curated clothing, shoes, fabrics, and accessories brought straight to your doorstep.',
    iconKey: 'shirt',
    groupKey: 'lifestyle',
    startingPriceLabel: 'Browse & order',
    sortOrder: 10,
    isEmergency: false,
    active: true,
  },
  {
    id: 'mobile-shopping',
    name: 'Mobile Shopping',
    localSubtitle: 'Supermarket & personal shoppers',
    description: 'Send a shopping list for groceries, pharmacy items, or electronics and get doorstep delivery.',
    iconKey: 'shopping-bag',
    groupKey: 'market',
    startingPriceLabel: 'Errand from UGX 10,000',
    sortOrder: 11,
    isEmergency: false,
    active: true,
  },
  {
    id: 'rentals',
    name: 'Rentals',
    localSubtitle: 'Cars, houses, tents & gear',
    description: 'Find self-drive cars, apartments, event tents, chairs, sound systems, and equipment for rent.',
    iconKey: 'key',
    groupKey: 'stays',
    startingPriceLabel: 'Daily & monthly rates',
    sortOrder: 12,
    isEmergency: false,
    active: true,
  },
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'momo-pay',
    name: 'MoMo Pay',
    codeType: 'momo',
    merchantCode: 'EDIT-IN-DEV-PANEL',
    accountName: 'Konekt Services (MTN MoMo)',
    ussdHint: 'Dial *165*3# and enter merchant code',
    instructions:
      'Open MTN MoMo or dial *165*3#, enter the merchant code above, enter the agreed amount, confirm with PIN, and paste your Transaction ID below.',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'airtel-money',
    name: 'Airtel Money',
    codeType: 'airtel',
    merchantCode: 'EDIT-IN-DEV-PANEL',
    accountName: 'Konekt Services (Airtel Pay)',
    ussdHint: 'Dial *185*9# and enter merchant ID',
    instructions:
      'Dial *185*9# on Airtel, choose Pay Merchant, enter the merchant ID above and exact amount, approve with PIN, then share the reference ID below.',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'atm',
    name: 'ATM Deposit / Bank',
    codeType: 'atm',
    merchantCode: 'EDIT-ACCOUNT-NUMBER',
    accountName: 'Konekt Services Bank Account',
    ussdHint: 'Use cardless ATM deposit or bank transfer',
    instructions:
      'Deposit or transfer via your nearest ATM or banking app using the account number above. Keep the slip reference and enter it when confirming your booking.',
    sortOrder: 3,
    active: true,
  },
];

export async function seedDefaultCatalog(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const ts = serverTimestamp();

    batch.set(doc(db, 'appConfig', 'main'), {
      ...DEFAULT_APP_CONFIG,
      updatedAt: ts,
    });

    for (const service of DEFAULT_SERVICES) {
      const { id, ...data } = service;
      batch.set(doc(db, 'services', id), {
        ...data,
        updatedAt: ts,
      });
    }

    for (const method of DEFAULT_PAYMENT_METHODS) {
      const { id, ...data } = method;
      batch.set(doc(db, 'paymentMethods', id), {
        ...data,
        updatedAt: ts,
      });
    }

    batch.set(doc(db, 'seedMeta', 'initial'), {
      seeded: true,
      seededBy: adminUid,
      seededAt: ts,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedMeta/initial');
  }
}

export const SERVICE_GROUP_LABELS: Record<ServiceCategory['groupKey'], string> = {
  mobility: 'Mobility',
  stays: 'Stays & Rentals',
  market: 'Market & Shopping',
  care: 'Mechanic & Medical',
  lifestyle: 'Tours & Boutique',
};

export const PAYMENT_TYPE_LABELS: Record<PaymentMethod['codeType'], string> = {
  momo: 'MTN MoMo Pay',
  airtel: 'Airtel Money',
  atm: 'ATM / Bank',
  cash: 'Cash',
  card: 'Card',
  custom: 'Custom',
};

export function getGroupImage(groupKey: ServiceCategory['groupKey']): string {
  switch (groupKey) {
    case 'mobility':
      return APP_IMAGES.mobility;
    case 'market':
      return APP_IMAGES.market;
    case 'stays':
      return APP_IMAGES.stays;
    case 'care':
      return APP_IMAGES.care;
    case 'lifestyle':
    default:
      return APP_IMAGES.hero;
  }
}
