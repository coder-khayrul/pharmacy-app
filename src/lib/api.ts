const defaultApiUrl = "https://pharmacy-server-chi.vercel.app/api";

export const getApiUrl = () => {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  return configuredUrl ? configuredUrl.replace(/\/$/, "") : defaultApiUrl;
};

export type UserProfileData = {
  uid: string;
  role: "customer" | "staff" | "admin";
  email: string;
  name: string;
  phoneNumber: string;
  gender: string;
  dateOfBirth: string;
  address: string;
  avatarDataUrl: string;
};

export type UserProfileUpdate = Pick<UserProfileData, "name" | "phoneNumber"> &
  Partial<Pick<UserProfileData, "gender" | "dateOfBirth" | "address">>;

const userProfileRequest = async <T,>(
  path: string,
  idToken: string,
  method: "GET" | "PUT" | "DELETE",
  body?: string | UserProfileUpdate,
  contentType = "application/json",
): Promise<T> => {
  const url = `${getApiUrl()}/${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${idToken}`,
        ...(body !== undefined ? { "Content-Type": contentType } : {}),
      },
      ...(body !== undefined
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail} Check that the API is running and that your device is on the same network.`);
  }

  const data = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new Error(data.message || "Unable to update your profile.");
  return data;
};

export const getUserProfile = (idToken: string) =>
  userProfileRequest<{ profile: UserProfileData }>("auth/profile", idToken, "GET");

export const updateUserProfile = (idToken: string, profile: UserProfileUpdate) =>
  userProfileRequest<{ profile: UserProfileData }>("auth/profile", idToken, "PUT", profile);

export const updateUserAvatar = (idToken: string, base64Jpeg: string) =>
  userProfileRequest<{ avatarDataUrl: string }>(
    "auth/profile/avatar",
    idToken,
    "PUT",
    base64Jpeg,
    "text/plain",
  );

export const deleteCustomerAccount = (idToken: string) =>
  userProfileRequest<{ deleted: true }>("auth/me", idToken, "DELETE");

export type MedicineInventoryItem = {
  id: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
  expiryDate?: string | null;
};

export type StaffDashboardOverview = {
  todayOrders: number;
  pendingOrders: number;
  lowStockMedicines: number;
  expiringMedicines: number;
};

export type AdminDashboardOverview = {
  totalMedicines: number;
  staffMembers: number;
  todayOrders: number;
  todaySales: number;
  lowStockMedicines: number;
  expiringMedicines: number;
  recentOrders: StaffOrder[];
};

export type AdminMedicine = MedicineInventoryItem & {
  price: number | null;
  active: boolean;
};

export type AdminStaffMember = {
  id: string;
  email: string;
  name: string;
  active: boolean;
  source: "managed" | "configuration";
};

export type AdminReport = {
  days: number;
  totalOrders: number;
  paidOrders: number;
  totalSales: number;
  dailyTotals: Array<{
    date: string;
    orders: number;
    paidOrders: number;
    sales: number;
  }>;
};

export type StaffOrder = {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentStatus: string;
  paymentMethod: CheckoutPaymentMethod;
  paymentStatus: CheckoutOrder["paymentStatus"];
  invoiceEmailStatus?: "sending" | "sent" | "failed";
  customer: { name: string; phone: string };
  bkashSenderNumber?: string;
  bkashTransactionId?: string;
  bkashSubmittedAmount?: number | null;
  items: Array<{ name: string; quantity: number }>;
  total: number;
  createdAt: string;
};

export type ShopMedicine = {
  id: string;
  name: string;
  inStock: boolean;
  [key: string]: unknown;
};

export type ProductReview = {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

export type ProductReviewsResponse = {
  averageRating: number | null;
  reviewCount: number;
  reviews: ProductReview[];
  ownReview: ProductReview | null;
};

export type CustomerCart = Record<string, number>;

export type CustomerState = {
  cart: CustomerCart;
  wishlist: string[];
};

export type CheckoutPaymentMethod = "cash" | "bkash" | "stripe";

export type CheckoutLine = {
  medicineId: string;
  quantity: number;
};

export type CouponDiscountType = "percentage" | "fixed";

export type CheckoutCouponPreview = {
  code: string;
  discountType: CouponDiscountType;
  value: number;
  automaticDiscountMinor: number;
  couponDiscountMinor: number;
  discountMinor: number;
  discountSource: "coupon" | "automatic" | "none";
  totalMinor: number;
};

export type AdminCoupon = {
  id: string;
  code: string;
  discountType: CouponDiscountType;
  value: number;
  active: boolean;
  createdAt: string;
};

export type CheckoutPaymentOptions = {
  bkash: boolean;
  stripe: boolean;
  stripeCurrency: string;
  stripeUsdFallback: boolean;
};

export type CheckoutCurrencyQuote = {
  bdtTotalMinor: number;
  usdAmountMinor: number;
  rate: string;
};

export type CheckoutOrder = {
  id: string;
  status: "awaiting_payment" | "placed" | "paid" | "cancelled";
  fulfillmentStatus: string;
  paymentMethod: CheckoutPaymentMethod;
  paymentStatus: "due" | "pending" | "pending_verification" | "paid" | "cancelled" | "failed" | "rejected";
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  discountSource?: "coupon" | "automatic" | "none";
  total: number;
  currency: "BDT";
  paymentCurrency: string;
  paymentAmountMinor: number;
  currencyQuote?: CheckoutCurrencyQuote;
  customer?: { name: string; phone: string; address: string };
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
  createdAt: string;
};

const isShopMedicine = (medicine: unknown): medicine is ShopMedicine =>
  typeof medicine === "object" &&
  medicine !== null &&
  "id" in medicine &&
  typeof medicine.id === "string" &&
  "name" in medicine &&
  typeof medicine.name === "string" &&
  "inStock" in medicine &&
  typeof medicine.inStock === "boolean";

export const getShopMedicines = async (): Promise<ShopMedicine[]> => {
  const url = `${getApiUrl()}/shop/medicines`;
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail} Check that the API is running and that your device is on the same network.`);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("The pharmacy server returned an unreadable medicine catalog response.");
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("The pharmacy server returned an invalid medicine catalog response.");
  }
  if (!response.ok && "message" in data && typeof data.message === "string") {
    throw new Error(data.message);
  }
  if (!response.ok) {
    throw new Error("Unable to load the medicine catalog.");
  }
  if (
    !("medicines" in data) ||
    !Array.isArray(data.medicines) ||
    !data.medicines.every(isShopMedicine)
  ) {
    throw new Error("The pharmacy server returned an invalid medicine catalog.");
  }
  return data.medicines;
};

const isProductReview = (value: unknown): value is ProductReview =>
  typeof value === "object" &&
  value !== null &&
  "id" in value &&
  typeof value.id === "string" &&
  "customerName" in value &&
  typeof value.customerName === "string" &&
  "rating" in value &&
  typeof value.rating === "number" &&
  Number.isInteger(value.rating) &&
  value.rating >= 1 &&
  value.rating <= 5 &&
  "comment" in value &&
  typeof value.comment === "string" &&
  "createdAt" in value &&
  typeof value.createdAt === "string";

const isProductReviewsResponse = (value: unknown): value is ProductReviewsResponse =>
  typeof value === "object" &&
  value !== null &&
  "averageRating" in value &&
  (value.averageRating === null || (
    typeof value.averageRating === "number" && Number.isFinite(value.averageRating)
  )) &&
  "reviewCount" in value &&
  typeof value.reviewCount === "number" &&
  Number.isSafeInteger(value.reviewCount) &&
  value.reviewCount >= 0 &&
  "reviews" in value &&
  Array.isArray(value.reviews) &&
  value.reviews.every(isProductReview) &&
  "ownReview" in value &&
  (value.ownReview === null || isProductReview(value.ownReview));

const productReviewsRequest = async (
  idToken: string,
  medicineId: string,
  method: "GET" | "PUT",
  review?: { rating: number; comment: string },
): Promise<ProductReviewsResponse> => {
  const url = `${getApiUrl()}/shop/medicines/${encodeURIComponent(medicineId)}/reviews`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${idToken}`,
        ...(review ? { "Content-Type": "application/json" } : {}),
      },
      ...(review ? { body: JSON.stringify(review) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail}`);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof data === "object" && data !== null &&
      "message" in data && typeof data.message === "string"
      ? data.message
      : "Unable to load or submit this product review.";
    throw new Error(message);
  }
  if (!isProductReviewsResponse(data)) {
    throw new Error("The pharmacy server returned invalid product review data.");
  }
  return data;
};

export const getProductReviews = (idToken: string, medicineId: string) =>
  productReviewsRequest(idToken, medicineId, "GET");

export const submitProductReview = (
  idToken: string,
  medicineId: string,
  review: { rating: number; comment: string },
) => productReviewsRequest(idToken, medicineId, "PUT", review);

const isCustomerCart = (value: unknown): value is CustomerCart =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(([medicineId, quantity]) =>
    /^[a-f\d]{24}$/i.test(medicineId) &&
    typeof quantity === "number" &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= 50);

const isCustomerWishlist = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(
    (medicineId) => typeof medicineId === "string" && /^[a-f\d]{24}$/i.test(medicineId),
  );

const isSavedResponse = (value: unknown): value is { saved: true } =>
  typeof value === "object" &&
  value !== null &&
  "saved" in value &&
  value.saved === true;

const customerStateRequest = async (
  path: string,
  idToken: string,
  body?: Record<string, unknown>,
): Promise<unknown> => {
  const url = `${getApiUrl()}/customer/state${path ? `/${path}` : ""}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: body ? "PUT" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${idToken}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail}`);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof data === "object" && data !== null &&
      "message" in data && typeof data.message === "string"
      ? data.message
      : "Unable to save or load your customer data.";
    throw new Error(message);
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("The pharmacy server returned an invalid customer data response.");
  }
  return data;
};

export const getCustomerState = async (idToken: string): Promise<CustomerState> => {
  const data = await customerStateRequest("", idToken);
  if (
    typeof data !== "object" ||
    data === null ||
    !("cart" in data) ||
    !isCustomerCart(data.cart) ||
    !("wishlist" in data) ||
    !isCustomerWishlist(data.wishlist)
  ) {
    throw new Error("The pharmacy server returned invalid saved cart or wishlist data.");
  }
  return { cart: data.cart, wishlist: data.wishlist };
};

export const saveCustomerCart = async (idToken: string, cart: CustomerCart): Promise<void> => {
  const data = await customerStateRequest("cart", idToken, { cart });
  if (!isSavedResponse(data)) {
    throw new Error("The pharmacy server did not confirm that your cart was saved.");
  }
};

export const saveCustomerWishlist = async (idToken: string, wishlist: string[]): Promise<void> => {
  const data = await customerStateRequest("wishlist", idToken, { wishlist });
  if (!isSavedResponse(data)) {
    throw new Error("The pharmacy server did not confirm that your wishlist was saved.");
  }
};

export const getMedicines = async (idToken: string): Promise<MedicineInventoryItem[]> => {
  const url = `${getApiUrl()}/medicines`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail} Check that the API is running and that your device is on the same network.`);
  }

  const data = (await response.json().catch(() => ({}))) as {
    medicines?: MedicineInventoryItem[];
    message?: string;
  };
  if (!response.ok) {
    throw new Error(data.message || "Unable to load medicines.");
  }
  if (!Array.isArray(data.medicines)) {
    throw new Error("The pharmacy server returned an invalid medicine list.");
  }
  return data.medicines;
};

const staffRequest = async <T,>(
  path: string,
  idToken: string,
  method: "GET" | "POST" | "PATCH" = "GET",
  body?: Record<string, unknown>,
): Promise<T> => {
  const url = `${getApiUrl()}/staff/${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${idToken}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail}`);
  }
  const data = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new Error(data.message || "Unable to complete this staff action.");
  return data;
};

const adminRequest = async <T,>(
  path: string,
  idToken: string,
  method: "GET" | "POST" | "PATCH" = "GET",
  body?: Record<string, unknown>,
): Promise<T> => {
  const url = `${getApiUrl()}/admin/${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${idToken}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail}`);
  }
  const data = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new Error(data.message || "Unable to complete this admin action.");
  return data;
};

export const getAdminDashboardOverview = (
  idToken: string,
  timezoneOffsetMinutes: number,
) => adminRequest<AdminDashboardOverview>(
  `overview?timezoneOffsetMinutes=${encodeURIComponent(String(timezoneOffsetMinutes))}`,
  idToken,
);

export const getAdminOrders = (
  idToken: string,
  { limit = 50, paymentOnly = false }: { limit?: number; paymentOnly?: boolean } = {},
) => adminRequest<{ orders: StaffOrder[] }>(
  `orders?limit=${limit}&paymentOnly=${paymentOnly}`,
  idToken,
);

export const getAdminReport = (
  idToken: string,
  days = 7,
  timezoneOffsetMinutes = 0,
) => adminRequest<AdminReport>(
  `reports?days=${encodeURIComponent(String(days))}&timezoneOffsetMinutes=${encodeURIComponent(String(timezoneOffsetMinutes))}`,
  idToken,
);

export const getAdminMedicines = (idToken: string) =>
  adminRequest<{ medicines: AdminMedicine[] }>("medicines", idToken);

export const createAdminMedicine = (
  idToken: string,
  medicine: {
    name: string;
    price: number;
    currentStock: number;
    reorderLevel: number;
    expiryDate: string | null;
  },
) => adminRequest<{ medicine: AdminMedicine }>("medicines", idToken, "POST", medicine);

export const updateAdminMedicine = (
  idToken: string,
  medicineId: string,
  medicine: {
    name: string;
    price: number;
    reorderLevel: number;
    expiryDate: string | null;
  },
) => adminRequest<{ medicine: AdminMedicine }>(
  `medicines/${encodeURIComponent(medicineId)}`,
  idToken,
  "PATCH",
  medicine,
);

export const setAdminMedicineActive = (
  idToken: string,
  medicineId: string,
  active: boolean,
) => adminRequest<{ medicine: AdminMedicine }>(
  `medicines/${encodeURIComponent(medicineId)}/active`,
  idToken,
  "PATCH",
  { active },
);

export const getAdminStaff = (idToken: string) =>
  adminRequest<{ staffMembers: AdminStaffMember[] }>("staff", idToken);

export const createAdminStaffMember = (
  idToken: string,
  staffMember: { email: string; name: string },
) => adminRequest<{ staffMember: AdminStaffMember }>(
  "staff",
  idToken,
  "POST",
  staffMember,
);

export const setAdminStaffActive = (
  idToken: string,
  email: string,
  active: boolean,
) => adminRequest<{ staffMember: AdminStaffMember }>(
  `staff/${encodeURIComponent(email)}/active`,
  idToken,
  "PATCH",
  { active },
);

export const getStaffDashboardOverview = (
  idToken: string,
  timezoneOffsetMinutes: number,
) => staffRequest<StaffDashboardOverview>(
  `overview?timezoneOffsetMinutes=${encodeURIComponent(String(timezoneOffsetMinutes))}`,
  idToken,
);

export const getStaffOrders = (
  idToken: string,
  { limit = 30, paymentOnly = false }: { limit?: number; paymentOnly?: boolean } = {},
) => staffRequest<{ orders: StaffOrder[] }>(
  `orders?limit=${limit}&paymentOnly=${paymentOnly}`,
  idToken,
);

export const updateStaffMedicineStock = (
  idToken: string,
  medicineId: string,
  expectedStock: number,
  currentStock: number,
) => staffRequest<{ medicine: MedicineInventoryItem }>(
  `medicines/${encodeURIComponent(medicineId)}/stock`,
  idToken,
  "PATCH",
  { expectedStock, currentStock },
);

export const updateStaffOrderFulfillment = (
  idToken: string,
  orderId: string,
  fulfillmentStatus: "processing" | "ready" | "completed",
) => staffRequest<{ order: StaffOrder }>(
  `orders/${encodeURIComponent(orderId)}/fulfillment`,
  idToken,
  "PATCH",
  { fulfillmentStatus },
);

export const retryStaffOrderInvoice = (idToken: string, orderId: string) =>
  staffRequest<{ order: StaffOrder }>(
    `orders/${encodeURIComponent(orderId)}/invoice`,
    idToken,
    "POST",
    {},
  );

export const verifyStaffCashPayment = (idToken: string, orderId: string) =>
  staffRequest<{ order: StaffOrder }>(
    `orders/${encodeURIComponent(orderId)}/payment`,
    idToken,
    "PATCH",
    { verifyCashPayment: true },
  );

export const reviewStaffBkashPayment = (
  idToken: string,
  orderId: string,
  decision: "approve" | "reject",
) => staffRequest<{ order: StaffOrder }>(
  `orders/${encodeURIComponent(orderId)}/payment`,
  idToken,
  "PATCH",
  { decision },
);

const checkoutRequest = async <T,>(
  path: string,
  idToken?: string,
  body?: Record<string, unknown>,
): Promise<T> => {
  const url = `${getApiUrl()}/checkout/${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail} Check that the API is running and that your device is on the same network.`);
  }

  const data = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new CheckoutRequestError(
    data.message || "Unable to process checkout.",
    response.status,
  );
  return data;
};

export class CheckoutRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "CheckoutRequestError";
  }
}

export const getCheckoutPaymentOptions = () =>
  checkoutRequest<CheckoutPaymentOptions>("payment-options");

export const createCheckoutOrder = (
  idToken: string,
  payload: {
    items: CheckoutLine[];
    paymentMethod: CheckoutPaymentMethod;
    customer: { name: string; phone: string; address: string };
    idempotencyKey: string;
    couponCode?: string;
  },
) => checkoutRequest<{
  orderId: string;
  checkoutUrl?: string;
  bkashInstructions?: {
    receiverNumber: string;
    amountMinor: number;
    reference: string;
  };
  requiresCurrencyConfirmation?: boolean;
  currencyQuote?: CheckoutCurrencyQuote;
  paymentCurrency?: string;
  amountMinor?: number;
}>("orders", idToken, payload);

export const requestBkashPaymentOtp = (
  idToken: string,
  orderId: string,
  payload: { senderNumber: string; transactionId: string },
) => checkoutRequest<{ message: string }>(
  `orders/${encodeURIComponent(orderId)}/bkash/request-otp`,
  idToken,
  payload,
);

export const submitBkashPayment = (
  idToken: string,
  orderId: string,
  code: string,
) => checkoutRequest<{ orderId: string; paymentStatus: "pending_verification" }>(
  `orders/${encodeURIComponent(orderId)}/bkash/submit`,
  idToken,
  { code },
);

export const validateCheckoutCoupon = (
  idToken: string,
  payload: { code: string; subtotalMinor: number },
) => checkoutRequest<CheckoutCouponPreview>("coupons/validate", idToken, payload);

const adminCouponRequest = async <T,>(
  path: string,
  idToken: string,
  method: "GET" | "POST" | "PATCH",
  body?: Record<string, unknown>,
): Promise<T> => {
  const url = `${getApiUrl()}/admin/coupons${path ? `/${path}` : ""}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${idToken}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Cannot reach the pharmacy server at ${url}.${detail}`);
  }
  const data = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) {
    throw new Error(data.message || "Unable to manage coupons.");
  }
  return data;
};

export const getAdminCoupons = (idToken: string) =>
  adminCouponRequest<{ coupons: AdminCoupon[] }>("", idToken, "GET");

export const createAdminCoupon = (
  idToken: string,
  payload: { code: string; discountType: CouponDiscountType; value: string },
) => adminCouponRequest<{ coupon: AdminCoupon }>("", idToken, "POST", payload);

export const setAdminCouponActive = (idToken: string, couponId: string, active: boolean) =>
  adminCouponRequest<{ coupon: AdminCoupon }>(
    `${encodeURIComponent(couponId)}/active`,
    idToken,
    "PATCH",
    { active },
  );

export const confirmUsdCheckout = (idToken: string, orderId: string) =>
  checkoutRequest<{ orderId: string; checkoutUrl: string; paymentCurrency: string; amountMinor: number }>(
    `orders/${encodeURIComponent(orderId)}/confirm-usd`,
    idToken,
    { confirmCurrencyConversion: true },
  );

export const cancelCheckoutOrder = (idToken: string, orderId: string) =>
  checkoutRequest<{ orderId: string; paymentStatus: string; status: string }>(
    `orders/${encodeURIComponent(orderId)}/cancel`,
    idToken,
    {},
  );

export const getCheckoutOrder = (idToken: string, orderId: string) =>
  checkoutRequest<{ order: CheckoutOrder }>(`orders/${encodeURIComponent(orderId)}`, idToken);

export const getCheckoutOrders = (idToken: string, page = 0) =>
  checkoutRequest<{ orders: CheckoutOrder[]; hasMore: boolean }>(`orders?page=${page}`, idToken);
