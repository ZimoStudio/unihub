import { AuthFooter } from "@/components/AuthFooter";
import { AuthHeader } from "@/components/AuthHeader";
import { Button } from "@/components/Button";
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
      <AuthHeader
        title="Welcome back"
        subtitle="Log in to your campus marketplace."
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

      <AuthFooter
        prompt="Don't have an account?"
        label="Sign up"
        href="/register"
      />
    </Screen>
  );
}
