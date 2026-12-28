// Joining: the membership chosen, what it costs each month, and the card it's charged to.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { join } from "@/app/actions/membership";
import { CardForm } from "@/components/card-form";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/dal";
import { money } from "@/lib/format";
import { TIERS, tierById } from "@/lib/membership";
import { seatProblem } from "@/lib/membership-seats";
import { safeNext, withNext } from "@/lib/next-path";
import { cardFormConfig, membershipsReady } from "@/lib/payments/config";
import { getMembership } from "@/lib/payments/memberships";

export const metadata: Metadata = { title: "Join" };

export default function JoinPage(props: PageProps<"/membership/join/[tier]">) {
  return (
    <main>
      <PageHeader title="Join" back="/membership" />
      <Suspense fallback={<Skeleton className="m-5 h-96" />}><Join {...props} /></Suspense>
    </main>
  );
}

async function Join({ params, searchParams }: PageProps<"/membership/join/[tier]">) {
  const [{ tier: id }, sp] = await Promise.all([params, searchParams]);
  const tier = tierById(id);
  if (!tier) notFound();
  const next = safeNext(sp.next, "");
  const here = `/membership/join/${tier.id}`;
  const user = await requireUser(next ? withNext(here, next) : here);
  if (await getMembership(user.id)) redirect("/membership");
  const full = await seatProblem(tier.id, user.membershipTier);
  const price = money(tier.cents, { cents: true });
  return (
    <div className="space-y-6 p-5">
      <div className="flex items-baseline justify-between gap-4 rounded-md border border-ink p-4">
        <h2 className="font-bold">{tier.name}</h2>
        <p className="font-bold">{price} / month</p>
      </div>
      {full ? <p role="alert" className="rounded-md bg-alert/10 p-3 text-sm text-alert">{full}</p> : (
        <>
          <p className="text-sm">{price} is charged today, then every month until you cancel. Cancel any time on the Membership page; you stay a member to the end of the month you paid for.</p>
          <CardForm config={membershipsReady(TIERS) ? cardFormConfig() : null} action={join} fields={{ tier: tier.id, next }} email={user.email}
            label={`Join · ${price} a month`} />
        </>
      )}
    </div>
  );
}
