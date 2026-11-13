# Tharuwa Retail POS & Inventory Management System

A professional, secure, internal web application designed for retail store management, inventory tracking, fast POS point-of-sale register operations, business expense recording, and daily profit-and-loss reporting.

Built with a bespoke black & charcoal high-contrast theme, server-enforced role-based access control, transaction-safe database persistence, and immutable financial audit trails.

---

## 1. Technology Stack & Assumptions

### Chosen Stack
- **Framework**: [Next.js 15](https://nextjs.org/) (App Router) with React 19 & TypeScript
- **Styling**: Tailwind CSS with custom black/charcoal theme (`#07080a`, `#0f131c`, `#161b26`), optimized for desktop and mobile touchscreens
- **Icons**: Lucide React
- **Database & ORM**: SQLite with [Prisma ORM](https://www.prisma.io/)
  - Native SQLite WAL mode for fast concurrent reads and ACID transactions
  - `prisma.$transaction` guarantees atomic sale creation, stock decrements, and inventory adjustments
  - Decimal-safe monetary calculations ensuring no floating-point rounding errors
- **Authentication & Security**:
  - Session-based authentication via HTTP-only, SameSite, Secure signed session cookies (HMAC-SHA256)
  - Crypto-grade salted password hashing via `bcryptjs`
  - In-memory sliding window rate limiter to protect against brute-force password guessing
  - Server-side role authorization enforced on every API route and data query (not merely hidden in the UI)
  - Full audit logging for logins, sales, voids, price adjustments, stock movements, expenses, and user updates

### Key Assumptions & Policies
1. **Internal Business Tool**: Customers never access this system. Public registration is permanently closed. Accounts are provisioned solely by the Store Owner.
2. **Immutable Historical Profitability**: Whenever a sale occurs, the snapshot wholesale purchase cost of each line item is recorded directly in `SaleItem.unitCost`. Any future changes to supplier costs will **never** alter historical profit and loss statements.
3. **Audit Trail Over Deletion**: Completed sales and expenses cannot be silently deleted; they must be voided with a mandatory reason, restoring inventory and logging an audit event.
4. **Data-Level Security**: Shop staff cannot see wholesale purchase costs or business profit margins in either the UI or API payloads.

---

## 2. Default Configured Accounts

| Role | Username | Password | Access Privileges |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner` | `OwnerPass@2026` | Full access to P&L reports, store settings, user accounts, audit logs, inventory costs, and backups |
| **Trusted Helper (Manager)** | `helper` | `HelperPass@2026` | Inventory management, restock/adjustments, cost margins, expense entry, sale overrides, and P&L reports |
| **Shop Staff (Cashier)** | `staff` | `StaffPass@2026` | Fast POS sale recording and viewing stock quantities. Costs, margins, and financial reports are strictly hidden |

---

## 3. Quick Start & Setup Instructions

### Prerequisites
- Node.js 18.x or newer (Tested on Node.js v26)
- npm 9+ or yarn

### Installation
```bash
# 1. Clone or navigate to the project directory
cd "Tharuwa POS"

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Initialize and synchronize database schema
npx prisma db push

# 5. Seed initial users, categories, products, and sample history
npm run db:seed

# 6. Build and start the production application
npm run build
npm run start
```

The website is now accessible at **`http://localhost:3000`**.

---

## 4. Initial User Management Workflow

### Creating the Owner Account
The initial owner account is provisioned automatically by running `npm run db:seed`. To create or reset the owner account manually via CLI:
```bash
node -e "
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();
async function run() {
  const hash = await bcrypt.hash('YourNewSecurePass123', 10);
  await prisma.user.upsert({
    where: { username: 'owner' },
    update: { passwordHash: hash, isActive: true, role: 'OWNER' },
    create: { username: 'owner', name: 'Store Owner', passwordHash: hash, role: 'OWNER', isActive: true }
  });
  console.log('Owner account ready.');
}
run().finally(() => prisma.\$disconnect());
"
```

### Adding New Staff or Manager Accounts
1. Sign in to `http://localhost:3000` using the **Owner** account.
2. Click **Users** in the top navigation bar.
3. Click the purple **Add Staff / Manager Account** button.
4. Enter the unique username, full name, initial password, and select the role:
   - **SHOP STAFF**: For front-counter cashiers recording sales.
   - **STORE MANAGER**: For inventory controllers, trusted assistants, and store supervisors.
   - **OWNER**: For co-owners requiring administrative access.
5. Click **Create Account**. The new team member can sign in immediately.

### Immediate Account Disabling
If an employee leaves or an account is compromised:
1. In the **Users** management table, locate the account.
2. Click **Disable**.
3. The account's active sessions will be terminated immediately, and any future login attempts will be rejected.

---

## 5. Deployment with HTTPS & Reverse Proxy

For a production deployment on Linux / macOS servers (e.g., Ubuntu VPS, AWS EC2, DigitalOcean), place the Next.js process behind an HTTPS reverse proxy (such as Nginx or Caddy) with automated SSL certificates.

### 1. Production Environment Configuration (`.env`)
```bash
# Production Database file location
DATABASE_URL="file:/var/lib/tharuwa-pos/production.db"

# Generate a strong 32+ character random secret:
# In terminal run: openssl rand -base64 32
SESSION_SECRET="e4c8b671a932b7194f4a3de07b5e43a908f234c9359f93c0421e6495b46e31cb"

# Store Settings
NEXT_PUBLIC_APP_NAME="Tharuwa Retail Store"
BUSINESS_NAME="Tharuwa Retail Store"
BUSINESS_CURRENCY="Rs."
BUSINESS_TIMEZONE="Asia/Colombo"
NODE_ENV="production"
```

### 2. Process Management with Systemd or PM2
```bash
# Using PM2
npm install -g pm2
npm run build
pm2 start npm --name "tharuwa-pos" -- start -- -p 3000
pm2 save
pm2 startup
```

### 3. Nginx Configuration with SSL (Let's Encrypt Certbot)
```nginx
server {
    server_name pos.tharuwa-retail.lk;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_cache_bypass $http_upgrade;
    }

    # Enable security headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
}
```
Obtain free SSL certificates via Certbot:
```bash
sudo certbot --nginx -d pos.tharuwa-retail.lk
```

---

## 6. Database Backup & Disaster Recovery

### Method 1: Web Interface (One-Click)
1. Sign in as **Owner**.
2. Navigate to **Settings** (`/settings`).
3. Under **Database Backup & Restoration**, click **Download Backup**. A timestamped `.json` file containing all tables, products, sales, and audit logs will download.
4. To restore: Click **Upload File**, select the `.json` backup, and confirm.

### Method 2: CLI Command Line
```bash
# Generate both a raw SQLite database copy and a JSON snapshot
npm run db:backup
```
Backups are placed in `./backups/`:
- `backups/tharuwa-db-YYYY-MM-DDTHH-mm-ss.sqlite`
- `backups/tharuwa-data-YYYY-MM-DDTHH-mm-ss.json`

### Method 3: Restoring a Backup
```bash
# Restore directly from an SQLite file:
node scripts/restore.mjs backups/tharuwa-db-2026-11-13T05-11-52.sqlite

# Or restore from a JSON data snapshot:
node scripts/restore.mjs backups/tharuwa-data-2026-11-13T05-11-52.json
```

### Method 4: Automated Nightly Backup Cron Job
Run `crontab -e` on the server and add:
```cron
# Run database backup every night at 11:30 PM
30 23 * * * cd /var/www/tharuwa-pos && npm run db:backup >> /var/log/tharuwa-backup.log 2>&1
```

---

## 7. Key Features Walkthrough

### Fast POS Cashier Register (`/pos`)
- Instant search by item name, SKU, or barcode scanner input without manual typing.
- Category filters (Beverages, Groceries, Snacks, Personal Care, Household).
- Increment/decrement quantity steppers.
- Authorized price override (Manager/Owner only) with catalog price baseline display.
- Order discounts: Flat amount or percentage off.
- Payment method selector (Cash, Card, Bank Transfer, Other) with instant cash change calculation.
- Stock protection: Disallows sales exceeding stock unless an authorized manager explicitly checks the override box.
- One-click receipt viewing and 80mm thermal receipt printing.

### Stock Management & Restock Watchlist (`/inventory`)
- Real-time stock counts with color-coded badges (Healthy, Low Stock Alert, Out of Stock, Archived).
- Mandatory audit trail on every restock or stock adjustment (reason, quantity, reference, user).
- Immutable stock movement history log per product.

### Business Expenses & Cash Outflows (`/expenses`)
- Record operating expenses (Rent, Utilities, Staff Wages, Packaging, Transport, Maintenance) and cash withdrawals.
- Keeps sales revenue separate from store profits.

### Date-Based Profit & Loss Statements (`/reports`)
- Comprehensive P&L: Sales Revenue - Discounts - COGS = **Gross Profit**.
- Gross Profit - Operating Expenses = **Net Business Profit**.
- Till reconciliation: Cash collections minus cash outflows for end-of-day register balancing.
- Current inventory asset valuation at cost price vs. retail price with potential margin.
- One-click CSV exports for accounting.

### Security Audit Trail (`/audit`)
- Complete historical audit log recording logins, failed password attempts, sale creations, voids, price adjustments, inventory changes, and user permission modifications with IP addresses and timestamps.

