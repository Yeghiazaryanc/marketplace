import {
  AlertCircle,
  Compass,
  Loader2,
  Receipt,
  Undo2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { useCancelOrderMutation } from '../features/orders/ordersApi';
import { classifyCancelReleaseOutcome } from '../features/orders/orderUtils';
import { baseApi } from '../shared/api/baseApi';
import { parseApiError } from '../shared/utils/apiError';

type CancelPageState =
  | { status: 'RELEASING' }
  | { status: 'RELEASED' }
  | { status: 'ERROR'; message: string };

export function CheckoutCancelPage() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id')?.trim() ?? '';
  const dispatch = useAppDispatch();

  const [cancelOrder] = useCancelOrderMutation();
  const triggeredOrderIdRef = useRef<string | null>(null);

  const [pageState, setPageState] = useState<CancelPageState>(() =>
    orderId
      ? { status: 'RELEASING' }
      : { status: 'RELEASED' }
  );

  useEffect(() => {
    if (!orderId) {
      setPageState({ status: 'RELEASED' });
      return;
    }

    // StrictMode guard: trigger automatic reservation release strictly once per orderId
    if (triggeredOrderIdRef.current === orderId) {
      return;
    }
    triggeredOrderIdRef.current = orderId;

    const release = async () => {
      try {
        await cancelOrder(orderId).unwrap();
        setPageState({ status: 'RELEASED' });
      } catch (err: unknown) {
        const apiErr = parseApiError(
          err,
          'We could not release the reservation automatically.'
        );
        const outcome = classifyCancelReleaseOutcome(false, apiErr.status);

        if (outcome === 'ALREADY_RELEASED') {
          dispatch(
            baseApi.util.invalidateTags([
              { type: 'Orders', id: 'LIST' },
              { type: 'Orders', id: orderId },
              { type: 'Listings', id: 'LIST' },
              { type: 'Listings', id: 'MINE' },
            ])
          );
          setPageState({ status: 'RELEASED' });
          return;
        }

        setPageState({ status: 'ERROR', message: apiErr.message });
      }
    };

    void release();
  }, [orderId, cancelOrder, dispatch]);

  if (pageState.status === 'RELEASING') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Releasing your reservation...
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            Cancelling checkout and making the item available again.
          </p>
        </div>
      </div>
    );
  }

  if (pageState.status === 'ERROR') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Checkout cancelled
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">{pageState.message}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/account/purchases"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414]"
            >
              <Receipt className="h-4 w-4" />
              <span>View My Purchases</span>
            </Link>
            <Link
              to="/discover"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef]"
            >
              <Compass className="h-4 w-4 text-[#d6b685]" />
              <span>Back to Discover</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10 text-center shadow-2xl">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
          <Undo2 className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
          Checkout cancelled — your reservation has been released
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#b6b3ac]">
          No payment was taken, and the item has been returned to the
          marketplace immediately.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/discover"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
          >
            <Compass className="h-4 w-4" />
            <span>Back to Discover</span>
          </Link>
          <Link
            to="/account/purchases"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60"
          >
            <Receipt className="h-4 w-4 text-[#d6b685]" />
            <span>View My Purchases</span>
          </Link>
        </div>
      </div>
    </div>
  );
}