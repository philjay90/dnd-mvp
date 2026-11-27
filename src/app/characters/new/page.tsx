import { Screen } from "@/components/Screen";
import { requireUser } from "@/lib/auth";
import { Builder } from "./Builder";

export default async function NewCharacterPage() {
  await requireUser();
  return (
    <Screen art="/art/tavern.png" title="New character">
      <Builder />
    </Screen>
  );
}
