// The Privacy Policy and the Terms, as the website and the app show them. Keep them true to what
// the code does: a new service that sees personal details is named here first.
export type Legal = { title: string; updated: string; intro: string; sections: { title: string; body: string[] }[] };

const UPDATED = "December 28, 2026";

export const PRIVACY: Legal = {
  title: "Privacy", updated: UPDATED,
  intro: "This is what Heart Over Money, LLC keeps about you when you use our website and app, why, and how to have it erased.",
  sections: [
    { title: "What we keep", body: [
      "Your account: your email, name, username, password (stored so that nobody can read it), the line about you, and your shipping address if you give one.",
      "What you do here: orders, bids, tickets, event cards, membership, the artists you follow, and what is in your cart.",
      "What you post: photos, captions, hashtags, likes, and messages to other guests.",
      "If you turn on notifications in the app, an address for your phone that lets us send them.",
      "Messages you send us from the Contact page.",
    ] },
    { title: "What other people see", body: [
      "Photos you post to an event, with your username, are public.",
      "Guests at an event you registered for can see your name and the line about you, and message you. You can turn this off in Settings.",
      "Tonight's Scoreboard can show your username beside a purchase. You can turn this off in Settings.",
      "A certificate of authenticity shows who owns the piece.",
    ] },
    { title: "Who helps us", body: [
      "Square takes card payments and runs memberships. Your card number goes straight to Square and never reaches us; we keep the card's brand and last four digits.",
      "Google or Apple tell us your email and name if you choose to sign in with them.",
      "Expo and Apple deliver the app's notifications. A notification says who wrote to you, never what they wrote.",
      "We don't sell your details, show ads, or track you across other websites and apps.",
    ] },
    { title: "How long we keep it", body: [
      "Messages between guests are deleted after the event, unless you both connected.",
      "The rest stays while you have an account.",
    ] },
    { title: "Deleting your account", body: [
      "Settings has a Delete my account button, on the website and in the app. It ends your membership and erases your name, email, address, photos and messages.",
      "Records of orders and of who owned an artwork stay without your name, because we need them for our accounts and for certificates of authenticity. If an order is still to be shipped, its address is erased once it has gone.",
    ] },
    { title: "Children", body: ["Accounts are for people aged 13 and over. If a child younger than that has one, tell us and we'll delete it."] },
    { title: "Questions", body: ["Write to us from the Contact page and we'll answer. If this page changes in a way that matters, we'll say so on the website."] },
  ],
};

export const TERMS: Legal = {
  title: "Terms", updated: UPDATED,
  intro: "These are the rules for using the Heart Over Money website and app, run by Heart Over Money, LLC. By creating an account you agree to them.",
  sections: [
    { title: "Your account", body: [
      "You must be at least 13 to have an account, and at least 18 to bid or buy.",
      "Keep your password to yourself. You are responsible for what is done with your account.",
    ] },
    { title: "Photos, messages and other people", body: [
      "There is no tolerance for abusive people or for objectionable content. Don't post or send anything that is hateful, sexual, violent, threatening, illegal, or that bullies anyone.",
      "Post only photos you took or may share, and only of people who are happy to be in them.",
      "You keep the rights to your photos. By posting one you let us show it on the website, in the app and in connection with the event.",
      "Report anything that breaks these rules with the … button on a photo or in a conversation. We look at reports within 24 hours, remove what breaks the rules, and close the accounts of people who break them.",
      "You can block anyone. You won't see each other's photos or messages.",
    ] },
    { title: "Buying", body: [
      "Prices are in US dollars. An order is complete when the payment goes through.",
      "A bid is a promise to buy. If yours is the highest when the lot closes, you agree to pay for it.",
      "Limited pieces are numbered, and each comes with a certificate that records its owner.",
      "If something arrives damaged, or an event is cancelled, write to us from the Contact page and we'll put it right.",
    ] },
    { title: "Membership", body: [
      "Membership renews every month at the price shown when you join, until you end it. You can end it on the Membership page at any time, and it lasts until the end of the month you paid for.",
    ] },
    { title: "Heart Over Money is a company", body: ["Heart Over Money, LLC is not a charity. What you buy is a purchase, not a tax-deductible donation."] },
    { title: "The service", body: [
      "We work to keep the website and app running, but can't promise they always will be, or that they are free of mistakes.",
      "Nothing here takes away rights the law gives you.",
    ] },
    { title: "Apple", body: ["If you use the app on an iPhone or iPad: these terms are between you and Heart Over Money, LLC, not Apple. Apple isn't responsible for the app or for supporting it, and may enforce these terms as a beneficiary of them."] },
    { title: "Questions", body: ["Write to us from the Contact page. If these terms change in a way that matters, we'll say so on the website."] },
  ],
};
