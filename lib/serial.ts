// Runs async work one piece at a time per key, inside this server process.
//
// Why: confirming a booking is "check for clashes, then save". Two saves at
// the same moment could both pass the check before either one is stored.
// Serialising them here closes that gap on a single instance. It is not a
// database transaction: if the site ever runs on several instances at once,
// add a Postgres exclusion constraint / RPC as well (see the review notes).
const queues = new Map<string, Promise<unknown>>();

export function withSerial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  queues.set(
    key,
    run.catch(() => undefined),
  );
  return run;
}
