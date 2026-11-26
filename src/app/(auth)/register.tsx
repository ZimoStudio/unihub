import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { signUp } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { registerSchema, RegisterValues } from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { Text, View } from "react-native";

export default function Register() {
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
      await signUp(values.email, values.password, values.fullName);
      toast.success("Account created");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <Screen>
      <View style={{ gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
        <Logo size={36} />
        <Text
          style={{
            fontFamily: theme.fonts.heading,
            fontSize: theme.font.xl,
            color: theme.colors.text,
          }}
        >
          Sign up and post your first item.
        </Text>
      </View>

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

      <View style={{ flexDirection: "row", gap: 4 }}>
        <Text
          style={{
            fontFamily: theme.fonts.body,
            color: theme.colors.textMuted,
          }}
        >
          Already have an account?
        </Text>
        <Link
          href="/login"
          style={{
            fontFamily: theme.fonts.bodyBold,
            color: theme.colors.primary,
          }}
        >
          Log in
        </Link>
      </View>
    </Screen>
  );
}
