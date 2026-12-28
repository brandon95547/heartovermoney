// The Connections Messenger's screens. Who gets in is the same as on the website: signed in,
// and registered for the next event; someone not registered yet is told so (`register`).
import "server-only";
import { z } from "zod";
import { SignInNeeded, nothing, screen } from "@/lib/app-api/screen";
import { getUser } from "@/lib/dal";
import { connectionsCloseAt, getPeer, getThread, listConversations, listGuests } from "@/lib/messenger";
import { getNextEvent, getRegistration } from "@/lib/queries";

export const chat = {
  chat: screen(nothing, async () => {
    const [user, event] = await Promise.all([getUser(), getNextEvent()]);
    if (!user) throw new SignInNeeded();
    if (!event) return { state: "none" as const };
    if (!(await getRegistration(event.id, user.id))) return { state: "register" as const };
    const [conversations, guests] = await Promise.all([listConversations(user.id, event.id), listGuests(event.id, user.id)]);
    return { state: "open" as const, event: { title: event.title, startsAt: event.startsAt }, closesAt: connectionsCloseAt(event.startsAt), conversations, guests };
  }),
  conversation: screen(z.object({ username: z.string().min(1).max(60) }), async ({ username }) => {
    const user = await getUser();
    if (!user) throw new SignInNeeded();
    const peer = await getPeer(user.id, username);
    if (peer) return { state: "open" as const, peer, messages: await getThread(user.id, peer.id) };
    const event = await getNextEvent();
    return event && !(await getRegistration(event.id, user.id)) ? { state: "register" as const } : null;
  }),
};
