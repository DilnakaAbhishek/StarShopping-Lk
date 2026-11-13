import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Clearing all transactional and demo inventory data for startshopping...");

  // 1. Delete sales items & sales
  const deletedSaleItems = await prisma.saleItem.deleteMany({});
  console.log(`✓ Deleted ${deletedSaleItems.count} sale items`);

  const deletedSales = await prisma.sale.deleteMany({});
  console.log(`✓ Deleted ${deletedSales.count} sales`);

  // 2. Delete stock movements & products
  const deletedMovements = await prisma.stockMovement.deleteMany({});
  console.log(`✓ Deleted ${deletedMovements.count} stock movements`);

  const deletedProducts = await prisma.product.deleteMany({});
  console.log(`✓ Deleted ${deletedProducts.count} demo products`);

  // 3. Delete expenses
  const deletedExpenses = await prisma.expense.deleteMany({});
  console.log(`✓ Deleted ${deletedExpenses.count} expenses`);

  // 4. Delete old audit logs
  const deletedAudit = await prisma.auditLog.deleteMany({});
  console.log(`✓ Deleted ${deletedAudit.count} audit logs`);

  // 5. Keep or reset categories to clean defaults
  await prisma.category.deleteMany({});
  const defaultCategories = ["General", "Beverages", "Snacks", "Dry Groceries", "Household", "Personal Care"];
  for (const name of defaultCategories) {
    await prisma.category.create({
      data: { name },
    });
  }
  console.log(`✓ Reset categories to clean retail defaults: ${defaultCategories.join(", ")}`);

  // 6. Ensure system settings are intact
  await prisma.systemSetting.upsert({
    where: { id: "default" },
    update: {
      businessName: "startshopping",
      receiptFooter: "Thank you for shopping at startshopping!",
    },
    create: {
      id: "default",
      businessName: "startshopping",
      currency: "Rs.",
      timezone: "Asia/Colombo",
      allowNegativeStock: false,
      lowStockDefault: 5,
      receiptFooter: "Thank you for shopping at startshopping!",
    },
  });
  console.log("✓ System settings confirmed (startshopping)");

  // Log clean start event
  const owner = await prisma.user.findUnique({ where: { username: "owner" } });
  if (owner) {
    await prisma.auditLog.create({
      data: {
        action: "DATABASE_CLEARED",
        entityType: "SYSTEM",
        details: "All test products, sales, and expenses cleared for fresh business start",
        userId: owner.id,
      },
    });
  }

  console.log("\n✨ Database is now completely clean and ready for your real data!");
}

main()
  .catch((e) => {
    console.error("Error clearing database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
