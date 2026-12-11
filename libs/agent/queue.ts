import 'server-only';

type Waiter = { resolve: () => void; onPosition?: (position: number) => void };

const globalForQueue = globalThis as typeof globalThis & { __wlscInference?: { running: number; waiters: Waiter[] } };

const state = globalForQueue.__wlscInference ??= { running: 0, waiters: [] };

const CONCURRENCY = 1;

function notifyPositions() {
  state.waiters.forEach((waiter, index) => waiter.onPosition?.(index + 1));
}

// Um modelo local atende uma geração por vez: as demais esperam em fila e veem a posição.
export async function withInferenceSlot<T>(task: () => Promise<T>, onPosition?: (position: number) => void): Promise<T> {
  if (state.running >= CONCURRENCY) {
    await new Promise<void>(resolve => {
      state.waiters.push({ resolve, onPosition });
      notifyPositions();
    });
  }

  state.running += 1;

  try {
    return await task();
  } finally {
    state.running -= 1;
    state.waiters.shift()?.resolve();
    notifyPositions();
  }
}
