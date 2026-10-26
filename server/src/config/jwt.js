function resolveJwtSecret() {
  const raw = process.env.JWT_SECRET;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    console.error('FATAL: JWT_SECRET environment variable is required.');
    process.exit(1);
  }

  return String(raw).trim();
}

const JWT_SECRET = resolveJwtSecret();

module.exports = { JWT_SECRET };
