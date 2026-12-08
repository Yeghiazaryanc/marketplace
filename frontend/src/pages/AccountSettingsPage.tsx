import { Lock, Moon, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { useAppSelector } from '../app/hooks';
import { ProfileSettingsTab } from '../features/account/ProfileSettingsTab';
import { SecuritySettingsTab } from '../features/account/SecuritySettingsTab';
import { ThemeSettingsTab } from '../features/account/ThemeSettingsTab';

type SettingsTabKey = 'profile' | 'security' | 'theme';

const SETTINGS_TABS: Array<{
  key: SettingsTabKey;
  label: string;
  icon: typeof UserIcon;
}> = [
  { key: 'profile', label: 'Profile', icon: UserIcon },
  { key: 'security', label: 'Security', icon: Lock },
  { key: 'theme', label: 'Theme', icon: Moon },
];

export function AccountSettingsPage() {
  const user = useAppSelector((state) => state.auth.user);
  const [activeTab, setActiveTab] = useState<SettingsTabKey>('profile');

  if (!user) return null;

  return (
    <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
      <div className="border-b border-[#22242a] pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#b6b3ac]">
          Manage your profile details, account security, and theme preferences.
        </p>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Settings tabs"
          className="mt-5 flex flex-wrap gap-2"
        >
          {SETTINGS_TABS.map(({ key, label, icon: Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                    : 'border-transparent bg-[#181a1f] text-[#d2cfc8] hover:border-[#2c2f36] hover:text-[#f5f3ef]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6">
        {activeTab === 'profile' && (
          <ProfileSettingsTab key={user.id} user={user} />
        )}
        {activeTab === 'security' && (
          <SecuritySettingsTab isDemo={user.isDemo} />
        )}
        {activeTab === 'theme' && <ThemeSettingsTab />}
      </div>
    </div>
  );
}