import 'server-only';

import { NextResponse } from 'next/server';
import { MESSAGES } from '@/libs/api';
import type { ApiMessage } from '@/shared/types/api';

export const WRITE_RATE_LIMIT = { limit: 60, duration: 60 };
export const READ_RATE_LIMIT = { limit: 300, duration: 60 };
export const CHAT_RATE_LIMIT = { limit: 20, duration: 60 };

export function clientIp(request: Request): string | null {
  const realIp = request.headers.get('x-real-ip')?.trim();

  if (realIp) return realIp;

  return request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null;
}

type RateLimitOptions = {
  scope: string;
  identifier?: string;
  limit?: number;
  duration?: number;
};

function rateLimitKey(request: Request, { scope, identifier }: RateLimitOptions): string {
  return `rate-limit:${scope}:${identifier ?? clientIp(request) ?? 'local'}`;
}

type Bucket = { count: number; resetAt: number };

const globalForRateLimit = globalThis as typeof globalThis & { __wlscRateLimitBuckets?: Map<string, Bucket> };

const buckets = globalForRateLimit.__wlscRateLimitBuckets ??= new Map();

let lastSweep = 0;

// Processo único (o modelo local já limita a escala): contadores em memória bastam.
export async function isRateLimited(request: Request, options: RateLimitOptions, now = Date.now()): Promise<number | null> {
  const key = rateLimitKey(request, options);
  const limit = options.limit ?? WRITE_RATE_LIMIT.limit;
  const duration = options.duration ?? WRITE_RATE_LIMIT.duration;

  if (now - lastSweep > 60_000) {
    lastSweep = now;

    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + duration * 1000 });
    return null;
  }

  bucket.count += 1;

  return bucket.count <= limit ? null : Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
}

export function clearInMemoryRateLimits() {
  buckets.clear();
}

export function rateLimitResponse(retryAfter: number, message: ApiMessage = MESSAGES.tooManyRequests) {
  return NextResponse.json(
    {
      success: false,
      message,
      data: null,
    },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfter) },
    },
  );
}
