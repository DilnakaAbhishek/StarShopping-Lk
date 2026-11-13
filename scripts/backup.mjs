import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.resolve(process.cwd(), "backups");

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // 1. Raw SQLite file copy
  const potentialPaths = [
    path.resolve(process.cwd(), "prisma", "dev.db"),
    path.resolve(process.cwd(), "dev.db"),
  ];

  let copied = false;
  for (const p of potentialPaths) {
    if (fs.existsSync(p)) {
      const dbBackupPath = path.join(backupDir, `tharuwa-db-${timestamp}.sqlite`);
      fs.copyFileSync(p, dbBackupPath);
      console.log(`✓ SQLite database file copied to: ${dbBackupPath}`);
      copied = true;
      break;
    }
  }

  if (!copied) {
    console.warn("⚠️  Could not locate raw SQLite file to copy.");
  }

  // 2. Full JSON data dump for portability
  const dump = {
    metadata: {
      timestamp: new Date().toISOString(),
      version: "1.0",
      app: "Tharuwa POS",
    },
    settings: await prisma.systemSetting.findMany(),
    users: await prisma.user.findMany(),
    categories: await prisma.category.findMany(),
    products: await prisma.product.findMany(),
    stockMovements: await prisma.stockMovement.findMany(),
    sales: await prisma.sale.findMany({ include: { items: true } }),
    expenses: await prisma.expense.findMany(),
    auditLogs: await prisma.auditLog.findMany(),
  };

  const jsonBackupPath = path.join(backupDir, `tharuwa-data-${timestamp}.json`);
  fs.writeFileSync(jsonBackupPath, JSON.stringify(dump, null, 2), "utf8");
  console.log(`✓ JSON snapshot exported to: ${jsonBackupPath}`);

  console.log(`\n🎉 Backup completed successfully at ${new Date().toISOString()}`);
}

runBackup()
  .catch((e) => {
    console.error("Backup failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
