import { Button } from "@/components/Button";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import { REPORT_REASONS, ReportReason, submitReport } from "@/lib/safety";
import { toast } from "@/lib/toast";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
  reporterId: string;
  reportedUserId: string;
  listingId?: string | null;
};

export function ReportModal({
  visible,
  onClose,
  reporterId,
  reportedUserId,
  listingId,
}: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const close = () => {
    setReason(null);
    setDetails("");
    onClose();
  };

  const submit = async () => {
    if (!reason) return;
    setSending(true);
    try {
      const result = await submitReport({
        reporterId,
        reportedUserId,
        listingId,
        reason,
        details,
      });
      toast.success(
        result === "duplicate"
          ? "You already reported this"
          : "Report sent. Thank you",
      );
      close();
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <Text style={styles.title}>Report</Text>

          {REPORT_REASONS.map((r) => {
            const selected = reason === r.value;
            return (
              <Pressable
                key={r.value}
                style={styles.row}
                onPress={() => setReason(r.value)}
              >
                <View style={[styles.radio, selected && styles.radioOn]} />
                <Text style={styles.rowText}>{r.label}</Text>
              </Pressable>
            );
          })}

          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Details (optional)"
            placeholderTextColor={theme.colors.disabled}
            style={styles.input}
            multiline
            maxLength={500}
          />

          <Button
            title="Send report"
            onPress={submit}
            loading={sending}
            disabled={!reason}
          />
          <Pressable onPress={close} hitSlop={8} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: theme.colors.background,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: 6,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: theme.border.width,
    borderColor: theme.colors.text,
  },
  radioOn: { backgroundColor: theme.colors.text },
  rowText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  input: {
    minHeight: 70,
    maxHeight: 120,
    padding: theme.spacing.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    textAlignVertical: "top",
  },
  cancel: { alignItems: "center", paddingVertical: 6 },
  cancelText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
});
