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

function Heading({ title, hint }: { title: string; hint?: string }) {
  return (
    <>
      <Text style={styles.heading}>{title}</Text>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </>
  );
}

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
    <>
      <Heading
        title="Forgot your password?"
        hint="Enter your account email. If it exists, we'll send you a code."
      />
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
    <>
      <Heading
        title="Enter the code"
        hint={`We've sent a 6-digit verification code to ${email}`}
      />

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
        disabled={code.length !== 6}
      />

      <Pressable onPress={resend} disabled={cooldown > 0} hitSlop={8}>
        <Text style={[styles.link, cooldown > 0 && { opacity: 0.4 }]}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </Text>
      </Pressable>
    </>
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
    <>
      <Heading title="Set a new password" />
      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="New password"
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
        title="Save password"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
    </>
  );
}

export default function ForgotPassword() {
  const router = useRouter();
  const { isPasswordRecovery } = useAuth();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");

  // Rujukan terkini supaya pembersihan semasa unmount nampak keadaan sebenar
  const recoveryRef = useRef(isPasswordRecovery);
  useEffect(() => {
    recoveryRef.current = isPasswordRecovery;
  }, [isPasswordRecovery]);

  // Sebarang cara keluar (butang Back sistem, gesel, butang skrin) menamatkan recovery
  useEffect(() => {
    return () => {
      if (recoveryRef.current) void cancelPasswordRecovery();
    };
  }, []);

  const goToLogin = () =>
    router.canGoBack() ? router.back() : router.replace("/login");

  const handleBack = async () => {
    if (isPasswordRecovery) await cancelPasswordRecovery();
    goToLogin();
  };

  return (
    <Screen>
      <IconButton
        icon="arrow-back"
        label="Back to login"
        onPress={handleBack}
      />

      {step === "email" && (
        <EmailStep
          onSent={(e) => {
            setEmail(e);
            setStep("code");
          }}
        />
      )}
      {step === "code" && (
        <CodeStep email={email} onVerified={() => setStep("password")} />
      )}
      {step === "password" && <PasswordStep onDone={goToLogin} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    lineHeight: 34,
    color: theme.colors.text,
  },
  hint: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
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
