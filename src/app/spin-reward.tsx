import { IconButton } from "@/components/IconButton";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
    claimSpinReward,
    fetchSpinRewardHistory,
    fetchSpinRewardStatus,
    type SpinRewardHistory,
    type SpinType,
} from "@/lib/spin-reward";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";

const WHEEL_SIZE = 280;
const WHEEL_CENTER = WHEEL_SIZE / 2;
const WHEEL_RADIUS = 132;
const SEGMENT_ANGLE = 45;

const REWARDS = [
  { points: 5, color: "#1678E8" },
  { points: 10, color: "#E5A928" },
  { points: 15, color: "#168B72" },
  { points: 20, color: "#7657D8" },
  { points: 30, color: "#D85C79" },
  { points: 50, color: "#1678E8" },
  { points: 100, color: "#D99A25" },
  { points: 0, color: "#43516B" },
];

function polarPoint(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;

  return {
    x: WHEEL_CENTER + Math.cos(radians) * radius,
    y: WHEEL_CENTER + Math.sin(radians) * radius,
  };
}

function getSectorPath(index: number) {
  const startAngle = -90 + index * SEGMENT_ANGLE;
  const endAngle = startAngle + SEGMENT_ANGLE;

  const start = polarPoint(startAngle, WHEEL_RADIUS);
  const end = polarPoint(endAngle, WHEEL_RADIUS);

  return [
    `M ${WHEEL_CENTER} ${WHEEL_CENTER}`,
    `L ${start.x} ${start.y}`,
    `A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 0 1 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function PrizeWheel({
  rotation,
  spinning,
}: {
  rotation: Animated.Value;
  spinning: boolean;
}) {
  const rotate = rotation.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
    extrapolate: "extend",
  });

  return (
    <View style={styles.wheelArea}>
      <View style={styles.pointer}>
        <Ionicons name="caret-down" size={38} color="#F4C64E" />
      </View>

      <View style={styles.wheelOuter}>
        <Animated.View
          style={[styles.wheelRotating, { transform: [{ rotate }] }]}
        >
          <Svg width={WHEEL_SIZE} height={WHEEL_SIZE} viewBox="0 0 280 280">
            <Circle
              cx={WHEEL_CENTER}
              cy={WHEEL_CENTER}
              r={WHEEL_RADIUS + 2}
              fill="#F5E7C7"
            />

            {REWARDS.map((reward, index) => {
              const middleAngle =
                -90 + index * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;

              const labelPosition = polarPoint(middleAngle, 88);

              return (
                <G key={reward.points}>
                  <Path
                    d={getSectorPath(index)}
                    fill={reward.color}
                    stroke="#F5D88B"
                    strokeWidth={2}
                  />

                  <SvgText
                    x={labelPosition.x}
                    y={labelPosition.y - 5}
                    fill="#FFFFFF"
                    fontSize={reward.points === 100 ? 19 : 21}
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {reward.points === 0 ? "0" : reward.points.toString()}
                  </SvgText>

                  <SvgText
                    x={labelPosition.x}
                    y={labelPosition.y + 13}
                    fill="#FFFFFF"
                    fontSize={8}
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {reward.points === 0 ? "TRY AGAIN" : "POINTS"}
                  </SvgText>
                </G>
              );
            })}

            <Circle
              cx={WHEEL_CENTER}
              cy={WHEEL_CENTER}
              r={49}
              fill="#101B30"
              stroke="#F4C64E"
              strokeWidth={4}
            />
          </Svg>
        </Animated.View>

        <View style={styles.wheelCenter}>
          <Ionicons name="star" size={25} color="#F4C64E" />
          <Text style={styles.wheelCenterTitle}>UNIHUB</Text>
          <Text style={styles.wheelCenterSubtitle}>REWARDS</Text>
        </View>
      </View>

      <View style={styles.wheelCaption}>
        <Ionicons name="sparkles" size={15} color="#F4C64E" />
        <Text style={styles.wheelCaptionText}>
          {spinning ? "GOOD LUCK!" : "SPIN TO WIN"}
        </Text>
        <Ionicons name="sparkles" size={15} color="#F4C64E" />
      </View>
    </View>
  );
}

export default function SpinRewardScreen() {
  const router = useRouter();
  const { isReadOnly } = useAuth();

  const [rotation] = useState(() => new Animated.Value(0));
  const currentRotation = useRef(0);

  const [spinType, setSpinType] = useState<SpinType>("daily");
  const [dailyAvailable, setDailyAvailable] = useState(false);
  const [taskSpins, setTaskSpins] = useState(0);
  const [balance, setBalance] = useState(0);
  const [history, setHistory] = useState<SpinRewardHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [lastReward, setLastReward] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [status, records] = await Promise.all([
        fetchSpinRewardStatus(),
        fetchSpinRewardHistory(),
      ]);

      setDailyAvailable(status.daily_available);
      setTaskSpins(status.task_spins_available);
      setBalance(status.buyer_points_balance);
      setHistory(records);
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);

      Promise.all([fetchSpinRewardStatus(), fetchSpinRewardHistory()])
        .then(([status, records]) => {
          if (!active) return;

          setDailyAvailable(status.daily_available);
          setTaskSpins(status.task_spins_available);
          setBalance(status.buyer_points_balance);
          setHistory(records);
        })
        .catch((error) => {
          if (active) toast.error(getAuthErrorMessage(error));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, []),
  );

  const selectedAvailable =
    spinType === "daily" ? dailyAvailable : taskSpins > 0;

  const canSpin = !isReadOnly && !loading && !spinning && selectedAvailable;

  const animateToReward = (rewardPoints: number) => {
    const rewardIndex = REWARDS.findIndex(
      (reward) => reward.points === rewardPoints,
    );

    if (rewardIndex < 0) {
      throw new Error("Unknown spin reward returned by server.");
    }

    // Align the centre of the server-awarded segment with the top pointer.
    const segmentCenter = rewardIndex * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
    const targetAngle = (360 - segmentCenter) % 360;

    const currentAngle = ((currentRotation.current % 360) + 360) % 360;

    const remainingAngle = (targetAngle - currentAngle + 360) % 360;

    // Five full rotations, then land precisely on the awarded segment.
    const finalRotation = currentRotation.current + 360 * 5 + remainingAngle;

    return new Promise<void>((resolve, reject) => {
      Animated.timing(rotation, {
        toValue: finalRotation,
        duration: 4800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) {
          reject(new Error("Spin animation was interrupted."));
          return;
        }

        currentRotation.current = finalRotation;
        resolve();
      });
    });
  };

  const handleSpin = async () => {
    if (!canSpin) return;

    setSpinning(true);
    setLastReward(null);

    try {
      // Supabase remains the only source of the reward result.
      const result = await claimSpinReward(spinType);
      const rewardPoints = Number(result.reward_points);

      await animateToReward(rewardPoints);

      setLastReward(rewardPoints);

      if (rewardPoints > 0) {
        toast.success(`You won ${rewardPoints} Buyer Points!`);
      } else {
        toast.success("No points this time. Try again!");
      }

      await load();
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setSpinning(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />

          <View style={styles.headerInfo}>
            <Text style={styles.title}>Spin Reward</Text>
            <Text style={styles.subtitle}>
              A little spin, a chance to earn more.
            </Text>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <View style={styles.balanceIcon}>
            <Ionicons name="star" size={24} color="#F2C34B" />
          </View>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>YOUR BUYER POINTS</Text>
            <Text style={styles.balanceValue}>
              {loading ? "—" : balance.toLocaleString("en-MY")}
            </Text>
          </View>

          <Pressable
            style={styles.shopLink}
            onPress={() =>
              router.push({
                pathname: "/avatar-reward-shop",
                params: { category: "buyer" },
              })
            }
          >
            <Text style={styles.shopLinkText}>Reward Shop</Text>
            <Ionicons
              name="chevron-forward"
              size={15}
              color={theme.colors.primary}
            />
          </Pressable>
        </View>

        <View style={styles.spinCard}>
          <View style={styles.intro}>
            <View style={styles.eyebrow}>
              <Ionicons name="flash" size={13} color="#F2C34B" />
              <Text style={styles.eyebrowText}>UNIHUB LUCKY SPIN</Text>
            </View>

            <Text style={styles.sectionTitle}>Choose Your Spin</Text>
            <Text style={styles.muted}>
              Pick a spin and see what rewards are waiting for you.
            </Text>
          </View>

          <View style={styles.modeRow}>
            <Pressable
              onPress={() => {
                if (!spinning) {
                  setSpinType("daily");
                  setLastReward(null);
                }
              }}
              style={[
                styles.modeButton,
                spinType === "daily" && styles.modeButtonActive,
              ]}
            >
              <View style={styles.modeIcon}>
                <Ionicons
                  name="sunny"
                  size={19}
                  color={
                    spinType === "daily" ? "#FFFFFF" : theme.colors.textMuted
                  }
                />
              </View>

              <View style={styles.modeTextArea}>
                <Text
                  style={[
                    styles.modeTitle,
                    spinType === "daily" && styles.modeTitleActive,
                  ]}
                >
                  Daily Spin
                </Text>
                <Text style={styles.modeDescription}>1 free spin daily</Text>
                <Text
                  style={[
                    styles.modeCount,
                    dailyAvailable
                      ? styles.availableText
                      : styles.unavailableText,
                  ]}
                >
                  {loading
                    ? "Checking..."
                    : dailyAvailable
                      ? "Available"
                      : "Claimed today"}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!spinning) {
                  setSpinType("task");
                  setLastReward(null);
                }
              }}
              style={[
                styles.modeButton,
                spinType === "task" && styles.modeButtonActive,
              ]}
            >
              <View style={styles.modeIcon}>
                <Ionicons
                  name="trophy"
                  size={19}
                  color={
                    spinType === "task" ? "#FFFFFF" : theme.colors.textMuted
                  }
                />
              </View>

              <View style={styles.modeTextArea}>
                <Text
                  style={[
                    styles.modeTitle,
                    spinType === "task" && styles.modeTitleActive,
                  ]}
                >
                  Task Spin
                </Text>
                <Text style={styles.modeDescription}>Complete COD tasks</Text>
                <Text
                  style={[
                    styles.modeCount,
                    taskSpins > 0
                      ? styles.availableText
                      : styles.unavailableText,
                  ]}
                >
                  {loading
                    ? "Checking..."
                    : `${taskSpins} ${taskSpins === 1 ? "spin" : "spins"} available`}
                </Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.wheelPanel}>
            <Text style={styles.wheelPanelTitle}>THE PRIZE WHEEL</Text>
            <Text style={styles.wheelPanelSubtitle}>
              Let luck decide your next reward
            </Text>

            <PrizeWheel rotation={rotation} spinning={spinning} />

            {lastReward !== null && (
              <View style={styles.resultCard}>
                <View style={styles.resultConfetti}>
                  <Ionicons
                    name={lastReward > 0 ? "gift" : "refresh-circle"}
                    size={31}
                    color={lastReward > 0 ? "#F2C34B" : "#9BAAC1"}
                  />
                  <Ionicons name="sparkles" size={17} color="#F2C34B" />
                </View>

                <View style={styles.resultInfo}>
                  <Text style={styles.resultTitle}>
                    {lastReward > 0
                      ? "Congratulations!"
                      : "Better luck next time"}
                  </Text>
                  <Text style={styles.resultDescription}>
                    {lastReward > 0
                      ? `You received ${lastReward} Buyer Points!`
                      : "No points this time. Come back and spin again."}
                  </Text>
                </View>
              </View>
            )}

            {isReadOnly && (
              <View style={styles.notice}>
                <Ionicons
                  name="lock-closed-outline"
                  size={17}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.muted}>
                  Your account is in read-only mode. You cannot spin or claim
                  rewards.
                </Text>
              </View>
            )}

            <Pressable
              onPress={handleSpin}
              disabled={!canSpin}
              style={[styles.spinButton, !canSpin && styles.spinButtonDisabled]}
            >
              {spinning ? (
                <>
                  <ActivityIndicator color="#17233B" />
                  <Text style={styles.spinButtonText}>SPINNING...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="sync" size={21} color="#17233B" />
                  <Text style={styles.spinButtonText}>
                    {loading
                      ? "LOADING..."
                      : !selectedAvailable
                        ? "NO SPINS AVAILABLE"
                        : "SPIN NOW"}
                  </Text>
                </>
              )}
            </Pressable>

            <Text style={styles.spinHint}>
              {spinType === "daily"
                ? "Your free spin resets every day at 12:00 AM Malaysia time."
                : "Earn one Task Spin for every completed COD transaction."}
            </Text>
          </View>
        </View>

        <View style={styles.prizeCard}>
          <View>
            <Text style={styles.sectionTitle}>Possible Rewards</Text>
            <Text style={styles.muted}>
              Every spin is processed securely by UniHub.
            </Text>
          </View>

          <View style={styles.prizeGrid}>
            {REWARDS.map((reward) => (
              <View
                key={reward.points}
                style={[styles.prizeItem, { borderColor: `${reward.color}45` }]}
              >
                <Ionicons
                  name={reward.points === 0 ? "refresh-circle-outline" : "star"}
                  size={17}
                  color={reward.color}
                />
                <Text style={styles.prizePoints}>{reward.points}</Text>
                <Text style={styles.prizeUnit}>
                  {reward.points === 0 ? "Try Again" : "Points"}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.historyCard}>
          <View style={styles.historyHeader}>
            <View>
              <Text style={styles.sectionTitle}>Spin History</Text>
              <Text style={styles.muted}>Your recent reward activity</Text>
            </View>

            <View style={styles.historyCountBadge}>
              <Text style={styles.historyCount}>{history.length} records</Text>
            </View>
          </View>

          {loading ? (
            <>
              <Skeleton height={58} radius={theme.radius.md} />
              <Skeleton height={58} radius={theme.radius.md} />
            </>
          ) : history.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons
                name="time-outline"
                size={30}
                color={theme.colors.textMuted}
              />
              <Text style={styles.emptyTitle}>No spins yet</Text>
              <Text style={styles.muted}>
                Your completed spins will appear here.
              </Text>
            </View>
          ) : (
            history.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={styles.historyIcon}>
                  <Ionicons
                    name={
                      item.spin_type === "daily"
                        ? "sunny-outline"
                        : "trophy-outline"
                    }
                    size={20}
                    color={theme.colors.primary}
                  />
                </View>

                <View style={styles.historyInfo}>
                  <Text style={styles.historyTitle}>
                    {item.spin_type === "daily" ? "Daily Spin" : "Task Spin"}
                  </Text>
                  <Text style={styles.historyDate}>
                    {formatDate(item.created_at)}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.historyReward,
                    item.reward_points === 0 && styles.zeroReward,
                  ]}
                >
                  {item.reward_points > 0
                    ? `+${item.reward_points} pts`
                    : "Try Again"}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F7F5F0",
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  headerInfo: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  balanceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  balanceIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFF5D9",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceInfo: {
    flex: 1,
    gap: 3,
  },
  balanceLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: theme.colors.textMuted,
    letterSpacing: 0.7,
  },
  balanceValue: {
    fontFamily: theme.fonts.display,
    fontSize: 25,
    color: theme.colors.primary,
  },
  shopLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  shopLinkText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  spinCard: {
    padding: theme.spacing.md,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAE5DA",
    gap: theme.spacing.md,
    overflow: "hidden",
  },
  intro: {
    gap: 6,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  eyebrowText: {
    color: "#F2C34B",
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1.3,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  muted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    lineHeight: 19,
  },
  modeRow: {
    flexDirection: "row",
    gap: 9,
  },
  modeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EAE5DA",
    backgroundColor: "#F7F5F0",
  },

  modeButtonActive: {
    borderColor: "#D6A84F",
    backgroundColor: "#FFF8E8",
  },

  modeIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1EBDD",
  },
  modeTextArea: {
    flex: 1,
    gap: 3,
  },
  modeTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: "#35312B",
  },
  modeTitleActive: {
    color: "#9B741E",
  },
  modeDescription: {
    fontFamily: theme.fonts.body,
    fontSize: 9,
    color: "#89857D",
  },
  modeCount: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
  },
  availableText: {
    color: "#25865E",
  },
  unavailableText: {
    color: "#A39B8F",
  },
  wheelPanel: {
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: "#FFF9EC",
    borderWidth: 1,
    borderColor: "#EAE0CB",
    gap: 7,
  },

  wheelPanelTitle: {
    color: "#302A20",
    fontFamily: theme.fonts.heading,
    fontSize: 15,
    letterSpacing: 1.2,
  },

  wheelPanelSubtitle: {
    color: "#898174",
    fontFamily: theme.fonts.body,
    fontSize: 11,
  },
  wheelArea: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 5,
  },
  pointer: {
    zIndex: 3,
    marginBottom: -16,
    alignItems: "center",
  },
  wheelOuter: {
    width: 298,
    height: 298,
    borderRadius: 149,
    borderWidth: 7,
    borderColor: "#E9BD53",
    backgroundColor: "#FFF9EC",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#E9BD53",
    shadowOpacity: 0.25,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  wheelRotating: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_CENTER,
    overflow: "hidden",
  },
  wheelCenter: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#352D20",
    borderWidth: 4,
    borderColor: "#F4C64E",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  wheelCenterTitle: {
    fontFamily: theme.fonts.display,
    fontSize: 11,
    color: "#FFFFFF",
    letterSpacing: 1,
  },
  wheelCenterSubtitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 7,
    color: "#F4C64E",
    letterSpacing: 1.5,
  },
  wheelCaption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 8,
  },
  wheelCaptionText: {
    fontFamily: theme.fonts.bodyBold,
    color: "#F4D77E",
    fontSize: 11,
    letterSpacing: 2,
  },
  resultCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8D9B5",
    marginTop: 10,
  },

  resultConfetti: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#FFF4D7",
    alignItems: "center",
    justifyContent: "center",
  },
  resultInfo: {
    flex: 1,
    gap: 4,
  },
  resultTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: 15,
    color: "#302A20",
  },
  resultDescription: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    color: "#89857D",
  },
  notice: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F1EEE7",
  },
  spinButton: {
    width: "100%",
    minHeight: 54,
    marginTop: 10,
    borderRadius: 15,
    backgroundColor: "#F2C34B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    shadowColor: "#F2C34B",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  spinButtonDisabled: {
    opacity: 0.45,
  },
  spinButtonText: {
    fontFamily: theme.fonts.display,
    fontSize: 14,
    color: "#17233B",
    letterSpacing: 1,
  },
  spinHint: {
    fontFamily: theme.fonts.body,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    color: "#89857D",
    marginTop: 3,
  },
  prizeCard: {
    padding: theme.spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.md,
  },
  prizeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  prizeItem: {
    width: "23%",
    minHeight: 78,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 13,
    borderWidth: 1,
    backgroundColor: theme.colors.background,
  },
  prizePoints: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  prizeUnit: {
    fontFamily: theme.fonts.body,
    fontSize: 9,
    color: theme.colors.textMuted,
  },
  historyCard: {
    padding: theme.spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.md,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: theme.colors.primarySoft,
  },
  historyCount: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: theme.colors.primary,
  },
  emptyHistory: {
    alignItems: "center",
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  historyIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  historyInfo: {
    flex: 1,
    gap: 3,
  },
  historyTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  historyDate: {
    fontFamily: theme.fonts.body,
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  historyReward: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.success,
  },
  zeroReward: {
    color: theme.colors.textMuted,
  },
});
