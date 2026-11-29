/**
 * THE LIST SCREEN OF A MANAGEMENT AREA, WHOLE.
 *
 * Nine tenths of every CMS this product builds is this one screen, repeated
 * per collection: a menu down the left, a search box and the filters the
 * list is really read through, a table with its order and its page numbers,
 * Add in a dialog, Edit on the row, Delete behind a question, and the empty
 * state a new account sees on its first day.
 *
 * Each of those parts already shipped — DashboardLayout, TableFilters,
 * DataTable, FormDialog, Confirm, Empty — and a design turn was still
 * writing the ASSEMBLY of them eleven times a project, in its own way each
 * time. That assembly is model output, which is the bill and the clock both,
 * spent on the one part of a site nobody is judging on taste. So it ships,
 * and a CMS page is what differs:
 *
 *   export default function Products() {
 *     return (
 *       <ListPage
 *         collection="products"
 *         title={useContent("pages.admin.products.title")}
 *         nav={ADMIN_NAV}
 *         rowHref={(r) => `/admin/products/${r.id}`}
 *         filters={[{ key: "status", label: "Status",
 *           options: [["draft", "Draft"], ["live", "Live"]] }]}
 *       />
 *     );
 *   }
 *
 * Nothing above is required but the collection, the title and the menu: the
 * columns and the form come from src/data/schema.json (fields.tsx), and
 * `columns` or `fields` replace them where a turn wants something else.
 *
 * THE FILTERS AND THE PAGE LIVE IN THE ADDRESS BAR (src/lib/table.ts), so
 * "what is waiting for review" is a link somebody can send, and opening a
 * record and coming back lands on the same page of the same list.
 */
import { useState } from "react";
import DashboardLayout, { type NavGroup } from "../DashboardLayout";
import DataTable, { type Column } from "../DataTable";
import TableFilters, { SearchBox, FilterSelect } from "../TableFilters";
import { Button, Confirm, Empty, FormDialog, Notice, RowMenu } from "./index";
import SectionedForm from "./SectionedForm";
import { blank, columnsFromFields, fieldsOf, titleOf, type FieldSpec } from "./fields";
import { localGateway, UNREACHABLE, type Gateway } from "./gateway";
import { useCollection, type Filter, type Row } from "../../data";
import { useTableQuery } from "../../lib/table";

export interface ListFilter {
  key: string;
  label: string;
  options: readonly (readonly [string, string])[];
}

type WriteNotice = { tone: "done" | "alert"; text: string } | null;

/** What the last write said — "Saved.", or why a delete was refused — and the delete itself. */
function useWriteNotice(writes: Gateway) {
  const [notice, setNotice] = useState<WriteNotice>(null);
  async function destroy(row: Row) {
    try {
      const out = await writes.remove(row);
      setNotice(out.message ? { tone: "alert", text: out.message } : null);
    } catch {
      setNotice({ tone: "alert", text: UNREACHABLE });
    }
  }
  return [notice, setNotice, destroy] as const;
}

/** Above the table: why the list could not load, then what the last write said. */
function Notices({ error, notice, onClose }: { error: Error | null; notice: WriteNotice; onClose: () => void }) {
  return (
    <>
      {error && <Notice tone="alert">The list could not be loaded: {error.message}</Notice>}
      {notice && <Notice tone={notice.tone} onClose={onClose}>{notice.text}</Notice>}
    </>
  );
}

/** What an empty table says: nothing yet (with Add), or nothing matching (with Clear filters). */
function NothingHere({ filtering, onClear, add }: { filtering: boolean; onClear: () => void; add: React.ReactNode }) {
  return (
    <Empty
      title={filtering ? "Nothing matches those filters" : "Nothing here yet"}
      note={filtering ? "Clear a filter to see more." : undefined}
      action={filtering ? <Button onClick={onClear}>Clear filters</Button> : add}
    />
  );
}

function FilterSelects({ filters, get, set }: {
  filters: readonly ListFilter[];
  get: (key: string) => string;
  set: (key: string, value: string) => void;
}) {
  return filters.map((f) => (
    <FilterSelect key={f.key} label={f.label} value={get(f.key)} onChange={(v) => set(f.key, v)} options={f.options} />
  ));
}

export default function ListPage({
  collection, title, nav, brand, columns, fields, filters = [], search = true,
  searchPlaceholder, searchFields, rowHref, add = true, remove = true, caption, actions, children, gateway,
}: {
  /** The collection this screen lists, as src/data/schema.json names it. */
  collection: string;
  title: string;
  nav: readonly NavGroup[];
  brand?: React.ReactNode;
  /** Replaces the columns derived from the schema. */
  columns?: readonly Column<Row>[];
  /** Replaces the form fields derived from the schema. */
  fields?: readonly FieldSpec[];
  filters?: readonly ListFilter[];
  search?: boolean;
  searchPlaceholder?: string;
  /** The fields the search box reads, when not every text field. */
  searchFields?: readonly string[];
  /** Where a row opens. Without it the row does not open anywhere. */
  rowHref?: (row: Row) => string;
  /** False where records are not created here — an orders list. */
  add?: boolean;
  remove?: boolean;
  caption?: string;
  /** Beside Add in the top bar: Export, Import, whatever this list has. */
  actions?: React.ReactNode;
  /** Above the table: a row of <Stat>, a notice, anything this list needs. */
  children?: React.ReactNode;
  /** Where saves and deletes go. The in-memory store when not given. */
  gateway?: Gateway;
}) {
  const t = useTableQuery({ size: 20 });
  const writes = gateway ?? localGateway(collection);
  const specs = fields ?? fieldsOf(collection);
  const where: Record<string, Filter | undefined> = {};
  for (const f of filters) where[f.key] = t.get(f.key);
  const { items, total, pages, page, loading, error } = useCollection(collection, {
    page: t.page, pageSize: t.size, sort: t.sort, q: t.q, where, search: searchFields,
  });
  const [notice, setNotice, destroy] = useWriteNotice(writes);

  // The record in the dialog: a row being edited, or a blank one to add.
  const [editing, setEditing] = useState<Row | null>(null);
  const [confirming, setConfirming] = useState<Row | null>(null);
  const open = (row: Row | null) => setEditing(row ?? ({ id: "" } as Row));

  const addButton = add ? <Button kind="primary" icon="plus" onClick={() => open(null)}>Add</Button> : null;

  return (
    <DashboardLayout title={title} nav={nav} brand={brand} actions={<>{actions}{addButton}</>}>
      {children}
      <Notices error={error} notice={notice} onClose={() => setNotice(null)} />
      {(search || filters.length > 0) && (
        <TableFilters onClear={t.filtering ? t.clear : undefined}>
          {search && <SearchBox value={t.q} onChange={t.setQ} placeholder={searchPlaceholder} />}
          <FilterSelects filters={filters} get={t.get} set={t.set} />
        </TableFilters>
      )}

      <DataTable<Row>
        columns={columns ?? columnsFromFields(specs)}
        rows={items}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pages={pages}
        size={t.size}
        sort={t.sort}
        onSort={t.toggleSort}
        onPage={t.setPage}
        onSize={t.setSize}
        loading={loading}
        caption={caption ?? title}
        href={rowHref}
        actions={(row) => (
          <RowMenu
            items={[
              { label: "Edit", onClick: () => open(row) },
              ...(remove ? [{ label: "Delete", onClick: () => setConfirming(row), danger: true }] : []),
            ]}
          />
        )}
        empty={<NothingHere filtering={t.filtering} onClear={t.clear} add={addButton} />}
      />

      {/* Keyed on the record, so opening another one starts from ITS values
          and not from what was typed into the last. */}
      <RecordDialog key={editing?.id ?? "closed"} gateway={writes} specs={specs} record={editing}
        heading={title} onClose={() => setEditing(null)} onSaved={() => setNotice({ tone: "done", text: "Saved." })} />

      <Confirm
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && void destroy(confirming)}
        title={confirming ? `Delete ${titleOf(confirming)}?` : ""}
      />
    </DashboardLayout>
  );
}

/**
 * The add-and-edit dialog. Its own component so that its state — what has
 * been typed, what was refused — belongs to ONE record and is thrown away
 * with it.
 */
function RecordDialog({ gateway, specs, record, heading, onClose, onSaved }: {
  gateway: Gateway;
  specs: readonly FieldSpec[];
  /** The row being edited, a row with no id to add one, or null when shut. */
  record: Row | null;
  heading: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const adding = !record?.id;
  const [values, setValues] = useState<Record<string, unknown>>(() => (adding ? { ...blank(specs), ...gateway.defaults } : { ...record }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const roomy = specs.length > 5;

  async function save() {
    setSaving(true);
    setFailure("");
    try {
      const out = await gateway.save({ ...(record ?? {}), ...values } as Row, adding ? undefined : (record ?? undefined), specs);
      setErrors(out.fields ?? {});
      if (out.message) setFailure(out.message);
      else if (!out.fields || Object.keys(out.fields).length === 0) {
        onSaved();
        onClose();
      }
    } catch {
      setFailure(UNREACHABLE);
    } finally {
      setSaving(false);
    }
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
          <Button kind="primary" disabled={saving} onClick={() => void save()}>
            {saving ? "Saving…" : adding ? "Add" : "Save changes"}
          </Button>
        </>
      }
    >
      {failure && <div className="mb-4"><Notice tone="alert">{failure}</Notice></div>}
      <SectionedForm fields={specs} values={values} errors={errors} columns={roomy ? 2 : 1}
        onChange={(key, v) => setValues((cur) => ({ ...cur, [key]: v }))} />
    </FormDialog>
  );
}
