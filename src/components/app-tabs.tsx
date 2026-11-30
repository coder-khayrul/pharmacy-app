import { Tabs } from "expo-router";

import { AppIcon } from "@/components/app-icon";
import { AppPalette } from "@/constants/theme";

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AppPalette.emeraldDark,
        tabBarInactiveTintColor: AppPalette.muted,
        tabBarStyle: {
          backgroundColor: AppPalette.white,
          borderTopColor: AppPalette.border,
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
