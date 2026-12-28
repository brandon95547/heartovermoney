// Orders worth listing: every one except those someone started and hasn't paid for. An auction
// win waiting to be paid is listed, because it's owed.
import { eq, ne, or } from "drizzle-orm";
import { schema as s } from "@/db";

export const PLACED = or(ne(s.orders.status, "pending"), eq(s.orders.owed, true))!;
