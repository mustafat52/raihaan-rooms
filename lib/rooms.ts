export type RoomCategory = "Single" | "Double" | "Couple" | "Family" | "Apartment";

export type Room = {
  id: string;
  name: string;
  category: RoomCategory;
  /** Label shown on the card, as the owner describes it. */
  typeLabel: string;
  floor: string;
  sleeps: number;
  beds: string;
  bathroom: string;
  kitchen: boolean;
  ac: boolean;
  tv: boolean;
  amenities: string[];
  description: string;
  /** Rate per night in INR. null shows "Rate on request" until the owner sets it. */
  rate: number | null;
  /** Photos in /public/rooms. First one is the cover. Empty shows the brass door plate instead. */
  images: string[];
};

/** Photo files live in /public/rooms. List the names without the .webp ending, cover first. */
const photos = (...names: string[]) => names.map((n) => `/rooms/${n}.webp`);

// TODO(owner): every spec below was read from the old site's photos. Confirm each one.
export const ROOMS: Room[] = [
  {
    id: "302-a",
    name: "Room 302-A",
    category: "Single",
    typeLabel: "Single Room",
    floor: "3rd floor",
    sleeps: 2,
    beds: "2 single beds",
    bathroom: "Shared bathroom",
    kitchen: false,
    ac: false,
    tv: false,
    amenities: ["Ceiling fan", "Fresh linen", "Wardrobe"],
    description:
      "A calm, simple room with two single beds, good for two travellers who want a clean place to rest.",
    rate: null,
    images: photos(
      "302-A-1",
      "302-A-2",
      "302-A-3",
    ),
  },
  {
    id: "302-b",
    name: "Room 302-B",
    category: "Single",
    typeLabel: "Single Room",
    floor: "3rd floor",
    sleeps: 2,
    beds: "2 single beds",
    bathroom: "Shared bathroom",
    kitchen: false,
    ac: false,
    tv: false,
    amenities: ["Ceiling fan", "Fresh linen", "Curtained window"],
    description:
      "Compact and quiet, with two single beds and a curtained window.",
    rate: null,
    images: photos(
      "302-B-1",
      "302-B-2",
    ),
  },
  {
    id: "303",
    name: "Room 303",
    category: "Apartment",
    typeLabel: "2 BHK + Kitchen",
    floor: "3rd floor",
    sleeps: 6,
    beds: "Beds across 2 bedrooms",
    bathroom: "Bathroom",
    kitchen: true,
    ac: false,
    tv: false,
    amenities: ["Kitchen", "2 bedrooms", "Fresh linen"],
    description:
      "Two bedrooms and a kitchen, suited to families or groups staying a few days.",
    rate: null,
    images: photos(
      "303-1",
      "303-2",
      "303-3",
      "303-4",
      "303-5",
      "303-6",
      "303-7",
      "303-8",
    ),
  },
  {
    id: "304",
    name: "Room 304",
    category: "Apartment",
    typeLabel: "1 BHK + Kitchen",
    floor: "3rd floor",
    sleeps: 4,
    beds: "Beds in one bedroom",
    bathroom: "Bathroom",
    kitchen: true,
    ac: false,
    tv: true,
    amenities: ["Kitchen", "Television", "Fresh linen"],
    description:
      "One bedroom with its own kitchen and a television, for a small family or a longer stay.",
    rate: null,
    images: photos(
      "304-1",
      "304-5",
      "304-4",
      "304-3",
      "304-2",
    ),
  },
  {
    id: "501-a",
    name: "Room 501 A",
    category: "Single",
    typeLabel: "Single Room",
    floor: "5th floor",
    sleeps: 2,
    beds: "2 single beds",
    bathroom: "Shared bathroom",
    kitchen: false,
    ac: false,
    tv: false,
    amenities: ["Window", "Fresh linen"],
    description: "Bright top-floor room with two single beds and a window.",
    rate: null,
    images: photos(
      "501-A-1",
      "501-A-2",
      "501-A-7",
      "501-A-6",
      "501-A-3",
      "501-A-4",
      "501-A-5",
    ),
  },
  {
    id: "501-b",
    name: "Room 501 B",
    category: "Double",
    typeLabel: "Double Room",
    floor: "5th floor",
    sleeps: 2,
    beds: "2 beds",
    bathroom: "Shared bathroom",
    kitchen: false,
    ac: true,
    tv: false,
    amenities: ["Air conditioning", "Seating chair", "Fresh linen"],
    description: "A double room with air conditioning and a chair to sit and unwind.",
    rate: null,
    images: photos(
      "501-B-2",
      "501-B-1",
      "501-B-3",
      "501-B-4",
      "501-B-5",
      "501-B-6",
      "501-B-7",
      "501-B-8",
    ),
  },
  {
    id: "501-c",
    name: "Room 501 C",
    category: "Single",
    typeLabel: "Single Room",
    floor: "5th floor",
    sleeps: 2,
    beds: "2 single beds",
    bathroom: "Shared bathroom",
    kitchen: false,
    ac: false,
    tv: false,
    amenities: ["Ceiling fan", "Window", "Fresh linen"],
    description: "Spacious single room with two beds, a ceiling fan and a large window.",
    rate: null,
    images: photos(
      "501-C-2",
      "501-C-1",
      "501-C-3",
      "501-C-11",
      "501-C-12",
      "501-C-9",
      "501-C-10",
      "501-C-4",
      "501-C-5",
      "501-C-6",
      "501-C-7",
      "501-C-8",
    ),
  },
  {
    id: "g1",
    name: "Room G1 Couple Room",
    category: "Couple",
    typeLabel: "Couple Room",
    floor: "Ground floor",
    sleeps: 2,
    beds: "1 double bed",
    bathroom: "Bathroom",
    kitchen: false,
    ac: false,
    tv: false,
    amenities: ["Wardrobe", "Fresh linen", "Ground floor access"],
    description:
      "Ground-floor room with a double bed. No stairs, which makes arrival easy.",
    rate: null,
    images: photos(
      "G1",
    ),
  },
  {
    id: "g2",
    name: "Room G2 VIP Family Room",
    category: "Family",
    typeLabel: "Family Room",
    floor: "Ground floor",
    sleeps: 4,
    beds: "Family bedding",
    bathroom: "Bathroom",
    kitchen: false,
    ac: false,
    tv: true,
    amenities: ["Television", "Wall fan", "Ground floor access"],
    description:
      "Our larger ground-floor room for families, with a television and room to spread out.",
    rate: null,
    images: photos(
      "G2-1",
      "G2-2",
    ),
  },
  {
    id: "dummas",
    name: "Room Dummas",
    category: "Apartment",
    typeLabel: "2 Room AC with kitchen",
    floor: "To confirm",
    sleeps: 4,
    beds: "2 rooms",
    bathroom: "1 bathroom, Indian toilet",
    kitchen: true,
    ac: true,
    tv: false,
    amenities: ["Air conditioning", "Kitchen", "Microwave", "Sofa seating"],
    description:
      "Two air-conditioned rooms with a kitchen and one bathroom with an Indian toilet.",
    rate: null,
    images: photos(
      "DUMMAS-1",
      "DUMMAS-2",
      "DUMMAS-4",
      "DUMAS-3",
      "DUMMAS-8",
      "DUMMAS-5",
      "DUMMAS-6",
      "DUMMAS-7",
    ),
  },
];

export const CATEGORIES: ("All" | RoomCategory)[] = [
  "All",
  "Single",
  "Double",
  "Couple",
  "Family",
  "Apartment",
];
