/**
 * THE DESIGN'S OWN SERVER FOR CAKES AND KINDS. The rules here are the ones
 * docs/admin/SRS.md ADMIN-011..015 give the real one, played against the
 * in-memory store so the screens' refusals and notices can be judged. The
 * backend story deletes this file: the gateways are then calls to
 * /v1/admin/products and /v1/admin/categories, and the screens do not change.
 */
import { collections, setCollection, type Row } from "../../data";
import type { Gateway, Outcome } from "../../components/admin/gateway";
import { deleteRow, saveRow } from "../../components/admin/store";

const PRICE_RANGE = "Use a whole number of VND from 1 to 99.999.999.";
const STATUSES = ["live", "sold-out", "draft"];

/** "Bánh Dâu" → "banh-dau". */
function slug(name: string): string {
  return name
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** The id a new record takes from its name, with a number when it is taken. */
function freeId(name: string, collection: string): string {
  const taken = new Set((collections()[collection] ?? []).map((r) => r.id));
  const base = slug(name) || collection;
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
  return id;
}

function isPrice(v: unknown): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 99_999_999;
}

function empty(v: unknown): boolean {
  return v === "" || v === undefined || v === null;
}

function checkCake(v: Row): Record<string, string> {
  const bad: Record<string, string> = {};
  const name = String(v.name ?? "").trim();
  if (!name) bad.name = "Name is needed";
  else if (name.length > 120) bad.name = "Use at most 120 characters for the name.";
  if (!(collections().categories ?? []).some((k) => k.id === v.category)) bad.category = "Choose one of the kinds.";
  if (!STATUSES.includes(String(v.status))) bad.status = "Choose On sale, Sold out — hidden or Draft.";
  if (empty(v.price)) bad.price = "Enter a price for the small size.";
  else if (!isPrice(v.price)) bad.price = PRICE_RANGE;
  for (const key of ["price_m", "price_l"]) {
    if (!empty(v[key]) && !isPrice(v[key])) bad[key] = PRICE_RANGE;
  }
  return bad;
}

/** A size left empty is not stored at all, so it is not offered. */
function cleanCake(v: Row): Row {
  const row: Row = { ...v, name: String(v.name).trim() };
  for (const key of ["price_m", "price_l"]) if (empty(row[key])) delete row[key];
  return row;
}

function mentions(cakeId: string): boolean {
  const ordered = (collections().orders ?? []).some((o) =>
    Array.isArray(o.lines) && o.lines.some((l) => String(l).split("|")[0] === cakeId));
  return ordered || (collections().reviews ?? []).some((r) => r.cake === cakeId);
}

export const cakesGateway: Gateway = {
  defaults: { status: "live", deal: false, month: false },
  async save(values): Promise<Outcome> {
    const bad = checkCake(values);
    if (Object.keys(bad).length > 0) return { fields: bad };
    const row = cleanCake(values);
    if (!row.id) row.id = freeId(String(row.name), "products");
    saveRow("products", row);
    // One cake of the month at a time: the one just saved keeps it.
    if (row.month) {
      setCollection("products", (collections().products ?? []).map((r) =>
        r.id !== row.id && r.month ? { ...r, month: false } : r));
    }
    return {};
  },
  async remove(row): Promise<Outcome> {
    if (mentions(row.id)) {
      return { message: `${String(row.name)} is in orders or reviews and cannot be deleted. Mark it sold out instead.` };
    }
    deleteRow("products", row.id);
    return {};
  },
};

function listOf(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

export const kindsGateway: Gateway = {
  async save(values): Promise<Outcome> {
    const name = String(values.name ?? "").trim();
    if (!name) return { fields: { name: "Name is needed" } };
    if (listOf(values.sizes).length !== listOf(values.serves).length) {
      return { fields: { serves: "Give one \"how many it serves\" entry for each size." } };
    }
    const rows = collections().categories ?? [];
    const row: Row = { ...values, name, id: values.id ? String(values.id) : freeId(name, "categories") };
    if (!values.id) row.tint = (rows.length % 4) + 1;
    saveRow("categories", row);
    return {};
  },
  async remove(row): Promise<Outcome> {
    const n = (collections().products ?? []).filter((p) => p.category === row.id).length;
    if (n > 0) return { message: `${n} cakes still use ${String(row.name)}. Move or delete them first.` };
    deleteRow("categories", row.id);
    return {};
  },
};
