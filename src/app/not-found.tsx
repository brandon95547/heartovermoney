// Shown, with a 404 status, for an address that doesn't exist (see proxy.ts for items).
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <PageHeader title="Page not found" back="/" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8 py-16 text-center">
        <p>There&apos;s nothing at this address. The link may be old or mistyped, or the item may have been taken down.</p>
        <Link href="/" className={buttonClass("black")}>Go to the home page</Link>
      </div>
    </main>
  );
}
