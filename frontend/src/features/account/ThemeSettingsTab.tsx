import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../shared/theme/ThemeProvider';
import type { ThemePreference } from '../../shared/theme/themeUtils';

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Moon;
}> = [
  {
    value: 'dark',
    label: 'Dark (Signature)',
    description: 'Deep matte charcoal with warm champagne gold accents.',
    icon: Moon,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Warm stone and cream surfaces with high-contrast ink.',
    icon: Sun,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Automatically matches your operating system appearance.',
    icon: Monitor,
  },
];

export function ThemeSettingsTab() {
  const { preference, resolvedTheme, setTheme } = useTheme();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-[#f5f3ef]">Appearance</h2>
        <p className="mt-1 text-xs text-[#b6b3ac]">
          Choose how Swaply looks on this device. Active theme:{' '}
          <span className="font-semibold text-[#d6b685] capitalize">
            {resolvedTheme}
          </span>
          .
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Color theme"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
      >
        {THEME_OPTIONS.map(({ value, label, description, icon: Icon }) => {
          const isSelected = preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setTheme(value)}
              className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? 'border-[#d6b685] bg-[#24201a]'
                  : 'border-[#26282e] bg-[#181a1f] hover:border-[#363941]'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#151619] text-[#d6b685]">
                  <Icon className="h-4 w-4" />
                </span>
                {isSelected && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d6b685] text-[#141414]">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                )}
              </div>

              <p className="mt-3.5 text-sm font-semibold text-[#f5f3ef]">
                {label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#b6b3ac]">
                {description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}