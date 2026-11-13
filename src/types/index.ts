export type UserRole = "OWNER" | "MANAGER" | "STAFF";

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  isActive: boolean;
}

export interface RolePermissions {
  canViewDashboard: boolean;
  canViewFinancials: boolean; // P&L Statement, COGS, Profit Margins (OWNER only)
  canRecordSale: boolean;
  canOverridePrice: boolean;
  canOverrideStock: boolean;
  canVoidSale: boolean;
  canManageInventory: boolean;
  canViewCostPrice: boolean; // Wholesale Cost Price (OWNER only)
  canRecordExpenses: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
  canViewAuditLogs: boolean;
  canManageBackups: boolean;
}

export function getPermissions(role: UserRole): RolePermissions {
  switch (role) {
    case "OWNER":
      return {
        canViewDashboard: true,
        canViewFinancials: true,
        canRecordSale: true,
        canOverridePrice: true,
        canOverrideStock: true,
        canVoidSale: true,
        canManageInventory: true,
        canViewCostPrice: true, // Only Owner sees wholesale costs
        canRecordExpenses: true,
        canViewReports: true,
        canExportReports: true,
        canManageUsers: true,
        canManageSettings: true,
        canViewAuditLogs: true,
        canManageBackups: true,
      };
    case "MANAGER":
      return {
        canViewDashboard: true,
        canViewFinancials: false, // Shop helper does NOT see costs or business profit margins
        canRecordSale: true,
        canOverridePrice: true,
        canOverrideStock: true,
        canVoidSale: true,
        canManageInventory: true,
        canViewCostPrice: false, // NO COST SHOWN TO HELPER
        canRecordExpenses: true,
        canViewReports: false,
        canExportReports: false,
        canManageUsers: false,
        canManageSettings: false,
        canViewAuditLogs: false,
        canManageBackups: false,
      };
    case "STAFF":
    default:
      return {
        canViewDashboard: true,
        canViewFinancials: false,
        canRecordSale: true,
        canOverridePrice: false,
        canOverrideStock: false,
        canVoidSale: false,
        canManageInventory: false,
        canViewCostPrice: false, // NO COST SHOWN TO STAFF
        canRecordExpenses: false,
        canViewReports: false,
        canExportReports: false,
        canManageUsers: false,
        canManageSettings: false,
        canViewAuditLogs: false,
        canManageBackups: false,
      };
  }
}
