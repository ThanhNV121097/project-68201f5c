import { useState } from "react";
import DashboardLayout, { type NavGroup } from "../DashboardLayout";
import DataTable, { type Column } from "../DataTable";
import TableFilters, { SearchBox } from "../TableFilters";
import { Button, Confirm, Empty, Notice, RowMenu } from "./index";
import ManagedRecordDialog from "./ManagedRecordDialog";
import { columnsFromFields, fieldsOf, titleOf } from "./fields";
import { useSignedOut, type ManagedApi } from "./managed";
import { useCollection, type Row } from "../../data";
import { useTableQuery } from "../../lib/table";

/**
 * A SMALL LIST THE OWNER KEEPS THROUGH THE API — districts, reviews.
 *
 * The same screen as ListPage (search, table, Add, row menu, delete
 * question) with its writes made by `api`, so that what the server answers
 * is what the owner sees: a sentence under the field it refused, the
 * refusal of a delete, a failure with a way to try again, and the way back
 * to sign-in when the session has ended.
 */
export default function ManagedList({ collection, title, nav, searchPlaceholder, api, extraColumns = [] }: {
  collection: string;
  title: string;
  nav: readonly NavGroup[];
  searchPlaceholder?: string;
  api: ManagedApi;
  /** After the columns the schema gives: what the schema's table leaves out. */
  extraColumns?: readonly Column<Row>[];
}) {
  const t = useTableQuery({ size: 20 });
  // Free text is free: a guess at a closed set of choices from the rows on
  // screen would stop the owner from typing a value no row has yet.
  const specs = fieldsOf(collection).map((f) => (f.type === "text" ? { ...f, options: undefined } : f));
  const { items, total, pages, page, loading } = useCollection(collection, {
    page: t.page, pageSize: t.size, sort: t.sort, q: t.q,
  });

  const [editing, setEditing] = useState<Row | null>(null);
  const [confirming, setConfirming] = useState<Row | null>(null);
  const [notice, setNotice] = useState<{ message: string; retry?: () => void } | null>(null);
  const signedOut = useSignedOut();

  async function remove(row: Row) {
    setNotice(null);
    const outcome = await api.remove(row.id);
    if (outcome.ok) return;
    if (outcome.error.status === 401) {
      signedOut();
      return;
    }
    // A refusal (the record is in use) stands as said; a failure can be retried.
    const refused = outcome.error.status === 409;
    setNotice({ message: outcome.error.message, retry: refused ? undefined : () => void remove(row) });
  }

  const addButton = <Button kind="primary" icon="plus" onClick={() => setEditing({ id: "" })}>Add</Button>;

  return (
    <DashboardLayout title={title} nav={nav} actions={addButton}>
      {notice && (
        <Notice tone="alert" onClose={() => setNotice(null)}>
          <p>{notice.message}</p>
          {notice.retry && <Button kind="quiet" onClick={notice.retry}>Try again</Button>}
        </Notice>
      )}
      <TableFilters onClear={t.filtering ? t.clear : undefined}>
        <SearchBox value={t.q} onChange={t.setQ} placeholder={searchPlaceholder} />
      </TableFilters>

      <DataTable<Row>
        columns={[...columnsFromFields(specs), ...extraColumns]}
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
        caption={title}
        actions={(row) => (
          <RowMenu
            items={[
              { label: "Edit", onClick: () => setEditing(row) },
              { label: "Delete", onClick: () => setConfirming(row), danger: true },
            ]}
          />
        )}
        empty={
          <Empty
            title={t.filtering ? "Nothing matches those filters" : "Nothing here yet"}
            note={t.filtering ? "Clear a filter to see more." : undefined}
            action={t.filtering ? <Button onClick={t.clear}>Clear filters</Button> : addButton}
          />
        }
      />

      {/* Keyed on the record, so opening another one starts from ITS values. */}
      <ManagedRecordDialog key={editing?.id ?? "closed"} specs={specs} record={editing} heading={title}
        api={api} onClose={() => setEditing(null)} onSignedOut={signedOut} />

      <Confirm
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && void remove(confirming)}
        title={confirming ? `Delete ${titleOf(confirming)}?` : ""}
      />
    </DashboardLayout>
  );
}
