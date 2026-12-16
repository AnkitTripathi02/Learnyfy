/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],

  theme: {

extend: {
  keyframes: {

    loading: {
      "0%": {
        transform: "translateX(-150%)",
      },
      "100%": {
        transform: "translateX(350%)",
      },
    },

    float: {
      "0%,100%": {
        transform: "translateY(0px)",
      },
      "50%": {
        transform: "translateY(-20px)",
      },
    },

    "contact-float": {
      "0%,100%": {
        transform: "translateY(0px)",
      },
      "50%": {
        transform: "translateY(-12px)",
      },
    },

    "contact-plane": {
      "0%,100%": {
        transform: "translate(0px, 0px) rotate(18deg)",
      },
      "50%": {
        transform: "translate(-14px, -10px) rotate(18deg)",
      },
    },

    "contact-glow": {
      "0%,100%": {
        opacity: "0.25",
        transform: "scale(0.9)",
      },
      "50%": {
        opacity: "0.65",
        transform: "scale(1.08)",
      },
    },

    "contact-letter": {
      "0%,100%": {
        transform: "translateX(-50%) rotate(3deg)",
      },
      "50%": {
        transform: "translateX(-50%) rotate(-2deg)",
      },
    },

    "contact-trail": {
      to: {
        strokeDashoffset: "-24",
      },
    },

    "contact-shine": {
      "0%,72%,100%": {
        opacity: "0",
        transform: "translateX(-150%) skewX(-18deg)",
      },
      "78%": {
        opacity: "0.65",
      },
      "90%": {
        opacity: "0",
        transform: "translateX(450%) skewX(-18deg)",
      },
    },

    "contact-enter": {
      from: {
        opacity: "0",
        transform: "translateY(20px)",
      },
      to: {
        opacity: "1",
        transform: "translateY(0)",
      },
    },

  },

  animation: {
    loading: "loading 2s ease-in-out infinite",
    float: "float 4s ease-in-out infinite",
    "contact-float": "contact-float 4s ease-in-out infinite",
    "contact-plane": "contact-plane 4.5s ease-in-out infinite",
    "contact-glow": "contact-glow 5s ease-in-out infinite",
    "contact-letter": "contact-letter 4s ease-in-out infinite",
    "contact-trail": "contact-trail 2.4s linear infinite",
    "contact-shine": "contact-shine 4.5s ease-in-out infinite",
    "contact-enter": "contact-enter 800ms cubic-bezier(0.22, 1, 0.36, 1) both",
  },
},

  },

  plugins: [],
}