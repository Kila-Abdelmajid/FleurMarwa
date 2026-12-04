import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export type MediaFolder = "products" | "categories";

export async function uploadMediaToSupabase(
  file: File,
  folder: MediaFolder
): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const filePath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const { error } = await supabaseAdmin.storage
    .from("media")
    .upload(filePath, buffer, {
      contentType: file.type || "image/png",
      upsert: false,
    });

  if (error) {
    throw new Error(`Supabase upload failed (${folder}): ${error.message}`);
  }

  const { data } = supabaseAdmin.storage.from("media").getPublicUrl(filePath);
  return data.publicUrl;
}