/** @type {import('tailwindcss').Config} */
module.exports = {
  // Scan all JSX/JS files so unused classes get purged in production builds
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // Inter first, then system fonts, so text looks the same on every device
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
}
