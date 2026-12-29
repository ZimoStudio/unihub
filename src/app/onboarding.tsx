import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { theme } from "@/constants/appTheme";
import { useOnboarding } from "@/context/OnboardingContext";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useRef, useState } from "react";
import {
  Animated,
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

type Slide = {
  id: string;
  icon: IconName;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
};

const SLIDES: Slide[] = [
  {
    id: "1",
    icon: "bag-handle",
    eyebrow: "CAMPUS MARKETPLACE",
    title: "Everything you need, closer to you.",
    description:
      "Discover textbooks, gadgets and everyday essentials from students around your campus.",
    accent: "#DCEBFF",
  },
  {
    id: "2",
    icon: "shield-checkmark",
    eyebrow: "A COMMUNITY YOU CAN TRUST",
    title: "Trade with confidence.",
    description:
      "Connect with fellow students. Verified student profiles help make every interaction more reassuring.",
    accent: "#E5E0FF",
  },
  {
    id: "3",
    icon: "camera",
    eyebrow: "YOUR SELLING JOURNEY STARTS HERE",
    title: "Turn your items into opportunities.",
    description:
      "Take a photo, set your price and publish your listing. Selling on UniHub is free.",
    accent: "#FFE9D8",
  },
];

export default function Onboarding() {
  const { width, height } = useWindowDimensions();
  const { completeOnboarding } = useOnboarding();

  const listRef = useRef<FlatList<Slide>>(null);
  const [animation] = useState(() => new Animated.Value(1));

  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const visualHeight = Math.min(340, Math.max(220, height * 0.37));

  useEffect(() => {
    animation.setValue(0);

    Animated.spring(animation, {
      toValue: 1,
      friction: 7,
      tension: 55,
      useNativeDriver: true,
    }).start();
  }, [index, animation]);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);

    setIndex(Math.max(0, Math.min(nextIndex, SLIDES.length - 1)));
  };

  const onNext = () => {
    if (isLast) {
      completeOnboarding();
      return;
    }

    listRef.current?.scrollToIndex({
      index: index + 1,
      animated: true,
    });
  };

  const renderVisual = (slideIndex: number) => {
    if (slideIndex === 0) {
      return (
        <View style={styles.artwork}>
          <View style={[styles.blob, styles.blobMarketplace]} />

          <View style={styles.artCircle}>
            <Ionicons name="bag-handle" size={76} color="#3478E5" />
          </View>

          <View style={[styles.productCard, styles.bookCard]}>
            <View style={[styles.productIcon, { backgroundColor: "#E5EDFF" }]}>
              <Ionicons name="book" size={25} color="#477CE0" />
            </View>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>Study essentials</Text>
              <Text style={styles.productSub}>Books & notes</Text>
            </View>
          </View>

          <View style={[styles.productCard, styles.gadgetCard]}>
            <View style={[styles.productIcon, { backgroundColor: "#FFF0DF" }]}>
              <Ionicons name="headset" size={25} color="#E89B45" />
            </View>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>Tech & gadgets</Text>
              <Text style={styles.productSub}>Find great deals</Text>
            </View>
          </View>

          <View style={styles.marketBadge}>
            <Ionicons name="pricetag" size={16} color="#FFFFFF" />
            <Text style={styles.marketBadgeText}>Great deals</Text>
          </View>

          <View style={styles.sparkleOne}>
            <Ionicons name="sparkles" size={23} color="#E8A744" />
          </View>

          <View style={styles.sparkleTwo} />
        </View>
      );
    }

    if (slideIndex === 1) {
      return (
        <View style={styles.artwork}>
          <View style={[styles.blob, styles.blobTrust]} />

          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={39} color="#FFFFFF" />
            </View>

            <View style={styles.profileText}>
              <Text style={styles.profileName}>Student profile</Text>
              <Text style={styles.profileSub}>Campus community</Text>
            </View>

            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark" size={15} color="#FFFFFF" />
            </View>

            <View style={styles.profileDivider} />

            <View style={styles.profileStat}>
              <Ionicons name="shield-checkmark" size={19} color="#795BE8" />
              <Text style={styles.profileStatText}>Student verified</Text>
            </View>
          </View>

          <View style={styles.trustShield}>
            <Ionicons name="shield-checkmark" size={76} color="#795BE8" />
            <View style={styles.shieldCheck}>
              <Ionicons name="checkmark" size={19} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.trustPill}>
            <Ionicons name="people" size={17} color="#795BE8" />
            <Text style={styles.trustPillText}>Built for students</Text>
          </View>

          <View style={styles.trustSparkle}>
            <Ionicons name="sparkles" size={23} color="#B49BF9" />
          </View>
        </View>
      );
    }

    return (
      <View style={styles.artwork}>
        <View style={[styles.blob, styles.blobSelling]} />

        <View style={styles.phone}>
          <View style={styles.phoneHeader}>
            <View style={styles.phoneDot} />
            <Text style={styles.phoneTitle}>New listing</Text>
            <Ionicons name="ellipsis-horizontal" size={18} color="#8490A2" />
          </View>

          <View style={styles.uploadArea}>
            <View style={styles.uploadIcon}>
              <Ionicons name="camera" size={37} color="#E69A57" />
            </View>
            <Text style={styles.uploadTitle}>Add product photo</Text>
            <Text style={styles.uploadSub}>Make it stand out</Text>
          </View>

          <View style={styles.inputLine}>
            <Text style={styles.inputLabel}>Item name</Text>
            <View style={styles.fakeInput} />
          </View>

          <View style={styles.inputLine}>
            <Text style={styles.inputLabel}>Your price</Text>
            <View style={styles.fakeInputShort} />
          </View>

          <View style={styles.publishButton}>
            <Text style={styles.publishText}>Publish listing</Text>
            <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.sellBadge}>
          <Ionicons name="checkmark-circle" size={19} color="#FFFFFF" />
          <Text style={styles.sellBadgeText}>Ready to sell!</Text>
        </View>

        <View style={styles.sellPrice}>
          <Ionicons name="pricetag" size={17} color="#E69A57" />
          <Text style={styles.sellPriceText}>Your price</Text>
        </View>

        <View style={styles.sellSparkle}>
          <Ionicons name="sparkles" size={23} color="#E69A57" />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Logo size={29} />

        {!isLast ? (
          <Button
            title="Skip"
            variant="ghost"
            size="sm"
            onPress={completeOnboarding}
          />
        ) : (
          <View style={styles.topLabel}>
            <Ionicons name="sparkles" size={14} color={theme.colors.primary} />
            <Text style={styles.topLabelText}>WELCOME TO UNIHUB</Text>
          </View>
        )}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        renderItem={({ item, index: slideIndex }) => (
          <View style={[styles.slide, { width }]}>
            <Animated.View
              style={[
                styles.visualArea,
                {
                  height: visualHeight,
                  opacity: animation,
                  transform: [
                    {
                      translateY: animation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [22, 0],
                      }),
                    },
                    {
                      scale: animation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.94, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderVisual(slideIndex)}
            </Animated.View>

            <View style={styles.textArea}>
              <Text style={styles.eyebrow}>{item.eyebrow}</Text>

              <Text style={styles.title}>{item.title}</Text>

              <Text style={styles.description}>{item.description}</Text>
            </View>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.progressRow}>
          <View style={styles.dots}>
            {SLIDES.map((slide, i) => (
              <View
                key={slide.id}
                style={[styles.dot, i === index && styles.dotActive]}
              />
            ))}
          </View>

          <Text style={styles.stepText}>
            {String(index + 1).padStart(2, "0")} / 03
          </Text>
        </View>

        <Button title={isLast ? "Get started" : "Continue"} onPress={onNext} />

        <Text style={styles.footerCaption}>
          Your campus. Your community. Your UniHub.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F8FAFF",
  },
  topBar: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.xl,
  },
  topLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  topLabelText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: theme.colors.primary,
  },
  slide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: 10,
  },
  visualArea: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  artwork: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  blob: {
    position: "absolute",
    width: 245,
    height: 245,
    borderRadius: 125,
  },
  blobMarketplace: {
    backgroundColor: "#E5EFFF",
  },
  blobTrust: {
    backgroundColor: "#EDE9FF",
    width: 250,
    height: 250,
  },
  blobSelling: {
    backgroundColor: "#FFF0E3",
    width: 250,
    height: 250,
  },
  artCircle: {
    width: 132,
    height: 132,
    borderRadius: 38,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-8deg" }],
    borderWidth: 1,
    borderColor: "#E7EDFA",
    shadowColor: "#477CE0",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
  productCard: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    shadowColor: "#253D65",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 5,
  },
  bookCard: {
    left: 0,
    top: "20%",
    transform: [{ rotate: "-5deg" }],
  },
  gadgetCard: {
    right: 0,
    bottom: "17%",
    transform: [{ rotate: "5deg" }],
  },
  productIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: {
    gap: 3,
  },
  productName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#26364F",
  },
  productSub: {
    fontFamily: theme.fonts.body,
    fontSize: 9,
    color: "#8995A8",
  },
  marketBadge: {
    position: "absolute",
    right: "5%",
    top: "15%",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#3478E5",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
    transform: [{ rotate: "5deg" }],
  },
  marketBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#FFFFFF",
  },
  sparkleOne: {
    position: "absolute",
    left: "9%",
    bottom: "18%",
  },
  sparkleTwo: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#F3C56C",
    right: "15%",
    bottom: "9%",
  },
  profileCard: {
    width: "79%",
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    padding: 19,
    shadowColor: "#6049A9",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.11,
    shadowRadius: 20,
    elevation: 7,
    transform: [{ rotate: "-4deg" }],
  },
  avatar: {
    width: 57,
    height: 57,
    borderRadius: 19,
    backgroundColor: "#A18AEF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },
  profileText: {
    gap: 4,
  },
  profileName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 14,
    color: "#29344C",
  },
  profileSub: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    color: "#929AAD",
  },
  verifiedBadge: {
    position: "absolute",
    top: 35,
    right: 21,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: "#32B889",
    alignItems: "center",
    justifyContent: "center",
  },
  profileDivider: {
    height: 1,
    backgroundColor: "#F0EDF9",
    marginVertical: 15,
  },
  profileStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  profileStatText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: "#7155CE",
  },
  trustShield: {
    position: "absolute",
    right: "4%",
    bottom: "13%",
    width: 91,
    height: 91,
    borderRadius: 27,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6049A9",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.12,
    shadowRadius: 13,
    elevation: 6,
    transform: [{ rotate: "8deg" }],
  },
  shieldCheck: {
    position: "absolute",
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: "#32B889",
    alignItems: "center",
    justifyContent: "center",
    right: 7,
    top: 7,
  },
  trustPill: {
    position: "absolute",
    left: "2%",
    bottom: "12%",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 10,
    shadowColor: "#6049A9",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  trustPillText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#7155CE",
  },
  trustSparkle: {
    position: "absolute",
    top: "12%",
    right: "12%",
  },
  phone: {
    width: 205,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 15,
    borderWidth: 1,
    borderColor: "#F1E6DA",
    shadowColor: "#C47C43",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 7,
  },
  phoneHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  phoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F0B47D",
  },
  phoneTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: "#374054",
  },
  uploadArea: {
    height: 112,
    backgroundColor: "#FFF7EF",
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#F8E7D6",
    borderStyle: "dashed",
    gap: 4,
  },
  uploadIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#FFE8D1",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  uploadTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#67503B",
  },
  uploadSub: {
    fontFamily: theme.fonts.body,
    fontSize: 9,
    color: "#A28D79",
  },
  inputLine: {
    marginTop: 11,
    gap: 5,
  },
  inputLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
    color: "#7C8798",
  },
  fakeInput: {
    height: 9,
    width: "85%",
    borderRadius: 5,
    backgroundColor: "#F0F2F6",
  },
  fakeInputShort: {
    height: 9,
    width: "52%",
    borderRadius: 5,
    backgroundColor: "#F0F2F6",
  },
  publishButton: {
    marginTop: 15,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#E99B59",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  publishText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#FFFFFF",
  },
  sellBadge: {
    position: "absolute",
    top: "13%",
    right: "1%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 17,
    backgroundColor: "#32B889",
    shadowColor: "#267D60",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.13,
    shadowRadius: 10,
    elevation: 5,
    transform: [{ rotate: "5deg" }],
  },
  sellBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#FFFFFF",
  },
  sellPrice: {
    position: "absolute",
    bottom: "12%",
    left: "1%",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    shadowColor: "#C47C43",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.09,
    shadowRadius: 10,
    elevation: 4,
    transform: [{ rotate: "-5deg" }],
  },
  sellPriceText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#795638",
  },
  sellSparkle: {
    position: "absolute",
    top: "12%",
    left: "8%",
  },
  textArea: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
  eyebrow: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: theme.colors.primary,
    textAlign: "center",
  },
  title: {
    maxWidth: 330,
    textAlign: "center",
    fontFamily: theme.fonts.display,
    fontSize: 29,
    lineHeight: 37,
    color: theme.colors.text,
  },
  description: {
    maxWidth: 315,
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 23,
    color: theme.colors.textMuted,
  },
  footer: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: 12,
    paddingBottom: 18,
    gap: 18,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.disabled,
    opacity: 0.5,
  },
  dotActive: {
    width: 25,
    backgroundColor: theme.colors.primary,
    opacity: 1,
  },
  stepText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: theme.colors.textMuted,
    letterSpacing: 1,
  },
  footerCaption: {
    fontFamily: theme.fonts.body,
    fontSize: 10,
    textAlign: "center",
    color: theme.colors.textMuted,
  },
});
