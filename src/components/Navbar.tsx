"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  DollarSign,
  BarChart3,
  Users,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Store,
} from "lucide-react";

export default function Navbar() {
  const { user, permissions, settings, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const navLinks = [
    {
      name: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
      show: true,
    },
    {
      name: "Record Sale",
      href: "/pos",
      icon: ShoppingCart,
      show: permissions?.canRecordSale ?? true,
      highlight: true,
    },
    {
      name: "Inventory",
      href: "/inventory",
      icon: Package,
      show: true,
    },
    {
      name: "Sales History",
      href: "/sales",
      icon: Receipt,
      show: true,
    },
    {
      name: "Expenses",
      href: "/expenses",
      icon: DollarSign,
      show: permissions?.canViewFinancials ?? false,
    },
    {
      name: "P&L Reports",
      href: "/reports",
      icon: BarChart3,
      show: permissions?.canViewFinancials ?? false,
    },
    {
      name: "Users",
      href: "/users",
      icon: Users,
      show: permissions?.canManageUsers ?? false,
    },
    {
      name: "Audit Trail",
      href: "/audit",
      icon: ShieldCheck,
      show: permissions?.canViewAuditLogs ?? false,
    },
    {
      name: "Settings",
      href: "/settings",
      icon: Settings,
      show: permissions?.canManageSettings ?? false,
    },
  ];

  const visibleLinks = navLinks.filter((l) => l.show);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "OWNER":
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
            OWNER
          </span>
        );
      case "MANAGER":
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            MANAGER
          </span>
        );
      case "STAFF":
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            SHOP STAFF
          </span>
        );
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#1c2230] bg-[#0c0e14]/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/80 flex items-center justify-center text-emerald-400 shadow-sm group-hover:border-emerald-500/50 transition-colors">
                <Store className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-slate-100 text-sm sm:text-base leading-tight tracking-tight">
                  {settings?.businessName || "Tharuwa Retail"}
                </span>
                <span className="text-[10px] text-slate-400 font-mono tracking-wider">
                  INTERNAL POS & INVENTORY
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1">
            {visibleLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    link.highlight
                      ? isActive
                        ? "bg-emerald-600 text-white font-semibold shadow-sm"
                        : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20"
                      : isActive
                      ? "bg-[#161b26] text-white border border-[#242c3d]"
                      : "text-slate-300 hover:text-white hover:bg-[#121620]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* User profile & Action */}
          <div className="hidden sm:flex items-center gap-3">
            <div className="flex flex-col items-end text-right">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-200">
                  {user.name}
                </span>
                {getRoleBadge(user.role)}
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                @{user.username}
              </span>
            </div>

            <button
              onClick={logout}
              title="Sign out of system"
              className="p-2 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-all text-xs flex items-center gap-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile hamburger button */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-[#161b26]"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#1c2230] bg-[#0c0e14] px-4 pt-2 pb-4 space-y-1">
          <div className="py-2 mb-2 border-b border-[#1c2230] flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">{user.name}</div>
              <div className="text-xs text-slate-400 font-mono">@{user.username}</div>
            </div>
            {getRoleBadge(user.role)}
          </div>

          {visibleLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium ${
                  isActive
                    ? "bg-[#1c2230] text-emerald-400"
                    : "text-slate-300 hover:text-white hover:bg-[#161b26]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{link.name}</span>
              </Link>
            );
          })}

          <div className="pt-3 mt-2 border-t border-[#1c2230]">
            <button
              onClick={logout}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

