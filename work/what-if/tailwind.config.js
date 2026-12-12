/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Instrument Serif"', "Georgia", "serif"],
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          DEFAULT: "#1a1f2e",
          muted: "#5c6478",
          faint: "#9aa3b5",
        },
        paper: {
          DEFAULT: "#f6f3ed",
          card: "#fffcf7",
          line: "#e4dfd4",
        },
        accent: {
          DEFAULT: "#3d6b8c",
          warm: "#c47d5a",
          sage: "#6b8f71",
        },
      },
    },
  },
  plugins: [],
};