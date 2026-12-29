import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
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
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

const messageOf = (e: unknown) =>
  e instanceof StudentApiError ? e.message : getAuthErrorMessage(e);

function EmailStep({
  onSent,
  disabled = false,
}: {
  onSent: (email: string) => void;
  disabled?: boolean;
}) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotEmailValues>({
    resolver: zodResolver(forgotEmailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async ({ email }: ForgotEmailValues) => {
    if (disabled) return;
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await requestStudentOtp(normalizedEmail);
      onSent(normalizedEmail);
    } catch (e) {
      toast.error(messageOf(e));
    }
  };

  return (
    <>
      <Text style={styles.hint}>
        Verified students get a Student badge on their profile and listings. We
        will email you a code to confirm your university email.
      </Text>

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
        disabled={disabled}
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
  const { isReadOnly } = useAuth();
  const [cooldown, setCooldown] = useState(60);
  const [isResending, setIsResending] = useState(false);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting },
  } = useForm<StudentCodeValues>({
    resolver: zodResolver(studentCodeSchema),
    defaultValues: { code: "" },
  });

  const code = watch("code") || "";

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const onSubmit = async ({ code }: StudentCodeValues) => {
    if (isReadOnly) return;
    try {
      await verifyStudentOtp(code);
      onVerified();
    } catch (e) {
      toast.error(messageOf(e));
    }
  };

  const resend = async () => {
    if (isReadOnly || cooldown > 0 || isResending) return;

    setIsResending(true);

    try {
      await requestStudentOtp(email);
      setValue("code", "");
      setCooldown(60);
      toast.success("New code sent");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <>
      <Text style={styles.heading}>Enter the code</Text>

      <Text style={styles.hint}>
        We&apos;ve sent a 6-digit verification code to {email}
      </Text>

      <Controller
        control={control}
        name="code"
        render={({ field: { onChange } }) => (
          <View style={styles.otpContainer}>
            <Pressable
              style={styles.otpBoxes}
              onPress={() => inputRef.current?.focus()}
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.otpBox,
                    index === code.length && styles.otpBoxActive,
                    code[index] && styles.otpBoxFilled,
                  ]}
                >
                  <Text style={styles.otpDigit}>{code[index] || ""}</Text>
                </View>
              ))}
            </Pressable>

            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={(value) => {
                onChange(value.replace(/\D/g, "").slice(0, 6));
              }}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              style={styles.otpHiddenInput}
              caretHidden
              autoFocus
            />
          </View>
        )}
      />

      <Button
        title="Verify code"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
        disabled={isReadOnly || code.length !== 6}
      />

      <View style={styles.links}>
        <Pressable
          onPress={resend}
          disabled={isReadOnly || cooldown > 0 || isResending}
          hitSlop={8}
        >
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
  const { isReadOnly } = useAuth();
  const [email, setEmail] = useState<string | null>(null);

  if (isReadOnly) {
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

        <Text style={styles.hint}>
          Student verification is unavailable while your account is in read-only
          mode.
        </Text>
      </Screen>
    );
  }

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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },

  title: {
    flexShrink: 1,
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },

  heading: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    lineHeight: 34,
    color: theme.colors.text,
  },

  hint: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 24,
    color: theme.colors.textMuted,
  },

  links: {
    gap: theme.spacing.md,
    alignItems: "center",
  },

  link: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },

  otpContainer: {
    width: "100%",
    position: "relative",
    marginVertical: 24,
  },

  otpBoxes: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },

  otpBox: {
    flex: 1,
    height: 58,
    maxWidth: 52,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  otpBoxActive: {
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },

  otpBoxFilled: {
    backgroundColor: theme.colors.surface,
  },

  otpDigit: {
    fontFamily: theme.fonts.display,
    fontSize: 24,
    color: theme.colors.text,
  },

  otpHiddenInput: {
    position: "absolute",
    width: "100%",
    height: 58,
    opacity: 0.01,
    color: "transparent",
  },
});
