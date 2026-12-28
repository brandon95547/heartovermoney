// The check on what people post: names, captions, hashtags and messages with slurs or crude
// words are refused before anyone sees them. People can report the rest (lib/reports).
const WORDS = [
  "kill yourself", "kys", "asshole", "bastard", "bitch", "blowjob", "chink", "cock", "coon", "cunt", "dyke", "fag", "faggot", "fuck", "gook", "kike",
  "motherfucker", "nigga", "nigger", "porn", "pussy", "raghead", "retard", "shit", "slut", "spic", "tits", "tranny", "wetback", "whore",
];
const ENDINGS = "(?:s|es|ed|er|ers|ing|in|y|ty|head|face)?";
const PATTERN = new RegExp(`(?<![a-z])(?:${WORDS.map((w) => [...w].map((c) => `${c}+`).join("")).join("|")})${ENDINGS}(?![a-z])`);
const LOOKALIKES: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

// The reason a text can't be posted, or null.
export function postingProblem(...texts: string[]): string | null {
  for (const text of texts) {
    const plain = text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    // "sh1t" counts, and so does "$hit"; a plain "Wow!" stays a "wow".
    const read = plain.replace(/[013457@$!](?=[a-z])/g, (c) => LOOKALIKES[c]);
    if (PATTERN.test(plain) || PATTERN.test(read)) return "Please keep it kind: take out the crude words and try again.";
  }
  return null;
}
