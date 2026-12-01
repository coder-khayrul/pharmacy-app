import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { AppIcon } from "@/components/app-icon";
import { AppPalette as palette } from "@/constants/theme";
import { getShopMedicines, type ShopMedicine } from "@/lib/api";

const createIntentId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function HomeScreen() {
  const { width } = useWindowDimensions();
  const [medicines, setMedicines] = useState<ShopMedicine[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const compact = width < 380;

  useEffect(() => {
    let active = true;
    void getShopMedicines()
      .then((items) => {
        if (active) setMedicines(items);
      })
      .catch((error: unknown) => {
        if (active) {
          setCategoriesError(error instanceof Error ? error.message : "Unable to load medicine categories.");
        }
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => [...new Set(medicines
    .map((medicine) => {
      const value = medicine.category ?? medicine.type;
      return typeof value === "string" && value.trim() ? value.trim() : "";
    })
    .filter(Boolean))].slice(0, 8), [medicines]);

  const openShop = (category?: string) => {
    router.push({
      pathname: "/shop",
      params: category ? { category } : {},
    });
  };
  const openCart = () => {
    router.push({
      pathname: "/shop",
      params: { guestAction: "cart", guestIntentId: createIntentId() },
    } as never);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.page}>
          <View style={styles.header}>
            <View style={styles.brandLockup}>
              <View style={styles.brandIcon}>
                <AppIcon name="HeartPulse" size={24} color={palette.white} />
              </View>
              <View>
                <Text style={styles.brandName}>PharmaCare</Text>
                <Text style={styles.brandTagline}>Your Health, Our Priority</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open cart"
                onPress={openCart}
                style={styles.headerCart}
              >
                <AppIcon name="ShoppingCart" size={22} color={palette.emeraldDark} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/login")}
                style={styles.loginButton}
              >
                <Text style={styles.loginButtonText}>Login</Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.hero, compact && styles.heroCompact]}>
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>SMART PHARMACY SOLUTION</Text>
              <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]}>
                Your Trusted Online <Text style={styles.heroHighlight}>Pharmacy</Text>
              </Text>
              <Text style={styles.heroDescription}>
                Order medicines easily, safely and conveniently.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => openShop()}
                style={styles.heroButton}
              >
                <Text style={styles.heroButtonText}>Browse Medicines</Text>
                <AppIcon name="ArrowRight" size={16} color={palette.white} />
              </Pressable>
            </View>
            <View style={styles.heroArtwork}>
              <View style={styles.heroGlow} />
              <View style={styles.bottleCap} />
              <View style={styles.bottle}>
                <View style={styles.bottleLabel}>
                  <AppIcon name="Plus" size={39} color={palette.white} />
                </View>
              </View>
              <View style={styles.heroPillOne} />
              <View style={styles.heroPillTwo} />
              <AppIcon name="HeartPulse" size={35} color="#63c994" />
            </View>
          </View>

          <View style={styles.sectionHeading}>
            <View style={styles.headingMark} />
            <Text style={styles.sectionTitle}>Browse by category</Text>
            <Pressable accessibilityRole="button" onPress={() => openShop()} style={styles.exploreLink}>
              <Text style={styles.exploreText}>Explore All</Text>
              <AppIcon name="ArrowRight" size={15} color={palette.emerald} />
            </Pressable>
          </View>
          {categoriesLoading ? (
            <ActivityIndicator style={styles.categoryLoading} color={palette.emerald} />
          ) : categories.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryList}
            >
              {categories.map((category) => (
                <Pressable
                  key={category}
                  accessibilityRole="button"
                  onPress={() => openShop(category)}
                  style={styles.categoryChip}
                >
                  <AppIcon name="Pill" size={15} color={palette.emeraldDark} />
                  <Text numberOfLines={1} style={styles.categoryText}>{category}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View>
              {categoriesError ? <Text style={styles.categoriesError}>{categoriesError}</Text> : null}
              <Pressable accessibilityRole="button" onPress={() => openShop()} style={styles.categoryFallback}>
                <Text style={styles.categoryFallbackText}>Browse all medicines</Text>
                <AppIcon name="ArrowRight" size={15} color={palette.emeraldDark} />
              </Pressable>
            </View>
          )}

          <View style={styles.sectionHeading}>
            <View style={styles.headingMark} />
            <Text style={styles.sectionTitle}>Our Services</Text>
            <Pressable accessibilityRole="button" onPress={() => openShop()} style={styles.exploreLink}>
              <Text style={styles.exploreText}>Explore All</Text>
              <AppIcon name="ArrowRight" size={15} color={palette.emerald} />
            </Pressable>
          </View>
          <View style={styles.serviceGrid}>
            <ServiceCard icon="Pill" title="Browse Medicines" subtitle="Find your medicines" onPress={() => openShop()} />
            <ServiceCard icon="ShoppingCart" title="Easy Ordering" subtitle="Order in a few taps" onPress={() => openShop()} />
            <ServiceCard icon="ShieldCheck" title="Secure Payment" subtitle="Pay safely and securely" onPress={() => openShop()} />
            <ServiceCard icon="Package" title="Fast Delivery" subtitle="Get medicines delivered" onPress={() => openShop()} />
          </View>

          <View style={styles.healthBanner}>
            <View style={styles.healthCopy}>
              <Text style={styles.healthPill}>BETTER HEALTH, HAPPIER YOU</Text>
              <Text style={styles.healthTitle}>Take Care of Your Health</Text>
              <Text style={styles.healthSubtitle}>with <Text style={styles.healthBrand}>PharmaCare</Text></Text>
              <Pressable accessibilityRole="button" onPress={() => openShop()} style={styles.healthButton}>
                <Text style={styles.healthButtonText}>Shop Now</Text>
                <AppIcon name="ArrowRight" size={14} color={palette.white} />
              </Pressable>
            </View>
            <View style={styles.healthArtwork}>
              <AppIcon name="HeartPulse" size={68} color={palette.emerald} />
              <View style={styles.healthLeaf} />
            </View>
          </View>

          <View style={styles.signupBanner}>
            <View style={styles.signupIcon}>
              <AppIcon name="UserRound" size={24} color={palette.emerald} />
            </View>
            <View style={styles.signupCopy}>
              <Text style={styles.signupTitle}>Create Your Account</Text>
              <Text style={styles.signupSubtitle}>Track your orders and manage your health easily.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/signup")}
              style={styles.signupButton}
            >
              <Text style={styles.signupButtonText}>Sign Up Free</Text>
              <AppIcon name="ArrowRight" size={14} color={palette.white} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomNav}>
        <BottomNavItem icon="Home" label="Home" selected onPress={() => router.replace("/")} />
        <BottomNavItem icon="Pill" label="Medicine" onPress={() => openShop()} />
        <BottomNavItem icon="ShoppingCart" label="Cart" onPress={openCart} />
        <BottomNavItem icon="UserRound" label="Login" onPress={() => router.push("/login")} />
      </View>
    </SafeAreaView>
  );
}

function ServiceCard({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: "Pill" | "ShoppingCart" | "ShieldCheck" | "Package";
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.serviceCard}>
      <View style={styles.serviceIcon}>
        <AppIcon name={icon} size={23} color={palette.emerald} />
      </View>
      <View style={styles.serviceCopy}>
        <Text style={styles.serviceTitle}>{title}</Text>
        <Text style={styles.serviceSubtitle}>{subtitle}</Text>
      </View>
      <View style={styles.serviceArrow}>
        <AppIcon name="ChevronRight" size={17} color={palette.emeraldDark} />
      </View>
    </Pressable>
  );
}

function BottomNavItem({
  icon,
  label,
  selected = false,
  onPress,
}: {
  icon: "Home" | "Pill" | "ShoppingCart" | "UserRound";
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.bottomNavItem}>
      <AppIcon name={icon} size={21} color={selected ? palette.emerald : palette.muted} />
      <Text style={[styles.bottomNavLabel, selected && styles.bottomNavLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function GuestHomeScreen() {
  return <HomeScreen />;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fbfdfc",
  },
  scrollContent: {
    paddingBottom: 16,
  },
  page: {
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    paddingHorizontal: 20,
  },
  header: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  brandIcon: {
    width: 43,
    height: 43,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: palette.emerald,
  },
  brandName: {
    color: palette.emeraldDark,
    fontSize: 19,
    fontWeight: "800",
  },
  brandTagline: {
    marginTop: 1,
    color: palette.muted,
    fontSize: 9,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerCart: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  loginButton: {
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
    backgroundColor: "#e5f7ef",
  },
  loginButtonText: {
    color: palette.emeraldDark,
    fontSize: 11,
    fontWeight: "800",
  },
  hero: {
    minHeight: 234,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: "#dff7ed",
  },
  heroCompact: {
    minHeight: 250,
    paddingHorizontal: 15,
  },
  heroCopy: {
    flex: 1.15,
    zIndex: 1,
  },
  heroEyebrow: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
    backgroundColor: "#b9ebd5",
  },
  heroTitle: {
    marginTop: 12,
    color: "#0b3e34",
    fontSize: 28,
    lineHeight: 33,
    fontWeight: "900",
  },
  heroTitleCompact: {
    fontSize: 23,
    lineHeight: 28,
  },
  heroHighlight: {
    color: palette.emerald,
  },
  heroDescription: {
    maxWidth: 225,
    marginTop: 8,
    color: "#526c68",
    fontSize: 12,
    lineHeight: 18,
  },
  heroButton: {
    minHeight: 42,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    borderRadius: 13,
    paddingHorizontal: 15,
    backgroundColor: palette.emerald,
  },
  heroButtonText: {
    color: palette.white,
    fontSize: 11,
    fontWeight: "800",
  },
  heroArtwork: {
    width: "39%",
    minWidth: 105,
    height: 190,
    alignItems: "center",
    justifyContent: "center",
  },
  heroGlow: {
    position: "absolute",
    width: 185,
    height: 185,
    borderRadius: 100,
    backgroundColor: "rgba(255,255,255,0.42)",
  },
  bottle: {
    width: 92,
    height: 122,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#d7f0e5",
    borderRadius: 23,
    backgroundColor: "#f7fffb",
    shadowColor: "#11855e",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.17,
    shadowRadius: 10,
    elevation: 3,
  },
  bottleCap: {
    width: 60,
    height: 16,
    marginBottom: -3,
    borderRadius: 7,
    backgroundColor: palette.emerald,
  },
  bottleLabel: {
    width: "100%",
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.emerald,
  },
  heroPillOne: {
    position: "absolute",
    width: 48,
    height: 20,
    bottom: 19,
    left: 3,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#c5eadd",
    transform: [{ rotate: "-35deg" }],
  },
  heroPillTwo: {
    position: "absolute",
    width: 39,
    height: 18,
    right: 2,
    bottom: 38,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "#9bdcc1",
    transform: [{ rotate: "28deg" }],
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 22,
    marginBottom: 11,
  },
  headingMark: {
    width: 4,
    height: 22,
    borderRadius: 3,
    backgroundColor: palette.emerald,
  },
  sectionTitle: {
    flex: 1,
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  exploreLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
  },
  exploreText: {
    color: palette.emerald,
    fontSize: 10,
    fontWeight: "800",
  },
  categoryLoading: {
    alignSelf: "flex-start",
    margin: 10,
  },
  categoryList: {
    gap: 8,
    paddingBottom: 3,
  },
  categoryChip: {
    maxWidth: 180,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "#dcece4",
    borderRadius: 13,
    paddingHorizontal: 12,
    backgroundColor: palette.white,
  },
  categoryText: {
    color: palette.text,
    fontSize: 10,
    fontWeight: "700",
  },
  categoryFallback: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#dcece4",
    borderRadius: 13,
    paddingHorizontal: 13,
    backgroundColor: palette.white,
  },
  categoryFallbackText: {
    color: palette.emeraldDark,
    fontSize: 11,
    fontWeight: "700",
  },
  categoriesError: {
    marginBottom: 7,
    color: palette.muted,
    fontSize: 10,
  },
  serviceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  serviceCard: {
    width: "48%",
    minHeight: 78,
    flexGrow: 1,
    flexBasis: "45%",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: "#e3ece8",
    borderRadius: 17,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: palette.white,
  },
  serviceIcon: {
    width: 47,
    height: 47,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: "#e5f8ef",
  },
  serviceCopy: {
    flex: 1,
    minWidth: 0,
  },
  serviceTitle: {
    color: palette.text,
    fontSize: 10,
    fontWeight: "800",
  },
  serviceSubtitle: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 9,
    lineHeight: 13,
  },
  serviceArrow: {
    width: 27,
    height: 27,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#edf8f3",
  },
  healthBanner: {
    minHeight: 147,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    marginTop: 17,
    borderRadius: 22,
    padding: 16,
    backgroundColor: "#d9f6e8",
  },
  healthCopy: {
    flex: 1,
    zIndex: 1,
  },
  healthPill: {
    alignSelf: "flex-start",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    color: palette.white,
    fontSize: 8,
    fontWeight: "800",
    backgroundColor: "#078461",
  },
  healthTitle: {
    marginTop: 8,
    color: "#0b493d",
    fontSize: 18,
    fontWeight: "900",
  },
  healthSubtitle: {
    color: "#55736d",
    fontSize: 12,
  },
  healthBrand: {
    color: palette.emerald,
    fontWeight: "800",
  },
  healthButton: {
    minHeight: 34,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    borderRadius: 11,
    paddingHorizontal: 11,
    backgroundColor: palette.emerald,
  },
  healthButtonText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  healthArtwork: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  healthLeaf: {
    position: "absolute",
    width: 15,
    height: 37,
    right: 0,
    top: 5,
    borderRadius: 15,
    backgroundColor: "#76d699",
    transform: [{ rotate: "35deg" }],
  },
  signupBanner: {
    minHeight: 85,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#e6f7f0",
  },
  signupIcon: {
    width: 47,
    height: 47,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 25,
    backgroundColor: "#d1f2e3",
  },
  signupCopy: {
    flex: 1,
  },
  signupTitle: {
    color: palette.text,
    fontSize: 11,
    fontWeight: "800",
  },
  signupSubtitle: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 9,
    lineHeight: 13,
  },
  signupButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: palette.emerald,
  },
  signupButtonText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  bottomNav: {
    minHeight: 61,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#e7eeeb",
    backgroundColor: palette.white,
  },
  bottomNavItem: {
    minWidth: 62,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  bottomNavLabel: {
    color: palette.muted,
    fontSize: 9,
    fontWeight: "600",
  },
  bottomNavLabelSelected: {
    color: palette.emerald,
    fontWeight: "800",
  },
});
