import { AuthFooter } from "@/components/AuthFooter";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { signIn } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { loginSchema, LoginValues } from "@/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";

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
      <View style={styles.container}>
        {/* Logo */}
        <View style={styles.logo}>
          <View style={styles.logoIcon}>
            <Ionicons name="bag-handle" size={23} color="#FFFFFF" />
          </View>
          <Text style={styles.logoText}>UniHub</Text>
        </View>

        {/* Welcome */}
        <View style={styles.welcome}>
          <Text style={styles.title}>
            Welcome back<Text style={styles.titleAccent}>.</Text>
          </Text>
          <Text style={styles.subtitle}>
            Log in to your campus marketplace.
          </Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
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

          <Link href="/forgot-password" style={styles.forgot}>
            Forgot password?
          </Link>

          <Button
            title="Log in"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
          />
        </View>

        {/* Sign up */}
        <View style={styles.footer}>
          <AuthFooter
            prompt="Don't have an account?"
            label="Sign up"
            href="/register"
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

  logo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  logoIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontFamily: theme.fonts.display,
    fontSize: 23,
    color: theme.colors.text,
    letterSpacing: -0.7,
  },

  welcome: {
    gap: 9,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: 36,
    lineHeight: 43,
    letterSpacing: -1.2,
    color: theme.colors.text,
  },
  titleAccent: {
    color: theme.colors.primary,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: theme.colors.textMuted,
  },

  form: {
    gap: 20,
  },
  forgot: {
    alignSelf: "flex-end",
    marginTop: -7,
    fontFamily: theme.fonts.bodyBold,
    fontSize: 13,
    color: theme.colors.primary,
  },

  footer: {
    alignItems: "center",
    marginTop: 4,
  },
});
