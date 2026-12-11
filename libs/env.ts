import 'server-only';

const REQUIRED_DATABASE_ENV = ['POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'] as const;

export type DatabaseEnv = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

export function readDatabaseEnv(env: NodeJS.ProcessEnv = process.env): DatabaseEnv {
  const missing = REQUIRED_DATABASE_ENV.filter(name => !env[name]);

  if (missing.length > 0) {
    throw new Error(`Variáveis de ambiente do banco ausentes: ${missing.join(', ')}. Confira o .env (e o env_file do compose em homolog/produção).`);
  }

  const port = Number(env.POSTGRES_PORT);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`POSTGRES_PORT inválida: "${env.POSTGRES_PORT}".`);
  }

  return {
    host: env.POSTGRES_HOST!,
    port,
    user: env.POSTGRES_USER!,
    password: env.POSTGRES_PASSWORD!,
    database: env.POSTGRES_DB!,
  };
}

export type StockApiEnv = {
  baseUrl: string;
  businessTimezone: string;
};

export function readStockApiEnv(env: NodeJS.ProcessEnv = process.env): StockApiEnv {
  if (!env.STOCK_API_URL) throw new Error('STOCK_API_URL ausente: confira o .env.');

  return {
    baseUrl: env.STOCK_API_URL.replace(/\/+$/, ''),
    businessTimezone: env.BUSINESS_TIMEZONE || 'America/Sao_Paulo',
  };
}

export type LlmEnv = {
  baseUrl: string;
  model: string;
  apiKey: string;
  noThink: boolean;
  temperature: number;
  maxSteps: number;
  timeoutMs: number;
};

export function readLlmEnv(env: NodeJS.ProcessEnv = process.env): LlmEnv {
  if (!env.LLM_BASE_URL || !env.LLM_MODEL) throw new Error('LLM_BASE_URL e LLM_MODEL são obrigatórias: confira o .env.');

  return {
    baseUrl: env.LLM_BASE_URL.replace(/\/+$/, ''),
    model: env.LLM_MODEL,
    apiKey: env.LLM_API_KEY || 'local',
    noThink: env.LLM_NO_THINK !== 'false',
    temperature: Number(env.LLM_TEMPERATURE ?? 0.2),
    maxSteps: Number(env.LLM_MAX_STEPS ?? 10),
    timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 300_000),
  };
}
