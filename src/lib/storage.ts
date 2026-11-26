import { supabase } from "@/lib/supabase";
import { decode } from "base64-arraybuffer";
import * as ImageManipulator from "expo-image-manipulator";

const BUCKET = "listing-images";

export async function uploadListingImage(
  uri: string,
  userId: string,
): Promise<string> {
  // 1. Kecilkan dan mampatkan, output JPEG + base64
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1080 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );

  if (!result.base64) throw new Error("Failed to process image");

  // 2. Nama fail unik dalam folder user
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

  // 3. Upload
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, decode(result.base64), { contentType: "image/jpeg" });

  if (error) throw error;

  // 4. Dapatkan URL awam
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function deleteListingImages(urls: string[]) {
  const marker = `/${BUCKET}/`;
  const paths = urls
    .map((u) => {
      const i = u.indexOf(marker);
      return i === -1 ? null : decodeURIComponent(u.slice(i + marker.length));
    })
    .filter((p): p is string => !!p);

  if (paths.length) {
    await supabase.storage.from(BUCKET).remove(paths);
  }
}

export async function uploadAvatar(
  uri: string,
  userId: string,
): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 400 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );
  if (!result.base64) throw new Error("Failed to process image");

  // Nama fail unik supaya gambar baru tak tersangkut cache lama
  const path = `${userId}/avatar-${Date.now()}.jpg`;

  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, decode(result.base64), { contentType: "image/jpeg" });
  if (error) throw error;

  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
