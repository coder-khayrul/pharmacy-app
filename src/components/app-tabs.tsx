import { Tabs } from "expo-router";

import { AppIcon } from "@/components/app-icon";

const colors = {
  active: "#087457",
  inactive: "#668179",
  background: "#ffffff",
  border: "#e0eee8",
};

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.inactive,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <AppIcon name="Home" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size }) => <AppIcon name="Compass" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
