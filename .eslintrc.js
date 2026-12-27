// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  ignorePatterns: ['/dist/*', '/modules/*/android/build/*'],
  rules: {
    // eslint-plugin-react-hooks saltó de v5 a v7.1.1 al actualizar
    // eslint-config-expo a ~56.0.4 (S-01.5) y trae dos reglas nuevas del
    // preset "recommended" (orientadas a compatibilidad con React Compiler)
    // que no existían antes: detectan 20 violaciones preexistentes en 6
    // archivos ajenos a esta sesión (AppComboBox, MultiSelect,
    // TransactionCard, NewPassword, Home, Transactions). Arreglarlas exige
    // tocar timing real de efectos de carga de datos (regla del plan: no
    // combinar salto de SDK con rediseño funcional). Desactivadas aquí,
    // documentadas como pendiente real en la ficha de S-01.5.
    'react-hooks/refs': 'off',
    'react-hooks/set-state-in-effect': 'off',
    'no-restricted-imports': ['error', { paths: [{ name: 'react-native', importNames: ['Alert'], message: 'Usa AppDialog (src/components/AppDialog): la alerta nativa ignora el tema de la app.' }] }],
  },
};
