import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Lecture de localStorage, du thème ou de la taille d'écran après montage :
      // voulue, pour que le rendu serveur et le premier rendu navigateur soient identiques.
      "react-hooks/set-state-in-effect": "off",
      // Date.now() dans des composants serveur, recalculés à chaque requête.
      "react-hooks/purity": "off",
    },
  },
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts", "src/generated/**"],
  },
];

export default eslintConfig;
