import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { Skeleton } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchMyProfile, updateMyProfile } from "@/lib/listings";
import { uploadAvatar } from "@/lib/storage";
import { toast } from "@/lib/toast";
import { ProfileFormValues, profileSchema } from "@/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function EditProfile() {
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const userId = session?.user.id;

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [currentAvatar, setCurrentAvatar] = useState<string | null>(null);
  const [newAvatarUri, setNewAvatarUri] = useState<string | null>(null);
  const [studentEmail, setStudentEmail] = useState<string | null>(null);
  const [university, setUniversity] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      aboutMe: "",
    },
  });

  useEffect(() => {
    fetchMyProfile()
      .then((p) => {
        reset({
          fullName: p.full_name ?? "",
          phone: p.phone ?? "",
          aboutMe: p.about_me ?? "",
        });

        setCurrentAvatar(p.avatar_url);
        setName(p.full_name ?? "");
        setStudentEmail(p.student_email);
        setUniversity(p.university);
      })
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        router.replace("/profile");
      })
      .finally(() => setLoading(false));
  }, [userId, reset, router]);

  const pickAvatar = async () => {
    if (isReadOnly) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (!result.canceled) setNewAvatarUri(result.assets[0].uri);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    if (isReadOnly || !userId) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    try {
      const avatarUrl = newAvatarUri
        ? await uploadAvatar(newAvatarUri, userId)
        : undefined;
      const phone = values.phone.replace(/[\s-]/g, "");

      await updateMyProfile(userId, {
        full_name: values.fullName,
        phone: phone || null,
        about_me: values.aboutMe.trim() || null,
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      });

      toast.success("Profile updated");
      router.replace("/profile");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton
        icon="arrow-back"
        label="Go back"
        onPress={() => router.replace("/profile")}
      />
      <Text style={styles.title}>Edit profile</Text>
    </View>
  );

  if (loading) {
    return (
      <Screen align="top">
        {header}
        <View style={styles.avatarBlock}>
          <Skeleton width={104} height={104} radius={52} />
        </View>
        <Skeleton height={72} radius={theme.radius.md} />
        <Skeleton height={72} radius={theme.radius.md} />
      </Screen>
    );
  }

  const preview = newAvatarUri ?? currentAvatar;

  return (
    <Screen align="top">
      {header}

      <View style={styles.avatarBlock}>
        {isReadOnly ? (
          <Avatar uri={preview} name={name} size={104} />
        ) : (
          <Pressable
            onPress={pickAvatar}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
          >
            <Avatar uri={preview} name={name} size={104} />
            <View style={styles.camera}>
              <Ionicons name="camera" size={16} color={theme.colors.white} />
            </View>
          </Pressable>
        )}
        {!isReadOnly && (
          <Button
            title={preview ? "Change photo" : "Add photo"}
            variant="secondary"
            size="sm"
            onPress={pickAvatar}
          />
        )}
      </View>

      <Controller
        control={control}
        name="fullName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            editable={!isReadOnly}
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
            editable={!isReadOnly}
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

      <Controller
        control={control}
        name="aboutMe"
        render={({ field: { onChange, onBlur, value } }) => (
          <View style={{ gap: theme.spacing.xs }}>
            <TextField
              editable={!isReadOnly}
              label="About Me"
              placeholder="Tell others a little about yourself..."
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.aboutMe?.message}
              multiline
              numberOfLines={4}
              maxLength={300}
              textAlignVertical="top"
            />

            <Text style={[styles.note, { textAlign: "right" }]}>
              {value.length}/300
            </Text>
          </View>
        )}
      />

      <View style={styles.readOnlySection}>
        <Text style={styles.sectionTitle}>Student information</Text>

        <View style={styles.infoField}>
          <Text style={styles.infoLabel}>Student email</Text>
          <Text style={styles.infoValue}>{studentEmail || "Not verified"}</Text>
        </View>

        <View style={styles.infoField}>
          <Text style={styles.infoLabel}>University</Text>
          <Text style={styles.infoValue}>{university || "Not verified"}</Text>
        </View>

        <Text style={styles.note}>
          Verified student information cannot be changed here.
        </Text>
      </View>

      {!isReadOnly ? (
        <Button
          title="Save changes"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
        />
      ) : (
        <Text style={styles.note}>
          Your account is in read-only mode. You can view your profile but
          cannot make changes.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  avatarBlock: { alignItems: "center", gap: theme.spacing.md },
  camera: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primary,
    borderWidth: 2,
    borderColor: theme.colors.background,
  },
  note: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    lineHeight: 17,
    color: theme.colors.textMuted,
  },
  readOnlySection: {
    gap: theme.spacing.md,
  },

  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },

  infoField: {
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },

  infoLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },

  infoValue: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
});
