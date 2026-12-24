/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        "dark-canvas": "#0B1220",
        "dark-surface": "#111A2B",
        brand: {
          50: "#F0F6FC",
          100: "#DCE9F6",
          200: "#BAD3EC",
          300: "#8AB4DD",
          400: "#5590C8",
          500: "#3272AE",
          600: "#1F4E79",
          700: "#1A4165",
          800: "#163552",
          900: "#112A41",
          950: "#0B1B2B",
        },
      },
    },
  },
  plugins: [],
};
