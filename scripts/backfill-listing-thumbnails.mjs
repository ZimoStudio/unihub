import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
}

const BUCKET = "listing-images";
const PAGE_SIZE = 50;

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

function getThumbnailPath(originalPath) {
  const parts = originalPath.split("/");
  const filename = parts.pop();

  return `${parts.join("/")}/thumbnails/${filename}`;
}

async function createThumbnail(imageUrl, listingId, imageIndex) {
  const url = new URL(imageUrl);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Download failed: HTTP ${response.status}`);
  }

  const originalBuffer = Buffer.from(await response.arrayBuffer());

  const thumbnailBuffer = await sharp(originalBuffer)
    .rotate()
    .resize({
      width: 400,
      withoutEnlargement: true,
    })
    .jpeg({ quality: 65 })
    .toBuffer();

  let thumbnailPath;

  if (url.pathname.includes(`/storage/v1/object/public/${BUCKET}/`)) {
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const originalPath = decodeURIComponent(
      url.pathname.slice(url.pathname.indexOf(marker) + marker.length),
    );

    thumbnailPath = getThumbnailPath(originalPath);
  } else {
    // Untuk gambar luar seperti Unsplash.
    thumbnailPath = `backfill/${listingId}/${imageIndex}.jpg`;
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(thumbnailPath, thumbnailBuffer, {
      contentType: "image/jpeg",
      upsert: true,
    });

  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(thumbnailPath).data
    .publicUrl;
}

async function backfill() {
  let offset = 0;
  let processed = 0;
  let failed = 0;

  while (true) {
    const { data: listings, error } = await supabase
      .from("listings")
      .select("id, images, thumbnail_images")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!listings?.length) break;

    for (const listing of listings) {
      const images = listing.images ?? [];

      if (!images.length) continue;

      const existing = listing.thumbnail_images ?? [];

      const thumbnails = Array.from(
        { length: images.length },
        (_, index) => existing[index] ?? "",
      );

      let changed = false;

      for (let i = 0; i < images.length; i++) {
        if (thumbnails[i]) continue;

        try {
          thumbnails[i] = await createThumbnail(images[i], listing.id, i);
          changed = true;

          console.log(
            `Thumbnail created: ${listing.id} (${i + 1}/${images.length})`,
          );
        } catch (error) {
          failed++;
          console.error(
            `Failed listing ${listing.id}, image ${i + 1}:`,
            error.message,
          );
        }
      }

      if (changed) {
        const { error: updateError } = await supabase
          .from("listings")
          .update({ thumbnail_images: thumbnails })
          .eq("id", listing.id);

        if (updateError) {
          failed++;
          console.error(
            `Database update failed for ${listing.id}:`,
            updateError.message,
          );
        } else {
          processed++;
        }
      }
    }

    offset += listings.length;
  }

  console.log("\nBackfill completed.");
  console.log(`Listings updated: ${processed}`);
  console.log(`Failures: ${failed}`);
}

backfill().catch((error) => {
  console.error("Backfill stopped:", error);
  process.exitCode = 1;
});
