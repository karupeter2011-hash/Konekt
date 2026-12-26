import React, { useMemo, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Check, Copy, CreditCard, Phone, Smartphone, X, Banknote } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { clampStr, formatPhoneHref, type PaymentMethod, type Provider, type ServiceCategory } from '../types';

interface BookingSheetProps {
  provider: Provider;
  services: ServiceCategory[];
  paymentMethods: PaymentMethod[];
  catalogSeeded: boolean;
  initialServiceId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const BookingSheet: React.FC<BookingSheetProps> = ({
  provider,
  services,
  paymentMethods,
  catalogSeeded,
  initialServiceId,
  onClose,
  onSuccess,
}) => {
  const { user, signInWithGoogle } = useAuth();
  const activeMethods = useMemo(
    () => paymentMethods.filter((m) => m.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [paymentMethods],
  );
  const providerServices = useMemo(
    () => services.filter((s) => provider.serviceIds.includes(s.id) || s.id === provider.primaryServiceId),
    [services, provider],
  );

  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId && providerServices.some((s) => s.id === initialServiceId)
      ? initialServiceId
      : provider.primaryServiceId,
  );
  const [selectedMethodId, setSelectedMethodId] = useState(activeMethods[0]?.id || '');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [scheduledFor, setScheduledFor] = useState('Right now');
  const [notes, setNotes] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedMethod = activeMethods.find((m) => m.id === selectedMethodId) || activeMethods[0];
  const selectedService =
    providerServices.find((s) => s.id === selectedServiceId) ||
    services.find((s) => s.id === selectedServiceId);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in some contexts; ignore gracefully
    }
  };

  const renderPaymentIcon = (codeType: PaymentMethod['codeType']) => {
    switch (codeType) {
      case 'momo':
      case 'airtel':
        return <Smartphone className="w-4 h-4 shrink-0" />;
      case 'atm':
      case 'card':
        return <CreditCard className="w-4 h-4 shrink-0" />;
      default:
        return <Banknote className="w-4 h-4 shrink-0" />;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      await signInWithGoogle();
      return;
    }

    if (!catalogSeeded) {
      setErrorMsg('Bookings are not open yet. Please check back shortly.');
      return;
    }

    if (!selectedService || !selectedMethod) {
      setErrorMsg('Please select a service and a payment option.');
      return;
    }

    if (customerName.trim().length < 2 || customerPhone.trim().length < 5 || pickupLocation.trim().length < 2) {
      setErrorMsg('Please enter your name, contact phone, and location.');
      return;
    }

    setSubmitting(true);
    try {
      const refTrimmed = clampStr(paymentReference, 120);
      await addDoc(collection(db, 'bookings'), {
        customerId: user.uid,
        customerName: clampStr(customerName, 100),
        customerPhone: clampStr(customerPhone, 32),
        providerId: provider.id,
        providerOwnerId: provider.ownerId,
        providerName: clampStr(provider.businessName, 100),
        serviceId: selectedService.id,
        serviceName: clampStr(selectedService.name, 80),
        pickupLocation: clampStr(pickupLocation, 200),
        scheduledFor: clampStr(scheduledFor || 'As soon as possible', 80),
        notes: clampStr(notes, 500),
        amountEstimate: clampStr(provider.priceLabel || selectedService.startingPriceLabel || 'Agreed with provider', 60),
        paymentMethodId: selectedMethod.id,
        paymentMethodName: clampStr(selectedMethod.name, 60),
        paymentReference: refTrimmed,
        paymentStatus: refTrimmed ? 'awaiting_verification' : 'unpaid',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onSuccess();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, 'bookings');
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error && wrapped.message.includes('Missing or insufficient permissions')
            ? 'Booking could not be saved. Make sure your Google account email is verified and the catalog is initialized.'
            : 'Unable to submit booking right now. Please try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E6E1] max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-4 pb-4 border-b border-[#E2E6E1] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-xs text-[#525B56] flex items-center gap-1.5 flex-wrap">
              <span>{provider.location}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{provider.availability}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-[#121714] mt-0.5 truncate">
              Book {provider.businessName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6] shrink-0"
            aria-label="Close booking form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 py-2 border-b border-[#E2E6E1] text-sm">
            <div>
              <div className="text-xs text-[#525B56]">Direct provider line</div>
              <div className="font-medium text-[#121714] tabular-nums">{provider.phone}</div>
            </div>
            <a
              href={formatPhoneHref(provider.phone)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E1] px-3 py-2 text-xs font-medium text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition min-h-[40px]"
            >
              <Phone className="w-3.5 h-3.5" />
              Call now
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Service needed</span>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              >
                {providerServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">When do you need it?</span>
              <input
                type="text"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                placeholder="e.g. Today 4:30 PM"
                maxLength={80}
                required
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Your name</span>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full name"
                maxLength={100}
                required
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#121714]">Your phone number</span>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+256 7XX XXX XXX"
                maxLength={32}
                required
                className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#121714]">Pickup / delivery / service location</span>
            <input
              type="text"
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              placeholder="e.g. Nakawa, near Spear Motors"
              maxLength={200}
              required
              className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#121714]">Request details (optional)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Destination, shopping list, room dates, vehicle issue, or urgent details..."
              maxLength={500}
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none resize-none"
            />
          </label>

          <div className="pt-2 border-t border-[#E2E6E1]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-[#121714]">Payment option</span>
              <span className="text-xs text-[#525B56] tabular-nums">
                {provider.priceLabel || selectedService?.startingPriceLabel || 'Confirm rate with provider'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {activeMethods.map((method) => {
                const active = selectedMethod?.id === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setSelectedMethodId(method.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition min-h-[44px] ${
                      active
                        ? 'border-[#0F6A4A] bg-[#E9F3EE] text-[#0F6A4A]'
                        : 'border-[#E2E6E1] bg-white text-[#121714] hover:border-[#0F6A4A]/50'
                    }`}
                  >
                    {renderPaymentIcon(method.codeType)}
                    <span className="truncate">{method.name}</span>
                  </button>
                );
              })}
            </div>

            {selectedMethod && (
              <div className="mt-3 rounded-xl bg-[#F7F8F6] border border-[#E2E6E1] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-[#525B56]">{selectedMethod.accountName}</div>
                    <div className="font-mono text-sm font-semibold text-[#121714] truncate">
                      {selectedMethod.merchantCode || 'Contact support for code'}
                    </div>
                  </div>
                  {selectedMethod.merchantCode && (
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedMethod.merchantCode, selectedMethod.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E6E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121714] hover:border-[#0F6A4A] min-h-[36px] shrink-0"
                    >
                      {copiedId === selectedMethod.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#0F6A4A]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  )}
                </div>
                {selectedMethod.ussdHint && (
                  <p className="text-xs font-medium text-[#0F6A4A]">{selectedMethod.ussdHint}</p>
                )}
                <p className="text-xs text-[#525B56] leading-relaxed">{selectedMethod.instructions}</p>

                <label className="block pt-2">
                  <span className="text-xs font-medium text-[#121714]">
                    Payment transaction reference (optional now)
                  </span>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Paste MoMo, Airtel Money, or ATM slip ID"
                    maxLength={120}
                    className="mt-1 w-full rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-sm text-[#121714] focus:border-[#0F6A4A] focus:outline-none min-h-[42px]"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="pt-2 pb-safe">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0F6A4A] py-3 text-sm font-semibold text-white hover:bg-[#0B5239] disabled:opacity-60 transition min-h-[48px]"
            >
              {!user
                ? 'Sign in with Google to Book'
                : submitting
                  ? 'Sending booking...'
                  : `Confirm Booking via ${selectedMethod?.name || 'Payment'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
