import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database for Tharuwa POS...");

  // 1. System Settings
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
  console.log("✓ System settings initialized");

  // 2. Users (Owner, Worker, Staff, Helper)
  const users = [
    {
      username: "owner",
      name: "Tharusha Perera",
      password: "owner123",
      role: "OWNER",
    },
    {
      username: "worker",
      name: "Shop Worker",
      password: "worker123",
      role: "STAFF",
    },
    {
      username: "staff",
      name: "Kasun Jayasuriya (Shop Staff)",
      password: "staff123",
      role: "STAFF",
    },
    {
      username: "helper",
      name: "Nuwan Bandara (Store Manager / Helper)",
      password: "helper123",
      role: "MANAGER",
    },
  ];

  const createdUsers = {};
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    const user = await prisma.user.upsert({
      where: { username: u.username },
      update: {
        name: u.name,
        role: u.role,
        isActive: true,
      },
      create: {
        username: u.username,
        name: u.name,
        passwordHash,
        role: u.role,
        isActive: true,
      },
    });
    createdUsers[u.username] = user;
    console.log(`✓ User created: ${u.username} (${u.role})`);
  }

  // 3. Categories
  const categoryNames = [
    { name: "Beverages", description: "Soft drinks, juices, bottled water, tea & coffee" },
    { name: "Snacks & Biscuits", description: "Biscuits, chips, crackers, chocolate" },
    { name: "Dry Groceries", description: "Rice, dhal, flour, sugar, spices" },
    { name: "Dairy & Bakery", description: "Milk powder, butter, cheese, bread" },
    { name: "Personal Care", description: "Soap, shampoo, toothpaste, cosmetics" },
    { name: "Household Essentials", description: "Detergent, cleaners, matches, candles" },
  ];

  const categoryMap = {};
  for (const cat of categoryNames) {
    const c = await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
    categoryMap[cat.name] = c.id;
  }
  console.log("✓ Categories initialized");

  // 4. Products with realistic retail prices & stock
  const initialProducts = [
    {
      name: "Highland Full Cream Milk Powder 400g",
      sku: "HL-MILK-400G",
      barcode: "4792015000101",
      category: "Dairy & Bakery",
      quantity: 24,
      costPrice: 940.00,
      sellingPrice: 1050.00,
      threshold: 8,
      supplier: "Milco Lanka Ltd",
      notes: "Fast moving item",
    },
    {
      name: "Munchee Super Cream Cracker 500g",
      sku: "MN-CRK-500G",
      barcode: "4791001000205",
      category: "Snacks & Biscuits",
      quantity: 35,
      costPrice: 380.00,
      sellingPrice: 450.00,
      threshold: 10,
      supplier: "Ceylon Biscuits Ltd",
      notes: "Top daily seller",
    },
    {
      name: "Keeri Samba Rice 5kg Pack",
      sku: "RC-KS-5KG",
      barcode: "4793002000302",
      category: "Dry Groceries",
      quantity: 18,
      costPrice: 1450.00,
      sellingPrice: 1650.00,
      threshold: 6,
      supplier: "Araliya Rice Mills",
      notes: "Premium rice",
    },
    {
      name: "White Sugar 1kg Pack",
      sku: "SGR-WHT-1KG",
      barcode: "4794003000408",
      category: "Dry Groceries",
      quantity: 50,
      costPrice: 240.00,
      sellingPrice: 280.00,
      threshold: 15,
      supplier: "Colombo Wholesale Dist",
      notes: "Essential household item",
    },
    {
      name: "Mysore Dhal (Red Lentils) 1kg",
      sku: "DHL-RED-1KG",
      barcode: "4795004000507",
      category: "Dry Groceries",
      quantity: 3, // LOW STOCK to trigger alert!
      costPrice: 310.00,
      sellingPrice: 360.00,
      threshold: 10,
      supplier: "Colombo Wholesale Dist",
      notes: "Low stock alert testing",
    },
    {
      name: "Coca Cola Bottle 1.5L",
      sku: "COCA-1.5L",
      barcode: "5449000000996",
      category: "Beverages",
      quantity: 16,
      costPrice: 360.00,
      sellingPrice: 420.00,
      threshold: 5,
      supplier: "Coca-Cola Beverages SL",
      notes: "Chilled in cooler",
    },
    {
      name: "Elephant House Cream Soda 1.5L",
      sku: "EH-CSODA-1.5L",
      barcode: "4791024000084",
      category: "Beverages",
      quantity: 0, // OUT OF STOCK to test alert!
      costPrice: 350.00,
      sellingPrice: 400.00,
      threshold: 6,
      supplier: "Ceylon Cold Stores PLC",
      notes: "Awaiting delivery",
    },
    {
      name: "Watawala Ceylon Tea 200g",
      sku: "WT-TEA-200G",
      barcode: "4792048000018",
      category: "Beverages",
      quantity: 20,
      costPrice: 410.00,
      sellingPrice: 480.00,
      threshold: 5,
      supplier: "Watawala Tea Ceylon",
      notes: "Strong blend",
    },
    {
      name: "Sunlight Soap 115g Twin Pack",
      sku: "SL-SOAP-TWIN",
      barcode: "4792014000331",
      category: "Household Essentials",
      quantity: 42,
      costPrice: 175.00,
      sellingPrice: 210.00,
      threshold: 12,
      supplier: "Unilever Sri Lanka",
      notes: "Regular laundry soap",
    },
    {
      name: "Signal Strong Teeth Toothpaste 160g",
      sku: "SG-TP-160G",
      barcode: "4792014000997",
      category: "Personal Care",
      quantity: 28,
      costPrice: 260.00,
      sellingPrice: 310.00,
      threshold: 8,
      supplier: "Unilever Sri Lanka",
      notes: "Cavity protection",
    },
    {
      name: "Lifebuoy Total Bar Soap 100g",
      sku: "LB-SOAP-100G",
      barcode: "4792014001123",
      category: "Personal Care",
      quantity: 4, // LOW STOCK
      costPrice: 130.00,
      sellingPrice: 160.00,
      threshold: 10,
      supplier: "Unilever Sri Lanka",
      notes: "Health antibacterial soap",
    },
    {
      name: "Sunlight Dishwash Liquid 500ml",
      sku: "SL-DW-500ML",
      barcode: "4792014001550",
      category: "Household Essentials",
      quantity: 15,
      costPrice: 340.00,
      sellingPrice: 410.00,
      threshold: 5,
      supplier: "Unilever Sri Lanka",
      notes: "Lime fragrance",
    },
  ];

  const productMap = {};
  for (const item of initialProducts) {
    const existing = await prisma.product.findFirst({
      where: { name: item.name },
    });

    if (!existing) {
      const p = await prisma.product.create({
        data: {
          name: item.name,
          sku: item.sku,
          barcode: item.barcode,
          categoryId: categoryMap[item.category],
          quantityOnHand: item.quantity,
          costPrice: item.costPrice,
          sellingPrice: item.sellingPrice,
          lowStockThreshold: item.threshold,
          supplier: item.supplier,
          notes: item.notes,
          isArchived: false,
        },
      });

      productMap[item.sku] = p;

      // Log initial stock movement
      if (item.quantity > 0) {
        await prisma.stockMovement.create({
          data: {
            productId: p.id,
            type: "INITIAL",
            quantityChange: item.quantity,
            quantityBefore: 0,
            quantityAfter: item.quantity,
            unitCost: item.costPrice,
            reference: "INIT-INVENTORY",
            reason: "Initial stock count when migrating from paper book",
            createdById: createdUsers.owner.id,
          },
        });
      }
    } else {
      productMap[item.sku] = existing;
    }
  }
  console.log("✓ Initial products and stock movements seeded");

  // 5. Sample Past Sales (Yesterday and Today) so Reports show immediate data
  const now = new Date();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const existingSales = await prisma.sale.count();
  if (existingSales === 0) {
    // Sale 1: Yesterday
    const pMilk = productMap["HL-MILK-400G"];
    const pCracker = productMap["MN-CRK-500G"];
    const pTea = productMap["WT-TEA-200G"];

    if (pMilk && pCracker && pTea) {
      const subtotal1 = 1 * pMilk.sellingPrice + 2 * pCracker.sellingPrice;
      const cost1 = 1 * pMilk.costPrice + 2 * pCracker.costPrice;
      const profit1 = subtotal1 - cost1;

      await prisma.sale.create({
        data: {
          saleNumber: "INV-20261112-0001",
          subtotal: subtotal1,
          discountType: "NONE",
          discountValue: 0,
          totalDiscount: 0,
          totalAmount: subtotal1,
          totalCost: cost1,
          grossProfit: profit1,
          paymentMethod: "CASH",
          amountPaid: 2000.00,
          changeGiven: 2000.00 - subtotal1,
          status: "COMPLETED",
          createdById: createdUsers.staff.id,
          createdAt: yesterday,
          updatedAt: yesterday,
          items: {
            create: [
              {
                productId: pMilk.id,
                productName: pMilk.name,
                quantity: 1,
                unitCost: pMilk.costPrice,
                originalPrice: pMilk.sellingPrice,
                unitPrice: pMilk.sellingPrice,
                discount: 0,
                subtotal: pMilk.sellingPrice,
                totalCost: pMilk.costPrice,
                grossProfit: pMilk.sellingPrice - pMilk.costPrice,
              },
              {
                productId: pCracker.id,
                productName: pCracker.name,
                quantity: 2,
                unitCost: pCracker.costPrice,
                originalPrice: pCracker.sellingPrice,
                unitPrice: pCracker.sellingPrice,
                discount: 0,
                subtotal: 2 * pCracker.sellingPrice,
                totalCost: 2 * pCracker.costPrice,
                grossProfit: 2 * (pCracker.sellingPrice - pCracker.costPrice),
              },
            ],
          },
        },
      });

      // Sale 2: Today with a percentage discount
      const subtotal2 = 2 * pTea.sellingPrice + 1 * pCracker.sellingPrice; // 960 + 450 = 1410
      const discount2 = 110; // fixed discount given
      const total2 = subtotal2 - discount2;
      const cost2 = 2 * pTea.costPrice + 1 * pCracker.costPrice; // 820 + 380 = 1200
      const profit2 = total2 - cost2;

      await prisma.sale.create({
        data: {
          saleNumber: "INV-20261113-0001",
          subtotal: subtotal2,
          discountType: "FIXED",
          discountValue: discount2,
          totalDiscount: discount2,
          totalAmount: total2,
          totalCost: cost2,
          grossProfit: profit2,
          paymentMethod: "CASH",
          amountPaid: 1500.00,
          changeGiven: 200.00,
          status: "COMPLETED",
          createdById: createdUsers.staff.id,
          createdAt: now,
          updatedAt: now,
          items: {
            create: [
              {
                productId: pTea.id,
                productName: pTea.name,
                quantity: 2,
                unitCost: pTea.costPrice,
                originalPrice: pTea.sellingPrice,
                unitPrice: pTea.sellingPrice,
                discount: 0,
                subtotal: 2 * pTea.sellingPrice,
                totalCost: 2 * pTea.costPrice,
                grossProfit: 2 * (pTea.sellingPrice - pTea.costPrice),
              },
              {
                productId: pCracker.id,
                productName: pCracker.name,
                quantity: 1,
                unitCost: pCracker.costPrice,
                originalPrice: pCracker.sellingPrice,
                unitPrice: pCracker.sellingPrice,
                discount: 0,
                subtotal: 1 * pCracker.sellingPrice,
                totalCost: 1 * pCracker.costPrice,
                grossProfit: pCracker.sellingPrice - pCracker.costPrice,
              },
            ],
          },
        },
      });
      console.log("✓ Sample sales transactions seeded");
    }
  }

  // 6. Sample Expenses
  const existingExpenses = await prisma.expense.count();
  if (existingExpenses === 0) {
    await prisma.expense.createMany({
      data: [
        {
          expenseNumber: "EXP-20261112-0001",
          amount: 1500.00,
          date: yesterday,
          category: "TRANSPORT",
          type: "EXPENSE",
          paymentMethod: "CASH",
          receiptRef: "PETROL-BILL-441",
          notes: "Tuk tuk transport for picking up wholesale stock",
          createdById: createdUsers.owner.id,
        },
        {
          expenseNumber: "EXP-20261113-0001",
          amount: 850.00,
          date: now,
          category: "SUPPLIES",
          type: "EXPENSE",
          paymentMethod: "CASH",
          receiptRef: "STAT-092",
          notes: "Shop packaging bags and receipt roll paper",
          createdById: createdUsers.helper.id,
        },
      ],
    });
    console.log("✓ Sample expenses seeded");
  }

  // 7. Seed Initial Audit Log
  await prisma.auditLog.create({
    data: {
      action: "SYSTEM_INITIALIZE",
      entityType: "SYSTEM",
      details: "Initial setup completed: Tharuwa POS database initialized and ready.",
      userId: createdUsers.owner.id,
    },
  });

  console.log("\n========================================================");
  console.log("🎉 SEEDING COMPLETE! Ready to use accounts:");
  console.log("1. OWNER:         username: 'owner'  | password: 'OwnerPass@2026'");
  console.log("2. SHOP STAFF:    username: 'staff'  | password: 'StaffPass@2026'");
  console.log("3. STORE HELPER:  username: 'helper' | password: 'HelperPass@2026'");
  console.log("========================================================\n");
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

