// The database schema (Drizzle ORM, Postgres). Money is stored in cents.
import {
  pgTable, pgEnum, uuid, text, integer, boolean, date, timestamp, jsonb, primaryKey, uniqueIndex, index,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["member", "vip", "admin"]);
export const artworkKindEnum = pgEnum("artwork_kind", ["merch", "shoes", "print", "founders_art"]);
export const tierEnum = pgEnum("membership_tier", [
  "supporter", "mission_partner", "seven_hundred_club", "mission_sponsor",
]);
export const lotStatusEnum = pgEnum("lot_status", ["open", "sold", "closed"]);
export const orderKindEnum = pgEnum("order_kind", ["art", "lot", "food", "ticket", "membership"]);
export const orderStatusEnum = pgEnum("order_status", ["pending", "paid", "refunded"]);
// pending: signed up, and the first charge isn't through yet. past_due: a renewal was refused.
export const subscriptionStatusEnum = pgEnum("subscription_status", ["pending", "active", "past_due", "ended"]);
export const fulfillmentEnum = pgEnum("fulfillment", ["pickup", "ship"]);
// A ticket to the door: general admission, or VIP early entry (in before the doors open).
export const ticketKindEnum = pgEnum("ticket_kind", ["general", "vip_early"]);
export const jokerChoiceEnum = pgEnum("joker_choice", ["kept", "gift_card"]);
export const photoRemovalEnum = pgEnum("photo_removal", ["admin", "community"]);
export const filmKindEnum = pgEnum("film_kind", ["music_video", "city_film", "mission_story", "behind_the_scenes"]);
export const provenanceKindEnum = pgEnum("provenance_kind", ["issued", "transferred"]);
export const reportReasonEnum = pgEnum("report_reason", ["nudity", "hate", "harassment", "violence", "spam", "other"]);
// A numbered piece that is lost, destroyed or refunded is retired, never renumbered: its number
// stays used, so no two pieces ever share one.
export const editionStatusEnum = pgEnum("edition_status", ["active", "void", "damaged"]);

// What ends a person's link with Sign in with Apple: a token, and which of our two ids Apple gave it to.
export type AppleLink = { clientId: string; refreshToken: string };

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  // Goes up when the password changes. A session made under an older number is signed out.
  sessionVersion: integer("session_version").notNull().default(0),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  // Onboarding's "Tell us about yourself": a line under the name, as in the messenger.
  tagline: text("tagline"),
  role: roleEnum("role").notNull().default("member"),
  membershipTier: tierEnum("membership_tier"),
  membershipSince: timestamp("membership_since", { withTimezone: true }),
  // Settings: where to ship by default (checkout and the card process fill it in), and
  // whether to get news of drops and events by email.
  shipAddress: text("ship_address"),
  emailUpdates: boolean("email_updates").notNull().default(true),
  // Privacy (Settings): whether other guests see this person in an event's attendee list (the
  // Connections Messenger), and whether their name shows on Tonight's Scoreboard.
  listedAsAttendee: boolean("listed_as_attendee").notNull().default(true),
  showOnScoreboard: boolean("show_on_scoreboard").notNull().default(true),
  // Sign in with Apple's own id for this person: their email there can be a private relay.
  appleId: text("apple_id").unique(),
  // What ends that link at Apple once the account is deleted (src/lib/apple-links.ts).
  appleLink: jsonb("apple_link").$type<AppleLink>(),
  // The person deleted their account (src/lib/delete-account.ts). The row stays, without
  // anything about them, so orders and certificates keep an owner.
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// "Forgot details?": a one-time link to set a new password, valid for an hour. Only a hash of
// the token is stored, so the table can't be used to sign in.
export const passwordResets = pgTable("password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Codes emailed to guests at checkout, to show the address is theirs (src/lib/email-code.ts).
// Rows are deleted once used, or once too old to count towards the hourly limit.
export const emailCodes = pgTable("email_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  codeHash: text("code_hash").notNull(),
  tries: integer("tries").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("email_codes_email_idx").on(t.email)]);

// Recent sign-in tries, for the limit on wrong passwords (src/lib/sign-in-limit.ts). Rows are
// deleted once they are too old to count.
export const signInTries = pgTable("sign_in_tries", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sign_in_tries_at_idx").on(t.at)]);

export const artists = pgTable("artists", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  bio: text("bio"),
  // The artist's own account, when they have one: their sales show on their profile.
  userId: uuid("user_id").unique().references(() => users.id, { onDelete: "set null" }),
});

export const follows = pgTable("follows", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  artistId: uuid("artist_id").notNull().references(() => artists.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.artistId] })]);

// A city the movement visits. Each one has its own collection and a permanent story page,
// which certificates of authenticity link to.
export const cities = pgTable("cities", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  state: text("state").notNull(),
  visitedOn: timestamp("visited_on", { withTimezone: true }),
  story: text("story").notNull(),
  songTitle: text("song_title"),
  videoUrl: text("video_url"),
  heroImage: text("hero_image").notNull(),
});

// A limited-edition piece. `editionSize` is a promise: never more than that many are sold.
export const artworks = pgTable("artworks", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  artistId: uuid("artist_id").notNull().references(() => artists.id),
  cityId: uuid("city_id").notNull().references(() => cities.id),
  kind: artworkKindEnum("kind").notNull(),
  description: text("description").notNull(),
  priceCents: integer("price_cents").notNull(),
  editionSize: integer("edition_size").notNull(),
  images: jsonb("images").$type<string[]>().notNull(),
  // Short code used in certificate IDs, e.g. JSF for the artist.
  certificatePrefix: text("certificate_prefix").notNull(),
  // A drop's release: until then only VIPs can buy it (their early access); empty means on sale.
  releasesAt: timestamp("releases_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One numbered piece of an edition, sold to someone, with its certificate of authenticity.
export const editions = pgTable("editions", {
  id: uuid("id").primaryKey().defaultRandom(),
  artworkId: uuid("artwork_id").notNull().references(() => artworks.id),
  number: integer("number").notNull(),
  ownerId: uuid("owner_id").references(() => users.id),
  orderId: uuid("order_id"),
  certificateCode: text("certificate_code").notNull().unique(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  status: editionStatusEnum("status").notNull().default("active"),
  statusNote: text("status_note"),
}, (t) => [uniqueIndex("editions_artwork_number").on(t.artworkId, t.number)]);

// A numbered piece's ownership record: issued to its first collector, and every later transfer
// (resale isn't open yet, but the record is kept from the first sale so the piece's history
// follows its certificate ID).
export const provenance = pgTable("provenance", {
  id: uuid("id").primaryKey().defaultRandom(),
  editionId: uuid("edition_id").notNull().references(() => editions.id, { onDelete: "cascade" }),
  kind: provenanceKindEnum("kind").notNull(),
  fromUserId: uuid("from_user_id").references(() => users.id),
  toUserId: uuid("to_user_id").references(() => users.id),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("provenance_edition").on(t.editionId)]);

export type Sponsor = { name: string; logo?: string };
// A ticket price that starts this many days before the event (90 days out: $20, and so on).
export type TicketStep = { daysOut: number; cents: number };
export type EventDocument = { name: string; url: string };

// An event, run as a public "event contract": its cost goal, sponsors and every sale are shown.
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  cityId: uuid("city_id").notNull().references(() => cities.id),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  venue: text("venue").notNull(),
  description: text("description").notNull(),
  costCents: integer("cost_cents").notNull(),
  // Shares of the art sales and of the auction sales given to the event's charity, in percent.
  artCharityPercent: integer("art_charity_percent").notNull().default(20),
  auctionCharityPercent: integer("auction_charity_percent").notNull().default(50),
  charityName: text("charity_name").notNull(),
  hostName: text("host_name").notNull(),
  sponsors: jsonb("sponsors").$type<Sponsor[]>().notNull().default([]),
  documents: jsonb("documents").$type<EventDocument[]>().notNull().default([]),
  // The contract's terms (development overview page 4), one paragraph per line.
  terms: text("terms").notNull().default(""),
  // General admission goes up as the event nears: each step's price starts that many days out.
  ticketSteps: jsonb("ticket_steps").$type<TicketStep[]>().notNull()
    .default([{ daysOut: 90, cents: 2000 }, { daysOut: 60, cents: 3000 }, { daysOut: 30, cents: 6000 }]),
  vipEntryCents: integer("vip_entry_cents").notNull().default(10000),
  // When its guests' phones were reminded, the day before.
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
});

// An Art + Charity auction lot: an art piece, or an item a sponsor donated. Listed on the site
// from listedAt (at once when empty); bought outright with Buy Now before the event, or bid on
// live at the event between auctionStartsAt and auctionEndsAt.
export const lots = pgTable("lots", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  title: text("title").notNull(),
  maker: text("maker").notNull(),
  description: text("description").notNull(),
  images: jsonb("images").$type<string[]>().notNull(),
  quantityLabel: text("quantity_label").notNull(),
  retailValueCents: integer("retail_value_cents").notNull(),
  buyNowCents: integer("buy_now_cents"),
  startingBidCents: integer("starting_bid_cents").notNull(),
  listedAt: timestamp("listed_at", { withTimezone: true }),
  // Whose lot it is: the artist's or the donating sponsor's account (maker is the name shown).
  sellerId: uuid("seller_id").references(() => users.id, { onDelete: "set null" }),
  auctionStartsAt: timestamp("auction_starts_at", { withTimezone: true }).notNull(),
  auctionEndsAt: timestamp("auction_ends_at", { withTimezone: true }).notNull(),
  // VIPs see Buy Now deals before everyone else, until this moment.
  vipUntil: timestamp("vip_until", { withTimezone: true }),
  // Art lots are for VIPs throughout. Anyone signed in can bid on the others at the live
  // auction (development overview page 6); Buy Now before the event is a VIP deal either way.
  isArt: boolean("is_art").notNull().default(true),
  status: lotStatusEnum("status").notNull().default("open"),
  buyerId: uuid("buyer_id").references(() => users.id),
  soldCents: integer("sold_cents"),
}, (t) => [index("lots_event").on(t.eventId)]);

export const bids = pgTable("bids", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id").notNull().references(() => lots.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id),
  amountCents: integer("amount_cents").notNull(),
  // The most this bidder said they'd pay, which the site bids up to for them; empty when they
  // bid the exact amount. Only ever shown to the bidder.
  maxCents: integer("max_cents"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("bids_lot").on(t.lotId)]);

// A food vendor the event brings in (five taco trucks, say), each with its own menu and, when
// they have one, their own account.
export const vendors = pgTable("vendors", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  name: text("name").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
}, (t) => [index("vendors_event").on(t.eventId)]);

// A menu item, sold by one of the event's vendors (or by Heart Over Money itself when empty).
export const menuItems = pgTable("menu_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  vendorId: uuid("vendor_id").references(() => vendors.id),
  name: text("name").notNull(),
  category: text("category").notNull(),
  priceCents: integer("price_cents").notNull(),
});

export const cartItems = pgTable("cart_items", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  artworkId: uuid("artwork_id").notNull().references(() => artworks.id),
  quantity: integer("quantity").notNull().default(1),
}, (t) => [primaryKey({ columns: [t.userId, t.artworkId] })]);

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  kind: orderKindEnum("kind").notNull(),
  status: orderStatusEnum("status").notNull().default("pending"),
  totalCents: integer("total_cents").notNull(),
  eventId: uuid("event_id").references(() => events.id),
  fulfillment: fulfillmentEnum("fulfillment"),
  shipAddress: text("ship_address"),
  // Handed over at the event, or shipped (with its tracking number); refunded orders leave
  // the scoreboard, and their numbered pieces are retired.
  fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }),
  trackingNumber: text("tracking_number"),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  // A pending order is only an intention until it's paid, and is cleared away after a day. One
  // that is owed (an auction win) stays until the winner pays or an admin cancels it.
  owed: boolean("owed").notNull().default(false),
  // The Square payment. The card is held first and charged (capturedAt) once the order is
  // recorded, so a paid order without it is one the hourly check still has to charge. Orders from
  // before card payments have no payment.
  paymentId: text("payment_id").unique(),
  capturedAt: timestamp("captured_at", { withTimezone: true }),
  cardLabel: text("card_label"),
  receiptUrl: text("receipt_url"),
  // A month of membership: the Square invoice it was charged on.
  invoiceId: text("invoice_id").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("orders_event").on(t.eventId)]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  artworkId: uuid("artwork_id").references(() => artworks.id),
  lotId: uuid("lot_id").references(() => lots.id),
  menuItemId: uuid("menu_item_id").references(() => menuItems.id),
  ticketKind: ticketKindEnum("ticket_kind"),
  quantity: integer("quantity").notNull().default(1),
  unitPriceCents: integer("unit_price_cents").notNull(),
});

// A member's monthly payment, kept by Square (src/lib/payments/memberships.ts): one row per
// member, reused when they come back. `users.membershipTier` stays what the rest of the site
// reads; this row says who pays for theirs, and what happens at the next renewal.
export const subscriptions = pgTable("subscriptions", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  status: subscriptionStatusEnum("status").notNull(),
  tier: tierEnum("tier").notNull(),
  // A change of tier waiting for the next renewal.
  nextTier: tierEnum("next_tier"),
  customerId: text("customer_id"),
  cardId: text("card_id"),
  cardLabel: text("card_label"),
  subscriptionId: text("subscription_id").unique(),
  // The last day already paid for, and, once cancelled, the day it ends.
  paidThrough: date("paid_through"),
  endsOn: date("ends_on"),
  // Square's page for paying a renewal the card refused.
  openInvoiceUrl: text("open_invoice_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("subscriptions_status").on(t.status)]);

// A photo posted to an event: a "post" (the client's word), shown as a thumbnail on the event's
// Overview and full screen on its photo wall. A removed photo (by an admin, or by enough of the
// community's thumbs-downs) leaves the wall but is kept, so an admin can restore it.
export const photos = pgTable("photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  image: text("image").notNull(),
  caption: text("caption").notNull().default(""),
  // The poster's hashtags, without the #, shown across the top of the photo (design page 9).
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  removedAt: timestamp("removed_at", { withTimezone: true }),
  removedBy: photoRemovalEnum("removed_by"),
}, (t) => [index("photos_event").on(t.eventId)]);

export const photoLikes = pgTable("photo_likes", {
  photoId: uuid("photo_id").notNull().references(() => photos.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.photoId, t.userId] })]);

export const photoDownvotes = pgTable("photo_downvotes", {
  photoId: uuid("photo_id").notNull().references(() => photos.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.photoId, t.userId] })]);

// One collector card in an event's printed deck, each with its own code. Registering for the
// event reserves one, and the guest collects it at the door (or has it mailed).
// A kind of collector card (Joker, Queen, Rabbit…), added and redesigned in the admin panel.
// `face` is the stand-in shown until a picture is added; a Joker type plays the Joker's game.
export const cardTypes = pgTable("card_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  corner: text("corner").notNull(),
  face: text("face").notNull(),
  image: text("image"),
  isJoker: boolean("is_joker").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cards = pgTable("cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  code: text("code").notNull().unique(),
  typeId: uuid("type_id").notNull().references(() => cardTypes.id),
}, (t) => [index("cards_event").on(t.eventId)]);

// A partner's giveaway (Super Taco hands out 200 cards): the first `cap` people to claim through
// its link get a free VIP early entry ticket. After that the link offers tickets at their price.
export const giveaways = pgTable("giveaways", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  slug: text("slug").notNull().unique(),
  partner: text("partner").notNull(),
  cap: integer("cap").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("giveaways_event").on(t.eventId)]);

// A ticket to an event, one per guest: bought (its order) or won in a giveaway. Its code is on
// a QR that staff scan at the door, like a collector card's.
export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  kind: ticketKindEnum("kind").notNull(),
  code: text("code").notNull().unique(),
  orderId: uuid("order_id").references(() => orders.id),
  giveawayId: uuid("giveaway_id").references(() => giveaways.id),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("tickets_event_user").on(t.eventId, t.userId), index("tickets_giveaway").on(t.giveawayId)]);

// Registering for an event through the card process at /events: the card picked, and, for
// the Joker, what was chosen against the clock: keeping it (VIP access at the event, which
// the guest doesn't know when choosing) or a guaranteed $20 gift card to spend there.
export const registrations = pgTable("registrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  cardId: uuid("card_id").notNull().unique().references(() => cards.id),
  jokerChoice: jokerChoiceEnum("joker_choice"),
  fulfillment: fulfillmentEnum("fulfillment").notNull().default("pickup"),
  shipAddress: text("ship_address"),
  // When the card was handed over at the door (staff scan its code at /admin/check-in), or
  // put in the mail.
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("registrations_event_user").on(t.eventId, t.userId)]);

// The Joker's two minutes, kept on the server: when the clock started for this guest, and what
// they chose while it ran. Leaving and coming back doesn't restart it, and a choice made after
// time is up doesn't count (the Joker is kept).
export const jokerTimers = pgTable("joker_timers", {
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  choice: jokerChoiceEnum("choice"),
  chosenAt: timestamp("chosen_at", { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.eventId, t.userId] })]);

// The Connections Messenger (design pages 3–4; development overview page 3): guests registered
// for the same event message each other while its connections are open. A message keeps the
// event it was sent from, where the two met.
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id),
  senderId: uuid("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientId: uuid("recipient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  readAt: timestamp("read_at", { withTimezone: true }),
}, (t) => [index("messages_sender").on(t.senderId, t.createdAt), index("messages_recipient").on(t.recipientId, t.createdAt)]);

// The red + on a conversation: this guest wants to stay connected with the other. Once both
// have tapped it, they're a Connection and stay in touch after the event; guests who haven't
// connected become anonymous, and their conversations are deleted, when connections close.
export const connections = pgTable("connections", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  otherId: uuid("other_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").notNull().references(() => events.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.otherId] })]);

// Films and stories (business plan, "Website Blueprint"): music videos, city films, mission
// stories and behind the scenes, each tied to a city when it has one.
export const films = pgTable("films", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  kind: filmKindEnum("kind").notNull(),
  cityId: uuid("city_id").references(() => cities.id),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  poster: text("poster").notNull(),
  // Empty until the film is published: the page says it premieres or is coming soon instead of linking nowhere.
  videoUrl: text("video_url"),
  minutes: integer("minutes"),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});

// Messages sent from the Contact page.
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Every change made in the admin panel: who, what, to which record, and why where it matters
// (a membership changed by hand, a piece voided, an order refunded).
export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull(),
  detail: text("detail").notNull().default(""),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_log_at").on(t.at)]);

// Words the team edits in the admin panel (the home page's featured drop, the Mission and
// About introductions), by key. A missing key falls back to the text in the code.
export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Somebody asked for a photo or a message to be looked at (/admin/reports). A message's words are
// copied here, because conversations are deleted when an event's connections close.
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // Whose photo or message it is.
  personId: uuid("person_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").references(() => photos.id, { onDelete: "cascade" }),
  messageId: uuid("message_id").references(() => messages.id, { onDelete: "set null" }),
  messageText: text("message_text"),
  reason: reportReasonEnum("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  handledAt: timestamp("handled_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("reports_once_photo").on(t.reporterId, t.photoId), uniqueIndex("reports_once_message").on(t.reporterId, t.messageId),
]);

// One person blocked another: neither sees the other's photos, nor can they message each other.
export const blocks = pgTable("blocks", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.blockedId] })]);

// The phones that get this person's notifications (src/lib/push.ts).
export const pushTokens = pgTable("push_tokens", {
  token: text("token").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("push_tokens_user").on(t.userId)]);

// Carries a sign-in between the app and the website's own pages, once and within a minute
// (src/lib/sign-in-code.ts). Only a hash of the code is stored.
export const signInCodes = pgTable("sign_in_codes", {
  codeHash: text("code_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
