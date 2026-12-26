import React, { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Calendar, MessageCircle, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { clampStr, formatPhoneHref, formatWhatsAppHref, type Booking, type Provider } from '../types';

interface MyBookingsViewProps {
  bookings: Booking[];
  providers: Provider[];
  loading: boolean;
  onExplore: () => void;
}

export const MyBookingsView: React.FC<MyBookingsViewProps> = ({
  bookings,
  providers,
  loading,
  onExplore,
}) => {
  const { user, signInWithGoogle } = useAuth();
  const [editingRefId, setEditingRefId] = useState<string | null>(null);
  const [refDraft, setRefDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#E9F3EE] text-[#0F6A4A] flex items-center justify-center mx-auto mb-4">
          <Calendar className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#121714]">Track your bookings</h2>
        <p className="mt-2 text-sm text-[#525B56] leading-relaxed">
          Sign in with Google to view your service requests, add MoMo Pay / Airtel Money / ATM references, and contact providers directly.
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

  const handleSaveRef = async (booking: Booking) => {
    const trimmed = clampStr(refDraft, 120);
    if (!trimmed) return;
    setBusyId(booking.id);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'bookings', booking.id), {
        paymentReference: trimmed,
        paymentStatus: 'awaiting_verification',
        updatedAt: serverTimestamp(),
      });
      setEditingRefId(null);
      setRefDraft('');
      setNotice('Payment reference submitted for verification.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (booking: Booking) => {
    setBusyId(booking.id);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setNotice(`Booking for ${booking.serviceName} cancelled.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E6E1] pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#121714]">My Bookings</h1>
          <p className="mt-1 text-sm text-[#525B56]">
            Follow your ride, stay, market order, mechanic, or emergency requests.
          </p>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="rounded-lg border border-[#E2E6E1] bg-white px-4 py-2 text-sm font-medium text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition min-h-[40px]"
        >
          Book another service
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#0F6A4A]/25 bg-[#E9F3EE] px-4 py-2.5 text-sm text-[#0F6A4A]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#525B56]">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6E1] bg-white p-10 text-center">
          <p className="font-display text-lg font-medium text-[#121714]">No bookings yet</p>
          <p className="mt-1 text-sm text-[#525B56]">
            Pick any service provider to request a ride, delivery, stay, or assistance.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 rounded-lg bg-[#0F6A4A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] transition"
          >
            Browse services
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const isTerminal = b.status === 'completed' || b.status === 'cancelled';
            return (
              <article key={b.id} className="rounded-2xl border border-[#E2E6E1] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#525B56] flex items-center gap-1.5 flex-wrap">
                      <span>{b.serviceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-medium text-[#121714]">{b.status.replace('_', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Payment: {b.paymentStatus.replace('_', ' ')}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#121714] mt-1">{b.providerName}</h3>
                  </div>
                  <div className="text-right text-sm tabular-nums font-medium text-[#121714]">
                    {b.amountEstimate}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#525B56] pt-2 border-t border-[#E2E6E1]">
                  <div>
                    <div className="font-medium text-[#121714]">Location</div>
                    <div className="mt-0.5">{b.pickupLocation}</div>
                  </div>
                  <div>
                    <div className="font-medium text-[#121714]">Schedule</div>
                    <div className="mt-0.5">{b.scheduledFor}</div>
                  </div>
                  <div>
                    <div className="font-medium text-[#121714]">Payment Option</div>
                    <div className="mt-0.5">
                      {b.paymentMethodName}
                      {b.paymentReference ? ` · Ref: ${b.paymentReference}` : ''}
                    </div>
                  </div>
                </div>

                {b.notes && <p className="text-sm text-[#525B56]">{b.notes}</p>}

                {editingRefId === b.id ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      value={refDraft}
                      onChange={(e) => setRefDraft(e.target.value)}
                      placeholder="Enter MoMo, Airtel Money, or ATM receipt ID"
                      maxLength={120}
                      className="flex-1 rounded-lg border border-[#E2E6E1] px-3 py-2 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[42px]"
                    />
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleSaveRef(b)}
                      className="rounded-lg bg-[#0F6A4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#0B5239] min-h-[42px]"
                    >
                      Save reference
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRefId(null)}
                      className="rounded-lg border border-[#E2E6E1] px-4 py-2 text-sm text-[#525B56] min-h-[42px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {!isTerminal && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRefId(b.id);
                            setRefDraft(b.paymentReference || '');
                          }}
                          className="rounded-lg border border-[#0F6A4A] px-3.5 py-2 text-xs font-medium text-[#0F6A4A] hover:bg-[#E9F3EE] transition min-h-[40px]"
                        >
                          {b.paymentReference ? 'Update payment ref' : 'Add payment reference'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => handleCancel(b)}
                          className="rounded-lg border border-[#E2E6E1] px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 transition min-h-[40px]"
                        >
                          Cancel booking
                        </button>
                      </>
                    )}
                    {(() => {
                      const matchedProvider = providers.find((p) => p.id === b.providerId);
                      if (!matchedProvider) return null;
                      return (
                        <>
                          <a
                            href={formatPhoneHref(matchedProvider.phone)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E1] px-3 py-2 text-xs text-[#525B56] hover:text-[#121714] min-h-[40px]"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Call provider
                          </a>
                          <a
                            href={formatWhatsAppHref(
                              matchedProvider.whatsapp || matchedProvider.phone,
                              `Booking ${b.serviceName} - ${b.providerName}`,
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E1] px-3 py-2 text-xs text-[#525B56] hover:text-[#121714] min-h-[40px]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </>
                      );
                    })()}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
