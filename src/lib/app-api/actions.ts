// Everything the app can do, by name: the website's own Server Actions, each with how the app
// sends what it needs. What isn't listed (staff's actions, paying by card) can't be reached.
import "server-only";
import { z } from "zod";
import * as account from "@/app/actions/account";
import * as auth from "@/app/actions/auth";
import { sendContactMessage } from "@/app/actions/contact";
import * as events from "@/app/actions/events";
import * as membership from "@/app/actions/membership";
import * as messenger from "@/app/actions/messenger";
import { addPhone, removePhone } from "@/app/actions/push";
import * as safety from "@/app/actions/safety";
import * as shop from "@/app/actions/shop";
import { buyTicket, claimGiveaway } from "@/app/actions/tickets";
import { appleInput, exchangeCode, openWebsite, signInWithApple } from "@/lib/app-api/sign-in";

export type AppAction<K extends "form" | "args", A extends unknown[], R> = { kind: K; input: z.ZodType<A> | null; run: (...a: A) => Promise<R> };

// An action that fills in a form and answers with a state.
const state = <S>(action: (prev: S, form: FormData) => Promise<S>): AppAction<"form", [FormData], S> =>
  ({ kind: "form", input: null, run: (form) => action(undefined as S, form) });
// An action that only takes a form.
const form = <R>(action: (form: FormData) => Promise<R>): AppAction<"form", [FormData], R> => ({ kind: "form", input: null, run: action });
// An action called with plain values, checked here.
const args = <A extends unknown[], R>(input: z.ZodType<A>, action: (...a: A) => Promise<R>): AppAction<"args", A, R> => ({ kind: "args", input, run: action });

const text = z.string().min(1).max(200);
const none = z.tuple([]);

export const actions = {
  signIn: state(auth.signIn), signUp: state(auth.signUp), signOut: args(none, auth.signOut), requestPasswordReset: state(auth.requestPasswordReset),
  exchangeCode: args(z.tuple([z.object({ code: text, secret: text })]), exchangeCode),
  signInWithApple: args(z.tuple([appleInput]), signInWithApple),
  openWebsite: args(z.tuple([z.string().max(500)]), openWebsite),

  updateProfile: state(account.updateProfile), updatePreferences: state(account.updatePreferences), changePassword: state(account.changePassword),
  toggleFollow: form(account.toggleFollow), deleteMyAccount: state(account.deleteMyAccount),
  addPhone: args(z.tuple([text]), addPhone), removePhone: args(z.tuple([text]), removePhone),

  addToCart: state(shop.addToCart), setCartQuantity: form(shop.setCartQuantity), checkout: state(shop.checkout),
  buyNow: state(shop.buyNow), placeBid: state(shop.placeBid), buyTicket: state(buyTicket), claimGiveaway: state(claimGiveaway),
  moveTier: state(membership.moveTier), endMembership: args(none, membership.endMembership), resumeMembership: args(none, membership.resumeMembership),

  startJokerTimer: args(z.tuple([text]), events.startJokerTimer), chooseJoker: args(z.tuple([text, z.enum(["kept", "gift_card"])]), events.chooseJoker),
  registerForEvent: state(events.registerForEvent), postPhoto: state(events.postPhoto), orderFood: state(events.orderFood),
  toggleLike: args(z.tuple([text, text]), events.toggleLike), toggleDownvote: args(z.tuple([text, text]), events.toggleDownvote),
  removePhoto: args(z.tuple([text, text]), events.removePhoto),

  sendMessage: state(messenger.sendMessage), connectWith: args(z.tuple([text]), messenger.connectWith), markRead: args(z.tuple([text]), messenger.markRead),
  reportPhoto: args(z.tuple([text, text]), safety.reportPhoto), reportPerson: args(z.tuple([text, text]), safety.reportPerson),
  blockPerson: args(z.tuple([text]), safety.blockPerson), unblockPerson: form(safety.unblockPerson),
  sendContactMessage: state(sendContactMessage),
};

export type Actions = typeof actions;
export type ActionName = keyof Actions;
export type ActionResult<N extends ActionName> = Awaited<ReturnType<Actions[N]["run"]>>;
type Names<K> = { [N in ActionName]: Actions[N]["kind"] extends K ? N : never }[ActionName];
export type FormActionName = Names<"form">;
export type ArgsActionName = Names<"args">;
export type ActionArgs<N extends ArgsActionName> = Parameters<Actions[N]["run"]>;
