import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { dismissToast, type ToastItem } from './toastSlice';

function ToastCard({ item }: { item: ToastItem }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      dispatch(dismissToast(item.id));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [dispatch, item.id]);

  const icon =
    item.variant === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
    ) : item.variant === 'error' ? (
      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
    ) : (
      <Info className="h-4 w-4 shrink-0 text-[#d6b685]" />
    );

  return (
    <div
      role="status"
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-[#2c2f36] bg-[#17191d]/95 p-3.5 shadow-2xl backdrop-blur"
    >
      <div className="mt-0.5">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#f5f3ef]">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs text-[#b6b3ac]">{item.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => dispatch(dismissToast(item.id))}
        aria-label="Dismiss notification"
        className="rounded-md p-1 text-[#8b8882] transition hover:bg-white/5 hover:text-[#f5f3ef]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const items = useAppSelector((state) => state.toast.items);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2.5 sm:right-6 sm:bottom-6"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}