import { AuthHeader } from "@/components/AuthHeader";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  cancelPasswordRecovery,
  resetPassword,
  updatePassword,
  verifyResetCode,
} from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import {
  ForgotEmailValues,
  NewPasswordValues,
  ResetCodeValues,
  forgotEmailSchema,
  newPasswordSchema,
  resetCodeSchema,
} from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

type Step = "email" | "code" | "password";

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
      await resetPassword(email);
      onSent(email);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <View style={styles.step}>
      <AuthHeader
        title="Forgot your password?"
        subtitle="No worries. Enter your account email and we'll send you a reset code."
      />

      <View style={styles.form}>
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Email"
              placeholder="nama@email.com"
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
          title="Send reset code"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
        />
      </View>
    </View>
  );
}

function CodeStep({
  email,
  onVerified,
}: {
  email: string;
  onVerified: () => void;
}) {
  const [cooldown, setCooldown] = useState(60);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting },
  } = useForm<ResetCodeValues>({
    resolver: zodResolver(resetCodeSchema),
    defaultValues: { code: "" },
  });

  const code = watch("code") || "";

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const onSubmit = async ({ code }: ResetCodeValues) => {
    try {
      await verifyResetCode(email, code);
      onVerified();
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  const resend = async () => {
    try {
      await resetPassword(email);
      setValue("code", "");
      setCooldown(60);
      toast.success("New code sent");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <View style={styles.step}>
      <AuthHeader
        title="Check your email"
        subtitle="Enter the 6-digit reset code we've sent to your email."
      />

      <View style={styles.emailCard}>
        <View style={styles.emailIcon}>
          <Text style={styles.emailIconText}>@</Text>
        </View>
        <View style={styles.emailTextWrap}>
          <Text style={styles.emailLabel}>Reset code sent to</Text>
          <Text style={styles.emailValue}>{email}</Text>
        </View>
      </View>

      <View style={styles.form}>
        <Controller
          control={control}
          name="code"
          render={({ field: { onChange } }) => (
            <View style={styles.otpWrap}>
              <Text style={styles.fieldLabel}>Verification code</Text>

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
                      !!code[index] && styles.otpBoxFilled,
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
                style={styles.hiddenInput}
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
          disabled={code.length !== 6}
        />

        <Pressable
          onPress={resend}
          disabled={cooldown > 0}
          hitSlop={8}
          style={styles.resend}
        >
          <Text
            style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function PasswordStep({ onDone }: { onDone: () => void }) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async ({ password }: NewPasswordValues) => {
    try {
      await updatePassword(password);
      await cancelPasswordRecovery();
      toast.success("Password updated. Please log in again.");
      onDone();
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <View style={styles.step}>
      <AuthHeader
        title="Create new password"
        subtitle="Choose a strong password to keep your UniHub account secure."
      />

      <View style={styles.form}>
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="New password"
              placeholder="Enter your new password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
            />
          )}
        />

        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Confirm password"
              placeholder="Re-enter your new password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.confirmPassword?.message}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
            />
          )}
        />

        <Button
          title="Save new password"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
        />
      </View>
    </View>
  );
}

export default function ForgotPassword() {
  const router = useRouter();
  const { isPasswordRecovery } = useAuth();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");

  const recoveryRef = useRef(isPasswordRecovery);

  useEffect(() => {
    recoveryRef.current = isPasswordRecovery;
  }, [isPasswordRecovery]);

  useEffect(() => {
    return () => {
      if (recoveryRef.current) void cancelPasswordRecovery();
    };
  }, []);

  const goToLogin = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/login");
    }
  };

  const handleBack = async () => {
    if (isPasswordRecovery) await cancelPasswordRecovery();
    goToLogin();
  };

  return (
    <Screen>
      <View style={styles.container}>
        <IconButton
          icon="arrow-back"
          label="Back to login"
          onPress={handleBack}
        />

        {step === "email" && (
          <EmailStep
            onSent={(value) => {
              setEmail(value);
              setStep("code");
            }}
          />
        )}

        {step === "code" && (
          <CodeStep email={email} onVerified={() => setStep("password")} />
        )}

        {step === "password" && <PasswordStep onDone={goToLogin} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 24,
    paddingVertical: 8,
  },
  step: {
    width: "100%",
    gap: 32,
  },
  form: {
    gap: 20,
  },
  emailCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
  },
  emailIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  emailIconText: {
    fontFamily: theme.fonts.display,
    fontSize: 22,
    color: theme.colors.primary,
  },
  emailTextWrap: {
    flex: 1,
    gap: 3,
  },
  emailLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  emailValue: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  otpWrap: {
    gap: 12,
  },
  fieldLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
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
  hiddenInput: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
  resend: {
    alignItems: "center",
    paddingVertical: 4,
  },
  resendText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  resendDisabled: {
    opacity: 0.4,
  },
});
