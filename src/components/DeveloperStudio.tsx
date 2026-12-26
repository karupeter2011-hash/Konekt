import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Check, Database, Edit3, Plus, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  PAYMENT_TYPE_LABELS,
  SERVICE_GROUP_LABELS,
  seedDefaultCatalog,
} from '../defaults';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase';
import {
  clampStr,
  slugifyId,
  type AdminRecord,
  type AppConfig,
  type AvailabilityStatus,
  type Booking,
  type BookingStatus,
  type PaymentCodeType,
  type PaymentMethod,
  type PaymentStatus,
  type Provider,
  type ServiceCategory,
  type ServiceGroup,
} from '../types';
import { ICON_OPTIONS, ServiceIcon } from './ServiceIcon';

interface DeveloperStudioProps {
  config: AppConfig;
  services: ServiceCategory[];
  paymentMethods: PaymentMethod[];
  providers: Provider[];
  bookings: Booking[];
  catalogSeeded: boolean;
  onRefresh: () => void;
}

type StudioTab = 'settings' | 'services' | 'providers' | 'payments' | 'bookings' | 'admins';

export const DeveloperStudio: React.FC<DeveloperStudioProps> = ({
  config,
  services,
  paymentMethods,
  providers,
  bookings,
  catalogSeeded,
  onRefresh,
}) => {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<StudioTab>('settings');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // App Config state
  const [cfg, setCfg] = useState<AppConfig>(config);
  useEffect(() => {
    setCfg(config);
  }, [config]);

  // Service editor state
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState<Omit<ServiceCategory, 'id' | 'updatedAt'>>({
    name: '',
    localSubtitle: '',
    description: '',
    iconKey: 'bike',
    groupKey: 'mobility',
    startingPriceLabel: '',
    sortOrder: services.length + 1,
    isEmergency: false,
    active: true,
  });

  // Payment editor state
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [paymentForm, setPaymentForm] = useState<Omit<PaymentMethod, 'id' | 'updatedAt'>>({
    name: '',
    codeType: 'momo',
    merchantCode: '',
    accountName: '',
    ussdHint: '',
    instructions: '',
    sortOrder: paymentMethods.length + 1,
    active: true,
  });

  // Provider editor state
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [providerForm, setProviderForm] = useState({
    businessName: '',
    contactName: '',
    phone: '',
    whatsapp: '',
    primaryServiceId: services[0]?.id || '',
    serviceIds: services[0] ? [services[0].id] : [],
    location: '',
    availability: 'available' as AvailabilityStatus,
    workingHours: 'Daily, 7:00 AM – 9:00 PM',
    priceLabel: '',
    bio: '',
    verified: true,
    featured: false,
    active: true,
  });

  // Admins state
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [adminUidInput, setAdminUidInput] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminLabelInput, setAdminLabelInput] = useState('');

  useEffect(() => {
    if (!isAdmin || tab !== 'admins') return;
    const loadAdmins = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
        setAdmins(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) })));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'admins');
      }
    };
    void loadAdmins();
  }, [isAdmin, tab]);

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#E9F3EE] text-[#0F6A4A] flex items-center justify-center mx-auto mb-4">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#121714]">Developer Control Studio</h2>
        <p className="mt-2 text-sm text-[#525B56] leading-relaxed">
          Sign in with the builder account to edit app branding, service categories, provider listings, MoMo / Airtel Money / ATM payment codes, bookings, and admins.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-6 rounded-lg bg-[#0F6A4A] px-5 py-3 text-sm font-medium text-white hover:bg-[#0B5239] transition min-h-[44px]"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#121714]">Developer access required</h2>
        <p className="mt-2 text-sm text-[#525B56] leading-relaxed">
          You are signed in as <strong>{user.email}</strong>. Full app editing is restricted to the developer account ({ADMIN_EMAIL}) and authorized admins.
        </p>
      </section>
    );
  }

  const notify = (msg: string) => {
    setErrorMsg(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleSeed = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await seedDefaultCatalog(user.uid);
      notify('Initialized all 12 service categories, app settings, MoMo Pay, Airtel Money, and ATM.');
      onRefresh();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to seed default data.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'appConfig', 'main'), {
        appName: clampStr(cfg.appName, 60) || 'Konekt',
        tagline: clampStr(cfg.tagline, 140),
        heroTitle: clampStr(cfg.heroTitle, 120),
        heroSubtitle: clampStr(cfg.heroSubtitle, 320),
        regionLabel: clampStr(cfg.regionLabel, 80),
        currencyCode: clampStr(cfg.currencyCode, 10) || 'UGX',
        supportPhone: clampStr(cfg.supportPhone, 40),
        supportWhatsapp: clampStr(cfg.supportWhatsapp, 40),
        emergencyHotline: clampStr(cfg.emergencyHotline, 40),
        announcement: clampStr(cfg.announcement, 240),
        footerText: clampStr(cfg.footerText, 200),
        updatedAt: serverTimestamp(),
      });
      notify('App branding & settings updated live.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'appConfig/main');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.name.trim() || !serviceForm.description.trim()) {
      setErrorMsg('Service name and description are required.');
      return;
    }
    setBusy(true);
    try {
      const id = editingServiceId || slugifyId(serviceForm.name, 'service');
      await setDoc(doc(db, 'services', id), {
        name: clampStr(serviceForm.name, 80),
        localSubtitle: clampStr(serviceForm.localSubtitle, 80),
        description: clampStr(serviceForm.description, 260),
        iconKey: clampStr(serviceForm.iconKey, 40) || 'bike',
        groupKey: serviceForm.groupKey,
        startingPriceLabel: clampStr(serviceForm.startingPriceLabel, 60),
        sortOrder: Number(serviceForm.sortOrder) || 0,
        isEmergency: serviceForm.isEmergency,
        active: serviceForm.active,
        updatedAt: serverTimestamp(),
      });
      setEditingServiceId(null);
      setServiceForm({
        name: '',
        localSubtitle: '',
        description: '',
        iconKey: 'bike',
        groupKey: 'mobility',
        startingPriceLabel: '',
        sortOrder: services.length + 1,
        isEmergency: false,
        active: true,
      });
      notify(editingServiceId ? 'Service updated.' : 'New service added.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'services');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'services', serviceId));
      notify('Service deleted.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `services/${serviceId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.name.trim() || !paymentForm.instructions.trim()) {
      setErrorMsg('Payment name and instructions are required.');
      return;
    }
    setBusy(true);
    try {
      const id = editingPaymentId || slugifyId(paymentForm.name, 'pay');
      await setDoc(doc(db, 'paymentMethods', id), {
        name: clampStr(paymentForm.name, 60),
        codeType: paymentForm.codeType,
        merchantCode: clampStr(paymentForm.merchantCode, 80),
        accountName: clampStr(paymentForm.accountName, 100),
        ussdHint: clampStr(paymentForm.ussdHint, 100),
        instructions: clampStr(paymentForm.instructions, 400),
        sortOrder: Number(paymentForm.sortOrder) || 0,
        active: paymentForm.active,
        updatedAt: serverTimestamp(),
      });
      setEditingPaymentId(null);
      setPaymentForm({
        name: '',
        codeType: 'momo',
        merchantCode: '',
        accountName: '',
        ussdHint: '',
        instructions: '',
        sortOrder: paymentMethods.length + 1,
        active: true,
      });
      notify(editingPaymentId ? 'Payment method updated.' : 'Payment method added.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'paymentMethods');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePayment = async (id: string) => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'paymentMethods', id));
      notify('Payment option deleted.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `paymentMethods/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catalogSeeded) {
      setErrorMsg('Click "Initialize Default Catalog" above before adding providers.');
      return;
    }
    if (!providerForm.businessName.trim() || !providerForm.phone.trim() || !providerForm.primaryServiceId) {
      setErrorMsg('Business name, phone, and primary service are required.');
      return;
    }
    setBusy(true);
    try {
      const id = editingProviderId || doc(collection(db, 'providers')).id;
      const serviceIds = Array.from(new Set([providerForm.primaryServiceId, ...providerForm.serviceIds])).slice(0, 12);
      const ts = serverTimestamp();

      if (editingProviderId) {
        await updateDoc(doc(db, 'providers', editingProviderId), {
          businessName: clampStr(providerForm.businessName, 100),
          contactName: clampStr(providerForm.contactName || providerForm.businessName, 80),
          phone: clampStr(providerForm.phone, 32),
          whatsapp: clampStr(providerForm.whatsapp || providerForm.phone, 32),
          primaryServiceId: providerForm.primaryServiceId,
          serviceIds,
          location: clampStr(providerForm.location, 140),
          availability: providerForm.availability,
          workingHours: clampStr(providerForm.workingHours, 120),
          priceLabel: clampStr(providerForm.priceLabel, 80),
          bio: clampStr(providerForm.bio, 500),
          verified: providerForm.verified,
          featured: providerForm.featured,
          active: providerForm.active,
          updatedAt: ts,
        });
        notify('Provider updated.');
      } else {
        await setDoc(doc(db, 'providers', id), {
          ownerId: user.uid,
          businessName: clampStr(providerForm.businessName, 100),
          contactName: clampStr(providerForm.contactName || providerForm.businessName, 80),
          phone: clampStr(providerForm.phone, 32),
          whatsapp: clampStr(providerForm.whatsapp || providerForm.phone, 32),
          primaryServiceId: providerForm.primaryServiceId,
          serviceIds,
          location: clampStr(providerForm.location, 140),
          availability: providerForm.availability,
          workingHours: clampStr(providerForm.workingHours, 120),
          priceLabel: clampStr(providerForm.priceLabel, 80),
          bio: clampStr(providerForm.bio, 500),
          verified: providerForm.verified,
          featured: providerForm.featured,
          active: providerForm.active,
          createdAt: ts,
          updatedAt: ts,
        });
        notify('Provider added to directory.');
      }
      setEditingProviderId(null);
      setProviderForm({
        businessName: '',
        contactName: '',
        phone: '',
        whatsapp: '',
        primaryServiceId: services[0]?.id || '',
        serviceIds: services[0] ? [services[0].id] : [],
        location: '',
        availability: 'available',
        workingHours: 'Daily, 7:00 AM – 9:00 PM',
        priceLabel: '',
        bio: '',
        verified: true,
        featured: false,
        active: true,
      });
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'providers');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProviderField = async (
    p: Provider,
    field: 'verified' | 'featured' | 'active',
  ) => {
    try {
      await updateDoc(doc(db, 'providers', p.id), {
        [field]: !p[field],
        updatedAt: serverTimestamp(),
      });
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `providers/${p.id}`);
    }
  };

  const handleDeleteProvider = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'providers', id));
      notify('Provider removed.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `providers/${id}`);
    }
  };

  const handleAdminUpdateBooking = async (
    b: Booking,
    status: BookingStatus,
    paymentStatus: PaymentStatus,
  ) => {
    try {
      await updateDoc(doc(db, 'bookings', b.id), {
        status,
        paymentStatus,
        updatedAt: serverTimestamp(),
      });
      notify('Booking updated.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${b.id}`);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'bookings', id));
      notify('Booking deleted.');
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bookings/${id}`);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = adminUidInput.trim();
    const email = adminEmailInput.trim();
    if (!uid || !email) return;
    try {
      await setDoc(doc(db, 'admins', uid), {
        email: clampStr(email, 160),
        label: clampStr(adminLabelInput, 80),
        addedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setAdmins((prev) => [
        ...prev.filter((a) => a.id !== uid),
        { id: uid, email, label: adminLabelInput, addedBy: user.uid },
      ]);
      setAdminUidInput('');
      setAdminEmailInput('');
      setAdminLabelInput('');
      notify('Admin added.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
      setAdmins((prev) => prev.filter((a) => a.id !== uid));
      notify('Admin access revoked.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  };

  const tabs: { key: StudioTab; label: string }[] = [
    { key: 'settings', label: 'App Settings' },
    { key: 'services', label: `Services (${services.length})` },
    { key: 'providers', label: `Providers (${providers.length})` },
    { key: 'payments', label: `Payments (${paymentMethods.length})` },
    { key: 'bookings', label: `Bookings (${bookings.length})` },
    { key: 'admins', label: 'Admins' },
  ];

  return (
    <section className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E6E1] pb-5">
        <div>
          <div className="text-xs text-[#525B56]">{user.email}</div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714] mt-0.5">
            Developer Studio
          </h1>
          <p className="mt-1 text-sm text-[#525B56]">
            Edit app text, services, provider listings, MoMo Pay, Airtel Money, ATM details, and bookings anytime.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleSeed}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F6A4A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] disabled:opacity-60 transition min-h-[44px]"
        >
          <Database className="w-4 h-4" />
          {catalogSeeded ? 'Restore Default 12 Services' : 'Initialize Default Catalog'}
        </button>
      </div>

      {!catalogSeeded && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Your database is ready but not yet initialized. Click <strong>Initialize Default Catalog</strong> above to save all 12 service categories, app branding, and MoMo Pay / Airtel Money / ATM payment options to Firestore.
        </div>
      )}

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-[#0F6A4A]/25 bg-[#E9F3EE] px-4 py-2.5 text-sm text-[#0F6A4A]">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-[#E9ECE7] rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition min-h-[40px] ${
              tab === t.key ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56] hover:text-[#121714]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'settings' && (
        <form onSubmit={handleSaveConfig} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">App Name</span>
              <input
                type="text"
                maxLength={60}
                value={cfg.appName}
                onChange={(e) => setCfg({ ...cfg, appName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Region / City Label</span>
              <input
                type="text"
                maxLength={80}
                value={cfg.regionLabel}
                onChange={(e) => setCfg({ ...cfg, regionLabel: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#121714]">Hero Headline</span>
              <input
                type="text"
                maxLength={120}
                value={cfg.heroTitle}
                onChange={(e) => setCfg({ ...cfg, heroTitle: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#121714]">Hero Description</span>
              <textarea
                maxLength={320}
                rows={2}
                value={cfg.heroSubtitle}
                onChange={(e) => setCfg({ ...cfg, heroSubtitle: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm resize-none"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#121714]">Short Tagline</span>
              <input
                type="text"
                maxLength={140}
                value={cfg.tagline}
                onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Currency Code</span>
              <input
                type="text"
                maxLength={10}
                value={cfg.currencyCode}
                onChange={(e) => setCfg({ ...cfg, currencyCode: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Support Phone</span>
              <input
                type="text"
                maxLength={40}
                value={cfg.supportPhone}
                onChange={(e) => setCfg({ ...cfg, supportPhone: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Support WhatsApp</span>
              <input
                type="text"
                maxLength={40}
                value={cfg.supportWhatsapp}
                onChange={(e) => setCfg({ ...cfg, supportWhatsapp: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Medical Emergency Hotline</span>
              <input
                type="text"
                maxLength={40}
                value={cfg.emergencyHotline}
                onChange={(e) => setCfg({ ...cfg, emergencyHotline: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#121714]">Top Announcement Banner (leave blank to hide)</span>
              <input
                type="text"
                maxLength={240}
                value={cfg.announcement}
                onChange={(e) => setCfg({ ...cfg, announcement: e.target.value })}
                placeholder="e.g. 24/7 Entebbe airport transfers now available"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#121714]">Footer Text</span>
              <input
                type="text"
                maxLength={200}
                value={cfg.footerText}
                onChange={(e) => setCfg({ ...cfg, footerText: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm min-h-[44px]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0F6A4A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] disabled:opacity-60 min-h-[44px]"
          >
            Save app settings
          </button>
        </form>
      )}

      {tab === 'services' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveService} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#121714]">
                {editingServiceId ? 'Edit service category' : 'Add new service category'}
              </h2>
              {editingServiceId && (
                <button
                  type="button"
                  onClick={() => setEditingServiceId(null)}
                  className="text-xs font-medium text-[#525B56]"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Name</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Subtitle / Local name</span>
                <input
                  type="text"
                  maxLength={80}
                  value={serviceForm.localSubtitle}
                  onChange={(e) => setServiceForm({ ...serviceForm, localSubtitle: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Starting price label</span>
                <input
                  type="text"
                  maxLength={60}
                  value={serviceForm.startingPriceLabel}
                  onChange={(e) => setServiceForm({ ...serviceForm, startingPriceLabel: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Group</span>
                <select
                  value={serviceForm.groupKey}
                  onChange={(e) => setServiceForm({ ...serviceForm, groupKey: e.target.value as ServiceGroup })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm min-h-[42px]"
                >
                  {Object.entries(SERVICE_GROUP_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Icon</span>
                <select
                  value={serviceForm.iconKey}
                  onChange={(e) => setServiceForm({ ...serviceForm, iconKey: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm min-h-[42px]"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Display order</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={serviceForm.sortOrder}
                  onChange={(e) => setServiceForm({ ...serviceForm, sortOrder: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px] tabular-nums"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="text-xs font-medium text-[#121714]">Description</span>
                <input
                  type="text"
                  required
                  maxLength={260}
                  value={serviceForm.description}
                  onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={serviceForm.active}
                  onChange={(e) => setServiceForm({ ...serviceForm, active: e.target.checked })}
                  className="rounded border-[#E2E6E1] accent-[#0F6A4A]"
                />
                Visible in app
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={serviceForm.isEmergency}
                  onChange={(e) => setServiceForm({ ...serviceForm, isEmergency: e.target.checked })}
                  className="rounded border-[#E2E6E1] accent-red-700"
                />
                Emergency service
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              {editingServiceId ? 'Update service' : 'Add service'}
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {services
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((s) => (
                <div key={s.id} className="rounded-xl border border-[#E2E6E1] bg-white p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[#E9F3EE] text-[#0F6A4A] flex items-center justify-center shrink-0">
                      <ServiceIcon iconKey={s.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-[#525B56] tabular-nums">
                        #{s.sortOrder} · {SERVICE_GROUP_LABELS[s.groupKey]} · {s.active ? 'Visible' : 'Hidden'}
                        {s.isEmergency ? ' · Emergency' : ''}
                      </div>
                      <h3 className="font-medium text-[#121714] truncate">{s.name}</h3>
                      <p className="text-xs text-[#525B56] truncate">{s.localSubtitle || s.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingServiceId(s.id);
                        setServiceForm({
                          name: s.name,
                          localSubtitle: s.localSubtitle,
                          description: s.description,
                          iconKey: s.iconKey,
                          groupKey: s.groupKey,
                          startingPriceLabel: s.startingPriceLabel,
                          sortOrder: s.sortOrder,
                          isEmergency: s.isEmergency,
                          active: s.active,
                        });
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6]"
                      aria-label={`Edit ${s.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteService(s.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-6">
          <form onSubmit={handleSavePayment} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#121714]">
                {editingPaymentId ? 'Edit payment option' : 'Add payment option'}
              </h2>
              {editingPaymentId && (
                <button
                  type="button"
                  onClick={() => setEditingPaymentId(null)}
                  className="text-xs font-medium text-[#525B56]"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Payment Name</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={paymentForm.name}
                  onChange={(e) => setPaymentForm({ ...paymentForm, name: e.target.value })}
                  placeholder="e.g. MoMo Pay"
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Type</span>
                <select
                  value={paymentForm.codeType}
                  onChange={(e) => setPaymentForm({ ...paymentForm, codeType: e.target.value as PaymentCodeType })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm min-h-[42px]"
                >
                  {Object.entries(PAYMENT_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Merchant Code / Account #</span>
                <input
                  type="text"
                  maxLength={80}
                  value={paymentForm.merchantCode}
                  onChange={(e) => setPaymentForm({ ...paymentForm, merchantCode: e.target.value })}
                  placeholder="e.g. 482910"
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm font-mono min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Account / Registered Name</span>
                <input
                  type="text"
                  maxLength={100}
                  value={paymentForm.accountName}
                  onChange={(e) => setPaymentForm({ ...paymentForm, accountName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">USSD / Quick Hint</span>
                <input
                  type="text"
                  maxLength={100}
                  value={paymentForm.ussdHint}
                  onChange={(e) => setPaymentForm({ ...paymentForm, ussdHint: e.target.value })}
                  placeholder="e.g. Dial *165*3#"
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Display order</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={paymentForm.sortOrder}
                  onChange={(e) => setPaymentForm({ ...paymentForm, sortOrder: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm tabular-nums min-h-[42px]"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="text-xs font-medium text-[#121714]">Checkout instructions</span>
                <textarea
                  required
                  maxLength={400}
                  rows={2}
                  value={paymentForm.instructions}
                  onChange={(e) => setPaymentForm({ ...paymentForm, instructions: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm resize-none"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={paymentForm.active}
                onChange={(e) => setPaymentForm({ ...paymentForm, active: e.target.checked })}
                className="rounded border-[#E2E6E1] accent-[#0F6A4A]"
              />
              Enabled at checkout
            </label>
            <div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white min-h-[44px]"
              >
                {editingPaymentId ? 'Update payment option' : 'Add payment option'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {paymentMethods
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((m) => (
                <div key={m.id} className="rounded-xl border border-[#E2E6E1] bg-white p-4 flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-[#525B56]">
                      {PAYMENT_TYPE_LABELS[m.codeType]} · {m.active ? 'Enabled' : 'Disabled'} · Code: <span className="font-mono text-[#121714]">{m.merchantCode}</span>
                    </div>
                    <h3 className="font-medium text-[#121714] mt-0.5">{m.name}</h3>
                    <p className="text-xs text-[#525B56] mt-0.5">{m.instructions}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPaymentId(m.id);
                        setPaymentForm({
                          name: m.name,
                          codeType: m.codeType,
                          merchantCode: m.merchantCode,
                          accountName: m.accountName,
                          ussdHint: m.ussdHint,
                          instructions: m.instructions,
                          sortOrder: m.sortOrder,
                          active: m.active,
                        });
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6]"
                      aria-label={`Edit ${m.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePayment(m.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                      aria-label={`Delete ${m.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'providers' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveProvider} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#121714]">
                {editingProviderId ? 'Edit provider listing' : 'Add provider directly'}
              </h2>
              {editingProviderId && (
                <button
                  type="button"
                  onClick={() => setEditingProviderId(null)}
                  className="text-xs font-medium text-[#525B56]"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Business Name</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={providerForm.businessName}
                  onChange={(e) => setProviderForm({ ...providerForm, businessName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Contact Name</span>
                <input
                  type="text"
                  maxLength={80}
                  value={providerForm.contactName}
                  onChange={(e) => setProviderForm({ ...providerForm, contactName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Phone</span>
                <input
                  type="tel"
                  required
                  maxLength={32}
                  value={providerForm.phone}
                  onChange={(e) => setProviderForm({ ...providerForm, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Primary Service</span>
                <select
                  value={providerForm.primaryServiceId}
                  onChange={(e) =>
                    setProviderForm({
                      ...providerForm,
                      primaryServiceId: e.target.value,
                      serviceIds: Array.from(new Set([e.target.value, ...providerForm.serviceIds])).slice(0, 12),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm min-h-[42px]"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Location</span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={providerForm.location}
                  onChange={(e) => setProviderForm({ ...providerForm, location: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Availability</span>
                <select
                  value={providerForm.availability}
                  onChange={(e) =>
                    setProviderForm({ ...providerForm, availability: e.target.value as AvailabilityStatus })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm min-h-[42px]"
                >
                  <option value="available">Available</option>
                  <option value="busy">Busy</option>
                  <option value="offline">Offline</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Working Hours</span>
                <input
                  type="text"
                  maxLength={120}
                  value={providerForm.workingHours}
                  onChange={(e) => setProviderForm({ ...providerForm, workingHours: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">Price Label</span>
                <input
                  type="text"
                  maxLength={80}
                  value={providerForm.priceLabel}
                  onChange={(e) => setProviderForm({ ...providerForm, priceLabel: e.target.value })}
                  placeholder="From UGX 5,000"
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#121714]">WhatsApp</span>
                <input
                  type="tel"
                  maxLength={32}
                  value={providerForm.whatsapp}
                  onChange={(e) => setProviderForm({ ...providerForm, whatsapp: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="text-xs font-medium text-[#121714]">Bio / Notes</span>
                <input
                  type="text"
                  maxLength={500}
                  value={providerForm.bio}
                  onChange={(e) => setProviderForm({ ...providerForm, bio: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={providerForm.verified}
                  onChange={(e) => setProviderForm({ ...providerForm, verified: e.target.checked })}
                  className="accent-[#0F6A4A]"
                />
                Verified
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={providerForm.featured}
                  onChange={(e) => setProviderForm({ ...providerForm, featured: e.target.checked })}
                  className="accent-[#0F6A4A]"
                />
                Featured
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={providerForm.active}
                  onChange={(e) => setProviderForm({ ...providerForm, active: e.target.checked })}
                  className="accent-[#0F6A4A]"
                />
                Active in directory
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white min-h-[44px]"
            >
              {editingProviderId ? 'Update provider' : 'Add provider'}
            </button>
          </form>

          <div className="space-y-3">
            {providers.length === 0 ? (
              <div className="rounded-xl border border-[#E2E6E1] bg-white p-8 text-center text-sm text-[#525B56]">
                No providers registered yet. Add one above or invite providers via the Provider Portal tab.
              </div>
            ) : (
              providers.map((p) => (
                <div key={p.id} className="rounded-xl border border-[#E2E6E1] bg-white p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#525B56]">
                      {p.location} · {p.phone} · {p.availability} · {p.active ? 'Active' : 'Suspended'}
                    </div>
                    <h3 className="font-medium text-[#121714]">{p.businessName}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleProviderField(p, 'verified')}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px] ${
                        p.verified
                          ? 'border-[#0F6A4A] bg-[#E9F3EE] text-[#0F6A4A]'
                          : 'border-[#E2E6E1] text-[#525B56]'
                      }`}
                    >
                      {p.verified ? 'Verified' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleProviderField(p, 'featured')}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px] ${
                        p.featured
                          ? 'border-amber-500 bg-amber-50 text-amber-800'
                          : 'border-[#E2E6E1] text-[#525B56]'
                      }`}
                    >
                      {p.featured ? 'Featured' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleProviderField(p, 'active')}
                      className="rounded-lg border border-[#E2E6E1] px-2.5 py-1.5 text-xs font-medium text-[#121714] min-h-[36px]"
                    >
                      {p.active ? 'Suspend' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProviderId(p.id);
                        setProviderForm({
                          businessName: p.businessName,
                          contactName: p.contactName,
                          phone: p.phone,
                          whatsapp: p.whatsapp,
                          primaryServiceId: p.primaryServiceId,
                          serviceIds: p.serviceIds,
                          location: p.location,
                          availability: p.availability,
                          workingHours: p.workingHours,
                          priceLabel: p.priceLabel,
                          bio: p.bio,
                          verified: p.verified,
                          featured: p.featured,
                          active: p.active,
                        });
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6]"
                      aria-label={`Edit ${p.businessName}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProvider(p.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                      aria-label={`Delete ${p.businessName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-[#E2E6E1] bg-white p-8 text-center text-sm text-[#525B56]">
              No customer bookings yet.
            </div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="rounded-xl border border-[#E2E6E1] bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#525B56]">
                      {b.serviceName} · {b.paymentMethodName}
                      {b.paymentReference ? ` · Ref: ${b.paymentReference}` : ''}
                    </div>
                    <h3 className="font-medium text-[#121714]">
                      {b.customerName} ({b.customerPhone}) → {b.providerName}
                    </h3>
                    <p className="text-xs text-[#525B56]">
                      {b.pickupLocation} · {b.scheduledFor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteBooking(b.id)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                    aria-label="Delete booking"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E2E6E1]">
                  <label className="text-xs text-[#525B56] flex items-center gap-2">
                    Status
                    <select
                      value={b.status}
                      onChange={(e) => handleAdminUpdateBooking(b, e.target.value as BookingStatus, b.paymentStatus)}
                      className="rounded-md border border-[#E2E6E1] bg-white px-2.5 py-1.5 text-xs text-[#121714] min-h-[36px]"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </label>
                  <label className="text-xs text-[#525B56] flex items-center gap-2">
                    Payment
                    <select
                      value={b.paymentStatus}
                      onChange={(e) => handleAdminUpdateBooking(b, b.status, e.target.value as PaymentStatus)}
                      className="rounded-md border border-[#E2E6E1] bg-white px-2.5 py-1.5 text-xs text-[#121714] min-h-[36px]"
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="awaiting_verification">Awaiting Verification</option>
                      <option value="paid">Paid</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </label>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'admins' && (
        <div className="space-y-6">
          <form onSubmit={handleAddAdmin} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#121714]">Delegate developer admin</h2>
            <p className="text-xs text-[#525B56]">
              Primary owner: <strong>{ADMIN_EMAIL}</strong> (always has full access). You can grant other verified Firebase users full editing control by adding their UID below.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                type="text"
                required
                placeholder="Firebase User UID"
                value={adminUidInput}
                onChange={(e) => setAdminUidInput(e.target.value)}
                className="rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
              />
              <input
                type="email"
                required
                placeholder="Admin email"
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                className="rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
              />
              <input
                type="text"
                placeholder="Role label (optional)"
                value={adminLabelInput}
                onChange={(e) => setAdminLabelInput(e.target.value)}
                className="rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm min-h-[42px]"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white min-h-[44px]"
            >
              Grant admin access
            </button>
          </form>

          <div className="space-y-2">
            {admins.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#E2E6E1] bg-white p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#121714]">{a.email}</div>
                  <div className="text-xs text-[#525B56] font-mono">
                    {a.id} {a.label ? `· ${a.label}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAdmin(a.id)}
                  className="rounded-lg border border-[#E2E6E1] px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 min-h-[36px]"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
