import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/components/Screen";
import { SheetView } from "@/components/SheetView";
import { buildCharacter, type CharacterChoices } from "@/engine/character";
import { requireUser } from "@/lib/auth";
import { deleteCharacter } from "../actions";

export default async function CharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("characters").select("id, owner_id, choices, scars").eq("id", id).maybeSingle();
  if (!data) notFound();
  const sheet = buildCharacter(data.choices as CharacterChoices);
  const mine = data.owner_id === user.id;
  return (
    <Screen art="/art/dungeon.png" title={sheet.name} status={`LV ${sheet.level}`}>
      <SheetView sheet={sheet} scars={data.scars} />
      <div className="row">
        <Link className="btn" href="/">Back to the tavern</Link>
        {mine && (
          <details>
            <summary className="link">Retire this character</summary>
            <form action={deleteCharacter.bind(null, data.id)}>
              <button className="linkbtn" type="submit">Yes, delete {sheet.name} forever</button>
            </form>
          </details>
        )}
      </div>
    </Screen>
  );
}
