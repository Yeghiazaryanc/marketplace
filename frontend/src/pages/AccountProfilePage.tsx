import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAppSelector } from '../app/hooks';
import { useGetPublicProfileQuery } from '../features/account/accountApi';
import { ProfileView } from '../features/account/ProfileView';
import { parseApiError } from '../shared/utils/apiError';

export function AccountProfilePage() {
  const user = useAppSelector((state) => state.auth.user);
  const { data, isLoading, isError, error, isFetching, refetch } =
    useGetPublicProfileQuery(user?.username ?? '', {
      skip: !user?.username,
    });

  if (isLoading) {
    return (
      <div aria-hidden="true" className="space-y-6">
        <div className="h-72 animate-pulse rounded-3xl border border-[#26282e] bg-[#151619]" />
        <div className="h-56 animate-pulse rounded-3xl border border-[#26282e] bg-[#151619]" />
      </div>
    );
  }

  if (isError || !data?.data) {
    const parsed = parseApiError(error, 'Could not load your profile.');
    return (
      <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
        <h1 className="mt-3 text-lg font-semibold text-[#f5f3ef]">
          Unable to load profile
        </h1>
        <p className="mt-1 text-sm text-[#b6b3ac]">{parsed.message}</p>
        <button
          type="button"
          disabled={isFetching}
          onClick={() => void refetch()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-4 py-2.5 text-sm font-semibold text-[#141414]"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
          />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return <ProfileView profile={data.data} isOwnProfile />;
}