import { Button } from "@/components/Button";
import { theme } from "@/constants/appTheme";
import { useOnboarding } from "@/context/OnboardingContext";
import { Ionicons } from "@expo/vector-icons";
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

type Slide = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
};

const SLIDES: Slide[] = [
  {
    id: "1",
    icon: "storefront-outline",
    title: "Jual & beli dalam kampus",
    description:
      "Cari buku, barang elektronik dan keperluan hostel dari pelajar universiti lain dengan mudah.",
  },
  {
    id: "2",
    icon: "shield-checkmark-outline",
    title: "Komuniti yang dipercayai",
    description:
      "Pelajar yang disahkan mendapat badge di profil, supaya kau tahu siapa yang kau berurusan.",
  },
  {
    id: "3",
    icon: "rocket-outline",
    title: "Jom mulakan",
    description:
      "Daftar akaun percuma dan senaraikan barang pertama kau dalam beberapa minit.",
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
    if (isLast) {
      completeOnboarding(); // RootGuard akan hantar ke login
    } else {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        {!isLast && (
          <Pressable onPress={() => completeOnboarding()} hitSlop={12}>
            <Text style={styles.skip}>Langkau</Text>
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
            <View style={styles.iconCircle}>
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
        <Button title={isLast ? "Mulakan" : "Seterusnya"} onPress={onNext} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  topBar: {
    height: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl,
  },
  skip: {
    color: theme.colors.textMuted,
    fontSize: theme.font.md,
    fontWeight: "600",
  },
  slide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.lg,
  },
  title: {
    fontSize: theme.font.xl,
    fontWeight: "700",
    color: theme.colors.text,
    textAlign: "center",
  },
  description: {
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
    textAlign: "center",
    lineHeight: 24,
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
    backgroundColor: theme.colors.border,
  },
  dotActive: { width: 24, backgroundColor: theme.colors.primary },
});
