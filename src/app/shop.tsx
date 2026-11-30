import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { RoleGuard } from "@/components/role-guard";
import { AppIcon } from "@/components/app-icon";
import { getShopMedicines, type ShopMedicine } from "@/lib/api";
import { useCart } from "@/context/cart-context";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];
type ProductFilter = "all" | "inStock" | "favorites";

const palette = {
  background: "#f3fbf7",
  white: "#ffffff",
  text: "#123129",
  muted: "#668179",
  border: "#e0eee8",
  emerald: "#0e9d77",
  emeraldDark: "#087457",
  mint: "#eafaf3",
  green: "#247b55",
  red: "#a42d25",
};

const artworkPalettes = [
  { background: "#e3f7ef", accent: "#48ad7d", detail: "#b4e5cf" },
  { background: "#edf0ff", accent: "#6d83d8", detail: "#cbd2f6" },
  { background: "#fff2e4", accent: "#db9957", detail: "#f5d9b8" },
  { background: "#e7f2fb", accent: "#5797c4", detail: "#c2e0f3" },
];

const getMedicineValue = (medicine: ShopMedicine, keys: string[]) => {
  for (const key of keys) {
    const value = medicine[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};

const getMedicineText = (medicine: ShopMedicine, keys: string[]) => {
  const value = getMedicineValue(medicine, keys);
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return null;
};

const getMedicineNumber = (medicine: ShopMedicine, keys: string[]) => {
  const value = getMedicineValue(medicine, keys);
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
};

const getMedicineImages = (medicine: ShopMedicine) => {
  const value = getMedicineValue(medicine, ["images", "imageUrls", "photos", "imageUrl", "image"]);
  const candidates = Array.isArray(value) ? value : [value];
  return candidates.flatMap((candidate) => {
    const uri = typeof candidate === "string"
      ? candidate.trim()
      : typeof candidate === "object" && candidate !== null && "url" in candidate &&
          typeof candidate.url === "string"
        ? candidate.url.trim()
        : typeof candidate === "object" && candidate !== null && "uri" in candidate &&
            typeof candidate.uri === "string"
          ? candidate.uri.trim()
          : "";
    return /^(https?:\/\/|data:image\/)/i.test(uri) ? [uri] : [];
  });
};

const getMedicineReviewCount = (medicine: ShopMedicine) => {
  const count = getMedicineNumber(medicine, ["reviewCount", "reviewsCount", "numberOfReviews"]);
  if (count !== null) return count;
  const reviews = getMedicineValue(medicine, ["reviews"]);
  return Array.isArray(reviews) ? reviews.length : null;
};

const getMedicineDetails = (medicine: ShopMedicine) => [
  ["Generic name", getMedicineText(medicine, ["genericName", "generic", "composition"])],
  ["Brand name", getMedicineText(medicine, ["brandName", "brand"])],
  ["Manufacturer", getMedicineText(medicine, ["manufacturer", "manufacturerName", "company"])],
  ["Category", getMedicineText(medicine, ["category", "type"])],
  ["Prescription required", getMedicineText(medicine, ["prescriptionRequired", "requiresPrescription"])],
  ["Shelf life", getMedicineText(medicine, ["shelfLife"])],
  ["Storage", getMedicineText(medicine, ["storage", "storageInstructions"])],
].filter((item): item is [string, string] => item[1] !== null);

function MedicineArtwork({
  name,
  index,
  imageUri,
  large = false,
}: {
  name: string;
  index: number;
  imageUri?: string;
  large?: boolean;
}) {
  const colors = artworkPalettes[index % artworkPalettes.length];

  return (
    <View style={[styles.artwork, large && styles.largeArtwork, { backgroundColor: colors.background }]}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} resizeMode="contain" style={styles.artworkImage} />
      ) : (
        <>
          <View style={styles.artworkTop}>
            <Text style={[styles.artworkBrand, { color: colors.accent }]}>PHARMACARE</Text>
            <View style={[styles.artworkMark, { backgroundColor: colors.detail }]}>
              <Text style={[styles.artworkMarkText, { color: colors.accent }]}>+</Text>
            </View>
          </View>
          <View style={[styles.medicinePack, large && styles.largeMedicinePack, { borderColor: colors.detail }]}>
            <View style={[styles.packStripe, { backgroundColor: colors.accent }]} />
            <Text numberOfLines={2} style={styles.packName}>{name}</Text>
            <Text style={styles.packCaption}>PHARMACY ESSENTIALS</Text>
            <View style={styles.packPills}>
              <View style={[styles.packPill, { backgroundColor: colors.accent }]} />
              <View style={[styles.packPill, { backgroundColor: colors.detail }]} />
              <View style={[styles.packPill, { backgroundColor: colors.accent }]} />
            </View>
          </View>
          <View style={[styles.artworkDot, { backgroundColor: colors.detail }]} />
        </>
      )}
    </View>
  );
}

function QuantityControl({
  quantity,
  onDecrease,
  onIncrease,
  compact = false,
}: {
  quantity: number;
  onDecrease: () => void;
  onIncrease: () => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.quantityControl, compact && styles.compactQuantityControl]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove one from cart"
        onPress={onDecrease}
        style={styles.quantityButton}
      >
        <AppIcon name="Minus" size={14} color={palette.emeraldDark} />
      </Pressable>
      <Text style={styles.quantityValue}>{quantity}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add one to cart"
        onPress={onIncrease}
        style={[styles.quantityButton, styles.quantityAddButton]}
      >
        <AppIcon name="Plus" size={14} color={palette.white} />
      </Pressable>
    </View>
  );
}

function MedicineCard({
  medicine,
  index,
  quantity,
  isFavorite,
  onOpen,
  onToggleFavorite,
  onAdd,
  onDecrease,
  onIncrease,
}: {
  medicine: ShopMedicine;
  index: number;
  quantity: number;
  isFavorite: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onAdd: () => void;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  const manufacturer = getMedicineText(medicine, ["manufacturer", "manufacturerName", "brandName", "brand"]);
  const category = getMedicineText(medicine, ["category", "type"]) || "Pharmacy medicine";
  const strength = getMedicineText(medicine, ["strength"]);
  const dosageForm = getMedicineText(medicine, ["dosageForm", "form"]);
  const packSize = getMedicineText(medicine, ["packSize", "packageSize"]);
  const rating = getMedicineNumber(medicine, ["rating", "averageRating"]);
  const reviewCount = getMedicineReviewCount(medicine);
  const price = getMedicineNumber(medicine, ["price", "sellingPrice", "salePrice", "unitPrice"]);
  const oldPrice = getMedicineNumber(medicine, ["oldPrice", "originalPrice", "mrp", "listPrice"]);
  const discountPercent = oldPrice !== null && price !== null && oldPrice > price
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : getMedicineNumber(medicine, ["discountPercent"]);
  const imageUri = getMedicineImages(medicine)[0];

  return (
    <View style={styles.productCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Quick view ${medicine.name}`}
        onPress={onOpen}
        style={({ pressed }) => [styles.artworkButton, pressed && styles.pressed]}
      >
        <MedicineArtwork name={medicine.name} index={index} imageUri={imageUri} />
      </Pressable>
      <View style={[styles.stockBadge, !medicine.inStock && styles.stockBadgeUnavailable]}>
        <View style={[styles.stockBadgeDot, !medicine.inStock && styles.stockBadgeDotUnavailable]} />
        <Text style={styles.stockBadgeText}>{medicine.inStock ? "In stock" : "Unavailable"}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isFavorite ? `Remove ${medicine.name} from favorites` : `Add ${medicine.name} to favorites`}
        accessibilityState={{ selected: isFavorite }}
        onPress={onToggleFavorite}
        style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}
      >
        <AppIcon
          name="Heart"
          size={18}
          color={isFavorite ? "#d64c5d" : palette.muted}
          fill={isFavorite ? "#d64c5d" : "none"}
        />
      </Pressable>

      <View style={styles.productInfo}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text numberOfLines={2} style={styles.productName}>{medicine.name}</Text>
        </Pressable>
        {manufacturer ? <Text numberOfLines={1} style={styles.productManufacturer}>{manufacturer}</Text> : null}
        <Text style={styles.productCategory}>{category}</Text>
        {rating !== null || reviewCount !== null ? (
          <View style={styles.ratingRow}>
            <AppIcon name="Star" size={13} color="#f4af24" fill="#f4af24" />
            <Text style={styles.ratingText}>{rating?.toFixed(1) || "—"}</Text>
            {reviewCount !== null ? <Text style={styles.reviewCount}>({reviewCount} reviews)</Text> : null}
          </View>
        ) : null}
        {strength || dosageForm || packSize ? (
          <View style={styles.productTags}>
            {strength ? <Text style={styles.productTag}>{strength}</Text> : null}
            {dosageForm ? <Text style={styles.productTag}>{dosageForm}</Text> : null}
            {packSize ? <Text style={styles.productTag}>{packSize}</Text> : null}
          </View>
        ) : null}
        {price !== null ? (
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>৳ {price.toFixed(2)}</Text>
            {oldPrice !== null && oldPrice > price ? (
              <Text style={styles.oldPrice}>৳ {oldPrice.toFixed(2)}</Text>
            ) : null}
            {discountPercent !== null && discountPercent > 0 ? (
              <Text style={styles.discountBadge}>{Math.round(discountPercent)}% OFF</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.cardActions}>
          {quantity > 0 ? (
            <QuantityControl
              compact
              quantity={quantity}
              onDecrease={onDecrease}
              onIncrease={onIncrease}
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={!medicine.inStock}
            onPress={onAdd}
            style={({ pressed }) => [
              styles.addButton,
              styles.cardAddButton,
              !medicine.inStock && styles.disabledAddButton,
              pressed && medicine.inStock && styles.pressed,
            ]}
          >
            <AppIcon
              name="ShoppingCart"
              size={14}
              color={medicine.inStock ? palette.emeraldDark : "#89928e"}
            />
            <Text style={[styles.addButtonText, !medicine.inStock && styles.disabledAddText]}>
              {medicine.inStock ? (quantity > 0 ? "Add one more" : "Add to cart") : "Unavailable"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Quick view ${medicine.name}`}
            onPress={onOpen}
            style={({ pressed }) => [styles.quickViewButton, pressed && styles.pressed]}
          >
            <AppIcon name="Eye" size={14} color={palette.emeraldDark} />
            <Text style={styles.quickViewButtonText}>Quick view</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function CustomerShop() {
  const { width } = useWindowDimensions();
  const [medicines, setMedicines] = useState<ShopMedicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const {
    cart,
    wishlist: favorites,
    persistenceError,
    toggleWishlist,
    updateQuantity,
  } = useCart();
  const [selectedMedicine, setSelectedMedicine] = useState<ShopMedicine | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quickViewTab, setQuickViewTab] = useState<"Details" | "Usage & Dosage" | "Side Effects" | "Reviews">("Details");
  const [cartVisible, setCartVisible] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadMedicines = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const products = await getShopMedicines();
        if (isMounted) setMedicines(products);
      } catch (error) {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : "Unable to load medicines.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void loadMedicines();
    return () => {
      isMounted = false;
    };
  }, [reloadCount]);

  const visibleMedicines = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return medicines.filter((medicine) => {
      if (normalizedQuery && !medicine.name.toLocaleLowerCase().includes(normalizedQuery)) {
        return false;
      }
      if (filter === "inStock" && !medicine.inStock) return false;
      if (filter === "favorites" && !favorites.has(medicine.id)) return false;
      return true;
    });
  }, [filter, favorites, medicines, query]);

  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const cartMedicines = medicines.filter((medicine) => cart[medicine.id] > 0);
  const cartSubtotal = cartMedicines.reduce((total, medicine) => {
    const price = getMedicineNumber(medicine, ["price", "sellingPrice", "salePrice", "unitPrice"]);
    return price === null ? total : total + price * cart[medicine.id];
  }, 0);
  const cartHasMissingPrice = cartMedicines.some(
    (medicine) => getMedicineNumber(medicine, ["price", "sellingPrice", "salePrice", "unitPrice"]) === null,
  );
  const selectedImages = selectedMedicine ? getMedicineImages(selectedMedicine) : [];
  const selectedImageUri = selectedImages[selectedImageIndex] || selectedImages[0];
  const selectedRating = selectedMedicine
    ? getMedicineNumber(selectedMedicine, ["rating", "averageRating"])
    : null;
  const selectedReviewCount = selectedMedicine ? getMedicineReviewCount(selectedMedicine) : null;
  const selectedPrice = selectedMedicine
    ? getMedicineNumber(selectedMedicine, ["price", "sellingPrice", "salePrice", "unitPrice"])
    : null;
  const selectedOldPrice = selectedMedicine
    ? getMedicineNumber(selectedMedicine, ["oldPrice", "originalPrice", "mrp", "listPrice"])
    : null;
  const selectedDiscountPercent = selectedOldPrice !== null && selectedPrice !== null && selectedOldPrice > selectedPrice
    ? Math.round(((selectedOldPrice - selectedPrice) / selectedOldPrice) * 100)
    : selectedMedicine
      ? getMedicineNumber(selectedMedicine, ["discountPercent"])
      : null;
  const selectedDescription = selectedMedicine
    ? getMedicineText(selectedMedicine, ["description", "productDescription", "details"])
    : null;
  const selectedManufacturer = selectedMedicine
    ? getMedicineText(selectedMedicine, ["manufacturer", "manufacturerName", "brandName", "brand"])
    : null;
  const selectedStrength = selectedMedicine ? getMedicineText(selectedMedicine, ["strength"]) : null;
  const selectedDosageForm = selectedMedicine
    ? getMedicineText(selectedMedicine, ["dosageForm", "form"])
    : null;
  const selectedPackSize = selectedMedicine
    ? getMedicineText(selectedMedicine, ["packSize", "packageSize"])
    : null;
  const selectedDetails = selectedMedicine ? getMedicineDetails(selectedMedicine) : [];

  const openMedicine = (medicine: ShopMedicine) => {
    setSelectedImageIndex(0);
    setQuickViewTab("Details");
    setSelectedMedicine(medicine);
  };
  const columnBasis = width < 520 ? "100%" : width < 900 ? "47%" : "31%";

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.shell}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/customer-dashboard")}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <AppIcon name="ArrowLeft" size={18} color={palette.emeraldDark} />
              <Text style={styles.backLabel}>Home</Text>
            </Pressable>
            <Text style={styles.headerBrand}>PharmaCare</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open cart, ${cartCount} items`}
              onPress={() => setCartVisible(true)}
              style={({ pressed }) => [styles.cartButton, pressed && styles.pressed]}
            >
              <AppIcon name="ShoppingCart" size={17} color={palette.emeraldDark} />
              <Text style={styles.cartLabel}>Cart</Text>
              {cartCount > 0 ? (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>

          <View style={styles.content}>
            <View style={styles.intro}>
              <View style={styles.introText}>
                <Text style={styles.eyebrow}>YOUR LOCAL PHARMACY</Text>
                <Text style={styles.title}>Medicine shop</Text>
                <Text style={styles.subtitle}>
                  Find what you need and check availability at a glance.
                </Text>
              </View>
              <View style={styles.introIllustration}>
                <View style={styles.introCrossHorizontal} />
                <View style={styles.introCrossVertical} />
              </View>
            </View>

            <View style={styles.searchBox}>
              <AppIcon name="Search" size={17} color={palette.emeraldDark} />
              <TextInput
                accessibilityLabel="Search medicines"
                placeholder="Search medicines..."
                placeholderTextColor={palette.muted}
                value={query}
                onChangeText={setQuery}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                style={styles.searchInput}
              />
              {query ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => setQuery("")}
                  style={styles.clearSearch}
                >
                  <AppIcon name="X" size={14} color={palette.muted} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.toolbar}>
              <View style={styles.filters}>
                <FilterButton label="All medicines" selected={filter === "all"} onPress={() => setFilter("all")} />
                <FilterButton label="In stock" selected={filter === "inStock"} onPress={() => setFilter("inStock")} />
                <FilterButton label="Favorites" selected={filter === "favorites"} onPress={() => setFilter("favorites")} />
              </View>
              <Text style={styles.resultCount}>
                {loading ? " " : `${visibleMedicines.length} ${visibleMedicines.length === 1 ? "item" : "items"}`}
              </Text>
            </View>

            {loading ? (
              <View style={styles.stateCard}>
                <ActivityIndicator size="large" color={palette.emerald} />
                <Text style={styles.stateTitle}>Loading medicines...</Text>
                <Text style={styles.stateCopy}>Fetching the latest pharmacy catalog.</Text>
              </View>
            ) : loadError ? (
              <View style={styles.stateCard}>
                <View style={styles.stateIconError}>
                  <AppIcon name="AlertCircle" size={22} color={palette.red} />
                </View>
                <Text style={styles.stateTitle}>We couldn&apos;t load the shop</Text>
                <Text style={styles.stateCopy}>{loadError}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setReloadCount((count) => count + 1)}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Try again</Text>
                </Pressable>
              </View>
            ) : visibleMedicines.length === 0 ? (
              <View style={styles.stateCard}>
                <View style={styles.stateIcon}>
                  <AppIcon name="Search" size={21} color={palette.emeraldDark} />
                </View>
                <Text style={styles.stateTitle}>
                  {filter === "favorites"
                    ? "No favorites yet"
                    : query
                      ? "No medicines found"
                      : "The shop is not stocked yet"}
                </Text>
                <Text style={styles.stateCopy}>
                  {filter === "favorites"
                    ? "Tap the heart on a medicine card to save it here."
                    : query
                      ? "Try another search or clear the search field."
                      : "The pharmacy has not added any medicines to the catalog yet. Please check back later."}
                </Text>
                {query ? (
                  <Pressable onPress={() => setQuery("")} style={styles.retryButton}>
                    <Text style={styles.retryButtonText}>Clear search</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={styles.productGrid}>
                {visibleMedicines.map((medicine) => {
                  const originalIndex = medicines.findIndex((item) => item.id === medicine.id);
                  return (
                    <View key={medicine.id} style={[styles.productColumn, { flexBasis: columnBasis }]}>
                      <MedicineCard
                        medicine={medicine}
                        index={originalIndex}
                        quantity={cart[medicine.id] || 0}
                        isFavorite={favorites.has(medicine.id)}
                        onOpen={() => openMedicine(medicine)}
                        onToggleFavorite={() => toggleWishlist(medicine.id)}
                        onAdd={() => updateQuantity(medicine.id, 1)}
                        onDecrease={() => updateQuantity(medicine.id, -1)}
                        onIncrease={() => updateQuantity(medicine.id, 1)}
                      />
                    </View>
                  );
                })}
              </View>
            )}

            {persistenceError ? (
              <Text accessibilityRole="alert" style={styles.persistenceError}>
                {persistenceError}
              </Text>
            ) : null}

            <View style={styles.safetyNote}>
              <AppIcon name="Info" size={15} color={palette.emeraldDark} />
              <Text style={styles.safetyText}>
                Availability is shown for browsing only. Ask a pharmacist for advice about any medicine.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        transparent
        visible={selectedMedicine !== null}
        animationType="fade"
        onRequestClose={() => setSelectedMedicine(null)}
      >
        <View style={[styles.modalRoot, width < 600 && styles.modalRootCompact]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close medicine details"
            onPress={() => setSelectedMedicine(null)}
            style={styles.modalBackdrop}
          />
          {selectedMedicine ? (
            <View style={[styles.dialog, styles.quickViewDialog, width < 700 && styles.quickViewDialogCompact]}>
              <View style={styles.dialogHeader}>
                <Text style={styles.dialogTitle}>Quick view</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={() => setSelectedMedicine(null)}
                  style={styles.closeButton}
                >
                  <AppIcon name="X" size={17} color={palette.muted} />
                </Pressable>
              </View>
              <ScrollView
                style={styles.quickViewScroll}
                contentContainerStyle={styles.quickViewContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={[styles.quickViewTop, width < 700 && styles.quickViewTopCompact]}>
                  <View style={[styles.galleryColumn, width < 700 && styles.galleryColumnCompact]}>
                    <View style={styles.quickViewImageFrame}>
                      <MedicineArtwork
                        name={selectedMedicine.name}
                        index={Math.max(0, medicines.findIndex((item) => item.id === selectedMedicine.id))}
                        imageUri={selectedImageUri}
                        large
                      />
                    </View>
                    {selectedImages.length > 1 ? (
                      <View style={styles.thumbnailRow}>
                        {selectedImages.map((uri, imageIndex) => (
                          <Pressable
                            key={`${uri}-${imageIndex}`}
                            accessibilityRole="button"
                            accessibilityLabel={`View product image ${imageIndex + 1}`}
                            onPress={() => setSelectedImageIndex(imageIndex)}
                            style={[
                              styles.thumbnailButton,
                              selectedImageIndex === imageIndex && styles.thumbnailButtonSelected,
                            ]}
                          >
                            <Image source={{ uri }} resizeMode="contain" style={styles.thumbnailImage} />
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.quickViewInfo}>
                    <View style={[styles.stockBadge, styles.detailStockBadge, !selectedMedicine.inStock && styles.stockBadgeUnavailable]}>
                      <View style={[styles.stockBadgeDot, !selectedMedicine.inStock && styles.stockBadgeDotUnavailable]} />
                      <Text style={styles.stockBadgeText}>
                        {selectedMedicine.inStock ? "In stock" : "Unavailable"}
                      </Text>
                    </View>
                    <Text style={styles.detailName}>{selectedMedicine.name}</Text>
                    {selectedManufacturer ? (
                      <Text style={styles.detailManufacturer}>{selectedManufacturer}</Text>
                    ) : null}
                    {selectedRating !== null || selectedReviewCount !== null ? (
                      <View style={styles.ratingRow}>
                        <AppIcon name="Star" size={13} color="#f4af24" fill="#f4af24" />
                        <Text style={styles.ratingText}>{selectedRating?.toFixed(1) || "—"}</Text>
                        {selectedReviewCount !== null ? (
                          <Text style={styles.reviewCount}>({selectedReviewCount} reviews)</Text>
                        ) : null}
                      </View>
                    ) : null}
                    {selectedPrice !== null ? (
                      <View style={styles.detailPriceRow}>
                        <Text style={styles.detailPrice}>৳ {selectedPrice.toFixed(2)}</Text>
                        {selectedOldPrice !== null && selectedOldPrice > selectedPrice ? (
                          <Text style={styles.oldPrice}>৳ {selectedOldPrice.toFixed(2)}</Text>
                        ) : null}
                        {selectedDiscountPercent !== null && selectedDiscountPercent > 0 ? (
                          <Text style={styles.discountBadge}>{Math.round(selectedDiscountPercent)}% OFF</Text>
                        ) : null}
                      </View>
                    ) : null}
                    {selectedDescription ? (
                      <Text style={styles.detailDescription}>{selectedDescription}</Text>
                    ) : null}

                    {selectedStrength || selectedDosageForm || selectedPackSize ? (
                      <View style={styles.factGrid}>
                        {[
                          ["Strength", selectedStrength],
                          ["Dosage form", selectedDosageForm],
                          ["Pack size", selectedPackSize],
                        ].filter((fact): fact is [string, string] => fact[1] !== null).map(([label, value]) => (
                          <View key={label} style={styles.factItem}>
                            <View style={styles.factIcon}>
                              <AppIcon
                                name={label === "Strength" ? "Pill" : label === "Pack size" ? "Package" : "Clock3"}
                                size={14}
                                color={palette.emeraldDark}
                              />
                            </View>
                            <View style={styles.factCopy}>
                              <Text style={styles.factValue}>{value}</Text>
                              <Text style={styles.factLabel}>{label}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.quickViewTabs}
                  contentContainerStyle={styles.quickViewTabsContent}
                >
                  {(["Details", "Usage & Dosage", "Side Effects", "Reviews"] as const).map((tab) => (
                    <Pressable
                      key={tab}
                      accessibilityRole="button"
                      accessibilityState={{ selected: quickViewTab === tab }}
                      onPress={() => setQuickViewTab(tab)}
                      style={[styles.quickViewTab, quickViewTab === tab && styles.quickViewTabSelected]}
                    >
                      <Text style={[styles.quickViewTabText, quickViewTab === tab && styles.quickViewTabTextSelected]}>
                        {tab}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <View style={styles.detailPanel}>
                  {quickViewTab === "Details" ? (
                    selectedDetails.length > 0 ? selectedDetails.map(([label, value]) => (
                      <View key={label} style={styles.detailRow}>
                        <Text style={styles.detailRowLabel}>{label}</Text>
                        <Text style={styles.detailRowValue}>{value}</Text>
                      </View>
                    )) : (
                      <Text style={styles.emptyDetailText}>Additional product information has not been added to this listing yet.</Text>
                    )
                  ) : quickViewTab === "Usage & Dosage" ? (
                    <Text style={styles.emptyDetailText}>
                      {getMedicineText(selectedMedicine, ["usage", "dosage", "directions", "howToUse", "instructions"]) ||
                        "Follow the product label and consult a pharmacist for guidance on use."}
                    </Text>
                  ) : quickViewTab === "Side Effects" ? (
                    <Text style={styles.emptyDetailText}>
                      {getMedicineText(selectedMedicine, ["sideEffects", "sideEffect", "warnings", "precautions"]) ||
                        "Refer to the product leaflet and ask a pharmacist about possible side effects or precautions."}
                    </Text>
                  ) : (
                    <View style={styles.reviewsPanel}>
                      {selectedRating !== null ? (
                        <View style={styles.reviewsSummary}>
                          <AppIcon name="Star" size={14} color="#f4af24" fill="#f4af24" />
                          <Text style={styles.reviewsSummaryText}>
                            {selectedRating.toFixed(1)}
                            {selectedReviewCount !== null ? ` · ${selectedReviewCount} reviews` : ""}
                          </Text>
                        </View>
                      ) : null}
                      <Text style={styles.emptyDetailText}>
                        {selectedReviewCount ? "Customer reviews are not available in this catalog view." : "No customer reviews have been added to this product yet."}
                      </Text>
                    </View>
                  )}
                </View>
              </ScrollView>

              <View style={styles.quickViewActions}>
                <QuantityControl
                  compact
                  quantity={cart[selectedMedicine.id] || 0}
                  onDecrease={() => updateQuantity(selectedMedicine.id, -1)}
                  onIncrease={() => updateQuantity(selectedMedicine.id, 1)}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={!selectedMedicine.inStock}
                  onPress={() => {
                    updateQuantity(selectedMedicine.id, 1);
                  }}
                  style={[styles.primaryButton, styles.quickViewAddButton, !selectedMedicine.inStock && styles.disabledAddButton]}
                >
                  <Text style={[styles.primaryButtonText, !selectedMedicine.inStock && styles.disabledAddText]}>
                    {selectedMedicine.inStock ? "Add to cart" : "Unavailable"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={favorites.has(selectedMedicine.id) ? "Remove from wishlist" : "Add to wishlist"}
                  accessibilityState={{ selected: favorites.has(selectedMedicine.id) }}
                  onPress={() => toggleWishlist(selectedMedicine.id)}
                  style={[styles.wishlistButton, favorites.has(selectedMedicine.id) && styles.wishlistButtonSelected]}
                >
                  <View style={styles.wishlistActionContent}>
                    <AppIcon
                      name="Heart"
                      size={14}
                      color={favorites.has(selectedMedicine.id) ? "#d64c5d" : palette.emeraldDark}
                      fill={favorites.has(selectedMedicine.id) ? "#d64c5d" : "none"}
                    />
                    <Text style={[styles.wishlistButtonText, favorites.has(selectedMedicine.id) && styles.wishlistButtonTextSelected]}>
                      {favorites.has(selectedMedicine.id) ? "Saved" : "Wishlist"}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        transparent
        visible={cartVisible}
        animationType="fade"
        onRequestClose={() => setCartVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close cart"
            onPress={() => setCartVisible(false)}
            style={styles.modalBackdrop}
          />
          <View style={styles.dialog}>
            <View style={styles.dialogHeader}>
              <Text style={styles.dialogTitle}>Your cart ({cartCount})</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close cart"
                onPress={() => setCartVisible(false)}
                style={styles.closeButton}
              >
                <AppIcon name="X" size={17} color={palette.muted} />
              </Pressable>
            </View>
            {cartMedicines.length === 0 ? (
              <View style={styles.cartEmpty}>
                <AppIcon name="ShoppingCart" size={24} color={palette.emerald} />
                <Text style={styles.stateTitle}>Your cart is empty</Text>
                <Text style={styles.stateCopy}>Add an in-stock medicine to keep it on your list.</Text>
              </View>
            ) : (
              <ScrollView style={styles.cartList} showsVerticalScrollIndicator={false}>
                {cartMedicines.map((medicine) => (
                  <View key={medicine.id} style={styles.cartRow}>
                    <View style={styles.cartProductIcon}>
                      <AppIcon name="Pill" size={17} color={palette.emeraldDark} />
                    </View>
                    <View style={styles.cartProductCopy}>
                      <Text numberOfLines={2} style={styles.cartProductName}>{medicine.name}</Text>
                      <Text style={[styles.cartStock, !medicine.inStock && styles.outOfStockText]}>
                        {medicine.inStock ? "Availability can change" : "Now out of stock"}
                      </Text>
                    </View>
                    <QuantityControl
                      quantity={cart[medicine.id] || 0}
                      onDecrease={() => updateQuantity(medicine.id, -1)}
                      onIncrease={() => updateQuantity(medicine.id, 1)}
                    />
                  </View>
                ))}
              </ScrollView>
            )}
            {cartMedicines.length > 0 ? (
              <>
                <View style={styles.cartTotalRow}>
                  <Text style={styles.cartTotalLabel}>Subtotal</Text>
                  <Text style={styles.cartTotalValue}>
                    {cartHasMissingPrice ? "Confirm at checkout" : `৳ ${cartSubtotal.toFixed(2)}`}
                  </Text>
                </View>
                <View style={styles.cartNotice}>
                  <Text style={styles.cartNoticeText}>
                    Final prices and availability are confirmed securely at checkout.
                  </Text>
                </View>
              </>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (cartMedicines.length === 0) {
                  setCartVisible(false);
                  return;
                }
                setCartVisible(false);
                router.push("/checkout");
              }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>
                {cartMedicines.length === 0 ? "Continue browsing" : "Continue to checkout"}
              </Text>
            </Pressable>
            {cartMedicines.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setCartVisible(false)}
                style={styles.continueShoppingButton}
              >
                <Text style={styles.continueShoppingText}>Continue browsing</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function FilterButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterButton,
        selected && styles.filterButtonSelected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function ShopScreen() {
  return (
    <RoleGuard
      allowedRoles={customerRoles}
      render={() => <CustomerShop />}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  persistenceError: {
    marginTop: 12,
    color: palette.red,
    fontSize: 12,
    lineHeight: 18,
  },
  cartTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  cartTotalLabel: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  cartTotalValue: {
    color: palette.emeraldDark,
    fontSize: 15,
    fontWeight: "800",
  },
  continueShoppingButton: {
    alignItems: "center",
    paddingVertical: 12,
  },
  continueShoppingText: {
    color: palette.emeraldDark,
    fontSize: 13,
    fontWeight: "700",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    paddingBottom: 28,
  },
  shell: {
    width: "100%",
    maxWidth: 1180,
    flex: 1,
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: palette.white,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  backButton: {
    minWidth: 80,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
  },
  backLabel: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  headerBrand: {
    color: palette.emeraldDark,
    fontSize: 16,
    fontWeight: "800",
  },
  cartButton: {
    minWidth: 80,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  cartIcon: {
    color: palette.emeraldDark,
    fontSize: 17,
  },
  cartLabel: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "700",
  },
  cartBadge: {
    minWidth: 19,
    height: 19,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: palette.emerald,
  },
  cartBadgeText: {
    color: palette.white,
    fontSize: 10,
    fontWeight: "800",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  intro: {
    minHeight: 120,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 18,
    backgroundColor: "#e3f7ef",
  },
  introText: {
    flex: 1,
  },
  eyebrow: {
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  title: {
    marginTop: 6,
    color: palette.text,
    fontSize: 26,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 5,
    color: palette.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  introIllustration: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#c9efdd",
    transform: [{ rotate: "6deg" }],
  },
  introCrossHorizontal: {
    position: "absolute",
    width: 27,
    height: 9,
    borderRadius: 5,
    backgroundColor: palette.emerald,
  },
  introCrossVertical: {
    position: "absolute",
    width: 9,
    height: 27,
    borderRadius: 5,
    backgroundColor: palette.emerald,
  },
  searchBox: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    color: palette.text,
    fontSize: 13,
  },
  clearSearch: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: palette.background,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 17,
    marginBottom: 12,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  filterButton: {
    minHeight: 33,
    justifyContent: "center",
    borderRadius: 18,
    paddingHorizontal: 12,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
  },
  filterButtonSelected: {
    backgroundColor: palette.emeraldDark,
    borderColor: palette.emeraldDark,
  },
  filterText: {
    color: palette.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  filterTextSelected: {
    color: palette.white,
  },
  resultCount: {
    color: palette.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 12,
  },
  productColumn: {
    flexGrow: 0,
    flexShrink: 1,
    minWidth: 0,
  },
  productCard: {
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
    shadowColor: "#123129",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  artworkButton: {
    padding: 9,
  },
  artwork: {
    height: 166,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  largeArtwork: {
    height: 250,
    borderRadius: 12,
  },
  artworkImage: {
    ...StyleSheet.absoluteFill,
    width: "100%",
    height: "100%",
  },
  artworkTop: {
    position: "absolute",
    top: 10,
    left: 11,
    right: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  artworkBrand: {
    fontSize: 7,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  artworkMark: {
    width: 21,
    height: 21,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  artworkMarkText: {
    fontSize: 15,
    fontWeight: "700",
  },
  medicinePack: {
    width: 94,
    height: 105,
    overflow: "hidden",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 13,
    backgroundColor: palette.white,
    transform: [{ rotate: "-4deg" }],
    elevation: 3,
    shadowColor: "#123129",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
  },
  largeMedicinePack: {
    width: 150,
    height: 165,
    paddingHorizontal: 12,
    paddingTop: 19,
  },
  packStripe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 7,
  },
  packName: {
    maxHeight: 34,
    color: palette.text,
    fontSize: 9,
    fontWeight: "800",
    lineHeight: 12,
  },
  packCaption: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 5,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  packPills: {
    flexDirection: "row",
    gap: 4,
    marginTop: 9,
  },
  packPill: {
    width: 19,
    height: 8,
    borderRadius: 5,
  },
  artworkDot: {
    position: "absolute",
    right: -14,
    bottom: -19,
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  stockBadge: {
    position: "absolute",
    top: 17,
    left: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: "#12a879",
  },
  stockBadgeUnavailable: {
    backgroundColor: "#87948e",
  },
  stockBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ffffff",
  },
  stockBadgeDotUnavailable: {
    backgroundColor: "#e7eeea",
  },
  stockBadgeText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  favoriteButton: {
    position: "absolute",
    top: 17,
    right: 17,
    width: 31,
    height: 31,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  productInfo: {
    paddingHorizontal: 13,
    paddingBottom: 12,
  },
  availabilityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.green,
  },
  outOfStockDot: {
    backgroundColor: "#a1aaa5",
  },
  availabilityText: {
    color: palette.green,
    fontSize: 9,
    fontWeight: "700",
  },
  outOfStockText: {
    color: palette.muted,
  },
  productName: {
    marginTop: 2,
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 19,
  },
  productManufacturer: {
    marginTop: 3,
    color: palette.muted,
    fontSize: 10,
  },
  productCategory: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 9,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  ratingText: {
    color: palette.text,
    fontSize: 10,
    fontWeight: "700",
  },
  reviewCount: {
    color: palette.muted,
    fontSize: 9,
  },
  productTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  productTag: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: palette.emeraldDark,
    fontSize: 9,
    backgroundColor: palette.mint,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 8,
  },
  productPrice: {
    color: palette.emeraldDark,
    fontSize: 18,
    fontWeight: "800",
  },
  oldPrice: {
    color: "#87948f",
    fontSize: 10,
    textDecorationLine: "line-through",
  },
  discountBadge: {
    overflow: "hidden",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
    color: palette.white,
    fontSize: 8,
    fontWeight: "800",
    backgroundColor: "#42b981",
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 11,
  },
  addButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 0,
    borderRadius: 9,
    backgroundColor: palette.mint,
  },
  cardAddButton: {
    flex: 1,
    minWidth: 0,
  },
  addButtonText: {
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "800",
  },
  disabledAddButton: {
    backgroundColor: "#f2f4f3",
  },
  disabledAddText: {
    color: "#89928e",
  },
  quickViewButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#9bd7c4",
    paddingHorizontal: 7,
  },
  quickViewButtonText: {
    color: palette.emeraldDark,
    fontSize: 8,
    fontWeight: "700",
  },
  quantityControl: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 7,
    marginTop: 11,
    borderRadius: 9,
    padding: 3,
    backgroundColor: palette.mint,
  },
  compactQuantityControl: {
    width: 74,
    flexGrow: 0,
    flexShrink: 0,
    marginTop: 0,
    gap: 2,
  },
  quantityButton: {
    width: 29,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: palette.white,
  },
  quantityAddButton: {
    backgroundColor: palette.emeraldDark,
  },
  quantityValue: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "800",
  },
  stateCard: {
    minHeight: 230,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    borderRadius: 16,
    padding: 24,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.border,
  },
  stateIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: palette.mint,
  },
  stateIconError: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#fff0ee",
  },
  stateTitle: {
    marginTop: 12,
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },
  stateCopy: {
    maxWidth: 340,
    marginTop: 6,
    color: palette.muted,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
  },
  retryButton: {
    minHeight: 35,
    justifyContent: "center",
    marginTop: 13,
    borderRadius: 9,
    paddingHorizontal: 14,
    backgroundColor: palette.mint,
  },
  retryButtonText: {
    color: palette.emeraldDark,
    fontSize: 11,
    fontWeight: "800",
  },
  safetyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 17,
    borderRadius: 10,
    padding: 12,
    backgroundColor: "#eaf4f0",
  },
  safetyText: {
    flex: 1,
    color: palette.muted,
    fontSize: 10,
    lineHeight: 16,
  },
  modalRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalRootCompact: {
    padding: 8,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(11, 34, 27, 0.42)",
  },
  dialog: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "90%",
    borderRadius: 18,
    padding: 20,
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
    marginBottom: 12,
  },
  quickViewDialog: {
    maxWidth: 900,
    maxHeight: "92%",
    padding: 18,
  },
  quickViewDialogCompact: {
    maxWidth: 560,
    maxHeight: "96%",
    padding: 13,
  },
  quickViewScroll: {
    flexShrink: 1,
  },
  quickViewContent: {
    paddingBottom: 8,
  },
  quickViewTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 20,
  },
  quickViewTopCompact: {
    flexDirection: "column",
    gap: 14,
  },
  galleryColumn: {
    width: "40%",
  },
  galleryColumnCompact: {
    width: "100%",
  },
  quickViewImageFrame: {
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: palette.background,
  },
  thumbnailRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 9,
  },
  thumbnailButton: {
    width: 52,
    height: 45,
    overflow: "hidden",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 3,
    backgroundColor: palette.white,
  },
  thumbnailButtonSelected: {
    borderColor: palette.emerald,
    borderWidth: 2,
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },
  quickViewInfo: {
    flex: 1,
    minWidth: 0,
  },
  detailStockBadge: {
    position: "relative",
    top: 0,
    left: 0,
    alignSelf: "flex-start",
  },
  dialogTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "800",
  },
  closeButton: {
    width: 31,
    height: 31,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: palette.background,
  },
  detailName: {
    marginTop: 8,
    color: palette.text,
    fontSize: 20,
    fontWeight: "800",
  },
  detailManufacturer: {
    marginTop: 4,
    color: palette.muted,
    fontSize: 11,
  },
  detailPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  detailPrice: {
    color: palette.emeraldDark,
    fontSize: 24,
    fontWeight: "800",
  },
  detailDescription: {
    marginTop: 10,
    color: palette.muted,
    fontSize: 11,
    lineHeight: 18,
  },
  factGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  factItem: {
    minWidth: 100,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 9,
    padding: 8,
    backgroundColor: palette.background,
  },
  factIcon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#d9f4e9",
  },
  factCopy: {
    flex: 1,
    minWidth: 0,
  },
  factValue: {
    color: palette.text,
    fontSize: 10,
    fontWeight: "700",
  },
  factLabel: {
    marginTop: 2,
    color: palette.muted,
    fontSize: 8,
  },
  quickViewTabs: {
    flexDirection: "row",
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  quickViewTabsContent: {
    flexDirection: "row",
    gap: 16,
  },
  quickViewTab: {
    minHeight: 37,
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  quickViewTabSelected: {
    borderBottomColor: palette.emerald,
  },
  quickViewTabText: {
    color: palette.muted,
    fontSize: 9,
    fontWeight: "600",
  },
  quickViewTabTextSelected: {
    color: palette.emeraldDark,
    fontWeight: "800",
  },
  detailPanel: {
    minHeight: 75,
    paddingVertical: 10,
  },
  detailRow: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 4,
  },
  detailRowLabel: {
    width: "35%",
    color: palette.muted,
    fontSize: 10,
  },
  detailRowValue: {
    flex: 1,
    color: palette.text,
    fontSize: 10,
  },
  emptyDetailText: {
    color: palette.muted,
    fontSize: 11,
    lineHeight: 18,
  },
  reviewsPanel: {
    gap: 8,
  },
  reviewsSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reviewsSummaryText: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "700",
  },
  quickViewActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: 12,
  },
  primaryButton: {
    minHeight: 43,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    borderRadius: 10,
    paddingHorizontal: 16,
    backgroundColor: palette.emeraldDark,
  },
  primaryButtonText: {
    color: palette.white,
    fontSize: 11,
    fontWeight: "800",
  },
  quickViewAddButton: {
    flex: 1,
    marginTop: 0,
  },
  wishlistButton: {
    minHeight: 43,
    minWidth: 104,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#9bd7c4",
    paddingHorizontal: 10,
  },
  wishlistButtonSelected: {
    backgroundColor: palette.mint,
  },
  wishlistActionContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  wishlistButtonText: {
    color: palette.emeraldDark,
    fontSize: 9,
    fontWeight: "700",
  },
  wishlistButtonTextSelected: {
    color: "#d64c5d",
  },
  cartEmpty: {
    alignItems: "center",
    paddingVertical: 15,
  },
  cartList: {
    maxHeight: 320,
  },
  cartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderTopWidth: 1,
    borderColor: palette.border,
    paddingVertical: 11,
  },
  cartProductIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.mint,
  },
  cartProductCopy: {
    flex: 1,
  },
  cartProductName: {
    color: palette.text,
    fontSize: 10,
    fontWeight: "700",
  },
  cartStock: {
    marginTop: 3,
    color: palette.muted,
    fontSize: 9,
  },
  cartNotice: {
    marginTop: 12,
    borderRadius: 9,
    padding: 10,
    backgroundColor: palette.background,
  },
  cartNoticeText: {
    color: palette.muted,
    fontSize: 10,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.75,
  },
});
