import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppIcon } from "@/components/app-icon";
import { AppPalette } from "@/constants/theme";

const sections = [
  {
    title: "Information used",
    body: "When you register, PharmaCare uses your name and email address to create and identify your account. Your password is stored by the service as a protected hash, not as readable text.",
  },
  {
    title: "Email verification",
    body: "A one-time verification code is sent to the email address you provide. Pending signup details and the code are retained only while verification is active; the code expires after 10 minutes and failed attempts are limited.",
  },
  {
    title: "How information is used",
    body: "Account information is used to provide sign-in and the pharmacy management features. Do not enter sensitive medical information into account fields.",
  },
  {
    title: "Your choices",
    body: "You can choose not to create an account. For questions about access, correction, or deletion of account information, contact the pharmacy or service administrator managing this installation.",
  },
];

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Go back">
          <AppIcon name="ArrowLeft" size={18} color={AppPalette.emeraldDark} />
        </Pressable>
        <Text style={styles.topLabel}>PHARMACARE</Text>
        <View style={styles.topSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>ACCOUNT & DATA</Text>
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.intro}>A short explanation of the information used to create and protect your PharmaCare account.</Text>
        <View style={styles.updatedRow}>
          <View style={styles.updatedDot} />
          <Text style={styles.updatedText}>For the current app registration flow</Text>
        </View>
        {sections.map((section, index) => (
          <View style={styles.section} key={section.title}>
            <View style={styles.sectionNumber}><Text style={styles.sectionNumberText}>0{index + 1}</Text></View>
            <View style={styles.sectionCopy}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.disclaimer}>This project notice should be reviewed and adapted by the organization operating the app before production use.</Text>
        <Pressable style={styles.doneButton} onPress={() => router.back()}>
          <Text style={styles.doneButtonText}>Back to registration</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AppPalette.background },
  topBar: {
    height: 58,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: AppPalette.borderSoft,
  },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: AppPalette.emeraldSoft, alignItems: "center", justifyContent: "center" },
  topLabel: { color: AppPalette.emeraldDark, fontSize: 12, fontWeight: "800", letterSpacing: 1.2 },
  topSpacer: { width: 38 },
  content: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 26, paddingTop: 34, paddingBottom: 40 },
  eyebrow: { color: AppPalette.emerald, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: AppPalette.text, fontSize: 34, fontWeight: "800", marginTop: 9 },
  intro: { color: AppPalette.muted, fontSize: 15, lineHeight: 23, marginTop: 12, maxWidth: 550 },
  updatedRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 19, marginBottom: 25 },
  updatedDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: AppPalette.orange },
  updatedText: { color: AppPalette.muted, fontSize: 11, fontWeight: "700" },
  section: { flexDirection: "row", paddingVertical: 17, borderTopWidth: 1, borderTopColor: AppPalette.borderSoft },
  sectionNumber: { width: 40, height: 30, borderRadius: 10, backgroundColor: AppPalette.mint, alignItems: "center", justifyContent: "center", marginRight: 13 },
  sectionNumberText: { color: AppPalette.emeraldDark, fontSize: 10, fontWeight: "800" },
  sectionCopy: { flex: 1 },
  sectionTitle: { color: AppPalette.text, fontSize: 15, fontWeight: "800", marginBottom: 6 },
  sectionBody: { color: AppPalette.muted, fontSize: 13, lineHeight: 20 },
  disclaimer: { color: AppPalette.disclaimerText, backgroundColor: AppPalette.disclaimerBackground, borderRadius: 12, padding: 13, fontSize: 11, lineHeight: 17, marginTop: 18 },
  doneButton: { backgroundColor: AppPalette.emerald, minHeight: 52, borderRadius: 15, alignItems: "center", justifyContent: "center", marginTop: 22 },
  doneButtonText: { color: AppPalette.white, fontSize: 14, fontWeight: "800" },
});
