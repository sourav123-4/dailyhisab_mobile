# Wellth (Daily Hisab mobile)

A React Native (Expo) app that combines personal finance tracking ("hisab") with fitness tracking, backed by Firebase.

## Features

**Money**
- Daily and monthly expense tracking (Hisab) with a dashboard
- Budgets, salary ledger, investments, loans and debts
- Due-date reminders and a shareable monthly report

**Fitness**
- Fitness onboarding, today's workout and active workout screens
- Exercise explorer with a body-muscle map, and a weight tracker
- AI coach screen powered by Google Gemini through a proxy

**App**
- Google Sign-In with Firebase, plus cloud sync
- App lock with device biometrics and secure storage
- Push notifications and reminders

## Tech stack

React Native · Expo · TypeScript · Firebase · React Navigation · Expo Notifications · Expo Secure Store · Expo Local Authentication · Jest

## Project structure

```
src/
  screens/      Dashboard, Hisab, Budgets, Investments, Loans, Debts, Salary, Workout, AI Coach…
  services/     Firebase, sync, Google auth, app lock, secure storage, reminders, Gemini AI
  components/   Reusable UI
  navigation/   Bottom tabs and stacks
  hooks/ theme/ types/ utils/ config/ data/
```

## Getting started

```bash
npm install
cp .env.example .env     # add your own keys
npm start                # Expo dev server
npm run android          # or: npm run ios
```

Other scripts: `npm test` (Jest), `npm run lint`, `npm run typecheck`.

## Author

[Sourav Mahanty](https://github.com/sourav123-4) · React Native Developer
