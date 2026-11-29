/**
 * ONE FORM IN TABS: the fields a schema groups into sections, each section a
 * tab. The record page and the add dialog draw the same form, so both come
 * through here. A refused field sitting on another tab brings that tab
 * forward, because a sentence nobody can see is a save that does nothing.
 */
import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Form } from "./Form";
import type { FieldSpec } from "./fields";

/** The sections the fields ask for, in the order they first appear. */
function areasOf(fields: readonly FieldSpec[]): string[] {
  const areas: string[] = [];
  for (const f of fields) {
    const area = f.section ?? "";
    if (area && !areas.includes(area)) areas.push(area);
  }
  return areas;
}

export default function SectionedForm({ fields, values, errors, onChange, columns }: {
  fields: readonly FieldSpec[];
  values: Record<string, unknown>;
  errors: Record<string, string>;
  onChange: (key: string, value: unknown) => void;
  columns?: 1 | 2;
}) {
  const areas = areasOf(fields);
  const [tab, setTab] = useState(areas[0] ?? "");
  const bad = areas.find((a) => fields.some((f) => (f.section ?? "") === a && errors[f.key]));
  useEffect(() => {
    if (bad) setTab(bad);
  }, [bad, errors]);

  if (areas.length === 0) {
    return <Form fields={fields} values={values} errors={errors} onChange={onChange} columns={columns} />;
  }
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-4">
      <TabsList>
        {areas.map((a) => <TabsTrigger key={a} value={a}>{a}</TabsTrigger>)}
      </TabsList>
      {areas.map((a) => (
        <TabsContent key={a} value={a}>
          <Form fields={fields.filter((f) => (f.section ?? "") === a)} values={values} errors={errors}
            onChange={onChange} columns={columns} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
