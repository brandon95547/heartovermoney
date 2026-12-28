import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Settings } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { PageHeader, SectionLabel, Skeleton, buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/dal";
import { money } from "@/lib/format";
import { isSuperOptimistic, tierById } from "@/lib/membership";
import { listOrders, listSellerSales } from "@/lib/queries";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage(props: PageProps<"/profile">) {
  return (
    <main>
      {/* Settings live inside Profile, behind the gear (the client's navigation, October 2026). */}
      <PageHeader title="Profile" right={
        <Link href="/settings" aria-label="Settings" title="Settings" className="flex size-10 items-center justify-center rounded-full hover:bg-fog">
          <Settings className="size-5" strokeWidth={1.5} />
        </Link>
      } />
      <Suspense fallback={<Skeleton className="m-5 h-80" />}><Profile searchParams={props.searchParams} /></Suspense>
    </main>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const [user, sp] = await Promise.all([requireUser("/profile"), searchParams]);
  const tier = tierById(user.membershipTier);
  const [orders, sales] = await Promise.all([listOrders(user.id), listSellerSales(user.id)]);
  const superOptimistic = isSuperOptimistic(user.membershipTier);
  const link = (href: string, label: string, detail?: string) => (
    <Link href={href} className="flex items-center justify-between py-4 text-sm">
      <span>{label}</span><span className="flex items-center gap-2 text-muted">{detail}<ChevronRight className="size-4" /></span>
    </Link>
  );
  return (
    <div className="space-y-6 p-5">
      {sp.reset && <p role="status" className="rounded-md bg-go/10 p-3 text-sm text-go">Your new password is set, and you&apos;re signed in.</p>}
      <div className="flex items-center gap-4">
        <span className="flex size-14 items-center justify-center rounded-full bg-ink text-xl font-bold text-white">{user.displayName[0]}</span>
        <div>
          <p className="text-lg font-semibold">{user.displayName}</p>
          <p className="text-sm text-muted">@{user.username}{user.tagline ? ` · ${user.tagline}` : ""}</p>
          {user.isVip && (
            <span className="mt-1 inline-block rounded bg-vip px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              {superOptimistic ? "Super Optimistic VIP" : "VIP"}
            </span>
          )}
        </div>
      </div>
      <nav className="divide-y divide-line border-y border-line">
        {link("/vault", "Vault", "Your collection")}
        {link("/profile/cards", "My cards", "Cards and tickets")}
        {link("/membership", "Membership", superOptimistic ? undefined : tier ? tier.name : "Join")}
        {link("/posts", "The next event")}
        {user.role === "admin" && link("/admin", "Admin panel", "Staff")}
        {user.role === "admin" && link("/admin/check-in", "Door check-in", "Staff")}
      </nav>
      {sales.length > 0 && (
        <section>
          <SectionLabel className="mb-2">Your sales</SectionLabel>
          <dl className="divide-y divide-line">
            {sales.map((r) => (
              <div key={r.label} className="flex justify-between py-3 text-sm">
                <dt>{r.label} · {r.items} sold</dt><dd className="font-semibold">{money(r.cents)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section>
        <SectionLabel className="mb-2"><span id="orders">Orders</span></SectionLabel>
        {orders.length ? (
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="flex justify-between py-3 text-sm">
                  <span className="capitalize">{o.kind === "lot" ? "Auction lot" : o.kind} · {o.createdAt.toLocaleDateString("en-US", { timeZone: "America/New_York" })}{o.status === "refunded" ? " · refunded" : o.status === "pending" ? " · payment due" : ""}</span>
                  <span className="font-semibold">{money(o.totalCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">No orders yet.</p>}
      </section>
      <form action={signOut}><button className={buttonClass("outline", "w-full")}>Sign out</button></form>
    </div>
  );
}
