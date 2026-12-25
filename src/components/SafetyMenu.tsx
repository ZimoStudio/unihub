import { Avatar } from "@/components/Avatar";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ConfirmBody } from "@/components/ConfirmSheet";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { hideConversation } from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  blockUser,
  REPORT_REASONS,
  ReportReason,
  submitReport,
} from "@/lib/safety";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Mode = "menu" | "block" | "report";

type Props = {
  targetUserId: string;
  targetName?: string | null;
  targetAvatarUrl?: string | null;
  listingId?: string | null;
  listingTitle?: string | null;
  conversationId?: string;
  onBlocked: () => void;
  onHidden?: () => void;
};

function Target({
  name,
  avatarUrl,
  context,
}: {
  name: string;
  avatarUrl?: string | null;
  context: string;
}) {
  return (
    <View style={styles.target}>
      <Avatar uri={avatarUrl} name={name} size={44} />
      <View style={styles.targetText}>
        <Text style={styles.targetName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.targetContext} numberOfLines={1}>
          {context}
        </Text>
      </View>
    </View>
  );
}

function Option({
  icon,
  label,
  description,
  destructive,
  onPress,
}: {
  icon: IconName;
  label: string;
  description: string;
  destructive?: boolean;
  onPress: () => void;
}) {
  const color = destructive ? theme.colors.danger : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.option,
        pressed && { backgroundColor: theme.colors.background },
      ]}
    >
      <View
        style={[
          styles.optionIcon,
          {
            backgroundColor: destructive
              ? theme.colors.dangerSoft
              : theme.colors.placeholder,
          },
        ]}
      >
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={styles.optionText}>
        <Text style={[styles.optionLabel, { color }]}>{label}</Text>
        <Text style={styles.optionDesc}>{description}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={theme.colors.disabled}
      />
    </Pressable>
  );
}

export function SafetyMenu({
  targetUserId,
  targetName,
  targetAvatarUrl,
  listingId,
  listingTitle,
  conversationId,
  onBlocked,
  onHidden,
}: Props) {
  const { session } = useAuth();
  const me = session?.user.id;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("menu");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!me || me === targetUserId) return null;

  const name = targetName ?? "this user";
  const context = listingTitle ? `Listing: ${listingTitle}` : "UniHub user";

  const openMenu = () => {
    setMode("menu");
    setReason(null);
    setDetails("");
    setError(null);
    setOpen(true);
  };
  const close = () => {
    if (!busy) setOpen(false);
  };
  const goTo = (next: Mode) => {
    setError(null);
    setMode(next);
  };

  const confirmBlock = async () => {
    setBusy(true);
    setError(null);
    try {
      await blockUser(me, targetUserId);
      toast.success("User blocked");
      setOpen(false);
      onBlocked();
    } catch (e) {
      setError(getAuthErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendReport = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      const result = await submitReport({
        reporterId: me,
        reportedUserId: targetUserId,
        listingId,
        reason,
        details,
      });
      toast.success(
        result === "duplicate"
          ? "You already reported this"
          : "Report sent. Thank you",
      );
      setOpen(false);
    } catch (e) {
      setError(getAuthErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmHideConversation = () => {
    if (!conversationId) return;

    setOpen(false);

    Alert.alert(
      "Hide Conversation",
      "This conversation will be hidden from your inbox. Messages will not be deleted, and the other participant can still see the conversation.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Hide",
          style: "destructive",
          onPress: async () => {
            try {
              await hideConversation(conversationId);
              toast.success("Conversation hidden");
              onHidden?.();
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            }
          },
        },
      ],
    );
  };

  let title = "Options";
  let body;
  let footer;

  if (mode === "menu") {
    body = (
      <>
        <Target name={name} avatarUrl={targetAvatarUrl} context={context} />
        <View style={styles.options}>
          <Option
            icon="flag-outline"
            label={listingId ? "Report this listing" : "Report user"}
            description="Tell us what's wrong. They won't be told that you reported them."
            onPress={() => goTo("report")}
          />
          <Option
            icon="ban-outline"
            label={`Block ${name}`}
            description="Hide each other's listings and messages."
            destructive
            onPress={() => goTo("block")}
          />
          {conversationId && (
            <Option
              icon="eye-off-outline"
              label="Hide Conversation"
              description="Remove this conversation from your inbox. Messages won't be deleted."
              destructive
              onPress={confirmHideConversation}
            />
          )}
        </View>
      </>
    );
  } else if (mode === "block") {
    title = "Block user";
    body = (
      <ConfirmBody
        icon="ban-outline"
        heading={`Block ${name}?`}
        message="They won't be notified that you blocked them."
        points={[
          "You won't see each other's listings.",
          "You can't message each other, and existing chats are hidden.",
          "You can unblock anytime in Settings, then Blocked users.",
        ]}
      />
    );
    footer = (
      <>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button
          title={`Block ${name}`}
          variant="destructive"
          loading={busy}
          onPress={confirmBlock}
        />
        <Button
          title="Back"
          variant="ghost"
          disabled={busy}
          onPress={() => goTo("menu")}
        />
      </>
    );
  } else {
    title = listingId ? "Report listing" : "Report user";
    body = (
      <>
        <Target name={name} avatarUrl={targetAvatarUrl} context={context} />
        <Text style={styles.label}>Why are you reporting this?</Text>
        <View style={styles.reasons}>
          {REPORT_REASONS.map((r) => {
            const selected = reason === r.value;
            return (
              <Pressable
                key={r.value}
                onPress={() => setReason(r.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.reason, selected && styles.reasonSelected]}
              >
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{r.label}</Text>
                  <Text style={styles.optionDesc}>{r.description}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.detailsHead}>
          <Text style={styles.label}>Details (optional)</Text>
          <Text style={styles.count}>{details.length}/500</Text>
        </View>
        <TextInput
          value={details}
          onChangeText={setDetails}
          placeholder="Add anything that helps us review this"
          placeholderTextColor={theme.colors.disabled}
          style={styles.input}
          multiline
          maxLength={500}
        />
      </>
    );
    footer = (
      <>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button
          title="Submit report"
          disabled={!reason}
          loading={busy}
          onPress={sendReport}
        />
        <Button
          title="Cancel"
          variant="ghost"
          disabled={busy}
          onPress={close}
        />
      </>
    );
  }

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
      <BottomSheet visible={open} onClose={close} title={title} footer={footer}>
        {body}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  target: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
  },
  targetText: { flex: 1, gap: 2 },
  targetName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  targetContext: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  options: {
    overflow: "hidden",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  optionText: { flex: 1, gap: 2 },
  optionLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  optionDesc: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.textMuted,
  },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  reasons: { gap: theme.spacing.sm },
  reason: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  reasonSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: theme.radius.full,
    borderWidth: 2,
    borderColor: theme.colors.disabled,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: theme.colors.primary },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
  },
  detailsHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  input: {
    minHeight: 88,
    maxHeight: 140,
    padding: theme.spacing.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
    textAlignVertical: "top",
  },
  error: {
    textAlign: "center",
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.danger,
  },
});
