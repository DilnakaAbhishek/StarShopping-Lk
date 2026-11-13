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

  const isPrivileged = Boolean(permissions?.canViewFinancials);
  const isOwner = Boolean(permissions?.canManageSettings);

  // Simplified, focused navigation links (max 4 or 5 clean items)
  const navLinks = [
    {
      name: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
      show: true,
      active: pathname === "/",
    },
    {
      name: "Record Sale",
      href: "/pos",
      icon: ShoppingCart,
      show: true,
      highlight: true,
      active: pathname === "/pos",
    },
    {
      name: "Stock & Items",
      href: "/inventory",
      icon: Package,
      show: true,
      active: pathname === "/inventory",
    },
    {
      name: "Finances & History",
      href: "/reports",
      icon: BarChart3,
      show: isPrivileged,
      active: pathname === "/reports" || pathname === "/sales" || pathname === "/expenses",
    },
    {
      name: "Settings",
      href: "/settings",
      icon: Settings,
      show: isOwner,
      active: pathname === "/settings" || pathname === "/users" || pathname === "/audit",
    },
  ];

  const visibleLinks = navLinks.filter((l) => l.show);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#222226] bg-[#0c0c0e]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Name */}
          <Link href="/" className="flex items-center gap-3.5 group shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20 transition-all shadow-sm">
              <Store className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-zinc-100 text-lg tracking-tight">
                {settings?.businessName || "startshopping"}
              </span>
              <span className="text-xs text-zinc-400 font-medium">
                Shop Manager
              </span>
            </div>
          </Link>

          {/* Desktop Navigation (Generous spacing, clear breathing room) */}
          <nav className="hidden md:flex items-center gap-3 lg:gap-5">
            {visibleLinks.map((link) => {
              const Icon = link.icon;

              if (link.highlight) {
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm lg:text-base font-semibold transition-all shadow-sm ${
                      link.active
                        ? "bg-emerald-500 text-black shadow-emerald-500/20"
                        : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30"
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                    <span>{link.name}</span>
                  </Link>
                );
              }

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm lg:text-base font-medium transition-all ${
                    link.active
                      ? "bg-zinc-800 text-white font-semibold shadow-inner"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60"
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>{link.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* User profile & Sign out with clear divider */}
          <div className="hidden md:flex items-center gap-4 lg:gap-5 border-l border-zinc-800/80 pl-5 lg:pl-6 shrink-0">
            <div className="text-right">
              <div className="text-sm lg:text-base font-semibold text-zinc-100">{user.name}</div>
              <div className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
                {user.role === "OWNER" ? "Owner" : user.role === "MANAGER" ? "Manager" : "Staff"}
              </div>
            </div>

            <button
              onClick={() => logout()}
              title="Sign out"
              className="p-2.5 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
            >
              <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Mobile hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-800 bg-[#0c0c0e] px-4 py-3 space-y-1">
          <div className="pb-2 mb-2 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-sm text-zinc-200 font-semibold">{user.name}</span>
            <span className="text-xs uppercase text-emerald-400 font-semibold px-2 py-0.5 rounded bg-emerald-500/10">
              {user.role}
            </span>
          </div>

          {visibleLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                  link.active
                    ? "bg-zinc-800 text-white font-semibold"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{link.name}</span>
              </Link>
            );
          })}

          <div className="pt-2 border-t border-zinc-800">
            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-rose-400 hover:bg-rose-500/10 rounded-xl"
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
