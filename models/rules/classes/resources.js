// A pool is only registered when its granting feature exists on this character.
// The fifth argument is the amount returned on a short rest for long-rest pools.
export const pools = {
  "Warrior Sidekick"({ add, level }) {
    add("Second Wind", level >= 20 ? 2 : 1, "shortRest");
    add("Indomitable", level >= 18 ? 2 : 1);
  },
  Barbarian({ add, table, revised }) {
    add("Rage", table("Rages"), "longRest", "Rage", revised ? 1 : 0);
  },
  Bard({ add, level, mod }) {
    add("Bardic Inspiration", Math.max(1, mod("charisma")), level >= 5 ? "shortRest" : "longRest",
      "Bardic Inspiration", 0, "d" + (level < 5 ? 6 : level < 10 ? 8 : level < 15 ? 10 : 12));
  },
  Cleric({ add, level, table, revised }) {
    add("Channel Divinity", revised ? table("Channel Divinity") : level >= 18 ? 3 : level >= 6 ? 2 : 1,
      revised ? "longRest" : "shortRest", "Channel Divinity", revised ? 1 : 0);
    if (revised) add("Divine Intervention", 1);
  },
  Druid({ add, level, table, revised }) {
    if (revised) {
      add("Wild Resurgence", 1, "longRest", "Wild Resurgence", 0, "Convert one Wild Shape to a level 1 slot");
      add("Nature Magician", 1, "longRest", "Archdruid");
    }
    add("Wild Shape", revised ? table("Wild Shape") : level === 20 ? "Unlimited" : 2,
      revised ? "longRest" : "shortRest", "Wild Shape", revised ? 1 : 0);
  },
  Fighter({ add, level, table, revised, cls }) {
    add("Second Wind", revised ? table("Second Wind") : 1, revised ? "longRest" : "shortRest", "Second Wind", revised ? 1 : 0);
    add("Action Surge", level >= 17 ? 2 : 1, "shortRest");
    add("Indomitable", level >= 17 ? 3 : level >= 13 ? 2 : 1);
    if (cls.subclassName === "Battle Master") {
      if ((cls.subclassSource || cls.classSource) === "XPHB") add("Relentless", 1, "turn", "Relentless", 0, "d8");
      add("Superiority Dice", 4 + Number(level >= 7) + Number(level >= 15), "shortRest", "Combat Superiority",
        0, level < 10 ? "d8" : level < 18 ? "d10" : "d12");
    }
  },
  Monk({ add, revised, table }) {
    const points = revised ? "Focus Points" : "Ki Points";
    add(points, table(points), "shortRest", revised ? "Monk's Focus" : "Ki");
    add("Uncanny Metabolism", 1);
  },
  Paladin({ add, level, table, mod, revised }) {
    add("Lay on Hands", level * 5);
    add("Channel Divinity", revised ? table("Channel Divinity") : 1, revised ? "longRest" : "shortRest",
      "Channel Divinity", revised ? 1 : 0);
    if (revised) {
      add("Paladin's Smite", 1);
      add("Faithful Steed", 1);
    } else {
      add("Divine Sense", Math.max(0, 1 + mod("charisma")));
      add("Cleansing Touch", Math.max(1, mod("charisma")));
    }
  },
  Ranger({ add, table, revised, mod }) {
    if (revised) {
      add("Hunter's Mark", table("Favored Enemy"), "longRest", "Favored Enemy");
      add("Tireless", Math.max(1, mod("wisdom")));
      add("Nature's Veil", Math.max(1, mod("wisdom")));
    }
  },
  Rogue({ add, level }) {
    add("Sneak Attack", 1, "turn", "Sneak Attack", 0, Math.ceil(level / 2) + "d6");
    add("Stroke of Luck", 1, "shortRest");
  },
  Sorcerer({ add, table, revised, level }) {
    add("Sorcery Points", table("Sorcery Points"), "longRest", "Font of Magic", !revised && level === 20 ? 4 : 0);
    if (revised) {
      add("Innate Sorcery", 2);
      add("Arcane Apotheosis", 1, "turn");
      add("Sorcerous Restoration", 1);
    }
  },
  Warlock({ add, level, revised }) {
    add("Magical Cunning", 1);
    if (!revised) add("Eldritch Master", 1);
    for (const n of [6, 7, 8, 9]) {
      const title = "Mystic Arcanum (" + n + "th level)";
      if (level >= 2 * n - 1) add(title, 1, "longRest", revised ? "Mystic Arcanum" : title, 0, "", 2 * n - 1);
    }
  },
  Wizard({ add, level }) {
    add("Arcane Recovery", 1, "longRest", "Arcane Recovery", 0, "Recover up to " + Math.ceil(level / 2) + " slot levels on a short rest");
  },
  Artificer({ add, mod, table, revised, level }) {
    add("Flash of Genius", Math.max(1, mod("intelligence")), "longRest", "Flash of Genius", revised && level >= 14 ? 1 : 0);
    if (revised) {
      add("Drain Magic Item", 1, "longRest", "Magic Item Tinker");
      add("Transmute Magic Item", 1, "longRest", "Magic Item Tinker");
    }
    add("Infused Items", table("Infused Items"), "manual", "Infuse Item");
    add("Spell-Storing Item", 2 * Math.max(1, mod("intelligence")));
  },
};
