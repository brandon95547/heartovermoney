// Square's card form in the browser: loading its script the first time a page needs it, and the
// few parts of it used here. Card numbers are typed into Square's own frame and never reach us.
export type TokenResult = { status: string; token?: string; errors?: { message: string }[] };
export type SquareCard = {
  attach(element: HTMLElement): Promise<void>;
  tokenize(details: Record<string, unknown>): Promise<TokenResult>;
  destroy(): Promise<boolean>;
};
type Square = { payments(appId: string, locationId: string): { card(options?: object): Promise<SquareCard> } };

let loading: Promise<Square> | null = null;

export function loadSquare(src: string): Promise<Square> {
  loading ??= new Promise<Square>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => {
      const { Square } = window as unknown as { Square?: Square };
      if (Square) resolve(Square);
      else reject(new Error("Square's script loaded without its form"));
    };
    script.onerror = () => { script.remove(); reject(new Error("Square's script didn't load")); };
    document.head.append(script);
  }).catch((err) => { loading = null; throw err; });
  return loading;
}
