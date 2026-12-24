/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17243b",
        blue: { 50: "#eff6ff", 100: "#dceafe", 500: "#3978e8", 600: "#2865d8", 700: "#2054b6" },
      },
      fontFamily: { sans: ["DM Sans", "sans-serif"], display: ["Manrope", "sans-serif"] },
      boxShadow: { card: "0 8px 26px rgba(32, 54, 91, .055)", float: "0 15px 48px rgba(32, 54, 91, .13)" },
    },
  },
  plugins: [],
};
