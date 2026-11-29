/**
 * ONE RECORD, OPEN.
 *
 * The other screen of a management area: what the list opens onto. A record
 * with four fields belongs in the list's dialog and never needs this; a
 * record with twenty — a product with its description, its pictures, its
 * price, its stock and its status — needs a page, and the fields group into
 * areas (<Sections>) rather than running down one column for two screenfuls.
 *
 *   export default function Product() {
 *     const { id } = useParams();
 *     return (
 *       <RecordPage collection="products" id={id} nav={ADMIN_NAV}
 *         backTo="/admin/products"
 *         title={useContent("pages.admin.products.title")} />
 *     );
 *   }
 *
 * The fields come from src/data/schema.json; giving a spec a `section` puts
 * it on a tab of that name, and a page that passes none gets one panel.
 *
 * WHAT IT REFUSES TO GUESS: a record the list cannot find. An id that is not
 * there is a link somebody followed after the record was deleted, or a typed
 * address, and a page that draws an empty form for it invites the person to
 * save a new record under an id of their own — so it says so and offers the
 * way back.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout, { type NavGroup } from "../DashboardLayout";
import { Breadcrumb, Button, Confirm, Empty, Notice, PageHeader, Panel } from "./index";
import SectionedForm from "./SectionedForm";
import { fieldsOf, titleOf, type FieldSpec } from "./fields";
import { localGateway, UNREACHABLE, type Gateway } from "./gateway";
import { useRecord, type Row } from "../../data";

export default function RecordPage({
  collection, id, nav, title, brand, fields, backTo, remove = true, children, gateway,
}: {
  collection: string;
  /** From useParams(). */
  id: string | undefined;
  nav: readonly NavGroup[];
  /** The AREA's name for the top bar — "Products", not this record's name. */
  title: string;
  brand?: React.ReactNode;
  fields?: readonly FieldSpec[];
  /** The list this record belongs to, for the crumb and after a delete. */
  backTo?: string;
  remove?: boolean;
  /** Under the form: related lists, a log, whatever this record has. */
  children?: React.ReactNode;
  /** Where saves and deletes go. The in-memory store when not given. */
  gateway?: Gateway;
}) {
  const navigate = useNavigate();
  const writes = gateway ?? localGateway(collection);
  const { item } = useRecord(collection, id);
  const specs = fields ?? fieldsOf(collection);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  // A refusal or failure that belongs to no one field, and what it says.
  const [failure, setFailure] = useState("");
  const [confirming, setConfirming] = useState(false);

  // The record arrives from the store; it changes when another screen edits
  // it, and the form follows it rather than holding a stale copy.
  useEffect(() => {
    if (item) setValues({ ...item });
  }, [item]);

  async function save() {
    setSaving(true);
    setSaved(false);
    setFailure("");
    try {
      const out = await writes.save({ ...(item ?? ({ id: id ?? "" } as Row)), ...values } as Row, item, specs);
      setErrors(out.fields ?? {});
      if (out.message) setFailure(out.message);
      else setSaved(!out.fields || Object.keys(out.fields).length === 0);
    } catch {
      setFailure(UNREACHABLE);
    } finally {
      setSaving(false);
    }
  }

  async function destroy() {
    if (!item) return;
    setSaved(false);
    try {
      const out = await writes.remove(item);
      if (out.message) {
        setFailure(out.message);
        return;
      }
    } catch {
      setFailure(UNREACHABLE);
      return;
    }
    // Two calls, not navigate(backTo ?? -1): the router's delta overload
    // takes a number and its address overload a string, never a union.
    if (backTo) navigate(backTo);
    else navigate(-1);
  }

  const change = (key: string, v: unknown) => {
    setValues((cur) => ({ ...cur, [key]: v }));
    setSaved(false);
  };

  return (
    <DashboardLayout title={title} nav={nav} brand={brand}>
      {backTo && <Breadcrumb trail={[{ label: title, to: backTo }, { label: titleOf(item) }]} />}
      {!item
        ? (
          <Empty
            title="This record is not here"
            note="It may have been deleted since the link was made."
            action={backTo ? <Button onClick={() => navigate(backTo)}>Back to the list</Button> : undefined}
          />
        )
        : (
          <>
            <PageHeader
              title={titleOf(item)}
              actions={
                <>
                  {remove && <Button kind="quiet" icon="remove" onClick={() => setConfirming(true)}>Delete</Button>}
                  <Button kind="primary" icon="check" disabled={saving} onClick={() => void save()}>
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                </>
              }
            />
            {saved && <Notice tone="done" onClose={() => setSaved(false)}>Saved.</Notice>}
            {failure && <Notice tone="alert" onClose={() => setFailure("")}>{failure}</Notice>}
            <Panel><SectionedForm fields={specs} values={values} errors={errors} onChange={change} /></Panel>
            {children}
            <Confirm
              open={confirming}
              onClose={() => setConfirming(false)}
              onConfirm={() => void destroy()}
              title={`Delete ${titleOf(item)}?`}
            />
          </>
        )}
    </DashboardLayout>
  );
}
