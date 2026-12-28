"use client";

// "…" on someone else's photo or conversation: report it, or block the person. A native
// <dialog>, like the site menu.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { blockPerson, reportPerson, reportPhoto, type SafetyState } from "@/app/actions/safety";
import { Message } from "@/components/form-message";
import { buttonClass } from "@/components/ui";
import { REPORT_REASONS } from "@/lib/report-reasons";

export function SafetyMenu({ username, photoId }: { username: string; photoId?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [state, setState] = useState<SafetyState>();
  const [pending, start] = useTransition();
  const open = () => { setState(undefined); dialog.current?.showModal(); };
  const close = () => dialog.current?.close();
  const report = (form: FormData) => start(async () => {
    const reason = String(form.get("reason") ?? "");
    setState(photoId ? await reportPhoto(photoId, reason) : await reportPerson(username, reason));
  });
  const block = () => start(async () => {
    const result = await blockPerson(username);
    if (result?.error) return setState(result);
    close();
    // A blocked person's conversation is gone.
    if (!photoId) router.push("/chat");
  });
  return (
    <>
      <button type="button" onClick={open} aria-label={`Report or block @${username}`} aria-haspopup="dialog" className="flex size-11 items-center justify-center drop-shadow">
        <Ellipsis className="size-6" strokeWidth={1.5} />
      </button>
      <dialog ref={dialog} aria-label={`Report or block @${username}`} onClick={(e) => { if (e.target === dialog.current) close(); }}
        className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-md bg-paper p-5 text-ink backdrop:bg-black/50">
        {state?.ok ? (
          <div className="space-y-4">
            <p role="status" className="text-sm">{state.ok}</p>
            <button type="button" onClick={close} className={buttonClass("black", "w-full")}>Done</button>
          </div>
        ) : (
          <div className="space-y-4">
            <form action={report} className="space-y-3">
              <h2 className="text-base font-bold">{photoId ? "Report this photo" : `Report @${username}'s messages`}</h2>
              <fieldset>
                <legend className="sr-only">Reason</legend>
                {Object.entries(REPORT_REASONS).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="radio" name="reason" value={value} required className="size-5 accent-ink" />{label}
                  </label>
                ))}
              </fieldset>
              <Message state={state} />
              <button disabled={pending} className={buttonClass("black", "w-full")}>Send report</button>
            </form>
            <button type="button" disabled={pending} onClick={block} className={buttonClass("outline", "w-full")}>Block @{username}</button>
            <button type="button" onClick={close} className="min-h-11 w-full text-sm font-semibold underline">Cancel</button>
          </div>
        )}
      </dialog>
    </>
  );
}
