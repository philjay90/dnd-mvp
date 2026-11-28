import Link from "next/link";
import { Screen } from "@/components/Screen";
import { SimpleForm } from "@/components/SimpleForm";
import { requireUser } from "@/lib/auth";
import { createParty } from "../actions";

export default async function NewPartyPage() {
  await requireUser();
  return (
    <Screen art="/art/wasteland.png" title="New party">
      <p>Every good adventure starts with a terrible name for your group.</p>
      <SimpleForm action={createParty} name="name" label="Party name" submit="Found the party" maxLength={40} />
      <p><Link className="link" href="/">&lt; Back</Link></p>
    </Screen>
  );
}
