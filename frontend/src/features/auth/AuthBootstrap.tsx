import { ShoppingBag } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { useAppSelector } from '../../app/hooks';
import { useRefreshSessionMutation } from './authApi';

interface AuthBootstrapProps {
  children: ReactNode;
}

export function AuthBootstrap({ children }: AuthBootstrapProps) {
  const isBootstrapping = useAppSelector((state) => state.auth.isBootstrapping);
  const [refreshSession] = useRefreshSessionMutation();
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    void refreshSession();
  }, [refreshSession]);

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0e0f11] text-[#f5f3ef]">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d6b685]/15 text-[#d6b685]">
            <ShoppingBag className="h-5 w-5 animate-pulse" />
          </span>
          <span className="text-lg font-semibold tracking-tight">Swaply</span>
        </div>
        <div className="mt-5 h-1 w-28 overflow-hidden rounded-full bg-[#1c1e22]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#d6b685]" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}