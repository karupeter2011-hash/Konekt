import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Briefcase, CheckCircle2, Edit3, Plus, Phone, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  clampStr,
  formatPhoneHref,
  formatWhatsAppHref,
  type AvailabilityStatus,
  type Booking,
  type BookingStatus,
  type PaymentStatus,
  type Provider,
  type ServiceCategory,
} from '../types';

interface ProviderRegistrationViewProps {
  services: ServiceCategory[];
  myProviders: Provider[];
  incomingBookings: Booking[];
  catalogSeeded: boolean;
  onChanged: () => void;
}

const EMPTY_FORM = {
  businessName: '',
  contactName: '',
  phone: '',
  whatsapp: '',
  email: '',
  idReference: '',
  primaryServiceId: '',
  serviceIds: [] as string[],
  location: '',
  availability: 'available' as AvailabilityStatus,
  workingHours: 'Daily, 7:00 AM – 9:00 PM',
  priceLabel: '',
  bio: '',
};

export const ProviderRegistrationView: React.FC<ProviderRegistrationViewProps> = ({
  services,
  myProviders,
  incomingBookings,
  catalogSeeded,
  onChanged,
}) => {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const activeServices = services.filter((s) => s.active).sort((a, b) => a.sortOrder - b.sortOrder);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(myProviders.length === 0);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    primaryServiceId: activeServices[0]?.id || '',
    serviceIds: activeServices[0] ? [activeServices[0].id] : [],
    email: user?.email || '',
    contactName: user?.displayName || '',
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && !editingId && !form.email) {
      setForm((prev) => ({
        ...prev,
        email: prev.email || user.email || '',
        contactName: prev.contactName || user.displayName || '',
      }));
    }
  }, [user, editingId, form.email]);

  useEffect(() => {
    if (!form.primaryServiceId && activeServices[0]) {
      setForm((prev) => ({
        ...prev,
        primaryServiceId: activeServices[0].id,
        serviceIds: prev.serviceIds.length ? prev.serviceIds : [activeServices[0].id],
      }));
    }
  }, [activeServices, form.primaryServiceId]);

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#E9F3EE] text-[#0F6A4A] flex items-center justify-center mx-auto mb-4">
          <Briefcase className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#121714]">Register as a service provider</h2>
        <p className="mt-2 text-sm text-[#525B56] leading-relaxed">
          List your boda, car ride, airport shuttle, hotel, Airbnb, mu katale stall, mechanic, medical response, boutique, shopping, or rental service and receive customer requests directly.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-6 rounded-lg bg-[#0F6A4A] px-5 py-3 text-sm font-medium text-white hover:bg-[#0B5239] transition min-h-[44px]"
        >
          Sign in with Google to Register
        </button>
      </section>
    );
  }

  const startEdit = async (provider: Provider) => {
    setEditingId(provider.id);
    setShowForm(true);
    setFeedback(null);
    setErrorMsg(null);

    let privateEmail = user.email || '';
    let privateIdRef = '';
    try {
      const privSnap = await getDoc(doc(db, 'providerPrivate', provider.id));
      if (privSnap.exists()) {
        const d = privSnap.data();
        privateEmail = d.email || privateEmail;
        privateIdRef = d.idReference || '';
      }
    } catch {
      // Optional private lookup; keep defaults
    }

    setForm({
      businessName: provider.businessName,
      contactName: provider.contactName,
      phone: provider.phone,
      whatsapp: provider.whatsapp,
      email: privateEmail,
      idReference: privateIdRef,
      primaryServiceId: provider.primaryServiceId,
      serviceIds: provider.serviceIds,
      location: provider.location,
      availability: provider.availability,
      workingHours: provider.workingHours,
      priceLabel: provider.priceLabel,
      bio: provider.bio,
    });
  };

  const toggleService = (serviceId: string) => {
    setForm((prev) => {
      const exists = prev.serviceIds.includes(serviceId);
      let nextIds = exists ? prev.serviceIds.filter((id) => id !== serviceId) : [...prev.serviceIds, serviceId];
      if (nextIds.length > 12) nextIds = nextIds.slice(0, 12);
      const nextPrimary = nextIds.includes(prev.primaryServiceId) ? prev.primaryServiceId : nextIds[0] || '';
      return { ...prev, serviceIds: nextIds, primaryServiceId: nextPrimary };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);

    if (!catalogSeeded) {
      setErrorMsg('Provider registration is not open yet. Please check back shortly.');
      return;
    }

    if (form.serviceIds.length === 0 || !form.primaryServiceId) {
      setErrorMsg('Please select at least one service you provide.');
      return;
    }

    if (form.businessName.trim().length < 2 || form.phone.trim().length < 5 || form.location.trim().length < 2) {
      setErrorMsg('Please provide your business name, phone number, and location.');
      return;
    }

    setSaving(true);
    try {
      const docId = editingId || doc(collection(db, 'providers')).id;
      const orderedIds = Array.from(new Set([form.primaryServiceId, ...form.serviceIds])).slice(0, 12);
      const ts = serverTimestamp();

      if (editingId) {
        await updateDoc(doc(db, 'providers', editingId), {
          businessName: clampStr(form.businessName, 100),
          contactName: clampStr(form.contactName, 80),
          phone: clampStr(form.phone, 32),
          whatsapp: clampStr(form.whatsapp || form.phone, 32),
          primaryServiceId: form.primaryServiceId,
          serviceIds: orderedIds,
          location: clampStr(form.location, 140),
          availability: form.availability,
          workingHours: clampStr(form.workingHours, 120),
          priceLabel: clampStr(form.priceLabel, 80),
          bio: clampStr(form.bio, 500),
          updatedAt: ts,
        });

        await setDoc(
          doc(db, 'providerPrivate', editingId),
          {
            ownerId: user.uid,
            email: clampStr(form.email, 160),
            idReference: clampStr(form.idReference, 80),
            notes: '',
            createdAt: ts,
            updatedAt: ts,
          },
          { merge: false },
        ).catch(async () => {
          await updateDoc(doc(db, 'providerPrivate', editingId), {
            email: clampStr(form.email, 160),
            idReference: clampStr(form.idReference, 80),
            updatedAt: ts,
          });
        });
        setFeedback('Provider listing updated.');
      } else {
        await setDoc(doc(db, 'providers', docId), {
          ownerId: user.uid,
          businessName: clampStr(form.businessName, 100),
          contactName: clampStr(form.contactName, 80),
          phone: clampStr(form.phone, 32),
          whatsapp: clampStr(form.whatsapp || form.phone, 32),
          primaryServiceId: form.primaryServiceId,
          serviceIds: orderedIds,
          location: clampStr(form.location, 140),
          availability: form.availability,
          workingHours: clampStr(form.workingHours, 120),
          priceLabel: clampStr(form.priceLabel, 80),
          bio: clampStr(form.bio, 500),
          verified: isAdmin,
          featured: false,
          active: true,
          createdAt: ts,
          updatedAt: ts,
        });

        await setDoc(doc(db, 'providerPrivate', docId), {
          ownerId: user.uid,
          email: clampStr(form.email, 160),
          idReference: clampStr(form.idReference, 80),
          notes: '',
          createdAt: ts,
          updatedAt: ts,
        });
        setFeedback('Your provider profile is live! Our team can also verify or feature it anytime.');
      }

      setEditingId(null);
      setShowForm(false);
      onChanged();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'providers');
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error && wrapped.message.includes('Missing or insufficient permissions')
            ? 'Could not save listing. Verify your Google account email and confirm the catalog is initialized.'
            : 'Unable to save provider listing right now.',
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAvailability = async (provider: Provider, nextStatus: AvailabilityStatus) => {
    try {
      await updateDoc(doc(db, 'providers', provider.id), {
        availability: nextStatus,
        updatedAt: serverTimestamp(),
      });
      onChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `providers/${provider.id}`);
    }
  };

  const handleBookingUpdate = async (booking: Booking, status: BookingStatus, paymentStatus?: PaymentStatus) => {
    try {
      await updateDoc(doc(db, 'bookings', booking.id), {
        status,
        ...(paymentStatus ? { paymentStatus } : {}),
        updatedAt: serverTimestamp(),
      });
      onChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  return (
    <section className="max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E6E1] pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714]">Provider Portal</h1>
          <p className="mt-1 text-sm text-[#525B56]">
            Register your contact details, services, location, and live availability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm({
              ...EMPTY_FORM,
              primaryServiceId: activeServices[0]?.id || '',
              serviceIds: activeServices[0] ? [activeServices[0].id] : [],
              email: user.email || '',
              contactName: user.displayName || '',
            });
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F6A4A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] transition min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          Add service listing
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-[#0F6A4A]/25 bg-[#E9F3EE] px-4 py-3 text-sm text-[#0F6A4A]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {myProviders.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#121714]">Your Registered Listings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myProviders.map((p) => (
              <div key={p.id} className="rounded-2xl border border-[#E2E6E1] bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#525B56] flex items-center gap-1.5 flex-wrap">
                      <span>{p.location}</span>
                      <span aria-hidden="true">·</span>
                      <span>{p.verified ? 'Verified' : 'Pending verification'}</span>
                      {!p.active && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-700 font-medium">Suspended</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#121714] mt-0.5">{p.businessName}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E1] px-3 py-1.5 text-xs font-medium text-[#121714] hover:border-[#0F6A4A] min-h-[38px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>

                <div className="text-xs text-[#525B56] tabular-nums">
                  {p.phone} · {p.workingHours || 'Hours not set'}
                </div>

                <div className="pt-2 border-t border-[#E2E6E1] flex items-center gap-1 bg-[#F7F8F6] p-1 rounded-lg">
                  {(['available', 'busy', 'offline'] as AvailabilityStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleQuickAvailability(p, status)}
                      className={`flex-1 py-1.5 rounded-md text-xs font-medium capitalize transition min-h-[36px] ${
                        p.availability === status
                          ? 'bg-white text-[#0F6A4A] shadow-xs'
                          : 'text-[#525B56] hover:text-[#121714]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E2E6E1] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2E6E1] pb-4">
            <h2 className="font-display text-xl font-semibold text-[#121714]">
              {editingId ? 'Edit provider listing' : 'New provider registration'}
            </h2>
            {myProviders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                className="text-xs font-medium text-[#525B56] hover:text-[#121714]"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Business or rider name</span>
              <input
                type="text"
                required
                maxLength={100}
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                placeholder="e.g. SafeBoda Kampala Central or Mama Grace Katale"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Contact person</span>
              <input
                type="text"
                required
                maxLength={80}
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="Your full name"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Public phone number</span>
              <input
                type="tel"
                required
                maxLength={32}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+256 7XX XXX XXX"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">WhatsApp number</span>
              <input
                type="tel"
                maxLength={32}
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                placeholder="Same as phone if left blank"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Private email (hidden from public)</span>
              <input
                type="email"
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="provider@example.com"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">ID / license reference (private)</span>
              <input
                type="text"
                maxLength={80}
                value={form.idReference}
                onChange={(e) => setForm({ ...form, idReference: e.target.value })}
                placeholder="Optional for account verification"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-medium text-[#121714]">Services provided (select up to 12)</span>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {activeServices.map((s) => {
                const selected = form.serviceIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleService(s.id)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium text-left transition min-h-[42px] truncate ${
                      selected
                        ? 'border-[#0F6A4A] bg-[#E9F3EE] text-[#0F6A4A]'
                        : 'border-[#E2E6E1] bg-white text-[#525B56] hover:border-[#0F6A4A]/50'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Location / area served</span>
              <input
                type="text"
                required
                maxLength={140}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Ntinda, Kololo, Entebbe Road"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Current availability</span>
              <select
                value={form.availability}
                onChange={(e) => setForm({ ...form, availability: e.target.value as AvailabilityStatus })}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              >
                <option value="available">Available now</option>
                <option value="busy">Busy / limited</option>
                <option value="offline">Offline</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Working hours</span>
              <input
                type="text"
                maxLength={120}
                value={form.workingHours}
                onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                placeholder="e.g. 24/7 or Mon–Sat 8am–8pm"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Typical price / rate</span>
              <input
                type="text"
                maxLength={80}
                value={form.priceLabel}
                onChange={(e) => setForm({ ...form, priceLabel: e.target.value })}
                placeholder="e.g. From UGX 5,000"
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#121714]">Short description</span>
            <textarea
              maxLength={500}
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Share what makes your service reliable, vehicle details, specialties, or response time..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none resize-none"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto rounded-lg bg-[#0F6A4A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0B5239] disabled:opacity-60 transition min-h-[46px]"
          >
            {saving ? 'Saving...' : editingId ? 'Save changes' : 'Submit provider registration'}
          </button>
        </form>
      )}

      {incomingBookings.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#121714]">Incoming Customer Requests</h2>
          <div className="space-y-3">
            {incomingBookings.map((b) => {
              const isTerminal = b.status === 'completed' || b.status === 'cancelled';
              return (
                <div key={b.id} className="rounded-2xl border border-[#E2E6E1] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#525B56] flex items-center gap-1.5 flex-wrap">
                        <span>{b.serviceName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize font-medium text-[#121714]">{b.status.replace('_', ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{b.paymentMethodName} ({b.paymentStatus.replace('_', ' ')})</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#121714] mt-0.5">
                        {b.customerName} · {b.pickupLocation}
                      </h3>
                      <p className="text-xs text-[#525B56] mt-0.5">
                        {b.scheduledFor}
                        {b.paymentReference ? ` · Ref: ${b.paymentReference}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={formatPhoneHref(b.customerPhone)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E1] px-2.5 py-1.5 text-xs font-medium text-[#121714] min-h-[36px]"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                      <a
                        href={formatWhatsAppHref(b.customerPhone, `Hi ${b.customerName}, regarding your ${b.serviceName} request.`)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E1] px-2.5 py-1.5 text-xs font-medium text-[#121714] min-h-[36px]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                  {b.notes && <p className="text-sm text-[#525B56]">{b.notes}</p>}
                  {!isTerminal && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E6E1]">
                      {b.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleBookingUpdate(b, 'confirmed')}
                          className="rounded-lg bg-[#0F6A4A] px-3 py-1.5 text-xs font-medium text-white min-h-[36px]"
                        >
                          Confirm request
                        </button>
                      )}
                      {(b.status === 'confirmed' || b.status === 'pending') && (
                        <button
                          type="button"
                          onClick={() => handleBookingUpdate(b, 'in_progress')}
                          className="rounded-lg border border-[#0F6A4A] px-3 py-1.5 text-xs font-medium text-[#0F6A4A] min-h-[36px]"
                        >
                          Start service
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleBookingUpdate(b, 'completed', 'paid')}
                        className="rounded-lg border border-[#E2E6E1] bg-[#F7F8F6] px-3 py-1.5 text-xs font-medium text-[#121714] min-h-[36px]"
                      >
                        Mark paid &amp; complete
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookingUpdate(b, 'cancelled')}
                        className="rounded-lg border border-[#E2E6E1] px-3 py-1.5 text-xs font-medium text-red-700 min-h-[36px]"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
