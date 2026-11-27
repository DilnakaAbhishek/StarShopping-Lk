"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  BarChart3,
  Receipt,
  DollarSign,
  Settings,
  Users,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Store,
  ArrowUpRight,
} from "lucide-react";

export default function Navbar() {
  const { user, permissions, settings, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const isPrivileged = Boolean(permissions?.canViewFinancials);
  const isOwner = Boolean(permissions?.canManageSettings);

  const navSections = [
    {
      title: "Store",
      links: [
        {
          name: "Dashboard",
          href: "/",
          icon: LayoutDashboard,
          active: pathname === "/",
        },
        {
          name: "Stock & Inventory",
          href: "/inventory",
          icon: Package,
          active: pathname.startsWith("/inventory"),
        },
      ],
    },
    ...(isPrivileged
      ? [
          {
            title: "Financials",
            links: [
              {
                name: "Profit & Loss",
                href: "/reports",
                icon: BarChart3,
                active: pathname === "/reports",
              },
              {
                name: "Sales Invoices",
                href: "/sales",
                icon: Receipt,
                active: pathname.startsWith("/sales"),
              },
              {
                name: "Store Expenses",
                href: "/expenses",
                icon: DollarSign,
                active: pathname.startsWith("/expenses"),
              },
            ],
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            title: "Management",
            links: [
              {
                name: "Store Settings",
                href: "/settings",
                icon: Settings,
                active: pathname === "/settings",
              },
              {
                name: "Team Accounts",
                href: "/users",
                icon: Users,
                active: pathname.startsWith("/users"),
              },
              {
                name: "Audit Trail",
                href: "/audit",
                icon: ShieldCheck,
                active: pathname.startsWith("/audit"),
              },
            ],
          },
        ]
      : []),
  ];

  const roleLabel =
    user.role === "OWNER"
      ? "Owner"
      : user.role === "MANAGER"
      ? "Manager"
      : "Shop Staff";

  const roleBadgeStyle =
    user.role === "OWNER"
      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
      : user.role === "MANAGER"
      ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
      : "bg-zinc-800 text-zinc-300 border-zinc-700/60";

  // Reusable Sidebar Content (Used in both Desktop Sticky & Mobile Drawer)
  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#222226]">
          <Link
            href="/"
            onClick={() => isMobile && setMobileMenuOpen(false)}
            className="flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20 group-hover:border-emerald-500/30 transition-all shadow-sm shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-white text-base tracking-tight truncate group-hover:text-emerald-400 transition-colors">
                {settings?.businessName || "startshopping"}
              </span>
              <span className="text-[11px] text-zinc-400 font-medium tracking-wide flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                POS & Inventory
              </span>
            </div>
          </Link>

          {isMobile && (
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Primary Action: Record Sale (POS) */}
        <div>
          <Link
            href="/pos"
            onClick={() => isMobile && setMobileMenuOpen(false)}
            className={`w-full py-3 px-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-between shadow-sm group ${
              pathname === "/pos"
                ? "bg-emerald-500 text-black shadow-emerald-500/20"
                : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-4 h-4 stroke-[2.5]" />
              <span>Record Sale (POS)</span>
            </div>
            <ArrowUpRight
              className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                pathname === "/pos" ? "text-black" : "text-emerald-400"
              }`}
            />
          </Link>
        </div>

        {/* Navigation Sections */}
        <div className="space-y-5">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider px-3 mb-1.5">
                {section.title}
              </div>
              <div className="space-y-0.5">
                {section.links.map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => isMobile && setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        link.active
                          ? "bg-zinc-800/90 text-white font-semibold shadow-inner border border-zinc-700/60"
                          : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          link.active ? "text-emerald-400" : "text-zinc-400"
                        }`}
                      />
                      <span className="truncate">{link.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* User Footer Profile & Logout */}
      <div className="pt-4 border-t border-[#222226] mt-6">
        <div className="p-3 bg-[#121215] border border-[#27272a] rounded-2xl flex items-center justify-between gap-2 shadow-sm">
          <Link
            href="/settings"
            title="Account & Store Settings"
            className="flex items-center gap-2.5 min-w-0 group"
          >
            <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-bold text-zinc-200 group-hover:border-emerald-500/50 group-hover:text-emerald-400 transition-colors shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate group-hover:text-emerald-400 transition-colors">
                {user.name}
              </div>
              <span
                className={`inline-block px-1.5 py-0.2 text-[10px] font-semibold rounded-md border mt-0.5 ${roleBadgeStyle}`}
              >
                {roleLabel}
              </span>
            </div>
          </Link>

          <button
            onClick={() => logout()}
            title="Sign out of account"
            className="p-2 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. DESKTOP SIDEBAR (Sticky on Left Side) */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:sticky md:top-0 md:h-screen md:flex-col border-r border-[#222226] bg-[#0c0c0e] p-5 overflow-y-auto select-none z-30">
        {renderSidebarContent(false)}
      </aside>

      {/* 2. MOBILE TOP BAR */}
      <header className="md:hidden sticky top-0 z-40 w-full border-b border-[#222226] bg-[#0c0c0e]/95 backdrop-blur-md px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Store className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-white text-base tracking-tight">
            {settings?.businessName || "startshopping"}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/pos"
            className="px-3 py-1.5 bg-emerald-500 text-black text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
          >
            <ShoppingCart className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>POS</span>
          </Link>
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* 3. MOBILE SLIDE-OVER DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden animate-in fade-in duration-200">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="fixed inset-y-0 left-0 w-72 bg-[#0c0c0e] border-r border-[#222226] p-5 shadow-2xl flex flex-col z-50 animate-in slide-in-from-left duration-200">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
