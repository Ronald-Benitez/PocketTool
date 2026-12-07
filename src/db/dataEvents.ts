type DataListener = () => void;

const listeners = new Set<DataListener>();

/**
 * Notifies UI-derived caches (widgets, dashboards) after a committed write.
 * Listeners must be cheap; they should schedule reloads, not run queries here.
 */
export const notifyDataChanged = () => {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // A listener must never break a successful database write.
    }
  });
};

export const subscribeDataChanged = (listener: DataListener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
