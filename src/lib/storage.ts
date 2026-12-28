import { supabase } from "@/lib/supabase";
import { decode } from "base64-arraybuffer";
import * as ImageManipulator from "expo-image-manipulator";

const BUCKET = "listing-images";
const CHAT_BUCKET = "chat-images";

export type UploadedListingImage = {
  original: string;
  thumbnail: string;
};

export async function uploadListingImage(
  uri: string,
  userId: string,
): Promise<UploadedListingImage> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const [originalResult, thumbnailResult] = await Promise.all([
    ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1080 } }], {
      compress: 0.7,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }),
    ImageManipulator.manipulateAsync(uri, [{ resize: { width: 400 } }], {
      compress: 0.65,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }),
  ]);

  if (!originalResult.base64 || !thumbnailResult.base64) {
    throw new Error("Failed to process image");
  }

  const originalPath = `${userId}/${id}.jpg`;
  const thumbnailPath = `${userId}/thumbnails/${id}.jpg`;

  const storage = supabase.storage.from(BUCKET);

  const [originalUpload, thumbnailUpload] = await Promise.all([
    storage.upload(originalPath, decode(originalResult.base64), {
      contentType: "image/jpeg",
    }),
    storage.upload(thumbnailPath, decode(thumbnailResult.base64), {
      contentType: "image/jpeg",
    }),
  ]);

  if (originalUpload.error || thumbnailUpload.error) {
    await storage.remove([originalPath, thumbnailPath]);
    throw originalUpload.error ?? thumbnailUpload.error;
  }

  return {
    original: storage.getPublicUrl(originalPath).data.publicUrl,
    thumbnail: storage.getPublicUrl(thumbnailPath).data.publicUrl,
  };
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
    {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error("Failed to process image");
  }

  const path = `${userId}/avatar-${Date.now()}.jpg`;

  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, decode(result.base64), {
      contentType: "image/jpeg",
    });

  if (error) throw error;

  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

// Upload gambar chat ke private bucket.
export async function uploadChatImage(
  uri: string,
  conversationId: string,
  userId: string,
): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1600 } }],
    {
      compress: 0.7,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error("Failed to process chat image");
  }

  // Format: conversation_id/user_id/filename.jpg
  const path = `${conversationId}/${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;

  const { error } = await supabase.storage
    .from(CHAT_BUCKET)
    .upload(path, decode(result.base64), {
      contentType: "image/jpeg",
      upsert: false,
    });

  if (error) throw error;

  return path;
}

// Private bucket: gunakan signed URL, bukan public URL.
export async function createChatImageSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(CHAT_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}

// Padam gambar jika upload berjaya tetapi mesej gagal dihantar.
export async function deleteChatImage(path: string) {
  const { error } = await supabase.storage.from(CHAT_BUCKET).remove([path]);

  if (error) throw error;
}

export async function uploadShopImage(
  uri: string,
  userId: string,
  type: "avatar" | "cover",
): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: type === "cover" ? 1600 : 600 } }],
    {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error("Failed to process shop image");
  }

  const path = `${userId}/${type}-${Date.now()}.jpg`;
  const storage = supabase.storage.from("shop-assets");

  const { error } = await storage.upload(path, decode(result.base64), {
    contentType: "image/jpeg",
    upsert: false,
  });

  if (error) throw error;

  return storage.getPublicUrl(path).data.publicUrl;
}

const COD_HANDOVER_BUCKET = "cod-handover-proofs";

export async function uploadCodHandoverProof(
  uri: string,
  transactionId: string,
  userId: string,
): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1600 } }],
    {
      compress: 0.75,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error("Failed to process handover image.");
  }

  const filename = `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;

  const path = `${transactionId}/${userId}/${filename}`;

  const { error } = await supabase.storage
    .from(COD_HANDOVER_BUCKET)
    .upload(path, decode(result.base64), {
      contentType: "image/jpeg",
      upsert: false,
    });

  if (error) throw error;

  return path;
}

export async function createCodHandoverProofSignedUrl(
  path: string,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(COD_HANDOVER_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;

  return data.signedUrl;
}

export async function deleteCodHandoverProof(path: string): Promise<void> {
  const { error } = await supabase.storage
    .from(COD_HANDOVER_BUCKET)
    .remove([path]);

  if (error) throw error;
}
