"use client";

// A member's own changes to their membership: moving tier, ending it, keeping it.
import { endMembership, moveTier, resumeMembership, type MembershipState } from "@/app/actions/membership";
import { Message } from "@/components/form-message";
import { buttonClass } from "@/components/ui";
import { useKeptForm } from "@/lib/use-kept-form";

function Change({ action, confirmText, className, label, children }: {
  action: (state: MembershipState, form: FormData) => Promise<MembershipState>;
  confirmText?: string; className: string; label: string; children?: React.ReactNode;
}) {
  const { state, pending, form } = useKeptForm(action, { confirmText });
  return (
    <form {...form}>
      {children}
      <button disabled={pending} className={className}>{pending ? "Saving…" : label}</button>
      <Message state={state} />
    </form>
  );
}

export function MoveTier({ tier, label, confirmText, dark }: { tier: string; label: string; confirmText?: string; dark: boolean }) {
  return (
    <Change action={moveTier} label={label} confirmText={confirmText} className={buttonClass(dark ? "black" : "outline", "h-10 px-4 text-xs")}>
      <input type="hidden" name="tier" value={tier} />
    </Change>
  );
}

export const EndMembership = ({ confirmText }: { confirmText: string }) =>
  <Change action={endMembership} label="Cancel membership" confirmText={confirmText} className="min-h-11 w-full text-sm text-muted underline" />;

export const KeepMembership = () =>
  <Change action={resumeMembership} label="Keep my membership" className={buttonClass("black", "w-full")} />;
