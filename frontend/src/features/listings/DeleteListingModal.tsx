import { AlertTriangle, Loader2, X } from 'lucide-react';

interface DeleteListingModalProps {
  isOpen: boolean;
  listingTitle: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteListingModal({
  isOpen,
  listingTitle,
  isDeleting,
  onConfirm,
  onClose,
}: DeleteListingModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-listing-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!isDeleting) onClose();
        }}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#2c2f36] bg-[#151619] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#8b8882] transition hover:bg-white/5 hover:text-[#f5f3ef] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="delete-listing-title"
          className="mt-4 text-lg font-semibold text-[#f5f3ef]"
        >
          Delete this listing?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#b6b3ac]">
          You are about to permanently remove{' '}
          <span className="font-medium text-[#f5f3ef]">“{listingTitle}”</span>.
          This action cannot be undone.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="h-10 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#4b4f5a] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
          >
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isDeleting ? 'Deleting...' : 'Delete listing'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}