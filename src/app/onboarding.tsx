import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { theme } from "@/constants/appTheme";
import { useOnboarding } from "@/context/OnboardingContext";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useRef, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Slide = { id: string; icon: IconName; title: string; description: string };

const SLIDES: Slide[] = [
  {
    id: "1",
    icon: "swap-horizontal",
    title: "Buy and sell with fellow students",
    description:
      "Textbooks, electronics, hostel essentials. All from people on your campus.",
  },
  {
    id: "2",
    icon: "shield-checkmark",
    title: "Know who you are dealing with",
    description:
      "Verified students get a Student badge on their profile and listings.",
  },
  {
    id: "3",
    icon: "camera",
    title: "List your first item in a minute",
    description: "Take a photo, set a price, done. It is free.",
  },
];

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const { completeOnboarding } = useOnboarding();
  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const onNext = () => {
    if (isLast) completeOnboarding();
    else listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Logo size={26} />
        {!isLast && (
          <Button
            title="Skip"
            variant="ghost"
            size="sm"
            onPress={() => completeOnboarding()}
          />
        )}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.illustration}>
              <Ionicons
                name={item.icon}
                size={72}
                color={theme.colors.primary}
              />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <View
              key={s.id}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
        <Button title={isLast ? "Get started" : "Next"} onPress={onNext} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  topBar: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.xl,
  },
  slide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  illustration: {
    width: 168,
    height: 168,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.primarySoft,
  },
  title: {
    textAlign: "center",
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    lineHeight: 34,
    color: theme.colors.text,
  },
  description: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 24,
    color: theme.colors.textMuted,
  },
  footer: { padding: theme.spacing.xl, gap: theme.spacing.xl },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: theme.spacing.sm,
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
