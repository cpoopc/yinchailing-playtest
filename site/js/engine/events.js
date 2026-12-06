/** Typed listeners receive (payload, event). The "*" type observes every event. */
export function createEventBus() {
  const listeners = new Map();
  let pending = [];

  function on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => off(type, fn);
  }

  function off(type, fn) {
    const subscribers = listeners.get(type);
    if (!subscribers) return;
    subscribers.delete(fn);
    if (subscribers.size === 0) listeners.delete(type);
  }

  function emit(type, payload) {
    const event = Object.freeze({ type, payload });
    pending.push(event);
    const subscribers = new Set([...(listeners.get(type) ?? []), ...(listeners.get('*') ?? [])]);
    for (const fn of subscribers) fn(payload, event);
  }

  function drain() {
    const events = pending;
    pending = [];
    return events;
  }

  // A reset clears the battle's pending events while preserving subscriptions.
  function clear() {
    pending = [];
  }

  return { on, off, emit, drain, clear };
}
