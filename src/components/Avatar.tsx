import { theme } from "@/constants/appTheme";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

type Props = { uri?: string | null; name?: string | null; size?: number };

export function Avatar({ uri, name, size = 40 }: Props) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.box, box]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={box}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.42 }]}>
          {(name ?? "?").charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initial: { fontFamily: theme.fonts.heading, color: theme.colors.primaryDark },
});
