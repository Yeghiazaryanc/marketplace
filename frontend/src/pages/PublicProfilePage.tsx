import { AlertCircle, ArrowLeft, RefreshCw, UserX } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAppSelector } from '../app/hooks';
import { useGetPublicProfileQuery } from '../features/account/accountApi';
import { ProfileView } from '../features/account/ProfileView';
import { parseApiError } from '../shared/utils/apiError';

function ProfilePageSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-6">
      <div className="overflow-hidden rounded-3xl border border-[#26282e] bg-[#151619]">
        <div className="h-36 w-full animate-pulse bg-[#1c1e22]" />
        <div className="p-6">
          <div className="h-6 w-48 animate-pulse rounded bg-[#23262d]" />
          <div className="mt-4 h-20 w-full animate-pulse rounded-2xl bg-[#181a1f]" />
        </div>
      </div>
      <div className="h-64 animate-pulse rounded-3xl border border-[#26282e] bg-[#151619]" />
    </div>
  );
}

export function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const currentUser = useAppSelector((state) => state.auth.user);

  const { data, isLoading, isError, error, isFetching, refetch } =
    useGetPublicProfileQuery(username ?? '', { skip: !username });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <ProfilePageSkeleton />
      </div>
    );
  }

  const parsedError = isError ? parseApiError(error) : null;
  if (!username || parsedError?.status === 404 || parsedError?.status === 400) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
            <UserX className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            User not found
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            We could not find a Swaply profile for{' '}
            <span className="font-medium text-[#f5f3ef]">@{username}</span>.
          </p>
          <Link
            to="/discover"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Discover</span>
          </Link>
        </div>
      </div>
    );
  }

  if (isError || !data?.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
          <h1 className="mt-4 text-xl font-bold text-[#f5f3ef]">
            Could not load profile
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            {parsedError?.message ?? 'Please try again.'}
          </p>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414]"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
            />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const isOwnProfile = Boolean(
    currentUser && currentUser.id === data.data.user.id
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#d6b685]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Discover</span>
        </Link>
      </div>
      <ProfileView profile={data.data} isOwnProfile={isOwnProfile} />
    </div>
  );
}