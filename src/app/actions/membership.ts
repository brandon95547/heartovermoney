"use server";

// Membership: joining with a card, moving to another tier, ending or keeping it, and changing
// the card. `next` is where the member was going (the art they tried to buy); they go on there
// once they're in.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CardState } from "@/components/card-form";
import { requireUser } from "@/lib/dal";
import { TIERS } from "@/lib/membership";
import { safeNext, withNext } from "@/lib/next-path";
import { membershipsReady } from "@/lib/payments/config";
import { cancelMembership, changeCard, changeTier, joinTier, keepMembership } from "@/lib/payments/memberships";

export type MembershipState = { error?: string; ok?: string } | undefined;

const NOT_ON: { error: string } = { error: "Card payments aren't on yet." };
const chosen = (form: FormData) => TIERS.find((t) => t.id === form.get("tier"));

export async function join(_: CardState, form: FormData): Promise<CardState> {
  const tier = chosen(form);
  if (!tier) return { error: "Choose a membership." };
  const next = safeNext(form.get("next"), "");
  const here = `/membership/join/${tier.id}`;
  const user = await requireUser(next ? withNext(here, next) : here);
  if (!membershipsReady(TIERS)) return NOT_ON;
  const token = form.get("token");
  if (typeof token !== "string" || !token) return { error: "Enter your card's details." };
  const { error, waiting } = await joinTier(user, tier.id, token);
  if (error) return { error };
  revalidatePath("/", "layout");
  // Still being confirmed: the Membership page says so, and keeps the way back.
  redirect(waiting && next ? withNext("/membership", next) : waiting || !next ? "/membership" : next);
}

export async function updateCard(_: CardState, form: FormData): Promise<CardState> {
  const user = await requireUser("/membership/card");
  const token = form.get("token");
  if (typeof token !== "string" || !token) return { error: "Enter your card's details." };
  const { error } = await changeCard(user.id, token);
  if (error) return { error };
  redirect("/membership");
}

async function change(run: (userId: string) => Promise<{ error?: string }>, ok: string): Promise<MembershipState> {
  const user = await requireUser("/membership");
  const { error } = await run(user.id);
  revalidatePath("/", "layout");
  return error ? { error } : { ok };
}

export async function moveTier(_: MembershipState, form: FormData): Promise<MembershipState> {
  const tier = chosen(form);
  if (!tier) return { error: "Choose a membership." };
  return change((userId) => changeTier(userId, tier.id), "Saved.");
}

export async function endMembership(): Promise<MembershipState> {
  return change(cancelMembership, "Your membership won't renew.");
}

export async function resumeMembership(): Promise<MembershipState> {
  return change(keepMembership, "Your membership continues.");
}
