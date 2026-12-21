# Character rules

Choose an edition on the first step. Saved characters reopen in their original mode.

| Mode | Character creation |
| --- | --- |
| **5e · 2014** | The default for new characters. Uses legacy classes, species, backgrounds and advancement feats. |
| **5.5e · 2024** | Uses revised classes and background ability increases. Legacy species and backgrounds are labeled. |
| **Mixed catalog** | Derives rules from the starting class and keeps the older custom workflow. The saved value `5e` still identifies this mode for compatibility. |

Search for **Variant Human** in step 2 or select **Human · PHB** and change its heritage. Standard Human and Variant Human are alternatives. In 2014 mode the variant gives two distinct +1 increases, a skill and a feat. The **Human · XPHB** card is the revised Human. When importing Variant Human into 2024 mode, this creator uses an Origin feat for the legacy feat slot and ignores species ability increases. See the [2024 character creation rules](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character) for guidance on older origins.

The spell picker shows the book next to **Read**. The hall Grimoire defaults to **All printings**. Choose an edition to see the corresponding spells and standard class lists. Optional lists, subclass spells and individual grants depend on character choices.

## Creating a character

Select a category counter to jump to its next open group. A group applies when it has all its picks. Changing an earlier selection can remove options that depended on it. Review shows the number of remaining picks on each step. An exclamation mark flags a warning or invalid selection. **Save draft** keeps partial groups so you can finish them later from the character sheet. A failed preview or an invalid spell selection blocks saving until corrected.

In **Scores & Features**, assigning a standard array score swaps the two affected abilities. Switching score modes remembers each allocation while the wizard is open. Only the active allocation is saved.

In **Background**, search by name, skill, feat, setting or book. Expand **Secrets, gifts & background features** to search those options separately. **Read** opens the description in place. Oracle and Pious reveal the Theros piety field. Iconoclast excludes both.

When a background or feat needs a setting, use the prompt to enable its rules. You can turn them off in **Background**. Enabling Eberron also reveals the Dragonmarked House renown field.

In **Scores & Features** and **Review**, search by feature, option, class or book. Combine terms such as `skills perception` to narrow the results. Select a matching button to fill a choice, or open a granted feature to read it. Unavailable feats show their prerequisites. Press **Escape** in the search field to show everything again.

Try `Human Draconic` or `Acolyte Aquan` to find a language for a specific choice. Open picks include the language catalog and named dialects. For choices that default to standard languages, the creator marks additional options **DM approval**. Confirm those choices with your DM. The 2024 starting pair and features that name a specific list still use their own lists.

To create a sidekick, enable the option in step 1, choose a creature in step 2 and pick an eligible class in step 3. The creature supplies the starting scores and equipment. The preview estimates the hit points for new levels. Saving rolls those Hit Dice once and preserves the rolls on advancement.

For legacy classes, expand **Optional class features** in the feature picker. The list is filtered by class, subclass and level. Selecting a replacement removes the original grant. For example, a Ranger can replace Natural Explorer with Deft Explorer and gain Roving and Tireless at later levels. New builds start with optional features off. Previously saved characters retain their existing grants.

## Playing from a saved sheet

Use **Rules & Resources** after saving any ordinary sheet edits. Equipment, preparation, resources, custom modifiers and stat sources remain available by default.

The combat controls described below are hidden by default. Set `ENABLE_COMBAT_UI=true` in the server environment and restart to show them. This display setting preserves existing encounters and leaves the rules API available.

- Set the roll, ability, damage type and relevant circumstances under **Change encounter**. The result shows situational adjustments. The stat breakdown lists the base numbers separately.
- **Use** spends one use. **Restore** corrects a counter. An action such as starting Rage or healing with Second Wind already spends its cost.
- **Next turn** resets turn counters. **Next round** also advances a turn and reduces durations. Use the extension control when the requirements to maintain a revised Rage are met.
- Applying incoming damage handles the selected damage type, temporary HP and a pending concentration save. Record the result of that save before applying another hit. Starting another concentration effect replaces the first.
- Enter incoming damage before modifiers. Choose a Dexterity save outcome only when a successful save normally halves the damage. Select a reaction only when the triggering event qualifies. The sheet accounts for Evasion, resistance, ward absorption, temporary HP and form HP. Record the total Constitution save when using Relentless Rage. Projected Ward takes the ally's incoming damage as entered and returns the remainder for their player.
- Use recovery buttons to spend resources and apply healing to yourself. Select the number of dice or points where available. Lay on Hands offers separate actions for eligible conditions. The general resource buttons only change the counters.
- A short rest advances 600 rounds. A long rest advances 4,800. Dawn, dusk and midnight are separate recharge events. Item charge dice use server-side rolls when the recharge expression is supported.
- Use a named custom modifier for a table ruling. Select its trigger and duration. A duration of zero lasts until removal. Identical sources of the same modifier type use only the strongest active value.

## Using catalog rules

- Search by name, class or book in the rule library. Choose a result to inspect its source, prerequisites, dice and supported tables. A table roll shows the matching outcome. Pin a rule to save choices, a note or a counter. Removing the ruling also removes its linked modifiers.
- Supply campaign and House renown when relevant. The engine checks those values against the requirement. Players establish the story facts at the table.
- Add items from the library. Open **Equipment and attunement** to unpack a kit, equip an item, attune, or drink a supported potion. Inventory totals exclude unknown values. A stack shares its charge and use counters. Add separately tracked items as separate entries.
- **Buy** pays the catalog price from your purse and makes change. **Add to inventory** records an item received without payment. Use **Exchange** to convert treasure, trade goods and local currency at listed value when your table permits. The latest transaction shows the quantity and change in copper pieces.
- For a tool with listed tasks, choose the task and any skill the table considers applicable. The 2024 check uses the tool ability and grants advantage for overlapping proficiencies. Expertise doubles the proficiency bonus only once.
- Casting options depend on the character's spellbooks, slots, resources and active equipment. The sheet tracks supported item charge costs, uses and recharge events. Select the target carefully. Casting for another target tracks the caster's costs and concentration, leaving target changes to that player.
- For self-casts, choose the affected skill, ability or damage type when offered. Legacy Guidance and Resistance apply to the next eligible sheet roll. For cantrips with several outcomes, use the roll that matches the target or trigger. The sheet automatically creates Arcane Ward on a qualifying cast and Expert Divination recovers the highest eligible expended regular slot.
- Learn an eligible beast before starting Wild Shape. The form card holds temporary statistics. The sheet uses the form for AC, movement and relevant rolls, keeping the original character underneath. Self-targeted Polymorph also changes mental ability checks. Legacy beast HP and revised temporary HP follow separate damage paths.

## Coverage and limits

The catalog audit counts named records and nested entries, including reference material, repeated names and parent headings. A count of entries is not a count of distinct mechanics. The classification uses explicit handlers and structured fields. It can miss a grant applied by a parent. Only narrowly tested exact grants receive the automated label.

| Label | Meaning |
| --- | --- |
| Automated | The specified grant has a dedicated regression check for this edition. |
| Partial | A counter, structured field or part of the feature is handled. |
| Choice | The entry contains options. Inspect the selected benefit separately. |
| Situational | A handler evaluates some circumstances supplied on the sheet. |
| Descriptive | Reference material. |
| Unsupported | The audit could not identify a verified handler for this entry. |

The runtime sweep tests payment, duration and persistence across the loaded spells, forms and supported item actions. It does not verify every effect described by each entry. For example, a spell can have working slot and concentration tracking while requiring the table to resolve movement or conditions on other creatures.

The app tracks one character. Players supply target state, timing, attack eligibility and narrative facts. Some subclass riders, beast actions, special item activation requirements and spell outcomes still require a ruling. Use a linked modifier for numeric effects. Both the builder and the creator (`public/js/advancement.js`) support multiclassing, level order and shared multiclass slots. Existing saves gain encounter defaults on load. Features missing from an old save are not reconstructed from prose.

## Engineering checks

| Command | Purpose |
| --- | --- |
| `npm test` | Persistence, authorization, rules, prerequisites, feature selection, loader and Cerberus regression checks |
| `node test-defense.js` | Edition-specific damage, recovery, spell choices and class replacements |
| `node test-trade.js` | Catalog purchases, treasure exchange, change and tool checks |
| `node scripts/audit_coverage.js` | Category totals by collection, with separate top-level and nested counts |
| `node scripts/audit_runtime.js` | Exercise spell payment, form reversion, dice, tables, packs, potions and item spell usage |
| `node scripts/audit_coverage.js --json` | Write the entry inventory to `rules-coverage.json` in the working directory |
| `node scripts/audit_rules.js` | Round trips, conditions and rests over levels 1–20, followed by seeded scenarios |
| `node scripts/audit_revised.js` | Compare revised builds with previews after choosing options and serializing |
| `node scripts/audit_features.js --sweep` | Check feature extraction and preview combinations |
| `node scripts/audit.js --sweep` | Check spell selection contexts |

The owner can search `GET /api/character/:id/sources/catalog` with q, collection, status and offset, or request one record by id. The owner can inspect `GET /api/character/:id/sources/rules` and `GET /api/character/:id/sources/resources`. Rules actions use `PUT /character/:id` with the current numeric revision and a ruleAction object. Set simulate to true to inspect the result without persisting it. A stale revision returns HTTP 409. Invalid actions return HTTP 400.
