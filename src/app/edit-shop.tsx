import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { Skeleton } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { uploadShopImage } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

type ShopImages = {
  avatar: string | null;
  cover: string | null;
};

export default function EditShop() {
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const userId = session?.user.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"avatar" | "cover" | null>(null);

  const [shopName, setShopName] = useState("");
  const [description, setDescription] = useState("");
  const [shopLink, setShopLink] = useState("");
  const [shopLocation, setShopLocation] = useState("");
  const [contactPreference, setContactPreference] = useState("");
  const [operatingDays, setOperatingDays] = useState("");
  const [shopPolicies, setShopPolicies] = useState("");

  const [images, setImages] = useState<ShopImages>({
    avatar: null,
    cover: null,
  });

  useEffect(() => {
    let active = true;

    const loadShop = async () => {
      if (!userId) {
        router.replace("/profile");
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select(
            "shop_name, shop_avatar_url, shop_cover_url, shop_description, shop_link, shop_location, shop_contact_preference, shop_operating_days, shop_policies",
          )
          .eq("id", userId)
          .single();

        if (error) throw error;

        if (active) {
          setShopName(data.shop_name ?? "");
          setDescription(data.shop_description ?? "");
          setShopLink(data.shop_link ?? "");
          setShopLocation(data.shop_location ?? "");
          setContactPreference(data.shop_contact_preference ?? "");
          setOperatingDays(data.shop_operating_days ?? "");
          setShopPolicies(data.shop_policies ?? "");
          setImages({
            avatar: data.shop_avatar_url ?? null,
            cover: data.shop_cover_url ?? null,
          });
        }
      } catch (error) {
        toast.error(getAuthErrorMessage(error));
        router.replace("/profile");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadShop();

    return () => {
      active = false;
    };
  }, [userId, router]);

  const pickImage = async (type: "avatar" | "cover") => {
    if (isReadOnly || !userId || uploading || saving) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        toast.error("Please allow photo library access.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: type === "cover" ? [16, 6] : [1, 1],
        quality: 0.9,
      });

      if (result.canceled || !result.assets[0]) return;

      setUploading(type);

      const url = await uploadShopImage(result.assets[0].uri, userId, type);

      setImages((current) => ({
        ...current,
        [type]: url,
      }));

      toast.success(
        type === "avatar" ? "Shop logo uploaded" : "Shop cover uploaded",
      );
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setUploading(null);
    }
  };

  const onSave = async () => {
    if (isReadOnly || !userId) {
      toast.error("Your account is in read-only mode.");
      return;
    }

    const trimmedName = shopName.trim();
    const trimmedDescription = description.trim();
    const trimmedLink = shopLink.trim();
    const trimmedLocation = shopLocation.trim();
    const trimmedContact = contactPreference.trim();
    const trimmedOperatingDays = operatingDays.trim();
    const trimmedPolicies = shopPolicies.trim();

    if (!trimmedName) {
      toast.error("Please enter your shop name.");
      return;
    }

    let normalizedLink = trimmedLink;

    if (trimmedLink) {
      if (!/^https?:\/\//i.test(trimmedLink)) {
        normalizedLink = `https://${trimmedLink}`;
      }

      try {
        const parsed = new URL(normalizedLink);

        if (!parsed.hostname.includes(".")) {
          throw new Error("Invalid URL");
        }
      } catch {
        toast.error("Please enter a valid shop link.");
        return;
      }
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          shop_name: trimmedName,
          shop_avatar_url: images.avatar,
          shop_cover_url: images.cover,
          shop_description: trimmedDescription || null,
          shop_link: normalizedLink || null,
          shop_location: trimmedLocation || null,
          shop_contact_preference: trimmedContact || null,
          shop_operating_days: trimmedOperatingDays || null,
          shop_policies: trimmedPolicies || null,
        })
        .eq("id", userId);

      if (error) throw error;

      toast.success("Shop information updated");
      router.back();
    } catch (error) {
      console.error("[EditShop] Save failed:", error);
      toast.error(getAuthErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton
        icon="arrow-back"
        label="Go back"
        onPress={() => router.back()}
      />
      <Text style={styles.title}>Edit Shop</Text>
    </View>
  );

  if (loading) {
    return (
      <Screen align="top">
        {header}
        <Skeleton height={150} radius={theme.radius.md} />
        <Skeleton height={100} radius={theme.radius.md} />
        <Skeleton height={72} radius={theme.radius.md} />
      </Screen>
    );
  }

  return (
    <Screen align="top">
      {header}

      <Text style={styles.note}>
        Customize your shop identity and help buyers discover your store.
      </Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Shop Appearance</Text>

        <Pressable
          style={styles.coverContainer}
          onPress={() => pickImage("cover")}
          disabled={isReadOnly || !!uploading}
        >
          {images.cover ? (
            <Image source={{ uri: images.cover }} style={styles.coverImage} />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons
                name="image-outline"
                size={32}
                color={theme.colors.textMuted}
              />
              <Text style={styles.placeholderText}>Add Shop Cover</Text>
              <Text style={styles.smallNote}>Recommended ratio 16:6</Text>
            </View>
          )}

          <View style={styles.coverEdit}>
            {uploading === "cover" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Ionicons name="camera-outline" size={19} color="#FFFFFF" />
            )}
          </View>
        </Pressable>

        <View style={styles.logoRow}>
          <Pressable
            style={styles.logoContainer}
            onPress={() => pickImage("avatar")}
            disabled={isReadOnly || !!uploading}
          >
            {images.avatar ? (
              <Image source={{ uri: images.avatar }} style={styles.logo} />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Ionicons
                  name="storefront-outline"
                  size={30}
                  color={theme.colors.textMuted}
                />
              </View>
            )}

            <View style={styles.logoCamera}>
              {uploading === "avatar" ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              )}
            </View>
          </Pressable>

          <View style={styles.logoInfo}>
            <Text style={styles.fieldTitle}>Shop Profile Image</Text>
            <Text style={styles.smallNote}>
              Use your shop logo or a clear store image.
            </Text>
            <Text style={styles.smallNote}>Recommended: 1:1 ratio</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Shop Information</Text>

        <TextField
          label="Shop name"
          placeholder="Enter your shop name..."
          value={shopName}
          onChangeText={setShopName}
          maxLength={40}
          editable={!isReadOnly}
        />

        <Text style={styles.counter}>{shopName.length}/40</Text>

        <TextField
          label="Shop description"
          placeholder="Tell buyers about your shop..."
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          maxLength={500}
          editable={!isReadOnly}
          style={styles.descriptionInput}
        />

        <Text style={styles.counter}>{description.length}/500</Text>

        <TextField
          label="Shop link (optional)"
          placeholder="https://example.com"
          value={shopLink}
          onChangeText={setShopLink}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isReadOnly}
        />

        <TextField
          label="Shop location"
          placeholder="e.g. UiTM Machang, Kelantan"
          value={shopLocation}
          onChangeText={setShopLocation}
          maxLength={100}
          editable={!isReadOnly}
        />

        <TextField
          label="Contact preference"
          placeholder="e.g. UniHub Chat, WhatsApp"
          value={contactPreference}
          onChangeText={setContactPreference}
          maxLength={100}
          editable={!isReadOnly}
        />

        <TextField
          label="Operating days"
          placeholder="e.g. Monday - Friday"
          value={operatingDays}
          onChangeText={setOperatingDays}
          maxLength={150}
          editable={!isReadOnly}
        />

        <TextField
          label="Shop policies"
          placeholder="Explain your shop policies, delivery arrangements, returns and other information..."
          value={shopPolicies}
          onChangeText={setShopPolicies}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          maxLength={1000}
          editable={!isReadOnly}
          style={styles.descriptionInput}
        />

        <Text style={styles.counter}>{shopPolicies.length}/1000</Text>
      </View>

      {isReadOnly ? (
        <Text style={styles.note}>
          Your account is in read-only mode. You cannot edit shop information.
        </Text>
      ) : (
        <Button
          title="Save changes"
          onPress={onSave}
          loading={saving}
          disabled={!!uploading}
        />
      )}

      <Pressable
        style={styles.previewButton}
        onPress={() => {
          if (userId) {
            router.push({
              pathname: "/seller-profile/[id]",
              params: { id: userId },
            });
          }
        }}
        disabled={!userId || saving || !!uploading}
      >
        <Ionicons name="eye-outline" size={19} color={theme.colors.primary} />
        <Text style={styles.previewText}>Preview My Shop</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  note: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.textMuted,
  },
  section: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  coverContainer: {
    height: 140,
    borderRadius: theme.radius.md,
    overflow: "hidden",
    position: "relative",
    backgroundColor: theme.colors.background,
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  placeholderText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  smallNote: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  coverEdit: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#00000099",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  logoContainer: {
    width: 76,
    height: 76,
    position: "relative",
  },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: theme.colors.background,
  },
  logoPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  logoCamera: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primary,
  },
  logoInfo: {
    flex: 1,
    gap: 4,
  },
  fieldTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  descriptionInput: {
    minHeight: 120,
    paddingTop: theme.spacing.md,
  },
  counter: {
    alignSelf: "flex-end",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  previewButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  previewText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
});
