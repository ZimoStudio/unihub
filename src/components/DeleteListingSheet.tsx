import { ConfirmSheet } from "@/components/ConfirmSheet";
import { PriceDisplay } from "@/components/PriceDisplay";
import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

type Preview = { title: string; price: number; image?: string | null };

type Props = {
  visible: boolean;
  onClose: () => void;
  listing: Preview | null;
  onConfirm: () => Promise<void>;
};

export function DeleteListingSheet({
  visible,
  onClose,
  listing,
  onConfirm,
}: Props) {
  // Simpan pratonton terakhir supaya kandungan tak hilang semasa sheet menutup
  const [last, setLast] = useState<Preview | null>(listing);

  if (listing && listing !== last) {
    setLast(listing);
  }

  const preview = listing ?? last;

  return (
    <ConfirmSheet
      visible={visible}
      onClose={onClose}
      title="Delete listing"
      icon="trash-outline"
      heading="Delete this listing?"
      message="This permanently removes the listing and its photos."
      points={[
        "Messages about this item will also be deleted.",
        "This can't be undone. If the item is sold, mark it as sold instead to keep it in your records.",
      ]}
      confirmLabel="Delete listing"
      destructive
      onConfirm={onConfirm}
    >
      {preview && (
        <View style={styles.preview}>
          {preview.image ? (
            <Image
              source={{ uri: preview.image }}
              style={styles.thumb}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty]}>
              <Ionicons
                name="image-outline"
                size={20}
                color={theme.colors.disabled}
              />
            </View>
          )}
          <View style={styles.previewText}>
            <Text style={styles.previewTitle} numberOfLines={2}>
              {preview.title}
            </Text>
            <PriceDisplay value={preview.price} decimals={2} />
          </View>
        </View>
      )}
    </ConfirmSheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  previewText: { flex: 1, gap: 2 },
  previewTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
});
