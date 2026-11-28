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
  "detailed retro pixel art game background, side view of a location, clean retro-futuristic sci-fi in a tropical Southeast Asian setting, sleek smooth white and glass technology with soft rounded shapes, calm and uncluttered, soft light, strong silhouettes, limited palette, no people in the foreground, ";
/** 32x1 PNG of our palette (same colours as the art test). */
const PALETTE_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAACAAAAABCAIAAAAw6DswAAAAaUlEQVR4nGNkYGDg55bj4ZfhFzUUVLCVN9AzNZXyNOF30lBU4Jc1FFCyFZa20FDz3lCkIsqlLc2npyZiaKwobWLNLWsjYOYioCAgbSBgYCZgp6GwyXyVnzi3gwm3uJ8Ag4WCddSbgIAQAKV5ELBKQOASAAAAAElFTkSuQmCC";

export function artConfigured(): boolean {
  return !!process.env.RETRO_DIFFUSION_API_KEY;
}

/**
 * Ask Retro Diffusion for one image and return it as PNG bytes. The API may
 * answer at once (base64_images) or hand back a task_id to poll; it switched
 * to the second way after our art test, so handle both.
 */
async function rdGenerate(body: Record<string, unknown>): Promise<Buffer> {
  const key = process.env.RETRO_DIFFUSION_API_KEY;
  if (!key) throw new Error("Art is not configured");
  const headers = { "X-RD-Token": key, "Content-Type": "application/json" };
  const res = await fetch(API, {
    method: "POST",
    headers,
    body: JSON.stringify({ num_images: 1, input_palette: PALETTE_PNG_B64, ...body }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Retro Diffusion HTTP ${res.status}`);
  type RdResult = { base64_images?: string[] };
  let json = (await res.json()) as RdResult & { task_id?: string; status?: string; result?: RdResult; error?: unknown };
  if (!json.base64_images && json.task_id) {
    const deadline = Date.now() + 120_000;
    for (;;) {
      if (Date.now() > deadline) throw new Error("Retro Diffusion took too long");
      await new Promise((r) => setTimeout(r, 2000));
      const t = await fetch(`${API}/tasks/${json.task_id}`, { headers, signal: AbortSignal.timeout(30_000) });
      if (!t.ok) throw new Error(`Retro Diffusion task HTTP ${t.status}`);
      const task = (await t.json()) as typeof json;
      if (task.status === "succeeded") {
        json = task.result ?? task;
        break;
      }
      if (task.status && ["failed", "error", "cancelled", "canceled"].includes(task.status)) {
        throw new Error(`Retro Diffusion task ${task.status}`);
      }
    }
  }
  const b64 = json.base64_images?.[0];
  if (!b64) throw new Error("Retro Diffusion returned no image");
  return Buffer.from(b64, "base64");
}

async function store(path: string, png: Buffer): Promise<string> {
  const admin = supabaseAdmin();
  if (!admin) throw new Error("Storage is not configured");
  const { error } = await admin.storage.from("scene-art").upload(path, png, { contentType: "image/png", upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return admin.storage.from("scene-art").getPublicUrl(path).data.publicUrl;
}

/** Generate one 192x144 (4:3) banner and store it. Returns its public URL. */
export async function paintScene(path: string, description: string, lighting: string): Promise<string> {
  const png = await rdGenerate({ prompt: `${STYLE_PREFIX}${description}, ${lighting}`, prompt_style: STYLE, width: 192, height: 144 });
  return store(path, png);
}

/** 96x96 character portrait (rd_fast portrait style, about $0.03). Returns its public URL. */
export async function paintPortrait(path: string, prompt: string): Promise<string> {
  const png = await rdGenerate({ prompt, prompt_style: "rd_fast__portrait", width: 96, height: 96 });
  // A fresh file name each time so browsers don't show a cached old portrait.
  return store(path, png);
}

/** Built-in banners used when generation fails, picked by keywords. */
export function fallbackArt(text: string): string {
  const t = text.toLowerCase();
  if (/(bar|inn|hall|room|house|shop|interior|clinic|office|boat|bay|harbo)/.test(t)) return "/art/bar.png";
  if (/(scrap|wreck|junk|yard|graveyard|grave)/.test(t)) return "/art/yard.png";
  if (/(control|server|lab|reactor|core|signal|vault|lair)/.test(t)) return "/art/signal.png";
  if (/(tunnel|bunker|cellar|sewer|underground|corridor|pipe|mine)/.test(t)) return "/art/tunnel.png";
  return "/art/paddies.png";
}
