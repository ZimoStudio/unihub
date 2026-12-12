import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { useUnreadCount } from "@/hooks/use-unread-count";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ComponentProps } from "react";
import { ColorValue, Pressable, StyleSheet, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

const tabIcon =
  (active: IconName, inactive: IconName) =>
  ({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) => (
    <Ionicons
      name={focused ? active : inactive}
      color={String(color)}
      size={size}
    />
  );

export default function TabsLayout() {
  const { session } = useAuth();
  const unread = useUnreadCount(session?.user.id);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.disabled,
        tabBarLabelStyle: {
          fontFamily: theme.fonts.bodyBold,
          fontSize: theme.font.xs,
        },
        tabBarStyle: {
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
          backgroundColor: theme.colors.surface,
          borderTopWidth: theme.border.width,
          borderTopColor: theme.colors.border,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home", "home-outline") }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarIcon: tabIcon("chatbubble", "chatbubble-outline"),
          tabBarBadge: unread > 0 ? (unread > 9 ? "9+" : unread) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.colors.primary,
            color: theme.colors.white,
            fontFamily: theme.fonts.bodyBold,
            fontSize: 11,
          },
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
          tabBarIcon: tabIcon("person", "person-outline"),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  sellWrap: { flex: 1, alignItems: "center" },
  sellBtn: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.full,
    marginTop: -22,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...theme.shadow.raised,
  },
});
