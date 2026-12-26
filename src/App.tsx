import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Briefcase,
  Calendar,
  Compass,
  CreditCard,
  LogOut,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  Shield,
  Smartphone,
  Banknote,
  AlertCircle,
  CheckCircle2,
  User as UserIcon,
} from 'lucide-react';
import { BookingSheet } from './components/BookingSheet';
import { DeveloperStudio } from './components/DeveloperStudio';
import { MyBookingsView } from './components/MyBookingsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProviderRegistrationView } from './components/ProviderRegistrationView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QRCodeModal } from './components/QRCodeModal';
import { ServiceIcon } from './components/ServiceIcon';
import { useAuth } from './context/AuthContext';
import {
  APP_IMAGES,
  DEFAULT_APP_CONFIG,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SERVICES,
  SERVICE_GROUP_LABELS,
} from './defaults';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  formatPhoneHref,
  formatWhatsAppHref,
  type AppConfig,
  type AppView,
  type Booking,
  type PaymentMethod,
  type Provider,
  type ServiceCategory,
  type ServiceGroup,
} from './types';

function SafeImage({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F6A4A] to-[#0B4631] text-white p-6 text-center ${className || ''}`}
      >
        <span className="font-display text-lg font-semibold tracking-tight">{fallbackTitle}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function App() {
  const { user, authReady, isAdmin, authError, signInWithGoogle, signOutUser, clearAuthError } = useAuth();

  const [view, setView] = useState<AppView>('discover');
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [services, setServices] = useState<ServiceCategory[]>(DEFAULT_SERVICES);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(DEFAULT_PAYMENT_METHODS);
  const [catalogSeeded, setCatalogSeeded] = useState(false);

  const [publicProviders, setPublicProviders] = useState<Provider[]>([]);
  const [allProvidersAdmin, setAllProvidersAdmin] = useState<Provider[]>([]);
  const [myProviders, setMyProviders] = useState<Provider[]>([]);

  const [customerBookings, setCustomerBookings] = useState<Booking[]>([]);
  const [providerBookings, setProviderBookings] = useState<Booking[]>([]);
  const [allBookingsAdmin, setAllBookingsAdmin] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<'all' | ServiceGroup>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');

  const [bookingProvider, setBookingProvider] = useState<Provider | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Keep document title synced with developer-editable appName
  useEffect(() => {
    document.title = `${config.appName} — Local Services`;
  }, [config.appName]);

  // Ensure non-owner users can never stay on the private owner view
  useEffect(() => {
    if (authReady && !isAdmin && view === 'developer') {
      setView('discover');
    }
  }, [authReady, isAdmin, view]);

  // Live subscription to appConfig/main (public catalog settings)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'appConfig', 'main'),
      (snap) => {
        if (snap.exists()) {
          setConfig({ ...DEFAULT_APP_CONFIG, ...(snap.data() as Partial<AppConfig>) });
        }
      },
      () => {
        // Fallback smoothly to default config if offline or uninitialized
      },
    );
    return unsub;
  }, [refreshTick]);

  // Live subscription to services catalog
  useEffect(() => {
    const q = query(collection(db, 'services'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ServiceCategory, 'id'>),
          }));
          items.sort((a, b) => a.sortOrder - b.sortOrder);
          setServices(items);
          setCatalogSeeded(true);
        } else {
          setServices(DEFAULT_SERVICES);
          setCatalogSeeded(false);
        }
      },
      () => {
        setServices(DEFAULT_SERVICES);
      },
    );
    return unsub;
  }, [refreshTick]);

  // Live subscription to payment methods
  useEffect(() => {
    const q = query(collection(db, 'paymentMethods'), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentMethod, 'id'>),
          }));
          items.sort((a, b) => a.sortOrder - b.sortOrder);
          setPaymentMethods(items);
        } else {
          setPaymentMethods(DEFAULT_PAYMENT_METHODS);
        }
      },
      () => {
        setPaymentMethods(DEFAULT_PAYMENT_METHODS);
      },
    );
    return unsub;
  }, [refreshTick]);

  // Live subscription to active public providers (rule-enforced where('active', '==', true))
  useEffect(() => {
    const q = query(collection(db, 'providers'), where('active', '==', true), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Provider, 'id'>),
        }));
        list.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.verified) - Number(a.verified));
        setPublicProviders(list);
      },
      (error) => {
        console.warn('Public providers listener notice:', error.message);
      },
    );
    return unsub;
  }, [refreshTick]);

  // Authenticated user's own provider listings and bookings
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setMyProviders([]);
      setCustomerBookings([]);
      setProviderBookings([]);
      setAllProvidersAdmin([]);
      setAllBookingsAdmin([]);
      return;
    }

    setBookingsLoading(true);
    const unsubMyProviders = onSnapshot(
      query(collection(db, 'providers'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setMyProviders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Provider, 'id'>) })));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'providers'),
    );

    const unsubCustBookings = onSnapshot(
      query(collection(db, 'bookings'), where('customerId', '==', uid), limit(100)),
      (snap) => {
        setCustomerBookings(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) })));
        setBookingsLoading(false);
      },
      (error) => {
        setBookingsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      },
    );

    const unsubProvBookings = onSnapshot(
      query(collection(db, 'bookings'), where('providerOwnerId', '==', uid), limit(100)),
      (snap) => {
        setProviderBookings(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) })));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'bookings'),
    );

    let unsubAdminProv = () => {};
    let unsubAdminBook = () => {};

    if (isAdmin) {
      unsubAdminProv = onSnapshot(
        query(collection(db, 'providers'), limit(200)),
        (snap) => {
          setAllProvidersAdmin(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Provider, 'id'>) })));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'providers'),
      );

      unsubAdminBook = onSnapshot(
        query(collection(db, 'bookings'), limit(200)),
        (snap) => {
          setAllBookingsAdmin(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) })));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'bookings'),
      );
    }

    return () => {
      unsubMyProviders();
      unsubCustBookings();
      unsubProvBookings();
      unsubAdminProv();
      unsubAdminBook();
    };
  }, [authReady, uid, isAdmin, refreshTick]);

  const visibleServices = useMemo(
    () =>
      services
        .filter((s) => s.active)
        .filter((s) => (activeGroup === 'all' ? true : s.groupKey === activeGroup))
        .filter((s) => {
          const q = searchQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            s.name.toLowerCase().includes(q) ||
            s.localSubtitle.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q)
          );
        }),
    [services, activeGroup, searchQuery],
  );

  const filteredProviders = useMemo(
    () =>
      publicProviders.filter((p) => {
        if (selectedServiceId !== 'all') {
          if (p.primaryServiceId !== selectedServiceId && !p.serviceIds.includes(selectedServiceId)) {
            return false;
          }
        }
        if (availabilityFilter === 'available' && p.availability !== 'available') {
          return false;
        }
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          p.businessName.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.bio.toLowerCase().includes(q) ||
          p.contactName.toLowerCase().includes(q)
        );
      }),
    [publicProviders, selectedServiceId, availabilityFilter, searchQuery],
  );

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [paymentMethods],
  );

  const serviceNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    services.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [services]);

  const selectCategoryAndScroll = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const el = document.getElementById('providers-directory');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems: { key: AppView; label: string; icon: React.ReactNode }[] = [
    { key: 'discover', label: 'Discover', icon: <Compass className="w-5 h-5" /> },
    { key: 'bookings', label: 'Bookings', icon: <Calendar className="w-5 h-5" /> },
    { key: 'provider', label: 'Provide', icon: <Briefcase className="w-5 h-5" /> },
    ...(isAdmin
      ? [{ key: 'developer' as AppView, label: 'Developer', icon: <Shield className="w-5 h-5" /> }]
      : []),
  ];

  const featuredHighlights = [
    {
      title: 'Boda, Car & Airport',
      subtitle: 'Fast rides & Entebbe pickups',
      image: APP_IMAGES.mobility,
      group: 'mobility' as ServiceGroup,
    },
    {
      title: 'Mu Katale Market',
      subtitle: 'Fresh produce & shopping',
      image: APP_IMAGES.market,
      group: 'market' as ServiceGroup,
    },
    {
      title: 'Hotels, Airbnb & Rentals',
      subtitle: 'Flexible stays & rentals',
      image: APP_IMAGES.stays,
      group: 'stays' as ServiceGroup,
    },
    {
      title: 'Mechanic & Medical',
      subtitle: 'Mobile repairs & emergencies',
      image: APP_IMAGES.care,
      group: 'care' as ServiceGroup,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F6] text-[#121714] pb-20 lg:pb-0">
      {/* Developer-editable Announcement Bar */}
      {config.announcement && (
        <div className="bg-[#0F6A4A] text-white text-xs text-center py-2 px-4">
          {config.announcement}
        </div>
      )}

      {/* Top Bar Contract: Zone 1 Wordmark — Zone 2 4 single-line links — Zone 3 1 primary action */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E6E1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('discover')}
            className="font-display text-xl font-bold tracking-tight text-[#121714] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {config.appName}
          </button>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-[#525B56]">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setView(item.key)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition cursor-pointer ${
                  view === item.key
                    ? 'border-[#0F6A4A] text-[#121714]'
                    : 'border-transparent hover:text-[#121714]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Global notifications */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-2 rounded-lg bg-[#0F6A4A] px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
            <button type="button" onClick={clearAuthError} className="text-xs font-medium underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'discover' && (
          <>
            {/* Hero Split */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <div className="text-xs font-medium text-[#525B56] flex items-center gap-2 flex-wrap">
                    <span>{config.regionLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{services.filter((s) => s.active).length} service categories</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePaymentMethods.map((m) => m.name).join(', ')}</span>
                  </div>

                  <h1 className="font-display text-[clamp(2.1rem,4vw,3.4rem)] font-bold leading-[1.08] tracking-tight text-[#121714] [text-wrap:balance]">
                    {config.heroTitle}
                  </h1>

                  <p className="text-base text-[#525B56] leading-relaxed max-w-xl">
                    {config.heroSubtitle}
                  </p>

                  {/* Search */}
                  <div className="relative max-w-xl">
                    <Search className="w-4 h-4 text-[#525B56] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search boda, mu katale, airport, Airbnb, mechanic, area..."
                      className="w-full rounded-xl border border-[#E2E6E1] bg-white pl-10 pr-4 py-3 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[48px]"
                    />
                  </div>

                  {/* Primary Action Cluster */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setView('provider')}
                      className="rounded-lg bg-[#0F6A4A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0B5239] transition min-h-[44px] whitespace-nowrap"
                    >
                      Register as Provider
                    </button>

                    <a
                      href={formatPhoneHref(config.emergencyHotline)}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 hover:bg-red-100 transition min-h-[44px] whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Medical Emergency</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setShowQR(true)}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#E2E6E1] bg-white px-4 py-3 text-sm font-medium text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition min-h-[44px] whitespace-nowrap"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>QR Code</span>
                    </button>

                    {user ? (
                      <button
                        type="button"
                        onClick={signOutUser}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#525B56] hover:text-[#121714] min-h-[40px]"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign out ({user.displayName?.split(' ')[0] || 'Account'})</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={signInWithGoogle}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#525B56] hover:text-[#0F6A4A] min-h-[40px]"
                      >
                        <UserIcon className="w-3.5 h-3.5" />
                        <span>Sign in with Google</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-64 sm:h-80 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#E2E6E1] bg-white">
                    <SafeImage
                      src={APP_IMAGES.hero}
                      alt="East African boulevard with boda riders and commuter cars"
                      fallbackTitle={config.appName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Category Showcase Strip */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-10">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {featuredHighlights.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      setActiveGroup(item.group);
                      const el = document.getElementById('services-catalog');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="group relative h-36 sm:h-44 rounded-2xl overflow-hidden border border-[#E2E6E1] text-left cursor-pointer"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.title}
                      fallbackTitle={item.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-white">
                      <div className="font-display text-sm sm:text-base font-semibold leading-tight">
                        {item.title}
                      </div>
                      <div className="text-xs text-white/85 mt-0.5 truncate">{item.subtitle}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* All Services Catalog */}
            <section id="services-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 border-t border-[#E2E6E1]">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714]">
                    All Services
                  </h2>
                  <p className="mt-1 text-sm text-[#525B56]">
                    Tap any service to see available providers and book directly.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#E9ECE7] rounded-xl overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => setActiveGroup('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition min-h-[36px] ${
                      activeGroup === 'all' ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
                    }`}
                  >
                    All
                  </button>
                  {(Object.keys(SERVICE_GROUP_LABELS) as ServiceGroup[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setActiveGroup(g)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition min-h-[36px] ${
                        activeGroup === g ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
                      }`}
                    >
                      {SERVICE_GROUP_LABELS[g]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {visibleServices.map((service) => {
                  const count = publicProviders.filter(
                    (p) => p.primaryServiceId === service.id || p.serviceIds.includes(service.id),
                  ).length;
                  const isSelected = selectedServiceId === service.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => selectCategoryAndScroll(service.id)}
                      className={`text-left rounded-2xl border p-5 transition cursor-pointer flex flex-col justify-between gap-4 ${
                        isSelected
                          ? 'border-[#0F6A4A] bg-[#E9F3EE]/60'
                          : 'border-[#E2E6E1] bg-white hover:border-[#0F6A4A]/50'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              service.isEmergency
                                ? 'bg-red-50 text-red-700'
                                : 'bg-[#E9F3EE] text-[#0F6A4A]'
                            }`}
                          >
                            <ServiceIcon iconKey={service.iconKey} className="w-5 h-5" />
                          </div>
                          <span className="text-xs text-[#525B56] tabular-nums">
                            {count} {count === 1 ? 'provider' : 'providers'}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs text-[#525B56]">
                            {service.isEmergency ? 'Emergency · ' : ''}
                            {service.localSubtitle}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-[#121714] mt-0.5">
                            {service.name}
                          </h3>
                          <p className="text-xs text-[#525B56] leading-relaxed mt-1">
                            {service.description}
                          </p>
                        </div>
                      </div>
                      <div className="text-xs font-medium text-[#0F6A4A] tabular-nums">
                        {service.startingPriceLabel || 'View providers'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Providers Directory */}
            <section id="providers-directory" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#E2E6E1]">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714]">
                    {selectedServiceId === 'all'
                      ? 'Available Service Providers'
                      : `${serviceNameMap[selectedServiceId] || 'Service'} Providers`}
                  </h2>
                  <p className="mt-1 text-sm text-[#525B56]">
                    Call, WhatsApp, or book directly with your preferred payment method.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedServiceId !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedServiceId('all')}
                      className="rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-xs font-medium text-[#121714] min-h-[38px]"
                    >
                      Show all services
                    </button>
                  )}
                  <div className="flex items-center gap-1 p-1 bg-[#E9ECE7] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAvailabilityFilter('all')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[32px] ${
                        availabilityFilter === 'all' ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvailabilityFilter('available')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[32px] ${
                        availabilityFilter === 'available' ? 'bg-white text-[#0F6A4A] shadow-xs' : 'text-[#525B56]'
                      }`}
                    >
                      Available now
                    </button>
                  </div>
                </div>
              </div>

              {filteredProviders.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E6E1] bg-white p-10 text-center space-y-3">
                  <h3 className="font-display text-lg font-semibold text-[#121714]">
                    No registered providers match this filter yet
                  </h3>
                  <p className="text-sm text-[#525B56] max-w-md mx-auto">
                    Service providers can register with their phone number, services, location, and availability in the Provider Portal.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setView('provider')}
                      className="rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] min-h-[44px]"
                    >
                      Register a provider
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setView('developer')}
                        className="rounded-lg border border-[#E2E6E1] px-5 py-2.5 text-sm font-medium text-[#121714] hover:border-[#0F6A4A] min-h-[44px]"
                      >
                        Open Developer Studio
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProviders.map((provider) => (
                    <article
                      key={provider.id}
                      className="rounded-2xl border border-[#E2E6E1] bg-white p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="text-xs text-[#525B56] flex items-center gap-1.5 flex-wrap">
                          <span className="capitalize font-medium text-[#121714]">{provider.availability}</span>
                          <span aria-hidden="true">·</span>
                          <span>{provider.location}</span>
                          {provider.verified && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0F6A4A] font-medium">Verified</span>
                            </>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-semibold text-[#121714]">
                            {provider.businessName}
                          </h3>
                          <div className="text-xs text-[#525B56] mt-0.5">
                            {provider.serviceIds.map((id) => serviceNameMap[id] || id).join(' · ')}
                          </div>
                        </div>

                        {provider.bio && (
                          <p className="text-sm text-[#525B56] leading-relaxed line-clamp-2">{provider.bio}</p>
                        )}

                        <div className="text-xs text-[#525B56] tabular-nums pt-1">
                          {provider.priceLabel || 'Rate agreed directly'} · {provider.workingHours || 'Flexible hours'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#E2E6E1]">
                        <button
                          type="button"
                          onClick={() => setBookingProvider(provider)}
                          className="flex-1 rounded-lg bg-[#0F6A4A] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#0B5239] transition min-h-[42px]"
                        >
                          Book service
                        </button>
                        <a
                          href={formatPhoneHref(provider.phone)}
                          aria-label={`Call ${provider.businessName}`}
                          className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border border-[#E2E6E1] text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                        <a
                          href={formatWhatsAppHref(
                            provider.whatsapp || provider.phone,
                            `Hello ${provider.businessName}, I found you on ${config.appName}.`,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`WhatsApp ${provider.businessName}`}
                          className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border border-[#E2E6E1] text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Accepted Payment Options */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#E2E6E1]">
              <div className="mb-6">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714]">
                  Payment Options
                </h2>
                <p className="mt-1 text-sm text-[#525B56]">
                  Choose your preferred payment option when confirming a booking.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activePaymentMethods.map((method) => (
                  <div key={method.id} className="rounded-2xl border border-[#E2E6E1] bg-white p-5 space-y-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#E9F3EE] text-[#0F6A4A] flex items-center justify-center">
                      {method.codeType === 'atm' || method.codeType === 'card' ? (
                        <CreditCard className="w-5 h-5" />
                      ) : method.codeType === 'cash' ? (
                        <Banknote className="w-5 h-5" />
                      ) : (
                        <Smartphone className="w-5 h-5" />
                      )}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#121714]">{method.name}</h3>
                    <div className="text-xs font-mono text-[#0F6A4A]">{method.merchantCode}</div>
                    <p className="text-xs text-[#525B56] leading-relaxed">{method.instructions}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {view === 'bookings' && (
          <MyBookingsView
            bookings={customerBookings}
            providers={publicProviders}
            loading={bookingsLoading}
            onExplore={() => setView('discover')}
          />
        )}

        {view === 'provider' && (
          <ProviderRegistrationView
            services={services}
            myProviders={myProviders}
            incomingBookings={providerBookings}
            catalogSeeded={catalogSeeded}
            onChanged={() => setRefreshTick((n) => n + 1)}
          />
        )}

        {isAdmin && view === 'developer' && (
          <DeveloperStudio
            config={config}
            services={services}
            paymentMethods={paymentMethods}
            providers={allProvidersAdmin}
            bookings={allBookingsAdmin}
            catalogSeeded={catalogSeeded}
            onRefresh={() => setRefreshTick((n) => n + 1)}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E2E6E1] bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#525B56]">
          <div>{config.footerText}</div>
          <div className="flex flex-wrap items-center gap-4">
            <a href={formatPhoneHref(config.supportPhone)} className="hover:text-[#121714]">
              Support: {config.supportPhone}
            </a>
            <a
              href={formatWhatsAppHref(config.supportWhatsapp, `Hello ${config.appName} support`)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#121714]"
            >
              WhatsApp Help
            </a>
            <button type="button" onClick={() => setShowQR(true)} className="hover:text-[#0F6A4A]">
              App QR Code
            </button>
            {isAdmin && (
              <button type="button" onClick={() => setView('developer')} className="hover:text-[#0F6A4A]">
                Developer Studio
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E6E1] pb-safe"
      >
        <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} h-16 items-center`}>
          {navItems.map((item) => {
            const active = view === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setView(item.key)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition ${
                  active ? 'text-[#0F6A4A]' : 'text-[#525B56]'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Booking Modal / Bottom Sheet */}
      {bookingProvider && (
        <BookingSheet
          provider={bookingProvider}
          services={services}
          paymentMethods={paymentMethods}
          catalogSeeded={catalogSeeded}
          initialServiceId={selectedServiceId !== 'all' ? selectedServiceId : undefined}
          onClose={() => setBookingProvider(null)}
          onSuccess={() => {
            setBookingProvider(null);
            setView('bookings');
            showToast('Booking sent! You can track it in My Bookings.');
          }}
        />
      )}

      {showQR && <QRCodeModal appName={config.appName} onClose={() => setShowQR(false)} />}

      <OfflineIndicator />
    </div>
  );
}
