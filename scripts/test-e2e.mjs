async function runTests() {
  const BASE_URL = "http://localhost:3000";
  console.log("🚀 Starting comprehensive end-to-end integration tests on Tharuwa POS...\n");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAILED: ${message}`);
      failed++;
    }
  }

  // Helper for cookie extraction
  function extractCookie(res) {
    const setCookie = res.headers.get("set-cookie");
    if (!setCookie) return "";
    return setCookie.split(";")[0];
  }

  // 1. Test Owner Login
  console.log("1. Testing Authentication...");
  const ownerLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "owner", password: "OwnerPass@2026" }),
  });
  const ownerCookie = extractCookie(ownerLoginRes);
  const ownerData = await ownerLoginRes.json();
  assert(ownerLoginRes.status === 200, "Owner login returns 200 OK");
  assert(ownerData.user.role === "OWNER", "Owner has OWNER role");
  assert(ownerData.permissions.canViewFinancials === true, "Owner can view financials");
  assert(ownerData.permissions.canManageUsers === true, "Owner can manage users");

  // 2. Test Staff Login
  const staffLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "staff", password: "StaffPass@2026" }),
  });
  const staffCookie = extractCookie(staffLoginRes);
  const staffData = await staffLoginRes.json();
  assert(staffLoginRes.status === 200, "Staff login returns 200 OK");
  assert(staffData.user.role === "STAFF", "Staff has STAFF role");
  assert(staffData.permissions.canViewFinancials === false, "Staff CANNOT view financials");
  assert(staffData.permissions.canManageInventory === false, "Staff CANNOT manage inventory");
  assert(staffData.permissions.canViewCostPrice === false, "Staff CANNOT view cost price");

  // 3. Test Helper / Manager Login (Shop Helper)
  const helperLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "helper", password: "HelperPass@2026" }),
  });
  const helperCookie = extractCookie(helperLoginRes);
  const helperData = await helperLoginRes.json();
  assert(helperLoginRes.status === 200, "Helper login returns 200 OK");
  assert(helperData.user.role === "MANAGER", "Helper has MANAGER role");
  assert(helperData.permissions.canManageInventory === true, "Helper CAN manage inventory");
  assert(helperData.permissions.canViewCostPrice === false, "SECURITY: Helper CANNOT view cost price");
  assert(helperData.permissions.canViewFinancials === false, "SECURITY: Helper CANNOT view financials");

  // 4. Test Data-Level Security: Staff & Helper viewing inventory must NOT see costPrice!
  console.log("\n2. Testing Data-Level Security & Role-Based Permissions...");
  const staffInvRes = await fetch(`${BASE_URL}/api/inventory`, {
    headers: { Cookie: staffCookie },
  });
  const staffInv = await staffInvRes.json();
  assert(staffInvRes.status === 200, "Staff can view inventory catalog");
  assert(staffInv.products.length > 0, "Inventory catalog has products");
  const anyCostExposedToStaff = staffInv.products.some((p) => p.costPrice !== undefined);
  assert(!anyCostExposedToStaff, "SECURITY: Wholesale cost price is NOT exposed to staff API");

  const helperInvRes = await fetch(`${BASE_URL}/api/inventory`, {
    headers: { Cookie: helperCookie },
  });
  const helperInv = await helperInvRes.json();
  const anyCostExposedToHelper = helperInv.products.some((p) => p.costPrice !== undefined);
  assert(!anyCostExposedToHelper, "SECURITY: Wholesale cost price is NOT exposed to helper API");

  // Verify Owner DOES see costPrice
  const ownerInvRes = await fetch(`${BASE_URL}/api/inventory`, {
    headers: { Cookie: ownerCookie },
  });
  const ownerInv = await ownerInvRes.json();
  const ownerSeesCost = ownerInv.products.every((p) => typeof p.costPrice === "number");
  assert(ownerSeesCost, "Owner API correctly includes wholesale cost prices");

  // Test Staff attempting to access Financial P&L Reports -> must be 403 Forbidden!
  const staffReportsRes = await fetch(`${BASE_URL}/api/reports/summary`, {
    headers: { Cookie: staffCookie },
  });
  assert(staffReportsRes.status === 403, "SECURITY: Staff access to P&L reports is 403 Forbidden");

  // Test Staff attempting to access Users list -> must be 403 Forbidden!
  const staffUsersRes = await fetch(`${BASE_URL}/api/users`, {
    headers: { Cookie: staffCookie },
  });
  assert(staffUsersRes.status === 403, "SECURITY: Staff access to user management is 403 Forbidden");

  // 4. Test POS Sale Flow (Staff recording a multi-item sale)
  console.log("\n3. Testing POS Point of Sale Transactions...");
  const targetProduct1 = ownerInv.products.find((p) => p.quantityOnHand >= 5);
  const targetProduct2 = ownerInv.products.find(
    (p) => p.id !== targetProduct1.id && p.quantityOnHand >= 5
  );

  const initialStock1 = targetProduct1.quantityOnHand;
  const initialStock2 = targetProduct2.quantityOnHand;

  const saleRes = await fetch(`${BASE_URL}/api/sales`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: staffCookie,
    },
    body: JSON.stringify({
      items: [
        { productId: targetProduct1.id, quantity: 2, unitPrice: targetProduct1.sellingPrice },
        { productId: targetProduct2.id, quantity: 1, unitPrice: targetProduct2.sellingPrice },
      ],
      discountType: "FIXED",
      discountValue: 50,
      paymentMethod: "CASH",
      amountPaid: 5000,
      notes: "E2E Automated test sale",
    }),
  });

  const saleData = await saleRes.json();
  assert(saleRes.status === 200, "Multi-product sale completed successfully");
  assert(saleData.sale.saleNumber.startsWith("INV-"), "Sale invoice number generated");
  assert(saleData.sale.items.length === 2, "Sale has 2 itemized line items");
  assert(saleData.sale.totalDiscount === 50, "Discount of Rs. 50 accurately applied");

  // Verify stock was decremented automatically
  const checkStockRes = await fetch(`${BASE_URL}/api/inventory`, {
    headers: { Cookie: ownerCookie },
  });
  const checkStock = await checkStockRes.json();
  const updatedP1 = checkStock.products.find((p) => p.id === targetProduct1.id);
  const updatedP2 = checkStock.products.find((p) => p.id === targetProduct2.id);

  assert(
    updatedP1.quantityOnHand === initialStock1 - 2,
    `Stock for '${targetProduct1.name}' decremented by 2 (${initialStock1} -> ${updatedP1.quantityOnHand})`
  );
  assert(
    updatedP2.quantityOnHand === initialStock2 - 1,
    `Stock for '${targetProduct2.name}' decremented by 1 (${initialStock2} -> ${updatedP2.quantityOnHand})`
  );

  // 5. Test Insufficient Stock Protection
  console.log("\n4. Testing Stock Availability Protection & Manager Overrides...");
  const overStockRes = await fetch(`${BASE_URL}/api/sales`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: staffCookie,
    },
    body: JSON.stringify({
      items: [{ productId: updatedP1.id, quantity: 99999 }],
      paymentMethod: "CASH",
    }),
  });
  assert(overStockRes.status === 400, "Sale exceeding available stock is rejected with 400 Bad Request");

  // Staff trying managerOverride -> must be 403 Forbidden
  const staffOverrideRes = await fetch(`${BASE_URL}/api/sales`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: staffCookie,
    },
    body: JSON.stringify({
      items: [{ productId: updatedP1.id, quantity: 99999 }],
      managerOverride: true,
      paymentMethod: "CASH",
    }),
  });
  assert(staffOverrideRes.status === 403, "Staff attempting managerOverride is 403 Forbidden");

  // 6. Test Sale Voiding by Manager / Owner
  console.log("\n5. Testing Transaction Preservation & Sale Void Flow...");
  const voidRes = await fetch(`${BASE_URL}/api/sales/${saleData.sale.id}/void`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: ownerCookie,
    },
    body: JSON.stringify({ reason: "Customer cancellation in test" }),
  });
  const voidData = await voidRes.json();
  assert(voidRes.status === 200, "Owner can void sale");
  assert(voidData.sale.status === "VOIDED", "Sale status is updated to VOIDED");

  // Verify stock was restored
  const restoreStockRes = await fetch(`${BASE_URL}/api/inventory`, {
    headers: { Cookie: ownerCookie },
  });
  const restoredStock = await restoreStockRes.json();
  const restP1 = restoredStock.products.find((p) => p.id === targetProduct1.id);
  assert(
    restP1.quantityOnHand === initialStock1,
    `Stock restored back to original level after void (${restP1.quantityOnHand})`
  );

  // 7. Test Recording Expenses & Financial P&L Calculation
  console.log("\n6. Testing Expenses & Financial P&L Reports...");
  const expRes = await fetch(`${BASE_URL}/api/expenses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: ownerCookie,
    },
    body: JSON.stringify({
      amount: 450.0,
      category: "UTILITIES",
      type: "EXPENSE",
      paymentMethod: "CASH",
      notes: "Shop light bulb replacement",
    }),
  });
  const expData = await expRes.json();
  assert(expRes.status === 200, "Operating expense recorded successfully");

  // Fetch P&L Report as Owner
  const reportRes = await fetch(`${BASE_URL}/api/reports/summary?period=today`, {
    headers: { Cookie: ownerCookie },
  });
  const report = await reportRes.json();
  assert(reportRes.status === 200, "P&L Summary report fetched successfully");
  assert(typeof report.summary.salesRevenue === "number", "Sales revenue calculated");
  assert(typeof report.summary.grossProfit === "number", "Gross profit calculated");
  assert(report.summary.operatingExpenses >= 450, "Recorded expense reflected in operating expenses");
  assert(
    report.summary.netProfit === report.summary.grossProfit - report.summary.operatingExpenses,
    "MATHEMATICAL ACCURACY: Net profit exactly equals Gross profit minus Operating expenses"
  );

  // 8. Test Database Backup Export
  console.log("\n7. Testing Database Backup & Audit Logs...");
  const backupRes = await fetch(`${BASE_URL}/api/backup`, {
    headers: { Cookie: ownerCookie },
  });
  const backupData = await backupRes.json();
  assert(backupRes.status === 200, "Database JSON backup generated successfully");
  assert(
    backupData.metadata.app === "startshopping POS" || backupData.metadata.app === "Tharuwa POS",
    "Backup metadata includes app name"
  );
  assert(Array.isArray(backupData.products), "Backup contains products array");
  assert(Array.isArray(backupData.sales), "Backup contains sales array");

  // Check Audit Logs
  const auditRes = await fetch(`${BASE_URL}/api/audit-logs`, {
    headers: { Cookie: ownerCookie },
  });
  const auditData = await auditRes.json();
  assert(auditRes.status === 200, "Audit logs fetched successfully");
  assert(auditData.logs.length > 0, "Audit log contains security events");
  const hasVoidAudit = auditData.logs.some((l) => l.action === "SALE_VOID");
  assert(hasVoidAudit, "SALE_VOID action is permanently logged in audit trail");

  console.log("\n========================================================");
  console.log(`🎉 ALL INTEGRATION TESTS COMPLETE! Passed: ${passed}, Failed: ${failed}`);
  console.log("========================================================\n");

  if (failed > 0) process.exit(1);
}

runTests().catch((e) => {
  console.error("Test execution error:", e);
  process.exit(1);
});

