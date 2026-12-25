import type { Collection, Store, Where } from "./types";

// Talks to Supabase's REST API with the service key. The key stays on the server only.
// One table holds everything: see supabase/schema.sql.
export function supabaseStore(url: string, key: string): Store {
  const base = `${url.replace(/\/$/, "")}/rest/v1/docs`;
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };

  async function call(input: string, init: RequestInit = {}) {
    const res = await fetch(input, { ...init, headers: { ...headers, ...(init.headers ?? {}) }, cache: "no-store" });
    if (!res.ok) throw new Error(`Database error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
  }

  return {
    async list<T>(c: Collection, where?: Where[]) {
      // Filter inside the JSON document (data->>field) so Supabase only sends
      // the rows a page actually needs instead of the whole history.
      const q = new URLSearchParams({ collection: `eq.${c}`, select: "data", limit: "5000" });
      for (const w of where ?? []) {
        const key = `data->>${w.field}`;
        if (w.gte !== undefined) q.append(key, `gte.${w.gte}`);
        if (w.lte !== undefined) q.append(key, `lte.${w.lte}`);
        if (w.eq !== undefined) q.append(key, `eq.${w.eq}`);
        if (w.in !== undefined) q.append(key, `in.(${w.in.map((v) => `"${v.replace(/"/g, "")}"`).join(",")})`);
      }
      const res = await call(`${base}?${q.toString()}`);
      return ((await res.json()) as { data: T }[]).map((r) => r.data);
    },
    async get<T>(c: Collection, id: string) {
      const res = await call(`${base}?collection=eq.${c}&id=eq.${encodeURIComponent(id)}&select=data`);
      const rows = (await res.json()) as { data: T }[];
      return rows[0]?.data ?? null;
    },
    async put<T>(c: Collection, id: string, data: T) {
      await call(`${base}?on_conflict=collection,id`, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ collection: c, id, data, updated_at: new Date().toISOString() }),
      });
    },
    async del(c: Collection, id: string) {
      await call(`${base}?collection=eq.${c}&id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}
