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
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

const MAX_IMAGES = 5;

const CONDITIONS = [
  { value: "new" as const, label: "New" },
  { value: "like_new" as const, label: "Like New" },
  { value: "used" as const, label: "Used" },
];

export default function Sell() {
  const { session } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<string[]>([]); // URI tempatan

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
      setImages((prev) =>
        [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_IMAGES),
      );
    }
  };

  const removeImage = (uri: string) =>
    setImages((prev) => prev.filter((u) => u !== uri));

  const onSubmit = async (values: ListingFormValues) => {
    const userId = session?.user.id;
    if (!userId) return;

    if (images.length === 0) {
      toast.error("Add at least one photo");
      return;
    }

    try {
      const urls: string[] = [];
      for (const uri of images) {
        urls.push(await uploadListingImage(uri, userId));
      }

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
    }
  };

  return (
    <Screen>
      <Text style={styles.heading}>Sell an item</Text>

      <View style={{ gap: theme.spacing.xs }}>
        <Text style={styles.label}>
          Images ({images.length}/{MAX_IMAGES})
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.imageRow}
        >
          {images.map((uri) => (
            <View key={uri}>
              <Image source={{ uri }} style={styles.thumb} />
              <Pressable
                onPress={() => removeImage(uri)}
                style={styles.remove}
                hitSlop={6}
              >
                <Ionicons name="close" size={14} color={theme.colors.white} />
              </Pressable>
            </View>
          ))}
          {images.length < MAX_IMAGES && (
            <Pressable onPress={pickImages} style={[styles.thumb, styles.add]}>
              <Ionicons
                name="camera-outline"
                size={28}
                color={theme.colors.text}
              />
            </Pressable>
          )}
        </ScrollView>
      </View>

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
            label="Price (RM)"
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

      <Button
        title="List Item"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: theme.colors.text,
  },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: theme.colors.textMuted,
  },
  imageRow: { gap: theme.spacing.sm },
  thumb: {
    width: 88,
    height: 110,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
  },
  add: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: theme.colors.text,
    backgroundColor: "transparent",
  },
  remove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 2,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
});
