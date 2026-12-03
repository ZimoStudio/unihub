import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { resetPassword, updatePassword, verifyResetCode } from "@/lib/auth";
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
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text } from "react-native";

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
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetCodeValues>({
    resolver: zodResolver(resetCodeSchema),
    defaultValues: { code: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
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
        hint={`If ${email} has an account, a code is on its way.`}
      />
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
          />
        )}
      />
      <Button
        title="Verify code"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />
      <Pressable onPress={resend} disabled={cooldown > 0} hitSlop={8}>
        <Text style={[styles.link, cooldown > 0 && { opacity: 0.4 }]}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </Text>
      </Pressable>
    </>
  );
}

function PasswordStep() {
  const router = useRouter();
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
      toast.success("Password updated");
      router.replace("/");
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
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");

  return (
    <Screen>
      {step !== "password" && (
        <Pressable onPress={() => router.replace("/login")} hitSlop={12}>
          <Text style={styles.back}>← Back to login</Text>
        </Pressable>
      )}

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
      {step === "password" && <PasswordStep />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
  heading: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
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
});
