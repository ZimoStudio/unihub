import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { Condition, SortKey } from "@/lib/listings";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const SORT_OPTIONS: { value: SortKey; label: string; short: string }[] =
  [
    { value: "newest", label: "Newest first", short: "Sort" },
    { value: "price_asc", label: "Price: low to high", short: "Lowest price" },
    {
      value: "price_desc",
      label: "Price: high to low",
      short: "Highest price",
    },
  ];

export const CONDITION_OPTIONS: { value: Condition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "like_new", label: "Like new" },
  { value: "used", label: "Used" },
];

export function parsePrice(s: string): number | null {
  const t = s.trim();
  const n = Number(t);
  return t !== "" && Number.isFinite(n) && n >= 0 ? n : null;
}

function Footer({
  onApply,
  onReset,
  disabled,
}: {
  onApply: () => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  return (
    <>
      <Button title="Apply" onPress={onApply} disabled={disabled} />
      <Button title="Reset" variant="ghost" onPress={onReset} />
    </>
  );
}

function RadioRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={styles.row}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

function CheckRow({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked && (
          <Ionicons name="checkmark" size={16} color={theme.colors.white} />
        )}
      </View>
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.pill, selected && styles.pillOn]}
    >
      <Text style={[styles.pillText, selected && styles.pillTextOn]}>
        {label}
      </Text>
    </Pressable>
  );
}

type SheetProps = { visible: boolean; onClose: () => void };

export function SortSheet({
  visible,
  onClose,
  value,
  onApply,
}: SheetProps & { value: SortKey; onApply: (v: SortKey) => void }) {
  const [draft, setDraft] = useState<SortKey>(value);
  useEffect(() => {
    if (!visible) return;

    const frame = requestAnimationFrame(() => {
      setDraft(value);
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, value]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Sort by"
      footer={
        <Footer
          onApply={() => {
            onApply(draft);
            onClose();
          }}
          onReset={() => {
            onApply("newest");
            onClose();
          }}
        />
      }
    >
      <View style={styles.list}>
        {SORT_OPTIONS.map((o) => (
          <RadioRow
            key={o.value}
            label={o.label}
            selected={draft === o.value}
            onPress={() => setDraft(o.value)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const QUICK: { label: string; min: string; max: string }[] = [
  { label: "Under RM 20", min: "", max: "20" },
  { label: "RM 20 to 50", min: "20", max: "50" },
  { label: "RM 50 to 100", min: "50", max: "100" },
  { label: "Over RM 100", min: "100", max: "" },
];

export function PriceSheet({
  visible,
  onClose,
  min,
  max,
  onApply,
}: SheetProps & {
  min: string;
  max: string;
  onApply: (min: string, max: string) => void;
}) {
  const [dMin, setDMin] = useState(min);
  const [dMax, setDMax] = useState(max);
  useEffect(() => {
    if (!visible) return;

    const frame = requestAnimationFrame(() => {
      setDMin(min);
      setDMax(max);
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, min, max]);

  const minN = parsePrice(dMin);
  const maxN = parsePrice(dMax);
  const minErr =
    dMin.trim() && minN === null ? "Enter a valid amount" : undefined;
  const maxErr =
    dMax.trim() && maxN === null ? "Enter a valid amount" : undefined;
  const rangeErr =
    minN !== null && maxN !== null && minN > maxN
      ? "Minimum can't be higher than maximum"
      : undefined;
  const invalid = !!(minErr || maxErr || rangeErr);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Price"
      footer={
        <Footer
          disabled={invalid}
          onApply={() => {
            onApply(dMin.trim(), dMax.trim());
            onClose();
          }}
          onReset={() => {
            onApply("", "");
            onClose();
          }}
        />
      }
    >
      <Text style={styles.label}>Select a price range</Text>
      <View style={styles.pills}>
        {QUICK.map((q) => (
          <Pill
            key={q.label}
            label={q.label}
            selected={dMin === q.min && dMax === q.max}
            onPress={() => {
              setDMin(q.min);
              setDMax(q.max);
            }}
          />
        ))}
      </View>
      <View style={styles.rangeRow}>
        <View style={styles.rangeField}>
          <TextField
            label="Minimum"
            prefix="RM"
            placeholder="0"
            keyboardType="decimal-pad"
            value={dMin}
            onChangeText={setDMin}
            error={minErr}
          />
        </View>
        <View style={styles.rangeField}>
          <TextField
            label="Maximum"
            prefix="RM"
            placeholder="Any"
            keyboardType="decimal-pad"
            value={dMax}
            onChangeText={setDMax}
            error={maxErr}
          />
        </View>
      </View>
      {!!rangeErr && <Text style={styles.error}>{rangeErr}</Text>}
    </BottomSheet>
  );
}

export function ConditionSheet({
  visible,
  onClose,
  value,
  onApply,
}: SheetProps & { value: Condition[]; onApply: (v: Condition[]) => void }) {
  const [draft, setDraft] = useState<Condition[]>(value);
  useEffect(() => {
    if (!visible) return;

    const frame = requestAnimationFrame(() => {
      setDraft(value);
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, value]);

  const toggle = (c: Condition) =>
    setDraft((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
    );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Condition"
      footer={
        <Footer
          onApply={() => {
            onApply(draft);
            onClose();
          }}
          onReset={() => {
            onApply([]);
            onClose();
          }}
        />
      }
    >
      <Text style={styles.label}>Condition(s)</Text>
      <View style={styles.list}>
        {CONDITION_OPTIONS.map((o) => (
          <CheckRow
            key={o.value}
            label={o.label}
            checked={draft.includes(o.value)}
            onPress={() => toggle(o.value)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

export function LocationSheet({
  visible,
  onClose,
  value,
  suggestions,
  onApply,
}: SheetProps & {
  value: string;
  suggestions: { location: string; total: number }[];
  onApply: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!visible) return;

    const frame = requestAnimationFrame(() => {
      setDraft(value);
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, value]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Location"
      footer={
        <Footer
          onApply={() => {
            onApply(draft.trim());
            onClose();
          }}
          onReset={() => {
            onApply("");
            onClose();
          }}
        />
      }
    >
      <TextField
        label="Location"
        placeholder="Example: Kolej Kediaman 3"
        value={draft}
        onChangeText={setDraft}
      />
      {suggestions.length > 0 && (
        <>
          <Text style={styles.label}>Popular locations</Text>
          <View style={styles.pills}>
            {suggestions.map((s) => (
              <Pill
                key={s.location}
                label={`${s.location} (${s.total})`}
                selected={
                  draft.trim().toLowerCase() === s.location.toLowerCase()
                }
                onPress={() => setDraft(s.location)}
              />
            ))}
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: theme.spacing.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    minHeight: 52,
  },
  rowText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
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
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.disabled,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  pill: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.full,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  pillOn: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  pillText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  pillTextOn: { color: theme.colors.white },
  rangeRow: { flexDirection: "row", gap: theme.spacing.md },
  rangeField: { flex: 1 },
  error: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.danger,
  },
});
