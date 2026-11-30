import { router, type Href } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { RoleGuard } from "@/components/role-guard";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { useCart } from "@/context/cart-context";
import { AppPalette as palette } from "@/constants/theme";
import { customerDashboardBanners } from "@/constants/customer-dashboard-banners";
import { auth } from "@/Firebase/firebase.init";
import { clearAuthToken, requestPasswordReset, type UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];
type Panel = "menu" | "settings" | null;

function getInitials(name: string, email: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return email.slice(0, 1).toUpperCase() || "C";
}

function CustomerDashboard() {
  const user = auth.currentUser;
  const { cart } = useCart();
  const { width: windowWidth } = useWindowDimensions();
  const bannerWidth = Math.max(0, Math.min(windowWidth, 1120) - 48);
  const bannerScrollRef = useRef<ScrollView>(null);
  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const name = user?.displayName?.trim() || "";
  const email = user?.email || "";
  const firstName = name.split(/\s+/)[0] || "there";
  const [panel, setPanel] = useState<Panel>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const quickLinks: { label: string; icon: AppIconName; onPress: () => void }[] = [
    { label: "Browse medicines", icon: "Pill", onPress: () => router.push("/shop") },
    { label: "My orders", icon: "ShoppingBag", onPress: () => router.push("/customer-orders") },
    { label: "My wishlist", icon: "Heart", onPress: () => router.push("/customer-wishlist") },
    { label: "My profile", icon: "UserRound", onPress: () => router.push("/profile" as Href) },
  ];

  const closePanel = () => {
    setPanel(null);
    setMessage("");
    setMessageIsError(false);
  };

  const logOut = async () => {
    setIsLoggingOut(true);
    setMessage("");
    try {
      await clearAuthToken();
      router.replace("/login");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to log out. Please try again.");
      setMessageIsError(true);
      setPanel(null);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const sendPasswordReset = async () => {
    if (!email) {
      setMessage("This account does not have an email address for password recovery.");
      setMessageIsError(true);
      return;
    }

    setIsSendingReset(true);
    setMessage("");
    try {
      await requestPasswordReset(email);
      setMessage("Password reset link sent. Check your email.");
      setMessageIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send a password reset email.");
      setMessageIsError(true);
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          <View style={styles.header}>
            <View style={styles.brandLockup}>
              <View style={styles.brandIcon}>
                <AppIcon name="HeartPulse" size={23} color={palette.white} />
              </View>
              <View>
                <Text style={styles.brand}>PharmaCare</Text>
                <Text style={styles.caption}>Your health, our priority</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open customer menu"
              accessibilityState={{ expanded: panel === "menu" }}
              onPress={() => setPanel("menu")}
              style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}
            >
              <View style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitials(name, email)}</Text>
                </View>
                <View style={styles.onlineDot} />
              </View>
              <AppIcon name="ChevronDown" size={16} color={palette.muted} />
            </Pressable>
          </View>

          {message ? (
            <View style={[styles.notice, messageIsError && styles.errorNotice]}>
              <Text style={[styles.noticeText, messageIsError && styles.errorText]}>
                {message}
              </Text>
            </View>
          ) : null}

          <View style={styles.content}>
            <View style={styles.welcomeCard}>
              <View style={styles.welcomeCopy}>
                <Text style={styles.eyebrow}>WELCOME BACK</Text>
                <Text style={styles.title}>Hello, {firstName}!</Text>
                <Text style={styles.subtitle}>
                  Manage your account and explore your medicines.
                </Text>
              </View>
              <View style={styles.welcomeArtwork}>
                <View style={styles.welcomeArtworkCircle}>
                  <AppIcon name="HeartPulse" size={43} color={palette.emeraldDark} />
                </View>
                <View style={styles.welcomeArtworkPill}>
                  <AppIcon name="Plus" size={14} color={palette.white} />
                </View>
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.sectionHeadingTitle}>
                <View style={styles.sectionHeadingIcon}>
                  <AppIcon name="Compass" size={18} color={palette.emeraldDark} />
                </View>
                <Text style={styles.sectionTitle}>Quick access</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/shop")}
                style={styles.seeAllButton}
              >
                <Text style={styles.seeAllText}>See all</Text>
                <AppIcon name="ArrowRight" size={15} color={palette.emeraldDark} />
              </Pressable>
            </View>
            <View style={styles.actionGrid}>
              {quickLinks.map((item) => (
                <QuickAccessCard
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  onPress={item.onPress}
                />
              ))}
            </View>

            <View style={styles.bannerSection}>
              <ScrollView
                ref={bannerScrollRef}
                horizontal
                nestedScrollEnabled
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={styles.bannerScroller}
                onMomentumScrollEnd={(event) => {
                  if (bannerWidth > 0) {
                    setActiveBannerIndex(
                      Math.round(event.nativeEvent.contentOffset.x / bannerWidth),
                    );
                  }
                }}
              >
                {customerDashboardBanners.map((banner) => (
                  <Pressable
                    key={banner.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${banner.title}. ${banner.actionLabel}`}
                    onPress={() => router.push(banner.href)}
                    style={({ pressed }) => [
                      styles.bannerCard,
                      { width: bannerWidth, backgroundColor: banner.backgroundColor },
                      pressed && styles.pressed,
                    ]}
                  >
                    {banner.imageSource ? (
                      <>
                        <Image
                          source={banner.imageSource}
                          resizeMode="cover"
                          style={styles.bannerImage}
                        />
                        <View style={styles.bannerImageScrim} />
                      </>
                    ) : null}
                    <View style={styles.bannerCopy}>
                      <Text style={styles.bannerEyebrow}>{banner.eyebrow}</Text>
                      <Text style={styles.bannerTitle}>{banner.title}</Text>
                      <Text numberOfLines={2} style={styles.bannerDescription}>
                        {banner.description}
                      </Text>
                      <View style={styles.bannerAction}>
                        <Text style={styles.bannerActionText}>{banner.actionLabel}</Text>
                        <AppIcon name="ArrowRight" size={14} color={palette.emeraldDark} />
                      </View>
                    </View>
                    {!banner.imageSource ? (
                      <View style={styles.bannerArtwork}>
                        <View style={styles.bannerArtworkGlow} />
                        <AppIcon
                          name={banner.artworkIcon}
                          size={61}
                          color="rgba(255,255,255,0.92)"
                          strokeWidth={1.6}
                        />
                        <View style={styles.bannerArtworkPlus}>
                          <AppIcon name="Plus" size={13} color={banner.backgroundColor} />
                        </View>
                      </View>
                    ) : null}
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.bannerDots}>
                {customerDashboardBanners.map((banner, index) => (
                  <Pressable
                    key={banner.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Show banner ${index + 1}`}
                    accessibilityState={{ selected: activeBannerIndex === index }}
                    onPress={() => {
                      setActiveBannerIndex(index);
                      bannerScrollRef.current?.scrollTo({
                        x: index * bannerWidth,
                        animated: true,
                      });
                    }}
                    style={[
                      styles.bannerDot,
                      activeBannerIndex === index && styles.bannerDotActive,
                    ]}
                  />
                ))}
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.sectionHeadingTitle}>
                <View style={styles.sectionHeadingIcon}>
                  <AppIcon name="UserRound" size={18} color={palette.emeraldDark} />
                </View>
                <Text style={styles.sectionTitle}>Account overview</Text>
              </View>
            </View>
            <View style={styles.overviewGrid}>
              <OverviewCard
                label="Orders"
                icon="ShoppingBag"
                onPress={() => router.push("/customer-orders")}
              />
              <OverviewCard
                label="Wishlist"
                icon="Heart"
                onPress={() => router.push("/customer-wishlist")}
              />
              <OverviewCard
                label="Account security"
                icon="ShieldCheck"
                onPress={() => setPanel("settings")}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/profile" as Href)}
              style={({ pressed }) => [styles.supportCard, pressed && styles.pressed]}
            >
              <View style={styles.supportIcon}>
                <AppIcon name="CircleHelp" size={27} color={palette.emeraldDark} />
              </View>
              <View style={styles.supportCopy}>
                <Text style={styles.supportTitle}>Contact support</Text>
                <Text numberOfLines={2} style={styles.supportDescription}>
                  Need help? Our support team is here for you.
                </Text>
              </View>
              <AppIcon name="ChevronRight" size={18} color={palette.emeraldDark} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomNav}>
        <DashboardTab
          label="Home"
          icon="Home"
          selected
          onPress={() => router.replace("/customer-dashboard")}
        />
        <DashboardTab
          label="Medicine"
          icon="Pill"
          onPress={() => router.push("/shop")}
        />
        <DashboardTab
          label="Cart"
          icon="ShoppingCart"
          badge={cartCount}
          onPress={() => router.push("/checkout")}
        />
        <DashboardTab
          label="Orders"
          icon="ClipboardList"
          onPress={() => router.push("/customer-orders")}
        />
        <DashboardTab
          label="Profile"
          icon="UserRound"
          onPress={() => router.push("/profile" as Href)}
        />
      </View>

      <Modal
        transparent
        visible={panel !== null}
        animationType="fade"
        onRequestClose={closePanel}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={closePanel}
            style={styles.modalBackdrop}
          />
          {panel === "menu" ? (
            <View style={styles.menu}>
              <View style={styles.menuIdentity}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitials(name, email)}</Text>
                </View>
                <View style={styles.menuIdentityCopy}>
                  <Text style={styles.menuName} numberOfLines={1}>{name || "Customer"}</Text>
                  <Text style={styles.menuEmail} numberOfLines={1}>{email}</Text>
                </View>
              </View>
              <View style={styles.menuDivider} />
              <MenuItem
                label="Shop medicines"
                icon="Search"
                onPress={() => {
                  setPanel(null);
                  router.push("/shop");
                }}
              />
              <MenuItem
                label="Order history"
                icon="ClipboardList"
                onPress={() => {
                  setPanel(null);
                  router.push("/customer-orders");
                }}
              />
              <MenuItem
                label="Wishlist products"
                icon="Heart"
                onPress={() => {
                  setPanel(null);
                  router.push("/customer-wishlist");
                }}
              />
              <MenuItem label="My profile" icon="UserRound" onPress={() => {
                setPanel(null);
                router.push("/profile" as Href);
              }} />
              <MenuItem label="Settings" icon="Settings" onPress={() => setPanel("settings")} />
              <View style={styles.menuDivider} />
              <Pressable
                accessibilityRole="button"
                disabled={isLoggingOut}
                onPress={() => void logOut()}
                style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color={palette.red} />
                ) : (
                  <View style={styles.menuIconWrap}>
                    <AppIcon name="LogOut" size={16} color={palette.red} />
                  </View>
                )}
                <Text style={styles.logoutLabel}>
                  {isLoggingOut ? "Logging out..." : "Log out"}
                </Text>
              </Pressable>
            </View>
          ) : panel === "settings" ? (
            <View style={styles.dialog}>
              <DialogHeader title="Settings" onClose={closePanel} />
              <Text style={styles.settingsSection}>ACCOUNT SECURITY</Text>
              <Text style={styles.settingsTitle}>Reset your password</Text>
              <Text style={styles.settingsCopy}>
                We&apos;ll email a secure password reset link to {email || "your account email"}.
              </Text>
              {message ? (
                <Text style={[styles.settingsMessage, messageIsError && styles.errorText]}>
                  {message}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                disabled={isSendingReset}
                onPress={() => void sendPasswordReset()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || isSendingReset) && styles.buttonMuted,
                ]}
              >
                {isSendingReset ? (
                  <ActivityIndicator color={palette.white} />
                ) : (
                  <Text style={styles.primaryButtonText}>Send password reset link</Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DashboardTab({
  label,
  icon,
  selected = false,
  badge = 0,
  onPress,
}: {
  label: string;
  icon: AppIconName;
  selected?: boolean;
  badge?: number;
  onPress: () => void;
}) {
  const color = selected ? palette.emeraldDark : palette.muted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.bottomNavItem, pressed && styles.pressed]}
    >
      {selected ? <View style={styles.bottomNavIndicator} /> : null}
      <View style={styles.bottomNavIcon}>
        <AppIcon name={icon} size={20} color={color} />
        {badge > 0 ? (
          <View style={styles.bottomNavBadge}>
            <Text style={styles.bottomNavBadgeText}>{badge > 99 ? "99+" : badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.bottomNavLabel, selected && styles.bottomNavLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

function QuickAccessCard({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: AppIconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>
        <AppIcon name={icon} size={21} color={palette.emeraldDark} />
      </View>
      <Text numberOfLines={2} style={styles.actionTitle}>{label}</Text>
      <AppIcon name="ChevronRight" size={16} color={palette.emeraldDark} />
    </Pressable>
  );
}

function OverviewCard({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: AppIconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.overviewCard, pressed && styles.pressed]}
    >
      <AppIcon name={icon} size={25} color={palette.emeraldDark} />
      <Text numberOfLines={2} style={styles.overviewLabel}>{label}</Text>
    </Pressable>
  );
}

function MenuItem({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: AppIconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
    >
      <View style={styles.menuIconWrap}>
        <AppIcon name={icon} size={17} color={palette.emeraldDark} />
      </View>
      <Text style={styles.menuItemLabel}>{label}</Text>
      <AppIcon name="ChevronRight" size={16} color={palette.muted} />
    </Pressable>
  );
}

function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.dialogHeader}>
      <Text style={styles.dialogTitle}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={styles.closeButton}
      >
        <AppIcon name="X" size={17} color={palette.muted} />
      </Pressable>
    </View>
  );
}

export default function CustomerDashboardScreen() {
  return (
    <RoleGuard
      allowedRoles={customerRoles}
      render={() => <CustomerDashboard />}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  bottomNav: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    paddingTop: 9,
    paddingBottom: 6,
    backgroundColor: palette.white,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    borderTopLeftRadius: 19,
    borderTopRightRadius: 19,
    elevation: 8,
    shadowColor: palette.text,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 9,
  },
  bottomNavItem: {
    flex: 1,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    minHeight: 52,
  },
  bottomNavIndicator: {
    position: "absolute",
    top: -9,
    width: 38,
    height: 3,
    borderRadius: 2,
    backgroundColor: palette.emerald,
  },
  bottomNavIcon: {
    position: "relative",
  },
  bottomNavBadge: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    backgroundColor: palette.emerald,
  },
  bottomNavBadgeText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  bottomNavLabel: {
    color: palette.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  bottomNavLabelSelected: {
    color: palette.emeraldDark,
    fontWeight: "800",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    paddingBottom: 8,
  },
  shell: {
    width: "100%",
    maxWidth: 1120,
    flex: 1,
  },
  header: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    backgroundColor: palette.background,
  },
  brandLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.emerald,
  },
  brand: {
    color: palette.emeraldDark,
    fontSize: 18,
    fontWeight: "800",
  },
  caption: {
    marginTop: 3,
    color: palette.muted,
    fontSize: 10,
  },
  profileButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 24,
    padding: 4,
  },
  avatarWrap: {
    position: "relative",
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.pale,
  },
  avatarText: {
    color: palette.emeraldDark,
    fontSize: 14,
    fontWeight: "800",
  },
  onlineDot: {
    position: "absolute",
    right: -1,
    bottom: 0,
    width: 11,
    height: 11,
    borderWidth: 2,
    borderColor: palette.background,
    borderRadius: 6,
    backgroundColor: palette.emerald,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  welcomeCard: {
    minHeight: 150,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    borderRadius: 21,
    paddingVertical: 18,
    paddingLeft: 18,
    paddingRight: 10,
    backgroundColor: palette.emeraldSoft,
  },
  welcomeCopy: {
    flex: 1,
    zIndex: 1,
  },
  eyebrow: {
    color: palette.emerald,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  title: {
    color: palette.text,
    fontSize: 23,
    fontWeight: "800",
  },
  subtitle: {
    maxWidth: 210,
    marginTop: 5,
    color: palette.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  welcomeArtwork: {
    width: 90,
    height: 112,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeArtworkCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d0f0e2",
  },
  welcomeArtworkPill: {
    position: "absolute",
    right: 2,
    bottom: 5,
    width: 29,
    height: 29,
    borderWidth: 2,
    borderColor: palette.white,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.emerald,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 21,
    marginBottom: 10,
  },
  sectionHeadingTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionHeadingIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.emeraldSoft,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  seeAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
  },
  seeAllText: {
    color: palette.emeraldDark,
    fontSize: 11,
    fontWeight: "800",
  },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  actionCard: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: 0,
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 15,
    paddingHorizontal: 9,
    paddingVertical: 10,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
  },
  actionIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.emeraldSoft,
  },
  actionTitle: {
    flex: 1,
    minWidth: 0,
    color: palette.text,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
  },
  bannerSection: {
    marginTop: 20,
  },
  bannerScroller: {
    overflow: "hidden",
    borderRadius: 18,
  },
  bannerCard: {
    height: 151,
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderRadius: 18,
    paddingHorizontal: 17,
  },
  bannerImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  bannerImageScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(4, 58, 45, 0.48)",
  },
  bannerCopy: {
    flex: 1,
    maxWidth: "72%",
    zIndex: 1,
  },
  bannerEyebrow: {
    color: "#d2f3e5",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
  },
  bannerTitle: {
    marginTop: 5,
    color: palette.white,
    fontSize: 17,
    lineHeight: 20,
    fontWeight: "800",
  },
  bannerDescription: {
    maxWidth: 190,
    marginTop: 4,
    color: "#e2f5ee",
    fontSize: 9,
    lineHeight: 13,
  },
  bannerAction: {
    flexDirection: "row",
    alignSelf: "flex-start",
    alignItems: "center",
    gap: 7,
    marginTop: 9,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: palette.white,
  },
  bannerActionText: {
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
  },
  bannerArtwork: {
    position: "absolute",
    top: 0,
    right: 10,
    bottom: 0,
    width: 98,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerArtworkGlow: {
    position: "absolute",
    width: 91,
    height: 91,
    borderRadius: 46,
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  bannerArtworkPlus: {
    position: "absolute",
    right: 3,
    bottom: 35,
    width: 23,
    height: 23,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.white,
  },
  bannerDots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
  },
  bannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#d7e5df",
  },
  bannerDotActive: {
    width: 17,
    backgroundColor: palette.emerald,
  },
  overviewGrid: {
    flexDirection: "row",
    gap: 8,
  },
  overviewCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 94,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    paddingHorizontal: 6,
    paddingVertical: 12,
    backgroundColor: "#f0faf6",
  },
  overviewLabel: {
    color: palette.text,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  supportCard: {
    minHeight: 77,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: 16,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: palette.emeraldSoft,
  },
  supportIcon: {
    width: 47,
    height: 47,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d8f1e7",
  },
  supportCopy: {
    flex: 1,
    minWidth: 0,
  },
  supportTitle: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "800",
  },
  supportDescription: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 10,
    lineHeight: 14,
  },
  notice: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 10,
    padding: 12,
    backgroundColor: palette.mint,
  },
  errorNotice: {
    backgroundColor: "#fff0ee",
  },
  noticeText: {
    color: palette.emeraldDark,
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    color: palette.red,
  },
  modalRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(11, 34, 27, 0.4)",
  },
  menu: {
    position: "absolute",
    top: 72,
    right: 18,
    width: 280,
    borderRadius: 14,
    padding: 10,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
    elevation: 8,
    shadowColor: "#123129",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  menuIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  menuIdentityCopy: {
    flex: 1,
  },
  menuName: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "800",
  },
  menuEmail: {
    marginTop: 3,
    color: palette.muted,
    fontSize: 11,
  },
  menuDivider: {
    height: 1,
    marginVertical: 7,
    backgroundColor: palette.border,
  },
  menuItem: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderRadius: 9,
    paddingHorizontal: 9,
  },
  menuItemLabel: {
    flex: 1,
    color: palette.text,
    fontSize: 13,
    fontWeight: "600",
  },
  menuIconWrap: {
    width: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutLabel: {
    color: palette.red,
    fontSize: 13,
    fontWeight: "700",
  },
  dialog: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 18,
    padding: 22,
    backgroundColor: palette.white,
    elevation: 8,
    shadowColor: "#123129",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  dialogHeader: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  dialogTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.background,
  },
  profileSummary: {
    alignItems: "center",
    paddingVertical: 9,
  },
  largeAvatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
  },
  largeAvatarText: {
    color: palette.emeraldDark,
    fontSize: 21,
    fontWeight: "800",
  },
  profileName: {
    marginTop: 11,
    color: palette.text,
    fontSize: 17,
    fontWeight: "800",
  },
  profileRole: {
    marginTop: 4,
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  detailRow: {
    marginTop: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: palette.border,
    paddingVertical: 13,
  },
  detailLabel: {
    color: palette.muted,
    fontSize: 11,
  },
  detailValue: {
    marginTop: 5,
    color: palette.text,
    fontSize: 13,
    fontWeight: "600",
  },
  profileHint: {
    marginTop: 13,
    color: palette.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  settingsSection: {
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  settingsTitle: {
    marginTop: 12,
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  settingsCopy: {
    marginTop: 6,
    color: palette.muted,
    fontSize: 12,
    lineHeight: 19,
  },
  settingsMessage: {
    marginTop: 12,
    color: palette.emeraldDark,
    fontSize: 12,
    lineHeight: 18,
  },
  primaryButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
    borderRadius: 10,
    paddingHorizontal: 16,
    backgroundColor: palette.emeraldDark,
  },
  primaryButtonText: {
    color: palette.white,
    fontSize: 12,
    fontWeight: "800",
  },
  buttonMuted: {
    opacity: 0.7,
  },
  pressed: {
    opacity: 0.75,
  },
});
