import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onPress?: () => void;
};

export function SearchBar({
  value,
  onChangeText,
  placeholder = "Search items",
  onSubmit,
  onPress,
}: Props) {
  const content = (
    <View style={styles.box}>
      <Ionicons name="search-outline" size={21} color="#8792A2" />

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA3B1"
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search items"
        editable={!onPress}
        pointerEvents={onPress ? "none" : "auto"}
        onSubmitEditing={onSubmit}
      />

      {!!value && !onPress && (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close-circle" size={20} color="#9AA3B1" />
        </Pressable>
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={placeholder}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    height: 52,
    paddingHorizontal: 17,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#EDF0F4",
    backgroundColor: "#FFFFFF",
    shadowColor: "#26364A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.045,
    shadowRadius: 8,
    elevation: 1,
  },
  input: {
    flex: 1,
    height: "100%",
    fontFamily: theme.fonts.body,
    fontSize: 14,
    color: theme.colors.text,
  },
});
