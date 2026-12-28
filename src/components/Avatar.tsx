import { theme } from "@/constants/appTheme";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

type Props = {
  uri?: string | null;
  name?: string | null;
  size?: number;
  borderUri?: string | null;
  borderColor?: string;
  borderWidth?: number;
};

export function Avatar({
  uri,
  name,
  size = 40,
  borderUri,
  borderColor,
  borderWidth = 2,
}: Props) {
  const box = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };

  return (
    <View style={[styles.wrapper, box]}>
      <View
        style={[
          styles.avatar,
          box,
          borderColor
            ? {
                borderWidth,
                borderColor,
              }
            : undefined,
        ]}
      >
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

      {borderUri && (
        <Image
          source={{ uri: borderUri }}
          style={styles.borderOverlay}
          contentFit="contain"
          pointerEvents="none"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initial: {
    fontFamily: theme.fonts.heading,
    color: theme.colors.primaryDark,
  },
  borderOverlay: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    zIndex: 1,
  },
});
