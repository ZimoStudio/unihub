import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import {
    requestStudentOtp,
    StudentApiError,
    verifyStudentOtp,
} from "@/lib/student";
import { toast } from "@/lib/toast";
import {
    forgotEmailSchema,
    ForgotEmailValues,
    studentCodeSchema,
    StudentCodeValues,
} from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, View } from "react-native";

const messageOf = (e: unknown) =>
  e instanceof StudentApiError ? e.message : getAuthErrorMessage(e);

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotEmailValues>({
    resolver: zodResolver(forgotEmailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async ({ email }: ForgotEmailValues) => {
    try {
      await requestStudentOtp(email.trim().toLowerCase());
      onSent(email.trim().toLowerCase());
    } catch (e) {
      toast.error(messageOf(e));
    }
  };

  return (
    <>
      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="University email"
            placeholder="nama@student.uitm.edu.my"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.email?.message}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        )}
      />
      <Button
        title="Send code"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
    </>
  );
}

function CodeStep({
  email,
  onVerified,
  onChangeEmail,
}: {
  email: string;
  onVerified: () => void;
  onChangeEmail: () => void;
}) {
  const [cooldown, setCooldown] = useState(60);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StudentCodeValues>({
    resolver: zodResolver(studentCodeSchema),
    defaultValues: { code: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const onSubmit = async ({ code }: StudentCodeValues) => {
    try {
      await verifyStudentOtp(code);
      onVerified();
    } catch (e) {
      toast.error(messageOf(e));
    }
  };

  const resend = async () => {
    try {
      await requestStudentOtp(email);
      setCooldown(60);
      toast.success("New code sent");
    } catch (e) {
      toast.error(messageOf(e));
    }
  };

  return (
    <>
      <Text style={styles.hint}>We sent a 6-digit code to {email}.</Text>
      <Controller
        control={control}
        name="code"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Code"
            placeholder="123456"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.code?.message}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
          />
        )}
      />
      <Button
        title="Verify"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
      <View style={styles.links}>
        <Pressable onPress={resend} disabled={cooldown > 0} hitSlop={8}>
          <Text style={[styles.link, cooldown > 0 && { opacity: 0.4 }]}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </Text>
        </Pressable>
        <Pressable onPress={onChangeEmail} hitSlop={8}>
          <Text style={styles.link}>Use a different email</Text>
        </Pressable>
      </View>
    </>
  );
}

export default function VerifyStudent() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);

  return (
    <Screen align="top">
      <View style={styles.header}>
        <IconButton
          icon="arrow-back"
          label="Go back"
          onPress={() => router.replace("/profile")}
        />
        <Text style={styles.title}>Verify student status</Text>
      </View>

      {email === null && (
        <Text style={styles.hint}>
          Verified students get a Student badge on their profile and listings.
          We will email you a code to confirm your university email.
        </Text>
      )}

      {email === null ? (
        <EmailStep onSent={setEmail} />
      ) : (
        <CodeStep
          email={email}
          onChangeEmail={() => setEmail(null)}
          onVerified={() => {
            toast.success("You are now a verified student");
            router.replace("/profile");
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    flexShrink: 1,
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  hint: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 24,
    color: theme.colors.textMuted,
  },
  links: { gap: theme.spacing.md, alignItems: "center" },
  link: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
});
