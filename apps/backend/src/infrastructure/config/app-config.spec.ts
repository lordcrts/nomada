import { loadConfig } from './app-config';

describe('loadConfig', () => {
  const base = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    PAYMENT_API_URL: 'https://sandbox.example.com/v1/',
    PAYMENT_PUBLIC_KEY: 'pub_test',
    PAYMENT_PRIVATE_KEY: 'prv_test',
    PAYMENT_INTEGRITY_SECRET: 'integrity',
  };

  it('applies defaults and normalizes values', () => {
    const config = loadConfig({ ...base, CORS_ORIGINS: 'http://a.com, http://b.com,' });
    expect(config).toMatchObject({
      nodeEnv: 'development',
      port: 3000,
      corsOrigins: ['http://a.com', 'http://b.com'],
      pricing: { baseFeeInCents: 300000, deliveryFeeInCents: 1000000, maxUnitsPerOrder: 5 },
      payment: { apiUrl: 'https://sandbox.example.com/v1', timeoutMs: 15000 },
      polling: { attempts: 6, intervalMs: 1500 },
    });
  });

  it('reads overrides from the environment', () => {
    const config = loadConfig({
      ...base,
      NODE_ENV: 'production',
      PORT: '8080',
      BASE_FEE_IN_CENTS: '100',
      PAYMENT_POLL_ATTEMPTS: '',
    });
    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(8080);
    expect(config.pricing.baseFeeInCents).toBe(100);
    expect(config.polling.attempts).toBe(6);
    expect(config.corsOrigins).toEqual([]);
  });

  it('fails fast when required variables are missing', () => {
    expect(() => loadConfig({ DATABASE_URL: 'x' })).toThrow(
      /PAYMENT_API_URL, PAYMENT_PUBLIC_KEY, PAYMENT_PRIVATE_KEY, PAYMENT_INTEGRITY_SECRET/,
    );
  });

  it.each(['abc', '-1', '1.5'])('rejects invalid integers (%s)', (value) => {
    expect(() => loadConfig({ ...base, PORT: value })).toThrow(/PORT must be a non-negative integer/);
  });
});
