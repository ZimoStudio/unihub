import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
};

export function SearchBar({
  value,
  onChangeText,
  placeholder = "Search items",
  onSubmit,
}: Props) {
  return (
    <View style={styles.box}>
      <Ionicons
        name="search-outline"
        size={20}
        color={theme.colors.textMuted}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.disabled}
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search items"
        onSubmitEditing={onSubmit}
      />
      {!!value && (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons
            name="close-circle"
            size={20}
            color={theme.colors.disabled}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    height: 48,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  input: {
    flex: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
});
