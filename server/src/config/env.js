const num = (v, d) => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : d)

export function loadConfig(env = process.env) {
  const config = {
    nodeEnv: env.NODE_ENV || 'development',
    port: num(env.PORT, 5000),
    firebaseProjectId: env.FIREBASE_PROJECT_ID || '',
    firebaseClientEmail: env.FIREBASE_CLIENT_EMAIL || '',
    firebasePrivateKey: (env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    clientUrl: env.CLIENT_URL || 'http://localhost:5173',
    // Extra allowed CORS origins (comma separated), e.g. chrome-extension://<id>
    extraOrigins: (env.EXTENSION_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    // PUBLIC base URL that recipients' mail clients can reach (https in production).
    apiBaseUrl: (env.API_BASE_URL || `http://localhost:${num(env.PORT, 5000)}`).replace(/\/+$/, ''),
    // Start a free Cloudflare quick tunnel on boot and use its URL for tracking pixels (local testing).
    useTunnel: env.USE_TUNNEL === 'true',
    // Optional: enables "Continue with Google" (identity only). Placeholder values count as unset.
    googleClientId:
      env.GOOGLE_CLIENT_ID && !env.GOOGLE_CLIENT_ID.startsWith('replace_with') ? env.GOOGLE_CLIENT_ID : '',
    // Per-recipient group tracking (Gmail API, gmail.send scope). Needs a Web OAuth client with a secret.
    googleClientSecret:
      env.GOOGLE_CLIENT_SECRET && !env.GOOGLE_CLIENT_SECRET.startsWith('replace_with') ? env.GOOGLE_CLIENT_SECRET : '',
    // Must be listed as an "Authorized redirect URI" of the OAuth client.
    gmailRedirectUri: env.GMAIL_OAUTH_REDIRECT_URI || `http://localhost:${num(env.PORT, 5000)}/api/gmail/callback`,
    // 32-byte key (64 hex chars) that encrypts stored Gmail refresh tokens. Derived from JWT_SECRET when unset (dev only).
    gmailTokenKey: env.GMAIL_TOKEN_KEY || '',
    // "normal" (default): group emails look exactly like a normal send (full Gmail scope, restricted).
    // "split": each recipient's copy lists only them (gmail.send scope only, no security audit).
    gmailSendMode: env.GMAIL_SEND_MODE === 'split' ? 'split' : 'normal',
    jwtSecret: env.JWT_SECRET || 'dev-only-insecure-secret-change-me',
    jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
    // Short delivery quiet window for non-proxy hits (default 5s). Stored, not counted.
    // Competitor-style: keep this short so real opens notify quickly after send.
    ignoreOpensWithinSeconds: num(env.IGNORE_OPENS_WITHIN_SECONDS, 5),
    // Same short window for Gmail/Apple image-proxy hits (default 5s). Do not use a long mute
    // or immediate Gmail opens are missed. Scanners / legacy bot UAs are filtered separately.
    ignoreProxyOpensWithinSeconds: num(env.IGNORE_PROXY_OPENS_WITHIN_SECONDS, 5),
    // Link scanners fetch links in the first few seconds. A person can still click after that.
    ignoreClicksWithinSeconds: num(env.IGNORE_CLICKS_WITHIN_SECONDS, 5),
    // Data retention: records/events are auto-deleted after this many days.
    retentionDays: num(env.RETENTION_DAYS, 365),
    pixelRateLimitPerMinute: num(env.PIXEL_RATE_LIMIT_PER_MINUTE, 600),
    authRateLimitPer15Min: num(env.AUTH_RATE_LIMIT_PER_15_MIN, 50),
    // Whop payments (https://docs.whop.com). Paste checkout links and/or plan_ variants — leave blank = “coming soon”.
    whopApiKey: env.WHOP_API_KEY && !env.WHOP_API_KEY.startsWith('replace_with') ? env.WHOP_API_KEY : '',
    whopAccountId: env.WHOP_ACCOUNT_ID && env.WHOP_ACCOUNT_ID.startsWith('biz_') ? env.WHOP_ACCOUNT_ID : '',
    whopWebhookSecret:
      env.WHOP_WEBHOOK_SECRET && !/replace|xxxxx|your_|TODO/i.test(env.WHOP_WEBHOOK_SECRET)
        ? env.WHOP_WEBHOOK_SECRET
        : '',
    whopApiBase: (env.WHOP_API_BASE || 'https://api.whop.com/api/v1').replace(/\/+$/, ''),
    // Easiest: paste full Whop checkout URLs (https://whop.com/checkout/plan_…).
    whopCheckoutMonthly: env.WHOP_CHECKOUT_MONTHLY || '',
    whopCheckoutHalf: env.WHOP_CHECKOUT_HALF || '',
    whopCheckoutYearly: env.WHOP_CHECKOUT_YEARLY || '',
    // Optional: plan_… ids (used with API key to create metadata-linked checkouts).
    whopVariantMonthly: env.WHOP_VARIANT_MONTHLY || '',
    whopVariantHalf: env.WHOP_VARIANT_HALF || '',
    whopVariantYearly: env.WHOP_VARIANT_YEARLY || '',
  }

  if (config.nodeEnv === 'production') {
    if (config.jwtSecret.startsWith('dev-only') || config.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be set to a long random value in production')
    }
    if (config.googleClientSecret && !/^[0-9a-f]{64}$/i.test(config.gmailTokenKey)) {
      throw new Error('GMAIL_TOKEN_KEY (64 hex chars) is required in production when GOOGLE_CLIENT_SECRET is set')
    }
    if (!config.apiBaseUrl.startsWith('https://')) {
      throw new Error('API_BASE_URL must use https in production')
    }
    if (!config.firebaseProjectId) {
      throw new Error('FIREBASE_PROJECT_ID is required in production')
    }
  }
  return config
}

export const config = loadConfig()
