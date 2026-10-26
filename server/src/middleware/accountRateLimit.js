function createAccountRateLimit({ limit = 8, windowMs = 60_000, now = Date.now } = {}) {
  const requestsByAccount = new Map();

  return (req, res, next) => {
    const accountId = req.user?._id?.toString();
    if (!accountId) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const currentTime = now();
    const accountRequests = (requestsByAccount.get(accountId) || [])
      .filter((timestamp) => currentTime - timestamp < windowMs);

    if (accountRequests.length >= limit) {
      return res.status(429).json({ message: 'Too many symptom checks. Please wait a minute and try again.' });
    }

    accountRequests.push(currentTime);
    requestsByAccount.set(accountId, accountRequests);

    if (requestsByAccount.size > 1000) {
      for (const [id, timestamps] of requestsByAccount) {
        if (!timestamps.some((timestamp) => currentTime - timestamp < windowMs)) {
          requestsByAccount.delete(id);
        }
      }
    }

    next();
  };
}

module.exports = { createAccountRateLimit };