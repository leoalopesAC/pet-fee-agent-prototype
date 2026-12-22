import type { PetPolicy } from "@/agent/policy";

/** Demo clients. Made up; they stand for the kinds of managers Extenteam serves. */
export const CLIENTS = [
  { id: "PINE", name: "Pine & Harbor Rentals", units: 16, description: "Small owner-managed business. Flexible: the owner decides exceptions on WhatsApp." },
  { id: "METRO", name: "Metro Nest Hospitality", units: 500, description: "Large operator. Strict rules, no one available to approve exceptions." },
  { id: "LAKE", name: "Lakeview Lofts", units: 40, description: "No pets at all. Only service animals." },
];

type SeedPolicy = Omit<PetPolicy, "clientName" | "version">;
export const POLICIES: SeedPolicy[] = [
  { clientId: "PINE", petsAllowed: true, allowedSpecies: ["dog", "cat"], feeBasis: "per_stay", feePerPet: 75, capPerPet: null, maxPets: 2, maxDogWeightLb: 40, exceptionsTo: "owner", discounts: "ask_owner" },
  { clientId: "METRO", petsAllowed: true, allowedSpecies: ["dog"], feeBasis: "per_night", feePerPet: 25, capPerPet: 150, maxPets: 2, maxDogWeightLb: null, exceptionsTo: "auto_decline", discounts: "never" },
  { clientId: "LAKE", petsAllowed: false, allowedSpecies: [], feeBasis: "per_stay", feePerPet: 0, capPerPet: null, maxPets: 0, maxDogWeightLb: null, exceptionsTo: "auto_decline", discounts: "never" },
];

/** One demo booking per client (dates in 2027, so they are always upcoming). */
export const BOOKINGS = [
  { id: "BK-PINE-1042", clientId: "PINE", guestName: "Jordan Ellis", unit: "Harbor View Cottage", checkIn: "2027-03-12", checkOut: "2027-03-15", channel: "Airbnb" },
  { id: "BK-METRO-58817", clientId: "METRO", guestName: "Sam Rivera", unit: "Unit 4B, Midtown", checkIn: "2027-03-12", checkOut: "2027-03-17", channel: "Airbnb" },
  { id: "BK-LAKE-311", clientId: "LAKE", guestName: "Alex Kim", unit: "Loft 7", checkIn: "2027-03-12", checkOut: "2027-03-14", channel: "Vrbo" },
];

/** Nights = check-out minus check-in. Always computed, never typed in. */
export const nightsOf = (b: { checkIn: string; checkOut: string }) =>
  Math.round((Date.parse(b.checkOut) - Date.parse(b.checkIn)) / 86_400_000);
