import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

interface PendingConciergeRequest {
  id: number;
  query: string;
}

interface ConciergeContextValue {
  isOpen: boolean;
  pendingRequest: PendingConciergeRequest | null;
  openConcierge: (initialQuery?: string) => void;
  closeConcierge: () => void;
  consumePendingRequest: () => void;
}

const ConciergeContext = createContext<ConciergeContextValue | null>(null);

export function ConciergeProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingRequest, setPendingRequest] =
    useState<PendingConciergeRequest | null>(null);

  const openConcierge = useCallback((initialQuery?: string) => {
    const trimmed = initialQuery?.trim();
    if (trimmed) {
      setPendingRequest({ id: Date.now(), query: trimmed });
    }
    setIsOpen(true);
  }, []);

  const closeConcierge = useCallback(() => {
    setIsOpen(false);
  }, []);

  const consumePendingRequest = useCallback(() => {
    setPendingRequest(null);
  }, []);

  const value = useMemo<ConciergeContextValue>(
    () => ({
      isOpen,
      pendingRequest,
      openConcierge,
      closeConcierge,
      consumePendingRequest,
    }),
    [isOpen, pendingRequest, openConcierge, closeConcierge, consumePendingRequest]
  );

  return (
    <ConciergeContext.Provider value={value}>
      {children}
    </ConciergeContext.Provider>
  );
}

export function useConcierge(): ConciergeContextValue {
  const ctx = useContext(ConciergeContext);
  if (!ctx) {
    throw new Error('useConcierge must be used within a ConciergeProvider');
  }
  return ctx;
}