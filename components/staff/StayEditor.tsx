"use client";

import SharedStayEditor from "@/components/StayEditor";
import { addIdPhoto, removeGuest, removeIdPhoto, saveGuest, saveStaffNote, setArrival, setDeparture } from "@/app/staff/actions";
import type { Stay } from "@/lib/types";

export default function StayEditor(props: {
  bookingId: string;
  bookerName: string;
  bookerPhone: string;
  bookerIts: string;
  expectedGuests: number;
  initial: Stay;
}) {
  return (
    <SharedStayEditor
      {...props}
      idBase="/staff/id"
      actions={{
        setArrival,
        setDeparture,
        saveNote: saveStaffNote,
        saveGuest,
        removeGuest,
        addIdPhoto,
        removeIdPhoto,
      }}
    />
  );
}
