import { PricingPolicy } from '../../domain/services/pricing';

export const APP_CONFIG = Symbol('APP_CONFIG');

export interface PaymentProviderConfig {
  readonly apiUrl: string;
  readonly publicKey: string;
  readonly privateKey: string;
  readonly integritySecret: string;
  readonly timeoutMs: number;
}

export interface AppConfig {
  readonly nodeEnv: string;
  readonly port: number;
  readonly corsOrigins: string[];
  readonly databaseUrl: string;
  readonly pricing: PricingPolicy;
  readonly payment: PaymentProviderConfig;
  readonly polling: { readonly attempts: number; readonly intervalMs: number };
}

const REQUIRED = [
  'DATABASE_URL',
  'PAYMENT_API_URL',
  'PAYMENT_PUBLIC_KEY',
  'PAYMENT_PRIVATE_KEY',
  'PAYMENT_INTEGRITY_SECRET',
] as const;

const toInt = (value: string | undefined, fallback: number, name: string): number => {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Environment variable ${name} must be a non-negative integer`);
  }
  return parsed;
};

/** Lee y valida el entorno una sola vez al arrancar: la app falla de inmediato si la configuración es inválida. */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
  const missing = REQUIRED.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    nodeEnv: env.NODE_ENV ?? 'development',
    port: toInt(env.PORT, 3000, 'PORT'),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    databaseUrl: env.DATABASE_URL as string,
    pricing: {
      baseFeeInCents: toInt(env.BASE_FEE_IN_CENTS, 300000, 'BASE_FEE_IN_CENTS'),
      deliveryFeeInCents: toInt(env.DELIVERY_FEE_IN_CENTS, 1000000, 'DELIVERY_FEE_IN_CENTS'),
      maxUnitsPerOrder: toInt(env.MAX_UNITS_PER_ORDER, 5, 'MAX_UNITS_PER_ORDER'),
    },
    payment: {
      apiUrl: (env.PAYMENT_API_URL as string).replace(/\/+$/, ''),
      publicKey: env.PAYMENT_PUBLIC_KEY as string,
      privateKey: env.PAYMENT_PRIVATE_KEY as string,
      integritySecret: env.PAYMENT_INTEGRITY_SECRET as string,
      timeoutMs: toInt(env.PAYMENT_TIMEOUT_MS, 15000, 'PAYMENT_TIMEOUT_MS'),
    },
    polling: {
      attempts: toInt(env.PAYMENT_POLL_ATTEMPTS, 6, 'PAYMENT_POLL_ATTEMPTS'),
      intervalMs: toInt(env.PAYMENT_POLL_INTERVAL_MS, 1500, 'PAYMENT_POLL_INTERVAL_MS'),
    },
  };
};
