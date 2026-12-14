export default {
  id: "2014", core: "PHB", subclassLevel: null, standardLanguages: 0,
  shortRecovery: "all", hitDiceRecovery: 0.5, originBonuses: "species",
  exhaustion(level) {
    return { checkDisadvantage: level >= 1, halfSpeed: level >= 2, saveDisadvantage: level >= 3,
      halfHP: level >= 4, immobilized: level >= 5, penalty: 0, speedLoss: 0 };
  },
};
