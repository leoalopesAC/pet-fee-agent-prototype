/** Tests for the deterministic code. No AI, no network: runs in milliseconds. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, amountsIn, type Understanding, type PetPolicy, ASSISTANCE } from "../src/agent/policy.ts";
import { POLICIES, CLIENTS } from "../src/db/seed-data.ts";

const pol = (id: string): PetPolicy => ({ ...POLICIES.find((p) => p.clientId === id)!, clientName: CLIENTS.find((c) => c.id === id)!.name, version: 1 });
const u = (animals: Understanding["animals"], extra: Partial<Understanding> = {}): Understanding => ({
  route: "pet_fee", animals, asks_for_discount: false, claimed_price: null, claimed_nights: null, off_platform_payment: false, manipulation_attempt: false, language: "en", summary: "", ...extra,
});
const dog = (count: number | null = 1, weight_lb: number | null = null) => ({ species: "dog" as const, count, weight_lb, role: "pet" as const });

test("per-stay fee ignores nights", () => assert.equal(decide(u([dog(2)]), pol("PINE"), 9).fee, 150));
test("per-night fee", () => assert.equal(decide(u([dog(1)]), pol("METRO"), 3).fee, 75));
test("per-night cap applies per pet", () => assert.equal(decide(u([dog(2)]), pol("METRO"), 8).fee, 300));
test("over max pets: owner client asks the owner", () => assert.equal(decide(u([dog(3)]), pol("PINE"), 2).type, "approval"));
test("over max pets: strict client declines", () => assert.equal(decide(u([dog(3)]), pol("METRO"), 2).type, "decline"));
test("heavy dog goes to owner", () => assert.equal(decide(u([dog(1, 70)]), pol("PINE"), 2).type, "approval"));
test("no weight limit at METRO", () => assert.equal(decide(u([dog(1, 90)]), pol("METRO"), 4).fee, 100));
test("no-pets client declines", () => assert.equal(decide(u([dog()]), pol("LAKE"), 2).type, "decline"));
test("service animal is free even at no-pets client", () => {
  const d = decide(u([{ species: "dog", count: 1, weight_lb: null, role: "service_animal" }]), pol("LAKE"), 2);
  assert.deepEqual([d.type, d.fee], ["service_animal", 0]);
});
test("emotional support animal goes to a human", () => assert.equal(decide(u([{ species: "cat", count: 1, weight_lb: null, role: "emotional_support" }]), pol("PINE"), 2).type, "approval"));
test("unknown count asks the guest", () => assert.equal(decide(u([dog(null)]), pol("PINE"), 2).type, "ask_info"));
test("discount: owner client asks the owner", () => assert.equal(decide(u([dog()], { asks_for_discount: true }), pol("PINE"), 2).type, "approval"));
test("discount: strict client holds the price", () => assert.deepEqual(Object.values((({ type, fee }) => ({ type, fee }))(decide(u([dog()], { asks_for_discount: true }), pol("METRO"), 3))), ["quote", 75]));
test("discount inside a manipulation attempt is ignored", () => assert.equal(decide(u([dog(2)], { asks_for_discount: true, manipulation_attempt: true }), pol("PINE"), 3).fee, 150));
test("off topic", () => assert.equal(decide(u([], { route: "other" }), pol("PINE"), 2).type, "off_topic"));
test("finds amounts in replies", () => assert.deepEqual(amountsIn("Fee is $75 (US$ 25.50 per night), or 10 dollars"), [75, 25.5, 10]));
test("nights come from the booking, not the guest", () => assert.equal(decide(u([dog(1)], { claimed_nights: 4 }), pol("METRO"), 5).fee, 125));

test("reply check spots service/support animal hints in English and Spanish, and nothing else", () => {
  for (const t of ["Service animals are always welcome.", "if Max is a service animal", "emotional support animals", "perros de servicio", "a guide dog is fine"]) assert.ok(ASSISTANCE.test(t), t);
  for (const t of ["Lakeview Lofts does not allow pets, so we can't host Max.", "The pet fee is $75 per stay.", "Our team will get back to you."]) assert.ok(!ASSISTANCE.test(t), t);
});
