"use client";

import SharedStayEditor from "@/components/StayEditor";
import {
  adminAddIdPhoto,
  adminRemoveGuest,
  adminRemoveIdPhoto,
  adminSaveGuest,
  adminSaveStayNote,
  adminSetArrival,
  adminSetDeparture,
} from "@/app/admin/actions";
import { card } from "./Bits";
import type { Booking, Stay } from "@/lib/types";

/** The same arrival module staff use, so the owner can collect details when staff are away. */
export default function StayRecord({ booking, stay }: { booking: Booking; stay: Stay }) {
  return (
    <section className={`${card} mt-8`} aria-labelledby="stay-record">
      <h2 id="stay-record" className="text-lg">Arrival and guest record</h2>
      <p className="mt-1 text-sm text-[#5f6459]">
        Staff and owner use this same record. Collect name, phone and ITS for every guest, and an ID photo from any one guest.
      </p>
      <SharedStayEditor
        bookingId={booking.id}
        bookerName={booking.name}
        bookerPhone={booking.phone}
        bookerIts={booking.its}
        expectedGuests={booking.adults + booking.children}
        initial={stay}
        idBase="/admin/id"
        noteLabel="Stay note"
        actions={{
          setArrival: adminSetArrival,
          setDeparture: adminSetDeparture,
          saveNote: adminSaveStayNote,
          saveGuest: adminSaveGuest,
          removeGuest: adminRemoveGuest,
          addIdPhoto: adminAddIdPhoto,
          removeIdPhoto: adminRemoveIdPhoto,
        }}
      />
    </section>
  );
}
