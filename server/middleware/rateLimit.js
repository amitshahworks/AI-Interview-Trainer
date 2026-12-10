/**
 * Lightweight zero-dependency bounded-memory rate limiter middleware.
 */

const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  maxEntries = 10000,
  keyGenerator = (req) => req.ip || "unknown",
  message = "Too many requests. Please try again later.",
  skip = () => false,
} = {}) => {
  const store = new Map();

  const pruneExpired = (now) => {
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  };

  const cleanupTimer = setInterval(() => {
    pruneExpired(Date.now());
  }, Math.min(windowMs, 60 * 1000));

  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  const middleware = (req, res, next) => {
    if (skip(req)) {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req) || "unknown");
    let entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      if (!entry && store.size >= maxEntries) {
        pruneExpired(now);
      }
      while (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(retryAfterSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ message });
    }

    return next();
  };

  middleware._getStoreSize = () => store.size;

  return middleware;
};

module.exports = { createRateLimiter };
