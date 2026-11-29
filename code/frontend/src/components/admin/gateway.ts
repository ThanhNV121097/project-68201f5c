/**
 * WHERE A SCREEN'S WRITES GO.
 *
 * ListPage and RecordPage do not know whether a save lands in the design's
 * in-memory store or on a server: they ask a gateway, wait for it, and draw
 * what it answers — a sentence under a field, a notice with a reason, or
 * nothing, which means it worked. A collection with no gateway of its own
 * gets `localGateway(collection)`, the in-memory behaviour every screen had
 * before.
 *
 * A gateway that throws is a server that could not be reached: the screens
 * say so, and what was typed stays where it was typed.
 */
import type { Row } from "../../data";
import { missing, type FieldSpec } from "./fields";
import { deleteRow, saveRow } from "./store";

/** What a write came back with. Empty means it worked. */
export interface Outcome {
  /** Sentences for refused fields, by field key. Nothing was saved. */
  fields?: Record<string, string>;
  /** A refusal or failure that belongs to no one field. */
  message?: string;
}

export interface Gateway {
  save(values: Row, existing: Row | undefined, specs: readonly FieldSpec[]): Promise<Outcome>;
  remove(row: Row): Promise<Outcome>;
  /** What a new record starts with, over the blank form. */
  defaults?: Record<string, unknown>;
}

export function localGateway(collection: string): Gateway {
  return {
    async save(values, _existing, specs) {
      const bad = missing(specs, values);
      if (Object.keys(bad).length > 0) return { fields: bad };
      saveRow(collection, values);
      return {};
    },
    async remove(row) {
      deleteRow(collection, row.id);
      return {};
    },
  };
}

/** What a person sees when the server cannot be reached. */
export const UNREACHABLE = "The shop's server could not be reached. Nothing was saved. Try again in a moment.";

export const PICTURE_REFUSED = "Use a JPEG, PNG or WebP picture of at most 5 MB.";

const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PICTURE_MAX = 5 * 1024 * 1024;

/** The sentence for a file the shop will not take, or null when it will. */
export function pictureProblem(file: { type: string; size: number }): string | null {
  return PICTURE_TYPES.includes(file.type) && file.size <= PICTURE_MAX ? null : PICTURE_REFUSED;
}
