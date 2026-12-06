// Koi released from the jewellery box swim down the page and stay in the water around ZAIR
// for the rest of the visit; a page refresh starts afresh.
const migrants = [];
const listeners = new Set();
let splashFn = null;

export const getMigrants = () => migrants;
export const inFlight = () => migrants.some((m) => !m.joined);

export const subscribe = (fn) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const launchMigrants = (list) => {
  migrants.push(...list);
  listeners.forEach((fn) => fn());
};

// The footer pond listens for koi entering the water (page coordinates).
export const onSplash = (fn) => {
  splashFn = fn;
  return () => {
    if (splashFn === fn) splashFn = null;
  };
};
export const splashAt = (x, y) => splashFn?.(x, y);
