// What the ☰ menu lists, on the website and in the app. Posts is the current event's Overview
// (its photos are the posts); `postsHref` is its address.
export const menuSections = (postsHref: string) => [
  { title: "Shop", links: [["/", "Home"], ["/cities", "Collections"], ["/auctions", "Auctions"], ["/membership", "Membership"]] },
  { title: "Events & stories", links: [[postsHref, "Posts"], ["/events", "Get your card"], ["/films", "Films"], ["/mission", "The mission"]] },
  { title: "More", links: [["/about", "About"], ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]] },
] as const;

export const isMenuCurrent = (href: string, pathname: string) =>
  href === "/" || href === "/events" ? pathname === href : pathname.startsWith(href);
