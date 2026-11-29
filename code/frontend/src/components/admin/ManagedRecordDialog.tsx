import { useState } from "react";
import { Button, FormDialog, Notice } from "./index";
import { Form } from "./Form";
import { blank, titleOf, type FieldSpec } from "./fields";
import { fieldErrors, type ManagedApi } from "./managed";
import type { Row } from "../../data";

/**
 * The add-and-edit dialog of a list whose writes go to the API.
 *
 * What was typed stays after a refusal: a field the server refused shows its
 * sentence under it, and a failure that is not about a field shows the
 * server's message with a way to send the same values again. Its state
 * belongs to ONE record and is thrown away with it (the list keys it).
 */
export default function ManagedRecordDialog({ specs, record, heading, api, onClose, onSignedOut }: {
  specs: readonly FieldSpec[];
  /** The row being edited, a row with no id to add one, or null when shut. */
  record: Row | null;
  heading: string;
  api: ManagedApi;
  onClose: () => void;
  onSignedOut: () => void;
}) {
  const adding = !record?.id;
  const [values, setValues] = useState<Record<string, unknown>>(() => (adding ? blank(specs) : { ...record }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const roomy = specs.length > 5;

  async function save() {
    setBusy(true);
    setFailure(null);
    // Only the form's own fields: the server refuses a key it does not define.
    const payload = Object.fromEntries(specs.map((f) => [f.key, values[f.key]]));
    const outcome = await api.save(payload, record?.id || undefined);
    setBusy(false);
    if (outcome.ok) {
      onClose();
      return;
    }
    const { error } = outcome;
    if (error.status === 401) {
      onSignedOut();
      return;
    }
    const refused = fieldErrors(error, specs.map((f) => f.key));
    setErrors(refused);
    if (Object.keys(refused).length === 0) setFailure(error.message);
  }

  return (
    <FormDialog
      open={record !== null}
      onClose={onClose}
      wide={roomy}
      title={adding ? `Add to ${heading.toLowerCase()}` : `Edit ${titleOf(record ?? undefined)}`}
      description={adding ? undefined : "Changes show on the site as soon as they are saved."}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" onClick={() => void save()} disabled={busy}>
            {busy ? "Saving…" : adding ? "Add" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {failure && (
          <Notice tone="alert">
            <p>{failure}</p>
            <Button kind="quiet" onClick={() => void save()} disabled={busy}>Try again</Button>
          </Notice>
        )}
        <Form fields={specs} values={values} errors={errors} columns={roomy ? 2 : 1}
          onChange={(key, v) => setValues((cur) => ({ ...cur, [key]: v }))} />
      </div>
    </FormDialog>
  );
}
