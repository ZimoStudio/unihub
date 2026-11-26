import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { theme } from "@/constants/appTheme";
import { useOnboarding } from "@/context/OnboardingContext";
import { useRef, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

type Slide = { id: string; no: string; title: string; description: string };

const SLIDES: Slide[] = [
  {
    id: "1",
    no: "01",
    title: "Buy and sell with fellow students.",
    description:
      "Textbooks, electronics, hostel essentials. All from people on your campus.",
  },
  {
    id: "2",
    no: "02",
    title: "Know who you are dealing with.",
    description:
      "Verified students get a STUDENT label on their profile and listings.",
  },
  {
    id: "3",
    no: "03",
    title: "List your first item in a minute.",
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
          <Pressable onPress={() => completeOnboarding()} hitSlop={12}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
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
            <Text style={styles.no}>{item.no}</Text>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.bars}>
          {SLIDES.map((s, i) => (
            <View
              key={s.id}
              style={[styles.bar, i <= index && styles.barActive]}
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
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.xl,
  },
  skip: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.textMuted,
    fontSize: theme.font.md,
  },
  slide: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  no: {
    fontFamily: theme.fonts.display,
    fontSize: 120,
    lineHeight: 120,
    letterSpacing: -4,
    color: theme.colors.primary,
    includeFontPadding: false,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
    color: theme.colors.text,
  },
  description: {
    fontFamily: theme.fonts.body,
    fontSize: 17,
    lineHeight: 25,
    color: theme.colors.textMuted,
  },
  footer: { padding: theme.spacing.xl, gap: theme.spacing.xl },
  bars: { flexDirection: "row", gap: 6 },
  bar: { flex: 1, height: 3, backgroundColor: theme.colors.border },
  barActive: { backgroundColor: theme.colors.text },
});
