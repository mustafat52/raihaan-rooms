import { promises as fs } from "node:fs";
import path from "node:path";
import type { Collection, Store, Where } from "./types";

// Local development store: one JSON file. It is NOT kept between deployments on Vercel,
// so production must use Supabase (see lib/db/index.ts).
type Shape = Record<string, Record<string, unknown>>;

const FILE = process.env.DATA_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "db.json");
let queue: Promise<unknown> = Promise.resolve();

async function read(): Promise<Shape> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Shape;
  } catch {
    return {};
  }
}

async function write(data: Shape) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, FILE);
}

// Writes run one at a time so two quick saves cannot overwrite each other.
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

export function fileStore(): Store {
  return {
    async list<T>(c: Collection, where?: Where[]) {
      const rows = Object.values((await read())[c] ?? {}) as Record<string, unknown>[];
      if (!where?.length) return rows as T[];
      return rows.filter((r) =>
        where.every((w) => {
          const v = String(r[w.field] ?? "");
          if (w.gte !== undefined && v < w.gte) return false;
          if (w.lte !== undefined && v > w.lte) return false;
          if (w.eq !== undefined && v !== w.eq) return false;
          if (w.in !== undefined && !w.in.includes(v)) return false;
          return true;
        }),
      ) as T[];
    },
    async get<T>(c: Collection, id: string) {
      return (((await read())[c] ?? {})[id] as T | undefined) ?? null;
    },
    put<T>(c: Collection, id: string, data: T) {
      return serial(async () => {
        const all = await read();
        all[c] = { ...(all[c] ?? {}), [id]: data };
        await write(all);
      });
    },
    del(c: Collection, id: string) {
      return serial(async () => {
        const all = await read();
        if (all[c]) delete all[c][id];
        await write(all);
      });
    },
  };
}
