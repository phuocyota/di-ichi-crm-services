const SENSITIVE_FIELDS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'passwordHash',
  'hashPassword',
  'refreshToken',
  'refreshTokenHash',
  'accessToken',
  'token',
  'signature',
  'secret',
]);

export function sanitizeData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeData);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      SENSITIVE_FIELDS.has(key) ? '***HIDDEN***' : sanitizeData(child),
    ]),
  );
}
