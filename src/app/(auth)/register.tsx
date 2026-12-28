import { AuthFooter } from "@/components/AuthFooter";
import { AuthHeader } from "@/components/AuthHeader";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { resendSignupCode, signUp, verifySignupCode } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { registerSchema, RegisterValues } from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Text } from "react-native";

export default function Register() {
  const router = useRouter();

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
        <AuthHeader
          title="Verify your email"
          subtitle="Enter the 6-digit code sent to your email address."
        />

        <Text>{signupEmail}</Text>

        <TextField
          label="Verification code"
          placeholder="000000"
          value={code}
          onChangeText={(value) => {
            setCode(value.replace(/\D/g, "").slice(0, 6));
            setCodeError("");
          }}
          error={codeError}
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="one-time-code"
        />

        <Button
          title="Verify email"
          onPress={onVerify}
          loading={isVerifying}
          disabled={code.length !== 6}
        />

        <Button
          title="Resend code"
          variant="outline"
          onPress={onResend}
          loading={isResending}
        />

        <Button
          title="Back to sign up"
          variant="ghost"
          onPress={() => {
            setStep("details");
            setCode("");
            setCodeError("");
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader
        title="Create your account"
        subtitle="Sign up and post your first item."
      />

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
            onSubmitEditing={() => handleSubmit(onSubmit)()}
          />
        )}
      />

      <Button
        title="Sign up"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />

      <AuthFooter
        prompt="Already have an account?"
        label="Log in"
        href="/login"
      />
    </Screen>
  );
}
