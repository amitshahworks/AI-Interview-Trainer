/** @type {import('tailwindcss').Config} */
export default {
  // class-based dark mode - we toggle a "dark" class on <html> ourselves
  darkMode: "class",
  // Tell Tailwind which files to scan for class names
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // A couple of custom shades so our blue/indigo gradients stay consistent
        primary: "#4f46e5",
        primaryLight: "#6366f1",
      },
    },
  },
  plugins: [],
};
