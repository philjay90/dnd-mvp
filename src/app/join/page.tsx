import Link from "next/link";
import { Screen } from "@/components/Screen";
import { SimpleForm } from "@/components/SimpleForm";
import { requireUser } from "@/lib/auth";
import { joinParty } from "../parties/actions";

export default async function JoinPage() {
  await requireUser();
  return (
    <Screen art="/art/wasteland.png" title="Join a party">
      <p>A friend gave you a 6-letter code? Enter it here.</p>
      <SimpleForm action={joinParty} name="code" label="Invite code" submit="Join" maxLength={6} placeholder="ABC234" />
      <p><Link className="link" href="/">&lt; Back</Link></p>
    </Screen>
  );
}
