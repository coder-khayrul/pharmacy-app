import { router } from "expo-router";
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

import { AppIcon, type AppIconName } from "@/components/app-icon";
import { RoleGuard } from "@/components/role-guard";
import { AppPalette } from "@/constants/theme";
import { auth } from "@/Firebase/firebase.init";
import {
  deleteCustomerAccount,
  getUserProfile,
  updateUserAvatar,
  updateUserProfile,
  type UserProfileData,
  type UserProfileUpdate,
} from "@/lib/api";
import { clearAuthToken, type UserRole } from "@/lib/auth";

type ProfileSection = "profile" | "personal" | "support" | "about" | "privacy" | "actions";
type ProfileDraft = Pick<UserProfileData, "name" | "phoneNumber" | "gender" | "dateOfBirth" | "address">;

const profileRoles: UserRole[] = ["customer", "staff", "admin"];
const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || "";
const supportPhone = process.env.EXPO_PUBLIC_SUPPORT_PHONE?.trim() || "";

const roleTheme: Record<UserRole, { primary: string; soft: string; roleLabel: string; idLabel: string }> = {
  customer: {
    primary: AppPalette.customerPrimary,
    soft: AppPalette.customerSoft,
    roleLabel: "Customer",
    idLabel: "Customer ID",
  },
  staff: {
    primary: AppPalette.staffPrimary,
    soft: AppPalette.staffSoft,
    roleLabel: "Staff",
    idLabel: "Staff ID",
  },
  admin: {
    primary: AppPalette.adminPrimary,
    soft: AppPalette.adminSoft,
    roleLabel: "Admin",
    idLabel: "Admin ID",
  },
};

const sectionTitles: Record<ProfileSection, string> = {
  profile: "Profile Information",
  personal: "Personal Information",
  support: "Contact Support",
  about: "About PharmaCare",
  privacy: "Privacy Policy",
  actions: "Account Actions",
};

const menuForRole = (role: UserRole): { key: ProfileSection; label: string; icon: AppIconName }[] => [
  { key: "profile", label: role === "admin" ? "Administrator Information" : "Profile Information", icon: "UserRound" },
  { key: "personal", label: "Personal Information", icon: "Pencil" },
  { key: "support", label: "Contact Support", icon: "CircleHelp" },
  { key: "about", label: "About PharmaCare", icon: "Info" },
  { key: "privacy", label: "Privacy Policy", icon: "ShieldCheck" },
  { key: "actions", label: "Account Actions", icon: "Settings" },
];

const accountIdFor = (role: UserRole, uid: string) => {
  const prefix = role === "admin" ? "ADM" : role === "staff" ? "ST" : "CUS";
  return `${prefix}-${uid}`;
};

const initialsFor = (name: string, email: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return email.slice(0, 1).toUpperCase() || "P";
};

const toDraft = (profile: UserProfileData, role: UserRole): ProfileDraft => ({
  name: profile.name || "",
  phoneNumber: profile.phoneNumber || "",
  gender: role === "customer" && profile.gender !== "male" && profile.gender !== "female"
    ? ""
    : profile.gender || "",
  dateOfBirth: profile.dateOfBirth || "",
  address: profile.address || "",
});

function ProfileScreen({ role }: { role: UserRole }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const theme = roleTheme[role];
  const menuItems = menuForRole(role);
  const genderOptions: [string, string][] = role === "customer"
    ? [["male", "Male"], ["female", "Female"]]
    : [
        ["", "Not specified"],
        ["female", "Female"],
        ["male", "Male"],
        ["other", "Other"],
        ["prefer-not-to-say", "Prefer not to say"],
      ];
  const [section, setSection] = useState<ProfileSection>("profile");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>({
    name: "",
    phoneNumber: "",
    gender: "",
    dateOfBirth: "",
    address: "",
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again to view your profile.");
      const result = await getUserProfile(await user.getIdToken());
      setProfile(result.profile);
      setDraft(toDraft(result.profile, role));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!isWide && mobileDetailOpen) {
        setMobileDetailOpen(false);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [isWide, mobileDetailOpen]);

  const showMessage = (text: string, isError = false) => {
    setMessage(text);
    setMessageIsError(isError);
  };

  const selectSection = (nextSection: ProfileSection) => {
    setSection(nextSection);
    if (!isWide) setMobileDetailOpen(true);
    setMessage("");
  };

  const beginEditing = () => {
    if (profile) setDraft(toDraft(profile, role));
    setEditing(true);
    showMessage("");
  };

  const cancelEditing = () => {
    if (profile) setDraft(toDraft(profile, role));
    setEditing(false);
    showMessage("");
  };

  const saveProfile = async () => {
    const name = draft.name.trim();
    const phoneNumber = draft.phoneNumber.trim();
    const digitCount = phoneNumber.replace(/\D/g, "").length;
    if (!name) return showMessage("Enter your full name.", true);
    if (name.length > 100) return showMessage("Your name must be 100 characters or fewer.", true);
    if (phoneNumber && (digitCount < 7 || digitCount > 15)) {
      return showMessage("Enter a phone number with 7 to 15 digits.", true);
    }
    if (draft.dateOfBirth) {
      const date = new Date(`${draft.dateOfBirth}T00:00:00.000Z`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(draft.dateOfBirth) ||
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== draft.dateOfBirth ||
        draft.dateOfBirth > new Date().toISOString().slice(0, 10)
      ) {
        return showMessage("Enter a valid date of birth that is not in the future.", true);
      }
    }
    if (role === "customer" && draft.address.trim().length > 300) {
      return showMessage("Delivery address must be 300 characters or fewer.", true);
    }

    setSaving(true);
    showMessage("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again to save profile changes.");
      const payload: UserProfileUpdate = role === "admin"
        ? { name, phoneNumber }
        : role === "customer"
          ? {
              name,
              phoneNumber,
              gender: draft.gender,
              dateOfBirth: draft.dateOfBirth,
              address: draft.address,
            }
          : {
              name,
              phoneNumber,
              gender: draft.gender,
              dateOfBirth: draft.dateOfBirth,
            };
      const result = await updateUserProfile(await user.getIdToken(), payload);
      setProfile(result.profile);
      setDraft(toDraft(result.profile, role));
      setEditing(false);
      showMessage("Your profile has been updated.");
      try {
        await user.reload();
        await user.getIdToken(true);
      } catch {
        showMessage("Profile saved. Reload the app to refresh your name across other screens.");
      }
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Unable to save your profile.", true);
    } finally {
      setSaving(false);
    }
  };

  const changeAvatar = async () => {
    setAvatarSaving(true);
    showMessage("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error("Allow photo library access to choose a profile picture.");
      }
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (selection.canceled) return;

      const image = await manipulateAsync(
        selection.assets[0].uri,
        [{ resize: { width: 512, height: 512 } }],
        { compress: 0.75, format: SaveFormat.JPEG, base64: true },
      );
      if (!image.base64 || image.base64.length > 1_400_000) {
        throw new Error("Choose a smaller image and try again.");
      }
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again to update your picture.");
      const result = await updateUserAvatar(await user.getIdToken(), image.base64);
      setProfile((current) => current ? { ...current, avatarDataUrl: result.avatarDataUrl } : current);
      showMessage("Your profile picture has been updated.");
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Unable to update your profile picture.", true);
    } finally {
      setAvatarSaving(false);
    }
  };

  const logOut = async () => {
    setLoggingOut(true);
    showMessage("");
    try {
      await clearAuthToken();
      router.replace("/login");
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Unable to log out. Please try again.", true);
      setLoggingOut(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    showMessage("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again before deleting your account.");
      await deleteCustomerAccount(await user.getIdToken());
      await clearAuthToken();
      router.replace("/login");
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Unable to delete your account.", true);
      setConfirmDelete(false);
      setDeleting(false);
    }
  };

  const openSupportLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      showMessage("This contact action is not available on this device.", true);
    }
  };

  const user = auth.currentUser;
  const displayName = profile?.name || user?.displayName?.trim() || "PharmaCare user";
  const email = profile?.email || user?.email || "";
  const uid = profile?.uid || user?.uid || "";
  const profileId = accountIdFor(role, uid);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.shell}>
            <View style={[styles.topBar, { backgroundColor: theme.primary }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => router.back()}
                style={styles.topIconButton}
              >
                <AppIcon name="ArrowLeft" size={20} color={AppPalette.white} />
              </Pressable>
              <View style={styles.brand}>
                <AppIcon name="HeartPulse" size={21} color={AppPalette.white} />
                <Text style={styles.brandText}>PharmaCare</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open account actions"
                onPress={() => selectSection("actions")}
                style={styles.topIconButton}
              >
                <AppIcon name="Settings" size={20} color={AppPalette.white} />
              </Pressable>
            </View>

            <View style={[styles.profileHero, { backgroundColor: theme.soft }]}>
              <View style={styles.avatarOuter}>
                {profile?.avatarDataUrl ? (
                  <Image source={{ uri: profile.avatarDataUrl }} style={styles.avatarImage} />
                ) : (
                  <View style={[styles.avatarFallback, { backgroundColor: theme.primary }]}>
                    <Text style={styles.avatarInitials}>{initialsFor(displayName, email)}</Text>
                  </View>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change profile picture"
                  disabled={avatarSaving || loading}
                  onPress={() => void changeAvatar()}
                  style={[styles.cameraButton, { backgroundColor: theme.primary }]}
                >
                  {avatarSaving
                    ? <ActivityIndicator size="small" color={AppPalette.white} />
                    : <AppIcon name="Camera" size={15} color={AppPalette.white} />}
                </Pressable>
              </View>
              <View style={styles.heroIdentity}>
                <Text style={styles.heroName} numberOfLines={2}>{displayName}</Text>
                <View style={[styles.roleBadge, { backgroundColor: theme.primary }]}>
                  <Text style={styles.roleBadgeText}>{theme.roleLabel}</Text>
                </View>
                <Text style={styles.heroId} numberOfLines={1}>{theme.idLabel}: {profileId}</Text>
                <View style={styles.heroContact}>
                  <AppIcon name="Mail" size={14} color={AppPalette.muted} />
                  <Text style={styles.heroContactText} numberOfLines={1}>{email || "Email unavailable"}</Text>
                </View>
                <View style={styles.heroContact}>
                  <AppIcon name="Phone" size={14} color={AppPalette.muted} />
                  <Text style={styles.heroContactText}>{profile?.phoneNumber || "Phone number not added"}</Text>
                </View>
              </View>
              <View style={[styles.heroMark, { backgroundColor: theme.primary }]}>
                <AppIcon
                  name={role === "admin" ? "ShieldCheck" : role === "staff" ? "Building2" : "HeartPulse"}
                  size={28}
                  color={AppPalette.white}
                />
              </View>
            </View>

            {message ? (
              <Text
                accessibilityRole={messageIsError ? "alert" : "text"}
                style={[
                  styles.message,
                  { backgroundColor: messageIsError ? "#fff0ee" : theme.soft },
                  messageIsError && styles.errorMessage,
                ]}
              >
                {message}
              </Text>
            ) : null}

            {loadError ? (
              <View style={styles.loadError}>
                <Text style={styles.errorText}>{loadError}</Text>
                <Pressable onPress={() => void loadProfile()} style={[styles.primaryButton, { backgroundColor: theme.primary }]}>
                  <Text style={styles.primaryButtonText}>Try again</Text>
                </Pressable>
              </View>
            ) : (
              <View style={[styles.profileLayout, isWide && styles.profileLayoutWide]}>
                {isWide ? (
                  <View style={styles.sidebar}>
                    {menuItems.map((item) => (
                      <ProfileMenuButton
                        key={item.key}
                        item={item}
                        selected={section === item.key}
                        primary={theme.primary}
                        soft={theme.soft}
                        onPress={() => selectSection(item.key)}
                      />
                    ))}
                  </View>
                ) : !mobileDetailOpen ? (
                  <View style={styles.mobileSectionMenu}>
                    <Text style={styles.cardTitle}>Profile menu</Text>
                    <Text style={styles.cardSubtitle}>Choose a section to manage your account.</Text>
                    {menuItems.map((item) => (
                      <ProfileMenuButton
                        key={item.key}
                        item={item}
                        selected={false}
                        primary={theme.primary}
                        soft={theme.soft}
                        onPress={() => selectSection(item.key)}
                        mobileFullWidth
                        showArrow
                      />
                    ))}
                  </View>
                ) : null}

                {isWide || mobileDetailOpen ? (
                  <View style={styles.contentPanel}>
                    {!isWide ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setMobileDetailOpen(false)}
                        style={styles.mobileSectionBack}
                      >
                        <AppIcon name="ArrowLeft" size={16} color={theme.primary} />
                        <Text style={[styles.mobileSectionBackText, { color: theme.primary }]}>
                          All profile sections
                        </Text>
                      </Pressable>
                    ) : null}
                    <View style={styles.panelHeading}>
                      <View>
                        <Text style={[styles.panelEyebrow, { color: theme.primary }]}>
                          {role === "admin" ? "ADMINISTRATOR ACCOUNT" : `${theme.roleLabel.toUpperCase()} ACCOUNT`}
                        </Text>
                        <Text style={styles.panelTitle}>{sectionTitles[section]}</Text>
                        <Text style={styles.panelSubtitle}>
                          {section === "personal"
                            ? "Manage the personal details connected to your account."
                            : section === "profile"
                              ? "Your account details and role-based identifier."
                              : "Manage your PharmaCare account information."}
                        </Text>
                      </View>
                      {loading ? <ActivityIndicator color={theme.primary} /> : null}
                    </View>
                    {renderSection()}
                  </View>
                ) : null}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        transparent
        visible={confirmDelete}
        animationType="fade"
        onRequestClose={() => !deleting && setConfirmDelete(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel account deletion"
            disabled={deleting}
            onPress={() => setConfirmDelete(false)}
            style={styles.modalBackdrop}
          />
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <AppIcon name="AlertCircle" size={24} color={AppPalette.red} />
            </View>
            <Text style={styles.confirmTitle}>Delete your account?</Text>
            <Text style={styles.confirmCopy}>
              This permanently deletes your sign-in and personal profile. Past order records may be retained by the pharmacy.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                onPress={() => setConfirmDelete(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Keep account</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                onPress={() => void deleteAccount()}
                style={[styles.deleteButton, deleting && styles.disabledButton]}
              >
                {deleting
                  ? <ActivityIndicator size="small" color={AppPalette.white} />
                  : <Text style={styles.primaryButtonText}>Delete account</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );

  function renderSection() {
    if (section === "profile") {
      return (
        <>
          <View style={styles.infoCard}>
            <Text style={styles.cardTitle}>{role === "admin" ? "Administrator Information" : "Profile Information"}</Text>
            <Text style={styles.cardSubtitle}>Your account details</Text>
            <DetailRow icon="UserRound" label="Full Name" value={displayName} primary={theme.primary} />
            <DetailRow icon="Mail" label="Email Address" value={email || "Not available"} primary={theme.primary} />
            <DetailRow icon="Phone" label="Phone Number" value={profile?.phoneNumber || "Not provided"} primary={theme.primary} />
            {role !== "admin" ? (
              <>
                <DetailRow icon="Info" label="Gender" value={formatGender(profile?.gender, role)} primary={theme.primary} />
                <DetailRow icon="CalendarDays" label="Date of Birth" value={formatDate(profile?.dateOfBirth)} primary={theme.primary} />
              </>
            ) : null}
            <DetailRow icon="ShieldCheck" label={theme.idLabel} value={profileId} primary={theme.primary} />
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.cardTitle}>{role === "customer" ? "Customer Details" : role === "staff" ? "Employee Details" : "Administrator Details"}</Text>
            <Text style={styles.cardSubtitle}>Account identifiers and access</Text>
            <DetailRow icon="IdCard" label={theme.idLabel} value={profileId} primary={theme.primary} />
            <DetailRow icon="ShieldCheck" label="Account Role" value={theme.roleLabel} primary={theme.primary} />
            <Text style={styles.footnote}>
              {role === "customer"
                ? "Your account ID is generated from your sign-in identity."
                : "Role, permissions, and account access are controlled by the pharmacy administrator."}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => selectSection("personal")}
            style={[styles.primaryButton, { backgroundColor: theme.primary }]}
          >
            <AppIcon name="Pencil" size={16} color={AppPalette.white} />
            <Text style={styles.primaryButtonText}>Edit personal information</Text>
          </Pressable>
        </>
      );
    }

    if (section === "personal") {
      return (
        <View style={styles.infoCard}>
          <View style={styles.cardHeadingRow}>
            <View>
              <Text style={styles.cardTitle}>Personal details</Text>
              <Text style={styles.cardSubtitle}>
                {editing ? "Update the fields available to your account role." : "These details are visible only to you and authorized pharmacy staff."}
              </Text>
            </View>
            {!editing ? (
              <Pressable
                accessibilityRole="button"
                onPress={beginEditing}
                style={[styles.editButton, { borderColor: theme.primary }]}
              >
                <AppIcon name="Pencil" size={15} color={theme.primary} />
                <Text style={[styles.editButtonText, { color: theme.primary }]}>Edit</Text>
              </Pressable>
            ) : null}
          </View>
          <ProfileInput
            label="Full name"
            value={draft.name}
            onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
            editable={editing}
            maxLength={100}
            placeholder="Your full name"
          />
          <ProfileInput
            label="Phone number"
            value={draft.phoneNumber}
            onChangeText={(phoneNumber) => setDraft((current) => ({ ...current, phoneNumber }))}
            editable={editing}
            keyboardType="phone-pad"
            maxLength={30}
            placeholder="Add a contact phone number"
          />
          {role !== "admin" ? (
            <>
              <Text style={styles.fieldLabel}>Gender</Text>
              <View style={styles.genderOptions}>
                {genderOptions.map(([value, label]) => (
                  <Pressable
                    key={value || "unspecified"}
                    accessibilityRole="button"
                    accessibilityState={{ selected: draft.gender === value, disabled: !editing }}
                    disabled={!editing}
                    onPress={() => setDraft((current) => ({ ...current, gender: value }))}
                    style={[
                      styles.genderChip,
                      draft.gender === value && { backgroundColor: theme.soft, borderColor: theme.primary },
                      !editing && styles.inputDisabled,
                    ]}
                  >
                    <Text style={[
                      styles.genderChipText,
                      draft.gender === value && { color: theme.primary },
                    ]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <ProfileInput
                label="Date of birth"
                value={draft.dateOfBirth}
                onChangeText={(dateOfBirth) => setDraft((current) => ({ ...current, dateOfBirth }))}
                editable={editing}
                maxLength={10}
                placeholder="YYYY-MM-DD"
              />
            </>
          ) : null}
          {role === "customer" ? (
            <ProfileInput
              label="Delivery address"
              value={draft.address}
              onChangeText={(address) => setDraft((current) => ({ ...current, address }))}
              editable={editing}
              multiline
              maxLength={300}
              placeholder="Your delivery address"
            />
          ) : null}
          {role !== "admin" ? (
            <Pressable
              accessibilityRole="button"
              disabled={avatarSaving}
              onPress={() => void changeAvatar()}
              style={[styles.pictureButton, { borderColor: theme.primary }]}
            >
              {avatarSaving
                ? <ActivityIndicator size="small" color={theme.primary} />
                : <AppIcon name="Camera" size={16} color={theme.primary} />}
              <Text style={[styles.editButtonText, { color: theme.primary }]}>
                {avatarSaving ? "Updating picture..." : "Change profile picture"}
              </Text>
            </Pressable>
          ) : null}
          {editing ? (
            <View style={styles.formActions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={cancelEditing}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveProfile()}
                style={[styles.primaryButton, { backgroundColor: theme.primary }, saving && styles.disabledButton]}
              >
                {saving
                  ? <ActivityIndicator size="small" color={AppPalette.white} />
                  : <AppIcon name="Save" size={16} color={AppPalette.white} />}
                <Text style={styles.primaryButtonText}>{saving ? "Saving..." : "Save changes"}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      );
    }

    if (section === "support") {
      return (
        <View style={styles.infoCard}>
          <Text style={styles.cardTitle}>How can we help?</Text>
          <Text style={styles.supportCopy}>
            {role === "staff" || role === "admin"
              ? "For access, account, or system questions, contact your pharmacy administrator."
              : "For help with your account or an order, contact the pharmacy team."}
          </Text>
          <ContactAction
            icon="Mail"
            label={supportEmail || "Support email not configured"}
            disabled={!supportEmail}
            primary={theme.primary}
            onPress={() => void openSupportLink(`mailto:${supportEmail}`)}
          />
          <ContactAction
            icon="Phone"
            label={supportPhone || "Support phone not configured"}
            disabled={!supportPhone}
            primary={theme.primary}
            onPress={() => void openSupportLink(`tel:${supportPhone}`)}
          />
          {!supportEmail && !supportPhone ? (
            <Text style={styles.footnote}>
              The app operator can configure EXPO_PUBLIC_SUPPORT_EMAIL and EXPO_PUBLIC_SUPPORT_PHONE for direct contact actions.
            </Text>
          ) : null}
        </View>
      );
    }

    if (section === "about") {
      return (
        <View style={styles.infoCard}>
          <View style={[styles.aboutMark, { backgroundColor: theme.soft }]}>
            <AppIcon name="HeartPulse" size={27} color={theme.primary} />
          </View>
          <Text style={styles.aboutTitle}>PharmaCare</Text>
          <Text style={styles.aboutCopy}>
            A pharmacy management and customer care application for medicine inventory, orders, and account services.
          </Text>
          <DetailRow
            icon="Info"
            label="Application version"
            value={Constants.expoConfig?.version || "1.0.0"}
            primary={theme.primary}
          />
        </View>
      );
    }

    if (section === "privacy") {
      return (
        <View style={styles.infoCard}>
          <Text style={styles.cardTitle}>Your privacy matters</Text>
          <Text style={styles.supportCopy}>
            PharmaCare uses account and contact details to provide sign-in, customer orders, and pharmacy management features. Avoid entering sensitive medical information into account fields.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/privacy")}
            style={[styles.primaryButton, { backgroundColor: theme.primary }]}
          >
            <AppIcon name="ShieldCheck" size={16} color={AppPalette.white} />
            <Text style={styles.primaryButtonText}>Read full privacy policy</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.infoCard}>
        <Text style={styles.cardTitle}>Sign out of PharmaCare</Text>
        <Text style={styles.supportCopy}>
          Your profile information remains saved so you can sign in again later.
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={loggingOut}
          onPress={() => void logOut()}
          style={[styles.actionButton, styles.logoutButton, { borderColor: theme.primary }]}
        >
          {loggingOut
            ? <ActivityIndicator size="small" color={theme.primary} />
            : <AppIcon name="LogOut" size={17} color={theme.primary} />}
          <Text style={[styles.actionButtonText, { color: theme.primary }]}>
            {loggingOut ? "Signing out..." : "Log out"}
          </Text>
        </Pressable>
        {role === "customer" ? (
          <>
            <View style={styles.dangerDivider} />
            <Text style={styles.dangerTitle}>Delete account</Text>
            <Text style={styles.dangerCopy}>
              Permanently remove your customer login and personal profile.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmDelete(true)}
              style={[styles.actionButton, styles.deleteOutlineButton]}
            >
              <AppIcon name="Trash2" size={17} color={AppPalette.red} />
              <Text style={styles.deleteOutlineText}>Delete customer account</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }
}

function ProfileMenuButton({
  item,
  selected,
  primary,
  soft,
  onPress,
  mobileFullWidth = false,
  showArrow = false,
}: {
  item: { key: ProfileSection; label: string; icon: AppIconName };
  selected: boolean;
  primary: string;
  soft: string;
  onPress: () => void;
  mobileFullWidth?: boolean;
  showArrow?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.menuButton,
        mobileFullWidth && styles.mobileFullMenuButton,
        selected && { backgroundColor: soft },
      ]}
    >
      <AppIcon name={item.icon} size={17} color={selected ? primary : AppPalette.muted} />
      <Text
        style={[styles.menuLabel, selected && { color: primary }]}
      >
        {item.label}
      </Text>
      {showArrow ? (
        <AppIcon name="ChevronRight" size={17} color={AppPalette.muted} />
      ) : selected ? (
        <View style={[styles.menuIndicator, { backgroundColor: primary }]} />
      ) : null}
    </Pressable>
  );
}

function DetailRow({
  icon,
  label,
  value,
  primary,
}: {
  icon: AppIconName;
  label: string;
  value: string;
  primary: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={[styles.detailIcon, { backgroundColor: `${primary}12` }]}>
        <AppIcon name={icon} size={16} color={primary} />
      </View>
      <View style={styles.detailCopy}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text selectable style={styles.detailValue}>{value || "Not provided"}</Text>
      </View>
    </View>
  );
}

function ProfileInput({
  label,
  value,
  onChangeText,
  editable,
  placeholder,
  keyboardType,
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  editable: boolean;
  placeholder: string;
  keyboardType?: "default" | "phone-pad";
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={editable}
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={AppPalette.muted}
        style={[
          styles.textInput,
          multiline && styles.multilineInput,
          !editable && styles.inputDisabled,
        ]}
        value={value}
      />
    </View>
  );
}

function ContactAction({
  icon,
  label,
  disabled,
  primary,
  onPress,
}: {
  icon: "Mail" | "Phone";
  label: string;
  disabled: boolean;
  primary: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.contactAction, disabled && styles.contactDisabled]}
    >
      <AppIcon name={icon} size={17} color={primary} />
      <Text style={styles.contactText}>{label}</Text>
    </Pressable>
  );
}

const formatGender = (gender: string | undefined, role: UserRole) => {
  if (!gender || (role === "customer" && gender !== "male" && gender !== "female")) return "Not provided";
  return gender === "prefer-not-to-say"
    ? "Prefer not to say"
    : `${gender[0].toUpperCase()}${gender.slice(1)}`;
};

const formatDate = (date?: string) => {
  if (!date) return "Not provided";
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? "Not provided"
    : parsed.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
};

export default function ProfileRoute() {
  return (
    <RoleGuard
      allowedRoles={profileRoles}
      render={(role) => <ProfileScreen role={role} />}
    />
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AppPalette.background },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 28 },
  shell: { width: "100%", maxWidth: 1180, alignSelf: "center", paddingHorizontal: 18 },
  topBar: {
    minHeight: 56,
    marginHorizontal: -18,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
  },
  topIconButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandText: { color: AppPalette.white, fontSize: 16, fontWeight: "800" },
  profileHero: {
    minHeight: 165,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 16,
    borderRadius: 18,
    padding: 18,
    overflow: "hidden",
  },
  avatarOuter: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: AppPalette.white,
    backgroundColor: AppPalette.white,
    position: "relative",
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 50 },
  avatarFallback: { width: "100%", height: "100%", borderRadius: 50, alignItems: "center", justifyContent: "center" },
  avatarInitials: { color: AppPalette.white, fontSize: 28, fontWeight: "800" },
  cameraButton: {
    position: "absolute",
    right: -3,
    bottom: -1,
    width: 30,
    height: 30,
    borderWidth: 2,
    borderColor: AppPalette.white,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  heroIdentity: { flex: 1, minWidth: 0, gap: 5 },
  heroName: { color: AppPalette.text, fontSize: 19, fontWeight: "800" },
  roleBadge: { alignSelf: "flex-start", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  roleBadgeText: { color: AppPalette.white, fontSize: 10, fontWeight: "800" },
  heroId: { color: AppPalette.text, fontSize: 10, fontWeight: "600" },
  heroContact: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroContactText: { flexShrink: 1, color: AppPalette.text, fontSize: 11 },
  heroMark: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.86,
  },
  message: { marginTop: 13, borderRadius: 10, padding: 11, color: AppPalette.text, fontSize: 12, lineHeight: 18 },
  errorMessage: { color: AppPalette.red },
  loadError: { marginTop: 16, gap: 12, borderRadius: 14, padding: 18, backgroundColor: AppPalette.white },
  errorText: { color: AppPalette.red, fontSize: 13, lineHeight: 19 },
  profileLayout: { gap: 14, marginTop: 17 },
  profileLayoutWide: { flexDirection: "row", alignItems: "flex-start" },
  sidebar: {
    width: 220,
    padding: 9,
    borderWidth: 1,
    borderColor: AppPalette.border,
    borderRadius: 15,
    backgroundColor: AppPalette.white,
  },
  mobileSectionMenu: {
    borderWidth: 1,
    borderColor: AppPalette.border,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 7,
    backgroundColor: AppPalette.white,
  },
  menuButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderRadius: 10,
    paddingHorizontal: 11,
    marginBottom: 4,
  },
  mobileFullMenuButton: {
    minHeight: 54,
    alignSelf: "stretch",
    borderBottomWidth: 1,
    borderBottomColor: AppPalette.border,
    borderRadius: 0,
    paddingHorizontal: 4,
    marginBottom: 0,
  },
  menuLabel: { flex: 1, color: AppPalette.text, fontSize: 11, fontWeight: "600" },
  menuIndicator: { width: 3, height: 23, borderRadius: 2 },
  mobileSectionBack: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6 },
  mobileSectionBackText: { fontSize: 11, fontWeight: "800" },
  contentPanel: {
    flex: 1,
    minWidth: 0,
    gap: 14,
    borderWidth: 1,
    borderColor: AppPalette.border,
    borderRadius: 15,
    padding: 17,
    backgroundColor: AppPalette.white,
  },
  panelHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 2 },
  panelEyebrow: { fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  panelTitle: { marginTop: 5, color: AppPalette.text, fontSize: 18, fontWeight: "800" },
  panelSubtitle: { marginTop: 4, color: AppPalette.muted, fontSize: 11, lineHeight: 16 },
  infoCard: { borderWidth: 1, borderColor: AppPalette.border, borderRadius: 13, padding: 15, backgroundColor: AppPalette.white },
  cardHeadingRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 6 },
  cardTitle: { color: AppPalette.text, fontSize: 14, fontWeight: "800" },
  cardSubtitle: { marginTop: 4, marginBottom: 9, color: AppPalette.muted, fontSize: 10 },
  detailRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 11, borderTopWidth: 1, borderTopColor: AppPalette.border, paddingVertical: 8 },
  detailIcon: { width: 31, height: 31, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  detailCopy: { flex: 1, minWidth: 0 },
  detailLabel: { color: AppPalette.muted, fontSize: 9 },
  detailValue: { marginTop: 3, color: AppPalette.text, fontSize: 11, fontWeight: "700" },
  footnote: { marginTop: 7, color: AppPalette.muted, fontSize: 10, lineHeight: 15 },
  primaryButton: { minHeight: 43, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 10, paddingHorizontal: 14 },
  primaryButtonText: { color: AppPalette.white, fontSize: 11, fontWeight: "800" },
  editButton: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10 },
  editButtonText: { fontSize: 10, fontWeight: "800" },
  fieldGroup: { marginTop: 12 },
  fieldLabel: { marginBottom: 6, color: AppPalette.text, fontSize: 10, fontWeight: "700" },
  textInput: { minHeight: 43, borderWidth: 1, borderColor: AppPalette.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: AppPalette.text, backgroundColor: "#fbfefc", fontSize: 12 },
  multilineInput: { minHeight: 78, textAlignVertical: "top" },
  inputDisabled: { opacity: 0.75 },
  genderOptions: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  genderChip: { minHeight: 32, justifyContent: "center", borderWidth: 1, borderColor: AppPalette.border, borderRadius: 16, paddingHorizontal: 10 },
  genderChipText: { color: AppPalette.muted, fontSize: 9, fontWeight: "700" },
  pictureButton: { minHeight: 39, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 14, borderWidth: 1, borderRadius: 9 },
  formActions: { flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 17 },
  cancelButton: { minHeight: 42, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: AppPalette.border, borderRadius: 9, paddingHorizontal: 14 },
  cancelButtonText: { color: AppPalette.muted, fontSize: 11, fontWeight: "700" },
  disabledButton: { opacity: 0.55 },
  supportCopy: { marginTop: 9, marginBottom: 15, color: AppPalette.muted, fontSize: 12, lineHeight: 19 },
  contactAction: { minHeight: 47, flexDirection: "row", alignItems: "center", gap: 11, borderTopWidth: 1, borderTopColor: AppPalette.border },
  contactDisabled: { opacity: 0.55 },
  contactText: { color: AppPalette.text, fontSize: 11, fontWeight: "600" },
  aboutMark: { width: 54, height: 54, alignItems: "center", justifyContent: "center", borderRadius: 16, marginBottom: 12 },
  aboutTitle: { color: AppPalette.text, fontSize: 18, fontWeight: "800" },
  aboutCopy: { marginTop: 7, marginBottom: 15, color: AppPalette.muted, fontSize: 12, lineHeight: 19 },
  actionButton: { minHeight: 45, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderWidth: 1, borderRadius: 10, paddingHorizontal: 13 },
  logoutButton: { marginTop: 12 },
  actionButtonText: { fontSize: 11, fontWeight: "800" },
  dangerDivider: { height: 1, backgroundColor: AppPalette.border, marginVertical: 19 },
  dangerTitle: { color: AppPalette.red, fontSize: 13, fontWeight: "800" },
  dangerCopy: { marginTop: 5, marginBottom: 12, color: AppPalette.muted, fontSize: 10, lineHeight: 16 },
  deleteOutlineButton: { borderColor: "#f0d7d4" },
  deleteOutlineText: { color: AppPalette.red, fontSize: 11, fontWeight: "800" },
  modalRoot: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(12, 24, 20, 0.45)" },
  confirmCard: { width: "100%", maxWidth: 410, borderRadius: 17, padding: 21, backgroundColor: AppPalette.white },
  confirmIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: "#fff0ee" },
  confirmTitle: { marginTop: 13, color: AppPalette.text, fontSize: 17, fontWeight: "800" },
  confirmCopy: { marginTop: 7, color: AppPalette.muted, fontSize: 12, lineHeight: 19 },
  confirmActions: { flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 19 },
  deleteButton: { minWidth: 115, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 9, paddingHorizontal: 12, backgroundColor: AppPalette.red },
});
