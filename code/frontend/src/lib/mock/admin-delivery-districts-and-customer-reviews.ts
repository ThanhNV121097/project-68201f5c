import { collections, type Row } from "../../data";
import { deleteRow, saveRow } from "../../components/admin/store";
import type { FieldIssue, ManagedApi, Outcome } from "../../components/admin/managed";

/**
 * THE DESIGN'S STAND-IN FOR C7–C12 (POST, PATCH, DELETE on /v1/admin/zones and
 * /v1/admin/reviews). It judges a write by the rules of services.md §3.7 and
 * answers as the server will — a 422 with the refused fields, a 409 IN_USE,
 * a 404 — then writes into the in-memory records the public pages read. The
 * backend story deletes this file and the two pages import a client instead.
 */
type Values = Record<string, unknown>;

const rows = (name: string): Row[] => collections()[name] ?? [];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
const text = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const long = (s: string) => [...s].length;
const issue = (field: string, code: string, message: string): FieldIssue => ({ field, code, message });
const blankValue = (v: unknown) => v === "" || v === null || v === undefined;

function refused(details: FieldIssue[]): Outcome {
  return { ok: false, error: { status: 422, code: "VALIDATION_FAILED", message: details[0].message, details } };
}

function missing(): Outcome {
  return { ok: false, error: { status: 404, code: "NOT_FOUND", message: "That record is no longer there." } };
}

function zoneIssues(v: Values, id?: string): FieldIssue[] {
  const out: FieldIssue[] = [];
  const name = text(v.name);
  if (!name) out.push(issue("name", "REQUIRED", "Give the district a name."));
  else if (long(name) > 80) out.push(issue("name", "TOO_LONG", "A district name can have at most 80 characters."));
  else if (rows("zones").some((r) => r.id !== id && fold(text(r.name)) === fold(name))) {
    out.push(issue("name", "DUPLICATE", `There is already a district called ${name}.`));
  }
  const fee = blankValue(v.fee) ? 0 : v.fee;
  if (typeof fee !== "number" || !Number.isInteger(fee)) {
    out.push(issue("fee", "INVALID_FORMAT", "The delivery fee must be a whole number of dong."));
  } else if (fee < 0 || fee > 9999999) {
    out.push(issue("fee", "OUT_OF_RANGE", "The delivery fee must be between 0 and 9.999.999 ₫."));
  }
  if (long(text(v.time)) > 80) out.push(issue("time", "TOO_LONG", "Time on the road can have at most 80 characters."));
  return out;
}

function realDay(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

function reviewIssues(v: Values): FieldIssue[] {
  const out: FieldIssue[] = [];
  const name = text(v.name);
  if (!name) out.push(issue("name", "REQUIRED", "Give the first name."));
  else if (long(name) > 60) out.push(issue("name", "TOO_LONG", "A first name can have at most 60 characters."));
  const stars = v.rating;
  if (!blankValue(stars) && (typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5)) {
    out.push(issue("rating", "OUT_OF_RANGE", "Stars must be a whole number from 1 to 5."));
  }
  const date = text(v.date);
  if (date && !realDay(date)) out.push(issue("date", "INVALID_FORMAT", "Write the date as YYYY-MM-DD, for example 2026-06-05."));
  const cake = text(v.cake);
  if (cake && !rows("products").some((r) => r.id === cake)) out.push(issue("cake", "UNKNOWN_REF", "Choose one of the cakes."));
  if (long(text(v.size)) > 40) out.push(issue("size", "TOO_LONG", "Size bought can have at most 40 characters."));
  if (long(text(v.text)) > 1000) out.push(issue("text", "TOO_LONG", "What they said can have at most 1000 characters."));
  return out;
}

/** A district's id: its name in lower case, accents gone, runs of other characters one hyphen. */
function zoneId(name: string): string {
  const base = fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "district";
  let id = base;
  for (let n = 2; rows("zones").some((r) => r.id === id); n += 1) id = `${base}-${n}`;
  return id;
}

function reviewId(): string {
  const top = rows("reviews").reduce((m, r) => Math.max(m, Number(/^r(\d+)$/.exec(r.id)?.[1] ?? 0)), 0);
  return `r${String(top + 1).padStart(2, "0")}`;
}

export const zonesApi: ManagedApi = {
  async save(v, id) {
    const found = id ? rows("zones").find((r) => r.id === id) : undefined;
    if (id && !found) return missing();
    const bad = zoneIssues(v, id);
    if (bad.length > 0) return refused(bad);
    const name = text(v.name);
    saveRow("zones", { ...found, id: found?.id ?? zoneId(name), name, fee: blankValue(v.fee) ? 0 : (v.fee as number), time: text(v.time) });
    return { ok: true };
  },
  async remove(id) {
    const found = rows("zones").find((r) => r.id === id);
    if (!found) return missing();
    // Orders keep the district's id; one that points here keeps it from being deleted.
    const used = rows("orders").filter((o) => o.district === id).length;
    if (used > 0) {
      const message = `${text(found.name)} is used by ${used} orders and cannot be deleted.`;
      return { ok: false, error: { status: 409, code: "CONFLICT", message, details: [issue("id", "IN_USE", message)] } };
    }
    deleteRow("zones", id);
    return { ok: true };
  },
};

export const reviewsApi: ManagedApi = {
  async save(v, id) {
    const found = id ? rows("reviews").find((r) => r.id === id) : undefined;
    if (id && !found) return missing();
    const bad = reviewIssues(v);
    if (bad.length > 0) return refused(bad);
    // A review never changes the cake's own rating figures: only this row is written.
    saveRow("reviews", {
      ...found,
      id: found?.id ?? reviewId(),
      name: text(v.name),
      rating: blankValue(v.rating) ? 0 : (v.rating as number),
      date: text(v.date),
      cake: text(v.cake),
      size: text(v.size),
      text: text(v.text),
    });
    return { ok: true };
  },
  async remove(id) {
    if (!rows("reviews").some((r) => r.id === id)) return missing();
    deleteRow("reviews", id);
    return { ok: true };
  },
};
