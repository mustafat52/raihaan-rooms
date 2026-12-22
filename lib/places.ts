export type Place = {
  name: string;
  kind: "Masjid" | "School" | "Hall" | "Jamea" | "Ziyarat" | "Shopping" | "Landmark";
  /** Short line shown under the name. */
  note: string;
  /** Walking minutes from Raihan Rooms. null = not measured, no time shown. */
  walkMins: number | null;
  /** Walking distance in metres. null = not measured. */
  meters: number | null;
};

// Walking times and distances come from the owner's "Strategic Locations" poster, nearest first.
// Mazaar e Saifee and Jhapa Bazaar are not on that poster, so they have no time yet.
// TODO(owner): add walkMins and meters for those two if you want them shown.
export const PLACES: Place[] = [
  { name: "Madresah Taiyebiyah School", kind: "School", note: "Right next door.", walkMins: 1, meters: 48 },
  { name: "Najmi Masjid", kind: "Masjid", note: "", walkMins: 1, meters: 78 },
  { name: "Evan e Yusufi (H.K Bethak)", kind: "Hall", note: "", walkMins: 2, meters: 130 },
  { name: "Qadri Hall", kind: "Hall", note: "", walkMins: 2, meters: 250 },
  { name: "Husami Masjid", kind: "Masjid", note: "Khadi Road.", walkMins: 2, meters: 280 },
  { name: "Badri Masjid", kind: "Masjid", note: "Zampa Bazaar.", walkMins: 3, meters: 290 },
  { name: "Zainee Masjid", kind: "Masjid", note: "Khadi Road.", walkMins: 3, meters: 350 },
  { name: "Al Masjid al Moazzam", kind: "Masjid", note: "", walkMins: 5, meters: 450 },
  { name: "Al Jamea-tus-Saifiyah", kind: "Jamea", note: "The Surat campus of the Jamea.", walkMins: 5, meters: 450 },
  { name: "Khaimat ur Riyazat", kind: "Landmark", note: "Cotton Mill.", walkMins: 5, meters: 550 },
  { name: "Moiyaddi Masjid", kind: "Masjid", note: "Qutbi Wadi.", walkMins: 5, meters: 550 },
  {
    name: "Mazaar e Saifee",
    kind: "Ziyarat",
    note: "Devdi Mubarak, Zampa Bazaar. Same pincode (395003) as Raihan Rooms.",
    walkMins: null,
    meters: null,
  },
  {
    name: "Jhapa Bazaar",
    kind: "Shopping",
    note: "Also spelled Zampa Bazaar. Textiles, sarees, household items and street snacks. Busiest in the evening.",
    walkMins: null,
    meters: null,
  },
];
