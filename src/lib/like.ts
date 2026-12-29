// A "contains" pattern for ilike: what a person typed is plain text, so %, _ and \ are escaped.
export const contains = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;
