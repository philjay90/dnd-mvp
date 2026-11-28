import { Screen } from "@/components/Screen";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  const signup = mode === "signup";
  return (
    <Screen art="/art/wasteland.png" title={signup ? "A new face" : "Sign in"} menu={false}>
      <p>{signup ? "The innkeeper squints. \"Haven't seen you before. Name?\"" : "\"Back again? Remind me who you are.\""}</p>
      <LoginForm key={signup ? "up" : "in"} mode={signup ? "signup" : "signin"} />
    </Screen>
  );
}
