# Nemo: AI personal finance companion

Nemo is a friendly teal blob who helps you understand your money. It is a React Native (Expo) app with a Node.js + MongoDB backend and Claude-powered chat.

## Features

- **Splash, welcome carousel, sign up and log in.** Nemo reacts as you type.
- **Guided onboarding.** Covers personal details, income, expenses, savings and debt, and goals. You can type your answers or speak them. Answers are editable and you can resume where you left off.
- **Bank statement PDF import.** You see a preview and the processing status. Nemo extracts each transaction's date, description, amount, type and category, shows a summary, and lets you edit before anything is saved.
- **Dashboard.**
  - Available balance, income and spending, each marked **actual** or **estimate**.
  - Nemo insights.
  - Budget progress.
  - Category breakdown.
  - Goals.
  - Recent activity.
- **Money and Plan tabs.**
  - A 6-month trend.
  - Filters by type, category and month.
  - Full CRUD for transactions, budgets, savings goals and income sources.
- **Nemo chat.**
  - Answers come from the user's real data through tools, so figures are never invented.
  - Handles follow-ups and asks clarifying questions.
  - Supports voice input and read-aloud.
  - History: view, continue, start new, delete.
- **Notifications.**
  - Weekly budget check-ins.
  - Goal nudges.
  - Spending alerts at 80% and 100% of a budget.
  - Monthly summary.
  - Notifications fire even when the app is closed, and tapping one opens the matching screen. Each type can be turned on or off.
- **Settings.** Profile, financial info, notifications, account (name, password, delete account), privacy, conversation history, and log out.

## Project layout

```
app/      Expo app (expo-router, Reanimated, react-native-svg)
server/   Express 5 API (MongoDB/Mongoose, Zod, JWT, Anthropic SDK)
design/   Mascot art and a sample bank statement PDF for demos
```

## Run locally

```bash
# 1. API: runs on http://localhost:4000 with an in-memory DB if MONGODB_URI is unset
cd server
npm install
cp .env.example .env        # optional: add MONGODB_URI, ANTHROPIC_API_KEY
npm run dev

# 2. App
cd ../app
npm install
npx expo start              # press w for web, or scan the QR code with Expo Go
```

On a phone running Expo Go, the app reaches the API through your computer's LAN IP automatically.

Two parts don't work in Expo Go:

- **Voice input.** It needs a development build or the APK.
- **Background notifications.** They need the APK.

### AI

Set `ANTHROPIC_API_KEY` in `server/.env` to turn on Claude (`claude-opus-5-5`) for chat and statement reading. Without a key, Nemo still works:

- Chat uses a built-in offline brain that answers from the same data.
- Statements are read by a rule-based parser.

## Deploy the API (MongoDB Atlas + Render)

1. **Set up the database in MongoDB Atlas.**
   1. Create a free M0 cluster.
   2. Add a database user.
   3. In Network Access, allow `0.0.0.0/0`.
   4. Copy the connection string, e.g. `mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/nemo`.
2. **Deploy on Render.**
   1. Push this repo to GitHub.
   2. In Render, choose **New, then Blueprint**, and pick the repo. Render reads `render.yaml`.
   3. Set `MONGODB_URI`, and `ANTHROPIC_API_KEY` if you have one.
3. **Check the API.** Open `https://<your-service>.onrender.com/health`. It should return `{"ok":true,...}`.
4. **Point the app at the API.** The live API is `https://nemo-api-jpzd.onrender.com`; if you deploy your own, update `EXPO_PUBLIC_API_URL` in `app/eas.json`.

The free Render tier sleeps when idle. The app pings `/health` during the splash so the first screen loads faster.

## Build the Android APK (EAS, cloud build)

```bash
cd app
npm install -g eas-cli
eas login                    # your Expo account
eas init                     # links the project (adds a projectId to app.json)
eas build -p android --profile preview
```

When the build finishes, EAS prints a link to download the `.apk`. Install it on the phone and allow installs from unknown sources.

The project is not in a git repo yet. Either run `git init` and commit once, or prefix the build command with `EAS_NO_VCS=1`.

## Demo video script (about 3 minutes)

Before recording, point the API at a real database. Either set `MONGODB_URI` (Atlas) or use the hosted API. The in-memory dev database is wiped every time the server restarts.

1. **Intro (0:00).** Splash, then the welcome carousel. Point out Nemo's expressions.
2. **Sign up (0:15).** Nemo hides its eyes while you type the password.
3. **Onboarding (0:30).** Answer one section by typing and one by voice. Show editing an answer and coming back to an unfinished section.
4. **Statement upload (1:00).**
   1. Pick `design/sample-statement.pdf`.
   2. Show the processing steps.
   3. In the review list, fix one category and remove one transaction.
   4. Confirm.
5. **Dashboard (1:30).**
   1. December shows **ESTIMATE**. Switch to November to show **ACTUAL**.
   2. Show the insights, the over-budget warning, the breakdown and the goals.
6. **Manage (1:55).**
   1. Add an expense and watch the dashboard update.
   2. Set a budget with "Use my plan".
   3. Add money to a goal until it reaches 100%. Nemo celebrates.
7. **Chat with Nemo (2:20).**
   1. "How much did I spend on food last month?", then "and this month?"
   2. "Can I afford a ₹25,000 phone?"
   3. Open chat history and continue an older chat.
8. **Notifications and settings (2:45).**
   1. Turn the toggles on and off.
   2. Send a test notification and tap it to open the app.
   3. Show the privacy screen and log out.
