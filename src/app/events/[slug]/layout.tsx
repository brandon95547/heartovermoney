// Every page of an event shares the event's description and picture when its link is pasted
// somewhere; each keeps its own title.
import type { Metadata } from "next";
import { getEvent } from "@/lib/queries";
import { itemShare } from "@/lib/share";

export async function generateMetadata({ params }: LayoutProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await getEvent(slug);
  return found ? { description: found.event.description, openGraph: await itemShare("events", slug, found.event.title) } : {};
}

export default function EventLayout({ children }: LayoutProps<"/events/[slug]">) {
  return children;
}
