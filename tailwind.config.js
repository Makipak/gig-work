/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // warna brand app, sesuaikan sesuai selera — dipakai konsisten lewat className
        primary: "#16A34A", // hijau, asosiasi "uang/recehan/go"
        "primary-dark": "#15803D",
        danger: "#DC2626",
        warning: "#D97706",
      },
    },
  },
  plugins: [],
};
