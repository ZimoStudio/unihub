import { Button } from "@/components/Button";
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
      toast.success("Akaun berjaya dibuat");
      // Confirm email dimatikan, jadi terus login. RootGuard uruskan.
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
          Cipta akaun
        </Text>
        <Text
          style={{ fontSize: theme.font.md, color: theme.colors.textMuted }}
        >
          Sertai komuniti UniHub
        </Text>
      </View>

      <Controller
        control={control}
        name="fullName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Nama penuh"
            placeholder="Nama kau"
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
            placeholder="Minimum 8 aksara"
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
            label="Sahkan password"
            placeholder="Taip semula password"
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
        title="Daftar"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
      />

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}>
        <Text style={{ color: theme.colors.textMuted }}>Dah ada akaun?</Text>
        <Link
          href="/login"
          style={{ color: theme.colors.primary, fontWeight: "600" }}
        >
          Log masuk
        </Link>
      </View>
    </Screen>
  );
}
