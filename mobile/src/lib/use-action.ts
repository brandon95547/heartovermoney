// Doing something from a screen: sends it, says how it went, and goes where it leads.
import { useCallback, useRef, useState } from "react";
import type { ActionReply } from "@/lib/app-api/wire";
import type { ActionArgs, ActionResult, ArgsActionName, FormActionName } from "@/lib/app-api/actions";
import { ApiError, run, sendForm, type Fields } from "~/lib/api";
import { readMe } from "~/lib/me";
import { go } from "~/lib/navigate";
import { session } from "~/lib/session";
import { forgetScreens, refreshScreens } from "~/lib/use-screen";

type Options<R> = {
  // Called with the answer before going anywhere; false means it has been dealt with here.
  onDone?: (reply: ActionReply<R>) => boolean | void;
};

// Runs one thing at a time: a second tap while the first is on its way does nothing.
function useRun<R, A extends unknown[]>(send: (...a: A) => Promise<ActionReply<R>>, { onDone }: Options<R>) {
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<R | undefined>();
  const [failure, setFailure] = useState<string | undefined>();
  const busy = useRef(false);
  const call = async (...a: A): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setFailure(undefined);
    const before = session.get().token;
    try {
      const reply = await send(...a);
      setState(reply.result);
      if (session.get().token !== before) forgetScreens();
      await Promise.all([readMe(), refreshScreens()]);
      if (onDone?.(reply) === false) return;
      // Signing in replaces the form, so Back doesn't return to it; anything else opens on top.
      if (reply.goto) go(reply.goto, session.get().token !== before ? "replace" : "push");
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  return { pending, state, failure, call };
}

export function useForm<N extends FormActionName>(name: N, options: Options<ActionResult<N>> = {}) {
  const { call, ...rest } = useRun<ActionResult<N>, [Fields]>(useCallback((fields) => sendForm(name, fields), [name]), options);
  return { ...rest, submit: call };
}

export function useDo<N extends ArgsActionName>(name: N, options: Options<ActionResult<N>> = {}) {
  const { call, ...rest } = useRun<ActionResult<N>, ActionArgs<N>>(useCallback((...a) => run(name, ...a), [name]), options);
  return { ...rest, act: call };
}
