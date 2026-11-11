// A tiny store: get(), update(fn, { rerender }), subscribe(fn).
export function createStore(initial, { save } = {}) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    update(fn, { rerender = false } = {}) {
      state = fn(state);
      save?.(state);
      for (const sub of subs) sub(state, { rerender });
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}
