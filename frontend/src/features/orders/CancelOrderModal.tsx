import { AlertTriangle, Loader2, X } from 'lucide-react';

interface CancelOrderModalProps {
  isOpen: boolean;
  listingTitle: string;
  isCancelling: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function CancelOrderModal({
  isOpen,
  listingTitle,
  isCancelling,
  onConfirm,
  onClose,
}: CancelOrderModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-order-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!isCancelling) onClose();
        }}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#2c2f36] bg-[#151619] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <button
            type="button"
            disabled={isCancelling}
            onClick={onClose}
            aria-label="Close cancel reservation modal"
            className="rounded-lg p-1.5 text-[#8b8882] transition hover:bg-white/5 hover:text-[#f5f3ef] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="cancel-order-modal-title"
          className="mt-4 text-lg font-semibold text-[#f5f3ef]"
        >
          Cancel this reservation?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#b6b3ac]">
          This will cancel your pending checkout for{' '}
          <span className="font-medium text-[#f5f3ef]">“{listingTitle}”</span>{' '}
          and immediately release the item back to the marketplace.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isCancelling}
            onClick={onClose}
            className="h-10 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#4b4f5a] disabled:opacity-50"
          >
            Keep reservation
          </button>
          <button
            type="button"
            disabled={isCancelling}
            onClick={onConfirm}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
          >
            {isCancelling && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isCancelling ? 'Cancelling...' : 'Cancel Reservation'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}