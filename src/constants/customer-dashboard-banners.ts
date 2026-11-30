import type { ImageSourcePropType } from "react-native";

import type { AppIconName } from "@/components/app-icon";

export type CustomerDashboardBanner = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  actionLabel: string;
  href: "/shop" | "/customer-orders" | "/customer-wishlist";
  backgroundColor: string;
  artworkIcon: AppIconName;
  imageSource?: ImageSourcePropType;
};

// Edit this list to add, remove, or update slides. Set imageSource to a bundled or remote banner image when available.
export const customerDashboardBanners: CustomerDashboardBanner[] = [
  {
    id: "medicine-care",
    eyebrow: "STAY HEALTHY",
    title: "Medicines with care",
    description: "Find trusted essentials for your everyday health.",
    actionLabel: "Shop now",
    href: "/shop",
    backgroundColor: "#087457",
    artworkIcon: "Pill",
  },
  {
    id: "easy-ordering",
    eyebrow: "EASY ORDERING",
    title: "Your next order, simplified",
    description: "Browse medicines and place your order in a few taps.",
    actionLabel: "Browse medicines",
    href: "/shop",
    backgroundColor: "#0E9D77",
    artworkIcon: "ShoppingCart",
  },
  {
    id: "saved-favourites",
    eyebrow: "YOUR SAVED LIST",
    title: "Your favourites, in one place",
    description: "Keep your most-loved medicines close at hand.",
    actionLabel: "View wishlist",
    href: "/customer-wishlist",
    backgroundColor: "#07685C",
    artworkIcon: "Heart",
  },
];
