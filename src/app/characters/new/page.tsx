import { Screen } from "@/components/Screen";
import { requireUser } from "@/lib/auth";
import { Builder } from "./Builder";

// Saving paints the portrait in the background after the page responds.
export const maxDuration = 300;

export default async function NewCharacterPage() {
  await requireUser();
  return (
    <Screen art="/art/bar.png" title="New character">
      <div className="builder">
        <Builder />
      </div>
    </Screen>
  );
}
