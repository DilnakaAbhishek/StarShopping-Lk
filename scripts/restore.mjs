import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runRestore() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: node scripts/restore.mjs <path-to-backup.json-or-.sqlite>");
    process.exit(1);
  }

  const resolved = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) {
    console.error(`File not found: ${resolved}`);
    process.exit(1);
  }

  if (resolved.endsWith(".sqlite") || resolved.endsWith(".db")) {
    const targetDb = path.resolve(process.cwd(), "prisma", "dev.db");
    console.log(`Restoring SQLite database file to ${targetDb}...`);
    fs.copyFileSync(resolved, targetDb);
    console.log("✓ Database file restored successfully.");
    return;
  }

  if (resolved.endsWith(".json")) {
    console.log(`Restoring JSON snapshot from ${resolved}...`);
    const data = JSON.parse(fs.readFileSync(resolved, "utf8"));

    // Restore tables inside a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Clear existing data in reverse order of dependencies
      await tx.saleItem.deleteMany();
      await tx.sale.deleteMany();
      await tx.stockMovement.deleteMany();
      await tx.expense.deleteMany();
      await tx.auditLog.deleteMany();
      await tx.product.deleteMany();
      await tx.category.deleteMany();
      await tx.user.deleteMany();
      await tx.systemSetting.deleteMany();

      // 2. Insert records
      if (data.settings?.length) {
        for (const s of data.settings) {
          await tx.systemSetting.create({ data: s });
        }
      }

      if (data.users?.length) {
        for (const u of data.users) {
          await tx.user.create({ data: u });
        }
      }

      if (data.categories?.length) {
        for (const c of data.categories) {
          await tx.category.create({ data: c });
        }
      }

      if (data.products?.length) {
        for (const p of data.products) {
          await tx.product.create({ data: p });
        }
      }

      if (data.stockMovements?.length) {
        for (const sm of data.stockMovements) {
          await tx.stockMovement.create({ data: sm });
        }
      }

      if (data.sales?.length) {
        for (const s of data.sales) {
          const { items, ...saleData } = s;
          await tx.sale.create({
            data: {
              ...saleData,
              items: {
                create: items || [],
              },
            },
          });
        }
      }

      if (data.expenses?.length) {
        for (const exp of data.expenses) {
          await tx.expense.create({ data: exp });
        }
      }

      if (data.auditLogs?.length) {
        for (const log of data.auditLogs) {
          await tx.auditLog.create({ data: log });
        }
      }
    });

    console.log("✓ JSON data snapshot restored successfully.");
  }
}

runRestore()
  .catch((e) => {
    console.error("Restore failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

