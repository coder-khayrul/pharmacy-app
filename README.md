# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

Use Node.js 20.19.4 or newer (Node.js 22.13 or newer in the 22.x line) for the React Native version used by this app.

1. Install dependencies

   ```bash
   npm install
   ```

## App color theme

Shared app colors are defined in `src/constants/theme.ts` under `AppPalette`. Change `emerald` and `emeraldDark` to update the brand accents, or adjust `background`, `white`, `text`, `muted`, and `border` for the shared surfaces and text colors. Screens and common components use this palette for their main colors; specialized status and illustration colors remain separate.

## Firebase authentication setup

Email/password login and password resets use Firebase Authentication. Signup requests a 6-digit email code from the Express API; only after the code is verified does the app create the Firebase account. The API uses Firebase Admin to mark the Firebase account as email-verified. Firebase client config is public; the Admin service-account key and SMTP credentials must stay on the server.

1. In Firebase Console, enable **Authentication → Sign-in method → Email/Password**.
2. Create a Firebase service account in **Project settings → Service accounts** and generate a private key. In Google Cloud Console → **IAM**, grant that service account the **Firebase Authentication Admin** role (`roles/firebaseauth.admin`) on this same project. Keep the downloaded key secret; never paste it into chat or commit it.
3. Create/configure SMTP credentials for sending signup codes.
4. From the workspace root, copy `server/pharmacy-app-server/.env.example` to `server/pharmacy-app-server/.env`. Set `MONGODB_URI`, a long random `JWT_SECRET`, `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON` (the full service-account JSON on one line, with private-key newlines represented as `\n`), and all `SMTP_*` values. Signup requires both Firebase Admin credentials and working SMTP credentials to send verification codes. `FIREBASE_PROJECT_ID`, the service account's `project_id`, and `projectId` in `src/Firebase/firebase.init.ts` must all name the same Firebase project. MongoDB stores short-lived, hashed OTP challenges; codes expire after 10 minutes and allow at most five attempts. If `FIREBASE_SERVICE_ACCOUNT_JSON` is missing, the API falls back to Google Application Default Credentials; on a local machine, configure those credentials or provide the service-account JSON, otherwise signup code requests cannot check Firebase users.
5. In a terminal at the workspace root, start the API with `cd server/pharmacy-app-server`, `npm install`, and `npm run dev`. Keep this terminal running.
6. In a second terminal at the workspace root, start Expo with `cd pharmacy-app`, `npm install`, and `npm start`.
7. Leave `EXPO_PUBLIC_API_URL` unset during development: the app derives the API host from Expo's dev server for phone testing and uses the current web host for web. If you need an override, set `http://<your-computer-lan-ip>:4000/api` on a physical phone, `http://localhost:4000/api` for web/iOS simulator, or `http://10.0.2.2:4000/api` for an Android emulator.

If signup reports that the Firebase ID token has the wrong `aud` claim, the running app is using a different Firebase project than the API. Align the three project IDs above, stop the current Expo app/server, restart Expo with a cleared bundle cache (`npx expo start --clear`), and restart/reinstall the app so it issues a fresh token. Do not change only the server project ID to match the error token; the Admin service account must belong to that same project too.

Never commit either `.env` file or the Firebase service-account JSON. Firebase password reset emails are sent directly by Firebase Authentication.

## Customer checkout and payment testing

The customer shop cart continues into a delivery checkout, and the API rechecks medicine price and stock before saving an order. Orders, line items, delivery details, totals, and payment status are persisted in the configured MongoDB database's `customerOrders` collection. Customer and staff/admin profile records, roles, carts, and wishlists are stored in the `users` collection; Firebase remains responsible for passwords and authentication. Customers can review order history, open itemized invoices, and manage saved wishlist products from the customer dashboard. Cash on delivery works without a payment provider. Manual bKash is enabled when `BKASH_RECEIVER_NUMBER` is set; Stripe is enabled only after its server-side credentials are configured.

- **Guest browsing:** The public home page and medicine shop allow browsing, search, category/stock filtering, product details, prices, and availability without an account. Add-to-cart, wishlist, checkout, and customer order actions require a signed-in customer. Guests choosing a cart or wishlist action can log in or create an account and return to the selected product; customer cart and wishlist endpoints also enforce customer authorization server-side.
- **Product reviews:** Signed-in customers can rate and review a medicine from its quick view. Each customer has one editable review per product; product ratings and review counts are calculated from submitted reviews.
- **Manual bKash:** Set `BKASH_RECEIVER_NUMBER` in `server/pharmacy-app-server/.env` to the pharmacy's bKash number. At checkout the customer sends the exact order total using Send Money, submits their sender number and TrxID, then verifies their registered email with a six-digit OTP. Staff manually approve or reject the submitted transaction from the payment review queue. Configure the existing `SMTP_*` settings to deliver these OTPs.
- **Order invoice email:** When staff first confirm any order by selecting **Process order**—after verifying a manual bKash payment when applicable—the API emails the customer an itemized HTML invoice with order, delivery, discount, and payment details. The staff order card shows email delivery status; if SMTP delivery fails, staff can retry the invoice from that card. This uses the same server-side `SMTP_*` settings.
- **Stripe test mode:** Keep `STRIPE_SECRET_KEY` server-only. Stripe Checkout first attempts to charge the BDT total directly; no conversion is applied. If Stripe specifically rejects BDT, the app offers USD only when `STRIPE_BDT_TO_USD_RATE` is configured, and requires the customer to review and confirm the BDT total, USD equivalent, and exact configured rate before redirecting. Set that variable to the number of USD units per 1 BDT from a rate source you choose; no rate is provided by the app. Your Stripe account's BDT support cannot be determined from configuration alone. `STRIPE_PUBLISHABLE_KEY` is not needed by this hosted Checkout flow.
- **Cart offer and card minimum:** A cart subtotal of ৳100 or more gets 20% off the entire cart, for all payment methods. Stripe card payments need a final payable amount of about ৳65; the exact minimum can vary with exchange rates.
- **Coupons:** Admins can create and activate percentage or fixed-৳ coupon codes from the dashboard. Codes are stored in MongoDB's `coupons` collection, and the server validates them both when customers apply them and when an order is created. Coupon and automatic 20% discounts do not stack; checkout applies whichever discount is larger.
- **Provider callbacks:** Stripe's hosted Checkout return endpoint needs a publicly reachable API. Set `PUBLIC_API_URL` to that HTTPS API base including `/api` (for example, your temporary HTTPS development tunnel plus `/api`). Set `PAYMENT_RETURN_URL` to a route in the app that can receive `orderId` and `status`; the default is `pharmacyapp://checkout-result`. After Stripe verifies the payment, the app opens its order confirmation page and reloads the order status when returning from the browser. A custom app scheme requires a development or production build to be registered on the device.
- **Stripe webhook (required for verified order updates):** Set `STRIPE_WEBHOOK_SECRET` to the signing secret for `POST {PUBLIC_API_URL}/checkout/stripe/webhook`. Subscribe to Checkout Session completion, async success/failure, expiration, and payment-intent failure events. The API verifies signatures, checks payment amount/currency against the order, and processes state changes idempotently. The browser return alone never confirms payment.

Use Stripe sandbox credentials and test accounts/cards only. Stripe account country and presentment-currency support still apply even in test mode. Provider secrets belong only in `server/.env`; never add them to the Expo app or commit them. Pending online orders reserve stock until payment succeeds, the provider confirms failure/expiration, a manual bKash payment is rejected, or an unconfirmed USD quote is cancelled.

### Account roles and admin test registration

Public signup never accepts a role from the signup form. Admin access remains controlled by the server-only `ADMIN_EMAILS` allowlist. Staff can be configured through `STAFF_EMAILS` or assigned and disabled from the admin dashboard; dashboard-managed assignments are persisted in MongoDB's `staffMembers` collection. A staff member must sign in or register with that same verified email address. An admin can also disable a staff address that was originally configured in `STAFF_EMAILS`.

The API resolves staff access from the current database assignment and applies admin authorization independently of the frontend. The `users` collection profile is synchronized with the currently resolved role; Firebase remains responsible for passwords and authentication. Accounts without a recognized role are treated as customers.

The admin dashboard reads medicine, staff, order, and paid-sales totals from MongoDB. Admins can add/edit or hide catalog medicines, adjust inventory, process orders, verify cash payments, manage staff access and coupons, and review 7- or 30-day order and sales reports. Medicine creation and stock changes are validated on the server; inventory changes also check the previously observed stock to avoid overwriting concurrent orders.

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
