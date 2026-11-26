import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchMyProfile, updateMyProfile } from "@/lib/listings";
import { uploadAvatar } from "@/lib/storage";
import { toast } from "@/lib/toast";
import { ProfileFormValues, profileSchema } from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
    ActivityIndicator,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

export default function EditProfile() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;

  const [loading, setLoading] = useState(true);
  const [currentAvatar, setCurrentAvatar] = useState<string | null>(null);
  const [newAvatarUri, setNewAvatarUri] = useState<string | null>(null);
  const [initial, setInitial] = useState("?");

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "", phone: "" },
  });

  useEffect(() => {
    fetchMyProfile()
      .then((p) => {
        reset({ fullName: p.full_name ?? "", phone: p.phone ?? "" });
        setCurrentAvatar(p.avatar_url);
        setInitial((p.full_name ?? "?").charAt(0).toUpperCase());
      })
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        router.replace("/profile");
      })
      .finally(() => setLoading(false));
  }, []);

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (!result.canceled) setNewAvatarUri(result.assets[0].uri);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    if (!userId) return;
    try {
      const avatarUrl = newAvatarUri
        ? await uploadAvatar(newAvatarUri, userId)
        : undefined;
      const phone = values.phone.replace(/[\s-]/g, "");

      await updateMyProfile(userId, {
        full_name: values.fullName,
        phone: phone || null,
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      });

      toast.success("Profile updated");
      router.replace("/profile");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.text} />
      </View>
    );
  }

  const preview = newAvatarUri ?? currentAvatar;

  return (
    <Screen>
      <Pressable onPress={() => router.replace("/profile")} hitSlop={12}>
        <Text style={styles.back}>← Back</Text>
      </Pressable>

      <Text style={styles.heading}>Edit profile</Text>

      <View style={styles.avatarRow}>
        <View style={styles.avatar}>
          {preview ? (
            <Image source={{ uri: preview }} style={styles.avatarImg} />
          ) : (
            <Text style={styles.avatarText}>{initial}</Text>
          )}
        </View>
        <Pressable onPress={pickAvatar} hitSlop={8}>
          <Text style={styles.change}>
            {preview ? "Change photo" : "Add photo"}
          </Text>
        </Pressable>
      </View>

      <Controller
        control={control}
        name="fullName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Full name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.fullName?.message}
            autoComplete="name"
          />
        )}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Phone (optional)"
            placeholder="012-345 6789"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.phone?.message}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
        )}
      />

      <Text style={styles.note}>
        Your phone number is private. It is only shown to others if you choose
        to share it later.
      </Text>

      <Button
        title="Save changes"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  back: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: theme.colors.text,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.lg,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: {
    fontFamily: theme.fonts.display,
    color: theme.colors.surface,
    fontSize: 36,
  },
  change: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.primary,
  },
  note: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.textMuted,
  },
});
