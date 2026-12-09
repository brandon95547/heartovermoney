// An event's food vendors and their menus, with what each has sold: the team pays vendors to
// come out, and sees which sold the most. Items without a vendor are Heart Over Money's own.
import { addMenuItem, removeMenuItem, removeVendor, saveVendor } from "@/app/actions/admin/events";
import { AdminForm } from "@/components/admin-form";
import { AccountField, MoneyField, Section, SelectField, TextField } from "@/components/admin-ui";
import { money } from "@/lib/format";

type Item = { id: string; name: string; category: string; priceCents: number; vendorId: string | null; sold: number; revenue: number };
type Vendor = { id: string; name: string; username: string | null };

const small = "[&_button]:h-8 [&_button]:px-3 [&_button]:text-xs";

export function Vendors({ eventId, vendors, menu }: { eventId: string; vendors: Vendor[]; menu: Item[] }) {
  const groups = [{ id: null, name: "Heart Over Money", username: null }, ...vendors]
    .map((v) => {
      const items = menu.filter((m) => m.vendorId === v.id);
      return { ...v, items, sold: items.reduce((t, i) => t + i.sold, 0), revenue: items.reduce((t, i) => t + i.revenue, 0) };
    })
    .filter((g) => g.id || g.items.length)
    .sort((a, b) => b.sold - a.sold);
  return (
    <Section title="Food vendors and menus">
      <p className="text-xs text-muted">Most items sold first.</p>
      {groups.map((g) => (
        <div key={g.id ?? "house"} className="space-y-2 rounded-md border border-line p-4">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span><b>{g.name}</b>{g.username && <span className="text-xs text-muted"> @{g.username}</span>}</span>
            <span className="text-xs">{g.sold} sold · {money(g.revenue, { cents: true })}</span>
          </p>
          <ul className="divide-y divide-line">
            {g.items.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span><b>{m.name}</b> <span className="text-xs text-muted">{m.category} · {m.sold} sold</span></span>
                <span className="flex items-center gap-3">
                  {money(m.priceCents, { cents: true })}
                  <AdminForm action={removeMenuItem} submit="Remove" variant="outline" className={small}>
                    <input type="hidden" name="id" value={m.id} />
                  </AdminForm>
                </span>
              </li>
            ))}
            {!g.items.length && <li className="py-2 text-sm text-muted">Nothing on their menu yet.</li>}
          </ul>
          {g.id && (
            <div className="flex flex-wrap items-end gap-3">
              <AdminForm action={saveVendor} submit="Save" variant="outline" className={`flex-1 space-y-3 ${small}`}>
                <input type="hidden" name="id" value={g.id} />
                <div className="grid grid-cols-2 gap-3">
                  <TextField label="Vendor" name="name" required maxLength={80} defaultValue={g.name} />
                  <AccountField username={g.username} />
                </div>
              </AdminForm>
              {!g.items.length && (
                <AdminForm action={removeVendor} submit="Remove the vendor" variant="outline" className={small}>
                  <input type="hidden" name="id" value={g.id} />
                </AdminForm>
              )}
            </div>
          )}
        </div>
      ))}
      <AdminForm action={saveVendor} submit="Add the vendor" variant="outline">
        <input type="hidden" name="eventId" value={eventId} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="New vendor" name="name" required maxLength={80} placeholder="Taco truck" />
          <AccountField />
        </div>
      </AdminForm>
      <AdminForm action={addMenuItem} submit="Add to the menu" variant="outline">
        <input type="hidden" name="eventId" value={eventId} />
        <SelectField label="Sold by" name="vendorId" options={[["", "Heart Over Money"], ...vendors.map((v) => [v.id, v.name] as const)]} />
        <div className="grid grid-cols-3 gap-3">
          <TextField label="Item" name="name" required maxLength={80} />
          <TextField label="Category" name="category" maxLength={40} placeholder="Food or Drinks" />
          <MoneyField label="Price" name="price" required />
        </div>
      </AdminForm>
    </Section>
  );
}
