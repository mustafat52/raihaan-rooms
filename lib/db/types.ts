export type Collection = "bookings" | "blocks" | "rules" | "rooms" | "stays" | "roomStatus" | "payments" | "expenses" | "wifiRequests" | "laundryOrders" | "calendarEvents" | "settings";

/**
 * A simple filter on a field inside the stored JSON document, so list pages
 * do not have to download the whole history as bookings pile up.
 * Values are compared as text, which works for ISO dates and statuses.
 */
export type Where = {
  field: string;
  gte?: string;
  lte?: string;
  eq?: string;
  in?: string[];
};

export interface Store {
  list<T>(c: Collection, where?: Where[]): Promise<T[]>;
  get<T>(c: Collection, id: string): Promise<T | null>;
  put<T>(c: Collection, id: string, data: T): Promise<void>;
  del(c: Collection, id: string): Promise<void>;
}
