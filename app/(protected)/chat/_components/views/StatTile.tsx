import { Icon } from '@iconify/react';
import { UtilsIf } from '@/src/components/utils/If';
import { cn } from '@/src/libs/utils';

export function StatTile({ icon, label, value, hint, tone = 'default' }: { icon: string; label: string; value: React.ReactNode; hint?: string; tone?: 'default' | 'danger' | 'warning' }) {
  return (
    <div className="flex items-start gap-3 border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <span
        className={cn(
          'center-flex size-9 shrink-0 border',
          tone === 'danger' && 'border-red-200 text-red-600 dark:border-red-900 dark:text-red-300',
          tone === 'warning' && 'border-amber-200 text-amber-600 dark:border-amber-900 dark:text-amber-300',
          tone === 'default' && 'border-primary-200 text-primary-500 dark:border-primary-900 dark:text-primary-300',
        )}
      >
        <Icon
          icon={icon}
          className="size-[18px]"
        />
      </span>

      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {label}
        </span>

        <span className="text-xl font-semibold tabular text-gray-900 dark:text-gray-100">
          {value}
        </span>

        <UtilsIf condition={!!hint}>
          {() => (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </span>
          )}
        </UtilsIf>
      </div>
    </div>
  );
}
