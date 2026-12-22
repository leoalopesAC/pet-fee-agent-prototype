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
