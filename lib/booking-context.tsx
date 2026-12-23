"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type BookingState = {
  checkIn: string;
  checkOut: string;
  /** Expected arrival and departure times (HH:mm). Empty means the standard times. */
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  selected: string[];
  /** A same-day stay: check-out is always the check-in date. */
  dayUse: boolean;
  budget: string;
  budgetMode: "stay" | "night";
  setDayUse: (on: boolean) => void;
  /** Switch to day use on one date with these hours in a single step. */
  startDayUse: (date: string, from: string, to: string) => void;
  setBudget: (v: string) => void;
  setBudgetMode: (v: "stay" | "night") => void;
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
  const [dayUse, setDayUseRaw] = useState(false);
  const [budget, setBudget] = useState("");
  const [budgetMode, setBudgetMode] = useState<"stay" | "night">("stay");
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
        if (v.dayUse === true) setDayUseRaw(true);
        if (typeof v.budget === "string") setBudget(v.budget);
        if (v.budgetMode === "night") setBudgetMode("night");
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
      sessionStorage.setItem(KEY, JSON.stringify({ checkIn, checkOut, dayUse, budget, budgetMode, arrival, departure, adults, children, selected }));
    } catch {}
  }, [ready, checkIn, checkOut, dayUse, budget, budgetMode, arrival, departure, adults, children, selected]);

  const setCheckIn = useCallback(
    (v: string) => {
      setCheckInRaw(v);
      if (dayUse) setCheckOutRaw(v);
      else setCheckOutRaw((o) => (o && o <= v ? "" : o));
    },
    [dayUse],
  );
  // Picking a departure date means a normal overnight stay. Clearing it keeps day use as it is.
  const setCheckOut = useCallback(
    (v: string) => {
      if (dayUse && !v) return;
      if (v) setDayUseRaw(false);
      setCheckOutRaw(v);
    },
    [dayUse],
  );
  const setDayUse = useCallback(
    (on: boolean) => {
      setDayUseRaw(on);
      setArrival("");
      setDeparture("");
      setCheckOutRaw(on ? checkIn : "");
    },
    [checkIn],
  );

  const startDayUse = useCallback((date: string, from: string, to: string) => {
    setDayUseRaw(true);
    setCheckInRaw(date);
    setCheckOutRaw(date);
    setArrival(from);
    setDeparture(to);
  }, []);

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
      dayUse,
      budget,
      budgetMode,
      setDayUse,
      startDayUse,
      setBudget,
      setBudgetMode,
      setCheckIn,
      setCheckOut,
      setArrival,
      setDeparture,
      setAdults,
      setChildren,
      toggleRoom,
      clearRooms,
    }),
    [checkIn, checkOut, dayUse, budget, budgetMode, arrival, departure, adults, children, selected, setCheckIn, setCheckOut, setDayUse, startDayUse, toggleRoom, clearRooms],
  );

  return <Ctx.Provider value={value}>{kids}</Ctx.Provider>;
}

export function useBooking() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBooking must be used inside BookingProvider");
  return v;
}
