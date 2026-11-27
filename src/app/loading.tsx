import { Screen } from "@/components/Screen";

export default function Loading() {
  return (
    <Screen art={null} title="Loading" status="" menu={false}>
      <div className="loading">
        <p className="blink">LOADING</p>
        <p className="dim">Consulting the dungeon...</p>
      </div>
    </Screen>
  );
}
