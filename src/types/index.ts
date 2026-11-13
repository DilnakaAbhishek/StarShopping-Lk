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
  canViewFinancials: boolean; // COGS, Gross Profit, Expenses, Net Profit
  canRecordSale: boolean;
  canOverridePrice: boolean;
  canOverrideStock: boolean;
  canVoidSale: boolean;
  canManageInventory: boolean;
  canViewCostPrice: boolean;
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
        canViewCostPrice: true,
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
        canViewFinancials: true, // Trusted helper/manager can see margins & expenses
        canRecordSale: true,
        canOverridePrice: true,
        canOverrideStock: true,
        canVoidSale: true,
        canManageInventory: true,
        canViewCostPrice: true,
        canRecordExpenses: true,
        canViewReports: true,
        canExportReports: true,
        canManageUsers: false, // Only OWNER manages accounts
        canManageSettings: false,
        canViewAuditLogs: false,
        canManageBackups: false,
      };
    case "STAFF":
    default:
      return {
        canViewDashboard: true,
        canViewFinancials: false, // Staff only sees sales count/volume, never wholesale cost or profit
        canRecordSale: true,
        canOverridePrice: false,
        canOverrideStock: false,
        canVoidSale: false,
        canManageInventory: false, // Staff only views product catalog for selling
        canViewCostPrice: false,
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

