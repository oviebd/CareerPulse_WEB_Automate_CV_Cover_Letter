import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontSize: {
        xs: ["13px", "18px"],
        sm: ["15px", "21px"],
        base: ["17px", "25px"],
        md: ["17px", "25px"],
        lg: ["20px", "27px"],
        xl: ["24px", "30px"],
        "2xl": ["34px", "40px"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        primary: "var(--color-primary)",
        surface: "var(--color-surface)",
        icon: {
          DEFAULT: "var(--color-icon)",
          muted: "var(--color-icon-muted)",
          accent: "var(--color-icon-accent)",
        },
        accent: {
          DEFAULT: "var(--color-primary-500)",
          mint: "var(--color-accent-mint)",
          coral: "var(--color-accent-coral)",
          gold: "var(--color-accent-gold)",
        },
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        card: "28px",
        btn: "22px",
        badge: "20px",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-clash)", "var(--font-inter)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
