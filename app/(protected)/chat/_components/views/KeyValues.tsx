import { UtilsFor } from '@/src/components/utils/For';

export function KeyValues({ entries }: { entries: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      <UtilsFor
        each={entries}
        eachKey={({ item }) => item.label}
      >
        {({ item }) => (
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-gray-500 dark:text-gray-400">
              {item.label}
            </dt>

            <dd className="text-sm text-gray-900 dark:text-gray-100">
              {item.value}
            </dd>
          </div>
        )}
      </UtilsFor>
    </dl>
  );
}
