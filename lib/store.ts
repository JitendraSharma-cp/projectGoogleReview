import { Redis } from "@upstash/redis";
import { env, log, safeErr } from "./env";
import { seedState } from "./seed";
import type { DemoState } from "./types";

const KEY = "creatpix:feedback-engine:state:v1";
const TTL_SECONDS = 60 * 60 * 24 * 7;

interface Globals {
  __cpxState?: DemoState;
  __cpxRedisError?: string | undefined;
  __cpxQueue?: Promise<unknown>;
}
const g = globalThis as unknown as Globals;

let redisClient: Redis | null = null;
let redisKey = "";

function getRedis(): Redis | null {
  const url = env.redisUrl;
  const token = env.redisToken;
  if (!url || !token) return null;
  const sig = url + "|" + token.length;
  if (!redisClient || redisKey !== sig) {
    try {
      redisClient = new Redis({ url, token });
      redisKey = sig;
    } catch (e) {
      g.__cpxRedisError = safeErr(e);
      return null;
    }
  }
  return redisClient;
}

export function redisConfigured(): boolean {
  return Boolean(env.redisUrl && env.redisToken);
}

export function redisLastError(): string | undefined {
  return g.__cpxRedisError;
}

function memState(): DemoState {
  if (!g.__cpxState) g.__cpxState = seedState();
  return g.__cpxState;
}

function normalize(s: DemoState | null | undefined): DemoState | null {
  if (!s || !Array.isArray(s.clients) || !Array.isArray(s.escalations)) return null;
  s.runtime = s.runtime ?? { gemini: {}, whatsapp: {}, sheets: {} };
  s.runtime.gemini = s.runtime.gemini ?? {};
  s.runtime.whatsapp = s.runtime.whatsapp ?? {};
  s.runtime.sheets = s.runtime.sheets ?? {};
  s.pmsEvents = Array.isArray(s.pmsEvents) ? s.pmsEvents : [];
  return s;
}

export async function loadState(): Promise<DemoState> {
  const redis = getRedis();
  if (redis) {
    try {
      const stored = normalize(await redis.get<DemoState>(KEY));
      g.__cpxRedisError = undefined;
      if (stored) return stored;
      const fresh = seedState();
      await redis.set(KEY, fresh, { ex: TTL_SECONDS });
      return fresh;
    } catch (e) {
      g.__cpxRedisError = safeErr(e);
      log.warn("redis", `Redis unavailable, using in-memory state: ${g.__cpxRedisError}`);
    }
  }
  return memState();
}

async function saveState(state: DemoState): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(KEY, state, { ex: TTL_SECONDS });
      g.__cpxRedisError = undefined;
      return;
    } catch (e) {
      g.__cpxRedisError = safeErr(e);
      log.warn("redis", `Redis write failed, kept in memory only: ${g.__cpxRedisError}`);
    }
  }
  g.__cpxState = state;
}

/**
 * Read-modify-write. Serialized within one server instance; across instances
 * last write wins (fine for a single-presenter demo).
 */
export function mutate<T>(fn: (s: DemoState) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const state = await loadState();
    const result = await fn(state);
    await saveState(state);
    return result;
  };
  const next = (g.__cpxQueue ?? Promise.resolve()).then(run, run);
  g.__cpxQueue = next.catch(() => undefined);
  return next;
}

export async function resetState(): Promise<DemoState> {
  const fresh = seedState();
  await saveState(fresh);
  g.__cpxState = fresh;
  return fresh;
}
