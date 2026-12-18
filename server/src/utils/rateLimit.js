// Simple per-socket rate limiter using last-action timestamps.
export function createRateLimiter(windowMs) {
  const lastCalls = new Map();

  // Returns true if the socket is within the rate-limit window, else records now.
  function isLimited(socketId, now = Date.now()) {
    const prev = lastCalls.get(socketId) || 0;
    if (now - prev < windowMs) return true;
    lastCalls.set(socketId, now);
    return false;
  }

  // Removes stored timestamp when a socket disconnects.
  function clear(socketId) {
    lastCalls.delete(socketId);
  }

  return { isLimited, clear };
}
