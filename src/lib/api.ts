import Constants from "expo-constants";
import { Platform } from "react-native";

export const getApiUrl = () => {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/$/, "");

  if (Platform.OS === "web") {
    const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
    return `http://${host}:4000/api`;
  }

  const expoHost = Constants.expoConfig?.hostUri?.split(":")[0];
  return `http://${expoHost || "localhost"}:4000/api`;
};

export type MedicineInventoryItem = {
  id: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
};

export type ShopMedicine = {
  id: string;
  name: string;
  inStock: boolean;
  [key: string]: unknown;
};

export type CheckoutPaymentMethod = "cash" | "bkash" | "stripe";

export type CheckoutLine = {
  medicineId: string;
  quantity: number;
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
  paymentStatus: "due" | "pending" | "paid" | "cancelled" | "failed";
  total: number;
  currency: "BDT";
  paymentCurrency: string;
  paymentAmountMinor: number;
  currencyQuote?: CheckoutCurrencyQuote;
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
  },
) => checkoutRequest<{
  orderId: string;
  checkoutUrl?: string;
  requiresCurrencyConfirmation?: boolean;
  currencyQuote?: CheckoutCurrencyQuote;
  paymentCurrency?: string;
  amountMinor?: number;
}>("orders", idToken, payload);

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
