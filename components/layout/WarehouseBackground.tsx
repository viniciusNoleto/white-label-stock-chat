import { UtilsFor } from '@/src/components/utils/For';
import { cn } from '@/src/libs/utils';

type CargoBox = { width: number; height: number; tone: number };

const CARGO: CargoBox[][] = [
  [{ width: 44, height: 30, tone: 0 }],
  [{ width: 40, height: 26, tone: 2 }, { width: 56, height: 34, tone: 1 }],
  [{ width: 34, height: 24, tone: 3 }],
  [{ width: 60, height: 38, tone: 2 }],
  [{ width: 48, height: 22, tone: 3 }, { width: 48, height: 30, tone: 0 }],
  [{ width: 38, height: 38, tone: 1 }],
  [{ width: 36, height: 24, tone: 0 }, { width: 52, height: 28, tone: 3 }],
  [{ width: 42, height: 32, tone: 2 }],
];

const TONES = [
  'bg-primary-200 border-primary-300 dark:bg-primary-900 dark:border-primary-800',
  'bg-primary-400 border-primary-500 dark:bg-primary-700 dark:border-primary-600',
  'bg-stone-200 border-stone-300 dark:bg-neutral-800 dark:border-neutral-700',
  'bg-primary-100 border-primary-200 dark:bg-primary-950 dark:border-primary-900',
];

export function WarehouseBackground() {
  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden pointer-events-none"
    >
      <div className="absolute inset-0 bg-blueprint mask-[radial-gradient(ellipse_at_top,black_25%,transparent_80%)]" />

      <div className="absolute -top-48 left-1/2 size-176 -translate-x-1/2 rounded-full bg-primary-500/10 blur-3xl dark:bg-primary-500/15" />

      <div className="absolute inset-x-0 bottom-0 flex flex-col">
        <div className="flex w-max animate-conveyor">
          <UtilsFor each={[0, 1]}>
            {() => (
              <div className="flex w-[max(100vw,1400px)] items-end justify-around px-8">
                <UtilsFor each={CARGO}>
                  {({ item: pallet }) => (
                    <div className="flex flex-col items-center">
                      <UtilsFor each={pallet}>
                        {({ item: box }) => (
                          <span
                            className={cn('relative block rounded-[3px] border', TONES[box.tone])}
                            style={{ width: box.width, height: box.height }}
                          >
                            <span className="absolute inset-y-0 left-1/2 w-[18%] -translate-x-1/2 bg-black/8 dark:bg-white/8" />

                            <span className="absolute right-1 bottom-1 h-1.5 w-3 rounded-[1px] bg-white/70 dark:bg-white/20" />
                          </span>
                        )}
                      </UtilsFor>

                      <span className="block h-1.5 w-16 rounded-[1px] bg-stone-400/70 dark:bg-neutral-700" />
                    </div>
                  )}
                </UtilsFor>
              </div>
            )}
          </UtilsFor>
        </div>

        <div className="h-3 bg-conveyor-belt animate-conveyor-belt border-y border-stone-400/60 dark:border-neutral-700" />

        <div className="h-2 bg-hazard-stripes opacity-60" />
      </div>
    </div>
  );
}
