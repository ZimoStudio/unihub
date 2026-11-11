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
      // RootGuard akan hantar ke home secara automatik
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <Screen>
      <View style={{ gap: theme.spacing.xs, marginBottom: theme.spacing.md }}>
        <Text
          style={{
            fontSize: theme.font.xl,
            fontWeight: "700",
            color: theme.colors.text,
          }}
        >
          Selamat kembali
        </Text>
        <Text
          style={{ fontSize: theme.font.md, color: theme.colors.textMuted }}
        >
          Log masuk ke UniHub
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
            placeholder="Password kau"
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

      <Button
        title="Log Masuk"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}>
        <Text style={{ color: theme.colors.textMuted }}>Belum ada akaun?</Text>
        <Link
          href="/register"
          style={{ color: theme.colors.primary, fontWeight: "600" }}
        >
          Daftar
        </Link>
      </View>
    </Screen>
  );
}
