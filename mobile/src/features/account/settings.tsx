// Settings: the person's details, password, what they are told and shown as, whom they blocked,
// and ending the account.
import { View } from "react-native";
import { useUser } from "~/lib/me";
import { useScreen } from "~/lib/use-screen";
import { Loaded } from "~/ui/page";
import { Row, TextLink } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";
import { DeleteAccount } from "~/features/account/delete-account";
import { MemberPage } from "~/features/account/member";
import { Password, Personal } from "~/features/account/personal";
import { Blocked, PhoneNotifications, Preferences } from "~/features/account/preferences";
import { SignOut } from "~/features/account/sign-out";

export function Settings() {
  const blocked = useScreen("blocked", {});
  const user = useUser();
  return (
    <MemberPage title="Settings" back="/profile" screen={blocked} style={{ gap: 40 }}>
      {user && (
        <>
          <Section title="Personal information"><Personal user={user} /></Section>
          <Section title="Password and security"><Password email={user.email} /></Section>
          <Section title="Notifications and privacy">
            <PhoneNotifications />
            <Preferences user={user} />
          </Section>
        </>
      )}
      <Loaded screen={blocked} waiting={<View />}>
        {(people) => people.length > 0 && <Section title="Blocked people"><Blocked people={people} /></Section>}
      </Loaded>
      {user && (
        <Section title="Account">
          <View>
            <T size={12} tone="muted">Signed in as</T>
            <T>{user.email} · @{user.username}</T>
          </View>
          <Row style={{ gap: 20, flexWrap: "wrap" }}>
            <TextLink to="/membership">Membership</TextLink>
            <TextLink to="/profile/cards">My cards</TextLink>
            <TextLink to="/vault">Vault</TextLink>
          </Row>
          <SignOut />
          <DeleteAccount />
        </Section>
      )}
    </MemberPage>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ gap: 16 }}><SectionLabel>{title}</SectionLabel>{children}</View>
);
