import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        dark: {
          950: "#07080a",
          900: "#0c0e14",
          850: "#11141c",
          800: "#161b26",
          750: "#1c2230",
          700: "#242c3d",
          600: "#343e54",
          500: "#4e5b77",
          400: "#74829e",
          300: "#9daec5",
          200: "#cbd5e1",
          100: "#e2e8f0",
          50: "#f8fafc",
        },
        brand: {
          emerald: "#10b981",
          amber: "#f59e0b",
          rose: "#ef4444",
          sky: "#0ea5e9",
          indigo: "#6366f1",
        },
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;

