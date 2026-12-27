// Mock de src/utils#Navigation (envoltorio de useNavigation) para pruebas de
// pantalla. useNavigation() exige estar dentro de un Screen real de
// React Navigation; para una prueba de pantalla aislada es más simple
// sustituir Navigation() por un objeto de navegación falso que envolver la
// pantalla en un stack completo solo para satisfacer el hook.

export const createNavigationMock = () => ({
  navigate: jest.fn(),
  goBack: jest.fn(),
  dispatch: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
});
