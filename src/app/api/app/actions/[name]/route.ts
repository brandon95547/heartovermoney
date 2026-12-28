// Something done in the iPhone and iPad app (docs/adr/0002-app-api.md). The header is one a page
// on another website can't send, so this can't be called with a visitor's cookies from there.
import type { NextRequest } from "next/server";
import { z } from "zod";
import { actions, type AppAction } from "@/lib/app-api/actions";
import { answer, refuse } from "@/lib/app-api/answer";
import { runAction } from "@/lib/app-api/run-action";
import { APP_HEADER } from "@/lib/app-api/wire";

const body = z.union([z.object({ form: z.record(z.string(), z.string().max(20_000)) }), z.object({ args: z.array(z.unknown()).max(5) })]);

// A photo comes as a form; everything else as JSON.
async function read(request: NextRequest): Promise<FormData | unknown[] | null> {
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) return request.formData().catch(() => null);
  const sent = body.safeParse(await request.json().catch(() => null));
  if (!sent.success) return null;
  if ("args" in sent.data) return sent.data.args;
  const form = new FormData();
  for (const [name, value] of Object.entries(sent.data.form)) form.set(name, value);
  return form;
}

export async function POST(request: NextRequest, { params }: RouteContext<"/api/app/actions/[name]">) {
  const { name } = await params;
  if (!request.headers.has(APP_HEADER) || !Object.hasOwn(actions, name)) return refuse(404, "Not found.");
  const { kind, input, run } = actions[name as keyof typeof actions] as unknown as AppAction<"form" | "args", unknown[], unknown>;
  const sent = await read(request);
  if (!sent || (kind === "form") !== (sent instanceof FormData)) return refuse(400, "That wasn't sent right.");
  const values = sent instanceof FormData ? [sent] : input!.safeParse(sent).data;
  if (!values) return refuse(400, "That wasn't sent right.");
  return answer(await runAction(() => run(...values)));
}
