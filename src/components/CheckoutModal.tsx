import React, { useState } from "react";
import { Service } from "../types";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { X, CreditCard, Ship, Calendar, User, ShoppingBag, ShieldCheck, CheckCircle2, RefreshCw } from "lucide-react";

interface CheckoutModalProps {
  service: Service;
  onClose: () => void;
  onSuccess: (orderId: string) => void;
}

export default function CheckoutModal({ service, onClose, onSuccess }: CheckoutModalProps) {
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentUser = auth.currentUser;

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!currentUser) {
      setError("Please sign in first (use the simulation quick profiles at the top) to book a service!");
      setLoading(false);
      return;
    }

    try {
      const ordersPath = "orders";
      
      // Strict keys matching firestore.rules validOrder constraint
      const orderPayload = {
        serviceId: service.id,
        serviceName: service.name,
        price: Number(service.price),
        customerId: currentUser.uid,
        customerName: currentUser.displayName || currentUser.email?.split("@")[0] || "Default Client",
        status: "pending" as const,
        notes: notes.trim() || "No additional instructions.",
        createdAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, ordersPath), orderPayload);
      
      onSuccess(docRef.id);
    } catch (err: any) {
      console.error("Order submission failure:", err);
      try {
        // Parse custom JSON structure if thrown by our helper
        const parsed = JSON.parse(err.message);
        setError(`Database validation error: ${parsed.error}`);
      } catch {
        setError(err.message || "Failed to finalize project order. Verify key configurations and authentication.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-stone-900/65 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans leading-normal">
      <div className="bg-white rounded-xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col md:max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-stone-900" />
            <h3 className="font-bold text-stone-900 text-sm tracking-tight uppercase">
              Secure Service Checkout
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 px-1.5 bg-stone-100 hover:bg-stone-200 text-stone-500 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <form onSubmit={handleConfirmBooking} className="p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 bg-red-50 text-red-700 text-xs border border-red-150 rounded-lg leading-relaxed">
              <strong>Check Failure:</strong> {error}
            </div>
          )}

          {/* Service Snapshot Card */}
          <div className="bg-stone-50 border border-stone-200/80 p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] bg-stone-200/80 text-stone-700 px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                {service.category} Package
              </span>
              <span className="font-mono text-sm font-black text-stone-900">
                ${service.price} Flat Rate
              </span>
            </div>

            <div>
              <h4 className="font-bold text-stone-850 text-sm mb-1">{service.name}</h4>
              <p className="text-stone-500 text-xs leading-relaxed">{service.description}</p>
            </div>

            <div className="text-[11px] text-stone-400 font-medium">
              Provider name: <span className="text-stone-600 font-bold">{service.providerName}</span>
            </div>
          </div>

          {/* Secure details form */}
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Authorized Customer Profile
              </label>
              {currentUser ? (
                <div className="flex items-center gap-2 bg-stone-50 border border-stone-250 p-2 px-3.5 rounded-lg text-xs leading-tight">
                  <div className="w-5 h-5 rounded-full bg-stone-900 text-white flex items-center justify-center font-bold text-[10px] uppercase">
                    {currentUser.displayName?.charAt(0) || "U"}
                  </div>
                  <div>
                    <span className="font-bold text-stone-800">
                      {currentUser.displayName || currentUser.email?.split("@")[0]}
                    </span>
                    <span className="text-[9px] text-stone-400 block font-mono">
                      UID: {currentUser.uid}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 text-amber-800 border border-amber-250 rounded-lg text-xs font-semibold">
                  No account context detected. Please select "Client Persona" (Amit) or "Worker Persona" in the top bar to simulate.
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
                Special Delivery Instructions (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Specify preferred timing, site-specific access directions or gates, or particular material needs (cotton vs leather, etc.)"
                className="w-full bg-stone-50 outline-none border border-stone-200 rounded-lg px-3.5 py-2.5 text-xs text-stone-900 font-medium placeholder:text-stone-400 focus:ring-1 focus:ring-stone-500 font-sans"
              />
              <span className="text-[10px] text-stone-400 font-mono flex justify-end mt-1">
                {notes.length}/1000 characters limit
              </span>
            </div>
          </div>

          <div className="bg-emerald-50/60 border border-emerald-100 rounded-lg p-3 text-[11px] text-emerald-800 flex items-start gap-2 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>Zero-Trust Booking Guarantee:</strong> Funds will be held securely in escrow pending provider confirmation. Your status is initialized strictly to <span className="font-bold">pending</span> as demanded by network verification.
            </span>
          </div>

          {/* Checkout controls */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="bg-stone-50 border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold py-2.5 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !currentUser}
              className="bg-stone-900 hover:bg-stone-850 text-white text-xs font-bold py-2.5 rounded-lg disabled:opacity-40 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              {loading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
              )}
              Confirm Booking (Pay)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
