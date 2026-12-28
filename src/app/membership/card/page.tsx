// Changing the card a membership is charged to.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { updateCard } from "@/app/actions/membership";
import { CardForm } from "@/components/card-form";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/dal";
import { cardFormConfig } from "@/lib/payments/config";
import { getMembership } from "@/lib/payments/memberships";

export const metadata: Metadata = { title: "Membership card" };

export default function MembershipCardPage() {
  return (
    <main>
      <PageHeader title="Card" back="/membership" />
      <Suspense fallback={<Skeleton className="m-5 h-64" />}><Card /></Suspense>
    </main>
  );
}

async function Card() {
  const user = await requireUser("/membership/card");
  const membership = await getMembership(user.id);
  if (!membership || membership.status === "pending") redirect("/membership");
  return (
    <div className="space-y-6 p-5">
      <p className="text-sm">{membership.cardLabel ? <>Your membership is charged to <b>{membership.cardLabel}</b>. </> : null}The new card is used from the next payment on.</p>
      <CardForm config={cardFormConfig()} action={updateCard} email={user.email} label="Save card" />
    </div>
  );
}
