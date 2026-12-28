import { Image, StyleSheet } from "react-native";

export function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <Image
      source={require("../../assets/images/icon.png")}
      style={[styles.logo, { width: size, height: size }]}
      resizeMode="contain"
      accessibilityLabel="UniHub"
    />
  );
}

const styles = StyleSheet.create({
  logo: {
    resizeMode: "contain",
  },
});
