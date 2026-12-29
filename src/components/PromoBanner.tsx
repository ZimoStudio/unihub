import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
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

export type BannerSlide = {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
};

const bannerImages: Record<string, string> = {
  sell: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=700&q=85",
  verify:
    "https://images.unsplash.com/photo-1560298803-1d998f6b5249?auto=format&fit=crop&w=700&q=85",
  chat: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=700&q=85",
};

const bannerColors: Record<string, string> = {
  sell: "#EAF2FC",
  verify: "#EDF3FA",
  chat: "#EEF1F7",
};

export function PromoBanner({ slides }: { slides: BannerSlide[] }) {
  const { width } = useWindowDimensions();
  const bannerWidth = width - theme.spacing.lg * 2;
  const step = bannerWidth + theme.spacing.md;

  const listRef = useRef<FlatList<BannerSlide>>(null);
  const indexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      indexRef.current = 0;
      setActiveIndex(0);
      listRef.current?.scrollToOffset({
        offset: 0,
        animated: false,
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      const next = (indexRef.current + 1) % slides.length;

      indexRef.current = next;
      setActiveIndex(next);

      listRef.current?.scrollToOffset({
        offset: next * step,
        animated: true,
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [slides.length, step]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / step);
    const safeIndex = Math.max(0, Math.min(next, slides.length - 1));

    indexRef.current = safeIndex;
    setActiveIndex(safeIndex);
  };

  if (!slides.length) return null;

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        data={slides}
        horizontal
        pagingEnabled={false}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={styles.list}
        onMomentumScrollEnd={handleScrollEnd}
        renderItem={({ item }) => {
          const image = bannerImages[item.id] ?? bannerImages.sell;

          return (
            <View
              style={[
                styles.banner,
                {
                  width: bannerWidth,
                  backgroundColor: bannerColors[item.id] ?? "#EAF2FC",
                },
              ]}
            >
              <View style={styles.content}>
                <Text style={styles.eyebrow}>UNIHUB PICKS</Text>

                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>

                <Text style={styles.subtitle} numberOfLines={2}>
                  {item.subtitle}
                </Text>

                <Pressable
                  onPress={item.onPress}
                  style={styles.button}
                  accessibilityRole="button"
                >
                  <Text style={styles.buttonText}>{item.cta}</Text>
                  <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.imageContainer}>
                <Image
                  source={{ uri: image }}
                  style={styles.image}
                  contentFit="cover"
                  transition={250}
                  cachePolicy="memory-disk"
                />
              </View>
            </View>
          );
        }}
      />

      {slides.length > 1 && (
        <View style={styles.pagination}>
          {slides.map((slide, index) => (
            <View
              key={slide.id}
              style={[styles.dot, activeIndex === index && styles.activeDot]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: -theme.spacing.sm,
    gap: 10,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  banner: {
    minHeight: 145,
    height: 145,
    borderRadius: 19,
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    overflow: "hidden",
  },
  content: {
    flex: 1,
    paddingRight: 8,
    gap: 5,
    zIndex: 1,
  },
  eyebrow: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 1,
    color: theme.colors.primary,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: 18,
    lineHeight: 22,
    color: "#202B3A",
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    lineHeight: 15,
    color: "#647184",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginTop: 3,
  },
  buttonText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#FFFFFF",
  },
  imageContainer: {
    width: "39%",
    height: 115,
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: "#DCE5F0",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: "#C9D0DA",
  },
  activeDot: {
    width: 18,
    backgroundColor: theme.colors.primary,
  },
});
