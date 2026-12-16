import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import {
    FlatList,
    NativeScrollEvent,
    NativeSyntheticEvent,
    Pressable,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type BannerSlide = {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  icon: IconName;
  onPress: () => void;
};

export function PromoBanner({ slides }: { slides: BannerSlide[] }) {
  const { width } = useWindowDimensions();
  const bannerWidth = width - theme.spacing.lg * 2;
  const step = bannerWidth + theme.spacing.md;
  const [index, setIndex] = useState(0);
  const active = Math.min(index, slides.length - 1);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.round(e.nativeEvent.contentOffset.x / step));

  return (
    <View style={styles.wrap}>
      <FlatList
        data={slides}
        horizontal
        keyExtractor={(s) => s.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        contentContainerStyle={styles.list}
        onMomentumScrollEnd={onEnd}
        renderItem={({ item }) => (
          <View style={[styles.banner, { width: bannerWidth }]}>
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                {item.subtitle}
              </Text>
              <Pressable
                onPress={item.onPress}
                accessibilityRole="button"
                style={styles.cta}
              >
                <Text style={styles.ctaText}>{item.cta}</Text>
              </Pressable>
            </View>
            <View style={styles.art}>
              <Ionicons name={item.icon} size={44} color={theme.colors.white} />
            </View>
          </View>
        )}
      />

      {slides.length > 1 && (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={s.id}
              style={[styles.dot, i === active && styles.dotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Meluas ke tepi skrin; senarai sendiri memberi padding 16
  wrap: { marginHorizontal: -theme.spacing.sm, gap: theme.spacing.md },
  list: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.md },
  banner: {
    height: 172,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.primary,
  },
  text: { flex: 1, gap: theme.spacing.xs },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    lineHeight: 24,
    color: theme.colors.white,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.white,
    opacity: 0.9,
  },
  cta: {
    alignSelf: "flex-start",
    marginTop: theme.spacing.sm,
    height: 36,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: "center",
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.white,
  },
  ctaText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  art: {
    width: 88,
    height: 88,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primaryDark,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: theme.spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.disabled,
    opacity: 0.5,
  },
  dotActive: { width: 24, backgroundColor: theme.colors.primary, opacity: 1 },
});
