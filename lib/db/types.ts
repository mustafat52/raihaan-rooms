export type Collection = "bookings" | "blocks" | "rules" | "rooms" | "stays" | "settings";

export interface Store {
  list<T>(c: Collection): Promise<T[]>;
  get<T>(c: Collection, id: string): Promise<T | null>;
  put<T>(c: Collection, id: string, data: T): Promise<void>;
  del(c: Collection, id: string): Promise<void>;
}
