import "server-only";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Scene art via Retro Diffusion (pixel-art model, our fixed 32-colour palette).
 * Lessons from the art test: keep lighting OUT of the shared style prefix and
 * give it per scene, or indoor scenes come out moonlit.
 */
const API = "https://api.retrodiffusion.ai/v2/inferences";
const STYLE = "rd_plus__retro"; // about $0.06 per image
const STYLE_PREFIX =
  "detailed retro pixel art game background, side view of a location, strong silhouettes, limited palette, no people in the foreground, ";
/** 32x1 PNG of our palette (same colours as the art test). */
const PALETTE_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAACAAAAABCAIAAAAw6DswAAAAaUlEQVR4nGNkYGDg55bj4ZfhFzUUVLCVN9AzNZXyNOF30lBU4Jc1FFCyFZa20FDz3lCkIsqlLc2npyZiaKwobWLNLWsjYOYioCAgbSBgYCZgp6GwyXyVnzi3gwm3uJ8Ag4WCddSbgIAQAKV5ELBKQOASAAAAAElFTkSuQmCC";

export function artConfigured(): boolean {
  return !!process.env.RETRO_DIFFUSION_API_KEY;
}

/** Generate one 192x144 banner and store it. Returns its public URL. */
export async function paintScene(path: string, description: string, lighting: string): Promise<string> {
  const key = process.env.RETRO_DIFFUSION_API_KEY;
  const admin = supabaseAdmin();
  if (!key || !admin) throw new Error("Art is not configured");
  const res = await fetch(API, {
    method: "POST",
    headers: { "X-RD-Token": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: `${STYLE_PREFIX}${description}, ${lighting}`,
      prompt_style: STYLE,
      width: 192,
      height: 144,
      num_images: 1,
      input_palette: PALETTE_PNG_B64,
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Retro Diffusion HTTP ${res.status}`);
  const json = (await res.json()) as { base64_images?: string[] };
  const b64 = json.base64_images?.[0];
  if (!b64) throw new Error("Retro Diffusion returned no image");
  const { error } = await admin.storage
    .from("scene-art")
    .upload(path, Buffer.from(b64, "base64"), { contentType: "image/png", upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return admin.storage.from("scene-art").getPublicUrl(path).data.publicUrl;
}

/** Built-in banners used when generation fails, picked by keywords. */
export function fallbackArt(text: string): string {
  const t = text.toLowerCase();
  if (/(tavern|inn|hall|room|house|shop|interior)/.test(t)) return "/art/tavern.png";
  if (/(grave|crypt|tomb|chapel|cemetery)/.test(t)) return "/art/graveyard.png";
  if (/(cave|cavern|lair|lava|mine)/.test(t)) return "/art/lair.png";
  if (/(dungeon|tunnel|cellar|sewer|underground|corridor)/.test(t)) return "/art/dungeon.png";
  return "/art/road.png";
}
