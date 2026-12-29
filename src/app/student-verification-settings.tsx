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
import { supabase } from "@/lib/supabase";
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
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const messageOf = (e: unknown) =>
  e instanceof StudentApiError ? e.message : getAuthErrorMessage(e);

export default function StudentVerificationSettings() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);

  const [changingEmail, setChangingEmail] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);
  const [saving, setSaving] = useState(false);

  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const emailForm = useForm<ForgotEmailValues>({
    resolver: zodResolver(forgotEmailSchema),
    defaultValues: { email: "" },
  });

  const codeForm = useForm<StudentCodeValues>({
    resolver: zodResolver(studentCodeSchema),
    defaultValues: { code: "" },
  });

  const code = codeForm.watch("code") || "";
  const newEmail = emailForm.watch("email") || "";

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("is_student_verified, student_email")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("Your profile could not be found.");

        if (!mounted) return;

        setVerified(Boolean(data.is_student_verified));
        setCurrentEmail(data.student_email ?? null);
      } catch (e) {
        console.error("[StudentVerification] loadProfile failed:", e);

        if (mounted) {
          toast.error(messageOf(e));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadProfile();

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (!pendingEmail || cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((value) => value - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [pendingEmail, cooldown]);

  const startChangeEmail = () => {
    emailForm.reset({ email: "" });
    setChangingEmail(true);
  };

  const cancelChange = () => {
    setChangingEmail(false);
    setPendingEmail(null);
    setCooldown(60);
    emailForm.reset({ email: "" });
    codeForm.reset({ code: "" });
  };

  const sendCode = async ({ email }: ForgotEmailValues) => {
    setSaving(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (normalizedEmail === currentEmail?.toLowerCase()) {
        toast.error("This is already your verified student email.");
        return;
      }

      await requestStudentOtp(normalizedEmail);

      setPendingEmail(normalizedEmail);
      setCooldown(60);
      codeForm.reset({ code: "" });

      toast.success("Verification code sent");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setSaving(false);
    }
  };

  const resendCode = async () => {
    if (!pendingEmail) return;

    setSaving(true);

    try {
      await requestStudentOtp(pendingEmail);

      codeForm.reset({ code: "" });
      setCooldown(60);

      toast.success("New code sent");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setSaving(false);
    }
  };

  const verifyCode = async ({ code }: StudentCodeValues) => {
    if (!pendingEmail) return;

    setSaving(true);

    try {
      await verifyStudentOtp(code);

      setCurrentEmail(pendingEmail);
      setPendingEmail(null);
      setChangingEmail(false);
      setVerified(true);

      emailForm.reset({ email: "" });
      codeForm.reset({ code: "" });

      toast.success("Student email updated successfully");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen align="top">
      <View style={styles.header}>
        <IconButton
          icon="arrow-back"
          label="Go back"
          onPress={() => router.back()}
        />
        <Text style={styles.title}>Student Verification</Text>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : !verified ? (
        <>
          <Text style={styles.heading}>Verify your student status</Text>

          <Text style={styles.hint}>
            Verify your UiTM student email to receive the Student Verified badge
            on your profile and listings.
          </Text>

          <Button
            title="Verify student email"
            onPress={() => router.push("/verify-student")}
          />
        </>
      ) : pendingEmail !== null ? (
        <>
          <Text style={styles.heading}>Enter the code</Text>

          <Text style={styles.hint}>
            We&apos;ve sent a 6-digit verification code to {pendingEmail}. Your
            existing Student Verified status will remain active.
          </Text>

          <Controller
            control={codeForm.control}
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
                  onChangeText={(value) =>
                    onChange(value.replace(/\D/g, "").slice(0, 6))
                  }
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
            title="Verify new email"
            onPress={codeForm.handleSubmit(verifyCode)}
            loading={saving}
            disabled={code.length !== 6 || saving}
          />

          <View style={styles.links}>
            <Pressable
              onPress={resendCode}
              disabled={cooldown > 0 || saving}
              hitSlop={8}
            >
              <Text style={[styles.link, cooldown > 0 && { opacity: 0.4 }]}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </Text>
            </Pressable>

            <Pressable onPress={cancelChange} disabled={saving} hitSlop={8}>
              <Text style={styles.link}>Cancel email change</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.heading}>Student Verified</Text>

          <Text style={styles.hint}>
            Your student status is verified. Your current verification remains
            active until a new student email is successfully verified.
          </Text>

          <View style={styles.emailCard}>
            <Text style={styles.emailLabel}>Verified student email</Text>
            <Text style={styles.emailValue}>
              {currentEmail || "No student email found"}
            </Text>
            <Text style={styles.verifiedLabel}>✓ Student Verified</Text>
          </View>

          {!changingEmail ? (
            <Button title="Change student email" onPress={startChangeEmail} />
          ) : (
            <>
              <Text style={styles.sectionHeading}>Change student email</Text>

              <Text style={styles.hint}>
                Enter your new UiTM student email. We&apos;ll send a
                verification code to this address.
              </Text>

              <Controller
                control={emailForm.control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextField
                    label="New UiTM student email"
                    placeholder="nama@student.uitm.edu.my"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={emailForm.formState.errors.email?.message}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                  />
                )}
              />

              <Button
                title="Send verification code"
                onPress={emailForm.handleSubmit(sendCode)}
                loading={saving}
                disabled={!newEmail.trim() || saving}
              />

              <Pressable
                onPress={cancelChange}
                disabled={saving}
                style={styles.cancelButton}
              >
                <Text style={styles.link}>Cancel</Text>
              </Pressable>
            </>
          )}
        </>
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
  sectionHeading: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  hint: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 24,
    color: theme.colors.textMuted,
  },
  loading: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emailCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  emailLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  emailValue: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  verifiedLabel: {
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
  links: {
    gap: theme.spacing.md,
    alignItems: "center",
  },
  link: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  cancelButton: {
    alignItems: "center",
    paddingVertical: theme.spacing.sm,
  },
});
