# FlatFinder — Nepal Rental Discovery

AI-powered rental discovery app for Nepal with ML price prediction, dynamic pricing, bookings, analytics, and admin dashboard.

## Features

- **Premium mobile UI** — gradient headers, animated cards, modern auth & profile flows
- **AI price prediction** — trained on 850+ Nepal rental records (Linear Regression, Random Forest, XGBoost)
- **Haversine distance** — location-aware ranking and feature engineering
- **Dynamic pricing** — demand, season, availability, booking frequency
- **Booking system** — date scheduling with automatic cost calculation
- **Analytics** — bar/line/pie charts, heatmaps, revenue dashboard, ML metrics
- **Admin dashboard** — booking approval, system stats (role: `admin` in Firestore user profile)

## Project structure

```
├── App.js                 # Navigation (tabs + stack)
├── backend/
│   ├── api/main.py        # FastAPI — predict, pricing, analytics
│   └── ml/
│       ├── generate_dataset.py
│       ├── train_models.py
│       ├── dynamic_pricing.py
│       └── data/nepal_rentals.csv
├── components/            # UI + charts
├── ml/                    # On-device predictors + modelArtifacts.json
├── screens/               # All app screens
├── services/              # Firebase, bookings, ML API
└── theme/                 # Design tokens
```

## Live listings & images

- **Firestore `onSnapshot`** keeps Home, Maps, and My Listings in sync when a new property is posted.
- **~80 local catalog** entries (2 per district) merge with live data for a fuller browse experience.
- **Type-matched photos** (House / Villa / Flat / Apartment) via `config/propertyImages.js`; uploads still supported on Add Listing.
- Posts without a photo get a default image URL automatically.

Seed Firestore (optional): `npm run seed:firestore` (requires `serviceAccountKey.json`).

## Quick start

### 1. Mobile app

```bash
npm install
npm run dev
```

### 2. ML backend (recommended for full AI features)

```bash
pip install -r backend/requirements.txt
npm run ml:dataset
npm run ml:train
npm run api
```

API runs at `http://localhost:8000`. Android emulator uses `10.0.2.2:8000` (see `config/api.js`).

### 3. Firebase

Configure `config/firebase.js` with your project. Firestore collections:

- `listings`, `users`, `userSavedListings`, `bookings`

Set admin access: add `role: "admin"` to a user document in `users/{uid}`.

### 4. Firestore indexes

Create composite index for bookings: `userId` ASC + `createdAt` DESC.

## ML model comparison

After `npm run ml:train`, metrics are saved to `backend/ml/artifacts/metrics.json` and synced to `ml/modelArtifacts.json`. The best model (by R²) is deployed to the API.

## Scripts


| Command                   | Description            |
| ------------------------- | ---------------------- |
| `npm run dev`             | Start Expo             |
| `npm run ml:dataset`      | Generate Nepal CSV     |
| `npm run ml:train`        | Train & export models  |
| `npm run api`             | Start FastAPI          |
| `npm run test:algorithms` | Run JS algorithm tests |


## License

Private — FlatSync / Rujal Flatfinder project.