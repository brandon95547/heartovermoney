// The two kinds of answer the app's API gives. Neither is ever kept by a cache: they're personal.
import "server-only";
import { encode } from "@/lib/app-api/wire";

const HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

export const answer = (data: unknown) => new Response(encode(data), { headers: HEADERS });
export const refuse = (status: number, error: string) => new Response(encode({ error }), { status, headers: HEADERS });
