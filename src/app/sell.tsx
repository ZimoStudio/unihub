import { Button } from "@/components/Button";
import { ChipSelect } from "@/components/ChipSelect";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { Skeleton } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  Category,
  createListing,
  fetchCategories,
  fetchListing,
  updateListing,
} from "@/lib/listings";
import { deleteListingImages, uploadListingImage } from "@/lib/storage";
import { toast } from "@/lib/toast";
import { ListingFormValues, listingSchema } from "@/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const MAX_IMAGES = 5;

const CONDITIONS = [
  { value: "new" as const, label: "New" },
  { value: "like_new" as const, label: "Like new" },
  { value: "used" as const, label: "Used" },
];

const DEFAULT_VALUES: Partial<ListingFormValues> = {
  title: "",
  price: "",
  description: "",
  categoryId: undefined,
  condition: "used",
  location: "",
  listingType: "used",
  stockQuantity: "1",
};

// remote = sudah ada dalam storage; selain itu fail tempatan yang belum dimuat naik
type Photo = {
  uri: string;
  remote: boolean;
  thumbnailUri?: string;
};

export default function Sell() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const { session, isReadOnly } = useAuth();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [original, setOriginal] = useState<Photo[]>([]);
  const [loadingListing, setLoadingListing] = useState(editing);
  const [imageError, setImageError] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const listingType = watch("listingType");

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e) => toast.error(getAuthErrorMessage(e)));
  }, []);

  // Mod baru: kosongkan borang. Mod edit: isi daripada listing sedia ada
  useEffect(() => {
    if (!id) {
      reset(DEFAULT_VALUES);
      setPhotos([]);
      setOriginal([]);
      setLoadingListing(false);
      return;
    }
    setLoadingListing(true);
    fetchListing(id)
      .then((l) => {
        if (l.seller_id !== session?.user.id)
          throw new Error("You can only edit your own listings");
        reset({
          title: l.title,
          price: String(l.price),
          description: l.description ?? "",
          categoryId: l.category_id ?? undefined,
          condition: l.condition,
          location: l.location ?? "",
          listingType: l.listing_type,
          stockQuantity: String(l.stock_quantity),
        });
        const existingPhotos: Photo[] = l.images.map((uri, index) => ({
          uri,
          remote: true,
          thumbnailUri: l.thumbnail_images?.[index] || undefined,
        }));

        setPhotos(existingPhotos);
        setOriginal(existingPhotos);
      })
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        router.replace("/seller");
      })
      .finally(() => setLoadingListing(false));
  }, [id]);

  const pickImages = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    const remaining = MAX_IMAGES - photos.length;
    if (remaining <= 0) {
      toast.info(`Maximum ${MAX_IMAGES} photos allowed`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
    });
    if (!result.canceled) {
      setImageError(false);
      setPhotos((prev) => {
        const known = new Set(prev.map((p) => p.uri));
        const added = result.assets
          .map((a) => a.uri)
          .filter((uri) => !known.has(uri))
          .map((uri) => ({ uri, remote: false }));
        return [...prev, ...added].slice(0, MAX_IMAGES);
      });
    }
  };

  const removePhoto = (uri: string) =>
    setPhotos((prev) => prev.filter((p) => p.uri !== uri));

  // Gambar pertama ialah muka depan listing
  const makeCover = (uri: string) =>
    setPhotos((prev) => {
      const picked = prev.find((p) => p.uri === uri);
      return picked ? [picked, ...prev.filter((p) => p.uri !== uri)] : prev;
    });

  const goBack = () =>
    editing && id
      ? router.replace({ pathname: "/listing/[id]", params: { id } })
      : router.replace("/seller");

  const onSubmit = async (values: ListingFormValues) => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }

    const userId = session?.user.id;
    if (!userId) return;

    if (photos.length === 0) {
      setImageError(true);
      toast.error("Add at least one photo");
      return;
    }

    try {
      const toUpload = photos.filter((p) => !p.remote).length;
      let done = 0;

      const urls: string[] = [];
      const thumbnailUrls: string[] = [];

      for (const p of photos) {
        if (p.remote) {
          urls.push(p.uri);
          thumbnailUrls.push(p.thumbnailUri ?? "");
          continue;
        }

        done += 1;
        setProgress(`Uploading photo ${done} of ${toUpload}`);

        const uploaded = await uploadListingImage(p.uri, userId);

        urls.push(uploaded.original);
        thumbnailUrls.push(uploaded.thumbnail);
      }

      const payload = {
        title: values.title,
        description: values.description,
        price: Number(values.price),
        categoryId: values.categoryId,
        condition: values.condition,
        location: values.location,
        images: urls,
        thumbnailImages: thumbnailUrls,
        listingType: values.listingType,
        stockQuantity:
          values.listingType === "used" ? 1 : Number(values.stockQuantity),
      };

      if (editing && id) {
        setProgress("Saving changes");
        await updateListing(id, payload);
        // Padam gambar yang dibuang (kegagalan tak kritikal)
        const retainedUris = new Set(
          photos.filter((p) => p.remote).map((p) => p.uri),
        );

        const removed = original
          .filter((p) => !retainedUris.has(p.uri))
          .flatMap((p) => [p.uri, p.thumbnailUri].filter(Boolean) as string[]);

        if (removed.length) {
          await deleteListingImages(removed).catch(() => {});
        }
        toast.success("Listing updated");
        router.replace({ pathname: "/listing/[id]", params: { id } });
      } else {
        setProgress("Publishing your listing");
        await createListing({ sellerId: userId, ...payload });
        toast.success("Item successfully listed");
        reset(DEFAULT_VALUES);
        setPhotos([]);
        router.replace("/seller");
      }
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton icon="arrow-back" label="Go back" onPress={goBack} />
      <Text style={styles.heading}>
        {editing ? "Edit listing" : "Sell an item"}
      </Text>
    </View>
  );

  if (loadingListing) {
    return (
      <Screen align="top">
        {header}
        <Skeleton height={96} radius={theme.radius.md} />
        <Skeleton height={72} radius={theme.radius.md} />
        <Skeleton height={72} radius={theme.radius.md} />
      </Screen>
    );
  }

  if (isReadOnly) {
    return (
      <Screen align="top">
        {header}

        <View style={styles.section}>
          <Ionicons
            name="lock-closed-outline"
            size={32}
            color={theme.colors.textMuted}
          />

          <Text style={styles.sectionTitle}>Listing changes unavailable</Text>

          <Text style={styles.hint}>
            Your account is in read-only mode. You cannot create or edit
            listings.
          </Text>

          <Button
            title="Back to Seller Centre"
            onPress={() => router.replace("/seller")}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen align="top">
      {header}

      {/* Gambar */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Photos</Text>
          <Text style={styles.counter}>
            {photos.length}/{MAX_IMAGES}
          </Text>
        </View>
        <Text style={styles.hint}>
          {photos.length > 1
            ? "Tap a photo to make it the cover."
            : "Add up to 5 photos. The first one is the cover."}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.imageRow}
        >
          {photos.map((p, i) => (
            <Pressable
              key={p.uri}
              onPress={() => makeCover(p.uri)}
              accessibilityRole="button"
              accessibilityLabel={
                i === 0 ? "Cover photo" : "Make this photo the cover"
              }
            >
              <Image
                source={{ uri: p.thumbnailUri || p.uri }}
                style={styles.thumb}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={p.thumbnailUri || p.uri}
                allowDownscaling
              />
              {i === 0 && (
                <View style={styles.coverBadge}>
                  <Text style={styles.coverText}>Cover</Text>
                </View>
              )}
              <Pressable
                onPress={() => removePhoto(p.uri)}
                style={styles.remove}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
              >
                <Ionicons name="close" size={14} color={theme.colors.white} />
              </Pressable>
            </Pressable>
          ))}
          {photos.length < MAX_IMAGES && (
            <Pressable
              onPress={pickImages}
              style={[styles.thumb, styles.add]}
              accessibilityRole="button"
              accessibilityLabel="Add photos"
            >
              <Ionicons
                name="camera-outline"
                size={26}
                color={theme.colors.textMuted}
              />
              <Text style={styles.addText}>Add photo</Text>
            </Pressable>
          )}
        </ScrollView>
        {imageError && <Text style={styles.error}>Add at least one photo</Text>}
      </View>

      {/* Butiran */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Details</Text>

        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Title"
              placeholder="Example: Calculus Book 8th Edition"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.title?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="price"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Price"
              prefix="RM"
              placeholder="0.00"
              value={value}
              keyboardType="decimal-pad"
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.price?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="categoryId"
          render={({ field: { onChange, value } }) => (
            <ChipSelect
              label="Category"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              value={value}
              onChange={onChange}
              error={errors.categoryId?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="listingType"
          render={({ field: { onChange, value } }) => (
            <ChipSelect
              label="Listing Type"
              options={[
                { value: "used", label: "Used (One-off)" },
                { value: "stock", label: "Stock (Multiple units)" },
              ]}
              value={value}
              onChange={onChange}
            />
          )}
        />

        {listingType === "stock" && (
          <Controller
            control={control}
            name="stockQuantity"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Available Quantity"
                placeholder="Example: 10"
                value={value}
                keyboardType="number-pad"
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.stockQuantity?.message}
              />
            )}
          />
        )}

        <Controller
          control={control}
          name="condition"
          render={({ field: { onChange, value } }) => (
            <ChipSelect
              label="Condition"
              options={CONDITIONS}
              value={value}
              onChange={onChange}
            />
          )}
        />
      </View>

      {/* Maklumat tambahan */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>More info</Text>

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Description (optional)"
              placeholder="Describe your item"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.description?.message}
              multiline
              style={{ height: 96, textAlignVertical: "top", paddingTop: 12 }}
            />
          )}
        />

        <Controller
          control={control}
          name="location"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Location (optional)"
              placeholder="Example: Kolej Kediaman 3"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.location?.message}
            />
          )}
        />
      </View>

      <View style={styles.submit}>
        <Button
          title={editing ? "Save changes" : "List item"}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          disabled={isReadOnly || isSubmitting}
        />
        {!!progress && <Text style={styles.progress}>{progress}…</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  section: { gap: theme.spacing.md },
  sectionHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  counter: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  hint: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  imageRow: { gap: theme.spacing.sm },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.placeholder,
  },
  add: {
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    borderWidth: theme.border.width,
    borderStyle: "dashed",
    borderColor: theme.colors.disabled,
    backgroundColor: theme.colors.surface,
  },
  addText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  coverBadge: {
    position: "absolute",
    left: theme.spacing.sm,
    bottom: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay,
  },
  coverText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.white,
  },
  remove: {
    position: "absolute",
    top: theme.spacing.sm,
    right: theme.spacing.sm,
    width: 24,
    height: 24,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay,
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
  submit: { gap: theme.spacing.sm },
  progress: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
});
