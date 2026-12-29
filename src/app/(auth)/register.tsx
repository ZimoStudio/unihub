import { AuthFooter } from "@/components/AuthFooter";
import { AuthHeader } from "@/components/AuthHeader";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { resendSignupCode, signUp, verifySignupCode } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { registerSchema, RegisterValues } from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import type React from "react";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export default function Register() {
  const router = useRouter();
  const codeInputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const [step, setStep] = useState<"details" | "verification">("details");
  const [signupEmail, setSignupEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    try {
      const normalizedEmail = values.email.trim().toLowerCase();

      await signUp(normalizedEmail, values.password, values.fullName);

      setSignupEmail(normalizedEmail);
      setCode("");
      setCodeError("");
      setStep("verification");

      toast.success("Verification code sent");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  const onVerify = async () => {
    const normalizedCode = code.trim();

    if (!/^\d{6}$/.test(normalizedCode)) {
      setCodeError("Enter the 6-digit code");
      return;
    }

    setCodeError("");
    setIsVerifying(true);

    try {
      await verifySignupCode(signupEmail, normalizedCode);

      toast.success("Email verified. Please log in.");
      router.replace("/login");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setIsVerifying(false);
    }
  };

  const onResend = async () => {
    setIsResending(true);

    try {
      await resendSignupCode(signupEmail);
      setCode("");
      setCodeError("");
      toast.success("A new verification code has been sent");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setIsResending(false);
    }
  };

  if (step === "verification") {
    return (
      <Screen>
        <View style={styles.container}>
          <AuthHeader
            title="Verify your email"
            subtitle="One last step. Enter the 6-digit code sent to your email."
          />

          <View style={styles.emailCard}>
            <View style={styles.emailIcon}>
              <Text style={styles.emailIconText}>@</Text>
            </View>
            <View style={styles.emailTextWrap}>
              <Text style={styles.emailLabel}>Verification email sent to</Text>
              <Text style={styles.emailValue}>{signupEmail}</Text>
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.otpWrap}>
              <Text style={styles.fieldLabel}>Verification code</Text>

              <Pressable
                style={styles.otpBoxes}
                onPress={() => codeInputRef.current?.focus()}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.otpBox,
                      index === code.length && styles.otpBoxActive,
                      !!code[index] && styles.otpBoxFilled,
                      !!codeError && styles.otpBoxError,
                    ]}
                  >
                    <Text style={styles.otpDigit}>{code[index] || ""}</Text>
                  </View>
                ))}
              </Pressable>

              <TextInput
                ref={codeInputRef}
                value={code}
                onChangeText={(value) => {
                  setCode(value.replace(/\D/g, "").slice(0, 6));
                  setCodeError("");
                }}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                style={styles.hiddenInput}
                caretHidden
              />

              {!!codeError && <Text style={styles.error}>{codeError}</Text>}
            </View>

            <Button
              title="Verify email"
              onPress={onVerify}
              loading={isVerifying}
              disabled={code.length !== 6}
            />

            <Pressable
              onPress={onResend}
              disabled={isResending}
              style={styles.resend}
            >
              <Text style={styles.resendText}>
                Didn&apos;t receive the code?{" "}
                <Text style={styles.resendAccent}>
                  {isResending ? "Sending..." : "Resend code"}
                </Text>
              </Text>
            </Pressable>
          </View>

          <View style={styles.footer}>
            <AuthFooter
              prompt="Already have an account?"
              label="Log in"
              href="/login"
            />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.container}>
        <AuthHeader
          title="Create your account"
          subtitle="Join your campus marketplace today."
        />

        <View style={styles.form}>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Full name"
                placeholder="Your name"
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

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Password"
                placeholder="At least 8 characters"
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
                placeholder="Re-enter your password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.confirmPassword?.message}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                onSubmitEditing={() => handleSubmit(onSubmit)()}
              />
            )}
          />

          <Button
            title="Create account"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
          />
        </View>

        <View style={styles.footer}>
          <AuthFooter
            prompt="Already have an account?"
            label="Log in"
            href="/login"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 32,
    paddingVertical: 20,
  },
  form: {
    gap: 20,
  },
  footer: {
    alignItems: "center",
    marginTop: 4,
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
  otpBoxError: {
    borderColor: theme.colors.danger,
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
  error: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
  resend: {
    alignItems: "center",
    paddingVertical: 4,
  },
  resendText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    textAlign: "center",
  },
  resendAccent: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },
});
