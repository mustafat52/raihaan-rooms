import { fileStore } from "./file";
import { supabaseStore } from "./supabase";
import type { Store } from "./types";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;

/** True when the data is kept in Supabase. False means a local file that is lost on redeploy. */
export const isPersistent = Boolean(url && key);

export const db: Store = url && key ? supabaseStore(url, key) : fileStore();
export type { Collection, Store } from "./types";
