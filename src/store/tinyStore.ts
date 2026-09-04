import { useSyncExternalStore } from 'react';

type Listener = () => void;

export interface StoreApi<T> {
  getState: () => T;
  setState: (partial: Partial<T> | ((s: T) => Partial<T>)) => void;
  subscribe: (listener: Listener) => () => void;
}

export function create<T extends object>(
  initializer: (set: (partial: Partial<T> | ((s: T) => Partial<T>)) => void, get: () => T) => T
): (<U>(selector: (s: T) => U) => U) & StoreApi<T> {
  let state: T;
  const listeners = new Set<Listener>();

  const setState = (partial: Partial<T> | ((s: T) => Partial<T>)) => {
    const next = typeof partial === 'function' ? (partial as (s: T) => Partial<T>)(state) : partial;
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };

  const getState = () => state;

  const subscribe = (listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  state = initializer(setState, getState);

  const useStore = <U>(selector: (s: T) => U): U => {
    return useSyncExternalStore(
      subscribe,
      () => selector(state),
      () => selector(state)
    );
  };

  (useStore as any).getState = getState;
  (useStore as any).setState = setState;
  (useStore as any).subscribe = subscribe;

  return useStore as (<U>(selector: (s: T) => U) => U) & StoreApi<T>;
}
