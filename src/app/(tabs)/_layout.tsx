import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.text,
        tabBarInactiveTintColor: theme.colors.disabled,
        tabBarLabelStyle: { fontFamily: theme.fonts.bodyBold, fontSize: 11 },
        tabBarStyle: {
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" color={String(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubble" color={String(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="sell"
        options={{
          title: "Sell",
          tabBarLabel: () => null,
          tabBarButton: (props) => (
            <View style={styles.sellWrap} pointerEvents="box-none">
              <Pressable
                onPress={props.onPress}
                accessibilityRole="button"
                accessibilityLabel="Sell an item"
                style={({ pressed }) => [
                  styles.sellBtn,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons name="add" size={30} color={theme.colors.white} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" color={String(color)} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  sellWrap: {
    flex: 1,
    alignItems: "center",
  },
  sellBtn: {
    width: 56,
    height: 56,
    borderRadius: 14,
    marginTop: -22,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
    ...theme.shadow.card,
  },
});
