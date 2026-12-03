import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { signIn } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { loginSchema, LoginValues } from "@/lib/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { Text, View } from "react-native";

export default function Login() {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    try {
      await signIn(values.email, values.password);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <Screen>
      <View style={{ gap: theme.spacing.sm, marginBottom: theme.spacing.lg }}>
        <Logo size={44} />
        <Text
          style={{
            fontFamily: theme.fonts.heading,
            fontSize: theme.font.xl,
            color: theme.colors.text,
          }}
        >
          Sign in to your campus board.
        </Text>
      </View>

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
            placeholder="Your password"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.password?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            onSubmitEditing={() => handleSubmit(onSubmit)()}
          />
        )}
      />

      <Link
        href="/forgot-password"
        style={{
          alignSelf: "flex-end",
          fontFamily: theme.fonts.bodyBold,
          fontSize: theme.font.sm,
          color: theme.colors.primary,
        }}
      >
        Forgot password?
      </Link>

      <Button
        title="Log in"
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
          Don't have an account?
        </Text>
        <Link
          href="/register"
          style={{
            fontFamily: theme.fonts.bodyBold,
            color: theme.colors.primary,
          }}
        >
          Sign up
        </Link>
      </View>
    </Screen>
  );
}
