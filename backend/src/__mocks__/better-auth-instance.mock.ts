/** Double de test de better-auth (instance) : évite d'ouvrir une base dans les tests unitaires. */
export const auth = {
  api: {
    getSession: jest.fn().mockResolvedValue(null),
  },
  handler: jest.fn().mockReturnValue(jest.fn()),
};
