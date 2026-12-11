# MonyMate — Full-Stack MERN Expense Tracker & Wallet

## Features
- **Auth & Friends/Groups**: JWT + bcrypt signup/login, add friends by email, create groups.
- **Expense Splitting**: Equal, Exact, Percentage, Shares, and Itemized (restaurant bill) splits stored in integer **paise** (`₹10.50 = 1050`).
- **Dynamic Balance Engine**: Pairwise net balances computed from expenses & settlements + greedy **Simplify Debts** toggle.
- **In-App Wallet & Stripe Top-Up**: Add money to your wallet via **Stripe Checkout** (with webhook + redirect verification) and settle balances atomically with your wallet or cash.
- **Restaurant Bill Scanner**: Upload/snap a receipt (`/api/ocr/scan-bill`) using **Gemini Vision** (optional) or **Tesseract.js** fallback, edit line items, and assign items to friends.
- **Reminders**: Manual "Remind" nudge button + daily `node-cron` reminder job + optional email (`nodemailer`) + in-app notification bell.

## Setup

### 1. Backend (`backend/`)
```powershell
cd backend
copy .env.example .env
# Edit .env with your MONGO_URI, JWT_SECRET, and STRIPE_SECRET_KEY
npm install
npm run dev
```

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.
