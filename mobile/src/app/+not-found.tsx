import { Problem, Page } from "~/ui/page";

export default function Screen() {
  return (
    <Page title="Page not found" back="/">
      <Problem title="There’s nothing at this address" text="The link may be old or mistyped, or the item may have been taken down." action="Go to the home page" to="/" />
    </Page>
  );
}
