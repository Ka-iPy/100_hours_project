export default {
  id: "2024", core: "XPHB", subclassLevel: 3, standardLanguages: 2,
  shortRecovery: 1, hitDiceRecovery: 1, originBonuses: "background",
  exhaustion(level) {
    return { penalty: 2 * level, speedLoss: 5 * level };
  },
};
