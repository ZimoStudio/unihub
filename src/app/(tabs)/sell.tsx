import { Button } from "@/components/Button";
import { ChipSelect } from "@/components/ChipSelect";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { Category, createListing, fetchCategories } from "@/lib/listings";
import { uploadListingImage } from "@/lib/storage";
import { toast } from "@/lib/toast";
import { ListingFormValues, listingSchema } from "@/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const MAX_IMAGES = 5;

const CONDITIONS = [
  { value: "new" as const, label: "New" },
  { value: "like_new" as const, label: "Like new" },
  { value: "used" as const, label: "Used" },
];

export default function Sell() {
  const { session } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<string[]>([]); // URI tempatan
  const [imageError, setImageError] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      title: "",
      price: "",
      description: "",
      categoryId: undefined,
      condition: "used",
      location: "",
    },
  });

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e) => toast.error(getAuthErrorMessage(e)));
  }, []);

  const pickImages = async () => {
    const remaining = MAX_IMAGES - images.length;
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
      setImages((prev) =>
        Array.from(
          new Set([...prev, ...result.assets.map((a) => a.uri)]),
        ).slice(0, MAX_IMAGES),
      );
    }
  };

  const removeImage = (uri: string) =>
    setImages((prev) => prev.filter((u) => u !== uri));

  // Gambar pertama ialah muka depan listing
  const makeCover = (uri: string) =>
    setImages((prev) => [uri, ...prev.filter((u) => u !== uri)]);

  const onSubmit = async (values: ListingFormValues) => {
    const userId = session?.user.id;
    if (!userId) return;

    if (images.length === 0) {
      setImageError(true);
      toast.error("Add at least one photo");
      return;
    }

    try {
      const urls: string[] = [];
      for (let i = 0; i < images.length; i++) {
        setProgress(`Uploading photo ${i + 1} of ${images.length}`);
        urls.push(await uploadListingImage(images[i], userId));
      }

      setProgress("Publishing your listing");
      await createListing({
        sellerId: userId,
        title: values.title,
        description: values.description,
        price: Number(values.price),
        categoryId: values.categoryId,
        condition: values.condition,
        location: values.location,
        images: urls,
      });

      toast.success("Item successfully listed");
      reset();
      setImages([]);
      router.replace("/");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <Screen>
      <Text style={styles.heading}>Sell an item</Text>

      {/* Gambar */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Photos</Text>
          <Text style={styles.counter}>
            {images.length}/{MAX_IMAGES}
          </Text>
        </View>
        <Text style={styles.hint}>
          {images.length > 1
            ? "Tap a photo to make it the cover."
            : "Add up to 5 photos. The first one is the cover."}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.imageRow}
        >
          {images.map((uri, i) => (
            <Pressable
              key={uri}
              onPress={() => makeCover(uri)}
              accessibilityRole="button"
              accessibilityLabel={
                i === 0 ? "Cover photo" : "Make this photo the cover"
              }
            >
              <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
              {i === 0 && (
                <View style={styles.coverBadge}>
                  <Text style={styles.coverText}>Cover</Text>
                </View>
              )}
              <Pressable
                onPress={() => removeImage(uri)}
                style={styles.remove}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
              >
                <Ionicons name="close" size={14} color={theme.colors.white} />
              </Pressable>
            </Pressable>
          ))}
          {images.length < MAX_IMAGES && (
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
          title="List item"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
        />
        {!!progress && <Text style={styles.progress}>{progress}…</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
