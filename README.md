# Flat Finder

Flat Finder is a property discovery and booking app built with Expo / React Native, Firebase Authentication, Firestore, Firebase Storage, and Firebase Cloud Functions.

## Unified account experience

- Search and filter actual Firestore listings, explore locations, save favorites, and see recommendations.
- Each signed-in account can browse and book homes, message listing owners, publish properties, and reply to inquiries from the same Profile dashboard. Existing `tenant` and `owner` profiles are treated as the same user role; existing admin accounts remain admins.
- Select move-in and move-out dates (1–90 nights, with move-in up to 365 days ahead).
- The stay is priced from the listing's monthly rent at a transparent 30-day pro-rated nightly rate; the advance is 25% of that stay total.
- Server-side reservations prevent overlapping date ranges for the same property, including simultaneous booking requests.
- Confirmed properties leave homepage discovery until their booked-through date; they become discoverable again after that date.
- Pay using the configured official payment instructions, then upload a transaction screenshot.
- Booking status updates are server-controlled: `Awaiting Payment`, `Payment Submitted`, `Under Verification`, `Payment Verified`, `Booking Confirmed`, and `Rejected`.
- A screenshot is never treated as proof of payment by itself. A booking is confirmed only after an administrator verifies payment and explicitly confirms the booking.
- Booking history and in-app notifications show current status, payment attempts, and rejection reasons.
- Signed-in users can submit their own property listings for admin review.

## Admin tools

The Profile tab includes My Listings, List a Property, Messages, a monthly Rent Estimator, and live marketplace Analytics. Until verified rental data is connected, rent estimates use a disclosed formula and are not market-verified sale valuations. Bundled synthetic records are never shown as market facts.

Administrators use the separate Admin sign in route, then land in the Admin Dashboard to manage accounts, reports, bookings, listing moderation, and marketplace availability. All Properties provides search and status filters, and allows admins to add a listing for themselves or any existing account, edit, approve, reject, or delete any listing. New listings remain pending until approved. The Platform Settings screen can pause/resume listing submissions; Firestore rules enforce this setting as well as the app UI.

The admin login username is `admin`; in development it maps to `admin@flatfinder.local` by default. First create that email/password account in Firebase Console → Authentication → Users (or use the regular signup form), using `admin123` only for local/demo use. Then grant it the trusted operator claim with the existing Admin SDK CLI. In production, set `EXPO_PUBLIC_ADMIN_LOGIN_EMAIL` to the dedicated Firebase Authentication account email and use a strong password:

```bash
npm run payments:operator -- grant <admin-email>
```

Replace the example password before deploying. Admin authorization is verified from Firebase Authentication claims/profile and Firestore rules; the app does not grant admin access based on a client-side password comparison. Keep the Firebase Admin SDK credentials private.

The existing Levenshtein, TF-IDF/cosine, recommendation, and price-model implementations remain in the project.

## Run the app

1. Copy `.env.example` to `.env` and add the Firebase web app settings.
2. In production, set `EXPO_PUBLIC_ADMIN_LOGIN_EMAIL` to the dedicated Firebase Authentication email assigned to the admin username `admin`. Set `EXPO_PUBLIC_PAYMENT_METHOD`, `EXPO_PUBLIC_PAYMENT_PAYEE`, `EXPO_PUBLIC_PAYMENT_ACCOUNT`, and `EXPO_PUBLIC_PAYMENT_INSTRUCTIONS` to the platform's verified public recipient details. They are intentionally blank by default; payment submission is disabled until all are set.
3. Install and start the Expo app:

   ```bash
   npm install
   npm run dev
   ```

4. Install and deploy Firebase Functions, Firestore rules, and Storage rules:

   ```bash
   npm install --prefix functions
   npx firebase-tools deploy --only functions,firestore:rules,storage
   ```

Configure the project with the Firebase CLI before deployment. Cloud Functions use the `us-central1` region by default; change `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` to match if deploying elsewhere.

## Payment review operations

Payment verification is restricted to administrators. They can review bookings in the Admin Dashboard or use the trusted command-line workflow with Google Application Default Credentials or `GOOGLE_APPLICATION_CREDENTIALS`.

Grant an operator/admin custom claim once using a trusted Firebase Admin identity:

```bash
npm run payments:operator -- grant operator@example.com
```

Set `FLATFINDER_OPERATOR_UID` to that operator's Firebase Auth UID and run:

```bash
npm run payments:operator -- list
npm run payments:operator -- start <booking-id>
npm run payments:operator -- verify <booking-id>
npm run payments:operator -- reject <booking-id> "Explain what could not be verified"
npm run payments:operator -- confirm <booking-id>
```

Set `FIREBASE_STORAGE_BUCKET` to the project's Storage bucket before running `list`; it prints short-lived screenshot URLs for the trusted operator. `verify` only changes status to `Payment Verified`; `confirm` is a separate action and only accepts a verified payment. Rejection requires a reason, which is shown to the renter and allows a new screenshot to be submitted. Keep service-account credentials out of the repository and never put them in `EXPO_PUBLIC_*` variables.

Cloud Functions callable endpoints enforce the operator claim or administrator profile. The `payment-proofs/{uid}/{bookingId}/...` Storage path is private to the booking customer and authenticated platform administrators. Firestore transactions reserve each occupied night, so simultaneous requests for overlapping dates cannot both succeed; separate, non-overlapping dates remain bookable.

## Project layout

- `App.js`, `screens/`, `components/`: renter-facing Expo application
- `services/`: Firebase, search, booking, and upload integrations
- `models/`: encapsulated `BaseModel`, `User`, and `Listing` domain models; model subclasses provide their own Firestore serialization
- `services/platformSettingsService.js`, `screens/AdminSettingsScreen.js`: administrator-controlled marketplace settings
- `functions/`: server-side booking creation, proof validation, status changes, and operator CLI
- `firestore.rules`, `storage.rules`: database and private upload access control
- `backend/`, `ml/`, `algorithms/`: existing ML, fuzzy search, and recommendation implementations

## Validation

```bash
npm run test:algorithms
npm run test:booking-dates
npm run test:booking-quote
npm run test:booking-reservations
npm run test:listing-availability
npm run test:prices
npm run test:booking-pricing
npm run test:provenance
npm run test:advance-payment
```
