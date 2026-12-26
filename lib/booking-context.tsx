"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type BookingState = {
  checkIn: string;
  checkOut: string;
  /** Exact arrival and departure times (HH:mm). Empty means not chosen yet — never a default. */
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  selected: string[];
  setCheckIn: (v: string) => void;
  setCheckOut: (v: string) => void;
  setArrival: (v: string) => void;
  setDeparture: (v: string) => void;
  setAdults: (v: number) => void;
  setChildren: (v: number) => void;
  toggleRoom: (id: string) => void;
  clearRooms: () => void;
};

const Ctx = createContext<BookingState | null>(null);
const KEY = "raihan-booking-v1";

export function BookingProvider({ children: kids }: { children: React.ReactNode }) {
  const [checkIn, setCheckInRaw] = useState("");
  const [checkOut, setCheckOutRaw] = useState("");
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  // Keep the request while visitors move between pages or refresh.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (typeof v.checkIn === "string") setCheckInRaw(v.checkIn);
        if (typeof v.checkOut === "string") setCheckOutRaw(v.checkOut);
        if (typeof v.arrival === "string") setArrival(v.arrival);
        if (typeof v.departure === "string") setDeparture(v.departure);
        if (typeof v.adults === "number") setAdults(v.adults);
        if (typeof v.children === "number") setChildren(v.children);
        if (Array.isArray(v.selected)) setSelected(v.selected);
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ checkIn, checkOut, arrival, departure, adults, children, selected }));
    } catch {}
  }, [ready, checkIn, checkOut, arrival, departure, adults, children, selected]);

  const setCheckIn = useCallback((v: string) => {
    setCheckInRaw(v);
    setCheckOutRaw((o) => (o && o <= v ? "" : o));
  }, []);
  const setCheckOut = setCheckOutRaw;

  const toggleRoom = useCallback(
    (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    [],
  );
  const clearRooms = useCallback(() => setSelected([]), []);

  const value = useMemo(
    () => ({
      checkIn,
      checkOut,
      arrival,
      departure,
      adults,
      children,
      selected,
      setCheckIn,
      setCheckOut,
      setArrival,
      setDeparture,
      setAdults,
      setChildren,
      toggleRoom,
      clearRooms,
    }),
    [checkIn, checkOut, arrival, departure, adults, children, selected, setCheckIn, setCheckOut, toggleRoom, clearRooms],
  );

  return <Ctx.Provider value={value}>{kids}</Ctx.Provider>;
}

export function useBooking() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBooking must be used inside BookingProvider");
  return v;
}
