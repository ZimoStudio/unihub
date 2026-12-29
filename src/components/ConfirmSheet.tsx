import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type BodyProps = {
  icon: IconName;
  heading: string;
  message?: string;
  points?: string[];
  tone?: "danger" | "primary";
  children?: ReactNode;
};

export function ConfirmBody({
  icon,
  heading,
  message,
  points,
  tone = "danger",
  children,
}: BodyProps) {
  const danger = tone === "danger";
  return (
    <View style={styles.body}>
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: danger
              ? theme.colors.dangerSoft
              : theme.colors.primarySoft,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={28}
          color={danger ? theme.colors.danger : theme.colors.primary}
        />
      </View>
      <Text style={styles.heading}>{heading}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {children}
      {!!points?.length && (
        <View style={styles.points}>
          {points.map((p) => (
            <View key={p} style={styles.point}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={theme.colors.textMuted}
              />
              <Text style={styles.pointText}>{p}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

type Props = BodyProps & {
  visible: boolean;
  onClose: () => void;
  title: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
};

export function ConfirmSheet({
  visible,
  onClose,
  title,
  confirmLabel,
  destructive,
  onConfirm,
  ...body
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(getAuthErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title={title}
      footer={
        <>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button
            title={confirmLabel}
            variant={destructive ? "destructive" : "primary"}
            loading={busy}
            onPress={run}
          />
          <Button
            title="Cancel"
            variant="ghost"
            disabled={busy}
            onPress={handleClose}
          />
        </>
      }
    >
      <ConfirmBody {...body} tone={destructive ? "danger" : "primary"} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: "center", gap: theme.spacing.md },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    textAlign: "center",
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  message: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 24,
    color: theme.colors.textMuted,
  },
  points: {
    alignSelf: "stretch",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
  },
  point: { flexDirection: "row", gap: theme.spacing.sm },
  pointText: {
    flex: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.textMuted,
  },
  error: {
    textAlign: "center",
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.danger,
  },
});
