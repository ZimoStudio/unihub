import { ReportModal } from "@/components/ReportModal";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { blockUser } from "@/lib/safety";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Pressable, StyleSheet } from "react-native";

type Props = {
  targetUserId: string;
  targetName?: string | null;
  listingId?: string | null;
  onBlocked: () => void;
};

export function SafetyMenu({
  targetUserId,
  targetName,
  listingId,
  onBlocked,
}: Props) {
  const { session } = useAuth();
  const me = session?.user.id;
  const [reportOpen, setReportOpen] = useState(false);

  if (!me || me === targetUserId) return null;

  const name = targetName ?? "this user";

  const confirmBlock = () =>
    Alert.alert(
      `Block ${name}?`,
      "You won't see each other's listings or be able to message each other. You can unblock later from Profile.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block",
          style: "destructive",
          onPress: async () => {
            try {
              await blockUser(me, targetUserId);
              toast.success("User blocked");
              onBlocked();
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            }
          },
        },
      ],
    );

  const openMenu = () =>
    Alert.alert(targetName ?? "User", undefined, [
      { text: "Report", onPress: () => setReportOpen(true) },
      { text: "Block", style: "destructive", onPress: confirmBlock },
      { text: "Cancel", style: "cancel" },
    ]);

  return (
    <>
      <Pressable
        onPress={openMenu}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="More options"
      >
        <Ionicons
          name="ellipsis-horizontal"
          size={22}
          color={theme.colors.text}
        />
      </Pressable>
      <ReportModal
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        reporterId={me}
        reportedUserId={targetUserId}
        listingId={listingId}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dots: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 24,
    color: theme.colors.text,
    paddingHorizontal: 4,
  },
});
