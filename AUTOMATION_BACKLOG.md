# Full automation backlog

Start with the [implementation checklist](#implementation-checklist). Use the [catalog inventory](#catalog-inventory) to find a specific rule and the [acceptance criteria](#acceptance-criteria) to decide when it can leave the list. See [RULES.md](RULES.md) for current behavior.

The goal is to calculate every deterministic consequence of a legal choice and explain its source. Players still choose actions and targets. The table supplies facts such as campaign membership or whether a creature can see another. The application should ask once for missing facts, explain why they matter, and apply the resulting rule automatically.

The inventory covers every open **named** record in the loaded catalog. One record can contain several mechanics. A heading, reprint or nested example can also describe a mechanic handled elsewhere. The audit uses names and structured fields to suggest coverage. A reviewer still needs to read each source, including unnamed clauses, before claiming complete automation. Records absent from the loader cannot appear in this inventory.

## Implementation checklist

### 1. Establish what each rule grants

- [ ] Extend [the coverage audit](scripts/audit_coverage.js) to identify individual effects inside unnamed paragraphs, tables, lists, options, scaling text and cross-references. Track loaded and excluded source files and report unresolved or skipped records.
- [ ] Map each effect to its book, edition, parent, level, selection, target, trigger, cost, duration, formula, restrictions and tests. Preserve the difference between a missing field and a deliberate zero.
- [ ] Compare repeated and inherited entries. Link equivalent text to a shared handler while retaining source-specific overrides. Record which parent implements each nested grant. Separate examples, headings and flavor text with a review reason.
- [ ] Replace name-only coverage decisions in [Coverage.js](models/rules/Coverage.js) with evidence for the exact effect and edition. A working counter proves expenditure only. Verify what spending it does.

### 2. Finish creation and advancement

- [ ] Add multiclass selection, level order and prerequisites to the wizard. Recalculate first-class saves, later training, hit dice, advancement choices, shared slots, Pact Magic and class-specific spell limits after every change.
- [ ] Review class, subclass and optional feature progressions at every unlock and replacement level. Cover legacy subclasses imported into revised classes, sidekicks, duplicate names and mutually exclusive benefits. Check each optional replacement's later upgrades.
- [ ] For species, subraces, backgrounds and character creation options, resolve all alternate abilities, sizes, movement, senses, languages, tools, training, equipment, spells, feats, duplicate substitutions and level gates. Verify older origins under revised rules.
- [ ] Resolve every feat, boon, invocation and nested choice, including repeatability, prerequisite chains, exclusions, prerequisites gained in the same step and benefits lost on reselection. Prevent a feature from satisfying its own prerequisite.
- [ ] Keep remaining counts, invalid picks and dependency explanations consistent across preview, save, reload and advancement. Distinguish an intentional draft from a rules-complete sheet.
- [ ] Model narrative requirements with source-linked campaign facts, dates, approvals and revocation. Distinguish unknown, unmet and satisfied. Recheck dependent grants when facts change.

### 3. Resolve encounters across participants

- [ ] Add persistent actors, targets, allies, companions and summoned creatures. Track initiative order, position, movement, perception, range, line of sight, cover, areas, terrain, light and target eligibility.
- [ ] Track action, bonus action, reaction and movement budgets. Resolve start and end of turn separately, including interrupts, simultaneous triggers, once per turn versus once on the actor's turn, and effects ending on another creature's turn.
- [ ] Connect checks, attacks, critical hits, saving throws, rerolls and damage to the affected actor. Resolve multi-hit and multi-target actions, mixed damage types, saves for half damage, reductions, immunity, vulnerabilities and optional reactions in edition order.
- [ ] Automate repeated saves, condition application and removal, immunities, incapacitation, concentration, exhaustion, death saves, stabilization, revival, excess damage and temporary HP ownership. Test competing sources and early expiry.
- [ ] Validate class and subclass riders against actual events. Examples include a Rogue's Sneak Attack eligibility and Cunning Strike costs, a Bard sharing Leading Evasion, a projected ward protecting an ally, and a Ranger changing a marked target.
- [ ] Complete companions and changing forms. Resolve beast traits and actions, retained proficiencies, equipment handling, form-specific movement, senses, spell restrictions, alternate stat blocks, transitions and reversion. Verify Polymorph on other actors.

### 4. Complete spells, items and resources

- [ ] Check each spell's acquisition, preparation, replacement, ritual eligibility, components, casting time, payment options, free uses, upcasting and source-specific spellcasting ability. Reject illegal casts before consuming anything.
- [ ] Implement actual spell outcomes for each target. Resolve alternatives such as wounded versus unwounded rolls, separate beams, ongoing areas, movement, summons, transformations, triggered damage, healing and condition changes. Confirm that concentration, dispelling and expiry undo only the owning effect.
- [ ] Implement missing choices for optional effects. Allow a player to decline automatic benefits or choose an eligible recovery slot where the rules permit. Include Arcane Ward creation, Expert Divination and timing of legacy Guidance.
- [ ] Review all item activations, attunement requirements, equipment conflicts, charges, recharges, depletion, destruction, curses and consumables. Resolve attached spells without structured costs from their actual text. Track separate copies within a stack independently.
- [ ] Complete inventory mechanics for containers, coin weight, encumbrance, mounts and vehicles. Review prices without a whole-copper value, discounts, crafting, downtime, service costs and table-specific availability.
- [ ] Reconcile all resource pools with level changes, temporary grants, short and long rests, time of day, interrupted rests, initiative and recovery limits. Verify that one action pays exactly once, including when multiple features use the same pool.

### 5. Make behavior reproducible

- [ ] Store source-linked inputs, outcomes, roll history and modifier explanations. Include why a suppressed or inactive effect did not apply. Preserve manual rulings through upgrades without double-counting a new automatic handler.
- [ ] Migrate old saves with versioned, repeatable conversions. Flag ambiguous choices for review. Verify that preview, save, reload, export and subsequent edits yield the same effective sheet.
- [ ] Apply related changes to all actors atomically. Test authorization, invalid combinations, stale revisions, retries and simultaneous actions. A rejected action must leave HP, conditions, inventory, currency and counters unchanged.
- [ ] Add deterministic regression cases for every effect and edition, plus interactions, boundary levels and conflicting sources. Check desktop, mobile and keyboard flows. Track build, search and action latency against a repeatable baseline.
- [ ] Run catalog, runtime and build checks in continuous integration. Fail when a new mechanical clause has no disposition, a mapped test disappears or a verified effect regresses.

## Acceptance criteria

For each inventory entry, inspect the original text with its parent. Record one disposition for every clause.

| Disposition | Evidence required |
| --- | --- |
| Implemented | Source-specific handler and tests for legal use, invalid use, scaling, expiry and persistence where applicable |
| Inherited or repeated | Link to a tested parent or equivalent effect and proof that the grant applies exactly once |
| Table input | Named fact or player choice, validation, stored provenance and tests for every deterministic consequence |
| Reference only | Review note explaining why the text changes no game state |

A release can claim complete coverage for a declared catalog version when no clause is unreviewed, every deterministic effect has passing evidence, and none of the listed interactions relies on a player doing the arithmetic. A successful cast or build alone does not establish that result.

Run `npm test`, then the [engineering checks](RULES.md#engineering-checks). Use `node scripts/audit_coverage.js --json` for catalog paths and metadata. Run `node scripts/audit_coverage.js --markdown` to refresh the inventory below. Keep review notes above the generated section.

<!-- generated-catalog -->

## Catalog inventory

**13,619 records to review** across 13,875 named entries. The audit excludes 13 verified grants and 243 reference entries from this list.

| Status | Top level | Nested | Total | Next step |
| --- | ---: | ---: | ---: | --- |
| unsupported | 3298 | 5849 | 9147 | Find a handler or implement the missing effects. Check the parent before duplicating work. |
| partial | 3783 | 361 | 4144 | Compare all clauses with the working grant, counter, payment or other structured behavior. |
| situational | 179 | 100 | 279 | Verify the trigger, target, timing, stacking, expiry and inactive case. |
| choice | 34 | 15 | 49 | Test every branch, selection limit, dependency, replacement and resulting grant. |

Each line gives the catalog ID, book, status and name. Class and subclass names and levels appear where available. Indented lines belong to the preceding parent. Use the ID to look up the exact row in the JSON audit, including repeated names. Search the sheet’s rule library by name and book to read the text.

| Collection | Unsupported | Partial | Situational | Choice |
| --- | ---: | ---: | ---: | ---: |
| [classes](#classes) | 9 | 21 | 0 | 0 |
| [subclasses](#subclasses) | 124 | 191 | 0 | 0 |
| [classFeatures](#classfeatures) | 552 | 381 | 72 | 8 |
| [subclassFeatures](#subclassfeatures) | 2126 | 458 | 121 | 41 |
| [races](#races) | 859 | 179 | 42 | 0 |
| [subraces](#subraces) | 235 | 98 | 3 | 0 |
| [backgrounds](#backgrounds) | 1092 | 175 | 0 | 0 |
| [feats](#feats) | 440 | 220 | 4 | 0 |
| [optionalFeatures](#optionalfeatures) | 92 | 123 | 9 | 0 |
| [charoptions](#charoptions) | 96 | 0 | 0 | 0 |
| [items](#items) | 3058 | 1147 | 0 | 0 |
| [itemGroups](#itemgroups) | 121 | 20 | 1 | 0 |
| [itemEntries](#itementries) | 13 | 0 | 0 | 0 |
| [magicVariants](#magicvariants) | 51 | 215 | 2 | 0 |
| [spells](#spells) | 279 | 916 | 25 | 0 |

### classes

~~~~text
3b222768c70917f65e12bf6e TCE partial Artificer
0a93876c7ab9f23fa3981608 EFA partial Artificer
b5c0d5011e76750041f23738 PHB unsupported Barbarian
37308a238febb7c10244d824 XPHB unsupported Barbarian
01ff5c6cc8ddf39c98099dca PHB partial Bard
eaa06a0b83e9997d38637c9b XPHB partial Bard
9766fb8b6ed98ac9e5d443cc PHB partial Cleric
41b51e954cca77f88be19094 XPHB partial Cleric
a1aab5f5afd9a9bc14c90c97 PHB partial Druid
813d1162e1ca00b5edc7a10c XPHB partial Druid
a84a90da4e8a12ebd7b16df9 PHB unsupported Fighter
778f11e3dc0ea2eccb0a70d1 XPHB unsupported Fighter
002e74594c18f0aafc72b180 PHB unsupported Monk
16998e811d64ef4f211956fc XPHB unsupported Monk
705e8c11e23f3940ecd4f0f3 UATheMysticClass unsupported Mystic
494b4768be01006b4929937a PHB partial Paladin
773a8b7bf19e77775daa4718 XPHB partial Paladin
037d09f241e8e1b83fb649f0 PHB partial Ranger
c5c393242868c1d378eb1e04 XPHB partial Ranger
1df098b814a7f6f39fe1b68f PHB unsupported Rogue
031bac5e1ecb787200249882 XPHB unsupported Rogue
8ed1241be702ba66d28b3467 TCE partial Expert Sidekick
7c1864ee333eff9f97fbd5cf TCE partial Spellcaster Sidekick
403f7eba07ecee4db3f4c099 TCE partial Warrior Sidekick
f344f0e73dd918c203336d13 PHB partial Sorcerer
eac41425151752f5dc6e6cfc XPHB partial Sorcerer
8e8a495589508bfd699d3f76 PHB partial Warlock
7395ee77874ebf69026dab4a XPHB partial Warlock
8384eb8b2fe4ac0b9ab22931 PHB partial Wizard
b0195b8afd047b7a81511435 XPHB partial Wizard
~~~~

### subclasses

~~~~text
15f0566e90a502d9eff5ef39 TCE partial Artificer / Alchemist
d02b9386e8eb6473fb8604b3 TCE partial Artificer / Alchemist
2423c15405e9954a8fc8270c TCE partial Artificer / Armorer
9d6c5a557f2499e795928725 TCE partial Artificer / Armorer
381f1542f04752c27b78999e TCE partial Artificer / Artillerist
1dc32e2d28461be3c9ff41ed TCE partial Artificer / Artillerist
cd8367d2d018924ee8e01e19 TCE partial Artificer / Battle Smith
663c0541f14fd625299e8962 TCE partial Artificer / Battle Smith
4b895db5affc1bffb73bd60d EFA partial Artificer / Alchemist
bef217c976664e54d504c7a7 EFA partial Artificer / Armorer
a309cee93858385764650905 EFA partial Artificer / Artillerist
42663838cbf858abac77898d EFA partial Artificer / Battle Smith
9747d33fefe03cdf2dee25e3 EFA partial Artificer / Cartographer
d7b7f53e3816e59c054a85e6 PHB unsupported Barbarian / Path of the Berserker
18ae304083ab0abefd06179d PHB unsupported Barbarian / Path of the Berserker
58401b0e842c24d8febc30de PHB partial Barbarian / Path of the Totem Warrior
3569632d86a9bf5587c96922 PHB partial Barbarian / Path of the Totem Warrior
cd0b1104b592fbccb88efe95 SCAG unsupported Barbarian / Path of the Battlerager
2fabb75d5cf2bcc0cbf92a97 SCAG unsupported Barbarian / Path of the Battlerager
131fa2959134ace15548f28b XGE partial Barbarian / Path of the Ancestral Guardian
8df02bf13598c0a0edb6a805 XGE partial Barbarian / Path of the Ancestral Guardian
72de8b27fb830f2b4e93b926 XGE unsupported Barbarian / Path of the Storm Herald
dbdbeec80549f2e4e58d0ca4 XGE unsupported Barbarian / Path of the Storm Herald
455d5f41299e2f8963aef81d XGE unsupported Barbarian / Path of the Zealot
1335785619be64b5a8fd8a80 XGE unsupported Barbarian / Path of the Zealot
b334fbf10ce82fe6ef859534 TCE unsupported Barbarian / Path of the Beast
b3eed571534f804685e72a86 TCE unsupported Barbarian / Path of the Beast
453c649f19c0fed5ebe43227 TCE unsupported Barbarian / Path of Wild Magic
008f9b9a51883e7114277d59 TCE unsupported Barbarian / Path of Wild Magic
f985ee8644d18ba8f5b7deed BGG partial Barbarian / Path of the Giant
b6c4b2d509ea3da0d8cd3020 BGG partial Barbarian / Path of the Giant
27ff4427a1c42557b6585938 XPHB unsupported Barbarian / Path of the Berserker
bfc2d4027fbd96658c706198 XPHB partial Barbarian / Path of the Wild Heart
897d44918ac387bac40c349a XPHB unsupported Barbarian / Path of the World Tree
6bf75b866b612a011a21b371 XPHB unsupported Barbarian / Path of the Zealot
e5a6757ba1991cdc52d45b1a PHB partial Bard / College of Lore
3e377b1a78c1b80e5f204a48 PHB partial Bard / College of Lore
201fdb85b15d9b25bba06067 PHB unsupported Bard / College of Valor
2b743c3dce814b256eacf0a1 PHB unsupported Bard / College of Valor
cedde747a7eac08e6a852e3e XGE partial Bard / College of Glamour
241670b5cf9ccd096d08c4ef XGE partial Bard / College of Glamour
93a848d96456ebe41e597702 XGE unsupported Bard / College of Swords
b7a85b4bc118d7cacfa0853d XGE unsupported Bard / College of Swords
9f2caa68628f7a387d7f87b1 XGE unsupported Bard / College of Whispers
2892570ace176c50c0870e28 XGE unsupported Bard / College of Whispers
89963f79106c9a6a7342e9e2 TCE unsupported Bard / College of Creation
167b584d5e7cc2aa3194cc37 TCE unsupported Bard / College of Creation
5b059cfab55931978abd6ba7 TCE unsupported Bard / College of Eloquence
f93c2fd4a54d6238ce7e995e TCE unsupported Bard / College of Eloquence
6100916f9d0d8227282dba3e VRGR partial Bard / College of Spirits
960b4c1fba9fb602317dac80 VRGR partial Bard / College of Spirits
9925e113eae8925430101499 XPHB unsupported Bard / College of Dance
68e85cfcdb258724ac12ddcc XPHB partial Bard / College of Glamour
24d62c85bbfd2407c84f4167 XPHB partial Bard / College of Lore
cd9273c78c5871b538ba08f2 XPHB unsupported Bard / College of Valor
5eb2e671b7814f6f01ca551c FRHoF partial Bard / College of the Moon
e5179b6a6599a61cf7434f83 PHB partial Cleric / Knowledge Domain
c47f40e32690ffd2daad8cc1 PHB partial Cleric / Knowledge Domain
8db36f35e88255dd5bfa9b60 PHB partial Cleric / Life Domain
5839c27275fe7bce626f6c47 PHB partial Cleric / Life Domain
dcccae2895c2ddce73c4cd55 PHB partial Cleric / Light Domain
ec03de24ea0429d92bcbe7c7 PHB partial Cleric / Light Domain
37c8b9dab3f18e5fa38c6497 PHB partial Cleric / Nature Domain
b5352e733a8e2cfa3c036f3e PHB partial Cleric / Nature Domain
7a3762bb2087d82ff8227c30 PHB partial Cleric / Tempest Domain
82dbff13b5bad81924e9216a PHB partial Cleric / Tempest Domain
5531df8b40cb7e3728a43fb1 PHB partial Cleric / Trickery Domain
3c688891b1fb0c543ef1cd30 PHB partial Cleric / Trickery Domain
29358905a12f3da7b3c744c0 PHB partial Cleric / War Domain
878d140a27624dd6dfe96425 PHB partial Cleric / War Domain
f0f19629162cc56caa9d2f20 DMG partial Cleric / Death Domain
8cef6a392cb8f5a9493c9240 DMG partial Cleric / Death Domain
3ac6068332ffd299501a8042 SCAG partial Cleric / Arcana Domain
ea56ed9327102cb4a908646d SCAG partial Cleric / Arcana Domain
30a3feef3101f304b3fa1703 PSA partial Cleric / Ambition Domain (PSA)
7a5e9bfd0d38a2f31d4378fc PSA partial Cleric / Ambition Domain (PSA)
649251a48ec8ad8d03b2d9d7 PSA partial Cleric / Knowledge Domain (PSA)
f2cb7afb171730f14a531b7f PSA partial Cleric / Knowledge Domain (PSA)
602344eaec18376d6bd6fdcd PSA partial Cleric / Solidarity Domain (PSA)
edfee2e639de3bfef39e5e5e PSA partial Cleric / Solidarity Domain (PSA)
3342b1563dda44371a19e5a4 PSA partial Cleric / Strength Domain (PSA)
d4be8390fdc26552a0dc8c9c PSA partial Cleric / Strength Domain (PSA)
3e6a9581f719af163abac77c PSA partial Cleric / Zeal Domain (PSA)
f38c8ea11f1710b36086d450 PSA partial Cleric / Zeal Domain (PSA)
de027ce724b024826a4193b3 XGE partial Cleric / Forge Domain
c2ae917bde7d9733ce35ffff XGE partial Cleric / Forge Domain
ce905de575b533deeff99d98 XGE partial Cleric / Grave Domain
00203b71733c2233e3002b78 XGE partial Cleric / Grave Domain
bf8fc9730809cec0d2cf07e1 TCE partial Cleric / Order Domain
0d67a6820c42198d2ab48ed9 TCE partial Cleric / Order Domain
01a6958b1421cd0717c83052 TCE partial Cleric / Peace Domain
f19d6f807822f0603f7edea1 TCE partial Cleric / Peace Domain
92d65e5bf243dae0c736cc5e TCE partial Cleric / Twilight Domain
6f92c426dac374888784e97b TCE partial Cleric / Twilight Domain
52fe3f31af1004a3bb0936be XPHB partial Cleric / Life Domain
e232983f6587442da41b6d22 XPHB partial Cleric / Light Domain
80b7d8a3fd862ae0c148849b XPHB partial Cleric / Trickery Domain
8ea81352791e1acc610bc62c XPHB partial Cleric / War Domain
3fbcbfa57fc25a12cdb11602 FRHoF partial Cleric / Knowledge Domain
98b330203ff49e244952f13e PHB partial Druid / Circle of the Land
df4a4f3aa7ffd02202086803 PHB partial Druid / Circle of the Land
b0aefa6d8bd28b77decbffec PHB partial Druid / Circle of the Moon
4d01ef04ca310273a7c8bbf4 PHB partial Druid / Circle of the Moon
05138b2ee9076447c3051090 XGE unsupported Druid / Circle of Dreams
f13ed31dd85de19b46fcd848 XGE unsupported Druid / Circle of Dreams
2059820d43cd6928868f00db XGE unsupported Druid / Circle of the Shepherd
0c06f187a797a8e43ffd024f XGE unsupported Druid / Circle of the Shepherd
4df9108c10bd719df6d9dd60 TCE partial Druid / Circle of Spores
f5fbce377a576ade97e39f5e TCE partial Druid / Circle of Spores
8b093603edfbc67603d360c2 TCE partial Druid / Circle of Stars
fc5822057b4380cbc492544a TCE partial Druid / Circle of Stars
50237f3a5338d5b5073f0a75 TCE partial Druid / Circle of Wildfire
ef4c735e91b0ceb85cbccdc3 TCE partial Druid / Circle of Wildfire
9085c2e963634a1232dae53a XPHB partial Druid / Circle of the Land
ebbc8b84675468bbd13f5d6b XPHB partial Druid / Circle of the Moon
5742b8d066b913dd19038c76 XPHB partial Druid / Circle of the Sea
f29063dadb0b0b1fc11b1505 XPHB partial Druid / Circle of the Stars
42dd7266b2fd0b08b04f5eee PHB unsupported Fighter / Battle Master
522146efd5e5f530ef6125e4 PHB unsupported Fighter / Battle Master
ea12e37291b6300d639f6d9f PHB unsupported Fighter / Champion
5b13ec4341c37953b99d3626 PHB unsupported Fighter / Champion
3a18714a12b0d9cb3b7d6d42 PHB partial Fighter / Eldritch Knight
2cd7a0c9d998fa28d7259c5c PHB partial Fighter / Eldritch Knight
c778bc9cde74c5f1a4b70c53 SCAG unsupported Fighter / Purple Dragon Knight (Banneret)
24fefd6211c061a8d26c3824 SCAG unsupported Fighter / Purple Dragon Knight (Banneret)
d4ab32a10a99d39bdc838735 XGE partial Fighter / Arcane Archer
1a4387985839e50debb5e174 XGE partial Fighter / Arcane Archer
f0e9e740a271be3a9527fec3 XGE unsupported Fighter / Cavalier
5bb0d95ca4eb0e2181337867 XGE unsupported Fighter / Cavalier
a17ab0593420d18f3f606da9 XGE unsupported Fighter / Samurai
1f2fbffd649787d30c333cbf XGE unsupported Fighter / Samurai
65f80e991d37a418ffa7c43d EGW unsupported Fighter / Echo Knight
9a6ce0a789da65b0f0776403 EGW unsupported Fighter / Echo Knight
eecdd0944e8ff88e4979ff13 TCE partial Fighter / Psi Warrior
419dae87fb2d342dd9e825eb TCE partial Fighter / Psi Warrior
dec0fc342e59b409c969aefc TCE unsupported Fighter / Rune Knight
a9e07edf6fedabce4f42bf0b TCE unsupported Fighter / Rune Knight
6673730749e3c72abcea0197 XPHB unsupported Fighter / Battle Master
2efff54d37540507c42a7781 XPHB unsupported Fighter / Champion
9e11160f15fdf5aff725706c XPHB partial Fighter / Eldritch Knight
f5ce958e337bb9bd3d047fcf XPHB partial Fighter / Psi Warrior
dcc687d8d46debb992d2d3a8 FRHoF partial Fighter / Banneret
e9aee573258b02946758e4c7 PHB partial Monk / Way of Shadow
1a16bded146699ca5555eae7 PHB partial Monk / Way of Shadow
a2f8c191c9a648eb566e184d PHB unsupported Monk / Way of the Four Elements
7d5d5657b93f5676f67dd82e PHB unsupported Monk / Way of the Four Elements
4779c1cad04e2f60d7ecdadc PHB partial Monk / Way of the Open Hand
57d85983eaf7c1a475cbafbf PHB partial Monk / Way of the Open Hand
660d8bffe244f212c5c2671e SCAG unsupported Monk / Way of the Long Death
6895b9a37281f42a284ba023 SCAG unsupported Monk / Way of the Long Death
4f5fb4256166443fc6558b3d XGE unsupported Monk / Way of the Drunken Master
f49d72c9708b10f8dc590fcb XGE unsupported Monk / Way of the Drunken Master
5b9e84ddb897f6a84d71316c XGE unsupported Monk / Way of the Kensei
1145bb6fd18782f70753469b XGE unsupported Monk / Way of the Kensei
ca3108afa2d8156a08bf3cdd XGE partial Monk / Way of the Sun Soul
84b02406482784dd9d0ba79e XGE partial Monk / Way of the Sun Soul
150851c1b8d99aea30f5e9b9 TCE unsupported Monk / Way of Mercy
132aae69beb6f74bd8d428c0 TCE unsupported Monk / Way of Mercy
fccb0b1de5e4186eb3a7f51f TCE unsupported Monk / Way of the Astral Self
af50ea15678c6f8fa6f951af TCE unsupported Monk / Way of the Astral Self
50f9f9f4ab3c49af78afc4c1 FTD unsupported Monk / Way of the Ascendant Dragon
d35701f81f95a46e3c6c628b FTD unsupported Monk / Way of the Ascendant Dragon
190ee84b29f4f20f75d52bb5 XPHB unsupported Monk / Warrior of Mercy
e649b033f5908890f73f3bc8 XPHB partial Monk / Warrior of Shadow
2a26615f120ff976586e2610 XPHB partial Monk / Warrior of the Elements
ce81ef57b8a970cf89d41c40 XPHB unsupported Monk / Warrior of the Open Hand
fe2c91310314919b88dfaf50 UATheMysticClass unsupported Mystic / Order of the Avatar
f5695094e850c03abfa19984 UATheMysticClass unsupported Mystic / Order of the Awakened
e6f9fdc99035e1fa2047c0bb UATheMysticClass unsupported Mystic / Order of the Immortal
b1782c1cd011fe801638cbb1 UATheMysticClass unsupported Mystic / Order of the Nomad
a4dc0c99b929512bafa10656 UATheMysticClass unsupported Mystic / Order of the Soul Knife
3cc5fa841e89f07ba466dc56 UATheMysticClass unsupported Mystic / Order of the Wu Jen
dec1f01dd65647c95125ad01 PHB partial Paladin / Oath of Devotion
a04462abf1ade99c3f947727 PHB partial Paladin / Oath of Devotion
7520282eb159760ac97021a7 PHB partial Paladin / Oath of the Ancients
6d79e66b0be0fc70c027d3c6 PHB partial Paladin / Oath of the Ancients
63ea585a56be8b38d4b3a005 PHB partial Paladin / Oath of Vengeance
b5c4f60257413fd4991cbac6 PHB partial Paladin / Oath of Vengeance
489d4efe04b06c60bdc47f5b DMG partial Paladin / Oathbreaker
9f7fb0fd7f80ca5d96784c8e DMG partial Paladin / Oathbreaker
0e4fe55e1329697712720968 SCAG partial Paladin / Oath of the Crown
fa75554b4aa24f462dd60494 SCAG partial Paladin / Oath of the Crown
8a7bc1168bfb6fbd699d80c4 XGE partial Paladin / Oath of Conquest
59d8c2a4b002230e380c8f20 XGE partial Paladin / Oath of Conquest
562e9b35258dc74f4a4541ff XGE partial Paladin / Oath of Redemption
023e2c1e32edbb9165403b7e XGE partial Paladin / Oath of Redemption
d74175cea6ed6f150a7864e0 TCE partial Paladin / Oath of Glory
e67ccc77b62154636d667c6a TCE partial Paladin / Oath of Glory
348a69c7a23cca7d709e1303 TCE partial Paladin / Oath of the Watchers
1e152f7f2a6c085dfd099c03 TCE partial Paladin / Oath of the Watchers
a83879c6a325c7c50a202219 XPHB partial Paladin / Oath of Devotion
147b59058bee61838dbede0b XPHB partial Paladin / Oath of Glory
67260873cf6da4763950822c XPHB partial Paladin / Oath of the Ancients
39eb84b5cb4b25a4f53085b4 XPHB partial Paladin / Oath of Vengeance
b8aaaee385b0c458d91fae24 FRHoF partial Paladin / Oath of the Noble Genies
7254bb4bc4e20c0c8da12536 PHB unsupported Ranger / Beast Master
92d0d0461b8a4098fb8ce0c3 PHB unsupported Ranger / Beast Master
fbc452354db2692940c8ed2a PHB unsupported Ranger / Hunter
d29b665fa861988c293166cd PHB unsupported Ranger / Hunter
cc85dc1700b8c690daf6ce57 XGE partial Ranger / Gloom Stalker
cd9c57cd5291a2f1dc48fb19 XGE partial Ranger / Gloom Stalker
cd588692395c2655a229fb34 XGE partial Ranger / Horizon Walker
7cea8011f945c669cda6d683 XGE partial Ranger / Horizon Walker
c21da85d15bde5a7fd3138d2 XGE partial Ranger / Monster Slayer
9969ba7b3ae6efb07d536796 XGE partial Ranger / Monster Slayer
7a73d84f2183248f786078da TCE partial Ranger / Fey Wanderer
bdfe30060501cac2547f36c4 TCE partial Ranger / Fey Wanderer
8726deae8c3aea0601e562b0 TCE partial Ranger / Swarmkeeper
0210a9110dfcdea12816bc5d TCE partial Ranger / Swarmkeeper
398ab2b27f2ffe251cc37f84 FTD partial Ranger / Drakewarden
62d9acde1c5645decb01fe4a FTD partial Ranger / Drakewarden
9a5e8031bb9ff3654a74bbf8 XPHB unsupported Ranger / Beast Master
ab31a47657a8b00dcb910605 XPHB partial Ranger / Fey Wanderer
35d7c4a0c453b4a4c7a3398f XPHB partial Ranger / Gloom Stalker
2c4510fe40b8f9d00546c581 XPHB unsupported Ranger / Hunter
a74822758dc3db2dafa1124d FRHoF partial Ranger / Winter Walker
1aecef00c33c7d18f51244e1 PHB partial Rogue / Arcane Trickster
aa44c17d475c07d532966520 PHB partial Rogue / Arcane Trickster
daced712d94364fba504f5a8 PHB unsupported Rogue / Assassin
95304c924a29424c147ee366 PHB unsupported Rogue / Assassin
0cec15b7475c7d60e1582bb5 PHB unsupported Rogue / Thief
e29cc9e6ca7221ab24225f92 PHB unsupported Rogue / Thief
c2cb19cd5e7668976ba0f84d XGE unsupported Rogue / Inquisitive
6b12fe2dafe1970b11bd557c XGE unsupported Rogue / Inquisitive
3fc0a0d53cab4e8ed803f215 XGE unsupported Rogue / Mastermind
48ffaacf3cff233124c08519 XGE unsupported Rogue / Mastermind
ada3af07be698bf2a0ec1a44 XGE unsupported Rogue / Scout
cbf457063c8c2b63fe6e2431 XGE unsupported Rogue / Scout
87235cf076891ad240202f7c XGE unsupported Rogue / Swashbuckler
a6d62ba04f13a065030abdb2 XGE unsupported Rogue / Swashbuckler
f404d433f4ab9d928609945d TCE unsupported Rogue / Phantom
5fa4706f4c0ff916e9e3ad13 TCE unsupported Rogue / Phantom
d134c4580ab1996128badbe1 TCE unsupported Rogue / Soulknife
d62a5e9abf20f53524b05a9c TCE unsupported Rogue / Soulknife
ea56af719f7e7add148cbd1e XPHB partial Rogue / Arcane Trickster
27f82cb40596a78baee298d5 XPHB unsupported Rogue / Assassin
2ac2fbcf6f2ffc60ad982bfb XPHB unsupported Rogue / Soulknife
5ecd3b4f68b0ae45fa4ecf1d XPHB unsupported Rogue / Thief
43f5101f0852aa691a771003 FRHoF partial Rogue / Scion of the Three
22d04a593f19fd28b77ca1dc PHB unsupported Sorcerer / Draconic Bloodline
f4e3aab21c215668bd5c7fa0 PHB unsupported Sorcerer / Draconic Bloodline
49ce49924a143c04f60d5149 PHB unsupported Sorcerer / Wild Magic
7af106b25ac9f36c3ec04529 PHB unsupported Sorcerer / Wild Magic
21089f06f9d1c6ee1d05e45f PSK unsupported Sorcerer / Pyromancer (PSK)
8c7205517edbca93225ca704 PSK unsupported Sorcerer / Pyromancer (PSK)
aceec455dfd77310c96253a7 XGE partial Sorcerer / Divine Soul
e0fc3bf165e1ea7b29d0146d XGE partial Sorcerer / Divine Soul
0793e5fedb2677a30ae87969 XGE partial Sorcerer / Shadow Magic
18e0fd2d4fa9dd7601b45954 XGE partial Sorcerer / Shadow Magic
799333a01afed3db581dbcb7 XGE unsupported Sorcerer / Storm Sorcery
611c14797dc720a83ed1b0ab XGE unsupported Sorcerer / Storm Sorcery
74a169af5e98a6158c6cfe9a TCE partial Sorcerer / Aberrant Mind
dac14f0cd77e82ecdc2a58a7 TCE partial Sorcerer / Aberrant Mind
232c35f5becc86994c967af9 TCE partial Sorcerer / Clockwork Soul
12e0568f242d35a08e3c1ebf TCE partial Sorcerer / Clockwork Soul
2d210e5490f599788adadfbd DSotDQ partial Sorcerer / Lunar Sorcery
9c2716f5b8c8ebd8e2517d7e DSotDQ partial Sorcerer / Lunar Sorcery
c161821eb9a1b8d69b9dc8dd XPHB partial Sorcerer / Aberrant Sorcery
d76da670dc25b2e134fd8453 XPHB partial Sorcerer / Clockwork Sorcery
8d37fe6e1a7d667457b23182 XPHB partial Sorcerer / Draconic Sorcery
bcb8288831e5c2d845da2013 XPHB unsupported Sorcerer / Wild Magic Sorcery
549664fb6743d8c5f96543cf FRHoF partial Sorcerer / Spellfire Sorcery
05cb157e6c9e599776931c28 PHB partial Warlock / The Archfey
24cdc83ac29f10ea2e8c5354 PHB partial Warlock / The Archfey
d0a940dfd33b87a7625e854d PHB partial Warlock / The Fiend
b441d5da3896958c43e5d64e PHB partial Warlock / The Fiend
dd1ce4b0d1b5e7a29aa64d90 PHB partial Warlock / The Great Old One
463094184909bb80fcd0230c PHB partial Warlock / The Great Old One
aa302b66a245606c618882c8 SCAG partial Warlock / The Undying
eda3acde7676a11a1cc408e0 SCAG partial Warlock / The Undying
9d9896c8483929b0fc4ba3eb XGE partial Warlock / The Celestial
556b2bddd451ebcbe9792528 XGE partial Warlock / The Celestial
067fea7da0e1eac504f2c478 XGE partial Warlock / The Hexblade
6b0797a582e1be40e14d1bcc XGE partial Warlock / The Hexblade
6c9eca3bcf56caf812d041a3 TCE partial Warlock / The Fathomless
40bf8399d33bea2bd4d52883 TCE partial Warlock / The Fathomless
dc3dd0d9bab21e5522f0ae0a TCE partial Warlock / The Genie
a20f993e93d30b386b98b0ec TCE partial Warlock / The Genie
361b5192a8aecff1c0078ada VRGR partial Warlock / The Undead
bae19d67b0a4e5e94f645cff VRGR partial Warlock / The Undead
fe6da4789899c7c49ae896b7 XPHB partial Warlock / Archfey Patron
cc9673c8766ff0eeec821046 XPHB partial Warlock / Celestial Patron
cf651e5bc08f3f914e2e52d6 XPHB partial Warlock / Fiend Patron
4abff5d71ff300e7ba24e4e2 XPHB partial Warlock / Great Old One Patron
cea2ad67e625d53d11c1a3a7 PHB unsupported Wizard / School of Abjuration
84f3b3771eb8b5f4aab11a52 PHB unsupported Wizard / School of Abjuration
8b427b65e2eaf5b6baec6e85 PHB unsupported Wizard / School of Conjuration
9e1b90bca596f1c53c38cb1f PHB unsupported Wizard / School of Conjuration
e7073109b3fd6861a6cf03fa PHB unsupported Wizard / School of Divination
7ea4fe97f965d7ee622e3fca PHB unsupported Wizard / School of Divination
fedc8d12ed3daf13e8650dc8 PHB unsupported Wizard / School of Enchantment
b0b44d58e2b1045e0fb85c3d PHB unsupported Wizard / School of Enchantment
cb708da503ad0776a3880431 PHB unsupported Wizard / School of Evocation
2278a4073f61275eb3641a40 PHB unsupported Wizard / School of Evocation
0777a7b992036f6ba1fb9169 PHB partial Wizard / School of Illusion
f5c5cf5472005eebeb624260 PHB partial Wizard / School of Illusion
608317519275f91ff34bf55f PHB unsupported Wizard / School of Necromancy
65d9b75abffc5908415482ec PHB unsupported Wizard / School of Necromancy
f87481778c9d6c13d136f475 PHB unsupported Wizard / School of Transmutation
7be70db3a82d670ba912159b PHB unsupported Wizard / School of Transmutation
4310a0faf20be951cd1bca49 XGE unsupported Wizard / War Magic
c4b9b880179171cba0c195c9 XGE unsupported Wizard / War Magic
ecc0167a936e51dac7fe26be EGW partial Wizard / Chronurgy Magic
6685298fbfee520354ece1e2 EGW partial Wizard / Chronurgy Magic
7a1c4e9b81ccc5f369375af0 EGW partial Wizard / Graviturgy Magic
f5d72d7efad2386cd642c769 EGW partial Wizard / Graviturgy Magic
6befdcbbdcf48daa3566fbb2 TCE unsupported Wizard / Bladesinging
f1fbff5ac2a9124d66b41ef1 TCE unsupported Wizard / Bladesinging
7d4a42609e30f3d6d645d31c TCE unsupported Wizard / Order of Scribes
d0adaa3933b9fbe5b7c82526 TCE unsupported Wizard / Order of Scribes
28c4abae2d5081634b53d8bc XPHB partial Wizard / Abjurer
c9c5a3bf90c58c50daed1106 XPHB partial Wizard / Diviner
7d767ef016bfcbc437c9ca8c XPHB partial Wizard / Evoker
008094034938ce148722e2d1 XPHB partial Wizard / Illusionist
1d5c2c6c5d18a09ec49bda85 FRHoF unsupported Wizard / Bladesinger
~~~~

### classFeatures

~~~~text
fed3ff5b97037c84adde0b6e EFA partial Artificer L1 / Spellcasting
  02abd57c2d62d50de2d0aeb8 EFA unsupported Tools Required
  41c1ce4307d642c88eb829dc EFA unsupported Cantrips
  71bbb283b577880c54968201 EFA unsupported Spell Slots
  56f599a69d3ddb405360c991 EFA unsupported Prepared Spells of Level 1+
  0bcfe2ffc9e59b6e0744afbe EFA unsupported Changing Your Prepared Spells
  6ba63d76620fc801157b2411 EFA unsupported Spellcasting Ability
cd3f98d9d4947cc193f1d9ca EFA unsupported Artificer L1 / Tinker's Magic
e471ac34fabad290a96ed0a1 EFA unsupported Artificer L2 / Replicate Magic Item
  b3a5662c30c424dbc24fe7f2 EFA unsupported Plans Known
  b2c2a0c0f71fb96428af673b EFA unsupported Creating an Item
  ab9f20ce2c69d87443fcfdd2 EFA unsupported Duration
  6b86580040dd47f39e90388a EFA unsupported Spellcasting Focus
  175b1b6291dc8f97522cdd7f EFA unsupported Crafting More Magic Items
0b31ead821c35c66dd886ecd EFA unsupported Artificer L3 / Artificer Subclass
6405958bd4e3c53a9f5bc973 EFA partial Artificer L4 / Ability Score Improvement
c734f9cca28295893dbbc36b EFA unsupported Artificer L5 / Subclass feature
b3e2964e575e0b1fe1e4a55e EFA unsupported Artificer L6 / Magic Item Tinker
  4b67c40c73f5aa64e002d18a EFA unsupported Charge Magic Item
  0ba67abd9120457267878aa7 EFA unsupported Drain Magic Item
  042a83d0b50116fdd994fbe3 EFA unsupported Transmute Magic Item
6ecf7e0cd16889c4250e76c8 EFA partial Artificer L7 / Flash of Genius
b07aa3fc9ca43b33f27fad34 EFA partial Artificer L8 / Ability Score Improvement
9f094b1f41715eefc4e07e5e EFA unsupported Artificer L9 / Subclass feature
16b271fd88845e5729ec5eef EFA unsupported Artificer L10 / Magic Item Adept
60b6a11340dd29307a045040 EFA partial Artificer L11 / Spell-Storing Item
ee1d4c925386521473251a11 EFA partial Artificer L12 / Ability Score Improvement
61c5d73740e80cf3b7a38d82 EFA unsupported Artificer L14 / Advanced Artifice
  cb9ffc58e058e4f53513d4bb EFA unsupported Magic Item Savant
  0941f4c3e2dd5664b9b7233d EFA unsupported Refreshed Genius
c88016c03d9f8b3c8225070c EFA unsupported Artificer L15 / Subclass feature
676dee1c65dff1b26d1c1791 EFA partial Artificer L16 / Ability Score Improvement
6acdbbce9c5c227b6bc5ad0d EFA unsupported Artificer L18 / Magic Item Master
624a93efd71169c1b8a19b17 EFA partial Artificer L19 / Epic Boon
bb3dd75d4e358cc94f9817b6 EFA unsupported Artificer L20 / Soul of Artifice
  a8725bf01d81629778532a70 EFA unsupported Cheat Death
  14f09ee19a2673d0692114c5 EFA unsupported Magical Guidance
067293515e217a00c4f8c57b TCE unsupported Artificer L1 / Magical Tinkering
45177dd0730afc96310d7b32 TCE unsupported Artificer L1 / Optional Rule: Firearm Proficiency
f7c580666bbfda60a929bfb1 TCE partial Artificer L1 / Spellcasting
  d088080ad9ab4ce8a129d62f TCE unsupported Tools Required
  b0926aed8cecda7c81521d82 TCE unsupported The Magic of Artifice
  930038404762cd8720dd9e9c TCE unsupported Cantrips (0-Level Spells)
  77daf00019da12cf52ddc572 TCE unsupported Preparing and Casting Spells
  8cb1a501a93ddd55f01a037e TCE unsupported Spellcasting Ability
  890ea29274f7370c25da5004 TCE unsupported Spell
  45bf022691a152c06ad3a096 TCE unsupported Spell
  8264969dd73d03a49abefad3 TCE unsupported Ritual Casting
22ef535a76ec2b71fb36d96f TCE partial Artificer L2 / Infuse Item
  7b9d98953949e73685981b50 TCE unsupported Infusions Known
  f7f42d267cfde7a0ba372833 TCE unsupported Artificer Infusions
  be4acd39c80f3670b0d90c43 TCE unsupported Infusing an Item
cfe28544bbb930cbb33553f9 TCE unsupported Artificer L2 / Infusions Known
0d66c80a5e3e6b6f5688df32 TCE unsupported Artificer L3 / Artificer Specialist
0b0243fa75018d4ed9ef289c TCE unsupported Artificer L3 / The Right Tool for the Job
8879e05c51da1a4ea3c72423 TCE partial Artificer L4 / Ability Score Improvement
7d145626bd679be8b734a320 TCE unsupported Artificer L5 / Artificer Specialist Feature
258015823ec2ab73f631ab37 TCE situational Artificer L6 / Tool Expertise
54047d84427c325835275455 TCE partial Artificer L7 / Flash of Genius
a27a577821b86f345223e273 TCE partial Artificer L8 / Ability Score Improvement
17ad073e9a3cbde989310087 TCE unsupported Artificer L9 / Artificer Specialist Feature
52d57f0d3b1db011626dee8f TCE unsupported Artificer L10 / Magic Item Adept
1466e85d200f0692551d2a9c TCE partial Artificer L11 / Spell-Storing Item
9ec5dd75f06b3c6fd3b358e8 TCE partial Artificer L12 / Ability Score Improvement
3b3638572b5a2b44950bb4db TCE unsupported Artificer L14 / Magic Item Savant
a85430d65787e9be3285121f TCE unsupported Artificer L15 / Artificer Specialist Feature
0770419df90d03fe64f66f52 TCE partial Artificer L16 / Ability Score Improvement
d20fc5f05ac22592e0945103 TCE unsupported Artificer L18 / Magic Item Master
44fe3936c7160d41c3066bfb TCE partial Artificer L19 / Ability Score Improvement
8d31fcaa3e8ab0c1692bdfc4 TCE unsupported Artificer L20 / Soul of Artifice
3fa662d008710ebe4846cf12 PHB situational Barbarian L1 / Rage
aada0bf604b2e7fd0aeabc29 PHB partial Barbarian L1 / Unarmored Defense
691554cd4350984950491c6f PHB situational Barbarian L2 / Danger Sense
d8bf03172680d0544ff4cdb2 PHB situational Barbarian L2 / Reckless Attack
4fb03d5b3b470f4e8afa5c96 TCE situational Barbarian L3 / Primal Knowledge
e19ccf2c9e22a7b5df0983b1 PHB unsupported Barbarian L3 / Primal Path
dbddb64a3985cff83bb54efc PHB partial Barbarian L4 / Ability Score Improvement
87f80726b7367240451fd81c PHB situational Barbarian L5 / Extra Attack
e27c0f14c1f0f20c2b2c1fdd PHB unsupported Barbarian L6 / Path Feature
fa43f4f9c171b6d3085d5281 PHB situational Barbarian L7 / Feral Instinct
e806f442fdbf4de94df4879a TCE unsupported Barbarian L7 / Instinctive Pounce
67d01afafa979f46d2c10a78 PHB partial Barbarian L8 / Ability Score Improvement
46b4bac09809413fd5008176 PHB unsupported Barbarian L9 / Brutal Critical (1 die)
33ccba681725f263a1acf157 PHB unsupported Barbarian L10 / Path feature
ee93cad4f433ca3e02ea9f75 PHB situational Barbarian L11 / Relentless Rage
d122e37c39595de004a6218f PHB partial Barbarian L12 / Ability Score Improvement
abac22816c6db0b1c39919f3 PHB unsupported Barbarian L13 / Brutal Critical (2 dice)
9cf985920ae23de98c6f1d1f PHB unsupported Barbarian L14 / Path feature
aac71b13a7877d699a6498fd PHB partial Barbarian L15 / Persistent Rage
2a8508929d9d7b95de06a7a8 PHB partial Barbarian L16 / Ability Score Improvement
508fdb3dc3b713fda2ce9513 PHB unsupported Barbarian L17 / Brutal Critical (3 dice)
22d335c76af1cefbb90721bd PHB situational Barbarian L18 / Indomitable Might
ccc0582b5b031b8ae9a0f60d PHB partial Barbarian L19 / Ability Score Improvement
9ae412acd8f066faf4dd512a PHB partial Barbarian L20 / Primal Champion
2728fd83292adeac3a8b9b9e XPHB situational Barbarian L1 / Rage
  afa7b4e96c205b73f428c8a8 XPHB unsupported Damage Resistance
  9fa666fe3a1cdd57714f1123 XPHB unsupported Rage Damage
  6c8aff8d62864337701d236e XPHB unsupported Strength Advantage
  d5ca4d4cba25db0cf871a7fe XPHB unsupported No Concentration or Spells
  36ab8ad7c4d48c9be649ba68 XPHB unsupported Duration
9aa9a2fb13c537f9fbd4100c XPHB partial Barbarian L1 / Unarmored Defense
555c27c0c7d1945479a5bb2b XPHB partial Barbarian L1 / Weapon Mastery
2891f3214e350c21eaf54dc8 XPHB situational Barbarian L2 / Danger Sense
7bdfee8988ef31a0f903a1e1 XPHB situational Barbarian L2 / Reckless Attack
17a17e3315e61ce9f7c28883 XPHB unsupported Barbarian L3 / Barbarian Subclass
7995e57f06cfe7b76617ab8d XPHB situational Barbarian L3 / Primal Knowledge
ccfef7950e5666d966d8455b XPHB partial Barbarian L4 / Ability Score Improvement
ced02bc7d1b1c2502f8381b9 XPHB situational Barbarian L5 / Extra Attack
69e7c256d1129f00dc082251 XPHB unsupported Barbarian L6 / Subclass Feature
ad6f3162ae47fbe0f7e12612 XPHB situational Barbarian L7 / Feral Instinct
b8e955a6a7fd9bee0e983c17 XPHB unsupported Barbarian L7 / Instinctive Pounce
0c9e25f0bbd3415c6395a924 XPHB partial Barbarian L8 / Ability Score Improvement
4eca6436b8ffd260246a9466 XPHB unsupported Barbarian L9 / Brutal Strike
  2b83dc067b801022ce772747 XPHB unsupported Forceful Blow
  4dfc4b6bf591aa3b16d54648 XPHB unsupported Hamstring Blow
482b5b01886ad37dcd8da020 XPHB unsupported Barbarian L10 / Subclass Feature
de78500891da58a991a177b8 XPHB situational Barbarian L11 / Relentless Rage
c6e6f23aab55d9649d76c33d XPHB partial Barbarian L12 / Ability Score Improvement
a0e838152eabf0018a0065d3 XPHB unsupported Barbarian L13 / Improved Brutal Strike
  f274e7a68f0525e2c1581dde XPHB unsupported Staggering Blow
  c795b02b78d07eee37aeca55 XPHB unsupported Sundering Blow
5bfd6032a19a6a8d9497f808 XPHB unsupported Barbarian L14 / Subclass Feature
99f5a6b64d1726fd85c8ba7b XPHB partial Barbarian L15 / Persistent Rage
11a9d93ef084cb17d3cc4e9f XPHB partial Barbarian L16 / Ability Score Improvement
96f8b279cd63464163f03c59 XPHB unsupported Barbarian L17 / Improved Brutal Strike
4d50476333209cfb189997b9 XPHB situational Barbarian L18 / Indomitable Might
d53ee610a7beedd79446e102 XPHB partial Barbarian L19 / Epic Boon
a997e1d545f6ea8b656a723a XPHB partial Barbarian L20 / Primal Champion
2f2b306d2733b80eaea773d9 PHB partial Bard L1 / Bardic Inspiration
39d8cc90f85a1fad98116303 PHB partial Bard L1 / Spellcasting
  90c67fccd76ab4cfdb05aaef PHB unsupported Cantrips
  57e796b94c9ed76f37af2657 PHB unsupported Spell Slots
  c6906b07b0521664c162e7e2 PHB unsupported Spells Known of 1st Level and Higher
  ba701ac9503934585dedb7c3 PHB unsupported Spellcasting Ability
  3c84db0193efd23d8f743fa7 PHB unsupported Spell
  fee39dd9b48ee28daccd1dc0 PHB unsupported Spell
  95246cb3900b8f1d98f72513 PHB unsupported Ritual Casting
  f7c283873164aff7d7925990 PHB unsupported Spellcasting Focus
7e2a3a4bdbfb825bf6792ccf PHB partial Bard L2 / Jack of All Trades
f79710a2db5c1e1c34127121 TCE unsupported Bard L2 / Magical Inspiration
b2b70a542a7bc11691f19f09 PHB unsupported Bard L2 / Song of Rest (d6)
be1f5e85ea1e3818d79f1da1 PHB unsupported Bard L3 / Bard College
6e153523689bcf8bca7ab4f4 PHB partial Bard L3 / Expertise
faa784bdcc31c9ad46fe5fb1 PHB partial Bard L4 / Ability Score Improvement
205ce0c3ca360ebecebc0ec2 TCE unsupported Bard L4 / Bardic Versatility
b5b5a4c2f59ee33eec6a5998 PHB unsupported Bard L5 / Bardic Inspiration (d8)
2cff23a59b9408893edb1479 PHB partial Bard L5 / Font of Inspiration
50cc67b737c436e71b0073c4 PHB unsupported Bard L6 / Bard College feature
9876a1ccf0b50cd4fd50a364 PHB unsupported Bard L6 / Countercharm
8436988c16d3fa593ed2fe89 PHB partial Bard L8 / Ability Score Improvement
d3816d9897dfa60d93f4f27f PHB unsupported Bard L9 / Song of Rest (d8)
760aa7f6a6f28f2d5db79d68 PHB unsupported Bard L10 / Bardic Inspiration (d10)
f2f59b8b5973576055869e4f PHB partial Bard L10 / Expertise
0b1531be4b4a25502b30365a PHB unsupported Bard L10 / Magical Secrets
4076dffa470566bd9a836c49 PHB partial Bard L12 / Ability Score Improvement
b2781764b2ab3adadfe33047 PHB unsupported Bard L13 / Song of Rest (d10)
e55eb09207168f4d7936a7fe PHB unsupported Bard L14 / Bard College feature
4db5ca8dc81dee7e0c941e8e PHB unsupported Bard L14 / Magical Secrets
ace867b9bdd7259e125f02b2 PHB unsupported Bard L15 / Bardic Inspiration (d12)
94af3debf5d1feb45611f23a PHB partial Bard L16 / Ability Score Improvement
6615d67971266f68ccd17af1 PHB unsupported Bard L17 / Song of Rest (d12)
893a830e5465bee453a266b7 PHB unsupported Bard L18 / Magical Secrets
8b26f2a4265fa0896b60fe17 PHB partial Bard L19 / Ability Score Improvement
f9af4827ca001c3877dd1e31 PHB partial Bard L20 / Superior Inspiration
cc890068368b5c1827d93913 XPHB partial Bard L1 / Bardic Inspiration
  1f85dd5264856399390782ad XPHB unsupported Using Bardic Inspiration
  ce286189f2b0c1942099b8e5 XPHB unsupported Number of Uses
  785ef94eb7ed26ce171bead8 XPHB unsupported At Higher Levels
d5c701120b6e48d4a41a5721 XPHB partial Bard L1 / Spellcasting
  54cf3f8d0ee03c77084e2aa5 XPHB unsupported Cantrips
  68106e7bd4eb164a6905ebd3 XPHB unsupported Spell Slots
  c0bcd683d88d9f75c9e2df86 XPHB unsupported Prepared Spells of Level 1+
  0d972f6eec0a48eb54df488a XPHB unsupported Changing Your Prepared Spells
  42be129f34a1a40e48484550 XPHB unsupported Spellcasting Ability
  f69d80c89c9c98da31528a75 XPHB unsupported Spellcasting Focus
8acc60465673862cb95f16a0 XPHB partial Bard L2 / Expertise
52656edb3177d042951988c1 XPHB partial Bard L2 / Jack of All Trades
  766b855b038ffd668f1f066c XPHB unsupported A Bard's Repertoire
125e2efcdd86b6c74d1ab284 XPHB unsupported Bard L3 / Bard Subclass
ee29fd566267621f6ba652ee XPHB partial Bard L4 / Ability Score Improvement
6b6ef8d5d09c018771e18ee8 XPHB partial Bard L5 / Font of Inspiration
706642332074bae966d6c420 XPHB unsupported Bard L6 / Subclass Feature
12f15179b04ad998963f61f3 XPHB unsupported Bard L7 / Countercharm
c4276af557f025db60fac999 XPHB partial Bard L8 / Ability Score Improvement
3d9a1a63bceadf312a594fa3 XPHB partial Bard L9 / Expertise
cb101795cc906b8f3a3765ec XPHB unsupported Bard L10 / Magical Secrets
679efd3ded614dcd57ae9dcd XPHB partial Bard L12 / Ability Score Improvement
1b8c4098caa683a88760a8a4 XPHB unsupported Bard L14 / Subclass Feature
dc46954bc1af2ca501629f24 XPHB partial Bard L16 / Ability Score Improvement
20d907f388392fbcb8110de8 XPHB partial Bard L18 / Superior Inspiration
87be81e7a4e7ef729420d955 XPHB partial Bard L19 / Epic Boon
5308e0ad3eb430202d059283 XPHB unsupported Bard L20 / Words of Creation
adefc60c02663cb38c794f27 PHB unsupported Cleric L1 / Divine Domain
  65a632aff5b18eaf3157b5cf PHB unsupported Domain Spells
a1a504bae0280e7b6c611d21 PHB partial Cleric L1 / Spellcasting
  2714a3b44f5ca736e951771f PHB unsupported Cantrips
  6e1f57afd67487ae1f575a9b PHB unsupported Preparing and Casting Spells
  6ebab1fe71ed5ff97526a8d4 PHB unsupported Spellcasting Ability
  e1a2169918ac2ef7c8a47c0b PHB unsupported Spell
  7651d9e4f4509e8efef8aed7 PHB unsupported Spell
  8afb41b339e63708e20e4144 PHB unsupported Ritual Casting
  4c9f4adb6fe815b1ea35e668 PHB unsupported Spellcasting Focus
3a4c867b4a0693ceb1e69fe2 PHB partial Cleric L2 / Channel Divinity
  62deeadabd0ff9a16392c04f PHB partial Channel Divinity: Turn Undead
260b621fca052c9c4095ff2b TCE partial Cleric L2 / Channel Divinity: Harness Divine Power
ce4dc7ca93d1446684ef59bf PHB partial Cleric L2 / Channel Divinity: Turn Undead
f95cc394fe5c28a45df59505 PHB unsupported Cleric L2 / Divine Domain feature
83f4b69e6847bb735a071826 PHB partial Cleric L4 / Ability Score Improvement
88191a94d6db9385d0fbba5a TCE unsupported Cleric L4 / Cantrip Versatility
e6afd188c1479ffa7145a93d PHB unsupported Cleric L5 / Destroy Undead (CR 1/2)
ccac8395e58a466913ac8aa4 PHB partial Cleric L6 / Channel Divinity
be06a519b87ec1218074c04f PHB unsupported Cleric L6 / Divine Domain feature
74d9449edf859e946c47c266 PHB partial Cleric L8 / Ability Score Improvement
715dd81f0cc4cb9171a950ea PHB unsupported Cleric L8 / Destroy Undead (CR 1)
555ab5b999af03d6298fad03 PHB unsupported Cleric L8 / Divine Domain feature
c00d5c775efc2ba339171045 PHB partial Cleric L10 / Divine Intervention
9df1a79bae41d9beac27f2b2 PHB unsupported Cleric L11 / Destroy Undead (CR 2)
4a396c383fa4f8ee76f55f81 PHB partial Cleric L12 / Ability Score Improvement
fffd70fd8fa19969c25bc217 PHB unsupported Cleric L14 / Destroy Undead (CR 3)
7fa224dbde9a87a77807a0df PHB partial Cleric L16 / Ability Score Improvement
4e504da15c356aa2e88f3095 PHB unsupported Cleric L17 / Destroy Undead (CR 4)
5367489e2597d626468f523e PHB unsupported Cleric L17 / Divine Domain feature
95bbef90b3340feb987d91a9 PHB partial Cleric L18 / Channel Divinity
da9bd7ac4db20f272d71c8c2 PHB partial Cleric L19 / Ability Score Improvement
1e54ecf44eb369d736fedf64 PHB unsupported Cleric L20 / Divine Intervention Improvement
4e96c87537506ae286a1d09d XPHB partial Cleric L1 / Divine Order
  952678f16ee089fad73c4366 XPHB partial Protector
  25e4746196a9a9ee638c30b6 XPHB partial Thaumaturge
95a2058768fe34c13a88c2c9 XPHB partial Cleric L1 / Protector
5031cbbd338cb0d124b8051e XPHB partial Cleric L1 / Spellcasting
  82cf4d8f7abd2c737a0837f8 XPHB unsupported Cantrips
  dc2baaa098ac6fc33a71f7d0 XPHB unsupported Spell Slots
  a39888f77d629d216f7936be XPHB unsupported Prepared Spells of Level 1+
  aa127ed68c304f1516bbf3a1 XPHB unsupported Changing Your Prepared Spells
  b7400fc81c91e669cd27c33c XPHB unsupported Spellcasting Ability
  b5957db38b79124c203c4fe6 XPHB unsupported Spellcasting Focus
0b3da75e750b3faae9c11f38 XPHB partial Cleric L1 / Thaumaturge
899636c1fb0f94c2200e8869 XPHB partial Cleric L2 / Channel Divinity
  36d09e4dacb2883d8125f5a3 XPHB partial Divine Spark
  db5abf1acc476bfbcbf36570 XPHB partial Turn Undead
c6784b156adf3a89c4c205c7 XPHB partial Cleric L2 / Divine Spark
c5f99682896e89de1f1647cd XPHB partial Cleric L2 / Turn Undead
1531c7e6b9e75fb0e67175eb XPHB unsupported Cleric L3 / Cleric Subclass
b35c10edf3f739de71e80814 XPHB partial Cleric L4 / Ability Score Improvement
b505dd481a9f1ecd2b1950b2 XPHB unsupported Cleric L5 / Sear Undead
ad2854032d20b6c3145914c5 XPHB unsupported Cleric L6 / Subclass Feature
51bbb82474d6b765efd3768c XPHB unsupported Cleric L7 / Blessed Strikes
  9b3ae7ae62ccb30fc2d03756 XPHB unsupported Divine Strike
  b7d8bcc73e30724319c3fed9 XPHB situational Potent Spellcasting
f38a4d08e942752ea402f54d XPHB unsupported Cleric L7 / Divine Strike
b6ec0d212cdfb9988edfda67 XPHB situational Cleric L7 / Potent Spellcasting
d7974c89e0dcde4be3111521 XPHB partial Cleric L8 / Ability Score Improvement
3d0d15b3849f6c88ebfaeea2 XPHB partial Cleric L10 / Divine Intervention
7409007b5cbde7901246e3ff XPHB partial Cleric L12 / Ability Score Improvement
e054172e4b4e1b70dfb002c6 XPHB unsupported Cleric L14 / Improved Blessed Strikes
  ba440af11c386db85dd18187 XPHB unsupported Divine Strike
  086a25b934f61a7e7b662de6 XPHB situational Potent Spellcasting
2e0d05e73f39c5e6dc01024c XPHB partial Cleric L16 / Ability Score Improvement
1b6bf7436f7b4d47a1bc3e95 XPHB unsupported Cleric L17 / Subclass Feature
7d8f219b17be2a74d8b05e16 XPHB partial Cleric L19 / Epic Boon
b30ad0a839674aa73896daa9 XPHB unsupported Cleric L20 / Greater Divine Intervention
7c2060c9f9119c1fe00969e5 PHB partial Druid L1 / Druidic
0620e5c7cedd9ab4c8a9467d PHB partial Druid L1 / Spellcasting
  885ad1b05ee8ad31e2c42647 PHB unsupported Cantrips
  d0047f39a3a44d57cc46624c PHB unsupported Preparing and Casting Spells
  a0eec6412b8d8a3d060c35d3 PHB unsupported Spellcasting Ability
  bc2647cdc40ec58094f21d53 PHB unsupported Spell
  24d7c079b361dd7b530605fb PHB unsupported Spell
  95baa0e1c42b7cff383630da PHB unsupported Ritual Casting
  06fd642ca96f75c65b681a2b PHB unsupported Spellcasting Focus
dac90ce9598e61c76945825f PHB unsupported Druid L2 / Druid Circle
21c06a5e32b02c75017e36c2 TCE partial Druid L2 / Wild Companion
ef1862d16bb1a8b365f10721 PHB situational Druid L2 / Wild Shape
de4d7bd1d18dba724c460ee3 PHB partial Druid L4 / Ability Score Improvement
a18ede6222ac2edca90d07b6 TCE unsupported Druid L4 / Cantrip Versatility
7ce5075efb6fd6fb846c23a1 PHB unsupported Druid L4 / Wild Shape Improvement
ea5a4ca3453f66b8d4aaf464 PHB unsupported Druid L6 / Druid Circle feature
2203133a13e8fb170ee1da40 PHB partial Druid L8 / Ability Score Improvement
ef9a8b73f63b7c2e3a957bda PHB unsupported Druid L8 / Wild Shape Improvement
575b801bcf26e31f079dd67b PHB unsupported Druid L10 / Druid Circle feature
31c3579fb9e21d06a4520256 PHB partial Druid L12 / Ability Score Improvement
dc7a6ebeb5296ecb2c34d5f4 PHB unsupported Druid L14 / Druid Circle feature
f07619cb6bf04ff5c9b3c49e PHB partial Druid L16 / Ability Score Improvement
e1aea75fea3b84c589ec80e8 PHB situational Druid L18 / Beast Spells
f105552b1bc0730531bc1343 PHB unsupported Druid L18 / Timeless Body
93cf50182e122ee517fc1aff PHB partial Druid L19 / Ability Score Improvement
cf583cc4c443389a03dc0559 PHB partial Druid L20 / Archdruid
d674ae26434b9ff43c6c3c73 XPHB partial Druid L1 / Druidic
13644118f91573c4643dce47 XPHB unsupported Druid L1 / Magician
6d5b5c7cb78601fbbc4d1ff7 XPHB partial Druid L1 / Primal Order
  69ab667fcc26070d90cffabe XPHB unsupported Magician
  60253f308a4f9c260cccf239 XPHB unsupported Warden
7a45f4e6e6fa35d96ee4d27c XPHB partial Druid L1 / Spellcasting
  cf26ab919d7cb348b9f662c2 XPHB unsupported Cantrips
  2374580c49d80239488f5ed4 XPHB unsupported Spell Slots
  7b399421a0d324fec67a0def XPHB unsupported Prepared Spells of Level 1+
  5f99cf76ff4d993f749cd3cc XPHB unsupported Changing Your Prepared Spells
  4b89bef2cc5b292ef0134f88 XPHB unsupported Spellcasting Ability
  781b2d6680d1d2f726d34649 XPHB unsupported Spellcasting Focus
165ba048eb0c9db1f8fbd34e XPHB unsupported Druid L1 / Warden
13c734757e6bf6bd8980e776 XPHB unsupported Druid L2 / Wild Companion
02f6d93cd2373c57242ec969 XPHB situational Druid L2 / Wild Shape
  856adaa6be91652ac6779318 XPHB unsupported Number of Uses
  a9429cca81736421d3b0c537 XPHB unsupported Known Forms
  e51df7a361ddf2dccdf8759e XPHB unsupported Rules While Shape-Shifted
  b25061eb2fcd5e11d9552fd4 XPHB unsupported Temporary Hit Points
  be502626d6208db74c62b44c XPHB unsupported Game Statistics
  f80eae415eb8003e53017f10 XPHB unsupported No Spellcasting
  6a6ab0ca5840d632f5d9435d XPHB unsupported Objects
25f03caf394adcf48f3b9881 XPHB unsupported Druid L3 / Druid Subclass
b0198f8bd6e84118d305c14d XPHB partial Druid L4 / Ability Score Improvement
92233d1b06536481f101b0dc XPHB partial Druid L5 / Wild Resurgence
85f2cbaf3215dacdc6b376cd XPHB unsupported Druid L6 / Subclass Feature
03118abb7771cf39b3723330 XPHB unsupported Druid L7 / Elemental Fury
  d2de829d3bbc40826ac4e02c XPHB situational Potent Spellcasting
  a811bda03167b071f4001253 XPHB unsupported Primal Strike
148a3acf2f0e577e686045da XPHB situational Druid L7 / Potent Spellcasting
f58222ad849b35806fc8d50f XPHB unsupported Druid L7 / Primal Strike
beca2f12b83d0f8d9bd6286c XPHB partial Druid L8 / Ability Score Improvement
c23763cf6a2791000f6a7dc6 XPHB unsupported Druid L10 / Subclass Feature
af863a43cc3b46e8498f2379 XPHB partial Druid L12 / Ability Score Improvement
6502784e87d78c0422e8ce54 XPHB unsupported Druid L14 / Subclass Feature
f62f979659587c0e9c22b2e3 XPHB unsupported Druid L15 / Improved Elemental Fury
  0b46bd667ce3a37dfd9827b8 XPHB situational Potent Spellcasting
  dbd36414f5d369373fc7ab10 XPHB unsupported Primal Strike
4aa944ee0a7dfe29720b2d9f XPHB partial Druid L16 / Ability Score Improvement
50c7e0457d4a6e07b3868862 XPHB situational Druid L18 / Beast Spells
14ad2a2fa0d9a83284caa096 XPHB partial Druid L19 / Epic Boon
28efc2fbd9c28fd6db604ad7 XPHB partial Druid L20 / Archdruid
  1fbf2958d575e7d536e587b4 XPHB unsupported Evergreen Wild Shape
  c39f5ed80d3c95079f231d31 XPHB partial Nature Magician
  0926766254b5e393c4c9e4df XPHB unsupported Longevity
39899c8eeba1c15bcb593166 PHB choice Fighter L1 / Fighting Style
  950d5d832519143c3afbf493 PHB unsupported Archery
  a187b104a794633f2467ed81 PHB partial Defense
  8f7558c05a1d2a2d56c83c63 PHB unsupported Dueling
  e2f3b8b9c5bf993ba776c2eb PHB unsupported Great Weapon Fighting
  5756aa2626ee14ff43c217d1 PHB unsupported Protection
  89716a13da5457231ba1407a PHB unsupported Two-Weapon Fighting
  230c2519881233c86c174c1e PHB unsupported Blind Fighting
  c6334a9922ccfe545c94c034 PHB unsupported Interception
  e3517b46128461bd300d692f PHB unsupported Superior Technique
  94625b1d6bad6240952e998c PHB unsupported Thrown Weapon Fighting
  99add7b0668bb60bfae1ae65 PHB unsupported Unarmed Fighting
49bb5200045ff478b4429e44 PHB partial Fighter L1 / Second Wind
55694034711b87188d021cb2 PHB partial Fighter L2 / Action Surge
e9912989bf36ea7e24b5025b PHB unsupported Fighter L3 / Martial Archetype
3f4e055379c5b141a9bf1af3 PHB partial Fighter L4 / Ability Score Improvement
a41b0f838ab81d7fecda9533 TCE unsupported Fighter L4 / Martial Versatility
0938668b346e2e35892cc4b5 PHB situational Fighter L5 / Extra Attack
4da97c0e157d1044ed5b08a1 PHB partial Fighter L6 / Ability Score Improvement
53fd423e1e252f3be4625724 PHB unsupported Fighter L7 / Martial Archetype feature
19e4c337d47d95cdc660d20d PHB partial Fighter L8 / Ability Score Improvement
15fea955bfd2579cc4268603 PHB partial Fighter L9 / Indomitable
972075f986679c9b3f64e4f2 PHB unsupported Fighter L10 / Martial Archetype feature
90196dcdcb104d1d28019a5f PHB situational Fighter L11 / Extra Attack (2)
d0031078bfaf9b1a84f963e4 PHB partial Fighter L12 / Ability Score Improvement
d764971faca9ded19bc73ad7 PHB unsupported Fighter L13 / Indomitable (two uses)
4283a15b500d126738c542ac PHB partial Fighter L14 / Ability Score Improvement
5b435328b4ad2fcd38b2a286 PHB unsupported Fighter L15 / Martial Archetype feature
45df3e2468c5258ca7f960ba PHB partial Fighter L16 / Ability Score Improvement
6d13059aecd99fb6a4779d82 PHB unsupported Fighter L17 / Action Surge (two uses)
e53c6896ad7fb33c246c7a46 PHB unsupported Fighter L17 / Indomitable (three uses)
35336c54c1309d9361b40c6b PHB unsupported Fighter L18 / Martial Archetype feature
487f90bee169bf041d5bb507 PHB partial Fighter L19 / Ability Score Improvement
42cbe75428fdcf34dc7db7bf PHB situational Fighter L20 / Extra Attack (3)
2a77ce00eeca9b5e6f301e86 XPHB partial Fighter L1 / Fighting Style
cae84e872550069ad07b510d XPHB partial Fighter L1 / Second Wind
4e5c5cbeafb604a7f3bb2e3d XPHB partial Fighter L1 / Weapon Mastery
048f9d4eb9b4d708fb1f2d69 XPHB partial Fighter L2 / Action Surge
44126f6de0e5e9860218a945 XPHB unsupported Fighter L2 / Tactical Mind
673013dcf4faa4c8c4930597 XPHB unsupported Fighter L3 / Fighter Subclass
d776e8459c8b04e679537df9 XPHB partial Fighter L4 / Ability Score Improvement
267a6f80aad021c43b946107 XPHB situational Fighter L5 / Extra Attack
82d459a8ceff2c3e69d57fb4 XPHB unsupported Fighter L5 / Tactical Shift
7925912222c0c25867cd7f86 XPHB partial Fighter L6 / Ability Score Improvement
f92b69c647c1d25c941ebb5d XPHB unsupported Fighter L7 / Subclass Feature
7201fd65706f89ec1dd9a6c6 XPHB partial Fighter L8 / Ability Score Improvement
eccd36ae332bf11a286606eb XPHB partial Fighter L9 / Indomitable
8b5bb20daf2ae377d892222c XPHB unsupported Fighter L9 / Tactical Master
038e6bbf369f09e0cad5d126 XPHB unsupported Fighter L10 / Subclass Feature
bf446094302b371778665511 XPHB situational Fighter L11 / Two Extra Attacks
8e0387276916b417124e7bcf XPHB partial Fighter L12 / Ability Score Improvement
65b96b83d855940c95f88aa0 XPHB partial Fighter L13 / Indomitable
5716c9344b0743beb512263f XPHB unsupported Fighter L13 / Studied Attacks
3ca18a8fc01718123c1fcbc5 XPHB partial Fighter L14 / Ability Score Improvement
78bbad1cbf9203ff82afa42b XPHB unsupported Fighter L15 / Subclass Feature
f8bb98df0aa4dfc01b2a817a XPHB partial Fighter L16 / Ability Score Improvement
21912b2dd7a4de40923ccf9c XPHB partial Fighter L17 / Action Surge
1552518e1f79cf82bc8faa4c XPHB partial Fighter L17 / Indomitable
c689d627bd4ce37315a52d00 XPHB unsupported Fighter L18 / Subclass Feature
dc388a43968daeaf1fd2bfe2 XPHB partial Fighter L19 / Epic Boon
c27c0068c33f6713e4114ff8 XPHB situational Fighter L20 / Three Extra Attacks
1ecbfbccde2d1e9320889a5f PHB unsupported Monk L1 / Martial Arts
97a6ce76db09f742b6985119 PHB partial Monk L1 / Unarmored Defense
6d08d8399184a19cd03381a3 TCE unsupported Monk L2 / Dedicated Weapon
53fadc71b2827f92e6a017da PHB partial Monk L2 / Flurry of Blows
8d39d934586e3baec55ee319 PHB partial Monk L2 / Ki
  17b8393caf7ef6cb6935719e PHB partial Ki
  137bb1d97ef515ddd65e9f63 PHB partial Flurry of Blows
  ef81b588e807668628877ff9 PHB partial Patient Defense
  669705ac0f92eede5d28f7c5 PHB partial Step of the Wind
ad983f8763f98527a8a0ac6d PHB partial Monk L2 / Patient Defense
d0d9947b50b6ffaf2bcaf185 PHB partial Monk L2 / Step of the Wind
6a327aa641d0e272e790545f PHB partial Monk L2 / Unarmored Movement
19fce8768af32d11fb1be6bc PHB unsupported Monk L3 / Deflect Missiles
64f0f312d5e6caedc2915979 TCE unsupported Monk L3 / Ki-Fueled Attack
4d652e4b9cad1da0662706b0 PHB unsupported Monk L3 / Monastic Tradition
977f5067f4e26edffed40383 PHB partial Monk L4 / Ability Score Improvement
818675a2592760eb599ec3dd TCE partial Monk L4 / Quickened Healing
ea19c031d1f16b314cbfd595 PHB situational Monk L4 / Slow Fall
bcc16f79095cfde50243e95f PHB situational Monk L5 / Extra Attack
1e24674cfca7a21ec8c29c0d TCE unsupported Monk L5 / Focused Aim
fb355403763c894cf521c3c4 PHB partial Monk L5 / Stunning Strike
2f3adad008550553d581d811 PHB unsupported Monk L6 / Ki-Empowered Strikes
475299a34b1a4092bc003eb2 PHB unsupported Monk L6 / Monastic Tradition feature
1e925b64645715fa9cea7a5c PHB situational Monk L7 / Evasion
66e3a82cba225fded67f2eba PHB unsupported Monk L7 / Stillness of Mind
eb079f5b2661a883140ef19d PHB partial Monk L8 / Ability Score Improvement
6e4e4c882912db45dcf861fa PHB unsupported Monk L9 / Unarmored Movement improvement
f40014d77cfa195f40ec4f38 PHB unsupported Monk L10 / Purity of Body
c7987f5be204662bea6280f4 PHB unsupported Monk L11 / Monastic Tradition feature
5492b010b7a0b89fd640a473 PHB partial Monk L12 / Ability Score Improvement
4f11ae4fab49d61ae88ea7c4 PHB unsupported Monk L13 / Tongue of the Sun and Moon
e3b1f22a530c1ee9efbaf03f PHB partial Monk L14 / Diamond Soul
412bdcd97cce108a9c798840 PHB unsupported Monk L15 / Timeless Body
3124cc51828dee8149c36b83 PHB partial Monk L16 / Ability Score Improvement
8b9c9187b15ac5a3279843e7 PHB unsupported Monk L17 / Monastic Tradition feature
c7215ee2498a0510e023ffb2 PHB partial Monk L18 / Empty Body
00551a9124ab062c24dca780 PHB partial Monk L19 / Ability Score Improvement
d948b2d18018eb8ef5355948 PHB unsupported Monk L20 / Perfect Self
3e6524a5ff45ab64871df212 XPHB unsupported Monk L1 / Bonus Unarmed Strike
77207d4171ac3dad7b0668e5 XPHB unsupported Monk L1 / Dexterous Attacks
7783c3cd0015e04741b8dd7c XPHB unsupported Monk L1 / Martial Arts
  3ed0e5925e08182553e6eff4 XPHB unsupported Bonus Unarmed Strike
  c0311cc891541c4577a77ca9 XPHB unsupported Martial Arts Die
  12b81bfd3d720fdb7425990b XPHB unsupported Dexterous Attacks
babd45c65be4c43896235b03 XPHB unsupported Monk L1 / Martial Arts Die
3bc0e95876620d79dfa99d99 XPHB partial Monk L1 / Unarmored Defense
8a3276b4023c02bf60891f6f XPHB partial Monk L2 / Flurry of Blows
91d613a2ab49f594c7e6e1f8 XPHB partial Monk L2 / Monk's Focus
  ab404f0a606cd01c895bfbd1 XPHB partial Flurry of Blows
  e555d46fc9ee6d0c8a531fd3 XPHB partial Patient Defense
  fe88a863551085dfa0abd636 XPHB partial Step of the Wind
457c70be6fea05ad2a60831f XPHB partial Monk L2 / Patient Defense
8ff035021c36f631ff4ddd32 XPHB partial Monk L2 / Step of the Wind
e3bc24b01062c581c8ac329d XPHB partial Monk L2 / Unarmored Movement
c3474f6e940625367facda45 XPHB partial Monk L2 / Uncanny Metabolism
a2976c90929e680dc98dad77 XPHB partial Monk L3 / Deflect Attacks
d368de27607054aab7becaa9 XPHB unsupported Monk L3 / Monk Subclass
009fdca57ecf92f3a797ad90 XPHB partial Monk L4 / Ability Score Improvement
777e192ad0c3ab36f6e9b2bf XPHB situational Monk L4 / Slow Fall
944d7d0d951d310dba66a849 XPHB situational Monk L5 / Extra Attack
f4206a1148694f347f106c2c XPHB partial Monk L5 / Stunning Strike
fb13afa3b91fd44350e1e70b XPHB unsupported Monk L6 / Empowered Strikes
fa6440aa5a09e5b9378f917d XPHB unsupported Monk L6 / Subclass Feature
a1d08de3ecbf67bf32e9bc01 XPHB situational Monk L7 / Evasion
2e647d2883e89120ac615c6e XPHB partial Monk L8 / Ability Score Improvement
ebca2643a33b444cd91ad9d3 XPHB unsupported Monk L9 / Acrobatic Movement
d7ca2dd06fda119b7eb4440a XPHB unsupported Monk L10 / Heightened Focus
  45451ba9a1dbb0334249be65 XPHB unsupported Flurry of Blows
  ff5f9d9741bb24961e26d590 XPHB unsupported Patient Defense
  59b280d4238f3dee36f65758 XPHB unsupported Step of the Wind
62ad66d6870cceed6a5024f7 XPHB situational Monk L10 / Self-Restoration
e9a9b26dc3795fa98931e5e9 XPHB unsupported Monk L11 / Subclass Feature
007cfdae04c4618c1fce46e0 XPHB partial Monk L12 / Ability Score Improvement
860a5add31412247defeb231 XPHB situational Monk L13 / Deflect Energy
d92256c0722644f39bdcb062 XPHB partial Monk L14 / Disciplined Survivor
e0cf2894d930143719db8e53 XPHB partial Monk L15 / Perfect Focus
ac42276a246e0bb7b5033e15 XPHB partial Monk L16 / Ability Score Improvement
d430d3809c88171a7c57f72c XPHB unsupported Monk L17 / Subclass Feature
9e20ea823c90cc7db06fee19 XPHB partial Monk L18 / Superior Defense
8569bedbd8526640ea92606c XPHB partial Monk L19 / Epic Boon
74bed8b1ffe5e8d0680a5dce XPHB partial Monk L20 / Body and Mind
d46c040645b3b841da461017 UATheMysticClass unsupported Mystic L1 / Mystic Order
c1e028cf5c91998f7967742d UATheMysticClass unsupported Mystic L1 / Psionic Disciplines and Talents
8e18fa98d6e0f221632e36cd UATheMysticClass unsupported Mystic L1 / Psionics
  a02e26340bfc65628890f4fb UATheMysticClass unsupported Psionic Talents
  d9b83b24fcadca80473fcbc6 UATheMysticClass unsupported Psionic Disciplines
  94ba575059e5ec66dc6fdab6 UATheMysticClass unsupported Psi Points
  02706c874fb7feaecf9609b1 UATheMysticClass unsupported Psi Limit
  364a1dfb92cfa180697595da UATheMysticClass unsupported Psychic Focus
  69f2efe92284a6d844fd1890 UATheMysticClass unsupported Psionic Ability
  736d1d6e1a4226033c4ecf4a UATheMysticClass unsupported Discipline
  33a406c18035868a94dae229 UATheMysticClass unsupported Discipline
db8c7b148a02e1173ac39783 UATheMysticClass unsupported Mystic L1 / Using a Discipline
  ed05b506cdc2696832e4f21c UATheMysticClass unsupported Psychic Focus
  3afebc82f9e52b92ab113864 UATheMysticClass unsupported Effect Options and Psi Points
  ee3a36155d5a86e00de361f1 UATheMysticClass unsupported Components
  065fe20117e6f37b5bebd2bf UATheMysticClass unsupported Duration
  1a45df568da15ba2613fb0e8 UATheMysticClass unsupported Instantaneous
  0e6a105c5b65c1f9dba1e1c1 UATheMysticClass unsupported Concentration
  ef0719bdb563b16b68d7d81c UATheMysticClass unsupported Targets and Areas of Effect
  bde8b24582507d6d0ecee809 UATheMysticClass unsupported Saving Throws and Attack Rolls
  0746cfd264fa089b9da1aa42 UATheMysticClass unsupported Combining Psionic Effects
a6080d184f0b451a3d14f5b2 UATheMysticClass unsupported Mystic L2 / Mystical Recovery
f3c525838dd6e01d77cc7a25 UATheMysticClass unsupported Mystic L2 / Telepathy
6f070d66fc77277d7e1f050d UATheMysticClass unsupported Mystic L3 / Mystic Order feature
fbf4736cf8fd4a148845aa56 UATheMysticClass partial Mystic L4 / Ability Score Improvement
fabf30b6e89f5fff00d20203 UATheMysticClass unsupported Mystic L4 / Strength of Mind
7b25069242d256b1fec9f75a UATheMysticClass unsupported Mystic L6 / Mystic Order feature
6685db153fdf22bb1d665687 UATheMysticClass partial Mystic L8 / Ability Score Improvement
fafb90fd43eac89cf4351f21 UATheMysticClass unsupported Mystic L8 / Potent Psionics (1d8)
661015b8631de7e5815dc87a UATheMysticClass unsupported Mystic L10 / Consumptive Power
4eac0312de3ea89b4c33e458 UATheMysticClass unsupported Mystic L11 / Psionic Mastery (1/Day)
a37f8f6491c07206a4e3c30f UATheMysticClass partial Mystic L12 / Ability Score Improvement
3c192fb0128ff6ebcc150ebf UATheMysticClass unsupported Mystic L13 / Psionic Mastery (2/Day)
efb32b91fa2b2f91988963af UATheMysticClass unsupported Mystic L14 / Mystic Order feature
43a5d24e44f970ef17de74b0 UATheMysticClass unsupported Mystic L14 / Potent Psionics (2d8)
e026d1b1b67318bc82bed855 UATheMysticClass unsupported Mystic L15 / Psionic Mastery (3/Day)
d89a14b2907bbb2e3fd115e9 UATheMysticClass partial Mystic L16 / Ability Score Improvement
a1e32c528e52968aa392ed0b UATheMysticClass unsupported Mystic L17 / Psionic Mastery (4/Day)
5c4ab7cc48b8f29cfa4346ff UATheMysticClass partial Mystic L19 / Ability Score Improvement
41030213d2334887db3977bb UATheMysticClass unsupported Mystic L20 / Psionic Body
f11bda5fe68cca85e44b6d8c PHB partial Paladin L1 / Divine Sense
39f63f0374217e7884a221a4 PHB partial Paladin L1 / Lay on Hands
e75341f6fca6403313f4af42 PHB unsupported Paladin L2 / Divine Smite
b838bd07283527f8f0a53c8b PHB choice Paladin L2 / Fighting Style
  42c38a00b8c9955264052c93 PHB partial Defense
  a163c070709e1051fc117449 PHB unsupported Dueling
  e26a52557782de87d6816f5e PHB unsupported Great Weapon Fighting
  1800ddd1f38290281168c81e PHB unsupported Protection
  e1cc5485802423296de346ba PHB partial Blessed Warrior
  6fa9313329e2f0e69da13f49 PHB unsupported Blind Fighting
  8f3ed429e86fc383e36e7b48 PHB unsupported Interception
42236528b5e0ae4c2a0df87c PHB partial Paladin L2 / Spellcasting
  5aa217bb522f79fd2ef57621 PHB unsupported Preparing and Casting Spells
  83061e5b0874640841da8d06 PHB unsupported Spellcasting Ability
  cfccf1343404196658364ae2 PHB unsupported Spell
  24c5817625408013d30f2b32 PHB unsupported Spell
  d799fd13fa194380886e260a PHB unsupported Spellcasting Focus
efd1c1245b0ff7398d743251 PHB partial Paladin L3 / Channel Divinity
832b79eceef8dd0e86c67340 TCE partial Paladin L3 / Channel Divinity: Harness Divine Power
9354031f6538cff7d9335e75 PHB unsupported Paladin L3 / Divine Health
80c7b9b0e6e856f5fef9a8cf PHB unsupported Paladin L3 / Sacred Oath
  b850e36644c84c59193da3d6 PHB unsupported Oath Spells
  984eadbf9b00f158dad0e0e0 PHB partial Channel Divinity
  c3364cfc95f12d029c8177ec PHB partial Channel Divinity: Harness Divine Power
  04b9993c8a2d73d38dca4fcc PHB unsupported Breaking Your Oath
ad2a15a00173ebea50cbe6ee PHB partial Paladin L4 / Ability Score Improvement
8704f3b5487791262ebbc8df TCE unsupported Paladin L4 / Martial Versatility
ae824d6ed41792262cd0a995 PHB situational Paladin L5 / Extra Attack
696a5049142cf3dddca30544 PHB situational Paladin L6 / Aura of Protection
23e7ec568b5fe9a0e414c2a5 PHB unsupported Paladin L7 / Sacred Oath feature
a5dff3ae1679516dcea2376d PHB partial Paladin L8 / Ability Score Improvement
0456b85ef3895d020451a0ae PHB situational Paladin L10 / Aura of Courage
72be02ec7f2aceb9e1697132 PHB unsupported Paladin L11 / Improved Divine Smite
18769234abe67b0c58a96665 PHB partial Paladin L12 / Ability Score Improvement
b8bf0bacd8fab42a42d527c2 PHB partial Paladin L14 / Cleansing Touch
a92acace8ca422657b39a2df PHB unsupported Paladin L15 / Sacred Oath feature
7f9035517d1e17b8d7b7d1de PHB partial Paladin L16 / Ability Score Improvement
bf86e520972ec8527afe997e PHB unsupported Paladin L18 / Aura improvements
192748d41592a8697250de40 PHB partial Paladin L19 / Ability Score Improvement
48ac2057e73d7b4878eeb783 PHB unsupported Paladin L20 / Sacred Oath feature
533f4027833c40ebc37797ac XPHB partial Paladin L1 / Lay on Hands
54ab403dc0c85183d3a99caa XPHB partial Paladin L1 / Spellcasting
  f570e3ca8dfc3dc1947ade86 XPHB unsupported Spell Slots
  078dc7557b3aa7390d9425db XPHB unsupported Prepared Spells of Level 1+
  d6d1a801296d931cfadf06a4 XPHB unsupported Changing Your Prepared Spells
  276b218bbe6b8ea68420d1d7 XPHB unsupported Spellcasting Ability
  d3bfc4641923f286a2970a8c XPHB unsupported Spellcasting Focus
93d84ec470878d17db8d5bbe XPHB partial Paladin L1 / Weapon Mastery
cc8b6cd3b6cdf9d997557a13 XPHB partial Paladin L2 / Fighting Style
  e121a0ebca0d9f009036d389 XPHB partial Blessed Warrior
e89e885aa1bdcb06d60491f8 XPHB partial Paladin L2 / Paladin's Smite
2fc14e284cf8ef424557a3de XPHB partial Paladin L3 / Channel Divinity
  b4f66dab10a0538633fce223 XPHB partial Divine Sense
280861dff78c644737b2d09a XPHB partial Paladin L3 / Divine Sense
6af410f87dc3dd56bd5c56c4 XPHB unsupported Paladin L3 / Paladin Subclass
  0be5c93878b7a1e93f0bfa2e XPHB unsupported Breaking Your Oath
59e374d046289fe2573b5818 XPHB partial Paladin L4 / Ability Score Improvement
fe816fea0cdf0f6aa8c10fa7 XPHB situational Paladin L5 / Extra Attack
bd04c73e0781310db4cc892d XPHB partial Paladin L5 / Faithful Steed
a5da3188004885a1d1232a08 XPHB situational Paladin L6 / Aura of Protection
2977e3136f45f9aa86eb3d93 XPHB unsupported Paladin L7 / Subclass Feature
7128e2d8f1ee749b49a40186 XPHB partial Paladin L8 / Ability Score Improvement
4266249ccc2235b1f19f95d1 XPHB partial Paladin L9 / Abjure Foes
cad560c7d0ff85922bf0925c XPHB situational Paladin L10 / Aura of Courage
694b70116778242aae267119 XPHB unsupported Paladin L11 / Radiant Strikes
c72df2296fcd3a0e373fa3c4 XPHB partial Paladin L12 / Ability Score Improvement
687c20ae6853978135d09484 XPHB situational Paladin L14 / Restoring Touch
14ba1472421d02883407b31b XPHB unsupported Paladin L15 / Subclass Feature
1b23c9d71202bb20742a5c99 XPHB partial Paladin L16 / Ability Score Improvement
e38d6e21d45facf96294684f XPHB unsupported Paladin L18 / Aura Expansion
2014e016947fc03e44fb5cb2 XPHB partial Paladin L19 / Epic Boon
7d2f997bb2c7d86715c626d1 XPHB unsupported Paladin L20 / Subclass Feature
fb4010f2a574fc6ba52d9fc8 TCE unsupported Ranger L1 / Deft Explorer
  adbcd4a5455908b15a9abc84 TCE unsupported Canny
7343e96462117bb1e4c03191 PHB partial Ranger L1 / Favored Enemy
3f223ce552c48f366207638c TCE unsupported Ranger L1 / Favored Foe
87fb428257f4a06b9d1cb464 PHB unsupported Ranger L1 / Natural Explorer
4cb7c4d95a611672b04d6370 PHB choice Ranger L2 / Fighting Style
  0e659217d7cffb22ea7037f6 PHB unsupported Archery
  be1f3d3e10ced9851f634850 PHB partial Defense
  e4113f1ea7fe53c1fbbb8825 PHB unsupported Dueling
  9c16922e2bdbf3da20f069d4 PHB unsupported Two-Weapon Fighting
  78bb463163ccd88da03ab66f PHB unsupported Blind Fighting
  fd0256a316c113b3361e7080 PHB partial Druidic Warrior
  e8d70c5f2dae337f1d73084e PHB unsupported Thrown Weapon Fighting
35785fe805e46bfa627361d0 PHB partial Ranger L2 / Spellcasting
  ed80ccd9001fafaff1a4e07b PHB unsupported Spell Slots
  f8759c58165810c6c9a634d1 PHB unsupported Spells Known of 1st Level and Higher
  9672fa567e92775df5a8031b PHB unsupported Spellcasting Ability
  9e645aed2240703db8bb3afa PHB unsupported Spell
  2870fa3d75091d7e6e8ee5f9 PHB unsupported Spell
6019893f4f74b590c827170d TCE unsupported Ranger L2 / Spellcasting Focus
600b7e27fd8d45a1350f87d4 TCE unsupported Ranger L3 / Primal Awareness
7e096abc5f20412002500c94 PHB unsupported Ranger L3 / Primeval Awareness
54203469978a9741b6667e26 PHB unsupported Ranger L3 / Ranger Archetype
219feb76c8262186729dfdc2 PHB partial Ranger L4 / Ability Score Improvement
e3049830d11e9a148a91eb30 TCE unsupported Ranger L4 / Martial Versatility
32ceb807737358037fc2ed5e PHB situational Ranger L5 / Extra Attack
58c74fe3659964b080e42209 TCE unsupported Ranger L6 / Deft Explorer Improvement
  6f671071bda823652af9a818 TCE partial Roving
30bad6e0c2895f96203ec84c PHB unsupported Ranger L6 / Favored Enemy and Natural Explorer improvements
ccde0cea4f51af821f11136e PHB unsupported Ranger L7 / Ranger Archetype feature
388e1885687867b7947de6b4 PHB partial Ranger L8 / Ability Score Improvement
bdd9c96377d04a2d33cb33e5 PHB unsupported Ranger L8 / Land's Stride
b0d117e8068b35f373965068 TCE unsupported Ranger L10 / Deft Explorer Improvement
  ef0d37940de39129c86da841 TCE partial Tireless
97ecf73721dcca2abc3d1247 PHB unsupported Ranger L10 / Hide in Plain Sight
fb9a91544651e517c7c911fb PHB unsupported Ranger L10 / Natural Explorer improvement
e9a79fcbe822933acc91fddf TCE partial Ranger L10 / Nature's Veil
601b53bea0161b2ad037f6d2 PHB unsupported Ranger L11 / Ranger Archetype feature
1f0f56236ded6fe78b9c4d8d PHB partial Ranger L12 / Ability Score Improvement
4d70310c9e2eb5ba595ac836 PHB unsupported Ranger L14 / Favored Enemy improvement
7f1039a615c227361dc12936 PHB unsupported Ranger L14 / Vanish
7e40556cc23be6b434949aea PHB unsupported Ranger L15 / Ranger Archetype feature
9ecab259ea78ce500b291d15 PHB partial Ranger L16 / Ability Score Improvement
207daa9e5b12955e06321900 PHB situational Ranger L18 / Feral Senses
ca442ce66e31a55c283cfaaf PHB partial Ranger L19 / Ability Score Improvement
cbccdf9c8a2ab0016f2fc376 PHB unsupported Ranger L20 / Foe Slayer
d0133193d2731fdbd70ecf9e XPHB partial Ranger L1 / Favored Enemy
b6c087d86320b2a8fd8a939f XPHB partial Ranger L1 / Spellcasting
  3c96107a317748fbf8cdfa97 XPHB unsupported Spell Slots
  a4cff9d5596f273f4d6215a6 XPHB unsupported Prepared Spells of Level 1+
  394ffc308af93e9a0f4d5661 XPHB unsupported Changing Your Prepared Spells
  3d0c7b49b66f98303b3b13c1 XPHB unsupported Spellcasting Ability
  9061bcf4c2093c98ecc26987 XPHB unsupported Spellcasting Focus
ec43553f0142763d37908805 XPHB partial Ranger L1 / Weapon Mastery
998e11bccc176e06b26be5df XPHB unsupported Ranger L2 / Deft Explorer
  66a40ad8c4933225c4ea4172 XPHB partial Expertise
  ab86e8ee399ea770a6c3e1e8 XPHB unsupported Languages
d5702635bd7d3c4018ddf76b XPHB partial Ranger L2 / Fighting Style
  709c03b8a2f12e0053ea6fec XPHB partial Druidic Warrior
f6237ac40276b05401e7ee4d XPHB unsupported Ranger L3 / Ranger Subclass
73b72b4072e133c7b911f2a7 XPHB partial Ranger L4 / Ability Score Improvement
3c7c05eca723bdab0242e59e XPHB situational Ranger L5 / Extra Attack
7535d875d1847fd61a8bf5ce XPHB partial Ranger L6 / Roving
71924b33d3be3868ee3177c1 XPHB unsupported Ranger L7 / Subclass Feature
5afc07ce0761009249812905 XPHB partial Ranger L8 / Ability Score Improvement
493e3b437503d75cf086d03c XPHB partial Ranger L9 / Expertise
5fc876e553daea36c6c51a57 XPHB partial Ranger L10 / Tireless
  4fbd0217b41c8abaec7caa25 XPHB unsupported Temporary Hit Points
  c147b931dad6c234ba1560e6 XPHB unsupported Decrease Exhaustion
90adb0295464cff3205e5306 XPHB unsupported Ranger L11 / Subclass Feature
53503d00ad84b95da480d2ab XPHB partial Ranger L12 / Ability Score Improvement
b6b625e1adca9955e43c3568 XPHB situational Ranger L13 / Relentless Hunter
48037b54fa640863cfdecc74 XPHB partial Ranger L14 / Nature's Veil
6c504be417f2d02cdfebcb80 XPHB unsupported Ranger L15 / Subclass Feature
6c8726f1f2590c8d3e54c799 XPHB partial Ranger L16 / Ability Score Improvement
e2b2b35623f270b33314e062 XPHB situational Ranger L17 / Precise Hunter
5f9d6eda19d6952ff64cafc0 XPHB situational Ranger L18 / Feral Senses
fee26a75ef361b5f444e7f3d XPHB partial Ranger L19 / Epic Boon
1ca7cc1fb512f28d0c1899e7 XPHB unsupported Ranger L20 / Foe Slayer
5043b415ce7344f48fb9eb8c PHB partial Rogue L1 / Expertise
7e288ba28ff8e765090be06e PHB situational Rogue L1 / Sneak Attack
bd9d0774a0803f9b252ea860 PHB partial Rogue L1 / Thieves' Cant
0b44572e68b81b3a9e9dbda9 PHB unsupported Rogue L2 / Cunning Action
a72d00592b68767b710ed179 PHB unsupported Rogue L3 / Roguish Archetype
dc1d0d7f2ee4759cf21eb5bd TCE unsupported Rogue L3 / Steady Aim
ebb2c7c309806dab67cbfdba PHB partial Rogue L4 / Ability Score Improvement
f2f9c775ef5fdff70aa2d4e0 PHB situational Rogue L5 / Uncanny Dodge
9f7e01170efc2db40d67a45e PHB partial Rogue L6 / Expertise
88f62feaedf99b0ff48a6f39 PHB situational Rogue L7 / Evasion
2d312e0146c5a011b488f051 PHB partial Rogue L8 / Ability Score Improvement
b4468660a7e53635f1d7d38c PHB unsupported Rogue L9 / Roguish Archetype feature
2ddfa60d6ee44e457d52333b PHB partial Rogue L10 / Ability Score Improvement
eb72ef5448faa6e92893a2c2 PHB situational Rogue L11 / Reliable Talent
47a0f6a3d9e99b474fa8e41a PHB partial Rogue L12 / Ability Score Improvement
29f4b28a85539d556574abd2 PHB unsupported Rogue L13 / Roguish Archetype feature
f5278630a5d1aaa9992a53d8 PHB unsupported Rogue L14 / Blindsense
3d64b4f27438f7d8e959bffb PHB partial Rogue L15 / Slippery Mind
b4c0ad98a4ba044888f3ef81 PHB partial Rogue L16 / Ability Score Improvement
69ee9afd3474c57c15557fb1 PHB unsupported Rogue L17 / Roguish Archetype feature
f509a5db98ed7866c7908208 PHB unsupported Rogue L18 / Elusive
fc207dcb99c72136ac146839 PHB partial Rogue L19 / Ability Score Improvement
2e415a4172e926455ee4f39f PHB partial Rogue L20 / Stroke of Luck
992cab274372420dffad78f6 XPHB partial Rogue L1 / Expertise
62257b2f6a8dd84d9d748d63 XPHB situational Rogue L1 / Sneak Attack
e72aadcaedadaf148b0d308f XPHB partial Rogue L1 / Thieves' Cant
4b40f5aa9796e750aaf5cd5b XPHB partial Rogue L1 / Weapon Mastery
9e6c3b17ff2cff21e8a2e74f XPHB unsupported Rogue L2 / Cunning Action
6e7360bf7677dbcde8caaab1 XPHB unsupported Rogue L3 / Rogue Subclass
36f3b3bd95246be69f04a428 XPHB unsupported Rogue L3 / Steady Aim
dfc77780879a56075dd1bbe6 XPHB partial Rogue L4 / Ability Score Improvement
fa40d15f11de6c7806ea3df7 XPHB unsupported Rogue L5 / Cunning Strike
  d46e99fbe8277305928846be XPHB unsupported Poison (Cost: 1d6)
  c88c2fe218d737a334271c32 XPHB unsupported Trip (Cost: 1d6)
  a9faed5729e0eab8423d0f72 XPHB unsupported Withdraw (Cost: 1d6)
97f6db5b4e5fbbca88e29dc1 XPHB unsupported Rogue L5 / Poison (Cost: 1d6)
7819d5223dd0f7ccec8af0c6 XPHB unsupported Rogue L5 / Trip (Cost: 1d6)
85a65b5c18e79c66b083add4 XPHB situational Rogue L5 / Uncanny Dodge
36e3b68f4f18b05c92f4bfce XPHB unsupported Rogue L5 / Withdraw (Cost: 1d6)
1c32a7e362d6bedd618d9df4 XPHB partial Rogue L6 / Expertise
83f679b75185a9092a58f12f XPHB situational Rogue L7 / Evasion
dc0f22bf262f7349c7c41c4e XPHB situational Rogue L7 / Reliable Talent
78ab1544b804d9823773575b XPHB partial Rogue L8 / Ability Score Improvement
65d5a4631c4cae95faa6d213 XPHB unsupported Rogue L9 / Subclass Feature
351e126b0f289eff09357cca XPHB partial Rogue L10 / Ability Score Improvement
2c22ece6c3b4712d5be5d3d0 XPHB unsupported Rogue L11 / Improved Cunning Strike
afb9a9c12a06b8333a7c88fc XPHB partial Rogue L12 / Ability Score Improvement
263f40e0898d7552185224ad XPHB unsupported Rogue L13 / Subclass Feature
040812c290021a21aff16bd3 XPHB unsupported Rogue L14 / Daze (Cost: 2d6)
16c95b7605cda6dca537e006 XPHB unsupported Rogue L14 / Devious Strikes
  eb7b4c944230e74eafbbaecb XPHB unsupported Daze (Cost: 2d6)
  db82cdc6e128a2f600733bac XPHB unsupported Knock Out (Cost: 6d6)
  11643ccc9ea62696c23ea8b6 XPHB unsupported Obscure (Cost: 3d6)
8c1c5851db0249c1b9920ce1 XPHB unsupported Rogue L14 / Knock Out (Cost: 6d6)
9ea6acf3f059bac8b4a213ee XPHB unsupported Rogue L14 / Obscure (Cost: 3d6)
cac1eeccb7e77972dae4bcc4 XPHB partial Rogue L15 / Slippery Mind
c656ffa4c76585a64692e64c XPHB partial Rogue L16 / Ability Score Improvement
eb71bbd970b0b0ac74d8c8fa XPHB unsupported Rogue L17 / Subclass Feature
0195a3707af05ec0625a6e80 XPHB unsupported Rogue L18 / Elusive
5635355c4992e71ff3e5aece XPHB partial Rogue L19 / Epic Boon
d4031f32518739a98912a00d XPHB partial Rogue L20 / Stroke of Luck
58ba5d80d824eb7e7dda2069 TCE unsupported Expert Sidekick L1 / Bonus Proficiencies
7d0a2e6737cb423831c9ca39 TCE unsupported Expert Sidekick L1 / Helpful
d990b60457f2ddd9ed25be98 TCE unsupported Expert Sidekick L1 / Sidekick Class
ce3a23ee6d6d6b0a7f2ca3fb TCE unsupported Expert Sidekick L2 / Cunning Action
238907df358d2309cccaeabb TCE partial Expert Sidekick L3 / Expertise
35709f5c648276607ec5ccbf TCE partial Expert Sidekick L4 / Ability Score Improvement
5c3b2ca1970f70f7f25cb294 TCE unsupported Expert Sidekick L6 / Coordinated Strike
90ddc32ac1f94fe9f1554aa3 TCE situational Expert Sidekick L7 / Evasion
040fcfefd5b3bda0ff04f833 TCE partial Expert Sidekick L8 / Ability Score Improvement
1e572e5ae5f3ee706aeb90e7 TCE partial Expert Sidekick L10 / Ability Score Improvement
299b87cab9a33f5e0664e3b7 TCE unsupported Expert Sidekick L11 / Inspiring Help
340a0d030c920982a4596fd6 TCE partial Expert Sidekick L12 / Ability Score Improvement
beef6417b9caa9450e254da4 TCE situational Expert Sidekick L14 / Reliable Talent
780a1f057a1ff197cd2908f3 TCE partial Expert Sidekick L15 / Expertise
16ff55dd59b4d209f1ad0ad3 TCE partial Expert Sidekick L16 / Ability Score Improvement
8a566cd1a7326e2306998b10 TCE unsupported Expert Sidekick L18 / Sharp Mind
a86653f99c81c860fb9fbd16 TCE partial Expert Sidekick L19 / Ability Score Improvement
1e6c4608e679e81b80f3049e TCE unsupported Expert Sidekick L20 / Inspiring Help Improvement
cba4fdb82b15b56ae36d1e91 TCE unsupported Spellcaster Sidekick L1 / Bonus Proficiencies
cd7aa7d31453f2f102b8d01e TCE unsupported Spellcaster Sidekick L1 / Sidekick Class
13b2a2b9117c09e6ab8c40cf TCE partial Spellcaster Sidekick L1 / Spellcasting
  003aa4039f73eb8d068797f1 TCE unsupported Spell Slots
  19ad2e9caf3e17581bd90b2e TCE unsupported Spells Known
  0a8212423bb74719617db5a7 TCE unsupported Mage:
  9623d094e4d739fb0ce0dd44 TCE unsupported Healer:
  036aae87474be87a8a2276b5 TCE unsupported Prodigy:
  63bcf7e4a9456c04c2a3f5da TCE unsupported Spellcasting Ability
  e2c6b360a54058bde20e2e9b TCE unsupported Spell
  68779e8b9644bb3dc13f2918 TCE unsupported Spell
  1910576dca971e1ceb7760dd TCE unsupported Spellcasting Focus
1378e5d4fd144f06158ebc8a TCE partial Spellcaster Sidekick L4 / Ability Score Improvement
7a2afc6a1a2fce5ec86d80de TCE unsupported Spellcaster Sidekick L6 / Potent Cantrips
92e48ed5c86b114d266f5ee1 TCE partial Spellcaster Sidekick L8 / Ability Score Improvement
999df840025deb15fabf4bc3 TCE partial Spellcaster Sidekick L12 / Ability Score Improvement
0748c0f6b29b572c0f767650 TCE unsupported Spellcaster Sidekick L14 / Empowered Spells
a35bcd04e82ddddb81860306 TCE partial Spellcaster Sidekick L16 / Ability Score Improvement
86211cbb34e23e4598c5bd64 TCE partial Spellcaster Sidekick L18 / Ability Score Improvement
1ba7e76a46f23b30ca2a1130 TCE unsupported Spellcaster Sidekick L20 / Focused Casting
16eb54bda84e02888a5b3d57 TCE unsupported Warrior Sidekick L1 / Bonus Proficiencies
af691a037f7d3dcfdc2934af TCE unsupported Warrior Sidekick L1 / Martial Role
  878e04d2e195eb6a4188ab0b TCE unsupported Attacker
  87eba444b72433f5baa962ad TCE unsupported Defender
f9acb0b93b254cf3de71ebc5 TCE unsupported Warrior Sidekick L1 / Sidekick Class
bbba5e2187aded1d690be29f TCE partial Warrior Sidekick L2 / Second Wind
fca719987fbba7975cb79af9 TCE situational Warrior Sidekick L3 / Improved Critical
edb5322a3cf48502af6ddacb TCE partial Warrior Sidekick L4 / Ability Score Improvement
b9364a6262826eb83754cf65 TCE situational Warrior Sidekick L6 / Extra Attack
56b5f64522bde257e657a45f TCE unsupported Warrior Sidekick L7 / Battle Readiness
752ea00e961833428ba18fe2 TCE partial Warrior Sidekick L8 / Ability Score Improvement
7d7e92bd32165e94cf2c4359 TCE unsupported Warrior Sidekick L10 / Improved Defense
c6ec9b63a601bb1aa963a89d TCE partial Warrior Sidekick L11 / Indomitable
d2dfd5d323050c21b8352ff4 TCE partial Warrior Sidekick L12 / Ability Score Improvement
b961db2d739adb645cc9b5c7 TCE partial Warrior Sidekick L14 / Ability Score Improvement
7430a720709c643fcc54a585 TCE unsupported Warrior Sidekick L15 / Extra Attack Improvement
dca539b7a58db038bbe1982d TCE partial Warrior Sidekick L16 / Ability Score Improvement
0e50ede44c68b42dcd625f20 TCE unsupported Warrior Sidekick L18 / Indomitable Improvement
af8d3bffcf3abf8e2874e5ed TCE partial Warrior Sidekick L19 / Ability Score Improvement
64aa7a2d62c05bbba3556fa1 TCE unsupported Warrior Sidekick L20 / Second Wind Improvement
58bb1e6519c66a102a5846ea PHB unsupported Sorcerer L1 / Sorcerous Origin
be331217bd79f8e4c284ae86 PHB partial Sorcerer L1 / Spellcasting
  749874a9142c1d668a41cd2a PHB unsupported Cantrips
  a59a2c020cb073f6f351d8ee PHB unsupported Spell Slots
  f4ae77c0458cddce3995e895 PHB unsupported Spells Known of 1st Level and Higher
  e33e04f73676179f65327e15 PHB unsupported Spellcasting Ability
  d76d52bd6f63204a57f29d5d PHB unsupported Spell
  f4883f483297f8fd272f7e3c PHB unsupported Spell
  495e1c5056a15e8a7f2b9f94 PHB unsupported Spellcasting Focus
7a0943b3f36bfc244fb78e0e PHB unsupported Sorcerer L2 / Flexible Casting
  43c234d2ba105b3c280b352c PHB unsupported Creating Spell Slots
  34aac5f0eac4372a4c5bf6b3 PHB unsupported Converting a Spell Slot to Sorcery Points
401af7f4163df249dfd02263 PHB partial Sorcerer L2 / Font of Magic
  4152a5504fb1c5d2874d02e9 PHB unsupported Sorcery Points
  6e27c5297e0fab1aa6aa6555 PHB unsupported Flexible Casting
  55cb157bc6442abed06d266d PHB unsupported Creating Spell Slots
  cea909c053070d2f8e627300 PHB unsupported Converting a Spell Slot to Sorcery Points
49faaa77f15964cadf6bf31b PHB unsupported Sorcerer L2 / Sorcery Points
89103c1422cd26e839d958a2 PHB choice Sorcerer L3 / Metamagic
  154e649b0194987922a3b487 PHB partial Careful Spell
  adf7a50f7509c548561fd205 PHB partial Distant Spell
  e750c354759b2d949c16b66c PHB partial Empowered Spell
  8e752f113bcf7a2c634e1bd7 PHB partial Extended Spell
  b6191d9d00b76b7b7b91abc0 PHB partial Heightened Spell
  66cac00da09a403f8226b69d PHB partial Quickened Spell
  184b81ee688c643c3599d087 PHB partial Subtle Spell
  350a2b815e014f13937cf5b3 PHB partial Twinned Spell
e067349cb40f9f96a3107d40 TCE choice Sorcerer L3 / Metamagic Options
  0392cfdd4b23d046af24d255 TCE partial Seeking Spell
  edb7b6b1ebb021c1aaafe980 TCE partial Transmuted Spell
4c047441b4dbc4daee0e2a7b PHB partial Sorcerer L4 / Ability Score Improvement
a637e491fef6fc70cdd92acf TCE unsupported Sorcerer L4 / Sorcerous Versatility
7d73b950301d38af6b1f3001 TCE partial Sorcerer L5 / Magical Guidance
6216fd2cdf564af096d4f32c PHB unsupported Sorcerer L6 / Sorcerous Origin feature
9e05146c2c4a856987e02f21 PHB partial Sorcerer L8 / Ability Score Improvement
1d605669d6b2ad43348d1953 PHB partial Sorcerer L10 / Metamagic
b6d391ee5a303547d83bc936 PHB partial Sorcerer L12 / Ability Score Improvement
742f5cc7ac674f892cfab02e PHB unsupported Sorcerer L14 / Sorcerous Origin feature
9854b72dff49ac051a97ccd6 PHB partial Sorcerer L16 / Ability Score Improvement
5373981caad4e9c2e5a9fe26 PHB partial Sorcerer L17 / Metamagic
f786134a69d9a3134b8d7c84 PHB unsupported Sorcerer L18 / Sorcerous Origin feature
7f052f1c3c16dc7d261240ac PHB partial Sorcerer L19 / Ability Score Improvement
6daab249a09b2984acf3c499 PHB partial Sorcerer L20 / Sorcerous Restoration
d2a1818ea217b9ad9ab6948f XPHB situational Sorcerer L1 / Innate Sorcery
52e327c441c970c3614f9c27 XPHB partial Sorcerer L1 / Spellcasting
  78878d51a4a745ea9fd600fe XPHB unsupported Cantrips
  b0a613eccf4842e5a306d1b9 XPHB unsupported Spell Slots
  d1126fcd3f27c62eaf9fb5c3 XPHB unsupported Prepared Spells of Level 1+
  a32550fb7484b543b3ed721a XPHB unsupported Changing Your Prepared Spells
  7d8b531a42b7fdbe081206d0 XPHB unsupported Spellcasting Ability
  9c2e27c871d8139e90a1120c XPHB unsupported Spellcasting Focus
33afb87e170bc162f23d5c0d XPHB partial Sorcerer L2 / Font of Magic
  18af3fa59d24a770a97e8452 XPHB unsupported Converting Spell Slots to Sorcery Points
  67b3c9da23d2f7396f8c9049 XPHB unsupported Creating Spell Slots
0e5b1cf013e02e2580eec4b8 XPHB partial Sorcerer L2 / Metamagic
a59fd946bc3efb4c568be4d9 XPHB choice Sorcerer L2 / Metamagic Options
  6ab7c34aa5dfa27838c3cde0 XPHB partial Careful Spell
  0ed5e182493339ea27dea082 XPHB partial Distant Spell
  60517bf4bd6510c9d9d89e56 XPHB partial Empowered Spell
  62bdb853847a98848852eb06 XPHB partial Extended Spell
  7b081c8ef79e77106c4d8350 XPHB partial Heightened Spell
  eba080347dcd33f553008256 XPHB partial Quickened Spell
  da5908cce4faed9dd2d2a2cc XPHB partial Seeking Spell
  f9516180da2651e4a13b3719 XPHB partial Subtle Spell
  9c317c3e09bafc27e2a8274f XPHB partial Transmuted Spell
  0de9827a19c6afaac4bd0962 XPHB partial Twinned Spell
4a119d335396b4ea92b0826c XPHB unsupported Sorcerer L3 / Sorcerer Subclass
da62147780e0ad05cfdf198f XPHB partial Sorcerer L4 / Ability Score Improvement
0ecbd650920bca5e3b919a5e XPHB partial Sorcerer L5 / Sorcerous Restoration
fb1abd55a4c287e01ab5f175 XPHB unsupported Sorcerer L6 / Subclass Feature
33c974c9b9835fd473e154ce XPHB partial Sorcerer L7 / Sorcery Incarnate
97aace2210cbb4e0201f2197 XPHB partial Sorcerer L8 / Ability Score Improvement
c255dfe6920ce5b34806e8d9 XPHB partial Sorcerer L10 / Metamagic
504aa298c76acb806a9e1f6f XPHB partial Sorcerer L12 / Ability Score Improvement
5ddd07a7c5060289189d5578 XPHB unsupported Sorcerer L14 / Subclass Feature
245b333070a34efb2645e289 XPHB partial Sorcerer L16 / Ability Score Improvement
ad6cc6e2514b7f118c11b3c3 XPHB partial Sorcerer L17 / Metamagic
751950434f88783c636cfcfc XPHB unsupported Sorcerer L18 / Subclass Feature
5b781ad097c20a627e133590 XPHB partial Sorcerer L19 / Epic Boon
e8cf54ac7d75f2924ad6339a XPHB unsupported Sorcerer L20 / Arcane Apotheosis
4ee8a6ec4defa4c0de1e7b0f PHB unsupported Warlock L1 / Otherworldly Patron
d72d4a656297723a6e570662 PHB partial Warlock L1 / Pact Magic
  638fcaae6eb93d1cd7be92b5 PHB unsupported Cantrips
  0a8779b4afa585f6b13357b1 PHB unsupported Spell Slots
  b11841c1ffb0d40ad56121ea PHB unsupported Spells Known of 1st Level and Higher
  8e8ab1f0288cbbddd4b74f7d PHB unsupported Spellcasting Ability
  accc6b7ddac1ef3521a4ddb0 PHB unsupported Spell
  5241d1b96e626ad53c4c7729 PHB unsupported Spell
  e88b7ddadf45981ca2bac449 PHB unsupported Spellcasting Focus
f41277d35e40c482a6dc8f65 PHB partial Warlock L2 / Eldritch Invocations
e0bad012f0f03198670c00b0 PHB choice Warlock L3 / Pact Boon
  e2334d636ab9f9116d4814a4 PHB partial Pact of the Chain
  f9f94eeb0076958edc5520e4 PHB unsupported Pact of the Blade
  b8d6127a547aa35c029ffcb2 PHB partial Pact of the Tome
  ea7224737119852b4b97080b PHB unsupported Pact of the Talisman
45e7c6b3e21a73fc6e2a1b6b PHB partial Warlock L4 / Ability Score Improvement
b870aea54562e41dfcc40b17 TCE unsupported Warlock L4 / Eldritch Versatility
f6094a7330305d63b6ad386b PHB unsupported Warlock L6 / Otherworldly Patron feature
a4bc0348d65dc30e6f64431d PHB partial Warlock L8 / Ability Score Improvement
fef878638dddcb7f3655073f PHB unsupported Warlock L10 / Otherworldly Patron feature
7a8c7be48bf57c57b4c89389 PHB partial Warlock L11 / Mystic Arcanum (6th level)
99e85e8363f42b27ce97547e PHB partial Warlock L12 / Ability Score Improvement
2fe176b6122a4c62b9ba293f PHB partial Warlock L13 / Mystic Arcanum (7th level)
890fd68c6609aa90f4a54dfc PHB unsupported Warlock L14 / Otherworldly Patron feature
07e54325ba185fd48295db09 PHB partial Warlock L15 / Mystic Arcanum (8th level)
a0bd08460b136315066a943d PHB partial Warlock L16 / Ability Score Improvement
14e36171d9be3dffc401e96f PHB partial Warlock L17 / Mystic Arcanum (9th level)
1b06e29d95ccab1205e79de2 PHB partial Warlock L19 / Ability Score Improvement
a48cedd6f0abf4893b53fcae PHB partial Warlock L20 / Eldritch Master
00a525577cb148f00b883018 XPHB choice Warlock L1 / Eldritch Invocation Options
  185643b3e296ae11367a0f1f XPHB unsupported Agonizing Blast
  cc4c4aa276801ff381353410 XPHB unsupported Repeatable
  0451d9161ec87d6ac10baee4 XPHB situational Armor of Shadows
  46379dd35fb346e074943349 XPHB partial Ascendant Step
  5316f482af47a54ccfb92016 XPHB unsupported Devil's Sight
  f896eaafd0fcb5b95ace8af6 XPHB unsupported Devouring Blade
  c456fad471aadd9c00d53dce XPHB situational Eldritch Mind
  5b7d8e8650755b45f5dfac9c XPHB unsupported Eldritch Smite
  081c8c09c664f450b128c049 XPHB unsupported Eldritch Spear
  7e4655dac5b9e905c35b9ace XPHB unsupported Repeatable
  40bf3e9aee1e24184533de4b XPHB partial Fiendish Vigor
  809d1585b03e13aded74b0df XPHB unsupported Gaze of Two Minds
  b07e12606cc4e3178041fdb8 XPHB situational Gift of the Depths
  8d34fb4ac163dc0a3cd15bc7 XPHB unsupported Gift of the Protectors
  3d2f3d8dc056c1c157e7cf20 XPHB unsupported Investment of the Chain Master
  f72a88caf0177511327e22e4 XPHB unsupported Aerial or Aquatic
  86230dd54e1555345fcbb38a XPHB unsupported Quick Attack
  f23ce885db695ed9b8d9691b XPHB unsupported Necrotic or Radiant Damage
  0a26308bc4eac116a7cf164d XPHB unsupported Your Save DC
  d7d8005dd15730bac2160ec3 XPHB situational Resistance
  d722614370c4f718bcfe972e XPHB unsupported Lessons of the First Ones
  508e6db067b104e8b6cc8cb8 XPHB unsupported Repeatable
  9094b2d99416c254df11be97 XPHB unsupported Lifedrinker
  bdf234ecdd840eca153a7bc1 XPHB partial Mask of Many Faces
  201d6c09238c671095b691bc XPHB partial Master of Myriad Forms
  b9f05a8dcf1aca26fae62c8a XPHB partial Misty Visions
  517679fcf29db0cbcc08fff4 XPHB partial One with Shadows
  8460e28ca60496dabded1539 XPHB partial Otherworldly Leap
  5f9788d96076ad352694dfe3 XPHB unsupported Pact of the Blade
  eb3dd3bbb6477d429292280d XPHB partial Pact of the Chain
  4a3d718f069e7c08ab6066c9 XPHB partial Pact of the Tome
  4a0415b200e3e51d22cecb90 XPHB unsupported Cantrips and Rituals
  9761159b2261da4c9be4a4bd XPHB unsupported Spellcasting Focus
  1175eea633cc36ed5a539f04 XPHB unsupported Repelling Blast
  bca2be90a30991c9db0cf137 XPHB unsupported Repeatable
  77576b255fcd10dd506a8408 XPHB unsupported Thirsting Blade
  02c778286c97ae6f1ccfb556 XPHB partial Visions of Distant Realms
  e0777ecdbf01d4729ebb0878 XPHB partial Whispers of the Grave
  50699ca2cbe9214368115187 XPHB situational Witch Sight
9ec56847b8fc5af34dd4ae98 XPHB partial Warlock L1 / Eldritch Invocations
  b4721718b881ea3095fd97a2 XPHB unsupported Prerequisites
  0c55810c2d48237b5b8ecb17 XPHB unsupported Replacing and Gaining Invocations
7a4b6e7983609e4da6f68631 XPHB partial Warlock L1 / Pact Magic
  bd8ff8cd52399c44677bca63 XPHB unsupported Cantrips
  edb6135fc97d873c5d7c8f75 XPHB unsupported Spell Slots
  f06351ee86d7728b528658c3 XPHB unsupported Prepared Spells of Level 1+
  1ffb59aaa3cc2582ada8fb32 XPHB unsupported Changing Your Prepared Spells
  21b2aab296f14117a24b76b4 XPHB unsupported Spellcasting Ability
  dae08be5ef13f5a41c5e4f47 XPHB unsupported Spellcasting Focus
d0d7f4001d0fd57ecd244e8a XPHB partial Warlock L2 / Magical Cunning
bd71c8e6be430446830817f5 XPHB unsupported Warlock L3 / Warlock Subclass
e70c0ba4c19fac762eb32fde XPHB partial Warlock L4 / Ability Score Improvement
0c00aacf989136bbd3e5e78c XPHB unsupported Warlock L6 / Subclass Feature
0cafab8b79cfdaea2b88d935 XPHB partial Warlock L8 / Ability Score Improvement
e474f19e5211ba422449e670 XPHB unsupported Warlock L9 / Contact Patron
f468876543bcff4196baa2b8 XPHB unsupported Warlock L10 / Subclass Feature
e582fa4a514400625d7e95b0 XPHB partial Warlock L11 / Mystic Arcanum
5579be9dbb91b5a7737e0dda XPHB partial Warlock L12 / Ability Score Improvement
d2f035687a659e20eaba1b32 XPHB partial Warlock L13 / Mystic Arcanum
301ae9ee2724260c097b8c90 XPHB unsupported Warlock L14 / Subclass Feature
f1e0df61df208a87d5b2ea78 XPHB partial Warlock L15 / Mystic Arcanum
7c19a89049d031ebd8396956 XPHB partial Warlock L16 / Ability Score Improvement
e97f2d9a4f46f12d6df2be56 XPHB partial Warlock L17 / Mystic Arcanum
08526764206c2e0e733a0de8 XPHB partial Warlock L19 / Epic Boon
e7b4c47c0112d974cd0b666d XPHB partial Warlock L20 / Eldritch Master
624ccb7181b5942d5ed49ff7 PHB partial Wizard L1 / Arcane Recovery
329cca157d1ab851d1e7d49f PHB partial Wizard L1 / Spellcasting
  d50c1b9a0458a4106c151b92 PHB unsupported Cantrips
  933bd88f61e33024ef61129b PHB unsupported Spellbook
  953b402fed2bbc2755af906a PHB unsupported Preparing and Casting Spells
  70d4fd19a702bcfc70b97fd2 PHB unsupported Spellcasting Ability
  b394ac1d122dbc5064abd219 PHB unsupported Spell
  588f51f6e63bad7f1d0d6fc8 PHB unsupported Spell
  bc5c1058fc9cd18dfde608d8 PHB unsupported Ritual Casting
  840104ed4f79919b0034e5ef PHB unsupported Spellcasting Focus
  c035e05011f230ae25adc602 PHB unsupported Learning Spells of 1st Level and Higher
  35c52590e76fe99ac16aceed PHB unsupported Your Spellbook
  08546726e558fd94b667183b PHB unsupported Copying a Spell into the Book
  9474ee1aaec00385211cd393 PHB unsupported Copying from a Spell Scroll
  75014cdcd4782101330cbd2d PHB unsupported Replacing the Book
  351759904289ba3252ca5bcc PHB unsupported The Book's Appearance
4621b89b02e7e7b93bcfcc17 PHB unsupported Wizard L2 / Arcane Tradition
0e2b9e4f619a70ab0e265de1 TCE unsupported Wizard L3 / Cantrip Formulas
125879d7c7e22027d91f1ccb PHB partial Wizard L4 / Ability Score Improvement
78f956a53b64ec02c601c457 PHB unsupported Wizard L6 / Arcane Tradition feature
7b061c34c0194677e3c337a1 PHB partial Wizard L8 / Ability Score Improvement
caa8778f1eb942dfb399cc7b PHB unsupported Wizard L10 / Arcane Tradition feature
846409b9460f2788045b60c9 PHB partial Wizard L12 / Ability Score Improvement
b5f717128dd92967c69cc0ba PHB unsupported Wizard L14 / Arcane Tradition feature
18f8bf7463cc85f889ab20b4 PHB partial Wizard L16 / Ability Score Improvement
1df07250cbecf4d644fdff89 PHB partial Wizard L18 / Spell Mastery
a0f1fa20dce668b4918987ea PHB partial Wizard L19 / Ability Score Improvement
5bf3b66e4a0dd02d27e29fa1 PHB partial Wizard L20 / Signature Spells
9f5825a1cceb8c6c82abc8af XPHB partial Wizard L1 / Arcane Recovery
0481dc03f7837e0f6d8ebb44 XPHB unsupported Wizard L1 / Ritual Adept
c1db2d8accc73f2d2d8ed6e1 XPHB partial Wizard L1 / Spellcasting
  295b2d5020addf9cc49c850d XPHB unsupported Cantrips
  740d9f876d72d8cd0f5496ed XPHB unsupported Spellbook
  1f674ed06af7e340d9cbc2a3 XPHB unsupported Spell Slots
  458f1cb301e23d57fb759e6d XPHB unsupported Prepared Spells of Level 1+
  c495e0176ec9a6c00cde0604 XPHB unsupported Changing Your Prepared Spells
  cccf0a6b6794d8128f2b55aa XPHB unsupported Spellcasting Ability
  a16d9436810465f362187c45 XPHB unsupported Spellcasting Focus
  d5a6158d921caeaefc7c29c5 XPHB unsupported Expanding and Replacing a Spellbook
  8e9875d2929c7d970e81a41a XPHB unsupported Copying a Spell into the Book
  d659d0822d4846dfc2cb613d XPHB unsupported Copying the Book
154af352c7e18351d2dc5ab0 XPHB unsupported Wizard L2 / Scholar
f17532fe0377e9d35bf145a8 XPHB unsupported Wizard L3 / Wizard Subclass
fac707e3544ebe205f8858cb XPHB partial Wizard L4 / Ability Score Improvement
834f7f6d1cd20fad6d490bfc XPHB unsupported Wizard L5 / Memorize Spell
375b2df56fdc04263ed110d7 XPHB unsupported Wizard L6 / Subclass Feature
f7cd4d99b6d94c7cdb981a19 XPHB partial Wizard L8 / Ability Score Improvement
483db1f4d156447e61fcea22 XPHB unsupported Wizard L10 / Subclass Feature
9e0764ede7db07df89c0e5cf XPHB partial Wizard L12 / Ability Score Improvement
ae3c39fa7f7aa9a9de1ad6ce XPHB unsupported Wizard L14 / Subclass Feature
797e33958fcb6f616cb5ec4f XPHB partial Wizard L16 / Ability Score Improvement
3b25eeb953fed366f0c0d493 XPHB partial Wizard L18 / Spell Mastery
e9e1ab01b2ae4e67a1482443 XPHB partial Wizard L19 / Epic Boon
68e9f764ab645de1a8391baf XPHB partial Wizard L20 / Signature Spells
~~~~

### subclassFeatures

~~~~text
2519afadcacad9d1f0de6142 EFA unsupported Artificer Alchemist L3 / Alchemist
  e2072ad6b3f4aa06897cdbd5 EFA unsupported Tools of the Trade
  6497e9d55b64202eb4b77cd9 EFA unsupported Tool Proficiency
  72e9ee7d79edccfd236b2983 EFA unsupported Potion Crafting
  41da6d7b780ad3aca1a70f97 EFA unsupported Alchemist Spells
  597b7e902c9dd59a42cbdd2a EFA unsupported Experimental Elixir
  b5a2227d6b61caac24427482 EFA unsupported Drinking an Elixir
  9f56d941f97a59e0e96bd9d9 EFA unsupported Creating Additional Elixirs
4ec27b820120bab79cd88042 EFA unsupported Artificer Alchemist L3 / Alchemist Spells
c863eaf5999425ffc12558ef EFA unsupported Artificer Alchemist L3 / Experimental Elixir
  9a9ce2edf09783b666e63cd0 EFA unsupported Drinking an Elixir
  301214bf847ead7c7e0754b7 EFA unsupported Creating Additional Elixirs
da4748452ab5748bf326ecb6 EFA unsupported Artificer Alchemist L3 / Tools of the Trade
  9afe86ec1bfae09860f0ae0f EFA unsupported Tool Proficiency
  c6bb5a3d056d11431554fa1b EFA unsupported Potion Crafting
ca19caca832030ad3c5909e9 EFA unsupported Artificer Alchemist L5 / Alchemical Savant
8ca60bde1987f4fc630e4536 EFA unsupported Artificer Alchemist L9 / Restorative Reagents
0b5bede0cb631b882cc2da7b EFA unsupported Artificer Alchemist L15 / Chemical Mastery
  ee0c8868b8bdbe671f4c6947 EFA unsupported Alchemical Eruption
  4e2911a92d2ed0c48301bcd4 EFA unsupported Chemical Resistance
  fb3d6ee352761b0052b77e86 EFA unsupported Conjured Cauldron
af8b3dbec619369d52e9a2d6 EFA unsupported Artificer Armorer L3 / Arcane Armor
  5ec9c3902c162cdab166458a EFA unsupported No Strength Requirement
  4489b9be1cb5d1c09acfdc51 EFA unsupported Quick Don and Doff
  ce3cabc1b2404b85cae2e512 EFA unsupported Spellcasting Focus
253b39d567a565b452208b6b EFA unsupported Artificer Armorer L3 / Armor Model
  60b120b007a76a83b333edb1 EFA unsupported Dreadnaught
  206f7e6622e73f557dbcb611 EFA unsupported Force Demolisher
  efc29c1b7f65bce921f441fe EFA unsupported Giant Stature
  666c90d73a2d43df001619bd EFA unsupported Guardian
  14a05a4e53ffbf896e01e715 EFA unsupported Thunder Pulse
  4c19cc51c050870fd8848d6d EFA unsupported Defensive Field
  f2d3ffb2e90df055aa13d31f EFA unsupported Infiltrator
  942d65d3fd553c7f77ead5e0 EFA unsupported Lightning Launcher
  e49f2e854ec4dd8edd6eab58 EFA unsupported Powered Steps
  84d9488a261d4765de0e4c4c EFA unsupported Dampening Field
f52e7b8381ac8781d33d4df3 EFA unsupported Artificer Armorer L3 / Armorer
  a8d90d4a74a5e7d9560ad636 EFA unsupported Tools of the Trade
  8f30cce3600e6272428012d4 EFA unsupported Armor Training
  5d1453b0a0c9f239dbfec474 EFA unsupported Tool Proficiency
  52083a7329274ef7d7d23e22 EFA unsupported Armor Crafting
  e1ae5b9326203d2abfe2b667 EFA unsupported Armorer Spells
  8ea6b6f76a9c1fd93934af7b EFA unsupported Arcane Armor
  ed7e27559e0f518cfee45785 EFA unsupported No Strength Requirement
  7739ae6a86ed13d7c1229ade EFA unsupported Quick Don and Doff
  de9cef3114b8d9fdea028f31 EFA unsupported Spellcasting Focus
  97466f6418ce573fba05af3e EFA unsupported Armor Model
  3f59918d0d7799bec76150e3 EFA unsupported Dreadnaught
  46463e2159d224a8f1f21f8c EFA unsupported Force Demolisher
  7d0140506185e49235c4297b EFA unsupported Giant Stature
  9803758171bdc3ad6a09d446 EFA unsupported Guardian
  8e292e50f31644ccb721971e EFA unsupported Thunder Pulse
  141c54d4f92fe83534dae840 EFA unsupported Defensive Field
  2c6487c6b25ca365743d91c8 EFA unsupported Infiltrator
  4c4f172feed36d28dbb7a481 EFA unsupported Lightning Launcher
  bbe9215a85e7850b8ec2dfe3 EFA unsupported Powered Steps
  b557f5e21bee90ab2267181b EFA unsupported Dampening Field
3e00380e561da60cecbaea8d EFA unsupported Artificer Armorer L3 / Armorer Spells
98b47c76b8a69341732ccc2a EFA unsupported Artificer Armorer L3 / Dreadnaught
  0048522d188b337e66a77928 EFA unsupported Force Demolisher
  5f086d4d9c59ec123132808d EFA unsupported Giant Stature
1da35a742ac73639eb5ba95e EFA unsupported Artificer Armorer L3 / Guardian
  dd03555fc109ce2baa1720ff EFA unsupported Thunder Pulse
  9fbce790314228871c605b59 EFA unsupported Defensive Field
e1c99433f3f0ba025fbe2253 EFA unsupported Artificer Armorer L3 / Infiltrator
  b63a6080a35033512de7fe5b EFA unsupported Lightning Launcher
  e69f3900f559bb779a80a44f EFA unsupported Powered Steps
  84d04dacb901541ef0f4770c EFA unsupported Dampening Field
1f499d5d0836eeda8099973f EFA unsupported Artificer Armorer L3 / Tools of the Trade
  d666c68713e03570cd537f9f EFA unsupported Armor Training
  6378d5fe26dcefecc649468b EFA unsupported Tool Proficiency
  657c41e1283a32be31ce3026 EFA unsupported Armor Crafting
0495a941197b6a6844526fd2 EFA situational Artificer Armorer L5 / Extra Attack
0727609249f0b7b6c7c9c7f9 EFA unsupported Artificer Armorer L9 / Improved Armorer
  ef1c00c29bf27fdd67036f06 EFA unsupported Armor Replication
  00cdece7bf7b0bc0ea32cc97 EFA unsupported Improved Arsenal
821711912410b636d1dad86f EFA unsupported Artificer Armorer L15 / Perfected Armor
  aa9c833f684a354b167e550c EFA unsupported Dreadnaught
  a73bcbed435ce1cb92c46d21 EFA unsupported Guardian
  0c5df0d7febdda1a25dbfde1 EFA unsupported Infiltrator
5dd86c252c19481b98a8ebd7 EFA unsupported Artificer Artillerist L3 / Artillerist
  4ff7ca964a054024860aeddd EFA unsupported Tools of the Trade
  73d817444707013aa066bd6d EFA unsupported Ranged Weaponry
  675d3a2260140e3f100442ce EFA unsupported Tool Proficiency
  beac3ed8d0f2626a12412841 EFA unsupported Wand Crafting
  eecbfb02b3b4a43029b2d124 EFA unsupported Artillerist Spells
  a823fa515981e8b70d4b6505 EFA unsupported Eldritch Cannon
bcb4c0475cd5a3c93b7423d8 EFA unsupported Artificer Artillerist L3 / Artillerist Spells
3ba5d22f4fac1cccee9dea63 EFA unsupported Artificer Artillerist L3 / Eldritch Cannon
ce585ad2a6151f10ade9e6a6 EFA unsupported Artificer Artillerist L3 / Tools of the Trade
  9af62c86b41970c5f6bd6319 EFA unsupported Ranged Weaponry
  f636755ee10839e63827cd5d EFA unsupported Tool Proficiency
  9205ef18aeec825b38770422 EFA unsupported Wand Crafting
1ab629e1e66f35537f53ea2f EFA unsupported Artificer Artillerist L5 / Arcane Firearm
6e45738063987f0a065bf088 EFA unsupported Artificer Artillerist L9 / Explosive Cannon
  bc9ea5f0ebc9bb43ef4b9888 EFA unsupported Detonate
  b0e55065f5071090c6bdcbb7 EFA unsupported Firepower
effb2b11a09d0bdc48a5cb8d EFA unsupported Artificer Artillerist L15 / Fortified Position
  41b49b9d97c578c1a12e3428 EFA unsupported Double Firepower
  9e8ea42e792ce71790b5ea9e EFA unsupported Shimmering Field Projection
c9a9a46e0a132b70ccc3e343 EFA unsupported Artificer Battle Smith L3 / Battle Ready
  61ce09710e03bc19e9e70855 EFA unsupported Arcane Empowerment
  12a33ed01e764939aa27613c EFA unsupported Weapon Knowledge
42340e7f9f9c14cc0350ffaa EFA unsupported Artificer Battle Smith L3 / Battle Smith
  22b49433b30e737919f3b25c EFA unsupported Tools of the Trade
  ba51adf9009ae277e6608c27 EFA unsupported Tool Proficiency
  7a9aaddac0d7f52cf04b69d8 EFA unsupported Weapon Crafting
  304e2a1d3fdbdc9f4fb9035d EFA unsupported Battle Smith Spells
  404231b6620b6be41da5fe59 EFA unsupported Battle Ready
  48dca7fae0b3b23f6e77a94c EFA unsupported Arcane Empowerment
  50ac98e7983661b24abb1940 EFA unsupported Weapon Knowledge
  f7fba0481179b2f1df4b6e82 EFA unsupported Steel Defender
  1ab737889f881a091c446be5 EFA unsupported The Defender in Combat
  87ba217ab1ae2815285fc662 EFA unsupported Restoring or Replacing the Defender
60ad9b5494d7980124c94aaf EFA unsupported Artificer Battle Smith L3 / Battle Smith Spells
418d4a434fda57de13dcdc87 EFA unsupported Artificer Battle Smith L3 / Steel Defender
  974800c9bedfa985b68d6f2a EFA unsupported The Defender in Combat
  0228f64b52bfc5aa3ceea051 EFA unsupported Restoring or Replacing the Defender
e0637f488c5ce73bd6896abe EFA unsupported Artificer Battle Smith L3 / Tools of the Trade
  0720e405cd8af5ae7f8a5685 EFA unsupported Tool Proficiency
  67738ffa235c0eaf96172246 EFA unsupported Weapon Crafting
2c11894bdad9f60a87686940 EFA situational Artificer Battle Smith L5 / Extra Attack
91e9162109788dc103578121 EFA unsupported Artificer Battle Smith L9 / Arcane Jolt
  62a55ecd7383dcc3f4f977cc EFA unsupported Destructive Energy
  25751242159bbfcabd588e60 EFA unsupported Restorative Energy
0a32a843af05c5d73f84d851 EFA unsupported Artificer Battle Smith L15 / Improved Defender
  f70a6cbea3d37dcb66479826 EFA unsupported Improved Jolt
  a29030666fa0f752f9dc7d1b EFA unsupported Improved Deflection
5b759aa9ef2fb4b71e51a366 EFA unsupported Artificer Cartographer L3 / Adventurer's Atlas
  db944a04cb9983eba9129afa EFA unsupported Awareness
  0a491b38834a5bb86a2fdc47 EFA unsupported Positioning
d7d5c3f8e65c218509955ef3 EFA unsupported Artificer Cartographer L3 / Cartographer
  09a35631f07a5b67e7d7bbcb EFA unsupported Tools of the Trade
  b7ee47e35e7b0b940009da96 EFA unsupported Tool Proficiency
  f11bfbae1291be89916e0b57 EFA unsupported Scroll Crafting
  1b717824c6564fc09a4dc8bf EFA unsupported Cartographer Spells
  4f5795e480eea8e0b1a25257 EFA unsupported Adventurer's Atlas
  965baf26c8385845734e3b21 EFA unsupported Awareness
  b972a9e99523c77deae91924 EFA unsupported Positioning
  1ae8a5cc82c170c5ee31dba3 EFA unsupported Mapping Magic
  572ed82b775a1fd84f97b1d2 EFA unsupported Illuminated Cartography
  b7f32714eb191352c26583b6 EFA unsupported Portal Jump
03a63c5564ee6cd45ab96117 EFA unsupported Artificer Cartographer L3 / Cartographer Spells
c8f4a2c1f34c13b3b5ce4389 EFA unsupported Artificer Cartographer L3 / Mapping Magic
  d166b37770c9dff652fb7b16 EFA unsupported Illuminated Cartography
  518f7803ed1b1571546b4998 EFA unsupported Portal Jump
6981882b56aad17b839e52f3 EFA unsupported Artificer Cartographer L3 / Tools of the Trade
  e8e8b7c91704ddb60200a52e EFA unsupported Tool Proficiency
  811916c464f2f102dda7c63a EFA unsupported Scroll Crafting
c4ec424f53884b504bf7c85a EFA unsupported Artificer Cartographer L5 / Guided Precision
c16aa158ff4b6d97cb231bd0 EFA unsupported Artificer Cartographer L9 / Ingenious Movement
9263593e056de9b2b7594ab6 EFA unsupported Artificer Cartographer L15 / Superior Atlas
  324511d519735dfdd96d9007 EFA unsupported Safe Haven
  8313e3cd1953fd4c5b7153bb EFA unsupported Unerring Path
83539590ccbcf828e9ec7a00 TCE unsupported Artificer Alchemist L3 / Alchemist
  2babb41965993a6b365d5cc8 TCE unsupported Tool Proficiency
  14d9e78457b6dcc292060a68 TCE unsupported Alchemist Spells
  12151ff76fd9b935a9b54d65 TCE unsupported Experimental Elixir
9de0afb25d2dcea54ca93928 TCE unsupported Artificer Alchemist L3 / Alchemist Spells
2c637df1cd47e0cc01650f1d TCE unsupported Artificer Alchemist L3 / Experimental Elixir
a9b4fcdc9ac75a4153a50a45 TCE unsupported Artificer Alchemist L3 / Tool Proficiency
366bad7dc6ff44c0ee30fde8 TCE unsupported Artificer Alchemist L5 / Alchemical Savant
4e2d97ba811a707d9441f449 TCE unsupported Artificer Alchemist L9 / Restorative Reagents
d618b9f93c9b30f9606aaa2f TCE unsupported Artificer Alchemist L15 / Chemical Mastery
2549e7d34b4432c094353d6d TCE unsupported Artificer Armorer L3 / Armorer
  a75095c399a48cb148aa6838 TCE unsupported Tools of the Trade
  7ce267f5b46634f8840e7192 TCE unsupported Armorer Spells
  aeaf0de005a9fd3835f18196 TCE unsupported Arcane Armor
  de541c73337045bf05155097 TCE unsupported Armor Model
  a325171a67d912568bb74fe4 TCE unsupported Guardian
  a7c22a11661b8f206796d8a8 TCE unsupported Thunder Gauntlets
  784fdedd159d8bea875208ef TCE unsupported Defensive Field
  125b58d0c5f36d813c5fa0f6 TCE unsupported Infiltrator
  07faad7d310e173a5a9fec09 TCE unsupported Lightning Launcher
  1e0bc493a7654240f57b0856 TCE unsupported Powered Steps
  3c0724f71803f5a0ccf8b010 TCE unsupported Dampening Field
e1e009c0d53a93b82dff62d6 TCE unsupported Artificer Armorer L3 / Dampening Field
bea2f2583df888b34e719ae7 TCE unsupported Artificer Armorer L3 / Defensive Field
ec21cf947124b3689ac75e8f TCE unsupported Artificer Armorer L3 / Lightning Launcher
f3d857a832bdfdb6aa1cd05a TCE unsupported Artificer Armorer L3 / Powered Steps
e7504ec80483e4f3f39a42b5 TCE unsupported Artificer Armorer L3 / Thunder Gauntlets
cac7b1265d2add739cca7869 TCE unsupported Artificer Armorer L3 / Arcane Armor
2a3e8c84a02d2f5cf144c7f9 TCE unsupported Artificer Armorer L3 / Armor Model
  defcc6cdf3928d8de85f50ae TCE unsupported Guardian
  0ec83762e3868b10887f9e29 TCE unsupported Thunder Gauntlets
  8980597cde0820d7b50d64ca TCE unsupported Defensive Field
  0462f5b3d020165d5eb201e7 TCE unsupported Infiltrator
  e0725f5445f2d063b68f8ff1 TCE unsupported Lightning Launcher
  2ebfca1f365764b27e1b010e TCE unsupported Powered Steps
  172672f132acd2b156fc17b1 TCE unsupported Dampening Field
e7e83cc4d914e0b3e7356eda TCE unsupported Artificer Armorer L3 / Armorer Spells
0869f0bab8829fcad95cb780 TCE unsupported Artificer Armorer L3 / Tools of the Trade
5288a5d36d41fc2c7f891ebd TCE situational Artificer Armorer L5 / Extra Attack
fb49c5e123945cae42e431e9 TCE unsupported Artificer Armorer L9 / Armor Modifications
e00118552da1375cb8c40762 TCE unsupported Artificer Armorer L15 / Guardian
0f0c0fa0381d9791a1f8123f TCE unsupported Artificer Armorer L15 / Infiltrator
df2d1ecdf7453dc19e205c04 TCE unsupported Artificer Armorer L15 / Perfected Armor
  62757fb0239504d0e087603e TCE unsupported Guardian
  5ffb39c003dd2b39e3a66e6a TCE unsupported Infiltrator
d44cacd4bcd38fb098836a9e TCE unsupported Artificer Artillerist L3 / Artillerist
  dbc7d5bcbd7db2eb09bd64da TCE unsupported Tool Proficiency
  b588931b2fdb3f899c7b257e TCE unsupported Artillerist Spells
  983f5bacd3db7e591670fcee TCE unsupported Eldritch Cannon
036bba258b801271d0a2a8e0 TCE unsupported Artificer Artillerist L3 / Artillerist Spells
6e289f4b7ef0198c8b068233 TCE unsupported Artificer Artillerist L3 / Eldritch Cannon
8f3e4c2b10c82d4c6a1a3590 TCE unsupported Artificer Artillerist L3 / Tool Proficiency
5cbd5dd846eb3d715f8219db TCE unsupported Artificer Artillerist L5 / Arcane Firearm
60d4ab3f99e62d96863ae01a TCE unsupported Artificer Artillerist L9 / Explosive Cannon
691168ff0df34d6a57caf552 TCE unsupported Artificer Artillerist L15 / Fortified Position
f1de2b7f9170cb86f783fa5e TCE unsupported Artificer Battle Smith L3 / Battle Smith
  75bc848f6bd9a3794b0b66e8 TCE unsupported Tool Proficiency
  5fc41e0181817c735e7f95ca TCE unsupported Battle Smith Spells
  cedeea4280a811a0abc1efa6 TCE unsupported Battle Ready
  d2a15592ebae510f4dbbba61 TCE unsupported Steel Defender
515186c35dbe4ed3b76980d7 TCE unsupported Artificer Battle Smith L3 / Battle Ready
7a1ec56306e71716c563d130 TCE unsupported Artificer Battle Smith L3 / Battle Smith Spells
bfd8ba9ba069dde2037ac9df TCE unsupported Artificer Battle Smith L3 / Steel Defender
4b9996ff7821caa55f2befc5 TCE unsupported Artificer Battle Smith L3 / Tool Proficiency
1380d2ac78cfbaba6316b59f TCE situational Artificer Battle Smith L5 / Extra Attack
78401c4957416799004d1398 TCE unsupported Artificer Battle Smith L9 / Arcane Jolt
c3ef4ff7bfff4ba9b87b0747 TCE unsupported Artificer Battle Smith L15 / Improved Defender
714002fe3eefe4186638e72c BGG unsupported Barbarian Giant L3 / Giant Power
1a000d75d563ba2ad66d5efb BGG unsupported Barbarian Giant L3 / Giant's Havoc
  d92b8359d55e65c1db08e3ff BGG unsupported Crushing Throw
  8abab046cd01b1c8216378fe BGG unsupported Giant Stature
6952f6b1992d05badd087b1e BGG unsupported Barbarian Giant L3 / Path of the Giant
  43b995503a55fbe16029ba9f BGG unsupported Giant Power
  853619e790e15a3b51f3b864 BGG unsupported Giant's Havoc
  7d823f923335953af54fb4c3 BGG unsupported Crushing Throw
  038a74d305cc5d1d8356b561 BGG unsupported Giant Stature
979622d64e714794cf966c92 BGG unsupported Barbarian Giant L6 / Elemental Cleaver
45bb68ccd1f65ebbe86fbc50 BGG unsupported Barbarian Giant L10 / Mighty Impel
f6846e46aac5c0dd9ec2c817 BGG unsupported Barbarian Giant L14 / Demiurgic Colossus
b0c42c23141808e49e5edb22 PHB unsupported Barbarian Berserker L3 / Path of the Berserker
  4614b1e9524ddc8ac62133b5 PHB situational Frenzy
a2b432a7ffb4c7a72e852753 PHB situational Barbarian Berserker L3 / Frenzy
1f314a3cd2c5805b23ac3f60 PHB situational Barbarian Berserker L6 / Mindless Rage
a6dda7a07f4d51433a6c877b PHB unsupported Barbarian Berserker L10 / Intimidating Presence
3b89bf8f0d437d11cb64cb83 PHB unsupported Barbarian Berserker L14 / Retaliation
057063fe6722e4dd385045f2 PHB unsupported Barbarian Totem Warrior L3 / Bear
cd97927300461d29e784b875 PHB unsupported Barbarian Totem Warrior L3 / Eagle
f071cd164e92b03b7c0d634d SCAG unsupported Barbarian Totem Warrior L3 / Elk
7c58a51529f1cbdbb47059ca PHB unsupported Barbarian Totem Warrior L3 / Path of the Totem Warrior
  43049cf516eb014349b72ff5 PHB unsupported Spirit Seeker
  6dd521f61f07cee60c3d0fa1 PHB choice Totem Spirit
  8bf2eaa0772884e883477932 PHB unsupported Bear
  ba2bd90f1800f5d48d9f0534 PHB unsupported Eagle
  3cd94fb2cd898542927b5249 PHB unsupported Elk
  a72e31fd827c23a1ab6d3a26 PHB unsupported Tiger
  f80fe6ea4f032bb08d9eed8c PHB unsupported Wolf
1e9d00168535c87c051f7512 SCAG unsupported Barbarian Totem Warrior L3 / Tiger
2ed5ca38d7975ca2d747c707 PHB unsupported Barbarian Totem Warrior L3 / Wolf
91531a03fc4af88a7ecdb3a7 PHB unsupported Barbarian Totem Warrior L3 / Spirit Seeker
85b2ba67b18edf76bdd2dfa4 PHB choice Barbarian Totem Warrior L3 / Totem Spirit
  ec3e34fb1d05ce5f099f5785 PHB unsupported Bear
  bfc87fe04cf7ea49ceffb4f5 PHB unsupported Eagle
  f6e1a47fb276b052cd5b0357 PHB unsupported Elk
  111eb233f75ed2207c89b011 PHB unsupported Tiger
  1fddcb1dfa24a61d32838cf9 PHB unsupported Wolf
361e8b05735e4bccfe3a39c0 PHB unsupported Barbarian Totem Warrior L6 / Bear
5bbc89123af09fc94c5eaf59 PHB unsupported Barbarian Totem Warrior L6 / Eagle
e057619538fa2fb0a2be1ad5 SCAG unsupported Barbarian Totem Warrior L6 / Elk
dd9a0dd1f13c91ea9a2506ff SCAG unsupported Barbarian Totem Warrior L6 / Tiger
cda35ce2d303a47d32884744 PHB unsupported Barbarian Totem Warrior L6 / Wolf
2b0893d3ff281517ca50a937 PHB choice Barbarian Totem Warrior L6 / Aspect of the Beast
  ff6d56a2be1dde543c246ff1 PHB unsupported Bear
  372a2f5b22a48b0396311619 PHB unsupported Eagle
  893c29d46ddf531237f47d1a PHB unsupported Elk
  5bcd4dc6e29dd303fbdd5e28 PHB unsupported Tiger
  d044961a67ed9e208fb9d0ff PHB unsupported Wolf
c07512d5864bdcc0abd4994c PHB unsupported Barbarian Totem Warrior L10 / Spirit Walker
88760169ba4a713656f89fc3 PHB unsupported Barbarian Totem Warrior L14 / Bear
794967586b178a240e3f0d5e PHB unsupported Barbarian Totem Warrior L14 / Eagle
30931ed7edb92f9bc0da7fb7 SCAG unsupported Barbarian Totem Warrior L14 / Elk
ba825dfe2dc1f6284c8cc396 SCAG unsupported Barbarian Totem Warrior L14 / Tiger
5fa1de811420ee9aa1a7caaa PHB unsupported Barbarian Totem Warrior L14 / Wolf
382c593da8e11391b3619656 PHB choice Barbarian Totem Warrior L14 / Totemic Attunement
  2be8ab173a8c5587d4ad0c3a PHB unsupported Bear
  f9949bcb01006b3b762a5f67 PHB unsupported Eagle
  d39bfdfd3fc107170831e883 PHB unsupported Elk
  9511e47cbce4e9ea546bb2dd PHB unsupported Tiger
  312101876ce6641e0005a314 PHB unsupported Wolf
30680294bc30254d14068b0a SCAG unsupported Barbarian Battlerager L3 / Path of the Battlerager
  17ee6a2cca2d8eb149a1f379 SCAG unsupported Restriction—Dwarves Only
  0a2e530d1cf73352b9dbeb96 SCAG unsupported Battlerager Armor
87eb0eaad42aca25dc6e089e SCAG unsupported Barbarian Battlerager L3 / Battlerager Armor
abcf048fbfa7814c00cbfe7a SCAG unsupported Barbarian Battlerager L3 / Restriction—Dwarves Only
05bd0cc3298e555e61715e24 SCAG unsupported Barbarian Battlerager L6 / Reckless Abandon
7dc3ce550fa61e957a59c87b SCAG unsupported Barbarian Battlerager L10 / Battlerager Charge
1a225c3bd3cc3240cf7658e0 SCAG unsupported Barbarian Battlerager L14 / Spiked Retribution
f25cf3a299bc3012cb48f504 TCE unsupported Barbarian Beast L3 / Path of the Beast
  83d27ed0e355a06a4e23fe5d TCE unsupported Form of the Beast
  c946c9952f980603e4845102 TCE unsupported Bite
  db951b2fa67f3f86f6469385 TCE unsupported Claws
  d990884179d24e43acf14eb9 TCE unsupported Tail
fdadf5c09d925c148f5136bf TCE unsupported Barbarian Beast L3 / Form of the Beast
  c28e32e7876e42af63b0cf75 TCE unsupported Bite
  9c093061ef5b7e4e3d12df90 TCE unsupported Claws
  f707f4264804c58660c526b4 TCE unsupported Tail
8b9bdbe96c864446eb856ee7 TCE unsupported Barbarian Beast L6 / Bestial Soul
dd4d6f957ad71ec0393acc2d TCE unsupported Barbarian Beast L10 / Infectious Fury
aec62a383fd69c7e20d5e3ae TCE unsupported Barbarian Beast L14 / Call the Hunt
85c84f6f226615a845490e2a TCE unsupported Barbarian Wild Magic L3 / Path of Wild Magic
  42ae7ba047d336752c97767f TCE unsupported Magic Awareness
  dc7113e1da6aa82bcde93cc7 TCE unsupported Wild Surge
1bd71f33096d407aa9ca51b0 TCE unsupported Barbarian Wild Magic L3 / Magic Awareness
b49d0358639f34cd29f7c35a TCE unsupported Barbarian Wild Magic L3 / Wild Surge
9ba74d376597b38e3687c6b0 TCE unsupported Barbarian Wild Magic L6 / Bolstering Magic
c46634941985eda87ef81377 TCE unsupported Barbarian Wild Magic L10 / Unstable Backlash
4f4f38371b6d13fb6a547b58 TCE unsupported Barbarian Wild Magic L14 / Controlled Surge
b7381bdf87455699fa24096f XGE unsupported Barbarian Ancestral Guardian L3 / Path of the Ancestral Guardian
  2f782319b455490f0b047bff XGE unsupported Ancestral Protectors
c216e7bf36615979cd4ba9b3 XGE unsupported Barbarian Ancestral Guardian L3 / Ancestral Protectors
cfd0ddddb5c7107a06146a31 XGE unsupported Barbarian Ancestral Guardian L6 / Spirit Shield
0d262e66b993d634c3b81513 XGE unsupported Barbarian Ancestral Guardian L10 / Consult the Spirits
75974e62427fcd2c75299800 XGE unsupported Barbarian Ancestral Guardian L14 / Vengeful Ancestors
ded2bbdadd388a7e4123e4cb XGE unsupported Barbarian Storm Herald L3 / Desert
8b2d6c65dcf55d8ac6ab0c6f XGE unsupported Barbarian Storm Herald L3 / Path of the Storm Herald
  f51ca248c227ca7d4a167f50 XGE choice Storm Aura
  0c8e176c9241bf0e25ed9912 XGE unsupported Desert
  429762d09964245aec0de028 XGE unsupported Sea
  6bc7692937b0c35f3f859822 XGE unsupported Tundra
893c149ff4c9511c2dbc3d01 XGE unsupported Barbarian Storm Herald L3 / Sea
c82cfcfaeaf0e020baf9bd8e XGE unsupported Barbarian Storm Herald L3 / Tundra
acf96962dff64f1cbbc4f56b XGE choice Barbarian Storm Herald L3 / Storm Aura
  4b90bf24c7da3b0e1d5fee9f XGE unsupported Desert
  243cbbbabee3ed9023b9598b XGE unsupported Sea
  d7408b13356d99c631836b84 XGE unsupported Tundra
a6dee8289e5247a6a8981ef4 XGE unsupported Barbarian Storm Herald L6 / Desert
8274c83460821407f47f2ad0 XGE unsupported Barbarian Storm Herald L6 / Sea
3e474f023a257a121779b95c XGE unsupported Barbarian Storm Herald L6 / Tundra
f73e295d551fa24945599103 XGE choice Barbarian Storm Herald L6 / Storm Soul
  cac5f29f2387aecd6d842524 XGE unsupported Desert
  8ac50d7b390e71c7a63061ec XGE unsupported Sea
  a89725bcee9853850e4cdeef XGE unsupported Tundra
de39756ae8563925ecd626a2 XGE unsupported Barbarian Storm Herald L10 / Shielding Storm
257b3aa14c7f040e7c0ad9ae XGE unsupported Barbarian Storm Herald L14 / Desert
d9215d978e73e392cc92d838 XGE unsupported Barbarian Storm Herald L14 / Sea
346fa8ef9ef2d98e93215c8b XGE unsupported Barbarian Storm Herald L14 / Tundra
d7c94f3705c9f741228fe0c5 XGE choice Barbarian Storm Herald L14 / Raging Storm
  8be7738f8baee39e9d840084 XGE unsupported Desert
  61d99cd29bb4678078b7a64e XGE unsupported Sea
  b9982a9a31e7c3c8f8bec5b9 XGE unsupported Tundra
d539216a239c6ff646615ffd XGE unsupported Barbarian Zealot L3 / Path of the Zealot
  98086686ea9dc6adf3312dfe XGE unsupported Divine Fury
  8f37bc4bb041ddb0320cc9e4 XGE partial Warrior of the Gods
13c69a7770a55185fd7ea28e XGE unsupported Barbarian Zealot L3 / Divine Fury
86e9fa1f45634aadb30f3c3a XGE partial Barbarian Zealot L3 / Warrior of the Gods
65aeeab43f87bafbd99ce4e1 XGE unsupported Barbarian Zealot L6 / Fanatical Focus
cea8cacb44b581b75b70b80a XGE unsupported Barbarian Zealot L10 / Zealous Presence
e9bf323a6fb2234d7bebbe75 XGE unsupported Barbarian Zealot L14 / Rage beyond Death
0c12958ac1640ee941147021 XPHB unsupported Barbarian Berserker L3 / Path of the Berserker
  3a77f6d37f0086b1cb2bd212 XPHB situational Frenzy
e4c804430155ddc85e50bdc0 XPHB situational Barbarian Berserker L3 / Frenzy
e58248bfd7df6b2e4e2494f9 XPHB situational Barbarian Berserker L6 / Mindless Rage
f394490bd6817340b504d3f7 XPHB unsupported Barbarian Berserker L10 / Retaliation
c37c6471681317912d410206 XPHB unsupported Barbarian Berserker L14 / Intimidating Presence
d791a8baed0ac175caaae309 XPHB unsupported Barbarian Wild Heart L3 / Path of the Wild Heart
  5f3443a951d1a68188979032 XPHB unsupported Animal Speaker
  ea6268df36f39e5597a0e055 XPHB unsupported Rage of the Wilds
  ca50b5bb3d114b804c6deed3 XPHB unsupported Bear
  e7f635cc5d144d4fdf9fc403 XPHB unsupported Eagle
  33267df66c04bd79b6b2f528 XPHB unsupported Wolf
835692cab3aec36f06f1d1ca XPHB unsupported Barbarian Wild Heart L3 / Animal Speaker
a6c539425d1defc905246a79 XPHB unsupported Barbarian Wild Heart L3 / Rage of the Wilds
  1ce842b41851a3f93a04cc98 XPHB unsupported Bear
  65cc27ea706c99890cf311d4 XPHB unsupported Eagle
  58aef720a55e0fdf736052ce XPHB unsupported Wolf
4805a72be3de96e344082ce8 XPHB unsupported Barbarian Wild Heart L6 / Aspect of the Wilds
  5dbe8b9e3247480b2c61dd8c XPHB unsupported Owl
  7cd7b74327c9617a49bd372a XPHB unsupported Panther
  db55ab142a86b98d0748a7e1 XPHB unsupported Salmon
c1f41abe2fa81f1563599191 XPHB unsupported Barbarian Wild Heart L10 / Nature Speaker
ee03088bd484ed8c026e03c2 XPHB unsupported Barbarian Wild Heart L14 / Power of the Wilds
  4dc5fd6d81dc5beb760eba2e XPHB unsupported Falcon
  45aaac7cbf811c0222c1aba4 XPHB unsupported Lion
  45c2d8d305c15db3c49dd09c XPHB unsupported Ram
51eb4fad6496d3ff20bf6814 XPHB unsupported Barbarian World Tree L3 / Path of the World Tree
  752d0e7be8860cbc81bf0747 XPHB partial Vitality of the Tree
  c261e1e076dd919e58918ae2 XPHB partial Vitality Surge
  fe4c6fd4b7b401ad4d6909a4 XPHB unsupported Life-Giving Force
7f0b2f9fce49d9ff9018c7ec XPHB partial Barbarian World Tree L3 / Vitality of the Tree
  ab431d2828834e1bd9011fa1 XPHB partial Vitality Surge
  4371e4ef59d10ac23ffe6fa8 XPHB unsupported Life-Giving Force
4d4bbf0eb75a028bb33a9745 XPHB unsupported Barbarian World Tree L6 / Branches of the Tree
7aa683cb99eb84391cb8f379 XPHB unsupported Barbarian World Tree L10 / Battering Roots
1bda14c9e3c6cf2b7a3f086d XPHB unsupported Barbarian World Tree L14 / Travel Along the Tree
54148b9219746a15ebf2d948 XPHB unsupported Barbarian Zealot L3 / Path of the Zealot
  cf17d550e3cde1d631c61177 XPHB unsupported Divine Fury
  c66531341a3e347db4adbe9f XPHB partial Warrior of the Gods
540fb91b9d6ed3ead6f6b8c6 XPHB unsupported Barbarian Zealot L3 / Divine Fury
a4499dcaea26e63996ce5972 XPHB partial Barbarian Zealot L3 / Warrior of the Gods
7da120f27da0c6c518931ab6 XPHB unsupported Barbarian Zealot L6 / Fanatical Focus
0cddc2d251cc08694dcae98e XPHB unsupported Barbarian Zealot L10 / Zealous Presence
199c40faf5d540f0670547a9 XPHB unsupported Barbarian Zealot L14 / Rage of the Gods
  24155f5e94dfd87cf2a1f14d XPHB unsupported Flight
  46f613026e5ca7f30dc1c171 XPHB situational Resistance
  ce44b4c2ed99884d920c4428 XPHB unsupported Revivification
a61c77ffd9dd4bf5e98d2c7a PHB unsupported Bard Lore L3 / College of Lore
  a8eedcc5bb0dd9c174276c58 PHB unsupported Bonus Proficiencies
  d4efdcd86dd834c1984828d5 PHB unsupported Cutting Words
75c6617f03a3bed1e397c830 PHB unsupported Bard Lore L3 / Bonus Proficiencies
ad59690b674ad59298882699 PHB unsupported Bard Lore L3 / Cutting Words
f3cd8fb1933f1f66b5dc0e23 PHB unsupported Bard Lore L6 / Additional Magical Secrets
93f039230adbfc2bdc867fe7 PHB unsupported Bard Lore L14 / Peerless Skill
cabcb074dd4bf32c796176c4 PHB unsupported Bard Valor L3 / College of Valor
  94556c145bcb4032e726387a PHB unsupported Bonus Proficiencies
  32e9f34ab90ab65ec7f6834e PHB unsupported Combat Inspiration
8cc380c8e86d8114258f660a PHB unsupported Bard Valor L3 / Bonus Proficiencies
85a2c850129df38d66eebb2b PHB unsupported Bard Valor L3 / Combat Inspiration
f17d0a9a6263667ddf3ca94c PHB situational Bard Valor L6 / Extra Attack
d73ec54d3a8db63933396b79 PHB unsupported Bard Valor L14 / Battle Magic
49f9e9d8be8eef36679a5fe7 TCE unsupported Bard Creation L3 / College of Creation
  78825813385c8ef285ecfb9a TCE unsupported Mote of Potential
  04de8f464d47336cf7af4682 TCE unsupported Ability Check
  b10eace60f0eeb1d2a3f6d71 TCE unsupported Attack Roll
  89aef6b9cd3fbb79c61c7e67 TCE unsupported Saving Throw
  841128731184f4de13d6ee16 TCE unsupported Performance of Creation
b85774a8d5a24a3b994e1225 TCE unsupported Bard Creation L3 / Mote of Potential
  020a428cd075d854dfa63408 TCE unsupported Ability Check
  ce0a0fec734306996d43a829 TCE unsupported Attack Roll
  f20dd082ed3a3cb553711853 TCE unsupported Saving Throw
f244bc4b94a5aa481193e6c9 TCE unsupported Bard Creation L3 / Performance of Creation
480de42d34687697f9eeab6d TCE unsupported Bard Creation L6 / Animating Performance
fdc018e19275b143d1655d58 TCE unsupported Bard Creation L14 / Creative Crescendo
bf22e86943f8343cf6e0a606 TCE unsupported Bard Eloquence L3 / College of Eloquence
  4ebd575300803e5f5118912d TCE unsupported Silver Tongue
  25e278170beb628308a40c8a TCE unsupported Unsettling Words
b372a71b3d3a94a0b48167c7 TCE unsupported Bard Eloquence L3 / Silver Tongue
4ecc60bf507b0c6f2cd9d997 TCE unsupported Bard Eloquence L3 / Unsettling Words
063a61da26dee39cc535f383 TCE unsupported Bard Eloquence L6 / Unfailing Inspiration
c4c87b5bdf919baae2bd0df1 TCE unsupported Bard Eloquence L6 / Universal Speech
9f9ffb35683b56b23cbfe239 TCE unsupported Bard Eloquence L14 / Infectious Inspiration
36c37356eca9e263e4aefc27 VRGR unsupported Bard Spirits L3 / College of Spirits
  dde877d67a2df3ba1eaf1f0e VRGR unsupported Guiding Whispers
  422e99814c613c8c11f34cd0 VRGR unsupported Spiritual Focus
  70f92c8bd2e4d2ad93625f2d VRGR unsupported Tales from Beyond
4dfd4c7284bfe7ecdeb456ae VRGR unsupported Bard Spirits L3 / Guiding Whispers
ca7868a15b83422433674b6d VRGR unsupported Bard Spirits L3 / Spiritual Focus
2131b1144cee254102f396e9 VRGR unsupported Bard Spirits L3 / Tales from Beyond
cea99d6b4f95f02f394946ef VRGR unsupported Bard Spirits L6 / Spirit Session
c6ddd907e67ad4f9c3326900 VRGR unsupported Bard Spirits L14 / Mystical Connection
  34c1ff92bf72deb3833dc874 VRGR unsupported Spirit Tales
d606e779b7e9c5828209cc88 XGE unsupported Bard Glamour L3 / College of Glamour
  0541eb998ddf2a1793fd5fb5 XGE unsupported Mantle of Inspiration
  f40695f595f73c0c8fa8dc57 XGE unsupported Enthralling Performance
0d4bd27a9eb03c01bf5d6249 XGE unsupported Bard Glamour L3 / Enthralling Performance
619fb52405ba6115b2a02449 XGE unsupported Bard Glamour L3 / Mantle of Inspiration
da287ea6c983864dc947168a XGE unsupported Bard Glamour L6 / Mantle of Majesty
9bdc701d435e290901b17408 XGE unsupported Bard Glamour L14 / Unbreakable Majesty
65d0b4d42eca85fa2de8f4da XGE unsupported Bard Swords L3 / College of Swords
  7b645960f7794773988cccdf XGE unsupported Bonus Proficiencies
  0b45c2f116c1f18fa1c5088b XGE choice Fighting Style
  02956acfb94e7337f8fbfc84 XGE unsupported Dueling
  4093d6786f952681c2881bc3 XGE unsupported Two-Weapon Fighting
  8bc8e631dfba119dd9751098 XGE choice Blade Flourish
  f9660e4665266cb474d9a454 XGE unsupported Defensive Flourish
  98ab99a3a43f962a20398b24 XGE unsupported Slashing Flourish
  5cbd13af58bcd840e00a7089 XGE unsupported Mobile Flourish
5838b97edd921aa773184b08 XGE unsupported Bard Swords L3 / Defensive Flourish
3fc076fe86a6fa43d53711be XGE unsupported Bard Swords L3 / Mobile Flourish
3b78cda7a2496a4e82001c2f XGE unsupported Bard Swords L3 / Slashing Flourish
4be6595895352681c1e86aba XGE choice Bard Swords L3 / Blade Flourish
  7515bf71d56c6e3a3a289203 XGE unsupported Defensive Flourish
  43d69409ba516efc3eb19d6e XGE unsupported Slashing Flourish
  98afca80a50d1ac793d77721 XGE unsupported Mobile Flourish
d86a1f1e3098007f4f20eced XGE unsupported Bard Swords L3 / Bonus Proficiencies
931a5ebdddfab14cc044d54b XGE choice Bard Swords L3 / Fighting Style
  9c7fb0c7a2dde2bd697c17d6 XGE unsupported Dueling
  c5caf5371836c1b5da0a299f XGE unsupported Two-Weapon Fighting
ed00b2ebafbc75ee945dbfda XGE situational Bard Swords L6 / Extra Attack
01ca5cc2c68f41067ab3e9ae XGE unsupported Bard Swords L14 / Master's Flourish
61bcce159dfe8dbcf1b419f5 XGE unsupported Bard Whispers L3 / College of Whispers
  c48ab8b822dbc10a11d0b693 XGE unsupported Psychic Blades
  bbd3656a9c663297491b7215 XGE unsupported Words of Terror
643ad4f48c592fb9c628eea0 XGE unsupported Bard Whispers L3 / Psychic Blades
5d39d518973c3453bcc972be XGE unsupported Bard Whispers L3 / Words of Terror
ff0ee75bbeda107c2fc5e76c XGE unsupported Bard Whispers L6 / Mantle of Whispers
14ffc19a90453d5bad8cb04a XGE unsupported Bard Whispers L14 / Shadow Lore
b28d721076ba74172ba3cba5 FRHoF unsupported Bard Moon L3 / College of the Moon
  0ac011699398d48ee1d685f0 FRHoF unsupported Moon's Inspiration
  9a8a12960a7192ce84c30f08 FRHoF unsupported Inspired Eclipse
  41d9e080c2518aaff26d53a1 FRHoF unsupported Lunar Vitality
  e4c44acb4c8ffac08d7aac6a FRHoF unsupported Primal Lore
127b382ead113215b0364a75 FRHoF unsupported Bard Moon L3 / Moon's Inspiration
  9c37190b578cc4cfc1923fe9 FRHoF unsupported Inspired Eclipse
  a24528d3c8a41007459752a2 FRHoF unsupported Lunar Vitality
e06ba16293c106eaeefcecd5 FRHoF unsupported Bard Moon L3 / Primal Lore
5f9c8964e9b5c357c81d71c1 FRHoF unsupported Bard Moon L6 / Blessing of Moonlight
cb080a1c49b0e61feb7b3f06 FRHoF unsupported Bard Moon L14 / Eventide's Splendor
  9ad42ec54a07e61f5f689d32 FRHoF unsupported Shadow of the New Moon
  cf9db29b6f306239fcfe8350 FRHoF unsupported Vibrance of the Full Moon
b4837579b46712ce38d10d42 XPHB unsupported Bard Dance L3 / College of Dance
  896f22ecc546bbdd756cce84 XPHB unsupported Dazzling Footwork
  9cdf125675b4e2337da0ed51 XPHB unsupported Dance Virtuoso
  8ca5db37f6d45b9a0fa0642f XPHB partial Unarmored Defense
  4499aab5eea5cff7b7fc15f7 XPHB unsupported Agile Strikes
  a2d8c3bcf5b46258ff58281d XPHB unsupported Bardic Damage
f26690fe4fdc57864b8b0981 XPHB unsupported Bard Dance L3 / Agile Strikes
cc8e84f3932239c49334b93d XPHB unsupported Bard Dance L3 / Bardic Damage
d352c8a9f85957075d727eb6 XPHB unsupported Bard Dance L3 / Dance Virtuoso
4e9582e0ee146f711982aeac XPHB unsupported Bard Dance L3 / Dazzling Footwork
  3b5cc1dd8762e096241de94b XPHB unsupported Dance Virtuoso
  aa246d9a55734521e4483d55 XPHB partial Unarmored Defense
  dc44e0385322cb05d1591552 XPHB unsupported Agile Strikes
  9cf863b26f836a4b83f602e8 XPHB unsupported Bardic Damage
ce33e6419c9f6227a5d5870a XPHB partial Bard Dance L3 / Unarmored Defense
cb76705ca4a9ef68fb95ba0f XPHB unsupported Bard Dance L6 / Inspiring Movement
e57a75171bb9adfbb5f55148 XPHB unsupported Bard Dance L6 / Tandem Footwork
1eb500fada5aa6b7dbdec742 XPHB situational Bard Dance L14 / Leading Evasion
98c8c0226927a7aa8f182d0f XPHB unsupported Bard Glamour L3 / College of Glamour
  4e0d01d9757f7a8736cdc7c6 XPHB unsupported Beguiling Magic
  8285f296886b979b8dfb4590 XPHB unsupported Mantle of Inspiration
56aa682c94a8096076fc9d42 XPHB unsupported Bard Glamour L3 / Beguiling Magic
9c5a8e5b5ccdd0c93d63813d XPHB unsupported Bard Glamour L3 / Mantle of Inspiration
9ba4e9826bb4772758dcb214 XPHB unsupported Bard Glamour L6 / Mantle of Majesty
8f714b1f74ba01dd5f083d02 XPHB unsupported Bard Glamour L14 / Unbreakable Majesty
7f19f07f3c4ff22488d94b6a XPHB unsupported Bard Lore L3 / College of Lore
  fe2778c1ab6be4087a85be19 XPHB unsupported Bonus Proficiencies
  ea92a517f1f8b384a2f64816 XPHB unsupported Cutting Words
1bc294697cbb257d84c48705 XPHB unsupported Bard Lore L3 / Bonus Proficiencies
a385c1cb93341d4b261aa38f XPHB unsupported Bard Lore L3 / Cutting Words
65ef6e7b03b14317f1b95283 XPHB unsupported Bard Lore L6 / Magical Discoveries
959e4c15459e4dd0f1d309c8 XPHB unsupported Bard Lore L14 / Peerless Skill
71e7ee035d5187d0acdd175b XPHB unsupported Bard Valor L3 / College of Valor
  21d87704e64a292e9e9c6254 XPHB unsupported Combat Inspiration
  ca48baaf552a62f01d20fcb9 XPHB partial Defense
  0dd9c57db2beeee17949c5e4 XPHB unsupported Offense
  bb32665cc31828865a256b49 XPHB partial Martial Training
15a8171fa46cc3f258a01ec6 XPHB unsupported Bard Valor L3 / Combat Inspiration
  b593dba041fbd774c7e8ba2f XPHB partial Defense
  7757f290ecdc263bd3c9977f XPHB unsupported Offense
e0626d6ddf76b8cf9c0c5597 XPHB partial Bard Valor L3 / Martial Training
e31b6b678dee7eebb098696b XPHB situational Bard Valor L6 / Extra Attack
ad447868b201f691b856ee71 XPHB unsupported Bard Valor L14 / Battle Magic
a6e9204ace9ec65ebd32d948 DMG unsupported Cleric Death L1 / Death Domain
  49818a9643a4d016e5e93a28 DMG unsupported Bonus Proficiency
  c6e7fb789b6e9402d35eae8f DMG unsupported Reaper
d03388f5aec1a5bda82d5bc9 DMG unsupported Cleric Death L1 / Bonus Proficiency
fe44a8894db8750e047482e3 DMG unsupported Cleric Death L1 / Reaper
b66be8856b67e078c7e03fa1 DMG partial Cleric Death L2 / Channel Divinity: Touch of Death
b2a89e36f93fe2c8095c759b DMG unsupported Cleric Death L6 / Inescapable Destruction
0c4c9f61a3ee38f82c8ae06d TCE unsupported Cleric Death L8 / Blessed Strikes
ea30987bcc0b4c0ac5b5194b DMG unsupported Cleric Death L8 / Divine Strike
18a54c9985dbdeaf7b8b7a1b DMG unsupported Cleric Death L17 / Improved Reaper
f5edd1abf56c09a4f8ac2c9a PHB unsupported Cleric Knowledge L1 / Knowledge Domain
  c99b23e9703ec8f59ff9d5ea PHB unsupported Blessings of Knowledge
eb406e1edb453c1b0cbb5595 PHB unsupported Cleric Knowledge L1 / Blessings of Knowledge
57ad335815559c084b57106a PHB partial Cleric Knowledge L2 / Channel Divinity: Knowledge of the Ages
c6114a0994eabd621d17700a PHB partial Cleric Knowledge L6 / Channel Divinity: Read Thoughts
e2d70770f79fa88fd49ec408 TCE unsupported Cleric Knowledge L8 / Blessed Strikes
3ce47c5bf9fb4d360d59edb7 PHB situational Cleric Knowledge L8 / Potent Spellcasting
9bb10c8bc42e17cb6301fbb9 PHB unsupported Cleric Knowledge L17 / Visions of the Past
  4113ef81383a09621713c6ca PHB unsupported Object Reading
  d83f21a80f4ed52b22ad1829 PHB unsupported Area Reading
938f12a1908a00c6a1534433 PHB unsupported Cleric Life L1 / Life Domain
  d67914173e2257fa23b2e3cf PHB unsupported Bonus Proficiency
  5ec0389256035722ca3615ed PHB situational Disciple of Life
d185f2c2f8ada751f5acf2fd PHB unsupported Cleric Life L1 / Bonus Proficiency
89402d83ae8cbfdfccef6213 PHB situational Cleric Life L1 / Disciple of Life
ab7bc9bae2db768c60f99d0d PHB partial Cleric Life L2 / Channel Divinity: Preserve Life
7f83cc09bd0e8fc00d8a69aa PHB situational Cleric Life L6 / Blessed Healer
6dd801d090429e785903f4bb TCE unsupported Cleric Life L8 / Blessed Strikes
c1efb89e3cf046e33ef9b0de PHB unsupported Cleric Life L8 / Divine Strike
8128768fc8019600e81a3ef9 PHB situational Cleric Life L17 / Supreme Healing
2bd014daba9637a563b97df3 PHB unsupported Cleric Light L1 / Light Domain
  9d6451259eebac36683ef7c3 PHB unsupported Bonus Cantrip
  0092c4d4dfb09e5ebae3262d PHB partial Warding Flare
946a33f646dbae95f57f49d6 PHB unsupported Cleric Light L1 / Bonus Cantrip
ba17eda1dbe2728a74969a99 PHB partial Cleric Light L1 / Warding Flare
3e9401b88d1915226f3f5881 PHB partial Cleric Light L2 / Channel Divinity: Radiance of the Dawn
de19ec28275811ec983a6d62 PHB unsupported Cleric Light L6 / Improved Flare
75885dea43f258068315b8ca TCE unsupported Cleric Light L8 / Blessed Strikes
dfee55b27a8481f9c5970fe6 PHB situational Cleric Light L8 / Potent Spellcasting
597d79f1b0c19790eaff3b41 PHB situational Cleric Light L17 / Corona of Light
c55e9eef20d084c2a0c50e4f PHB unsupported Cleric Nature L1 / Nature Domain
  f67599b3f7c7e70b6f1193fe PHB unsupported Acolyte of Nature
  e9f055b68aee73d8bf562aa0 PHB unsupported Bonus Proficiency
6f2b50faea7d858cb3c84d85 PHB unsupported Cleric Nature L1 / Acolyte of Nature
fb289a70bd456d5153bf48f4 PHB unsupported Cleric Nature L1 / Bonus Proficiency
588c53795c3608a33672c233 PHB partial Cleric Nature L2 / Channel Divinity: Charm Animals and Plants
1775db2a9218706cd9fd4550 PHB unsupported Cleric Nature L6 / Dampen Elements
c148c0f23a5df26c4123f95e TCE unsupported Cleric Nature L8 / Blessed Strikes
889daefc4a93ed7557da0834 PHB unsupported Cleric Nature L8 / Divine Strike
a0c5ea4701cd9422f225f9a7 PHB unsupported Cleric Nature L17 / Master of Nature
8445d62ea3b35feb1fe7a13d PHB unsupported Cleric Tempest L1 / Tempest Domain
  e7fb0c77ecfe9c1be5309dae PHB unsupported Bonus Proficiencies
  0309da6d758bfb2a633bd94d PHB unsupported Wrath of the Storm
c55ae47a4c5d283b838ee2bc PHB unsupported Cleric Tempest L1 / Bonus Proficiencies
7948998d69532af15cbb4425 PHB unsupported Cleric Tempest L1 / Wrath of the Storm
f68241fc736205d9003b5ab6 PHB partial Cleric Tempest L2 / Channel Divinity: Destructive Wrath
b7da3dd1ad6e2d378743e2f5 PHB unsupported Cleric Tempest L6 / Thunderbolt Strike
b0d872c0bba622f20ef87b12 TCE unsupported Cleric Tempest L8 / Blessed Strikes
553979d06e2dcb5adf57f36e PHB unsupported Cleric Tempest L8 / Divine Strike
69b5856d69d0137dd36c59f1 PHB unsupported Cleric Tempest L17 / Stormborn
d97240ce5c992b38d9d95c2d PHB unsupported Cleric Trickery L1 / Trickery Domain
  b26c8adce27d50730c1725f2 PHB unsupported Blessing of the Trickster
44841742f4170024d6405caa PHB unsupported Cleric Trickery L1 / Blessing of the Trickster
cc11aa3e669f7f633789d58c PHB partial Cleric Trickery L2 / Channel Divinity: Invoke Duplicity
d6494fb35e74f1649d28a514 PHB partial Cleric Trickery L6 / Channel Divinity: Cloak of Shadows
b6898efe29e04953489724fe TCE unsupported Cleric Trickery L8 / Blessed Strikes
be326889fa238933e87a1ae5 PHB unsupported Cleric Trickery L8 / Divine Strike
7badf091e0db019d73c802b8 PHB unsupported Cleric Trickery L17 / Improved Duplicity
146164e63479a52b1b129bc8 PHB unsupported Cleric War L1 / War Domain
  5d7ddd4d5a812aa6915bd81e PHB unsupported Bonus Proficiencies
  04e2f554b7791bb8f5f7e68b PHB partial War Priest
36428d42c90917b559b6976a PHB unsupported Cleric War L1 / Bonus Proficiencies
ff003b23274b41ea488d2fa1 PHB partial Cleric War L1 / War Priest
9b402a24d34175508a5c152a PHB partial Cleric War L2 / Channel Divinity: Guided Strike
035d6b4b59fd97b942b49bfe PHB partial Cleric War L6 / Channel Divinity: War God's Blessing
796efaf5b175a46694b0401c TCE unsupported Cleric War L8 / Blessed Strikes
8ef3c98d7c8c47717246fd2f PHB unsupported Cleric War L8 / Divine Strike
54708f053a25f54e8773e90c PHB unsupported Cleric War L17 / Avatar of Battle
6feab650b129eedb6df404ce PSA unsupported Cleric Ambition (PSA) L1 / Ambition Domain (PSA)
  2d989afd68c55924a64daa6b PSA partial Warding Flare
04ab3539a248494884fb8440 PSA partial Cleric Ambition (PSA) L1 / Warding Flare
025f37dfd2b127ecab2d5b4b PSA partial Cleric Ambition (PSA) L2 / Channel Divinity: Invoke Duplicity
6e6d519fb8a91d8e9e281e14 PSA partial Cleric Ambition (PSA) L6 / Channel Divinity: Cloak of Shadows
a75a4c5cc822cfd6565aa710 TCE unsupported Cleric Ambition (PSA) L8 / Blessed Strikes
8054ca0224fd70995dd79d28 PSA situational Cleric Ambition (PSA) L8 / Potent Spellcasting
8f7ba33172f9b6a37f25a818 PSA unsupported Cleric Ambition (PSA) L17 / Improved Duplicity
910bd02bfc043767245badbc PSA unsupported Cleric Knowledge (PSA) L1 / Knowledge Domain (PSA)
  1d7177d59c6ae3dbe02f69af PSA unsupported Knowledge Domain
  bf99221983ed58dcb6258f2f PSA unsupported Blessings of Knowledge
cd3632a3989efa644d06e04a PSA unsupported Cleric Solidarity (PSA) L1 / Solidarity Domain (PSA)
  58be75f8e6710ed64792dbd0 PSA unsupported Bonus Proficiency
  0fcccbcf293a90de2e2ef296 PSA unsupported Solidarity's Action
37f9467d1c0abc07fbab3465 PSA unsupported Cleric Solidarity (PSA) L1 / Bonus Proficiency
16275be756c8f4ca81b1c171 PSA unsupported Cleric Solidarity (PSA) L1 / Solidarity's Action
d5bd6cd64450f545bd2103ff PSA partial Cleric Solidarity (PSA) L2 / Channel Divinity: Preserve Life
37bb90c4742922defea31078 PSA unsupported Cleric Solidarity (PSA) L6 / Oketra's Blessing
01f6757a6178b05dcbcb75b0 TCE unsupported Cleric Solidarity (PSA) L8 / Blessed Strikes
80fecccd9833d73e48b8bec4 PSA unsupported Cleric Solidarity (PSA) L8 / Divine Strike
907d9539e2a22783dc0339d4 PSA situational Cleric Solidarity (PSA) L17 / Supreme Healing
85fa4e91a266268872256fe8 PSA unsupported Cleric Strength (PSA) L1 / Strength Domain (PSA)
  514e85382340cbc989a4d61a PSA unsupported Acolyte of Strength
  f31d2f24bd7b731b23120014 PSA unsupported Bonus Proficiency
3a3f15223f1d7c22828a9433 PSA unsupported Cleric Strength (PSA) L1 / Acolyte of Strength
89391d8f695a3f85ede955e7 PSA unsupported Cleric Strength (PSA) L1 / Bonus Proficiency
8c7accfdb2ebe870a34a8396 PSA partial Cleric Strength (PSA) L2 / Channel Divinity: Feat of Strength
82694ecb410997c640db61ab PSA unsupported Cleric Strength (PSA) L6 / Rhonas's Blessing
8aed073fc1fdd26deb92ff75 TCE unsupported Cleric Strength (PSA) L8 / Blessed Strikes
82d2ebaeba2c918f99592089 PSA unsupported Cleric Strength (PSA) L8 / Divine Strike
489e30afe447181b4da2aca4 PSA unsupported Cleric Strength (PSA) L17 / Avatar of Battle
63c30e7736369d9c8022d942 PSA unsupported Cleric Zeal (PSA) L1 / Zeal Domain (PSA)
  83391a2de59703ae5f37eb50 PSA unsupported Bonus Proficiencies
  5c3573ace17e2c0fbc4b150b PSA unsupported Priest of Zeal
76d307c40154e756d016f092 PSA unsupported Cleric Zeal (PSA) L1 / Bonus Proficiencies
2ed08b4911606f0ea872d6fb PSA unsupported Cleric Zeal (PSA) L1 / Priest of Zeal
96a4852066afe286e1f4c1b9 PSA partial Cleric Zeal (PSA) L2 / Channel Divinity: Consuming Fervor
304f76ec823f83161eb818b5 PSA unsupported Cleric Zeal (PSA) L6 / Resounding Strike
c57603e80d0bf82b9cfa4295 TCE unsupported Cleric Zeal (PSA) L8 / Blessed Strikes
54b25e64798a8915d83d3f1c PSA unsupported Cleric Zeal (PSA) L8 / Divine Strike
973ed10f0f2d39fc855a002c PSA unsupported Cleric Zeal (PSA) L17 / Blaze of Glory
7039942a538a7009353be185 SCAG unsupported Cleric Arcana L1 / Arcana Domain
  49b3fa5c07b722e82cde9ffe SCAG unsupported Arcane Initiate
948ef4ed79743f130d37e0c5 SCAG unsupported Cleric Arcana L1 / Arcane Initiate
c55604e7150dd4f396e8785f SCAG partial Cleric Arcana L2 / Channel Divinity: Arcane Abjuration
290b51a452833527da359251 SCAG unsupported Cleric Arcana L6 / Spell Breaker
872ba385bdef27674f6470a8 TCE unsupported Cleric Arcana L8 / Blessed Strikes
b31608f1a49fba80557cf4fe SCAG situational Cleric Arcana L8 / Potent Spellcasting
54537073ebcb1dd8b9756452 SCAG unsupported Cleric Arcana L17 / Arcane Mastery
cb4042a5f819857040d52248 TCE unsupported Cleric Order L1 / Order Domain
  d83783f25454c5cf46f1c546 TCE unsupported Bonus Proficiencies
  f9d17aa06f676db892ae019f TCE unsupported Voice of Authority
7b9f7ac783631bed27148cde TCE unsupported Cleric Order L1 / Bonus Proficiencies
441bb2a7cdf0351c59eb3965 TCE unsupported Cleric Order L1 / Voice of Authority
115caff2fe0a944859fe9964 TCE partial Cleric Order L2 / Channel Divinity: Order's Demand
7215df65e840d21951fda685 TCE unsupported Cleric Order L6 / Embodiment of the Law
be98d85f740978170748d3b3 TCE unsupported Cleric Order L8 / Blessed Strikes
60e7c8dd53941400de36e15a TCE unsupported Cleric Order L8 / Divine Strike
7310e72957d82bc890db8c06 TCE unsupported Cleric Order L17 / Order's Wrath
403824d86654dea7ff1cb1be TCE unsupported Cleric Peace L1 / Peace Domain
  6ed98752c8fd45595ab7edce TCE unsupported Domain Spells
  a3e4daf2436d504dca1b836b TCE unsupported Implement of Peace
  c346ff0e711eeb5c969f734c TCE unsupported Emboldening Bond
0a34acfbaccdb6b7173ac0f0 TCE unsupported Cleric Peace L1 / Emboldening Bond
aa82011c61e6c242032c39e6 TCE unsupported Cleric Peace L1 / Implement of Peace
f6c5856f60e6a94537257a27 TCE partial Cleric Peace L2 / Channel Divinity: Balm of Peace
16dabc661738444cbfdcb52d TCE unsupported Cleric Peace L6 / Protective Bond
3868473dd219b4fc95ef413c TCE unsupported Cleric Peace L8 / Blessed Strikes
b4a0402e95152002a2299e13 TCE situational Cleric Peace L8 / Potent Spellcasting
3a6887dc29dbd20f76af4b3d TCE unsupported Cleric Peace L17 / Expansive Bond
bcd9f6e8b582d96b5b5c9715 TCE unsupported Cleric Twilight L1 / Twilight Domain
  62f98c14f63e3a6608288cdf TCE unsupported Domain Spells
  e358100a00447872e4ae4d6b TCE unsupported Bonus Proficiencies
  fe3154a70ee46f237b80a784 TCE unsupported Eyes of Night
  d47afcb95a1ca37dda746674 TCE unsupported Vigilant Blessing
3c49ea74705038792beaf5e8 TCE unsupported Cleric Twilight L1 / Bonus Proficiencies
c7260f3b210ac165767ee294 TCE unsupported Cleric Twilight L1 / Eyes of Night
2b6f95cf6a0644b4d1ce3268 TCE unsupported Cleric Twilight L1 / Vigilant Blessing
7050575857f3b9625c82e992 TCE partial Cleric Twilight L2 / Channel Divinity: Twilight Sanctuary
54094d70e6d6a72af196ab95 TCE unsupported Cleric Twilight L6 / Steps of Night
4e6ec1fe786eea3e4d548025 TCE unsupported Cleric Twilight L8 / Blessed Strikes
95a952785b19a42e57969840 TCE unsupported Cleric Twilight L8 / Divine Strike
5fb96cb63c75a8f98f460008 TCE unsupported Cleric Twilight L17 / Twilight Shroud
37b3f3e7bce1a38b233bae30 XGE unsupported Cleric Forge L1 / Forge Domain
  aa480fa20719a37452be22d6 XGE unsupported Bonus Proficiency
  74d5fcc9bede3dd91b35ba4f XGE unsupported Blessing of the Forge
8c534ed609191460ebe807b0 XGE unsupported Cleric Forge L1 / Blessing of the Forge
d04ed36779799d2af843bf99 XGE unsupported Cleric Forge L1 / Bonus Proficiency
612e56e7097198011485534e XGE partial Cleric Forge L2 / Channel Divinity: Artisan's Blessing
043f2936dac6f3f9f48fbc71 XGE unsupported Cleric Forge L6 / Soul of the Forge
5f79f74a759f7b78f5147c43 TCE unsupported Cleric Forge L8 / Blessed Strikes
3f7fdd40539317de26510107 XGE unsupported Cleric Forge L8 / Divine Strike
72be2eb02666c1489b028128 XGE unsupported Cleric Forge L17 / Saint of Forge and Fire
d79b3ec62a3ed1b8e4d0ea89 XGE unsupported Cleric Grave L1 / Grave Domain
  f0e13de599d348f10dffd6bb XGE unsupported Circle of Mortality
  f736dea77ec3c92c07663845 XGE unsupported Eyes of the Grave
2a79625fad7f1b9fc4c9f119 XGE unsupported Cleric Grave L1 / Circle of Mortality
1c3dc102eea5994ac5215a92 XGE unsupported Cleric Grave L1 / Eyes of the Grave
f23fd03effbfa60378cdf5bd XGE partial Cleric Grave L2 / Channel Divinity: Path to the Grave
c351fe81e1877d06668d2482 XGE unsupported Cleric Grave L6 / Sentinel at Death's Door
4baf65d1883c3d02fbf32a66 TCE unsupported Cleric Grave L8 / Blessed Strikes
47996c5a843e15f272a5ca7a XGE situational Cleric Grave L8 / Potent Spellcasting
e93915fed700374dcd641aab XGE unsupported Cleric Grave L17 / Keeper of Souls
b49309aef64cd66bfda0e86c DMG partial Cleric Death L3 / Channel Divinity: Touch of Death
719efc55da2ede13e3bca35b DMG unsupported Cleric Death L3 / Death Domain
  1eb677a451dd95a193f44fe2 DMG unsupported Bonus Proficiency
  ee1feea9730511a9db858a0a DMG unsupported Reaper
2b802207202a8601a96121c5 FRHoF unsupported Cleric Knowledge L3 / Blessings of Knowledge
a510421783f17d4dcb84df1b FRHoF unsupported Cleric Knowledge L3 / Knowledge Domain
  10797451faffabb012bb0795 FRHoF unsupported Blessings of Knowledge
  596cd386b5d7db0ba8b1e564 FRHoF unsupported Knowledge Domain Spells
  e947c85d653fbfba85bd7483 FRHoF partial Mind Magic
9beb05f4d63604b36652b38a FRHoF unsupported Cleric Knowledge L3 / Knowledge Domain Spells
020a4b457141efe60d85a8b8 FRHoF partial Cleric Knowledge L3 / Mind Magic
73f43504fe3884dfc68636c2 FRHoF unsupported Cleric Knowledge L6 / Unfettered Mind
5cb700c1d60dc2373aac763d FRHoF unsupported Cleric Knowledge L17 / Divine Foreknowledge
25ea19ec59f7b42e6c978552 PHB partial Cleric Knowledge L3 / Channel Divinity: Knowledge of the Ages
a150647fde966cc574c340cb PHB unsupported Cleric Knowledge L3 / Knowledge Domain
  432abc0344bdba1e0c2063bd PHB unsupported Blessings of Knowledge
4830bd61f27c2c5ba2239d94 PHB partial Cleric Life L3 / Channel Divinity: Preserve Life
2f4650900784d7c63d79479b PHB unsupported Cleric Life L3 / Life Domain
  c62571a49cd0fc6c46cf534e PHB unsupported Bonus Proficiency
  badd0ed18dd507dc2b3fa6fa PHB situational Disciple of Life
bc130480f69eb41064448024 PHB partial Cleric Light L3 / Channel Divinity: Radiance of the Dawn
8305e7e5cee8e03e5c88dddd PHB unsupported Cleric Light L3 / Light Domain
  366e151533bff51567e32327 PHB unsupported Bonus Cantrip
  9caca3493e65ec278802de9f PHB partial Warding Flare
4d6dc833d3414a1d373a7aff PHB partial Cleric Nature L3 / Channel Divinity: Charm Animals and Plants
056013a64bd1482b5289aaf6 PHB unsupported Cleric Nature L3 / Nature Domain
  a81b627ed855cfa05a3fc781 PHB unsupported Acolyte of Nature
  9b8d330332b2da099c45ad35 PHB unsupported Bonus Proficiency
199b68cd46d130682b666970 PHB partial Cleric Tempest L3 / Channel Divinity: Destructive Wrath
7a7043a75538f0a38eb44f37 PHB unsupported Cleric Tempest L3 / Tempest Domain
  defc7930cabb7c9077164cf2 PHB unsupported Bonus Proficiencies
  68d3b401abafbb9abdbf173c PHB unsupported Wrath of the Storm
568569d2d486e382ac492724 PHB partial Cleric Trickery L3 / Channel Divinity: Invoke Duplicity
a639c375eb807a50f7a17b67 PHB unsupported Cleric Trickery L3 / Trickery Domain
  992fe8dc107b3833c6ab8cd9 PHB unsupported Blessing of the Trickster
e74387e70960f2bc477ab497 PHB partial Cleric War L3 / Channel Divinity: Guided Strike
bb2c8b09b76e9f84716093cc PHB unsupported Cleric War L3 / War Domain
  4e882fb985ff6a9809b3fd1b PHB unsupported Bonus Proficiencies
  9c06693a2e732a66e269ab41 PHB partial War Priest
77d7d0f0cab0d28f7bf62536 PSA unsupported Cleric Ambition (PSA) L3 / Ambition Domain (PSA)
  b5b4312c05b46f6308ce405d PSA partial Warding Flare
d6dadd6f971e69f663f41568 PSA partial Cleric Ambition (PSA) L3 / Channel Divinity: Invoke Duplicity
34a3cbae4a52f569fa168c79 PSA unsupported Cleric Knowledge (PSA) L3 / Knowledge Domain (PSA)
  01d2044546624b0eaa20fd03 PSA unsupported Knowledge Domain
  73b3bf1222ff4d9230d7d0c7 PSA unsupported Blessings of Knowledge
5f38786ccbff203cf24a8227 PSA partial Cleric Solidarity (PSA) L3 / Channel Divinity: Preserve Life
9738174bdeebff673a336717 PSA unsupported Cleric Solidarity (PSA) L3 / Solidarity Domain (PSA)
  89c30bd6a5172debdc98aae0 PSA unsupported Bonus Proficiency
  3faf0522187cda627a9eb5d3 PSA unsupported Solidarity's Action
901bab130928d8e0303a1e12 PSA partial Cleric Strength (PSA) L3 / Channel Divinity: Feat of Strength
8e90fb6111cbb35035050d15 PSA unsupported Cleric Strength (PSA) L3 / Strength Domain (PSA)
  ced903abb988e1195ecfc8e7 PSA unsupported Acolyte of Strength
  1903c9e33129a17e76b0c20f PSA unsupported Bonus Proficiency
9dc3097a481632627f885bc3 PSA partial Cleric Zeal (PSA) L3 / Channel Divinity: Consuming Fervor
d193199690e27f587afbd9ef PSA unsupported Cleric Zeal (PSA) L3 / Zeal Domain (PSA)
  6dad57fbb4c9ce9c464b3b0f PSA unsupported Bonus Proficiencies
  53d39721623e07fd401c1b73 PSA unsupported Priest of Zeal
cd09d1fe249721dd894a982f SCAG unsupported Cleric Arcana L3 / Arcana Domain
  e08affc77d4e7079a726731c SCAG unsupported Arcane Initiate
36910db740f49c029d70ba45 SCAG partial Cleric Arcana L3 / Channel Divinity: Arcane Abjuration
17fc4e869fec1a1058aafe0d TCE partial Cleric Order L3 / Channel Divinity: Order's Demand
0d5739ff6d295f57ca770332 TCE unsupported Cleric Order L3 / Order Domain
  37337948b2912c127b9304d7 TCE unsupported Bonus Proficiencies
  434170cfff522d56cdd51b48 TCE unsupported Voice of Authority
6dc014bfdcbad67c6cff2fbf TCE partial Cleric Peace L3 / Channel Divinity: Balm of Peace
5df515b628469ae52f8e7443 TCE unsupported Cleric Peace L3 / Peace Domain
  b60d29364d355feeb8712ede TCE unsupported Domain Spells
  67b72fb0694a2c49fbae68bc TCE unsupported Implement of Peace
  79bf6235f5ce3541bb2194b7 TCE unsupported Emboldening Bond
2e3c23c074b1f7a0afdbb704 TCE partial Cleric Twilight L3 / Channel Divinity: Twilight Sanctuary
fbaed1eb6135dfd0e808752f TCE unsupported Cleric Twilight L3 / Twilight Domain
  4010cf54825fdf39ea583740 TCE unsupported Domain Spells
  2b00c1404c8c151749668a22 TCE unsupported Bonus Proficiencies
  4de903b53b545e59c4b76f67 TCE unsupported Eyes of Night
  35e111f7dd6c337acc901df9 TCE unsupported Vigilant Blessing
beb1788b378e9b78843c14b4 XGE partial Cleric Forge L3 / Channel Divinity: Artisan's Blessing
d64596bbce1838d0fe456517 XGE unsupported Cleric Forge L3 / Forge Domain
  6eae1fc90692cc7b03225de7 XGE unsupported Bonus Proficiency
  8e9ffaf7cfba8a0403005876 XGE unsupported Blessing of the Forge
41fee1f0c0e7199f8c367fd3 XGE partial Cleric Grave L3 / Channel Divinity: Path to the Grave
11a2ba5072b118c547e3eefe XGE unsupported Cleric Grave L3 / Grave Domain
  12e892f1512bf345da0f747e XGE unsupported Circle of Mortality
  97ae2a3741ecea4e7621aada XGE unsupported Eyes of the Grave
d6d65ab46a5889439ea365aa XPHB unsupported Cleric Life L3 / Life Domain
  0b1c952bb6c8d0a389b61b4b XPHB unsupported Life Domain Spells
  5b932c7d6670757b47688734 XPHB situational Disciple of Life
  77d22309cd6b583378b1e5ea XPHB partial Preserve Life
e1c8f9acc52883970bd8b66b XPHB situational Cleric Life L3 / Disciple of Life
c18fba8edce30c3f05ec9411 XPHB unsupported Cleric Life L3 / Life Domain Spells
d0bffe13106e9ef1b9647485 XPHB partial Cleric Life L3 / Preserve Life
294d58c9c2365642e9100d00 XPHB situational Cleric Life L6 / Blessed Healer
33218989fe0cc305244cb2d9 XPHB situational Cleric Life L17 / Supreme Healing
029c4962d48ba8868a59a738 XPHB unsupported Cleric Light L3 / Light Domain
  36fe7f674756eb29b709ec3d XPHB unsupported Light Domain Spells
  a7fb370312adcb63914cc660 XPHB partial Radiance of the Dawn
  772cfed87b8c1a19548447ee XPHB partial Warding Flare
068c481a2b647cbdb8c39f4a XPHB unsupported Cleric Light L3 / Light Domain Spells
c4a75845e9d381b36abbb57b XPHB partial Cleric Light L3 / Radiance of the Dawn
7015cf6523e3612db8534eff XPHB partial Cleric Light L3 / Warding Flare
f484986d35b79a046749dd51 XPHB unsupported Cleric Light L6 / Improved Warding Flare
fa47b8d7b71af935bdb1262d XPHB situational Cleric Light L17 / Corona of Light
d887e0e18850df0e8776f262 XPHB unsupported Cleric Trickery L3 / Trickery Domain
  3434a9502c1ac214667e1434 XPHB unsupported Trickery Domain Spells
  ce2cbdac0df65e5bacaa04f7 XPHB unsupported Blessing of the Trickster
  aad875849eb3e72140d899ba XPHB partial Invoke Duplicity
  f05e2cb7c9ba744bfea8c5dc XPHB unsupported Cast Spells
  8fb7454eeaad974bc7693b80 XPHB unsupported Distract
  fc4d11ea9d02b4643f0f7d81 XPHB unsupported Move
267efe6ece2b6b2a4c77dc17 XPHB unsupported Cleric Trickery L3 / Blessing of the Trickster
9db23455aff2f848586f1cfb XPHB partial Cleric Trickery L3 / Invoke Duplicity
  d14a4c894010cf6fb9311f89 XPHB unsupported Cast Spells
  d4b7ede31f18420543dae0dd XPHB unsupported Distract
  06d8dcd7b1bac75b48caabeb XPHB unsupported Move
3c64c72c5025247801e03eab XPHB unsupported Cleric Trickery L3 / Trickery Domain Spells
ce785708640fac0c1d3981d7 XPHB unsupported Cleric Trickery L6 / Trickster's Transposition
ec2224350c97a35be48d976d XPHB unsupported Cleric Trickery L17 / Improved Duplicity
  00e482a7fb71a050b30dcf3c XPHB unsupported Shared Distraction
  4671a000d33d0e9bec81ad07 XPHB unsupported Healing Illusion
5165daf68fe0f9ef2bac5c9e XPHB unsupported Cleric War L3 / War Domain
  03c8d9965fb9531c93743edf XPHB unsupported War Domain Spells
  ebc766f8529e971389d4ebb6 XPHB partial War Priest
  665adb8377eda0a6480d64d5 XPHB partial Guided Strike
ad49e3fe94ded175c6578d91 XPHB partial Cleric War L3 / Guided Strike
ba4a98608220efc8c0ba1ea3 XPHB unsupported Cleric War L3 / War Domain Spells
b94dc69404fc83c8f3fed43d XPHB partial Cleric War L3 / War Priest
2e9289114b2f47a787fe1be5 XPHB partial Cleric War L6 / War God's Blessing
7eb6408dfae3c11b941268c5 XPHB unsupported Cleric War L17 / Avatar of Battle
6cc2dba451fabbc10c292ca7 PHB unsupported Druid Land L2 / Circle of the Land
  07defef5d317a449648697bc PHB unsupported Bonus Cantrip
  bf57ad1a5d8fef85d4f98f6f PHB unsupported Natural Recovery
  5767bc4927a73470bc86cd40 PHB unsupported Circle Spells
d8ccc9d89d38cf55ae6a4451 PHB unsupported Druid Land L2 / Bonus Cantrip
90d3b7b7ed5a769598171749 PHB unsupported Druid Land L2 / Circle Spells
aa051bf429174a5932c192ff PHB unsupported Druid Land L2 / Natural Recovery
b7e45a60a8e841e3494905ed PHB unsupported Druid Land L6 / Land's Stride
142638481a491bf6a12a6fde PHB unsupported Druid Land L10 / Nature's Ward
eee294da051eeb32e566f2ad PHB unsupported Druid Land L14 / Nature's Sanctuary
10a6cfdd65c5a7d4ae3c0b32 PHB unsupported Druid Moon L2 / Circle of the Moon
  d26c38e0e9455892ca58638e PHB unsupported Combat Wild Shape
  3d3fb4dd661c58c55ca13429 PHB situational Circle Forms
2b2a3688975b26be02ae51a6 PHB situational Druid Moon L2 / Circle Forms
62116c8ed9dda0301a3c2c85 PHB unsupported Druid Moon L2 / Combat Wild Shape
68b8ff9cbe15e4663c32121b PHB unsupported Druid Moon L6 / Primal Strike
159a57f47f9864ae03b1179d PHB partial Druid Moon L10 / Elemental Wild Shape
66a8887d8e2044d206a1fdf6 PHB unsupported Druid Moon L14 / Thousand Forms
38d48f9210d0c28129727e7a TCE unsupported Druid Spores L2 / Circle of Spores
  5b6197d8e4b1191770798b12 TCE unsupported Circle Spells
  8c2ce3857934b055e849e67d TCE unsupported Halo of Spores
  09e77c3691adc6c766869352 TCE partial Symbiotic Entity
a47c9deb100e8c5db2e0689b TCE unsupported Druid Spores L2 / Circle Spells
0ac14773199a20f97c58cf9c TCE unsupported Druid Spores L2 / Halo of Spores
059f033776fa1681bc2f1d8d TCE partial Druid Spores L2 / Symbiotic Entity
29fda3e20102f35290b38284 TCE unsupported Druid Spores L6 / Fungal Infestation
23ca1bac9d03405acb09e5ec TCE unsupported Druid Spores L10 / Spreading Spores
c25fe4d8e0652865e7a9d047 TCE unsupported Druid Spores L14 / Fungal Body
4253d22493b0fe55631ef708 TCE unsupported Druid Stars L2 / Circle of Stars
  dc349d849f3f3d62b282192c TCE partial Star Map
  95f5747be87abb2f6c723ead TCE partial Starry Form
  dd2306b875ce0c4e15f3f9f3 TCE unsupported Archer
  4e2e4ef0ef63f7e4ab3d225c TCE unsupported Chalice
  7941f744d14397ddfc7d6192 TCE unsupported Dragon
13664d0c768bef173db93203 TCE partial Druid Stars L2 / Star Map
4cf2eb904adae529efe39be8 TCE partial Druid Stars L2 / Starry Form
  7f2cff9210c11ed4a9f8cada TCE unsupported Archer
  63fb51229a1ce78da4c8ec27 TCE unsupported Chalice
  0903a37253b3648e213b2d4d TCE unsupported Dragon
eb91f0ccadb1bb24926b9707 TCE unsupported Druid Stars L2 / Archer
85e6533e2a984d4c8dd9e1c1 TCE unsupported Druid Stars L2 / Chalice
6207d9bc06baba0b517af746 TCE unsupported Druid Stars L2 / Dragon
747c2efcb88b138ac443b7a8 TCE partial Druid Stars L6 / Cosmic Omen
  5e785d474d7da97d05b14cb1 TCE unsupported Weal (even)
  29cceb947f7070f0528fa4bc TCE unsupported Woe (odd)
cd69e60fbcd4896454adcf71 TCE unsupported Druid Stars L10 / Twinkling Constellations
2afd9e7392fd8cf9d9f191a7 TCE unsupported Druid Stars L14 / Full of Stars
bf03d494ce04177d46e49bd2 TCE unsupported Druid Wildfire L2 / Circle of Wildfire
  203c6920ad22ca9e0915dc8b TCE unsupported Circle Spells
  e4170c3cd9fb2e9320a60e6b TCE partial Summon Wildfire Spirit
80c58f691a313890b9dd7aa2 TCE unsupported Druid Wildfire L2 / Circle Spells
23eec2784b85520470fee7f8 TCE partial Druid Wildfire L2 / Summon Wildfire Spirit
7137675853d01c3b816dac41 TCE unsupported Druid Wildfire L6 / Enhanced Bond
dce7c1298cd05d6723719a3e TCE unsupported Druid Wildfire L10 / Cauterizing Flames
7ec502d657b4d855e1d105b6 TCE unsupported Druid Wildfire L14 / Blazing Revival
e199ade3df0e642fcdd0e2da XGE unsupported Druid Dreams L2 / Circle of Dreams
  02f91d09de5d8337a7022592 XGE unsupported Balm of the Summer Court
ca170a80303eab68d2f4952b XGE unsupported Druid Dreams L2 / Balm of the Summer Court
ba30e36d6564100aa25df93c XGE unsupported Druid Dreams L6 / Hearth of Moonlight and Shadow
f231b9ccc16a6575dce4f36f XGE unsupported Druid Dreams L10 / Hidden Paths
0b90a7ce799492c27da36199 XGE unsupported Druid Dreams L14 / Walker in Dreams
12cceccc44f395908b51bf6f XGE unsupported Druid Shepherd L2 / Circle of the Shepherd
  b3611b8b435c84c5899ccf54 XGE unsupported Speech of the Woods
  388ef9df64a2abb95f564916 XGE unsupported Spirit Totem
  79e16f440dde9b4c033f91a2 XGE unsupported Bear Spirit
  92bfefe01d6d74a468cdd6e9 XGE unsupported Hawk Spirit
  22d28ec4c541befe3b1ae414 XGE unsupported Unicorn Spirit
d6019b518364818d052aba93 XGE unsupported Druid Shepherd L2 / Speech of the Woods
5e1b20bc27bfbb5352c3d160 XGE unsupported Druid Shepherd L2 / Spirit Totem
  1b0b05419b7b7e3f1cc26f69 XGE unsupported Bear Spirit
  f2421edeadf2b466bdb4a4d5 XGE unsupported Hawk Spirit
  5106a6cc81872af8f6c3c951 XGE unsupported Unicorn Spirit
d8424322ffe4aec1f754b7b9 XGE unsupported Druid Shepherd L6 / Mighty Summoner
298a540cc7d9c3e86b839ea7 XGE unsupported Druid Shepherd L10 / Guardian Spirit
d15376b0fe5fc1b4e2669ced XGE unsupported Druid Shepherd L14 / Faithful Summons
4a36af453e69de3a0808d86e PHB unsupported Druid Land L3 / Circle of the Land
  59ba0abedf1f2fb4cefa6beb PHB unsupported Bonus Cantrip
  aed1551d05e5edeb746d1260 PHB unsupported Natural Recovery
  159c459d89779e94d3ef4095 PHB unsupported Circle Spells
d23d489a4c20e6994cfa1724 PHB unsupported Druid Moon L3 / Circle of the Moon
  2747921a2178ab646d8cda88 PHB unsupported Combat Wild Shape
  9620392ce144bd15ba100bf8 PHB situational Circle Forms
78a5c799c7c5eca27f9f4e20 TCE unsupported Druid Spores L3 / Circle of Spores
  acf3da42a1f869401ce1385f TCE unsupported Circle Spells
  2d6765188c99e50a10767fca TCE unsupported Halo of Spores
  9f85b57e517e0ff55424153c TCE partial Symbiotic Entity
10b2141714bbb5eef0b8ae31 TCE unsupported Druid Stars L3 / Circle of Stars
  1fff58ac5f5482a121c66af6 TCE partial Star Map
  5d59a28e1917fede2a2e0e23 TCE partial Starry Form
  5f42375d1b0e293c04ea6767 TCE unsupported Archer
  edb6fada60c42013fec1229f TCE unsupported Chalice
  9ef52eefd1f1d4bb34e99edd TCE unsupported Dragon
80e4f7c45c536740a8fc7e43 TCE unsupported Druid Wildfire L3 / Circle of Wildfire
  e1bd0ae17afc45a3299edc72 TCE unsupported Circle Spells
  00b3f09c87ed0465ccd695ea TCE partial Summon Wildfire Spirit
c31f1b8b10902ce573df3ac6 XGE unsupported Druid Dreams L3 / Circle of Dreams
  dc4fbc2b08c5e3c6a3c75a29 XGE unsupported Balm of the Summer Court
36f727ecea70a4d214f1c384 XGE unsupported Druid Shepherd L3 / Circle of the Shepherd
  e30ec48317a5fd59b8486316 XGE unsupported Speech of the Woods
  f31f7a7d76d140bd2cb271b5 XGE unsupported Spirit Totem
  6cdf0f9dcf68eda096ff3404 XGE unsupported Bear Spirit
  c6c4bfe356a5215b6aad0510 XGE unsupported Hawk Spirit
  fd85cc26b0ec37b6fd55c7a8 XGE unsupported Unicorn Spirit
96e3064af004ff312ef39b81 XPHB unsupported Druid Land L3 / Circle of the Land
  b3600489a84175fa6af13d8e XPHB unsupported Circle of the Land Spells
  13e2088985259b7edea9a10e XPHB unsupported Land's Aid
b61deced66ed9cdcbc01b675 XPHB unsupported Druid Land L3 / Circle of the Land Spells
4ed166c7fbc679e17a23ae69 XPHB unsupported Druid Land L3 / Land's Aid
760823baebc1e64d3e094103 XPHB unsupported Druid Land L6 / Natural Recovery
40f4a7898a7b0c354f674160 XPHB unsupported Druid Land L10 / Nature's Ward
b1bb0fbe1fe3cfeb6c2360a1 XPHB unsupported Druid Land L14 / Nature's Sanctuary
a1590c81172b377209cb1aaf XPHB situational Druid Moon L3 / Circle Forms
  45c530b7b08c7e1a8735dc33 XPHB unsupported Challenge Rating
  a29fc7cb27501faaaa1224e2 XPHB unsupported Armor Class
  bbd3cccb97ae39691bf28c2a XPHB unsupported Temporary Hit Points
0540db64c2cc45593778ad15 XPHB unsupported Druid Moon L3 / Circle of the Moon
  f177108c83e0691a7665ea84 XPHB unsupported Circle of the Moon Spells
  cafa7900236ea5053f2a346b XPHB situational Circle Forms
  fe0e96c70b39145566eb7c6b XPHB unsupported Challenge Rating
  3dc37d344092d05cc8dcb7e6 XPHB unsupported Armor Class
  2e52c608b3690e5331e4f34c XPHB unsupported Temporary Hit Points
0bc0015788819679e3967ce4 XPHB unsupported Druid Moon L3 / Circle of the Moon Spells
f0a31b31b25995d5917345c6 XPHB unsupported Druid Moon L6 / Improved Circle Forms
  20134cb4c8c182119712d82a XPHB unsupported Lunar Radiance
  bbfbe759bd9b0e23e4f6cff6 XPHB unsupported Increased Toughness
0dd42881357e1f4bf0335728 XPHB partial Druid Moon L10 / Moonlight Step
21e510b0f8431d58f44f7f3c XPHB unsupported Druid Moon L14 / Lunar Form
  52fed16709f247e6c00d7dde XPHB unsupported Improved Lunar Radiance
  aa5c4a8e57f783a351631ca0 XPHB unsupported Shared Moonlight
7da42bfd9de0a5e655fbed4e XPHB unsupported Druid Sea L3 / Circle of the Sea
  cc1c5350bfa21e17e4b30295 XPHB unsupported Circle of the Sea Spells
  a532eb99c852c5e40636607d XPHB situational Wrath of the Sea
28065f51e731fa9d32e0cd97 XPHB unsupported Druid Sea L3 / Circle of the Sea Spells
f245bb51673a30741f40f222 XPHB situational Druid Sea L3 / Wrath of the Sea
eb2b6b9fa71ee0aff2cfd0fc XPHB unsupported Druid Sea L6 / Aquatic Affinity
f193cdcf419198993e966399 XPHB unsupported Druid Sea L10 / Stormborn
  94091ac82612430eccc1406c XPHB unsupported Flight
  89dbe31cac440ff465b9f3ec XPHB situational Resistance
b87347eab122865da1c1b966 XPHB unsupported Druid Sea L14 / Oceanic Gift
c258ffe380aa7414b31c9947 XPHB unsupported Druid Stars L3 / Circle of the Stars
  fe45a6f65bfef79fa3fc9f46 XPHB partial Star Map
  091715e19afafedb92ab725f XPHB partial Starry Form
  a23c62727a32f36a22222845 XPHB unsupported Archer
  cbcbe1aa2ff0e97ccf3bd224 XPHB unsupported Chalice
  fc908f61e748c8f95d9853e6 XPHB unsupported Dragon
e3a3226971fad906d084cc5f XPHB partial Druid Stars L3 / Star Map
5ac6993f5169a6928d759db7 XPHB partial Druid Stars L3 / Starry Form
  b78ef24c17a38f4af2b7dcce XPHB unsupported Archer
  56d8faeba5b67d2e924b1c6c XPHB unsupported Chalice
  aa3f637bdd6a21cf0390fd29 XPHB unsupported Dragon
535d04752dc20a26286c3456 XPHB unsupported Druid Stars L3 / Archer
1f8581c7f0dfc2188c5d6c1a XPHB unsupported Druid Stars L3 / Chalice
f7100023f16610ee9eca19a2 XPHB unsupported Druid Stars L3 / Dragon
8693aca742770c82b59c4764 XPHB partial Druid Stars L6 / Cosmic Omen
  6af2dbe5a5dd98399ccdc547 XPHB unsupported Weal (even)
  e489f275812e1a01e7d266cb XPHB unsupported Woe (odd)
4ac63b1fb067de71752b99a0 XPHB unsupported Druid Stars L10 / Twinkling Constellations
a5e20a4ff22d51d841c2f17c XPHB unsupported Druid Stars L14 / Full of Stars
c5173a936757ff86fef99ad7 EGW unsupported Fighter Echo Knight L3 / Echo Knight
  1897f0e899de51e030eaae5e EGW unsupported Manifest Echo
  840da0c4f9312478f83fd09a EGW unsupported Unleash Incarnation
9f22ce8ed1cf607220bc7170 EGW unsupported Fighter Echo Knight L3 / Manifest Echo
5eabb264e6ed5d90e2980309 EGW unsupported Fighter Echo Knight L3 / Unleash Incarnation
9747ab0d641b9789fe228063 EGW unsupported Fighter Echo Knight L7 / Echo Avatar
ce443844e696c2eba2383354 EGW unsupported Fighter Echo Knight L10 / Shadow Martyr
d198411f9daeac93d49ebd2c EGW unsupported Fighter Echo Knight L15 / Reclaim Potential
a30a7761cc1503766f75b354 EGW unsupported Fighter Echo Knight L18 / Legion of One
11c76cf834b5477981aa4a9d PHB unsupported Fighter Battle Master L3 / Battle Master
  d9196fa0c0bb5c4d1458ad99 PHB partial Student of War
  b52d173c6990e9a304eac2fc PHB partial Combat Superiority
  2a84488a69d3bdbe183be1f2 PHB unsupported Maneuvers
  a4edcbab4a2562ecb2ab1dd8 PHB unsupported Superiority Dice
  fb659032a3873c13b770bd7b PHB unsupported Saving Throws
  e7a0c05f5686a03698f05ad6 PHB unsupported Maneuver
  ed7048769e078de54fa66440 PHB choice Maneuvers
  2a91e757f17e4cc4ff2d81f3 PHB partial Commander's Strike
  b347da42839e2de343bff1ad PHB partial Disarming Attack
  159702de9d563f1679129119 PHB partial Distracting Strike
  3b5c8165c20d759e2fcb9a9e PHB partial Evasive Footwork
  0aefc6d4563916ed030a9bba PHB partial Feinting Attack
  9f27ad3a4a1f29af94ba9a2e PHB partial Goading Attack
  bb04c365a598f7d9f6ed11f9 PHB partial Lunging Attack
  96045fd4f44e88c1f2d9d3dc PHB partial Maneuvering Attack
  8d94fb35ded194b61387eb92 PHB partial Menacing Attack
  44cc8e3a17a5a9120b3ff03f PHB partial Parry
  90373fc73c3b7a79905fe824 PHB partial Precision Attack
  fbb3f13ef5dac88885cb414d PHB partial Pushing Attack
  e941155128710f108f12d79a PHB partial Rally
  7dc5c003c973896355bbb95f PHB partial Riposte
  843b2bbc9b4738caecc197f9 PHB partial Sweeping Attack
  205c2342d22327209c799134 PHB partial Trip Attack
  05417708770083249cf40cf4 PHB unsupported Maneuver Options
  5c63eb1f99dd12a2e0b5416c PHB partial Ambush
  d359290c512d7ec481750875 PHB partial Bait and Switch
  bc6a2fe66d868e1536c69472 PHB partial Brace
  7f01e4bf1a0f0f9d9e6edfa2 PHB partial Commanding Presence
  fb677b148fa3a94c4ca92830 PHB partial Grappling Strike
  38ab9d42d09c0662192c5430 PHB partial Quick Toss
  e2a3bcc3f5a9a5e58df2c124 PHB partial Tactical Assessment
15609e6d580b90a5625741f0 PHB partial Fighter Battle Master L3 / Combat Superiority
  466b767be73e95458c251d10 PHB unsupported Maneuvers
  6d9406369205b63afb7068e5 PHB unsupported Superiority Dice
  48895881231272af86e6aa4b PHB unsupported Saving Throws
  81672321cc6fbd2fcab037b3 PHB unsupported Maneuver
d7adaca908181ea46ffb28d0 TCE unsupported Fighter Battle Master L3 / Maneuver Options
  6ec8fd2ff92440b299e6deef TCE partial Ambush
  ad6078de435db4e3b798d73c TCE partial Bait and Switch
  c78fc50c7b54bfb1193685d9 TCE partial Brace
  b6b07e2a4eca4526a1a6881d TCE partial Commanding Presence
  b24c2adbbf4cf9eaac1337c8 TCE partial Grappling Strike
  bbc56119e071862ae56ffbd2 TCE partial Quick Toss
  9aba8b474f26707f272c7961 TCE partial Tactical Assessment
b2fec0d0b49f127e86efbc16 PHB choice Fighter Battle Master L3 / Maneuvers
  0277167585d0d20225a28209 PHB partial Commander's Strike
  01fdd0166bab4f199395d39e PHB partial Disarming Attack
  e648c61dce59f615c4133c1c PHB partial Distracting Strike
  ffb224d42af6e01a4991f44c PHB partial Evasive Footwork
  b03e8f90c5e24f958ec258e0 PHB partial Feinting Attack
  4676314835de5dff10001909 PHB partial Goading Attack
  bbe35ad0b070123b786317b8 PHB partial Lunging Attack
  6adc0e89cec419147167a247 PHB partial Maneuvering Attack
  9295cf0048957762117e562d PHB partial Menacing Attack
  079c3aa8eb604a3e801156a3 PHB partial Parry
  22f6428493e55080f04d9090 PHB partial Precision Attack
  87db2789e3f89f42f69ac090 PHB partial Pushing Attack
  ec5c38932530b42414c014e0 PHB partial Rally
  4c98a2a9a6f7f0bcd6c0a9f5 PHB partial Riposte
  9e834188f1f20c050f5e2446 PHB partial Sweeping Attack
  21699af4b7d21ef54d788b65 PHB partial Trip Attack
74cc8d0e58a78b340a28b1da PHB partial Fighter Battle Master L3 / Student of War
59c012287e809c9df64c384e PHB unsupported Fighter Battle Master L7 / Additional Maneuvers
46b9654cbfd751c257abe614 PHB unsupported Fighter Battle Master L7 / Additional Superiority Die
d7cc4a6ac40c0a2c06161a5e PHB unsupported Fighter Battle Master L7 / Know Your Enemy
a58389f9d67670a535ec72fd PHB unsupported Fighter Battle Master L10 / Additional Maneuvers
847dd9df84ab222272672345 PHB unsupported Fighter Battle Master L10 / Improved Combat Superiority (d10)
1222d9339b5ef27cb4418113 PHB unsupported Fighter Battle Master L15 / Additional Maneuvers
f622d91b50efd9ddc9410aba PHB unsupported Fighter Battle Master L15 / Additional Superiority Die
ebc631c7dd9ab6b8210b9968 PHB unsupported Fighter Battle Master L15 / Relentless
d11280334ca97d86eba49930 PHB unsupported Fighter Battle Master L18 / Improved Combat Superiority (d12)
fc82d08a968d6af902f105f5 PHB unsupported Fighter Champion L3 / Champion
  ff9567a2af7812d273134923 PHB situational Improved Critical
8d48d8aa6d52c49f970a360b PHB situational Fighter Champion L3 / Improved Critical
d6d49847e0366c54fd433662 PHB situational Fighter Champion L7 / Remarkable Athlete
e065641d3960c446f5ee538c PHB unsupported Fighter Champion L10 / Additional Fighting Style
7f37a754eb8ebef1c3a29656 PHB situational Fighter Champion L15 / Superior Critical
162ed9c873699aabcee43e32 PHB situational Fighter Champion L18 / Survivor
9c04e741033607ba607601da PHB unsupported Fighter Eldritch Knight L3 / Eldritch Knight
  4039aaaad175f06b195fa8c6 PHB partial Spellcasting
  ae264fa7699694e7a4f6bcaa PHB unsupported Cantrips
  dc58e6fdc487465587db4434 PHB unsupported Spell Slots
  92397d549fa5a8ede1a1a336 PHB unsupported Spells Known of 1st-Level and Higher
  472c7fae901c92f20c35c620 PHB unsupported Spellcasting Ability
  ec65f0ed75d807ae28c46873 PHB unsupported Spell
  113c4a7b2782ea9d953036b5 PHB unsupported Spell
  91923bcd7859ed83014f1b32 PHB unsupported Weapon Bond
ab07a69dc33c188908a4ee7d PHB partial Fighter Eldritch Knight L3 / Spellcasting
  66400c027c753c3c35cd81fe PHB unsupported Cantrips
  f331bb6d86a9aab2d7ba81ed PHB unsupported Spell Slots
  89be5ed06b859f4491ac1024 PHB unsupported Spells Known of 1st-Level and Higher
  900f2d0c966401e51db76edb PHB unsupported Spellcasting Ability
  526a07ba206a5606a957c350 PHB unsupported Spell
  e71e52d7e7cb464fa533984c PHB unsupported Spell
85ed785a5b3aa736d8f6a5d4 PHB unsupported Fighter Eldritch Knight L3 / Weapon Bond
97f4b59fbd7d83648ac20a93 PHB unsupported Fighter Eldritch Knight L7 / War Magic
56ed9483ca817a6f519fc6bc PHB unsupported Fighter Eldritch Knight L10 / Eldritch Strike
b6c7215e9ac60a0287b9d382 PHB unsupported Fighter Eldritch Knight L15 / Arcane Charge
43eeda218878557c50ed5055 PHB unsupported Fighter Eldritch Knight L18 / Improved War Magic
29e9e0ca2cc96e18e6f99ccb SCAG unsupported Fighter Purple Dragon Knight (Banneret) L3 / Purple Dragon Knight (Banneret)
  995adf59f737ee1a630b67fb SCAG unsupported Restriction: Knighthood
  bf749cc2b4b788e2742bd128 SCAG unsupported Rallying Cry
344394b2298d9f97bdc91193 SCAG unsupported Fighter Purple Dragon Knight (Banneret) L3 / Rallying Cry
f370e2a9729418e23fa265ef SCAG unsupported Fighter Purple Dragon Knight (Banneret) L3 / Restriction: Knighthood
3fd19c8ba44929e8d8915b1d SCAG unsupported Fighter Purple Dragon Knight (Banneret) L7 / Royal Envoy
a121fbc800e195adf8f77a32 SCAG unsupported Fighter Purple Dragon Knight (Banneret) L10 / Inspiring Surge
1efec865ae1d5c2591df0d8b SCAG unsupported Fighter Purple Dragon Knight (Banneret) L15 / Bulwark
d57b6a2c9352835e5e9f3ca4 SCAG unsupported Fighter Purple Dragon Knight (Banneret) L18 / Inspiring Surge
8da546272e5652e6bf234df5 TCE partial Fighter Psi Warrior L3 / Protective Field
f503e3fbe25559c180d376a9 TCE unsupported Fighter Psi Warrior L3 / Psi Warrior
  b0f5571399229352673b3ac5 TCE choice Psionic Power
  5baa8ea3d13872b7ed5e2981 TCE partial Protective Field
  ea581e048b16ee3781505f15 TCE partial Psionic Strike
  78d8c94ecc0c3125b1ac6c15 TCE unsupported Telekinetic Movement
d1ebc9992c36219cbb82de3b TCE partial Fighter Psi Warrior L3 / Psionic Strike
fcec317c60d09823409f76b2 TCE unsupported Fighter Psi Warrior L3 / Telekinetic Movement
0e106f16bf38b57279a8e4a6 TCE choice Fighter Psi Warrior L3 / Psionic Power
  f7437769b6951d3245e27978 TCE partial Protective Field
  37d20d41333afd411b1d2b89 TCE partial Psionic Strike
  80096683febdd3757b176879 TCE unsupported Telekinetic Movement
cebd029cccafed96bbeabd53 TCE unsupported Fighter Psi Warrior L7 / Psi-Powered Leap
5ed2e829c84dc79cff81a854 TCE unsupported Fighter Psi Warrior L7 / Telekinetic Thrust
948ef32085a0587341b1a382 TCE choice Fighter Psi Warrior L7 / Telekinetic Adept
  e6a2f31e3bdd224d634b576d TCE unsupported Psi-Powered Leap
  2e35c19445ae1163dfbc6f99 TCE unsupported Telekinetic Thrust
616173f8fc052e0a6969d2be TCE unsupported Fighter Psi Warrior L10 / Guarded Mind
7d1f30617a3bf313763dcfd0 TCE unsupported Fighter Psi Warrior L15 / Bulwark of Force
bd1b88b16ae1a85c06d346c1 TCE unsupported Fighter Psi Warrior L18 / Telekinetic Master
e20470ef7c36cad00f6c4344 TCE unsupported Fighter Rune Knight L3 / Rune Knight
  fca684c062d798b9756fe5bc TCE unsupported Bonus Proficiencies
  a0de535136845dc02866d239 TCE choice Rune Carver
  1d0c1689dc50381e4f479e30 TCE unsupported Cloud Rune
  d10dff68c91ddc3655a8274e TCE unsupported Fire Rune
  7321044ab60e351b359bf9a4 TCE unsupported Frost Rune
  7548b627e7117e7b38824200 TCE unsupported Stone Rune
  2ac57cbbe5009bc6aab73b6f TCE unsupported Hill Rune (7th Level or Higher)
  8f08630a8b17fd076e1257f4 TCE unsupported Storm Rune (7th Level or Higher)
  c701617f48d237a9bf754d67 TCE situational Giant's Might
b75630627caf6949ff8f5942 TCE unsupported Fighter Rune Knight L3 / Bonus Proficiencies
1abf7955615fb0f3be047b3e TCE situational Fighter Rune Knight L3 / Giant's Might
3c721ca58c9f802649198253 TCE choice Fighter Rune Knight L3 / Rune Carver
  fce620ef58a07067c858b1eb TCE unsupported Cloud Rune
  9196bf5a54f3125f10ed5d01 TCE unsupported Fire Rune
  00d6b8eea5bb5db202b18598 TCE unsupported Frost Rune
  7d30a2bfd38826ab04e8e765 TCE unsupported Stone Rune
  7face58677e0580f77521583 TCE unsupported Hill Rune (7th Level or Higher)
  1823385f08e2e089bb2a3302 TCE unsupported Storm Rune (7th Level or Higher)
82e08b80e25f22485bea30da TCE unsupported Fighter Rune Knight L7 / Additional Rune Known
c459edabf4e0b7b9893d3eee TCE unsupported Fighter Rune Knight L7 / Runic Shield
91496a33a8c36f87daf2f2c7 TCE unsupported Fighter Rune Knight L10 / Additional Rune Known
6d87fbc1cd64213c11d568db TCE unsupported Fighter Rune Knight L10 / Great Stature
806f03d58299f681cc163afc TCE unsupported Fighter Rune Knight L15 / Additional Rune Known
a63f3939abd155d64e503877 TCE unsupported Fighter Rune Knight L15 / Master of Runes
a7fb02189612052da3b2a661 TCE unsupported Fighter Rune Knight L18 / Runic Juggernaut
5f203bb2e3fc1bc5b2fcd97a XGE unsupported Fighter Arcane Archer L3 / Arcane Archer
  a7ed6d7d37c5e8b74b5a4279 XGE unsupported Arcane Archer Lore
  10a2878d6a169ee850bf0ab2 XGE partial Arcane Shot
  ec0e5105ad20d9a2d2690bea XGE choice Arcane Shot Options
  77d9dfa0321bdaf66a32b211 XGE partial Arcane Shot
  cc28db3dcc89e520626313e9 XGE partial Banishing Arrow
  64f446938cba9a95304314db XGE partial Beguiling Arrow
  831059cb9636e0f8d43d60fe XGE partial Bursting Arrow
  0800caa793bae1ebbb6b7d4a XGE partial Enfeebling Arrow
  0c5b921f635c39b8cb3d2970 XGE partial Grasping Arrow
  9e12df73e1296fbf58cf98bd XGE partial Piercing Arrow
  c1cbefa097c3922888e64159 XGE partial Seeking Arrow
  16b7db7a1d3fd64bdfa1ceba XGE partial Shadow Arrow
58d904f72a200d8e686b900c XGE unsupported Fighter Arcane Archer L3 / Arcane Archer Lore
ecdc9e1f0ee023e38ebe9d09 XGE partial Fighter Arcane Archer L3 / Arcane Shot
d4c7ec74af0eb921800649e8 XGE choice Fighter Arcane Archer L3 / Arcane Shot Options
  ad45b2479c574346d88ce752 XGE partial Arcane Shot
  d4c1ce1b66d3a99c778a7768 XGE partial Banishing Arrow
  f2da0f70e38910686bcf3ab1 XGE partial Beguiling Arrow
  db001a655bfdbb678cd3086b XGE partial Bursting Arrow
  feaa315e23e499274fda8b52 XGE partial Enfeebling Arrow
  3e0124273059e407095def34 XGE partial Grasping Arrow
  71b63827e9987e1c552e6b8b XGE partial Piercing Arrow
  a1f23bec7ecca1f5cf09fbfb XGE partial Seeking Arrow
  8d02cb9fdebe02963afd816c XGE partial Shadow Arrow
ac2cd9e6b9912752206735c1 XGE unsupported Fighter Arcane Archer L7 / Additional Arcane Shot Option
874562c002ee3152f9d4051b XGE unsupported Fighter Arcane Archer L7 / Curving Shot
1163d1abcabaef54dd7f0581 XGE unsupported Fighter Arcane Archer L7 / Magic Arrow
2d6882fa0a3571fa0db47340 XGE unsupported Fighter Arcane Archer L10 / Additional Arcane Shot Option
49cd5339c278cc719e73ca5e XGE unsupported Fighter Arcane Archer L15 / Additional Arcane Shot Option
1a6c8eb1312c6739913235a4 XGE unsupported Fighter Arcane Archer L15 / Ever-Ready Shot
3a0336bdba9a72a203f45bc8 XGE unsupported Fighter Arcane Archer L18 / Additional Arcane Shot Option
2d6ecdd0c9f37f9301733907 XGE unsupported Fighter Cavalier L3 / Cavalier
  3957c5c1c9dfb52d1fa30a6f XGE unsupported Bonus Proficiency
  bc3cc52c3a9b10804124f898 XGE unsupported Born to the Saddle
  88881fb35d579cbe5a88ef14 XGE unsupported Unwavering Mark
8061ef6d19b600dde6f27122 XGE unsupported Fighter Cavalier L3 / Bonus Proficiency
c16ee7e6008e5e23c07afa18 XGE unsupported Fighter Cavalier L3 / Born to the Saddle
7c47ec9d9698b39682a64d29 XGE unsupported Fighter Cavalier L3 / Unwavering Mark
5ee6246561ae9ef0c9a6d512 XGE unsupported Fighter Cavalier L7 / Warding Maneuver
4ff43e58a14713aea9337790 XGE unsupported Fighter Cavalier L10 / Hold the Line
4a4256737b6d236863d66747 XGE unsupported Fighter Cavalier L15 / Ferocious Charger
752f1ccda26dba600151bd7b XGE unsupported Fighter Cavalier L18 / Vigilant Defender
1ff512015eadb421ff58ade3 XGE unsupported Fighter Samurai L3 / Samurai
  ca7aa8f953ef66c65c26075e XGE unsupported Bonus Proficiency
  0d7a3e4d2f56493f533452c4 XGE unsupported Fighting Spirit
8f878c3554bd95d527587e10 XGE unsupported Fighter Samurai L3 / Bonus Proficiency
0a93e21b81888cc69e102f28 XGE unsupported Fighter Samurai L3 / Fighting Spirit
d18c08055e7e859473ff0ab7 XGE situational Fighter Samurai L7 / Elegant Courtier
407003c4b658dfa088e18467 XGE unsupported Fighter Samurai L10 / Tireless Spirit
0574fb020b97efabcb9f911a XGE unsupported Fighter Samurai L15 / Rapid Strike
37d11e917db1e08911678020 XGE unsupported Fighter Samurai L18 / Strength before Death
d4c8b30022281f11e8105596 FRHoF unsupported Fighter Banneret L3 / Banneret
  b02a63e296c537989bc17b67 FRHoF unsupported Knightly Envoy
  d578b05856152c6009426f5a FRHoF unsupported Comprehension
  fee951174f9ae1b31010090f FRHoF unsupported Polyglot
  0a63ad5969c2d4f8bf5daa30 FRHoF unsupported Well Spoken
  9ad134994fd406ce295e180d FRHoF unsupported Group Recovery
7a1a280cd1c25400a46d3b9d FRHoF unsupported Fighter Banneret L3 / Group Recovery
bb2f43897f45b01d52f5be58 FRHoF unsupported Fighter Banneret L3 / Knightly Envoy
  b94f801f6c6a24a6ad5e2552 FRHoF unsupported Comprehension
  9d9f3ac601c38022db5f0a0f FRHoF unsupported Polyglot
  312d0991818797a6800ce0ff FRHoF unsupported Well Spoken
e5436818261319795c0b5a2d FRHoF unsupported Fighter Banneret L7 / Team Tactics
0d32071fd1de8ae4ff91d8bd FRHoF unsupported Fighter Banneret L10 / Rallying Surge
  48721eb69587b52332a4f323 FRHoF unsupported Attack
  0c5f3fbee4a702aa22d44c45 FRHoF unsupported Move
bc702d1be90910fe96a65f54 FRHoF unsupported Fighter Banneret L15 / Shared Resilience
9a245cdc324a7a27c04c84c3 FRHoF unsupported Fighter Banneret L18 / Inspiring Commander
  282ebba9de4092009b1c6a50 FRHoF unsupported Bolstered Rally
  996ae0aba106abb22d813032 FRHoF unsupported Unshakable Bravery
1cbdc40101ce34f435afdc3e XPHB unsupported Fighter Battle Master L3 / Battle Master
  7ede78f1520e2d6b141e2a8f XPHB partial Combat Superiority
  b48ac474e5ec4370a1aa3584 XPHB unsupported Maneuvers
  4f65a05bc901a488c42c7661 XPHB unsupported Superiority Dice
  bf57dd224ccd9fcb17868e99 XPHB unsupported Saving Throws
  aff962f21b9ee1c25b64ad07 XPHB partial Student of War
  7d0ad3ccff6c2eb5f022d628 XPHB choice Maneuver Options
  ce25fbfb63b824425294a50d XPHB partial Ambush
  3c0244304e1d5d313aefc95c XPHB partial Bait and Switch
  5f6cb082d3d05f7012521292 XPHB partial Commander's Strike
  9fc31b96a09ca54c4def75ca XPHB partial Commanding Presence
  0ba65b4cbd80df672e4d92c0 XPHB partial Disarming Attack
  86fd9aa58b31eb47552e32db XPHB partial Distracting Strike
  e74a6300972ae06029676ed1 XPHB partial Evasive Footwork
  17d63b132d7c5cac79da21a4 XPHB partial Feinting Attack
  762eb8e12b292ef5113e8b63 XPHB partial Goading Attack
  9fef296bd4956ee30f51db10 XPHB partial Lunging Attack
  1012a39bb465ebee27668183 XPHB partial Maneuvering Attack
  25f3887ef7bd1ef6af18651a XPHB partial Menacing Attack
  0f77058827230d1faf47340d XPHB partial Parry
  f59bcf1bc948ce4a44493bf8 XPHB partial Precision Attack
  2f90a523d8a877a45fdd84bd XPHB partial Pushing Attack
  27be82575188388a4d41a4e8 XPHB partial Rally
  ad6c8865a157e1d321dc1ca6 XPHB partial Riposte
  3172d6a2d2993ce0ad2592eb XPHB partial Sweeping Attack
  82d7b26c8663d454435e9e70 XPHB partial Tactical Assessment
  7af3144f1a2a2ed8daad540c XPHB partial Trip Attack
b5870c97f3264009211d676f XPHB partial Fighter Battle Master L3 / Combat Superiority
  f13a10069732f62a4f8a5dd4 XPHB unsupported Maneuvers
  dee623cebd2085b7c841a1fc XPHB unsupported Superiority Dice
  57d4ff2f1c65385e3e132875 XPHB unsupported Saving Throws
14f6713c695d4aad7199b804 XPHB choice Fighter Battle Master L3 / Maneuver Options
  1fc73d8ecc0c5ad5381690f2 XPHB partial Ambush
  1a699b034299928073b33444 XPHB partial Bait and Switch
  a37864350bc579bad9d54f06 XPHB partial Commander's Strike
  3769268dc91f2badf7b07996 XPHB partial Commanding Presence
  fcc118efceaeef4eeb63a73d XPHB partial Disarming Attack
  e92fc99a5a846dc957cb5599 XPHB partial Distracting Strike
  d9cd13626ca9db0b235707c8 XPHB partial Evasive Footwork
  78fedc6b4ecae913aeebd1eb XPHB partial Feinting Attack
  68634a685cb017a6262e93a6 XPHB partial Goading Attack
  9cb6d1682e42349de5f39b20 XPHB partial Lunging Attack
  cbbf0f49f4e1e53196e34c4a XPHB partial Maneuvering Attack
  bc9961574ad4a927a59f74a4 XPHB partial Menacing Attack
  08dad52b99972a20b53be349 XPHB partial Parry
  8a96fc697e7d12fd1c31550e XPHB partial Precision Attack
  947af411cfb3d623edb404be XPHB partial Pushing Attack
  12394ffc5312cd446b1813da XPHB partial Rally
  796bd08b23ad46f371e449ea XPHB partial Riposte
  51e7602da549a5fe7d0ca599 XPHB partial Sweeping Attack
  c4ce72cee121e78aa98a0a8e XPHB partial Tactical Assessment
  669b8be1f7b15948135decfe XPHB partial Trip Attack
2df51d097e225068dc4edadc XPHB partial Fighter Battle Master L3 / Student of War
f74caa69828829d93fc2f0d5 XPHB unsupported Fighter Battle Master L7 / Know Your Enemy
ac2ecc974daf1b2d4c54965a XPHB unsupported Fighter Battle Master L10 / Improved Combat Superiority
f82c37cdfa0be93acce077d4 XPHB unsupported Fighter Battle Master L15 / Relentless
5633051784da3eff89f06f70 XPHB unsupported Fighter Battle Master L18 / Ultimate Combat Superiority
29e72971f14734e9b1550701 XPHB unsupported Fighter Champion L3 / Champion
  bc538f344ede0710b8ffbcdf XPHB situational Improved Critical
  4e6cc983ebd34de9f47054bd XPHB situational Remarkable Athlete
bb704387fc9ea46322495f41 XPHB situational Fighter Champion L3 / Improved Critical
a232f2be96f9176addabc018 XPHB situational Fighter Champion L3 / Remarkable Athlete
e0af2b8b3bd3cd381f242ead XPHB unsupported Fighter Champion L7 / Additional Fighting Style
1447f0e40cdecc859b79e4e1 XPHB unsupported Fighter Champion L10 / Heroic Warrior
3af6d3cdffd00d4e00efefdf XPHB situational Fighter Champion L15 / Superior Critical
56bb3359f712dd9353d983fa XPHB situational Fighter Champion L18 / Survivor
  7d42a16040d53209e3c59bca XPHB unsupported Defy Death
  40f1ce1639eb8ea11d3a3382 XPHB situational Heroic Rally
74d8256122b4b55f7142dc4b XPHB unsupported Fighter Eldritch Knight L3 / Eldritch Knight
  93986697867f478516e55bb4 XPHB partial Spellcasting
  14a6ded29af1ba6280d2cc2e XPHB unsupported Cantrips
  2d32890009ca2e8d8ef257a8 XPHB unsupported Spell Slots
  9b0d767088ff3bb394c4a6a4 XPHB unsupported Prepared Spells of Level 1+
  bf00cb0ae3b0543b25796255 XPHB unsupported Changing your Prepared Spells
  8c2b8debaf1de4598e6b5338 XPHB unsupported Spellcasting Ability
  c5573c94e3c8c299e715c570 XPHB unsupported Spellcasting Focus
  4292635f86b0fafbbf4fc318 XPHB unsupported War Bond
179094515dffee70b4e36ff9 XPHB partial Fighter Eldritch Knight L3 / Spellcasting
  8822680fae30c9df6bb5daf3 XPHB unsupported Cantrips
  eb082f86b7c774fa663ad524 XPHB unsupported Spell Slots
  9a8420ba2e3aa419ce6a85b8 XPHB unsupported Prepared Spells of Level 1+
  f80507b11f5f3ba40ff7d654 XPHB unsupported Changing your Prepared Spells
  4f25b9d6be30f448827be519 XPHB unsupported Spellcasting Ability
  52f8aaf8928cbd0314948ba8 XPHB unsupported Spellcasting Focus
ed73310abdfcc97706720682 XPHB unsupported Fighter Eldritch Knight L3 / War Bond
f8a1fdd0cec5771ff8f7045a XPHB unsupported Fighter Eldritch Knight L7 / War Magic
eaef43243a5193c3fd299623 XPHB unsupported Fighter Eldritch Knight L10 / Eldritch Strike
dd39a19f096dcf74ca750436 XPHB unsupported Fighter Eldritch Knight L15 / Arcane Charge
c112834a24e877b146cedefd XPHB unsupported Fighter Eldritch Knight L18 / Improved War Magic
d5aac609b37d9c9a838db6da XPHB unsupported Fighter Psi Warrior L3 / Psi Warrior
  9b17bb138f7d29a23141d11b XPHB partial Psionic Power
  8e94a3a4fd989455bf1bea39 XPHB partial Protective Field
  25b3696a8ce1960c0aae071a XPHB partial Psionic Strike
  8f0724ac5c24431150058d59 XPHB partial Telekinetic Movement
7ebf1fe80f5567bfd7304d5e XPHB partial Fighter Psi Warrior L3 / Psionic Power
  5cf3d8249453d03852f9b9d8 XPHB partial Protective Field
  f3f247dba5dd88a3fb3fa044 XPHB partial Psionic Strike
  ad536ac17f99ae98160be01d XPHB partial Telekinetic Movement
04a81ea2e527b52c0c139867 XPHB partial Fighter Psi Warrior L3 / Protective Field
212d0158766fd77057309ee6 XPHB partial Fighter Psi Warrior L3 / Psionic Strike
04e2eb3537773d05d7af8d25 XPHB partial Fighter Psi Warrior L3 / Telekinetic Movement
f79bb526d6033cdb1956490a XPHB partial Fighter Psi Warrior L7 / Psi-Powered Leap
4a0f5a22424f3217c8d4e011 XPHB unsupported Fighter Psi Warrior L7 / Telekinetic Adept
  209f5a81a435857ec1d1693f XPHB partial Psi-Powered Leap
  374ba0aeee92e09a340c0a62 XPHB unsupported Telekinetic Thrust
70fbbe62553a266e98b26f1d XPHB unsupported Fighter Psi Warrior L7 / Telekinetic Thrust
29f63dd6abe437e415decb86 XPHB partial Fighter Psi Warrior L10 / Guarded Mind
fd3ab0ac34130dc328f1749d XPHB partial Fighter Psi Warrior L15 / Bulwark of Force
561a0dcd5370e5bbfe0d8dfc XPHB partial Fighter Psi Warrior L18 / Telekinetic Master
679aa6186f6fee247a0e767f FTD unsupported Monk Ascendant Dragon L3 / Way of the Ascendant Dragon
  0ddba2321b3e7c892ff3e15b FTD unsupported Draconic Disciple
  0a0683b797af34444e306155 FTD unsupported Draconic Presence
  93f5d0e65c117be1e2c56fd3 FTD unsupported Draconic Strike
  70dd3d0558fdbf4a9337b5b4 FTD unsupported Tongue of Dragons
  288150e63eb16535ed519742 FTD unsupported Breath of the Dragon
cf54f2528d40551aeaa35856 FTD unsupported Monk Ascendant Dragon L3 / Breath of the Dragon
6dcca87f12ea0dede27c0b04 FTD unsupported Monk Ascendant Dragon L3 / Draconic Disciple
  41dba10bae14a75be0901f7f FTD unsupported Draconic Presence
  fbbccbac83729cc688b0cf71 FTD unsupported Draconic Strike
  f74036ce6049ed4df1408257 FTD unsupported Tongue of Dragons
2502cf4a6b94961d2b6a2086 FTD unsupported Monk Ascendant Dragon L6 / Wings Unfurled
7667dd0bf1825e80bb3a4e8a FTD unsupported Monk Ascendant Dragon L11 / Aspect of the Wyrm
  2f99b39d5f5e0aca30fb978c FTD unsupported Frightful Presence
  45d67469a2c0178a7dc38151 FTD situational Resistance
aad3693ac5907ca6b0a31d0d FTD unsupported Monk Ascendant Dragon L17 / Ascendant Aspect
  80dd6b21c8aedd9d71501c92 FTD unsupported Augment Breath
  c5643a23349c5ad539d4700e FTD unsupported Blindsight
  8b66897a5f39e8e046b21cec FTD unsupported Explosive Fury
0eb3e91382187fa4882d1c3d PHB unsupported Monk Four Elements L3 / Way of the Four Elements
  a3d47c0b42db4aae83d34e27 PHB unsupported Disciple of the Elements
  e6eb50514c01b9d568d3fdc6 PHB unsupported Casting Elemental Spells
  d8d00a72bd43e1b69ddb0ede PHB choice Elemental Disciplines
  1d47d63d70d4307b5967494c PHB partial Breath of Winter (17th Level Required)
  1729cd87ff9fa41c6b77c48b PHB partial Clench of the North Wind (6th Level Required)
  a0270803b7138e0a0e07ca4f PHB unsupported Elemental Attunement
  81e0aea2ad1fa88d67c0e522 PHB partial Eternal Mountain Defense (17th Level Required)
  fd0403551623aa12acb54c42 PHB unsupported Fangs of the Fire Snake
  7443f9e4473269165cb22795 PHB partial Fist of Four Thunders
  197bd5f8caeed4f4db105b35 PHB unsupported Unbroken Air
  41e28fc1d8b3dfe99618afe1 PHB partial Flames of the Phoenix (11th Level Required)
  a7b3952f9c2115fab028f305 PHB partial Gong of the Summit (6th Level Required)
  e8d38bade9a6026f53d3735f PHB partial Mist Stance (11th Level Required)
  0103a13c5fd6a7ca84e5da73 PHB partial Ride the Wind (11th Level Required)
  a3e320888d6d2796b9afb59a PHB partial River of Hungry Flame (17th Level Required)
  0da881124b728f3df96b03dc PHB partial Rush of the Gale Spirits
  a9c7be4349223da6cc29bdbf PHB unsupported Shape the Flowing River
  289c29d941e1cd4e4cfee9c1 PHB partial Sweeping Cinder Strike
  4d4a651cfb39826524be8410 PHB unsupported Water Whip
  aa4427edf4f2d3d7e8290ca2 PHB partial Wave of Rolling Earth (17th Level Required)
caa6ebadeb773f4e2aabee2f PHB unsupported Monk Four Elements L3 / Disciple of the Elements
  81f3d69465732f532acb4cd7 PHB unsupported Casting Elemental Spells
c3e7bbae5518b9644aeecbac PHB choice Monk Four Elements L3 / Elemental Disciplines
  d37f59f722987bf13e5fd8c7 PHB partial Breath of Winter (17th Level Required)
  082de92c45c1255e8de2554b PHB partial Clench of the North Wind (6th Level Required)
  1e50ecaf4711fc3f0844b87d PHB unsupported Elemental Attunement
  a68039955830c03576f8a1e0 PHB partial Eternal Mountain Defense (17th Level Required)
  81026df009cc78c37c791a80 PHB unsupported Fangs of the Fire Snake
  fe5319e55e65816a14437056 PHB partial Fist of Four Thunders
  10dbe2afba0b1164ef87f6c9 PHB unsupported Unbroken Air
  55b3d899946c4ad5bb96890b PHB partial Flames of the Phoenix (11th Level Required)
  127527eec46b15547cfeb349 PHB partial Gong of the Summit (6th Level Required)
  0df31a9fae7adc95061a30e3 PHB partial Mist Stance (11th Level Required)
  bff0c6789cdc7fc61dc25b1f PHB partial Ride the Wind (11th Level Required)
  50964c0222bea015e8fa763b PHB partial River of Hungry Flame (17th Level Required)
  1bd77c38f80f7f6b3be6aae9 PHB partial Rush of the Gale Spirits
  3987e143406e119a0c2cfadb PHB unsupported Shape the Flowing River
  b1a86a578597220f19cdf2d8 PHB partial Sweeping Cinder Strike
  dd5bb1ed336d6cae1c03dfa9 PHB unsupported Water Whip
  aef5f7223a9860f3dc612ecb PHB partial Wave of Rolling Earth (17th Level Required)
a6cd0ea5a5e5a4fd5e24582f PHB unsupported Monk Four Elements L6 / Extra Elemental Discipline
e4cc58ca66a6b4253a440f8e PHB unsupported Monk Four Elements L11 / Extra Elemental Discipline
7774c667a9fe1bda8c0c0232 PHB unsupported Monk Four Elements L17 / Extra Elemental Discipline
74814d60cdf729d3d3a4ee3d PHB unsupported Monk Open Hand L3 / Way of the Open Hand
  f4e4cdf62291b3d03ba17b39 PHB unsupported Open Hand Technique
0d4da18957e2e7968a85a2a1 PHB unsupported Monk Open Hand L3 / Open Hand Technique
e9e46f93e556a0ab5d8c9f33 PHB situational Monk Open Hand L6 / Wholeness of Body
b42f8ce30a8f0141b08d4798 PHB unsupported Monk Open Hand L11 / Tranquility
ebcdb1c34400abe7b09cea57 PHB partial Monk Open Hand L17 / Quivering Palm
41ea3e08381115ff9dd71bdc PHB unsupported Monk Shadow L3 / Way of Shadow
  9b956f3917f892e647fd0c43 PHB partial Shadow Arts
0af3c898ab92ad88bc657d13 PHB partial Monk Shadow L3 / Shadow Arts
74627e3965f910f793fc665b PHB unsupported Monk Shadow L6 / Shadow Step
27a76fd03b501fe98b457afa PHB unsupported Monk Shadow L11 / Cloak of Shadows
2800bb1c88819d9fb0b17dd4 PHB unsupported Monk Shadow L17 / Opportunist
d921eea62f60fe820fdde74e SCAG unsupported Monk Long Death L3 / Way of the Long Death
  62ad91ae96907a37e81fc49e SCAG unsupported Touch of Death
a2793e4e8baae3aa98b57571 SCAG unsupported Monk Long Death L3 / Touch of Death
aecf835a734d82dc6f7faf97 SCAG unsupported Monk Long Death L6 / Hour of Reaping
086b58fcb1b3e964f9c19b21 SCAG partial Monk Long Death L11 / Mastery of Death
1ff4bca8df42ebccbbdb8052 SCAG partial Monk Long Death L17 / Touch of the Long Death
9de810a2b883609ce38cf087 TCE unsupported Monk Astral Self L3 / Way of the Astral Self
  b8a4342c8fc033ebc4806036 TCE unsupported Forms of Your Astral Self
  8af138ddb4fe7d4274ea83e9 TCE partial Arms of the Astral Self
b040547288a09bbd7dc2bd34 TCE partial Monk Astral Self L3 / Arms of the Astral Self
8750bfa089a38897788d91cc TCE unsupported Monk Astral Self L3 / Forms of Your Astral Self
93af79641640f61eab6bcf1b TCE partial Monk Astral Self L6 / Visage of the Astral Self
  45b473df1ee698e6f2160dfb TCE unsupported Astral Sight
  cb3211678a75ebb50955d2b9 TCE unsupported Wisdom of the Spirit
  6211af105c39fa3d0bc3dbd5 TCE unsupported Word of the Spirit
670d4e9d790817be1a8bce65 TCE unsupported Monk Astral Self L11 / Body of the Astral Self
  3095dd7d00c35b2d65ee78ac TCE situational Deflect Energy
  b6a7ff178ddcfdc4c32753f5 TCE unsupported Empowered Arms
21923c5bb7bbccc24e0218de TCE partial Monk Astral Self L17 / Awakened Astral Self
  7c13986c094ec1669fb985bd TCE unsupported Armor of the Spirit
  384fa921cd392c220d07a8c1 TCE unsupported Astral Barrage
29631b06724225be99a2e970 TCE unsupported Monk Mercy L3 / Way of Mercy
  a714c3e6d5c13ef463636a9f TCE partial Implements of Mercy
  f9bef46dbef250c2669cf594 TCE partial Hand of Healing
  fc6cc8a89cbcc85c4e832d32 TCE partial Hand of Harm
0206b983f33bb801c7eccdee TCE partial Monk Mercy L3 / Hand of Harm
db60c9968c86503f517fa22f TCE partial Monk Mercy L3 / Hand of Healing
91267abd4bf2e6117f534257 TCE partial Monk Mercy L3 / Implements of Mercy
e9cc5b3ce2894f26762c7acc TCE unsupported Monk Mercy L6 / Physician's Touch
492003b60e251d2a8f6bd008 TCE partial Monk Mercy L11 / Flurry of Healing and Harm
e0cb8204ec5fda996e566045 TCE partial Monk Mercy L17 / Hand of Ultimate Mercy
15ab9d9b0b0ca3f4fe913b68 XGE unsupported Monk Drunken Master L3 / Way of the Drunken Master
  c862cb2527bc2250eb1decdd XGE unsupported Bonus Proficiencies
  23ad51cc3ba6ca38c715cead XGE unsupported Drunken Technique
b059d7f1b7a0a2a6263d77cd XGE unsupported Monk Drunken Master L3 / Bonus Proficiencies
589997df8de7f7161759fbe4 XGE unsupported Monk Drunken Master L3 / Drunken Technique
6ea0111f074080e8cd5ff495 XGE unsupported Monk Drunken Master L6 / Leap to Your Feet
52f1ecd77700bfd7df1a25dc XGE partial Monk Drunken Master L6 / Redirect Attack
5ca29afb5c7e59468c251321 XGE choice Monk Drunken Master L6 / Tipsy Sway
  defa3bcadd5be0ed34e66d12 XGE unsupported Leap to Your Feet
  93c55ad793a987b8527f1565 XGE partial Redirect Attack
113a207e4298dc6871699f2a XGE partial Monk Drunken Master L11 / Drunkard's Luck
6314e6b36240931990585809 XGE unsupported Monk Drunken Master L17 / Intoxicated Frenzy
bcbca58b32a482bd55c2f480 XGE unsupported Monk Kensei L3 / Agile Parry
a757ace4d2a72ae481bc0a12 XGE unsupported Monk Kensei L3 / Kensei's Shot
0a769ac87e5d2ef581a1b282 XGE unsupported Monk Kensei L3 / Way of the Kensei
  08ccf8bad5b7f5d05236fded XGE choice Path of the Kensei
  38ce4a9c224dffc7e81a57e0 XGE unsupported Kensei Weapons
  535a07231efe8068ec3e0e8b XGE unsupported Agile Parry
  7ff48dbb9b4771d37d559d92 XGE unsupported Kensei's Shot
  901a6fc94ba6a4b328fd2484 XGE unsupported Way of the Brush
58bafa2ad9f130560fa45d94 XGE choice Monk Kensei L3 / Path of the Kensei
  d59276e997d82df7da6c5fc0 XGE unsupported Kensei Weapons
  6be37e194b4c3b064971e374 XGE unsupported Agile Parry
  420efc92d7efa60fd16f166d XGE unsupported Kensei's Shot
  301ef0d8c560b477e50387a9 XGE unsupported Way of the Brush
9b9ca08f513976a506dd0ae0 XGE unsupported Monk Kensei L6 / One with the Blade
  03a88b08a501d3c264530677 XGE unsupported Magic Kensei Weapons
  ff0500ac91f9d4bdae0ff8e7 XGE unsupported Deft Strike
5e759d7179e44e4b362e82d7 XGE partial Monk Kensei L11 / Sharpen the Blade
8e9c8d400e25f56889298fe0 XGE unsupported Monk Kensei L17 / Unerring Accuracy
ba6b906e86d816b915494aad XGE unsupported Monk Sun Soul L3 / Way of the Sun Soul
  06bdffc67423c58445a6899f XGE unsupported Radiant Sun Bolt
4dcb8aac17508a946940c0f6 XGE unsupported Monk Sun Soul L3 / Radiant Sun Bolt
d19c9c38298426bbf9ecc88a XGE partial Monk Sun Soul L6 / Searing Arc Strike
6a25d69fff7dc4dac6ad4555 XGE unsupported Monk Sun Soul L11 / Searing Sunburst
170d58bc0dea80873b40ddb0 XGE unsupported Monk Sun Soul L17 / Sun Shield
95e4bfe63a45ffab4f458d3b XPHB partial Monk Elements L3 / Elemental Attunement
  268f4b249722aa8c3a58c6b2 XPHB unsupported Reach
  ebdee3c577b781c4646e3ae2 XPHB unsupported Elemental Strikes
53f193f4b9144de7c7eacca6 XPHB unsupported Monk Elements L3 / Manipulate Elements
0c3f54e4f24d7bf783a81c0a XPHB unsupported Monk Elements L3 / Warrior of the Elements
  152dfffbe215e4cd7c8c8c17 XPHB partial Elemental Attunement
  31819eecf22527bdbb3c7876 XPHB unsupported Reach
  2ee6cf087e50df2fbd74a6e7 XPHB unsupported Elemental Strikes
  fb681ff75668c063c1ce06d0 XPHB unsupported Manipulate Elements
66b710e2e9b58ef040fb667d XPHB partial Monk Elements L6 / Elemental Burst
13d43d0f2567d53bee2d371e XPHB unsupported Monk Elements L11 / Stride of the Elements
6767c098d99858d7ba829b54 XPHB unsupported Monk Elements L17 / Elemental Epitome
  ee3dc408726e9aa2c1bdd42b XPHB unsupported Damage Resistance
  d16c38e0aaed5ad217a124b3 XPHB unsupported Destructive Stride
  fb28f6df83d74215b486fd63 XPHB unsupported Empowered Strikes
64780d6770601a5e73fc1aa8 XPHB unsupported Monk Mercy L3 / Warrior of Mercy
  fefadb6717190777fadf0b76 XPHB partial Hand of Harm
  96ce3bae82c483111f251665 XPHB partial Hand of Healing
  936a1c1325b5be94b7316546 XPHB partial Implements of Mercy
3511dbfef9490843025df03c XPHB partial Monk Mercy L3 / Hand of Harm
9321171ce57a9fabb233c61a XPHB partial Monk Mercy L3 / Hand of Healing
2e07a0f5bc9b9bbd68b12146 XPHB partial Monk Mercy L3 / Implements of Mercy
115e1d0bac7c20e6764e5af9 XPHB unsupported Monk Mercy L6 / Physician's Touch
  7b890f5fa9a405208856fd29 XPHB unsupported Hand of Harm
  0a48ee105bf347a592b2fada XPHB unsupported Hand of Healing
d2b3559c615945431c00eb39 XPHB partial Monk Mercy L11 / Flurry of Healing and Harm
e1e86911900c29cfc05c577d XPHB partial Monk Mercy L17 / Hand of Ultimate Mercy
38e497616fbf6341c60abd6a XPHB unsupported Monk Open Hand L3 / Open Hand Technique
  49193b3646f48c22c74ed903 XPHB unsupported Addle
  90ed728b76ab79e158265d09 XPHB unsupported Push
  6504268edf3504090b9d2ed3 XPHB unsupported Topple
da31b50d2e4896724c1e9397 XPHB unsupported Monk Open Hand L3 / Warrior of the Open Hand
  d768fb614132ee5c16ca18f8 XPHB unsupported Open Hand Technique
  6576f82b3006e98c09642cd5 XPHB unsupported Addle
  c8d76bdcd416147fa74635af XPHB unsupported Push
  71883f6be6301f63827aa107 XPHB unsupported Topple
e30b98a3084daf1de358baf9 XPHB situational Monk Open Hand L6 / Wholeness of Body
1d5ca525168bb3e9f5af9b2c XPHB unsupported Monk Open Hand L11 / Fleet Step
492745463c54c2dd23f58565 XPHB partial Monk Open Hand L17 / Quivering Palm
6b3600d25d614daf9be84520 XPHB unsupported Monk Shadow L3 / Shadow Arts
  20341857b7b16cde894e115d XPHB partial Darkness
  e282f70da10a93eb3501c930 XPHB unsupported Darkvision
  c775a8bcfd8720ab77d5d427 XPHB unsupported Shadowy Figments
3953be9d78ecdf3df1076dd3 XPHB unsupported Monk Shadow L3 / Warrior of Shadow
  4ffa30088a259cdf743f5b19 XPHB unsupported Shadow Arts
  9db7471a1c2229be51dbacf1 XPHB partial Darkness
  59e6ad8451906e57c4f06509 XPHB unsupported Darkvision
  ba90e1a03e8702c3b5ae41df XPHB unsupported Shadowy Figments
3644b9bd87452ef5674da689 XPHB partial Monk Shadow L3 / Darkness
4988c0ca077110f20775f48c XPHB unsupported Monk Shadow L3 / Darkvision
455a0bc65f0bf0d16d72f4ee XPHB unsupported Monk Shadow L3 / Shadowy Figments
4934206bb65c2e0c8f3fe25a XPHB unsupported Monk Shadow L6 / Shadow Step
fbbadb63dc9a7167168813ab XPHB partial Monk Shadow L11 / Improved Shadow Step
5a5f8860087e84357aa672c6 XPHB partial Monk Shadow L17 / Cloak of Shadows
  d7915bab75f750bbcbfa14bc XPHB unsupported Invisibility
  28793c802c53d093d312e9d6 XPHB unsupported Partially Incorporeal
  12368b4ee61701f6113e42fb XPHB unsupported Shadow Flurry
aaa60b2601f0b13677c2e4fc UATheMysticClass unsupported Mystic Avatar L1 / Order of the Avatar
  c3394923b02e2a69fe13a337 UATheMysticClass unsupported Bonus Disciplines
  1e421dd3ac90f2a1aa452ac6 UATheMysticClass unsupported Armor Training
4339b22f7a8b069fb446114b UATheMysticClass unsupported Mystic Avatar L1 / Armor Training
f0d87453faa93a0d0c95434f UATheMysticClass unsupported Mystic Avatar L1 / Bonus Disciplines
ba94572b6eb7a9f525c6b3f7 UATheMysticClass unsupported Mystic Avatar L3 / Avatar of Battle
a893bfaeb1446cd93b244742 UATheMysticClass unsupported Mystic Avatar L6 / Avatar of Healing
2f8ce145d5becf6437113b42 UATheMysticClass unsupported Mystic Avatar L14 / Avatar of Speed
d4fbd124a5bcdb9a4b5a9474 UATheMysticClass unsupported Mystic Awakened L1 / Order of the Awakened
  54b4c3fca67117b1da7ea238 UATheMysticClass unsupported Bonus Disciplines
  f8024b7617fe2745ffcf244a UATheMysticClass unsupported Awakened Talent
230314a73ce5deabf43b4367 UATheMysticClass unsupported Mystic Awakened L1 / Awakened Talent
4cdb3f721fbe83d9ab969073 UATheMysticClass unsupported Mystic Awakened L1 / Bonus Disciplines
db0f7c2006165fd325780963 UATheMysticClass unsupported Mystic Awakened L3 / Psionic Investigation
8e931fe887cbb8e9a9efef79 UATheMysticClass unsupported Mystic Awakened L6 / Psionic Surge
960a0635557193c0463f7c92 UATheMysticClass unsupported Mystic Awakened L14 / Spectral Form
2213a99b7657b4f216be4d45 UATheMysticClass unsupported Mystic Immortal L1 / Order of the Immortal
  a729b7bab2cde06ccc1d810d UATheMysticClass unsupported Bonus Disciplines
  404b19d9dbef423d9b61661b UATheMysticClass unsupported Immortal Durability
392a534e7483bdb2c7cd166b UATheMysticClass unsupported Mystic Immortal L1 / Bonus Disciplines
4f9ee2599b1175d01c83e68e UATheMysticClass unsupported Mystic Immortal L1 / Immortal Durability
e8f711d8c050bd094489663f UATheMysticClass unsupported Mystic Immortal L3 / Psionic Resilience
6bb0fe1ed6101c808aaecae3 UATheMysticClass unsupported Mystic Immortal L6 / Surge of Health
1af328242e2eb43be9dcd8f1 UATheMysticClass unsupported Mystic Immortal L14 / Immortal Will
d83887062481cb39523c13ec UATheMysticClass unsupported Mystic Nomad L1 / Order of the Nomad
  699b8c40b6609b6df70181d7 UATheMysticClass unsupported Bonus Disciplines
  24427663932c9a2af1b6216d UATheMysticClass unsupported Breadth of Knowledge
9821023cf5a107e92e2e0a09 UATheMysticClass unsupported Mystic Nomad L1 / Bonus Disciplines
dd6c474c27b619be0a49ef52 UATheMysticClass unsupported Mystic Nomad L1 / Breadth of Knowledge
11fa729ed3f1f3a5dea8166a UATheMysticClass unsupported Mystic Nomad L3 / Memory of One Thousand Steps
923324d6586abcd1353f3b53 UATheMysticClass unsupported Mystic Nomad L6 / Superior Teleportation
4a68287394f758a7efd6260a UATheMysticClass unsupported Mystic Nomad L14 / Effortless Journey
55d3e84c15fac042d986b1ab UATheMysticClass unsupported Mystic Soul Knife L1 / Order of the Soul Knife
  72e74a1c303c01c03e577a5e UATheMysticClass partial Martial Training
  0a8c107771f79f58b6a3fa22 UATheMysticClass unsupported Soul Knife
7c5ab98b77b72487b134be79 UATheMysticClass partial Mystic Soul Knife L1 / Martial Training
eb842ef17f110e2f31256533 UATheMysticClass unsupported Mystic Soul Knife L1 / Soul Knife
454c18b648794c09a73de0ea UATheMysticClass unsupported Mystic Soul Knife L3 / Hone the Blade
6497add2d3d9e4dfa703575b UATheMysticClass unsupported Mystic Soul Knife L6 / Consumptive Knife
370fad3e67fd34fa4e387fae UATheMysticClass unsupported Mystic Soul Knife L14 / Phantom Knife
9320bd43b1b6405eb8b6fb76 UATheMysticClass unsupported Mystic Wu Jen L1 / Order of the Wu Jen
  7b23607d3e4f1fbcdc92ad43 UATheMysticClass unsupported Bonus Disciplines
  e743189f27a903d49770545d UATheMysticClass unsupported Hermit's Study
987b5c411234260bb3fccaab UATheMysticClass unsupported Mystic Wu Jen L1 / Bonus Disciplines
b1e7387813e441ed3ebad318 UATheMysticClass unsupported Mystic Wu Jen L1 / Hermit's Study
876db06ac36c2bc2ad36412f UATheMysticClass unsupported Mystic Wu Jen L3 / Elemental Attunement
6ba169cb7499394cbef4e368 UATheMysticClass unsupported Mystic Wu Jen L6 / Arcane Dabbler
78b622552eeb65859888b42b UATheMysticClass unsupported Mystic Wu Jen L14 / Elemental Mastery
a7330823f1dd267663f3eddb DMG unsupported Paladin Oathbreaker L3 / Oathbreaker
  da800128eff6ca16ee847704 DMG unsupported Oathbreaker Spells
  26843c575cf1206666ba34b7 DMG partial Channel Divinity
  0b1c0ca0ee38d9676e5d9714 DMG unsupported Control Undead
  c97bee1cc453cc8d529fd73b DMG unsupported Dreadful Aspect
1117daa7a6b3ab2c2cec7dd0 DMG partial Paladin Oathbreaker L3 / Channel Divinity
  1ca70e1ce63aae7822030c32 DMG unsupported Control Undead
  b64dfadec52748545256ca2e DMG unsupported Dreadful Aspect
0301ef34472584d6070a32c4 DMG unsupported Paladin Oathbreaker L3 / Control Undead
a37630d8c3ff9c29b9eb5f77 DMG unsupported Paladin Oathbreaker L3 / Dreadful Aspect
4a0619f7194233ddbb7ff242 DMG unsupported Paladin Oathbreaker L3 / Oathbreaker Spells
e9ab941d6c4d5586d6493952 DMG unsupported Paladin Oathbreaker L7 / Aura of Hate
f45d71127ebf6d3cc90671fd DMG unsupported Paladin Oathbreaker L15 / Supernatural Resistance
f6a65903cc82cee5fdc26426 DMG unsupported Paladin Oathbreaker L20 / Dread Lord
2871d74aa060f991cb2920a6 PHB unsupported Paladin Ancients L3 / Oath of the Ancients
  e38c176e19f7c64226d60d2e PHB unsupported Tenets of the Ancients
  eb0567defd7db86d9f16c77c PHB unsupported Kindle the Light
  fa0e37c58a24d062a43154fb PHB unsupported Shelter the Light
  95c3f6e2c9690e3e33ced83f PHB unsupported Preserve Your Own Light
  d68822eadc5a537859ef44b1 PHB unsupported Be the Light
  30559c5e5b8f0b1f2df6dd33 PHB unsupported Oath Spells
  71fd31aa1561b4a0b7fa69b5 PHB partial Channel Divinity
  cae1b705b78f1bbe92ed4806 PHB partial Nature's Wrath
  6b784bbf9cea12b1e410bb82 PHB partial Turn the Faithless
e2e0109f11baad50adb0ee82 PHB partial Paladin Ancients L3 / Channel Divinity
  3c342f279d2774529b5ef8e4 PHB partial Nature's Wrath
  854bbfc0097b0e1f7173130b PHB partial Turn the Faithless
f2f18e107e086053389e1a8f PHB partial Paladin Ancients L3 / Nature's Wrath
36d0ac068a84fb03b363bdc9 PHB unsupported Paladin Ancients L3 / Oath Spells
235a41b36eafea580d28750f PHB unsupported Paladin Ancients L3 / Tenets of the Ancients
  95de659a1de82d03d0b7f00a PHB unsupported Kindle the Light
  e0148c5bd66a4af1fa6de239 PHB unsupported Shelter the Light
  0ddd0ae13d2a0a2fba1f9f88 PHB unsupported Preserve Your Own Light
  b2ceef3c817de313894099e0 PHB unsupported Be the Light
7bbbd26b56b5c6b1bbef2588 PHB partial Paladin Ancients L3 / Turn the Faithless
515f15b8a9c9e2a3337caaaa PHB situational Paladin Ancients L7 / Aura of Warding
a8b044e961c5f8e299613462 PHB situational Paladin Ancients L15 / Undying Sentinel
1812a200bbc2a881e738e1f0 PHB unsupported Paladin Ancients L20 / Elder Champion
6209b96a1d582de8bbe08d97 PHB unsupported Paladin Devotion L3 / Oath of Devotion
  acc1456b1e4dec69dc283670 PHB unsupported Tenets of Devotion
  d96a8ec2b6d2764d094602bb PHB unsupported Honesty
  71a4992d71bfad6072a629fa PHB unsupported Courage
  1f28552146770ff36c8fea74 PHB unsupported Compassion
  a8f85dd591da86ecd7c4e080 PHB unsupported Honor
  ade9da3b7a3414b98e973dae PHB unsupported Duty
  51066254c74100b71de65441 PHB unsupported Oath Spells
  e30c64f463bb4da4e60765d7 PHB partial Channel Divinity
  9b0aa6e2bcca7731cdfeef22 PHB partial Sacred Weapon
  cc0266159f6c2a5bded5550f PHB partial Turn the Unholy
820c182901da6d91c5d79f5d PHB partial Paladin Devotion L3 / Channel Divinity
  384c79e4810add617b40de7f PHB partial Sacred Weapon
  0faa6678dd3f1cd6ad190f9d PHB partial Turn the Unholy
79a298ac6bb65a06b0a2cab3 PHB unsupported Paladin Devotion L3 / Oath Spells
4ab31234bd20347a1e6d7691 PHB partial Paladin Devotion L3 / Sacred Weapon
d24028f7cb09b43f1e91cb9b PHB unsupported Paladin Devotion L3 / Tenets of Devotion
  923c213f21fb4299a8847e20 PHB unsupported Honesty
  0ce6161709a508b4492cb03d PHB unsupported Courage
  feb783ab2c7a333e8383dc8f PHB unsupported Compassion
  94c54f4cdf61040499730aa4 PHB unsupported Honor
  ef73cba8f0d956b8b53da3d8 PHB unsupported Duty
074d1ba74f8ea732d2e17dfc PHB partial Paladin Devotion L3 / Turn the Unholy
659e2111c93e3f786f4f8770 PHB unsupported Paladin Devotion L7 / Aura of Devotion
db78221b7732cf5f57332402 PHB unsupported Paladin Devotion L15 / Purity of Spirit
4edc5d474449a76429aa229f PHB unsupported Paladin Devotion L20 / Holy Nimbus
94acaf6f083c3184556693e0 PHB unsupported Paladin Vengeance L3 / Oath of Vengeance
  f360a409c45b5314c928f5f4 PHB unsupported Tenets of Vengeance
  63844c60026a07b444871713 PHB unsupported Fight the Greater Evil
  71c852d01087944b125d9169 PHB unsupported No Mercy for the Wicked
  9455fff61219e1172405be7b PHB unsupported By Any Means Necessary
  739a91f482ae7a4f80e308f8 PHB unsupported Restitution
  da8a93615ea0ca78bff8b76e PHB unsupported Oath Spells
  2de6a1d9c0d3aec108682bae PHB partial Channel Divinity
  bd8ad1a88f3dfd93512af1be PHB partial Abjure Enemy
  93f92f7490f88b596a6c8550 PHB partial Vow of Enmity
72559d30a6b89777e91e016c PHB partial Paladin Vengeance L3 / Abjure Enemy
9ff2d8476d4f1e583d9aa6d6 PHB partial Paladin Vengeance L3 / Channel Divinity
  ef1691fcbeb073080b6b5b41 PHB partial Abjure Enemy
  659efb9672c2198a80e4bfc8 PHB partial Vow of Enmity
05475441890b6e746874ee29 PHB unsupported Paladin Vengeance L3 / Oath Spells
bf1ce8ab9d70a1a8541c15e6 PHB unsupported Paladin Vengeance L3 / Tenets of Vengeance
  f1b2944e65a20ed0a65f3d48 PHB unsupported Fight the Greater Evil
  b9055b3ff563e83972e62f5e PHB unsupported No Mercy for the Wicked
  7c97e2cecf93cf2189caf002 PHB unsupported By Any Means Necessary
  ac548e83aab3a3b34e9baf31 PHB unsupported Restitution
c7f0af39882b0899f164cd0c PHB partial Paladin Vengeance L3 / Vow of Enmity
980eebdecf15e31dc13c7f1c PHB unsupported Paladin Vengeance L7 / Relentless Avenger
d7b99b0cc998ad07c826548d PHB unsupported Paladin Vengeance L15 / Soul of Vengeance
a048c0d0a0b135942be616fa PHB unsupported Paladin Vengeance L20 / Avenging Angel
bb294fd065df5a5723e475bc SCAG unsupported Paladin Crown L3 / Oath of the Crown
  b5e72aa684aa66ceb61c281d SCAG unsupported Tenets of the Crown
  7a5062f12b73729fcf1fb041 SCAG unsupported Law
  e33f96d852a4316c1736a450 SCAG unsupported Loyalty
  eb10128003c79331ecd7189b SCAG unsupported Courage
  a25d80c031f60fc8b960f4e4 SCAG unsupported Responsibility
  fb609a6ea43992ce2b1870a0 SCAG unsupported Oath Spells
  4ed0a6ac6c96fdc3480937dd SCAG partial Channel Divinity
  27fff8d472ba8f73de59b3bf SCAG partial Champion Challenge
  ed46a2c29940f682a82a2d2a SCAG partial Turn the Tide
8080d7180c1996372c79408d SCAG partial Paladin Crown L3 / Champion Challenge
9abf0211458271502c479e9f SCAG partial Paladin Crown L3 / Channel Divinity
  0e8e0ed4758f93ce27fe9dc1 SCAG partial Champion Challenge
  125265eefb097b092bc83604 SCAG partial Turn the Tide
1dc64844ef350e4185fc47ba SCAG unsupported Paladin Crown L3 / Oath Spells
5a31417f70a9d8ac7b730a6d SCAG unsupported Paladin Crown L3 / Tenets of the Crown
  d3ff774b0dd53c3c4f89b62b SCAG unsupported Law
  70ae461c8c8b9587ca3b04d4 SCAG unsupported Loyalty
  a2af1f998811513f2e42046b SCAG unsupported Courage
  d870776c50786dbed7b9683a SCAG unsupported Responsibility
4de00d1b70baa2e74a84882e SCAG partial Paladin Crown L3 / Turn the Tide
7eda4d305d3dd4e3d543ad79 SCAG unsupported Paladin Crown L7 / Divine Allegiance
b24c93d135d715fd469eac06 SCAG unsupported Paladin Crown L15 / Unyielding Spirit
c2a87fedc3ba0ae764915484 SCAG unsupported Paladin Crown L20 / Exalted Champion
47726eadc1b23bf3067b4879 TCE unsupported Paladin Glory L3 / Oath of Glory
  8d7ce4910c45d5ee97937dbd TCE unsupported Tenets of Glory
  e377aee5e346db8e59d46a8b TCE unsupported Actions over Words
  14f65228b82e5e50bc4910fb TCE unsupported Challenges Are but Tests
  62859acc15b479380a596369 TCE unsupported Hone the Body
  f3c5d15d35c8ac9c86ad50a0 TCE unsupported Discipline the Soul
  ca79c8b5acdacda3de1fc4a6 TCE unsupported Oath Spells
  636c43fa5b4b87f7dd7d959a TCE partial Channel Divinity
  c5aa24b66056b606ffb5e427 TCE partial Peerless Athlete
  5888d2eaf87f6509e4e5970b TCE partial Inspiring Smite
c7fe02519899006a7c094875 TCE partial Paladin Glory L3 / Channel Divinity
  689b31e210e8600529ad5ea7 TCE partial Peerless Athlete
  4939a0d6460b739ee44c12b9 TCE partial Inspiring Smite
fe20f32f0a3beca5f6a8e293 TCE unsupported Paladin Glory L3 / Oath Spells
e46fc4720799b0868a055c03 TCE unsupported Paladin Glory L3 / Tenets of Glory
  8fefe44441fce007534291d3 TCE unsupported Actions over Words
  9c2829795daf00e4f0ff74b8 TCE unsupported Challenges Are but Tests
  389f9c0d1398b420451c8366 TCE unsupported Hone the Body
  f463d06d67c29b8ac755bfe1 TCE unsupported Discipline the Soul
a6e0fea3322edd5ff90634a4 TCE partial Paladin Glory L3 / Inspiring Smite
4d721f5513d2ecaf26cf4c20 TCE partial Paladin Glory L3 / Peerless Athlete
c65b40459e58c15d76e0c29a TCE situational Paladin Glory L7 / Aura of Alacrity
58caea67b9f97ae5e4f7a534 TCE partial Paladin Glory L15 / Glorious Defense
b53406211b280bfcd50c3c5c TCE unsupported Paladin Glory L20 / Living Legend
be8647ed8d6f8f65ba43b42f TCE unsupported Paladin Watchers L3 / Oath of the Watchers
  20981d46eb4ac6bb89396235 TCE unsupported Tenets of the Watchers
  3703f6a86fe6cff884d93d0e TCE unsupported Vigilance
  3c867ba0cea957f82cd65612 TCE unsupported Loyalty
  8655ca77ac2c7e5859c1a02e TCE unsupported Discipline
  3c381cdf0ebed8969932df30 TCE unsupported Oath Spells
  f404abfaf0cecd3a6589eab0 TCE partial Channel Divinity
  4c0bcb18f191c24f2515a548 TCE partial Watcher's Will
  867da4ded906d9f998fc7c7a TCE partial Abjure the Extraplanar
d956a6c4c42aeba859535caf TCE partial Paladin Watchers L3 / Channel Divinity
  74245bb89f65f530efa2466a TCE partial Watcher's Will
  fcbbb0cf580e637c8139249a TCE partial Abjure the Extraplanar
a534e2d2f40b0a8ac55209fa TCE unsupported Paladin Watchers L3 / Oath Spells
337e3d85033f9a3f9e497b02 TCE unsupported Paladin Watchers L3 / Tenets of the Watchers
  2bd0a82a31f3fb17ac3a64c8 TCE unsupported Vigilance
  41376572473a320128e9d6b9 TCE unsupported Loyalty
  063024ca9df58b2d579bbb0f TCE unsupported Discipline
27391c1007d9609dc0d8f373 TCE partial Paladin Watchers L3 / Abjure the Extraplanar
a02c9ee402c7acba307ee3da TCE partial Paladin Watchers L3 / Watcher's Will
0203e4986f0465118468c372 TCE unsupported Paladin Watchers L7 / Aura of the Sentinel
26a0705af95ffd8d49f8e237 TCE unsupported Paladin Watchers L15 / Vigilant Rebuke
775c3b1123ef90ad98360519 TCE unsupported Paladin Watchers L20 / Mortal Bulwark
24f9d41ace63a030c69d683d XGE unsupported Paladin Conquest L3 / Oath of Conquest
  23fd715a0087c2411264f07f XGE unsupported Tenets of Conquest
  0fa878e04c68d00549622702 XGE unsupported Douse the Flame of Hope
  e239b6c1a35bcbebdae6f2be XGE unsupported Rule with an Iron Fist
  af8d42d0539020a20d95af79 XGE unsupported Strength Above All
  efa03e100f17fb7e529a6fdf XGE unsupported Oath Spells
  fceab9fa7509d81909ce6ecf XGE partial Channel Divinity
  ac91339b83ac39af1e89b6dc XGE partial Conquering Presence
  617e00adf88d276a0c120478 XGE partial Guided Strike
7412332c2ae84e4b26c60edd XGE partial Paladin Conquest L3 / Channel Divinity
  e66dd6147e4984d838a3223c XGE partial Conquering Presence
  2f15def49bb58dbe2a31ddb4 XGE partial Guided Strike
04501a20091bb0244d5b6825 XGE partial Paladin Conquest L3 / Conquering Presence
f9c74be31be7ba6dfa3c690b XGE partial Paladin Conquest L3 / Guided Strike
fec0c7c314b1c42e99d8637f XGE unsupported Paladin Conquest L3 / Oath Spells
08f43b27baa8874fd2cc7114 XGE unsupported Paladin Conquest L3 / Tenets of Conquest
  3dd77102ff19064aaa7d5aa4 XGE unsupported Douse the Flame of Hope
  557f26dc912c0ba928c233d2 XGE unsupported Rule with an Iron Fist
  2c1a064e48fd4000d82b7194 XGE unsupported Strength Above All
acca27e64e63460651adc0db XGE unsupported Paladin Conquest L7 / Aura of Conquest
270af873a44cedde3bd62d1e XGE unsupported Paladin Conquest L15 / Scornful Rebuke
d924878dc12bd44cf6041f2b XGE unsupported Paladin Conquest L20 / Invincible Conqueror
081db559b03cf676242945c4 XGE unsupported Paladin Redemption L3 / Oath of Redemption
  b99e673e8f84fe2e8383b79a XGE unsupported Tenets of Redemption
  84b95f6cfec470770bd29cb1 XGE unsupported Peace
  c8950d41eecdc53c975da9ec XGE unsupported Innocence
  5e4a50c56b2f333b6c37926e XGE unsupported Patience
  a202491bec027eda83dcce88 XGE unsupported Wisdom
  0d2faf88ae79354d5d3fa379 XGE unsupported Oath Spells
  708c7c56cd0f72b8fdf0eb9e XGE partial Channel Divinity
  466f3f0d37b6272650d7c227 XGE partial Emissary of Peace
  6ede8453dc2604ee384f7f16 XGE partial Rebuke the Violent
f68419146e19d177bcf9538a XGE partial Paladin Redemption L3 / Channel Divinity
  ce7a2f2227c950205210683e XGE partial Emissary of Peace
  c659b7acaaa1aae80f10c5ac XGE partial Rebuke the Violent
2c1d53fdcdbc5e5af6636f3c XGE partial Paladin Redemption L3 / Emissary of Peace
453c55e9849bf6679b32748f XGE unsupported Paladin Redemption L3 / Oath Spells
29d616d56361b5db621adce9 XGE partial Paladin Redemption L3 / Rebuke the Violent
12d786ee85997478f3fc76f0 XGE unsupported Paladin Redemption L3 / Tenets of Redemption
  ec806ff8e795c07ae9123066 XGE unsupported Peace
  12dcb1b2e80f2dc7e8b9b08b XGE unsupported Innocence
  b65881a2e94d029a913df8ad XGE unsupported Patience
  aa6dca9dc12d04841737b7ae XGE unsupported Wisdom
1c9d7984b32eeafa72a9aba0 XGE unsupported Paladin Redemption L7 / Aura of the Guardian
fff50a7c07ee97758825d3bd XGE unsupported Paladin Redemption L15 / Protective Spirit
2cdd2646b7453b9946a67cc9 XGE unsupported Paladin Redemption L20 / Emissary of Redemption
88fab0f72a8930b131a19f43 FRHoF partial Paladin Noble Genies L3 / Dao's Crush
620457330bf367a2ed3996d4 FRHoF partial Paladin Noble Genies L3 / Djinni's Escape
139cc354c9fc3baa6126543b FRHoF partial Paladin Noble Genies L3 / Efreeti's Fury
dfd07507ddae5c3282583e49 FRHoF unsupported Paladin Noble Genies L3 / Elemental Smite
  5ba9c2e0571c58a6eef56bd7 FRHoF partial Dao's Crush
  54563ccee653b8c18052879a FRHoF partial Djinni's Escape
  4aab370a4163abea9ba74668 FRHoF partial Efreeti's Fury
  afe74072ef24d13b008901c2 FRHoF partial Marid's Surge
133dafcd57764df9f1f4bfe1 FRHoF unsupported Paladin Noble Genies L3 / Genie Spells
d0b481f864ecc4610e919664 FRHoF unsupported Paladin Noble Genies L3 / Genie's Splendor
dc9f86e8237a086ba6affd69 FRHoF partial Paladin Noble Genies L3 / Marid's Surge
54bb85975235d477f8df4d7c FRHoF unsupported Paladin Noble Genies L3 / Oath of the Noble Genies
  41eb1dc21671fbc6ef0be1a3 FRHoF unsupported Elemental Smite
  67d3cf991984fa27ff12cf64 FRHoF partial Dao's Crush
  b539e58f6acfc11e37c4e125 FRHoF partial Djinni's Escape
  ada088480d697c5610c6f6c1 FRHoF partial Efreeti's Fury
  a552898328d829310048b5bb FRHoF partial Marid's Surge
  5f73820e06fdfb5f3ec28906 FRHoF unsupported Genie Spells
  8ec3f9138889dd6217f4333b FRHoF unsupported Genie's Splendor
6911c48254c877e689896538 FRHoF unsupported Paladin Noble Genies L7 / Aura of Elemental Shielding
1a96bb26975ad4a4c045e87f FRHoF unsupported Paladin Noble Genies L15 / Elemental Rebuke
fbeade91c58de60a5e783c0e FRHoF unsupported Paladin Noble Genies L20 / Noble Scion
  cb746ab4072cd2f285a87398 FRHoF unsupported Flight
  ec99b2108c824dd48a3d1775 FRHoF unsupported Minor Wish
06b215acc7e4d03f571a720e XPHB partial Paladin Ancients L3 / Nature's Wrath
bf4219d64500f93a7ff8ddac XPHB unsupported Paladin Ancients L3 / Oath of the Ancients
  607d64b9d9d2a6aa37f95068 XPHB unsupported Oath of the Ancients Spells
  d39323fc5ccfe6a62977fa91 XPHB partial Nature's Wrath
0a08e6f03efc7a12f9a7f95f XPHB unsupported Paladin Ancients L3 / Oath of the Ancients Spells
dc854cf2850f1e519530976f XPHB situational Paladin Ancients L7 / Aura of Warding
ae920523142ca68250db0ed7 XPHB situational Paladin Ancients L15 / Undying Sentinel
18d5c813a3809886d12491b0 XPHB unsupported Paladin Ancients L20 / Elder Champion
  ace26b45623855f5e4bca73d XPHB unsupported Diminish Defiance
  7b398143e7b31ae64434150f XPHB unsupported Regeneration
  253d1fc1ef8f302e04050a71 XPHB unsupported Swift Spells
2b62a17a1adca6a4606d2b46 XPHB unsupported Paladin Devotion L3 / Oath of Devotion
  b411c5216c48147349ea3520 XPHB unsupported Oath of Devotion Spells
  16a08748371704e42388d174 XPHB partial Sacred Weapon
1891ecfcd9ba407567a93431 XPHB unsupported Paladin Devotion L3 / Oath of Devotion Spells
61e675de841037905c63d758 XPHB partial Paladin Devotion L3 / Sacred Weapon
c729d15846062401366671ba XPHB unsupported Paladin Devotion L7 / Aura of Devotion
8685ba58087a57ecafb7c1f3 XPHB unsupported Paladin Devotion L15 / Smite of Protection
e093a5e6e16409a1044afb34 XPHB unsupported Paladin Devotion L20 / Holy Nimbus
  a726847daf7ce1c8b660d366 XPHB unsupported Holy Ward
  715231bbc6b10e50d99d1708 XPHB unsupported Radiant Damage
  9e01bda26653118099404441 XPHB unsupported Sunlight
810e4f6aa020545ce130e4ca XPHB partial Paladin Glory L3 / Inspiring Smite
8cbefc14e7a016236f414e67 XPHB unsupported Paladin Glory L3 / Oath of Glory
  e00279051830bf3b3f09c898 XPHB unsupported Oath of Glory Spells
  f70b545280bac81de67ce45f XPHB partial Inspiring Smite
  ec5744766b9cc18947ad21b7 XPHB partial Peerless Athlete
8fcceaa968b64484eea7e8e5 XPHB unsupported Paladin Glory L3 / Oath of Glory Spells
3fe1fd0519f400d1db6b37af XPHB partial Paladin Glory L3 / Peerless Athlete
574d842d9e24db69e5fd639d XPHB situational Paladin Glory L7 / Aura of Alacrity
a7e11744839a5adce41ca394 XPHB partial Paladin Glory L15 / Glorious Defense
36f284f670002133343f5407 XPHB unsupported Paladin Glory L20 / Living Legend
  a1c8cefa3a469901d58d8958 XPHB unsupported Charismatic
  5bb9108016c539ded5c0b71c XPHB unsupported Saving Throw Reroll
  3c9d0eb606b79db3c8a911ac XPHB unsupported Unerring Strike
60428ab02adfe3de50ed2882 XPHB unsupported Paladin Vengeance L3 / Oath of Vengeance
  0891daedeceb743edcc54bd4 XPHB unsupported Oath of Vengeance Spells
  e2a475dc95b9a4d89eb78235 XPHB partial Vow of Enmity
5c195eaec3f12bcf18f04f24 XPHB unsupported Paladin Vengeance L3 / Oath of Vengeance Spells
930948c40654bd79cbb89d53 XPHB partial Paladin Vengeance L3 / Vow of Enmity
09e7ac4b0af7d669d627d8f7 XPHB unsupported Paladin Vengeance L7 / Relentless Avenger
84dc9f962dd2ff737b71ba1c XPHB unsupported Paladin Vengeance L15 / Soul of Vengeance
f924d13ec350c9c991b59995 XPHB unsupported Paladin Vengeance L20 / Avenging Angel
  41aa0096fc73aca4de4dca12 XPHB unsupported Flight
  3c3c781dd951cd399374f1f1 XPHB unsupported Frightful Aura
e918d3022bbf3c3f3e322d4a FTD unsupported Ranger Drakewarden L3 / Drakewarden
  30d6f3a9b6b22899388c4a89 FTD unsupported Draconic Gift
  aba22ac1e8a428073c2335cf FTD unsupported Thaumaturgy
  a61bff6981ecbdc9ab6b93fb FTD unsupported Tongue of Dragons
  7f67d38bacb79782f50f729b FTD unsupported Drake Companion
57bb7a9f1199d3a8f53c4484 FTD unsupported Ranger Drakewarden L3 / Draconic Gift
  e72fa29951fd7d6f977926a4 FTD unsupported Thaumaturgy
  b5ce37a9c2ca0b950772b8d4 FTD unsupported Tongue of Dragons
8aebadfef6398e18718c9922 FTD unsupported Ranger Drakewarden L3 / Drake Companion
308b3f506b09cbbf1d3849a2 FTD unsupported Ranger Drakewarden L7 / Bond of Fang and Scale
  d1b38775be404bb14812cb69 FTD unsupported Drake Mount
  82bd3c8cec9e63a3597d2e47 FTD unsupported Magic Fang
  ee2aa43324b6c07d50cf2e0d FTD situational Resistance
161a9cb6d9063633dff74267 FTD unsupported Ranger Drakewarden L11 / Drake's Breath
ca3f304b0976f65832b8e147 FTD unsupported Ranger Drakewarden L15 / Perfected Bond
  0b582f1a64795cc73ae10f90 FTD unsupported Empowered Bite
  2e83b76fa6bf1a238e61caac FTD unsupported Large Drake
  a12aedb7a032f2eb94e18d6b FTD unsupported Reflexive Resistance
4833fea3dacd790861d80c95 PHB unsupported Ranger Beast Master L3 / Beast Master
  f897af88c10eee96b5912df2 PHB unsupported Ranger's Companion
  b3fc49a0859cbe756c9b4071 PHB unsupported Primal Companion
b5554e7cb52dcc03ebb5b779 TCE unsupported Ranger Beast Master L3 / Primal Companion
a9f6f83c5b8a4001ade11b63 PHB unsupported Ranger Beast Master L3 / Ranger's Companion
30ce25fc463ccefdfa0055d7 PHB unsupported Ranger Beast Master L7 / Exceptional Training
5e9126d66383c83401e68940 PHB unsupported Ranger Beast Master L11 / Bestial Fury
3abf622c0309192251d08f18 PHB unsupported Ranger Beast Master L15 / Share Spells
a706fff6ff76939e109ced7a PHB unsupported Ranger Hunter L3 / Hunter
  3940d349a83cea342851e62e PHB choice Hunter's Prey
  d39aae33939d06c022d21bf0 PHB unsupported Colossus Slayer
  e621b1eb91205d44e1172d66 PHB unsupported Giant Killer
  ddcee7d48a638a86068634af PHB unsupported Horde Breaker
685068356856db22d1e4e7fb PHB unsupported Ranger Hunter L3 / Horde Breaker
081aa3f0bb33a857b04fefeb PHB choice Ranger Hunter L3 / Hunter's Prey
  9014c25737840078ba0de37c PHB unsupported Colossus Slayer
  6ea6e00a57426392af9ccce6 PHB unsupported Giant Killer
  0dbb79b4755acd6c4cb4c8a3 PHB unsupported Horde Breaker
18cd0fdc46eff06859c2de13 PHB unsupported Ranger Hunter L3 / Colossus Slayer
2cb3a75db3d744ca2b04d6ed PHB unsupported Ranger Hunter L3 / Giant Killer
143cccf09d06f1d5324fa253 PHB choice Ranger Hunter L7 / Defensive Tactics
  e4dc4be006d046fcc06cd198 PHB unsupported Escape the Horde
  ee7ff6e6a7ae91b44e91b50c PHB unsupported Multiattack Defense
  d594539a3c3ce88c44c0293c PHB unsupported Steel Will
36d0263df4a40ddc6c4bc70b PHB unsupported Ranger Hunter L7 / Escape the Horde
2089cf850ae763014ab34aba PHB unsupported Ranger Hunter L7 / Multiattack Defense
22d2a7f2ae98fcbd259af29b PHB unsupported Ranger Hunter L7 / Steel Will
15e17a15125aac30f5822095 PHB choice Ranger Hunter L11 / Multiattack
  0c85f2ab2019fff35079fc92 PHB unsupported Volley
  368f3dae907472e9f9f3a6c4 PHB unsupported Whirlwind Attack
1e33ee286e5e49a67e8736cf PHB unsupported Ranger Hunter L11 / Volley
644d509517b3d88b08340191 PHB unsupported Ranger Hunter L11 / Whirlwind Attack
40df291bd7045f43d7846d04 PHB situational Ranger Hunter L15 / Evasion
da4463696a4a532e47da2ede PHB unsupported Ranger Hunter L15 / Stand Against the Tide
0af7bce435b389aa0e6b300f PHB choice Ranger Hunter L15 / Superior Hunter's Defense
  5e55cd53a36b1fc02d760390 PHB situational Evasion
  b7dc18a4483d290c02e6ebe1 PHB unsupported Stand Against the Tide
  5bc5f35f5a141d03302fa1a0 PHB situational Uncanny Dodge
9b3d22b7b60b4e8be4e11914 PHB situational Ranger Hunter L15 / Uncanny Dodge
2dce47f536cf3e4512f0f917 TCE unsupported Ranger Fey Wanderer L3 / Fey Wanderer
  9178397fcd980e1e752d430c TCE unsupported Dreadful Strikes
  c5c86e2e9b40474267ba9ebf TCE unsupported Fey Wanderer Magic
  72b3b29e58dde5d41a239d55 TCE situational Otherworldly Glamour
1dcb6c89222c4120d769ee4f TCE unsupported Ranger Fey Wanderer L3 / Dreadful Strikes
66673a581335be9ed58915fb TCE unsupported Ranger Fey Wanderer L3 / Fey Wanderer Magic
5d524e9e4859eaee818d56f7 TCE situational Ranger Fey Wanderer L3 / Otherworldly Glamour
058a8594314b819065fe5e4f TCE unsupported Ranger Fey Wanderer L7 / Beguiling Twist
53de8cf1cf2b4045d623651b TCE unsupported Ranger Fey Wanderer L11 / Fey Reinforcements
2a9a731c280b5941522db81c TCE partial Ranger Fey Wanderer L15 / Misty Wanderer
a3a48e100248530ba30a0783 TCE unsupported Ranger Swarmkeeper L3 / Swarmkeeper
  9b82a90a12dd5a1fcee07606 TCE unsupported Gathered Swarm
  d56f28bb2fde020fe980d889 TCE unsupported It's Your Swarm
  3acd2e403878b0dfd1051b97 TCE unsupported Swarmkeeper Magic
cbbe9dde136e0ffe47895e77 TCE unsupported Ranger Swarmkeeper L3 / Gathered Swarm
  c62ca15a1bb0e9da9959c0b0 TCE unsupported It's Your Swarm
676f53adf8bfce65c47f3d2f TCE unsupported Ranger Swarmkeeper L3 / Swarmkeeper Magic
0514bb392346aa940f777ec6 TCE unsupported Ranger Swarmkeeper L7 / Writhing Tide
ed7756af2c7e9745063237a4 TCE unsupported Ranger Swarmkeeper L11 / Mighty Swarm
1bb037bc5192ffa5c23761fa TCE unsupported Ranger Swarmkeeper L15 / Swarming Dispersal
3338fc421ffb8c74d47ec24b XGE unsupported Ranger Gloom Stalker L3 / Gloom Stalker
  67bf064dd775c2a356011114 XGE unsupported Gloom Stalker Magic
  98c4795b9e7c3ce9c9744cea XGE situational Dread Ambusher
  5b57dcde4c89299eb89ccb26 XGE unsupported Umbral Sight
2a162461c83979581df47a6b XGE situational Ranger Gloom Stalker L3 / Dread Ambusher
64ddf6eb87b8ba413a22ce1f XGE unsupported Ranger Gloom Stalker L3 / Gloom Stalker Magic
11f02f588eceb7a1fc6f57ee XGE unsupported Ranger Gloom Stalker L3 / Umbral Sight
2b0b1a2033ea7951d6e3548d XGE partial Ranger Gloom Stalker L7 / Iron Mind
1d2b18ac623c71ac072e1123 XGE unsupported Ranger Gloom Stalker L11 / Stalker's Flurry
b62a2e0a68a6bb4a88eff72b XGE unsupported Ranger Gloom Stalker L15 / Shadowy Dodge
9159745b18b2aaeb938b545b XGE unsupported Ranger Horizon Walker L3 / Horizon Walker
  308dda017d755c8085e174b8 XGE unsupported Horizon Walker Magic
  9cc348e05027e850ca4ec0b7 XGE unsupported Detect Portal
  6d90763ed481385c82d5e764 XGE unsupported Planar Warrior
3147c477f25a4d60606ffda3 XGE unsupported Ranger Horizon Walker L3 / Detect Portal
d17169b9e2bc1aa2f3eccf65 XGE unsupported Ranger Horizon Walker L3 / Horizon Walker Magic
ff457b3341dc57e996d14b9c XGE unsupported Ranger Horizon Walker L3 / Planar Warrior
f8bd0119c22819b64084d319 XGE unsupported Ranger Horizon Walker L7 / Ethereal Step
6b5cd7632b4cb65da35a9c52 XGE unsupported Ranger Horizon Walker L11 / Distant Strike
424f89bc6a42997f5d4c9d4d XGE unsupported Ranger Horizon Walker L15 / Spectral Defense
a3756d2b1bf714b7abc901c3 XGE unsupported Ranger Monster Slayer L3 / Monster Slayer
  678c4239787d8d4bada2a62a XGE unsupported Monster Slayer Magic
  ddf6f0388b49593eb24fc933 XGE unsupported Hunter's Sense
  9e698ec79e59aa4410bb712a XGE unsupported Slayer's Prey
11d313321df8fe92219f24bd XGE unsupported Ranger Monster Slayer L3 / Hunter's Sense
a78c888ec06faea21c4dadb5 XGE unsupported Ranger Monster Slayer L3 / Monster Slayer Magic
719c482f5cd1338e077254cc XGE unsupported Ranger Monster Slayer L3 / Slayer's Prey
e6967a3cf851a33458837587 XGE unsupported Ranger Monster Slayer L7 / Supernatural Defense
4ddaf8c4b7ad784e3320eb97 XGE unsupported Ranger Monster Slayer L11 / Magic-User's Nemesis
9ec28350a8c68e9d0c0b0fad XGE unsupported Ranger Monster Slayer L15 / Slayer's Counter
49d1483a1d1dcbcd88a3bf9b FRHoF unsupported Ranger Winter Walker L3 / Frigid Explorer
  ad534317b544836f1db7e9fa FRHoF unsupported Biting Cold
  a876e0303b57a4f27f17006b FRHoF unsupported Frost Resistance
  45092569132d0bdc70faaf44 FRHoF unsupported Polar Strikes
2dca1a9308f9d0c07229819e FRHoF unsupported Ranger Winter Walker L3 / Hunter's Rime
e7ce31ba6abfa355eab7750a FRHoF unsupported Ranger Winter Walker L3 / Winter Walker
  e07b0d4672142c6478519e6e FRHoF unsupported Frigid Explorer
  ed373ba0d1214968e3437380 FRHoF unsupported Biting Cold
  d98f48a88ea5ece6fb374a7e FRHoF unsupported Frost Resistance
  57194402c1049c1dd555ea5a FRHoF unsupported Polar Strikes
  cd1d0bd436021f11843d37ff FRHoF unsupported Hunter's Rime
  893ad57cd7b969cb692a57f2 FRHoF unsupported Winter Walker Spells
9cc565794ab90ce0e6cd9c07 FRHoF unsupported Ranger Winter Walker L3 / Winter Walker Spells
eed695786ff8344595bc87a9 FRHoF unsupported Ranger Winter Walker L7 / Fortifying Soul
3fea3b7a22a23b737ecc55dd FRHoF unsupported Ranger Winter Walker L11 / Chilling Retribution
703a4945ca51ce637fcc061f FRHoF unsupported Ranger Winter Walker L15 / Frozen Haunt
  f726b238e39b2556bf01bb62 FRHoF unsupported Frozen Soul
  a663d3a1c09dd6936f9f428f FRHoF unsupported Partially Incorporeal
0858761207463e061c01b1d4 XPHB unsupported Ranger Beast Master L3 / Beast Master
  8c7f7b598d1e466aac0061a8 XPHB unsupported Primal Companion
  63643f4291f95e1045f3b61a XPHB unsupported The Beast in Combat
  86916715c7044e6b0bb5a8a4 XPHB unsupported Restoring or Replacing the Beast
1c3045ca7868c3acee7a62ca XPHB unsupported Ranger Beast Master L3 / Primal Companion
  cc7cb1bee51dca0cf4ec4a96 XPHB unsupported The Beast in Combat
  439994c512bdf7fd924a1dba XPHB unsupported Restoring or Replacing the Beast
934cfc3d1ab523d2478737cb XPHB unsupported Ranger Beast Master L7 / Exceptional Training
91947d11ba9efae33e7bcbab XPHB unsupported Ranger Beast Master L11 / Bestial Fury
8ad8cc37f9c4a9d4417f80ca XPHB unsupported Ranger Beast Master L15 / Share Spells
1fedc9dc5e25f6d30c0f2dfb XPHB unsupported Ranger Fey Wanderer L3 / Fey Wanderer
  fd80a46f57a2b8547d6cf373 XPHB unsupported Dreadful Strikes
  9f2216d709eec46965edd9a2 XPHB unsupported Fey Wanderer Spells
  112f9f2d7bf35a17bf5ca11c XPHB situational Otherworldly Glamour
ae60a787fdabe2aaabe27728 XPHB unsupported Ranger Fey Wanderer L3 / Dreadful Strikes
56425bc9bda010628707f421 XPHB unsupported Ranger Fey Wanderer L3 / Fey Wanderer Spells
a04c690d6553ab6c1e0843b4 XPHB situational Ranger Fey Wanderer L3 / Otherworldly Glamour
bbdcb76df5c0dd34969a51f3 XPHB unsupported Ranger Fey Wanderer L7 / Beguiling Twist
28da4f0e4c79cf8ead88918d XPHB unsupported Ranger Fey Wanderer L11 / Fey Reinforcements
c4e69165f97998db9117ce33 XPHB partial Ranger Fey Wanderer L15 / Misty Wanderer
72fd5f33e18313a2d9ba5bcd XPHB situational Ranger Gloom Stalker L3 / Dread Ambusher
  227de65fce02296810d5e390 XPHB unsupported Ambusher's Leap
  e0cbc82b0ebeb58dc90205ab XPHB unsupported Dreadful Strike
  2f922e3c7a9316ea02958dc3 XPHB unsupported Initiative Bonus
cde20e8624e081b642a54905 XPHB unsupported Ranger Gloom Stalker L3 / Gloom Stalker
  b2a0414483ea677b8208b172 XPHB situational Dread Ambusher
  d9e4a10df88bacfb584dfc79 XPHB unsupported Ambusher's Leap
  f2981a3d6e578d8f08b5b9df XPHB unsupported Dreadful Strike
  fbdf3c664e8347492e052a6a XPHB unsupported Initiative Bonus
  74f86a3bff54edda4ca30c6c XPHB unsupported Gloom Stalker Spells
  d11a4f50ac36a345e2487636 XPHB unsupported Umbral Sight
15ee7b8ac354a450bcef2aaa XPHB unsupported Ranger Gloom Stalker L3 / Gloom Stalker Spells
78db7a06d77da8c52340a416 XPHB unsupported Ranger Gloom Stalker L3 / Umbral Sight
def05358813d24a24e1da1ff XPHB partial Ranger Gloom Stalker L7 / Iron Mind
21aeeb85acbd3a012095dbab XPHB unsupported Ranger Gloom Stalker L11 / Stalker's Flurry
  9dc215b9f5e8b5da5555e6b5 XPHB unsupported Sudden Strike
  5df6150a46371923713a9390 XPHB unsupported Mass Fear
07081c5c35042e585be4f4dd XPHB unsupported Ranger Gloom Stalker L15 / Shadowy Dodge
97f57d174821326d39aa46ec XPHB unsupported Ranger Hunter L3 / Hunter
  bda3cc35b3b1b674b23bd223 XPHB unsupported Hunter's Prey
  0ff53cca4e283dc6662cd870 XPHB unsupported Colossus Slayer
  b5b067f0f0f5332b8188b4da XPHB unsupported Horde Breaker
  3303712066bbd6285e47c486 XPHB unsupported Hunter's Lore
81972f64a61f77c925565036 XPHB unsupported Ranger Hunter L3 / Hunter's Lore
116bc73b869972d664ad47b0 XPHB unsupported Ranger Hunter L3 / Hunter's Prey
  3e849c3b470ad5a4e1a12897 XPHB unsupported Colossus Slayer
  73e7b87b96f22f99ed0afaae XPHB unsupported Horde Breaker
86ad449fff28aab10e1df993 XPHB unsupported Ranger Hunter L7 / Defensive Tactics
  40bb207d26f5de4ad72bd106 XPHB unsupported Escape the Horde
  56bc1517149bb4bc6ee4a484 XPHB unsupported Multiattack Defense
514eeea0ec8a50ae49bd5797 XPHB unsupported Ranger Hunter L11 / Superior Hunter's Prey
3464b0e498cd272d019d42fb XPHB unsupported Ranger Hunter L15 / Superior Hunter's Defense
9ca4f00f5cc3ee2038f85bcc PHB unsupported Rogue Arcane Trickster L3 / Arcane Trickster
  e519d128aeb1441631c268e8 PHB partial Spellcasting
  50bf2c2d9b3d4845242be3ba PHB unsupported Cantrips
  3d7fc15d2a1f1abab01bc651 PHB unsupported Spell Slots
  1cf07861f7063ba16570280d PHB unsupported Spells Known of 1st-Level and Higher
  941213c08541797ca02f6e6f PHB unsupported Spellcasting Ability
  053db5393f7ac8e732e49bb6 PHB unsupported Spell
  5caa455ac54eb66da92ec233 PHB unsupported Spell
  052517956140455f74873039 PHB unsupported Mage Hand Legerdemain
0e0724fff09f3250405b6a6c PHB unsupported Rogue Arcane Trickster L3 / Mage Hand Legerdemain
c425284acce0c19693fbf275 PHB partial Rogue Arcane Trickster L3 / Spellcasting
  4150610ceecca304b91ebaca PHB unsupported Cantrips
  87e74f742b3cea23dd4de91d PHB unsupported Spell Slots
  6f531954c03d765fc09e0f76 PHB unsupported Spells Known of 1st-Level and Higher
  ed03372361524045cc9de793 PHB unsupported Spellcasting Ability
  f5eddbc137f1fa13c5e66edd PHB unsupported Spell
  e70406da569103bb92d80f18 PHB unsupported Spell
3b438fead2827377aa924f02 PHB unsupported Rogue Arcane Trickster L9 / Magical Ambush
f33aaf61fb3eff6f522f11b7 PHB unsupported Rogue Arcane Trickster L13 / Versatile Trickster
27b5a3ab19d9a08a2d3248c8 PHB unsupported Rogue Arcane Trickster L17 / Spell Thief
c5c61f1c95cad9a51259fa6d PHB unsupported Rogue Assassin L3 / Assassin
  d88e3ac49d54a7295d3eac1c PHB situational Assassinate
  70745a2a4a7f342b2a51a1d3 PHB unsupported Bonus Proficiencies
c94fea9e6c9c451b8b024e74 PHB situational Rogue Assassin L3 / Assassinate
7879ef396de40d5178964966 PHB unsupported Rogue Assassin L3 / Bonus Proficiencies
3c7649108962ac7bba725513 PHB unsupported Rogue Assassin L9 / Infiltration Expertise
3fb983a6e31d45e1c17d3fbb PHB unsupported Rogue Assassin L13 / Impostor
51f2f7023615d05b45c7b5f7 PHB unsupported Rogue Assassin L17 / Death Strike
683e129655dd0a26d802fb88 PHB unsupported Rogue Thief L3 / Thief
  d8a9d59d61cd8920dcb07e21 PHB unsupported Fast Hands
  b6ffc8384addda7e8492c2c0 PHB unsupported Second-Story Work
c9b2961f5897ce4bebc47cd2 PHB unsupported Rogue Thief L3 / Fast Hands
871cbe48fd01ac05795fb9c9 PHB unsupported Rogue Thief L3 / Second-Story Work
c7ad737ff2fab2472314ad69 PHB unsupported Rogue Thief L9 / Supreme Sneak
58537eda66f1c13dfcc0c9df PHB unsupported Rogue Thief L13 / Use Magic Device
5995aaa357c3e62da93b9cc6 PHB unsupported Rogue Thief L17 / Thief's Reflexes
6ae00501df22530eabf399f2 TCE unsupported Rogue Phantom L3 / Phantom
  a33ce3c1aaef5c8588dae67a TCE unsupported Whispers of the Dead
  5a8be712e43195e1ab6e848e TCE unsupported Wails from the Grave
3530ba29a38cb6a840ddefda TCE unsupported Rogue Phantom L3 / Wails from the Grave
bfda96e0eed7d2074452f754 TCE unsupported Rogue Phantom L3 / Whispers of the Dead
539528adfaacd5a7c0eaca94 TCE unsupported Rogue Phantom L9 / Tokens of the Departed
a0ecf521bc94085d628d3cae TCE unsupported Rogue Phantom L13 / Ghost Walk
12edd2951ecdfcbeb198b6c5 TCE unsupported Rogue Phantom L17 / Death's Friend
cda31737d5173205991c9c2a TCE partial Rogue Soulknife L3 / Psi-Bolstered Knack
9fa8f1c3d1dee2ec8b3ef3f7 TCE unsupported Rogue Soulknife L3 / Psychic Whispers
4ad5e3751ed6f194a743d04f TCE unsupported Rogue Soulknife L3 / Soulknife
  618e6420b520b0f14726e4d5 TCE choice Psionic Power
  5df2eef52d9744be9d48f0e3 TCE partial Psi-Bolstered Knack
  3f4b0ec6250c00f1d6714153 TCE unsupported Psychic Whispers
  494e717cf139a76d763447e1 TCE unsupported Psychic Blades
fb9459855ca7202ba2765942 TCE choice Rogue Soulknife L3 / Psionic Power
  bcd97d50bd1c2c47d9967cd1 TCE partial Psi-Bolstered Knack
  247b95119697b4f21df7836a TCE unsupported Psychic Whispers
87095b779fb5ab41ff2a7868 TCE unsupported Rogue Soulknife L3 / Psychic Blades
32e581cf30ea892cbaf993fb TCE unsupported Rogue Soulknife L9 / Homing Strikes
3c8aa06d97d9c288d9bbb393 TCE unsupported Rogue Soulknife L9 / Psychic Teleportation
4449e3da305d9a83ec4915c6 TCE choice Rogue Soulknife L9 / Soul Blades
  34928726247f2c16f1123209 TCE unsupported Homing Strikes
  91a07ee63bbe4e220eb56e5a TCE unsupported Psychic Teleportation
1f37f9e5fc361183e8ddc4b6 TCE situational Rogue Soulknife L13 / Psychic Veil
4cee307853e7f96dbfdf4796 TCE partial Rogue Soulknife L17 / Rend Mind
b13fbc48fd77b4b7cdbd0bac XGE unsupported Rogue Inquisitive L3 / Inquisitive
  6801987579746609ab2ef3e1 XGE unsupported Ear for Deceit
  233eedfcfbaa20a09ae3ae1c XGE unsupported Eye for Detail
  5c40fb7b2b6426e3025d4cf6 XGE unsupported Insightful Fighting
8d5c4a40d1174e877ced3e10 XGE unsupported Rogue Inquisitive L3 / Ear for Deceit
ef7f667d4e39dfb97efd0d25 XGE unsupported Rogue Inquisitive L3 / Eye for Detail
e8b2a2cadab766dd307dd12a XGE unsupported Rogue Inquisitive L3 / Insightful Fighting
52f9cac6400c05fa4b72a44c XGE unsupported Rogue Inquisitive L9 / Steady Eye
ddf11b04778213a4813bcea4 XGE unsupported Rogue Inquisitive L13 / Unerring Eye
b568bc9d1823673a3a7ec96c XGE unsupported Rogue Inquisitive L17 / Eye for Weakness
985ed95931657a37aa5aecaa XGE unsupported Rogue Mastermind L3 / Mastermind
  7dead509e0ddf20176acd08b XGE unsupported Master of Intrigue
  6848f85b4d0d6af9350de1cc XGE unsupported Master of Tactics
13ea8f4918040723ebc96f54 XGE unsupported Rogue Mastermind L3 / Master of Intrigue
d548e011f6a9291929c22552 XGE unsupported Rogue Mastermind L3 / Master of Tactics
eb0bbf1d826243a3a1ffeb5f XGE unsupported Rogue Mastermind L9 / Insightful Manipulator
2fa892ef7522cde669104bf7 XGE unsupported Rogue Mastermind L13 / Misdirection
17f9b88fc65c4a810aeab1aa XGE unsupported Rogue Mastermind L17 / Soul of Deceit
f5e0672a565d6cd0c836c49b XGE unsupported Rogue Scout L3 / Scout
  0435524724d78634caadfb30 XGE unsupported Skirmisher
  7d58c8eabbdfa28ceceb994d XGE unsupported Survivalist
c9ef16c635906782f0c4ae36 XGE unsupported Rogue Scout L3 / Skirmisher
b3ae7badecf498fdc7e1c437 XGE unsupported Rogue Scout L3 / Survivalist
cd96d14e0ce9250d5584157e XGE unsupported Rogue Scout L9 / Superior Mobility
3a607f398413d1795ce9a90e XGE unsupported Rogue Scout L13 / Ambush Master
f17e240fe9f03a12517ad253 XGE unsupported Rogue Scout L17 / Sudden Strike
09023f98072d963ff32817ed XGE unsupported Rogue Swashbuckler L3 / Swashbuckler
  5e382978be5bbd97f8ce63dd XGE unsupported Fancy Footwork
  700946865083ffe3a0b8b2e6 XGE situational Rakish Audacity
5d9c43028a26126301013520 XGE unsupported Rogue Swashbuckler L3 / Fancy Footwork
bc289891ae8a3bd0461be3a9 XGE situational Rogue Swashbuckler L3 / Rakish Audacity
e17370f67a182e82898eb79b XGE unsupported Rogue Swashbuckler L9 / Panache
04810a49dcf598ee1f550b9a XGE unsupported Rogue Swashbuckler L13 / Elegant Maneuver
522a29d8bbf2d421e1384342 XGE unsupported Rogue Swashbuckler L17 / Master Duelist
4110d50f092ae238e8bc07e5 FRHoF unsupported Rogue Scion of the Three L3 / Bloodthirst
f0dfe4bf68a4716f6e0c3ee2 FRHoF unsupported Rogue Scion of the Three L3 / Dread Allegiance
4c1f0919a7c444cb90fb3239 FRHoF unsupported Rogue Scion of the Three L3 / Scion of the Three
  98fba60fc7d40283223d44d4 FRHoF unsupported Bloodthirst
  505ff668004d3145a7b86424 FRHoF unsupported Dread Allegiance
731c961131de2c0a72c97c60 FRHoF unsupported Rogue Scion of the Three L9 / Strike Fear
  10d66aa81ed61877ec8b787f FRHoF unsupported Terrify (Cost: {@dice 1d6})
337443734de76ac9e96fe1d1 FRHoF unsupported Rogue Scion of the Three L13 / Aura of Malevolence
5f1206c565da21a3cc953a61 FRHoF unsupported Rogue Scion of the Three L17 / Dread Incarnate
  134882c9b4d34423b8169058 FRHoF unsupported Cutthroat
  5cc7785f08f3aeb0167a5339 FRHoF unsupported Murderous Intent
80f2d05cb6210681d3229b38 XPHB unsupported Rogue Arcane Trickster L3 / Arcane Trickster
  b4fc9b94e60da62f006be119 XPHB partial Spellcasting
  9fe03fc3d875c84780aa0886 XPHB unsupported Cantrips
  59c1ebbc71fdb83ef0c56323 XPHB unsupported Spell Slots
  8267e316a481e0eb5e27b005 XPHB unsupported Prepared Spells of 1st+ Level
  5eb90f722199281f685f58a9 XPHB unsupported Changing Your Prepared Spells
  fe61f2fca157546e0acceb1a XPHB unsupported Spellcasting Ability
  482b47d215467bd3773fe36b XPHB unsupported Spellcasting Focus
  ce37d357018477e01356e285 XPHB unsupported Mage Hand Legerdemain
be3503d56e3f02d7b29e85c7 XPHB unsupported Rogue Arcane Trickster L3 / Mage Hand Legerdemain
298797bd29a02dc4cc2d2e87 XPHB partial Rogue Arcane Trickster L3 / Spellcasting
  2c8d5adc7f726fac3e2a05ac XPHB unsupported Cantrips
  9097b766277b9f5365916f96 XPHB unsupported Spell Slots
  7571b0a0fff403c659dc8c3b XPHB unsupported Prepared Spells of 1st+ Level
  f8cb4b3e52869dfca7ab1668 XPHB unsupported Changing Your Prepared Spells
  7cc55c17059495409691effb XPHB unsupported Spellcasting Ability
  6d63dc5e426e53079ba4ec81 XPHB unsupported Spellcasting Focus
6b1e6ef1279fe2d294bd23df XPHB unsupported Rogue Arcane Trickster L9 / Magical Ambush
991fe8a692d60d5e2af8b0db XPHB unsupported Rogue Arcane Trickster L13 / Versatile Trickster
f738cb5c352319c0d655b9cd XPHB unsupported Rogue Arcane Trickster L17 / Spell Thief
4b4875e96772815a721f8aab XPHB unsupported Rogue Assassin L3 / Assassin
  3887ca3c624ddb7031441ad6 XPHB situational Assassinate
  4a9c6274711b273db423564e XPHB unsupported Initiative
  ad95fcb6856f7e3bd1520ffe XPHB unsupported Surprising Strikes
  086b7bcf0f7b36fadb927b34 XPHB partial Assassin's Tools
c56b428ad027659e030805ae XPHB partial Rogue Assassin L3 / Assassin's Tools
e0f6f1e79320bc0dc3584e32 XPHB situational Rogue Assassin L3 / Assassinate
  7e651be36219cbc271cb1811 XPHB unsupported Initiative
  1d6258e95a94cf7eccbf659b XPHB unsupported Surprising Strikes
b263c1c2bace721eb1462435 XPHB unsupported Rogue Assassin L9 / Infiltration Expertise
  721a8ac0ea3e64e52be99a97 XPHB unsupported Masterful Mimicry
  2fe055aba0dca289613fb7ec XPHB unsupported Roving Aim
c02a61bd3eb85559a860de11 XPHB unsupported Rogue Assassin L13 / Envenom Weapons
7e207393459f6dc63b1fd7b9 XPHB unsupported Rogue Assassin L17 / Death Strike
0dc239b16017b713e2c63969 XPHB unsupported Rogue Soulknife L3 / Soulknife
  a660c9ef6576c3c40d54687e XPHB partial Psionic Power
  acaa215caa5279c213171a15 XPHB partial Psi-Bolstered Knack
  e87fc31e0c281660ccf94716 XPHB partial Psychic Whispers
  dae3e11e1756475372b81340 XPHB unsupported Psychic Blades
  fd2a81865a3725441b17c552 XPHB unsupported Psychic Blade
365208f9ae20dd4d5c2e4368 XPHB partial Rogue Soulknife L3 / Psionic Power
  6f79855a0ce80e50fd700751 XPHB partial Psi-Bolstered Knack
  a42d01381d50863a6d8b6c10 XPHB partial Psychic Whispers
2f1599d73eeabc15ba25253d XPHB unsupported Rogue Soulknife L3 / Psychic Blades
  23e59c7d3cace21849e829b8 XPHB unsupported Psychic Blade
fe62a656b3105c6779cb66b8 XPHB partial Rogue Soulknife L3 / Psi-Bolstered Knack
a5e59df671be4e1d15747ce3 XPHB partial Rogue Soulknife L3 / Psychic Whispers
03fa20c4213ca4e35af10b39 XPHB partial Rogue Soulknife L9 / Homing Strikes
70f8e91b69e85e6eca6a4d02 XPHB partial Rogue Soulknife L9 / Psychic Teleportation
28012a13a2e954541d27411b XPHB unsupported Rogue Soulknife L9 / Soul Blades
  92bd3a698cfe865e79980835 XPHB partial Homing Strikes
  92880413a1244d90170ce979 XPHB partial Psychic Teleportation
fd94247287e63c3d6dabe0ca XPHB partial Rogue Soulknife L13 / Psychic Veil
51ccc792f6ae5f8bd1e841dc XPHB partial Rogue Soulknife L17 / Rend Mind
cae71f9748c34d736d563460 XPHB unsupported Rogue Thief L3 / Fast Hands
  4defae4467fc46b4a1847fe4 XPHB unsupported Sleight of Hand
  27ca1e698c0f96919265b200 XPHB unsupported Use an Object
189c0a9dc5f163d6d0358653 XPHB partial Rogue Thief L3 / Second-Story Work
  f5a1cb69d70e7d6da3b20376 XPHB unsupported Climber
  3b40c2234528112fad27b6e9 XPHB unsupported Jumper
25646bc144384310b5db5f53 XPHB unsupported Rogue Thief L3 / Thief
  2f875a2a1ce86ebce89a6be0 XPHB unsupported Fast Hands
  ad39836bc563dccc2a4f81b8 XPHB unsupported Sleight of Hand
  c8d88938c092a17ffd9838f8 XPHB unsupported Use an Object
  9c94be6d2e0f6e81235a5fd9 XPHB partial Second-Story Work
  2125afe00e95f09409f752e1 XPHB unsupported Climber
  a9f3a6d4ca01a20d8030e688 XPHB unsupported Jumper
62c81b05a705a9ec9afe6825 XPHB unsupported Rogue Thief L9 / Supreme Sneak
  44b95a1324f0fd625d854218 XPHB unsupported Stealth Attack (Cost: 1d6)
bb15f1b6ed726bd3d41d2319 XPHB unsupported Rogue Thief L13 / Use Magic Device
  06b54b186abe821d6907af89 XPHB unsupported Attunement
  6f374dd58e3211dbc740b8b7 XPHB unsupported Charges
  b478029d6ded560416b4fca1 XPHB unsupported Scrolls
635ae2d28d7d5e0e4f929b79 XPHB unsupported Rogue Thief L17 / Thief's Reflexes
2138036959ac0147d9f8641e DSotDQ unsupported Sorcerer Lunar L1 / Lunar Sorcery
  18757d51cef31d1aa7cd1d63 DSotDQ unsupported Lunar Embodiment
  66e0419f3453e7a9d2627271 DSotDQ unsupported Moon Fire
db5a060484c4b51f80fd5f94 DSotDQ unsupported Sorcerer Lunar L1 / Lunar Embodiment
4226864ac31c64328bb85df6 DSotDQ unsupported Sorcerer Lunar L1 / Moon Fire
5a3083f4d74cfab5dc76e8dc DSotDQ unsupported Sorcerer Lunar L6 / Lunar Boons
  ac4ae267d7e9ead9cc8317a7 DSotDQ unsupported Full Moon
  1666d8a3d2135ac08c31d5b9 DSotDQ unsupported New Moon
  309386376e7c9a9687d3f7ff DSotDQ unsupported Crescent Moon
9d85490e4cfac7ebd9b67430 DSotDQ partial Sorcerer Lunar L6 / Waxing and Waning
78dc617c060a12e32686b19e DSotDQ unsupported Sorcerer Lunar L14 / Lunar Empowerment
  a6449a4b4b33dadc9d41ceaf DSotDQ unsupported Full Moon
  c3ca473894ab6be3909ede6e DSotDQ unsupported New Moon
  909a7f5159a7635a00b880b7 DSotDQ unsupported Crescent Moon
d53c0c535f0752c21417d1f7 DSotDQ unsupported Sorcerer Lunar L18 / Lunar Phenomenon
  59deb86b7bd585a0700edd1e DSotDQ unsupported Full Moon
  bcbb7f8fc4bff0601e755d62 DSotDQ unsupported New Moon
  d20b2f7aa00e6f814615f372 DSotDQ unsupported Crescent Moon
a439d5ccd6a1cdd98a4dc1b3 PHB unsupported Sorcerer Draconic L1 / Draconic Bloodline
  6fadd3bb2c31e272d647e39d PHB unsupported Dragon Ancestor
  bfe51193c2c4f43ae6cb53f0 PHB situational Draconic Resilience
f10b08c180ef1b999f1c988e PHB situational Sorcerer Draconic L1 / Draconic Resilience
8470f11ee68eee8e527ab807 PHB unsupported Sorcerer Draconic L1 / Dragon Ancestor
1fdff3bea43ed3d1e9284796 PHB partial Sorcerer Draconic L6 / Elemental Affinity
54ba0f578c4afb3fec4cb82f PHB situational Sorcerer Draconic L14 / Dragon Wings
24ae6434db8d24da9affa4e2 PHB partial Sorcerer Draconic L18 / Draconic Presence
65b2316d209a8074283ca60b PHB unsupported Sorcerer Wild L1 / Wild Magic
  06b22601d2f1a1c0aa0b4eed PHB unsupported Wild Magic Surge
  1703fd4b8db9da4af7db9532 PHB unsupported Tides of Chaos
3239fafe0a0f9ab66874a4b5 PHB unsupported Sorcerer Wild L1 / Tides of Chaos
6b0a51d97abe530c8ff344fa PHB unsupported Sorcerer Wild L1 / Wild Magic Surge
c3ad0a36693047dca980afe8 PHB partial Sorcerer Wild L6 / Bend Luck
223cd5d0a4dee6c66f886923 PHB unsupported Sorcerer Wild L14 / Controlled Chaos
b97dfc8f02a4675ba7a07392 PHB unsupported Sorcerer Wild L18 / Spell Bombardment
489e385344728b4ca0d86b7f PSK unsupported Sorcerer Pyromancer (PSK) L1 / Pyromancer (PSK)
  5cfc00ac02ce7c5b71e089ad PSK unsupported Heart of Fire
3f7701d4e7f1b5e990e7c5ef PSK unsupported Sorcerer Pyromancer (PSK) L1 / Heart of Fire
335f2d049632442f2b5881ed PSK unsupported Sorcerer Pyromancer (PSK) L6 / Fire in the Veins
7d3f3947e9d39ff0c5f90b58 PSK unsupported Sorcerer Pyromancer (PSK) L14 / Pyromancer's Fury
708f69bd4f1952e840c7d13c PSK unsupported Sorcerer Pyromancer (PSK) L18 / Fiery Soul
10c2eaf6af77968e7e35768f TCE unsupported Sorcerer Aberrant Mind L1 / Aberrant Mind
  53d3b9919a155086537141e2 TCE unsupported Psionic Spells
  3cc09d12c96f8e539d09d656 TCE unsupported Telepathic Speech
ccd799a4eb727be6e2a5272c TCE unsupported Sorcerer Aberrant Mind L1 / Psionic Spells
46a202a895827c27a4c20679 TCE unsupported Sorcerer Aberrant Mind L1 / Telepathic Speech
7d862a9e6fcee75bf4ab456c TCE unsupported Sorcerer Aberrant Mind L6 / Psionic Sorcery
c63fe704efaa57270c3fb5f7 TCE situational Sorcerer Aberrant Mind L6 / Psychic Defenses
9f585d7d424264ff8b366f41 TCE unsupported Sorcerer Aberrant Mind L14 / Revelation in Flesh
5efe016d10b19c2b80b2fed5 TCE unsupported Sorcerer Aberrant Mind L18 / Warping Implosion
8c298b0cc3c24f48661a98a7 TCE unsupported Sorcerer Clockwork Soul L1 / Clockwork Soul
  4ef1adec17b526a15c072bd8 TCE unsupported Clockwork Magic
  cbabbf19e7def74890445178 TCE partial Restore Balance
e5962be52481a8febe185748 TCE unsupported Sorcerer Clockwork Soul L1 / Clockwork Magic
5a346164eb32c195cbf7e116 TCE partial Sorcerer Clockwork Soul L1 / Restore Balance
6fb94c022b5ba9efaff6332d TCE partial Sorcerer Clockwork Soul L6 / Bastion of Law
1089130161ca7c191b9244d0 TCE situational Sorcerer Clockwork Soul L14 / Trance of Order
05b4c4379dcfe42415d6147b TCE unsupported Sorcerer Clockwork Soul L18 / Clockwork Cavalcade
58fd450dc6a6933093af33f8 XGE unsupported Sorcerer Divine Soul L1 / Divine Soul
  3c813f3d04d4fcb91fec172c XGE unsupported Divine Magic
  7560c5840d337912e68f0b36 XGE unsupported Favored by the Gods
66886ecf261edbe3889daf6e XGE unsupported Sorcerer Divine Soul L1 / Divine Magic
b5570bfbad014547b73b0cf8 XGE unsupported Sorcerer Divine Soul L1 / Favored by the Gods
dd2af448093e6aff01a17fd5 XGE partial Sorcerer Divine Soul L6 / Empowered Healing
bdb1ba452ea6553f93332801 XGE unsupported Sorcerer Divine Soul L14 / Otherworldly Wings
ec4e88c14a06555fe8f453e1 XGE unsupported Sorcerer Divine Soul L18 / Unearthly Recovery
3ccff6e9beeb9a03578ce655 XGE unsupported Sorcerer Shadow L1 / Shadow Magic
  1798ad13523443c0b31dfdb8 XGE unsupported Eyes of the Dark
  aa7e79570b6436ac831a0093 XGE unsupported Strength of the Grave
9abe31636fd838d7f4833195 XGE unsupported Sorcerer Shadow L1 / Eyes of the Dark
a44f51a4b576dcf30858752e XGE unsupported Sorcerer Shadow L1 / Strength of the Grave
b3b7406298f49709287aa48e XGE partial Sorcerer Shadow L6 / Hound of Ill Omen
bd9225eb191d993cc60a75ac XGE unsupported Sorcerer Shadow L14 / Shadow Walk
85b5f2334d840c16081c6ad6 XGE partial Sorcerer Shadow L18 / Umbral Form
e74c4d28ca0aef4fcbb4916a XGE unsupported Sorcerer Storm L1 / Storm Sorcery
  8edbb1fb0f9916b49a3fc75b XGE unsupported Wind Speaker
  e60ceb652769564a2cc70a91 XGE unsupported Tempestuous Magic
3c444ea527c3a143c0f04bca XGE unsupported Sorcerer Storm L1 / Tempestuous Magic
fdc78258429d84199b68ee92 XGE unsupported Sorcerer Storm L1 / Wind Speaker
daec1824f6affed345eb3594 XGE unsupported Sorcerer Storm L6 / Heart of the Storm
2e53e3340e814a0cd803da4f XGE unsupported Sorcerer Storm L6 / Storm Guide
943892c879e15709917ce0a7 XGE unsupported Sorcerer Storm L14 / Storm's Fury
069754faf5853e8f3e97a304 XGE unsupported Sorcerer Storm L18 / Wind Soul
87fa31037bc3a64a9b646710 DSotDQ unsupported Sorcerer Lunar L3 / Lunar Sorcery
  c7dd3dbcf16e53a8b4d38532 DSotDQ unsupported Lunar Embodiment
  6b272b08787603f1f4f80740 DSotDQ unsupported Moon Fire
64afe10b312324ef699170ff FRHoF unsupported Sorcerer Spellfire L3 / Bolstering Flames
1cdd5c6e37bd7fe7d078e0e9 FRHoF unsupported Sorcerer Spellfire L3 / Radiant Fire
a8854c7105b9c8e218156822 FRHoF unsupported Sorcerer Spellfire L3 / Spellfire Burst
  c78a41e72b3cfdd31e3e249b FRHoF unsupported Bolstering Flames
  c352e947665abf115dcdc2f7 FRHoF unsupported Radiant Fire
73595bd6fa6f4c3a8000b253 FRHoF unsupported Sorcerer Spellfire L3 / Spellfire Sorcery
  0b738dac00913e4c9b7aaa58 FRHoF unsupported Spellfire Burst
  0e4784485471eada226d3c9b FRHoF unsupported Bolstering Flames
  3a9def2b0c983f21bea107ed FRHoF unsupported Radiant Fire
  7cf2d654dce1ae4e2d2ba461 FRHoF unsupported Spellfire Spells
e380f233878e1bd56edf5d62 FRHoF unsupported Sorcerer Spellfire L3 / Spellfire Spells
e8865ebeb8ecd67279b7d627 FRHoF unsupported Sorcerer Spellfire L6 / Absorb Spells
7a805e04dee9b497d7a63bb2 FRHoF unsupported Sorcerer Spellfire L14 / Honed Spellfire
3303e04d06aa70b506778624 FRHoF partial Sorcerer Spellfire L18 / Crown of Spellfire
  cbdf6840da13ae0e43c426ed FRHoF unsupported Burning Life Force
  e2562aa72b87f82bcb670875 FRHoF unsupported Flight
  682014c3f783d709d8c29943 FRHoF unsupported Spell Avoidance
8994270e7277d1484499e103 PHB unsupported Sorcerer Draconic L3 / Draconic Bloodline
  8e07d505126ab365864e180d PHB unsupported Dragon Ancestor
  a8939299238f29ec6607d57e PHB situational Draconic Resilience
2b4e974d25b66f1298cfc4ab PHB unsupported Sorcerer Wild L3 / Wild Magic
  0dbd9839fcc366b774311ba3 PHB unsupported Wild Magic Surge
  e2e52932e7dea88282f4666c PHB unsupported Tides of Chaos
db0568ceea51af1ae85b1e6a PSK unsupported Sorcerer Pyromancer (PSK) L3 / Pyromancer (PSK)
  6400fb41abc764f73695bf4b PSK unsupported Heart of Fire
89b925fdf82c9a53027fa3d9 TCE unsupported Sorcerer Aberrant Mind L3 / Aberrant Mind
  1a096ee271f05f9944bccf01 TCE unsupported Psionic Spells
  12ca5588f21361b187550a16 TCE unsupported Telepathic Speech
c0fba1fedaa3404af43c8878 TCE unsupported Sorcerer Clockwork Soul L3 / Clockwork Soul
  5d3a0b8bde1532131d912dd0 TCE unsupported Clockwork Magic
  2a0a592f9a91008c9beea2ca TCE partial Restore Balance
30e6299373b4cb75904df135 XGE unsupported Sorcerer Divine Soul L3 / Divine Soul
  0e7b28a9eb3ade6c2107148f XGE unsupported Divine Magic
  0cf5e8d12a85c5067f66fd5e XGE unsupported Favored by the Gods
82d2c78d60d65e60732337d8 XGE unsupported Sorcerer Shadow L3 / Shadow Magic
  1114edb182fc4028a6e80ef5 XGE unsupported Eyes of the Dark
  4eb5e7399758d2d706bf4915 XGE unsupported Strength of the Grave
0cf85ed8c8c95652e985d3b0 XGE unsupported Sorcerer Storm L3 / Storm Sorcery
  872934926647f9ad2cb4bc8b XGE unsupported Wind Speaker
  38dfc50fd9824f1f49c5d365 XGE unsupported Tempestuous Magic
07f95a02d4cd1fdd2b5a7326 XPHB unsupported Sorcerer Aberrant L3 / Aberrant Sorcery
  855d0cb7c1143cb0c195cae0 XPHB unsupported Psionic Spells
  f4e97144ea10f07257bfc091 XPHB unsupported Telepathic Speech
14e9182668bf30ac22ce62ab XPHB unsupported Sorcerer Aberrant L3 / Psionic Spells
f87155fb9e4df30454c491d9 XPHB unsupported Sorcerer Aberrant L3 / Telepathic Speech
ca0a6c2b95e06bf7833ae71c XPHB unsupported Sorcerer Aberrant L6 / Psionic Sorcery
d4806ca13e4ff9c612ea5bc3 XPHB situational Sorcerer Aberrant L6 / Psychic Defenses
a2661bce8ec0eda5d0742406 XPHB unsupported Sorcerer Aberrant L14 / Revelation in Flesh
  164f9cde9917782e31047344 XPHB unsupported Aquatic Adaptation
  586ddd62ea1c1910ea5a1cc9 XPHB unsupported Glistening Flight
  e3d73a601019f93f23be3580 XPHB unsupported See the Invisible
  44709ecfeee839d4e4d822fd XPHB unsupported Wormlike Movement
25f4e928fd8741ffe4faaabd XPHB partial Sorcerer Aberrant L18 / Warping Implosion
2f8c570fc18526c3a7a256fd XPHB unsupported Sorcerer Clockwork L3 / Clockwork Sorcery
  1ac32a94344c31d02059091b XPHB unsupported Clockwork Spells
  106bf556ac9401902ea37702 XPHB partial Restore Balance
6ad0f3140c548b96a09eaeb9 XPHB unsupported Sorcerer Clockwork L3 / Clockwork Spells
c1635e8d7195fb81680f2aff XPHB partial Sorcerer Clockwork L3 / Restore Balance
14556d7eb21c5c1fe99055f0 XPHB partial Sorcerer Clockwork L6 / Bastion of Law
daf47f4364c11b7f5beecaa9 XPHB partial Sorcerer Clockwork L14 / Trance of Order
a95de77128f052dd7ad33bdf XPHB partial Sorcerer Clockwork L18 / Clockwork Cavalcade
  c55ca873b0f22cd99b2e6a4c XPHB unsupported Heal
  2f0cb5f106c06db4f3c91530 XPHB unsupported Repair
  c5e3c42fef05b9d0a361448a XPHB unsupported Dispel
f5922279a2a087000d8edd74 XPHB unsupported Sorcerer Draconic L3 / Draconic Sorcery
  afc55e397b42071381bc068e XPHB situational Draconic Resilience
  fcec2ab6cb89ae9b77b77f1e XPHB unsupported Draconic Spells
2b5b242e906cbebccf1bc21c XPHB unsupported Sorcerer Draconic L3 / Draconic Spells
d7f1396ad15a816ee5a3b6fd XPHB situational Sorcerer Draconic L3 / Draconic Resilience
81b13663158342742d2ff17d XPHB unsupported Sorcerer Draconic L6 / Elemental Affinity
205b1b9a39aa4f6015bf3ded XPHB partial Sorcerer Draconic L14 / Dragon Wings
9ebaa6215d128973e11ea639 XPHB partial Sorcerer Draconic L18 / Dragon Companion
72e7f47dc4f74d123dcfb605 XPHB unsupported Sorcerer Wild Magic L3 / Wild Magic Sorcery
  c35164126def9e7e3495338d XPHB unsupported Wild Magic Surge
  1965a2495226de7039dfedc7 XPHB unsupported Tides of Chaos
c439a7e2fa4b8eb19be737b6 XPHB unsupported Sorcerer Wild Magic L3 / Tides of Chaos
c46607fcf0ee5091fc0a026b XPHB unsupported Sorcerer Wild Magic L3 / Wild Magic Surge
af84ef189a5c19318971213f XPHB partial Sorcerer Wild Magic L6 / Bend Luck
cd9bc8c1ec21cfe35e270391 XPHB unsupported Sorcerer Wild Magic L14 / Controlled Chaos
15138b1707a5e3f2d630a23e XPHB partial Sorcerer Wild Magic L18 / Tamed Surge
d9dd66ebc9f1574ca5db1c41 PHB unsupported Warlock Archfey L1 / The Archfey
  ac2e08204517d9d5586cf834 PHB unsupported Expanded Spell List
  b5fea0f4a76a44b74d3b11e6 PHB unsupported Fey Presence
62d979a029148b22cf0a95d4 PHB unsupported Warlock Archfey L1 / Fey Presence
b5de06e468607629d7653a40 PHB unsupported Warlock Archfey L6 / Misty Escape
44b46e112efc6e1febbec840 PHB unsupported Warlock Archfey L10 / Beguiling Defenses
4f825063acab4e9c3a40f6bb PHB unsupported Warlock Archfey L14 / Dark Delirium
fa3dac1e3096aa9a1b457206 PHB unsupported Warlock Fiend L1 / The Fiend
  c04c3da07af503a64f4c04df PHB unsupported Expanded Spell List
  fd53d73bf2f31efea84f1bc3 PHB situational Dark One's Blessing
fdbf01c592d1cbca8539d087 PHB situational Warlock Fiend L1 / Dark One's Blessing
5f7f8ea3170a9b262c3b2057 PHB unsupported Warlock Fiend L6 / Dark One's Own Luck
cc1daf3fc5f979a2f2a4de9c PHB unsupported Warlock Fiend L10 / Fiendish Resilience
5748f69abaed37d348df3f4b PHB unsupported Warlock Fiend L14 / Hurl Through Hell
94fe394ab0c9c5704787cdc0 PHB unsupported Warlock Great Old One L1 / The Great Old One
  e04e1cea86d8d10864fcde0d PHB unsupported Expanded Spell List
  66744f5411afb0d6f436b7c9 PHB unsupported Awakened Mind
1611b23cc8dd943856608264 PHB unsupported Warlock Great Old One L1 / Awakened Mind
fa900c72c5ecaba0f3e1ef76 PHB unsupported Warlock Great Old One L6 / Entropic Ward
79b220e35effce884d00c9f2 PHB situational Warlock Great Old One L10 / Thought Shield
e6abd791961a65692b296da2 PHB unsupported Warlock Great Old One L14 / Create Thrall
ff262ea092f508b2226323ec SCAG unsupported Warlock Undying L1 / The Undying
  384d011c82089098016a1b8e SCAG unsupported Expanded Spell List
  1a3bc2ab088adc546d3c4398 SCAG unsupported Among the Dead
f069efa7cb80b757a6c9da1a SCAG unsupported Warlock Undying L1 / Among the Dead
2cfa2b0f13fd637278bdb5c3 SCAG unsupported Warlock Undying L6 / Defy Death
d5e7f12f6a4b518794fe86dc SCAG unsupported Warlock Undying L10 / Undying Nature
91546d22918b2e868c2ab3d1 SCAG unsupported Warlock Undying L14 / Indestructible Life
3e793be1fc4e35357510d011 TCE unsupported Warlock Fathomless L1 / The Fathomless
  232b7438ab441538f04727d7 TCE unsupported Expanded Spell List
  55ca12c4392660f05d94880d TCE unsupported Tentacle of the Deeps
  75cf8e208df4b1e5b62d3130 TCE unsupported Gift of the Sea
eea4885c7379b0fb281a5fc3 TCE unsupported Warlock Fathomless L1 / Gift of the Sea
6de61f687d7ae5369d814e0c TCE unsupported Warlock Fathomless L1 / Tentacle of the Deeps
d8eb14db4ec79cb0bd560a5a TCE unsupported Warlock Fathomless L6 / Guardian Coil
ab562d09303e1c86fb62e0dc TCE unsupported Warlock Fathomless L6 / Oceanic Soul
ffcfc35c601abde55129de51 TCE unsupported Warlock Fathomless L10 / Grasping Tentacles
ed7ab4ba1c210e8e245e0cba TCE unsupported Warlock Fathomless L14 / Fathomless Plunge
10b22866957839495900cd80 TCE unsupported Warlock Genie L1 / Bottled Respite
fac54dcd08b5cd7b3b466f72 TCE unsupported Warlock Genie L1 / Genie's Wrath
42ecc210a09353b2baffb9a6 TCE unsupported Warlock Genie L1 / The Genie
  a818436a5574bbf86534602f TCE unsupported Expanded Spell List
  5a9f6c95cf389223a2e263a1 TCE choice Genie's Vessel
  9f2d441e0505bd97ece7959f TCE unsupported Bottled Respite
  c9ffd28d51e76cf8f1379ef8 TCE unsupported Genie's Wrath
25740f55a8f44df4a8567401 TCE choice Warlock Genie L1 / Genie's Vessel
  c473684d9a07f182bda3e399 TCE unsupported Bottled Respite
  ae8e9b1af860de4ba2a0ab1d TCE unsupported Genie's Wrath
ca4b22365a9908ed1f76ef71 TCE unsupported Warlock Genie L6 / Elemental Gift
77175906e912cb28da7b7edc TCE unsupported Warlock Genie L10 / Sanctuary Vessel
b87a68c02dd52f6566c67692 TCE unsupported Warlock Genie L14 / Limited Wish
d93a2a3474322c36b0ea000d VRGR unsupported Warlock Undead L1 / The Undead
  09dbf3fc1881d8e332ceea1e VRGR unsupported Expanded Spell List
  9a3da4503df74b874c93dd04 VRGR unsupported Form of Dread
96212c36bc1e86929621d81a VRGR unsupported Warlock Undead L1 / Form of Dread
731e09db5be493654246ff24 VRGR unsupported Warlock Undead L6 / Grave Touched
46ef4f657f335e51a1a69c69 VRGR unsupported Warlock Undead L10 / Necrotic Husk
0a1d947ed95ac06772dea554 VRGR unsupported Warlock Undead L14 / Spirit Projection
9808964b77cc00520af9e77e XGE unsupported Warlock Celestial L1 / The Celestial
  45d96847d02f8438ba305f86 XGE unsupported Expanded Spell List
  4be2b39f0e31dc24a8062270 XGE unsupported Bonus Cantrips
  fbe2f8abf21b81fbf97cad3d XGE partial Healing Light
9535db5f7bf4c98cad0449d6 XGE unsupported Warlock Celestial L1 / Bonus Cantrips
bfd38969f37f2ad058908221 XGE partial Warlock Celestial L1 / Healing Light
b330fdd82c99860136bfdc40 XGE unsupported Warlock Celestial L6 / Radiant Soul
b3f3c3dc49b5243471cf740c XGE unsupported Warlock Celestial L10 / Celestial Resilience
5fb45048bfd5e7a8f2b991ae XGE unsupported Warlock Celestial L14 / Searing Vengeance
04e60e4a92e52150a639bdb0 XGE unsupported Warlock Hexblade L1 / The Hexblade
  e8d5c2188e747a0511ab345a XGE unsupported Expanded Spell List
  4afe6676b83a38ea5d7e7191 XGE unsupported Hexblade's Curse
  9dccba10420d9b48fc4483dc XGE unsupported Hex Warrior
a494af863d4602a1b31755af XGE unsupported Warlock Hexblade L1 / Hex Warrior
0e8da5030d3e6adc2164eaaf XGE unsupported Warlock Hexblade L1 / Hexblade's Curse
4b3fad36402d9c18363ba675 XGE unsupported Warlock Hexblade L6 / Accursed Specter
bfcc3304b9df65356e20cbfe XGE unsupported Warlock Hexblade L10 / Armor of Hexes
50436975fdd975885e00d7f4 XGE unsupported Warlock Hexblade L14 / Master of Hexes
51cdad27fc008b33f51b953b PHB unsupported Warlock Archfey L3 / The Archfey
  f9e652fbd029f8df127dd46d PHB unsupported Expanded Spell List
  b1195c12e6ccc0761f859885 PHB unsupported Fey Presence
641d040dd84746bbd57690f1 PHB unsupported Warlock Fiend L3 / The Fiend
  d16796a84f116b3a7a9a4374 PHB unsupported Expanded Spell List
  46d9313562f6dd153c57047b PHB situational Dark One's Blessing
33a3039097d4083cc56e20d3 PHB unsupported Warlock Great Old One L3 / The Great Old One
  d69a5ec98d7ee07619c179dd PHB unsupported Expanded Spell List
  76346cfa7042fa4bfd039726 PHB unsupported Awakened Mind
7f06edd0715d9c9b64e2a6ba SCAG unsupported Warlock Undying L3 / The Undying
  cec8af987bedd9647a814b20 SCAG unsupported Expanded Spell List
  a01a4b6a2dacaf53f96c3270 SCAG unsupported Among the Dead
d9d10e8473f3200087b288ef TCE unsupported Warlock Fathomless L3 / The Fathomless
  ac195bd5e65ede1bcc053a94 TCE unsupported Expanded Spell List
  ee3c32dd9c9b5849e94177bd TCE unsupported Tentacle of the Deeps
  11e9e42cd396e5371f9ecf80 TCE unsupported Gift of the Sea
6da1e97fe9da4a36b2cfce8b TCE unsupported Warlock Genie L3 / The Genie
  dc834215b1b66c9c92b8db86 TCE unsupported Expanded Spell List
  300ce2fae4bef84c9b00c8d8 TCE choice Genie's Vessel
  d328543a03efb7429fc8cc8a TCE unsupported Bottled Respite
  f680d2e9bc8a3aa1c4bc7a69 TCE unsupported Genie's Wrath
c5d7c5db7850e91da86d666a VRGR unsupported Warlock Undead L3 / The Undead
  68514b97df3f5758a3017f28 VRGR unsupported Expanded Spell List
  a822ff80b91e4dceef62055c VRGR unsupported Form of Dread
20958b71a3bdcfd72d325ba7 XGE unsupported Warlock Celestial L3 / The Celestial
  0359060fbb18fd999dd2779f XGE unsupported Expanded Spell List
  9f4476abed4d7c7e9efeb476 XGE unsupported Bonus Cantrips
  03a4235985ed70dd92cb5e38 XGE partial Healing Light
bb3f54887846a0d8f8052e87 XGE unsupported Warlock Hexblade L3 / The Hexblade
  b4e944db2d1095fa94174300 XGE unsupported Expanded Spell List
  8c1baaa8fae04a40fe46450d XGE unsupported Hexblade's Curse
  28035959c5ffba9739342b70 XGE unsupported Hex Warrior
a3c38220c3bfe3833c5c3288 XPHB unsupported Warlock Archfey L3 / Archfey Patron
  cb16495d12959bb68558f215 XPHB unsupported Archfey Spells
  6629e053e8e35283b4bdc521 XPHB partial Steps of the Fey
  f074e69a121aa392cb4596fa XPHB unsupported Refreshing Step
  ffee00ef50fd9a6f49148774 XPHB unsupported Taunting Step
813adcb0e70d6e5292330b5d XPHB unsupported Warlock Archfey L3 / Archfey Spells
ce4b5e88aad7183b56717c1a XPHB partial Warlock Archfey L3 / Steps of the Fey
  19b0a29b78ea36c48421adca XPHB unsupported Refreshing Step
  8a319f8d4f0c95b088d7b437 XPHB unsupported Taunting Step
d98eba6a75153dc4c5a61d30 XPHB unsupported Warlock Archfey L6 / Misty Escape
  218a7664cf7a769597c261f4 XPHB unsupported Disappearing Step
  2188feee72e447eb9ef32aae XPHB unsupported Dreadful Step
427bbf7902393e156cc2e1d0 XPHB unsupported Warlock Archfey L10 / Beguiling Defenses
3b49b15dd3c10caf7ba34051 XPHB unsupported Warlock Archfey L14 / Bewitching Magic
6cbf0a468586231f7d1797c7 XPHB unsupported Warlock Celestial L3 / Celestial Patron
  4e8b6d9b609bccfac77fbf7c XPHB unsupported Celestial Spells
  540833fca702d04ded5cd5ae XPHB partial Healing Light
f01c939d8d3534f5bf661e36 XPHB unsupported Warlock Celestial L3 / Celestial Spells
ae06ca5b51911017dc0089ed XPHB partial Warlock Celestial L3 / Healing Light
4d6f88f975badd63fe60f4d9 XPHB unsupported Warlock Celestial L6 / Radiant Soul
43191208739f32cf44bdaa1d XPHB unsupported Warlock Celestial L10 / Celestial Resilience
61d6823d2fbfd67beb47a629 XPHB unsupported Warlock Celestial L14 / Searing Vengeance
41f19e9f4adb9153830519a3 XPHB unsupported Warlock Fiend L3 / Fiend Patron
  9c58699fe46d167942af0d31 XPHB unsupported Fiend Spells
  379c0d1dc21c4e34c5149672 XPHB situational Dark One's Blessing
e440bb8dbb8b92ffd14f3010 XPHB situational Warlock Fiend L3 / Dark One's Blessing
d99097475bd8dac765589d55 XPHB unsupported Warlock Fiend L3 / Fiend Spells
ca89a01e46d945072f5eaa9f XPHB unsupported Warlock Fiend L6 / Dark One's Own Luck
81fcb068f8d8ddbc56a443c2 XPHB unsupported Warlock Fiend L10 / Fiendish Resilience
bb0239b270240acab0be76e8 XPHB unsupported Warlock Fiend L14 / Hurl Through Hell
449d2278854b306e0fe8ac15 XPHB unsupported Warlock Great Old One L3 / Great Old One Patron
  d78ddcfcd64b1903ecaa2ea0 XPHB unsupported Great Old One Spells
  cc1fbd6bd0774d8394198495 XPHB unsupported Awakened Mind
  7f2ae57a9fad4827c6f6b344 XPHB unsupported Psychic Spells
89881368c5c5385faec92d6d XPHB unsupported Warlock Great Old One L3 / Awakened Mind
a04e65ab4efe09ff3ef17bb3 XPHB unsupported Warlock Great Old One L3 / Great Old One Spells
5b617c1f816dfd80cd8ad022 XPHB unsupported Warlock Great Old One L3 / Psychic Spells
897818c4fd8cfa1c9c05e6c9 XPHB unsupported Warlock Great Old One L6 / Clairvoyant Combatant
32b23213d3fd16196e7694ef XPHB unsupported Warlock Great Old One L10 / Eldritch Hex
b941c149f1fd3bb9a6b3d26f XPHB situational Warlock Great Old One L10 / Thought Shield
95a74e02fb2ed158a95772e9 XPHB unsupported Warlock Great Old One L14 / Create Thrall
0c3b3ed8bd1d5c82d5458a11 EGW unsupported Wizard Chronurgy L2 / Chronurgy Magic
  c0c3a9a5ea6c36aff3de4da7 EGW unsupported Chronal Shift
  828c949927936537592e909a EGW unsupported Temporal Awareness
85a185ae6058a702210de146 EGW unsupported Wizard Chronurgy L2 / Chronal Shift
390cef50fa3a979e975d8fb5 EGW unsupported Wizard Chronurgy L2 / Temporal Awareness
9927a66b63384464e934c67f EGW unsupported Wizard Chronurgy L6 / Momentary Stasis
9f99f1081509c05098a187f4 EGW unsupported Wizard Chronurgy L10 / Arcane Abeyance
5c5daabe4671f275bfd68fed EGW unsupported Wizard Chronurgy L14 / Convergent Future
0d781071a891e5408db8af05 EGW unsupported Wizard Graviturgy L2 / Graviturgy Magic
  75dc210d9b746ca5d6af3b3c EGW unsupported Adjust Density
43584fe35590baabc974fbb6 EGW unsupported Wizard Graviturgy L2 / Adjust Density
10359b8fd000a825bb8a627f EGW unsupported Wizard Graviturgy L6 / Gravity Well
d8f12ba0f418d0ac75d09687 EGW unsupported Wizard Graviturgy L10 / Violent Attraction
3e9eb2044bdbb9c35ee54f42 EGW unsupported Wizard Graviturgy L14 / Event Horizon
8c5d85372bc999e722f2e106 PHB unsupported Wizard Abjuration L2 / School of Abjuration
  6faed8dbb8853397a9bed8f5 PHB unsupported Abjuration Savant
  ce7b5fb8eb7e133c433f3962 PHB situational Arcane Ward
8ddf56eea6e8156326a2520e PHB unsupported Wizard Abjuration L2 / Abjuration Savant
d25c7ba265a6d37bb1a36ba1 PHB situational Wizard Abjuration L2 / Arcane Ward
cb55eaf6db5057afb68c7cb5 PHB situational Wizard Abjuration L6 / Projected Ward
bab801835e73fbb16f7926c9 PHB unsupported Wizard Abjuration L10 / Improved Abjuration
e875fb9d9b83dda7414868de PHB situational Wizard Abjuration L14 / Spell Resistance
ae25cc95c98acb472a4c2d65 PHB unsupported Wizard Conjuration L2 / School of Conjuration
  0fdfa0ca7456ed964200acab PHB unsupported Conjuration Savant
  13fb6de5206eec6d3f4ed303 PHB unsupported Minor Conjuration
4a7b39d11ae5eb2ecfcdaec1 PHB unsupported Wizard Conjuration L2 / Conjuration Savant
6d5ad031c88146367c3bf331 PHB unsupported Wizard Conjuration L2 / Minor Conjuration
25501ca9a017a17afb287c97 PHB unsupported Wizard Conjuration L6 / Benign Transposition
309a7bd519ae6d6d4225d6f8 PHB unsupported Wizard Conjuration L10 / Focused Conjuration
f2322cbf2ca181025d55043d PHB unsupported Wizard Conjuration L14 / Durable Summons
6efb642718ab51a2dcdecb55 PHB unsupported Wizard Divination L2 / School of Divination
  4779c0f89708123a6accba0d PHB unsupported Divination Savant
  2d5b1efd52e911005d5edb74 PHB partial Portent
a8a478d949f3d401170f54ec PHB unsupported Wizard Divination L2 / Divination Savant
88acee62fb04ccac94b8d7e3 PHB partial Wizard Divination L2 / Portent
9e5434b91302336a67593871 PHB situational Wizard Divination L6 / Expert Divination
d517f809c4caee2480c0fe44 PHB choice Wizard Divination L10 / The Third Eye
  593befe9accb75fad3f19631 PHB unsupported Darkvision
  2b8e8e372fe6fbbbdb089c31 PHB unsupported Ethereal Sight
  d14c385f433a05cbf9bbe9f4 PHB unsupported Greater Comprehension
  c2bcbfd08d2d61f385802ab0 PHB unsupported See Invisibility
bbf007b2699dabd3c763f71e PHB unsupported Wizard Divination L14 / Greater Portent
11f3a2899f640676a6f0a4d9 PHB unsupported Wizard Enchantment L2 / School of Enchantment
  c77adbf3fd2d3c304b39c65d PHB unsupported Enchantment Savant
  f55595301514af03511a9ebd PHB unsupported Hypnotic Gaze
129a5c08c65fcdd985449333 PHB unsupported Wizard Enchantment L2 / Enchantment Savant
bccb27063c2690734d96a887 PHB unsupported Wizard Enchantment L2 / Hypnotic Gaze
c33b62b26a53520e0b3ca8ad PHB unsupported Wizard Enchantment L6 / Instinctive Charm
0cb8d7c8ead81d2be1efa4da PHB unsupported Wizard Enchantment L10 / Split Enchantment
40c666078c1a6d605daabc5d PHB unsupported Wizard Enchantment L14 / Alter Memories
0edc7fbb6d6d2dfc65a01491 PHB unsupported Wizard Evocation L2 / School of Evocation
  7085dec8338d76c072f14bde PHB unsupported Evocation Savant
  8e70d52d28ab60919268f510 PHB unsupported Sculpt Spells
57e3f3033e03e8cd2f00f902 PHB unsupported Wizard Evocation L2 / Evocation Savant
7ea5aef86c93c0a852941522 PHB unsupported Wizard Evocation L2 / Sculpt Spells
d92084cf812d010c4cbbf4b1 PHB unsupported Wizard Evocation L6 / Potent Cantrip
405f20971ad2a99201f95df5 PHB situational Wizard Evocation L10 / Empowered Evocation
584bd04066580659614376cc PHB unsupported Wizard Evocation L14 / Overchannel
b94fafcbcbbca8533b0fe6cc PHB unsupported Wizard Illusion L2 / School of Illusion
  39894cba6e18e7552a6581d1 PHB unsupported Illusion Savant
  73e2861964c0d065ba2b71eb PHB unsupported Improved Minor Illusion
48a80ee7493d7bcad0a781d8 PHB unsupported Wizard Illusion L2 / Illusion Savant
bc3792d132c360b6200a9677 PHB unsupported Wizard Illusion L2 / Improved Minor Illusion
95a9c8946b8b1bb69014832b PHB unsupported Wizard Illusion L6 / Malleable Illusions
789fca81b7ec330e0c6d0b85 PHB unsupported Wizard Illusion L10 / Illusory Self
39b91fa52daf3acc41509aab PHB unsupported Wizard Illusion L14 / Illusory Reality
a11379fbac326ffa6d3a7c6d PHB unsupported Wizard Necromancy L2 / School of Necromancy
  06c31ad5db6b7149fe11f8f4 PHB unsupported Necromancy Savant
  6677e4476e5876cc2ff725fb PHB unsupported Grim Harvest
0940b736305034c9ab547457 PHB unsupported Wizard Necromancy L2 / Grim Harvest
610dd627424fde7814666f74 PHB unsupported Wizard Necromancy L2 / Necromancy Savant
56e3452c77da5045807569ac PHB unsupported Wizard Necromancy L6 / Undead Thralls
69e1fe83f40cfdc88b15ca23 PHB situational Wizard Necromancy L10 / Inured to Undeath
31aa2fc77e6a47d522e2f901 PHB unsupported Wizard Necromancy L14 / Command Undead
187235e0679f374cbfbec738 PHB unsupported Wizard Transmutation L2 / School of Transmutation
  3da52313dca597fc09925e78 PHB unsupported Transmutation Savant
  6bb5f35ef61d2a7cc857a733 PHB unsupported Minor Alchemy
d88b33f91c1324db3c0fa67e PHB unsupported Wizard Transmutation L2 / Minor Alchemy
98f054878e6db8c43cf056d2 PHB unsupported Wizard Transmutation L2 / Transmutation Savant
9fcbe86d2b38c4f504a2ffbe PHB unsupported Wizard Transmutation L6 / Transmuter's Stone
189841aa37358aecbff2006b PHB unsupported Wizard Transmutation L10 / Shapechanger
badd404aa276c1c25bf275ec PHB choice Wizard Transmutation L14 / Master Transmuter
  4577f0059ae99a924d860807 PHB unsupported Major Transformation
  a6818c1f5cac0a6744ff02b1 PHB unsupported Panacea
  a9643fc57dba39169b1f399c PHB unsupported Restore Life
  0d1da1d0340a0bcc47689f95 PHB unsupported Restore Youth
adf5da78652c2f2074ca6446 TCE unsupported Wizard Bladesinging L2 / Bladesinging
  740f5e24e76757942fcf7930 TCE unsupported Training in War and Song (Bladesinging)
  a32ca274e3cd04bd2ebe060b TCE unsupported Bladesong
  6f7d73fc5b90ec0b0c8b33b6 TCE unsupported Bladesinger Styles
  4eaab8c68ca7fa13b43deeb7 TCE unsupported Cat
  12424e22b36f0034137b8102 TCE unsupported Bird
  57a7dd6393c905f28e00b8f9 TCE unsupported Snake
842f8f821cc696626c966227 TCE unsupported Wizard Bladesinging L2 / Bladesinger Styles
  aa55335e147d235f40339224 TCE unsupported Cat
  1b3287f3eafbabcc97da9210 TCE unsupported Bird
  80f6bc83d90a2a142892c91a TCE unsupported Snake
350873c9eba180190d841319 TCE unsupported Wizard Bladesinging L2 / Bladesong
a5b650958abd7faa8912c75d TCE unsupported Wizard Bladesinging L2 / Training in War and Song (Bladesinging)
2e2c04784996eef834eb165f TCE situational Wizard Bladesinging L6 / Extra Attack
f89188145b18d59b313482fa TCE unsupported Wizard Bladesinging L10 / Song of Defense
c15e520afb1e789672ce31bb TCE unsupported Wizard Bladesinging L14 / Song of Victory
7bfb3a94b8caf79502b0141a TCE unsupported Wizard Scribes L2 / Order of Scribes
  7777e7cfe0d81f3cec15c168 TCE unsupported Wizardly Quill
  e1ecd48f89d679ea9eb8963c TCE unsupported Awakened Spellbook
dfdb1fdd0435085e275210a8 TCE unsupported Wizard Scribes L2 / Awakened Spellbook
361b9d18cc336e12dc716bfb TCE unsupported Wizard Scribes L2 / Wizardly Quill
ef78b4fa68e9ff09f8bb81c6 TCE unsupported Wizard Scribes L6 / Manifest Mind
0719c5c047bfdb0b2945137e TCE unsupported Wizard Scribes L10 / Master Scrivener
93fa8fb024ef696d5ea1b500 TCE unsupported Wizard Scribes L14 / One with the Word
a19e1d260685abcae0bb5a2d XGE unsupported Wizard War L2 / War Magic
  d5bf9e6aeb08ce564c434e90 XGE unsupported Arcane Deflection
  2bac9d484b7811586a78df2b XGE situational Tactical Wit
362135e27719fe628bac951e XGE unsupported Wizard War L2 / Arcane Deflection
6439b86aaf19a0b74858dd0c XGE situational Wizard War L2 / Tactical Wit
21b9563d56aa5194e29a0405 XGE unsupported Wizard War L6 / Power Surge
ac26a3bcbd17068eb53f79ec XGE unsupported Wizard War L10 / Durable Magic
e9bf2c4cef34029687c8baf7 XGE unsupported Wizard War L14 / Deflecting Shroud
a501e9fd6438bfdd18916965 EGW unsupported Wizard Chronurgy L3 / Chronurgy Magic
  04118ab7a8d212e1aea487e3 EGW unsupported Chronal Shift
  e9e0a51725ed1796ad5a322d EGW unsupported Temporal Awareness
fb27b69cd3fa8d011b96414e EGW unsupported Wizard Graviturgy L3 / Graviturgy Magic
  21271264d91d8c6d3cf61d2f EGW unsupported Adjust Density
095882960a0bee45e388d0d5 FRHoF unsupported Wizard Bladesinger L3 / Bladesinger
  3949a31258bc142f50803528 FRHoF unsupported Bladesong
  6cd86822616ac7816372b7ce FRHoF unsupported Agility
  aa972dd649e06a5a47b17ff1 FRHoF unsupported Bladework
  ed9b253bb5697b91361d32ec FRHoF unsupported Focus
  e76cb6ee47d023ae0de98e7f FRHoF unsupported Training in War and Song
2b1387deed5b4f7b01ccafee FRHoF unsupported Wizard Bladesinger L3 / Bladesong
  31650844f138298b4c5bda0a FRHoF unsupported Agility
  60a27729de18396a1c7abfce FRHoF unsupported Bladework
  472d9fdc13aafeb3060862f1 FRHoF unsupported Focus
c0e0768d9b8759314fb46df9 FRHoF unsupported Wizard Bladesinger L3 / Training in War and Song
ba82b97a3d851902da2cc7c7 FRHoF situational Wizard Bladesinger L6 / Extra Attack
f12b75a3919038a07d60bccd FRHoF unsupported Wizard Bladesinger L10 / Song of Defense
11c4526c54f6f183be33777a FRHoF unsupported Wizard Bladesinger L14 / Song of Victory
0ceb1cbddc542104708fa96a PHB unsupported Wizard Abjuration L3 / School of Abjuration
  e89ebab0bdfa6ccac403cfc8 PHB unsupported Abjuration Savant
  61cab72b89d2c21c92466faf PHB situational Arcane Ward
d9861407bf6d353ff1bd79b6 PHB unsupported Wizard Conjuration L3 / School of Conjuration
  aa654910154733d7a1819651 PHB unsupported Conjuration Savant
  ae44eb72a7dcf73db091de92 PHB unsupported Minor Conjuration
409f680e962031ee55d4711d PHB unsupported Wizard Divination L3 / School of Divination
  69eb2abdca2885869779d610 PHB unsupported Divination Savant
  7f3746c1a1909d8fd7865f47 PHB partial Portent
d408b2e1e3875132c4c30e8d PHB unsupported Wizard Enchantment L3 / School of Enchantment
  7571d3ae816500907d829517 PHB unsupported Enchantment Savant
  f5bf79ffbc0521cefaa9b807 PHB unsupported Hypnotic Gaze
3a5ccbb829b592f1b1e95303 PHB unsupported Wizard Evocation L3 / School of Evocation
  1882e5cbde78315a51d16466 PHB unsupported Evocation Savant
  24b2dc077ab307b26edcca59 PHB unsupported Sculpt Spells
b0e7125b40d49c1c8ab55204 PHB unsupported Wizard Illusion L3 / School of Illusion
  8ac72e3a7a35a0b995ef440f PHB unsupported Illusion Savant
  709afd1c3326d733fadb4c2d PHB unsupported Improved Minor Illusion
5798b61dc01642b54fb7dd38 PHB unsupported Wizard Necromancy L3 / School of Necromancy
  273c082ac0147ea0dc9a3aeb PHB unsupported Necromancy Savant
  a7c211862d51fe46a1090b9b PHB unsupported Grim Harvest
eb76a2edc3d567a68b9a6b7c PHB unsupported Wizard Transmutation L3 / School of Transmutation
  ea699790b9b43895ee59d2d1 PHB unsupported Transmutation Savant
  6279b46a6d0471dd13c57284 PHB unsupported Minor Alchemy
5fb8734f3ab9b50436940b21 TCE unsupported Wizard Bladesinging L3 / Bladesinging
  523aaf58a653af83e316ea5d TCE unsupported Training in War and Song (Bladesinging)
  362e66a565a87e3c1c369415 TCE unsupported Bladesong
  f4f528b7423bc1f755b066c7 TCE unsupported Bladesinger Styles
  627db5b109ae32485c245ee9 TCE unsupported Cat
  0a1769bc47c4ac17c764c266 TCE unsupported Bird
  09c3316d44ccc3f83e2393e7 TCE unsupported Snake
f97502abac8b7b5d05877990 TCE unsupported Wizard Scribes L3 / Order of Scribes
  7cfdc0a7e595c3266da2afa6 TCE unsupported Wizardly Quill
  3d9463b3762f9bc0f58c94a0 TCE unsupported Awakened Spellbook
6a77f3b5192a06ef37d9af2f XGE unsupported Wizard War L3 / War Magic
  bbec90568dde7d9e995a0aa0 XGE unsupported Arcane Deflection
  86a36e475cb5e9d95481ced7 XGE situational Tactical Wit
7490257851feae638534b7b5 XPHB unsupported Wizard Abjurer L3 / Abjurer
  1c84c20fc5d0722ffd581f86 XPHB unsupported Abjuration Savant
  e3f044ab31620be0cb551df5 XPHB situational Arcane Ward
ea04428335a2cebf5f36f495 XPHB unsupported Wizard Abjurer L3 / Abjuration Savant
e58e4ec0e9a0f45fdef9061a XPHB situational Wizard Abjurer L3 / Arcane Ward
5a32b7fae0062be47e719700 XPHB situational Wizard Abjurer L6 / Projected Ward
c29a4f784a55c9606434e218 XPHB unsupported Wizard Abjurer L10 / Spell Breaker
de7df74ecc9694823375d612 XPHB situational Wizard Abjurer L14 / Spell Resistance
a062dee41902e9e97f70f0d9 XPHB unsupported Wizard Diviner L3 / Diviner
  d8fe82a63327c09f86b04f88 XPHB unsupported Divination Savant
  0ca5f1fabe6a6940a620ff67 XPHB partial Portent
abd760233854b39f99d807fe XPHB unsupported Wizard Diviner L3 / Divination Savant
f2d4f2c35bada4bb6288d57c XPHB partial Wizard Diviner L3 / Portent
262af828537a7e4cf8d7c360 XPHB situational Wizard Diviner L6 / Expert Divination
52f107a398f472dcb3dd7352 XPHB unsupported Wizard Diviner L10 / The Third Eye
  0e591aaa156ba80421571977 XPHB unsupported Darkvision
  3b3e910b6c280bf5808763e7 XPHB unsupported Greater Comprehension
  9868cbbaf1765dcb4464acf8 XPHB unsupported See Invisibility
513935858620545f7e0a3503 XPHB unsupported Wizard Diviner L14 / Greater Portent
26339ac85760b0c5ad10f06a XPHB unsupported Wizard Evoker L3 / Evoker
  3f983747301f0217ca8bbba3 XPHB unsupported Evocation Savant
  c67f6b2c6c065ceaeee461e1 XPHB unsupported Potent Cantrip
515e01648be8851e65e7a461 XPHB unsupported Wizard Evoker L3 / Evocation Savant
20edd4c1d1195b620a28d1a9 XPHB unsupported Wizard Evoker L3 / Potent Cantrip
ca7cb1bbfd1370454c6954cb XPHB unsupported Wizard Evoker L6 / Sculpt Spells
2d4f01756a077e14fd712f7c XPHB situational Wizard Evoker L10 / Empowered Evocation
ac7011aa8855f0c7c4a974f3 XPHB unsupported Wizard Evoker L14 / Overchannel
1699c842183982f8b8bf648f XPHB unsupported Wizard Illusionist L3 / Illusionist
  e66d9cb0fe447c64d1d2d392 XPHB unsupported Illusion Savant
  e1a3b1311bb730fa729a2029 XPHB unsupported Improved Illusions
5bb8ffbeeaf31e747e680472 XPHB unsupported Wizard Illusionist L3 / Illusion Savant
8123a516c447bc651edc1bb3 XPHB unsupported Wizard Illusionist L3 / Improved Illusions
aa820fa79ad4293939628e53 XPHB unsupported Wizard Illusionist L6 / Phantasmal Creatures
3615cf1325eff27aa3c66e17 XPHB unsupported Wizard Illusionist L10 / Illusory Self
a318c1468857fa1c6e1d43ba XPHB unsupported Wizard Illusionist L14 / Illusory Reality
~~~~

### races

~~~~text
ac3ecabe054fd6511b30416d DMG partial Aarakocra
  3831de86d4570116030930f1 DMG unsupported Dive Attack
  781bf855cceb4d88c106a870 DMG unsupported Talons
  25bf4de930445c1eb161c4a5 DMG unsupported Language
d39516fd3348dadc30b7fada EEPC partial Aarakocra
  caf71b517ca40a3d1bdc58c7 EEPC unsupported Age
  6e7671956a69894fcc8258d7 EEPC unsupported Alignment
  b7487a9e1cd6ab9f900124e0 EEPC unsupported Size
  9c865a3e3c16e17f00cc9c77 EEPC unsupported Flight
  a284877a1f024348156daea5 EEPC unsupported Talons
  61e53aec6d01945e0df0a284 EEPC unsupported Language
b166eaa54f2dcad43d951a76 MPMM partial Aarakocra
  689ea69e2e4896d5e51c485e MPMM unsupported Flight
  9475834d2f2a4f0851fde03f MPMM unsupported Talons
  421408a74848c41216ce1262 MPMM unsupported Wind Caller
91d2015eaaefd97c702c8e3c DMG partial Aasimar
  413a4f58d1dd950e60fc3415 DMG unsupported Age
  097688d2d220d23915151261 DMG unsupported Size
  ff6833ef5637ea73c87f3501 DMG unsupported Darkvision
  5dc489881af601d7a6b0abd6 DMG unsupported Celestial Resistance
  cad816c75a9b036432978419 DMG unsupported Celestial Legacy
  93b9dc0a0414d1cd1c8fc283 DMG unsupported Language
a6a67c08897953c424ee9cc1 MPMM partial Aasimar
  362325f485091fd0e4c324af MPMM unsupported Size
  c90d9e93669763beca2b5d32 MPMM unsupported Celestial Resistance
  a9a6c7a7baa8244b10c810f2 MPMM unsupported Darkvision
  fca4f8a610bf6307aff98937 MPMM partial Healing Hands
  af2aff7a0067b2541d3709f8 MPMM unsupported Light Bearer
  0fe8353f507b56ccf2105b56 MPMM situational Celestial Revelation
  e4af87f68297fbe3edb50dcf MPMM unsupported Necrotic Shroud
  53d21d1365e699ad1cf9d2cc MPMM unsupported Radiant Consumption
  e60e7200b47c98f2e6b19830 MPMM unsupported Radiant Soul
9d664d185c57ded9dced9cc9 VGM partial Aasimar
  a0a6ccea83ea9a7448a6a578 VGM unsupported Age
  1173997c63596142090df776 VGM unsupported Size
  3092e1957bc5372f9a966219 VGM unsupported Darkvision
  65686a812a52e2b4c7318fe7 VGM unsupported Celestial Resistance
  0a83ce0b562395cb68254dee VGM partial Healing Hands
  ce0ac03063c301c886a36e89 VGM unsupported Light Bearer
  abaf7453c04f9cbaa3eeabc5 VGM unsupported Languages
6bb631694bce04db81ed757b XPHB partial Aasimar
  26df80275fd8a72e503537d2 XPHB unsupported Celestial Resistance
  6bbc9aeac291691b143455cf XPHB unsupported Darkvision
  b9ab12105042edc3dd6d787c XPHB partial Healing Hands
  4e1adc0ad0f46c621a03935d XPHB unsupported Light Bearer
  cb442910e53fc138ed0f3d52 XPHB situational Celestial Revelation
  621e79a20a2ec59fd476ea84 XPHB unsupported Heavenly Wings
  b383c466440ccd924cb19596 XPHB unsupported Inner Radiance
  dc16d7df75ffe0de3b1abc02 XPHB unsupported Necrotic Shroud
51b2ed3d86e0f924451caadb PSK partial Aetherborn
  e1fb20e49b5bbb5525876fc6 PSK unsupported Age
  2e0600c1a26c8beaa018adf0 PSK unsupported Alignment
  c15a7ba8850c75cd5682bb2d PSK unsupported Size
  e8e9470fd143237b6b27ec41 PSK unsupported Darkvision
  56366ebe5cdc2bb03700b8ac PSK unsupported Born of Aether
  331b3b1f26d492a666169d8c PSK unsupported Menacing
  5868c3724850eacd64904aab PSK unsupported Languages
  d3d2dd8dba96797909d0cc3b PSK unsupported Gift of the Aetherborn
db0a000de4300af9246d998c AAG partial Astral Elf
  61b14ca8f84edfd215333a59 AAG unsupported Creature Type
  76b8322e315a11f0ab0709a0 AAG unsupported Astral Fire
  a50fecfa5715a28ec63e2722 AAG unsupported Darkvision
  7700dadfb2114bbe97d4201c AAG situational Fey Ancestry
  16c32b3cc911f4ec25ec040d AAG unsupported Keen Senses
  f5aed9089446751034c528e5 AAG unsupported Starlight Step
  2af2c11924747bec4f62ac38 AAG unsupported Astral Trance
64d4cf569abd59bcdf94dee7 AAG partial Autognome
  12a26b2352cbbed421c1ad81 AAG unsupported Creature Type
  8afb1cf53eb5b441e1e7162f AAG unsupported Armored Casing
  ccc1cf3d739ff385ef50cf1c AAG unsupported Built for Success
  5aade9ea63cc37675105ab84 AAG unsupported Healing Machine
  16911f71378e572f24755158 AAG unsupported Mechanical Nature
  7c49d4953590cf0c50ce5685 AAG unsupported Sentry's Rest
  96c20f1fc5a90a81fc95ab09 AAG unsupported Specialized Design
081ba175e3c89cf5174b487a PSA partial Aven
  69824c5445c927ef5cc815dc PSA unsupported Age
  1f04b8cc2d1940e3800b90d9 PSA unsupported Alignment
  ea31a781b50739ccead7cb37 PSA unsupported Size
  f29219159e06eac29c9845bf PSA unsupported Flight
  0cfb314b11a3b74f1812c381 PSA unsupported Languages
bc7d9eb35606d8871c996465 PSD partial Aven
  47e7875416a6968fd4ebf3ce PSD unsupported Age
  e92b44a6b8388a16a9698dad PSD unsupported Alignment
  2971e83e9391404666fc3161 PSD unsupported Size
  f4ac3e367a0e9c434503eff2 PSD unsupported Flight
  30bbb3c4524c954f2a48bab8 PSD unsupported Languages
  b6ad02dd4aeedd0601822b01 PSD unsupported Hawkeyed
8f72faaa5772e4f14ff0b775 LFL partial Boggart
  98bd0a0777b79786b7f225e3 LFL unsupported Creature Type
  1b594e76848c4898e8459c65 LFL unsupported Darkvision
  4f8405d5b404bb7dd6670ef5 LFL situational Fey Ancestry
  dba0116462f4bead783bb34a LFL unsupported Fury of the Small
  fea98810bb3976e7d4705723 LFL unsupported Nimble Escape
26845a9368a53ead0252553c ERLW partial Bugbear
  628576bfae341af05ccd5f5d ERLW unsupported Age
  6c72f169e6b297c5dce138dd ERLW unsupported Alignment
  fd6840330f5ffad14d9589b1 ERLW unsupported Size
  ca216a6c7640de43365fd163 ERLW unsupported Darkvision
  dafc6883486155b51b76758e ERLW unsupported Long-Limbed
  5972cf8f88f25015e7b8d31d ERLW unsupported Powerful Build
  75d04b090b8933cfcfbb8b0c ERLW unsupported Sneaky
  a0e7e4e046ffef625db73d5c ERLW unsupported Surprise Attack
  902c57b199119d77001bc030 ERLW unsupported Languages
dee26b79aa9742f75d367390 MPMM partial Bugbear
  5e6e7222975630f6bacb25a6 MPMM unsupported Creature Type
  eb64fc99789beb8bad2f11c1 MPMM unsupported Darkvision
  74e22e45845ae105e2e2bd78 MPMM situational Fey Ancestry
  0270541943dfbdcf1d801283 MPMM unsupported Long-Limbed
  17d3db47c930fa6f43cb5af1 MPMM unsupported Powerful Build
  54729f3f4ffcc68a04f48e4d MPMM unsupported Sneaky
  aa69d6b07ebba87e56a237b9 MPMM unsupported Surprise Attack
d6985d19cc03b133d2375441 VGM partial Bugbear
  93a04689b22d7e6bc242ede4 VGM unsupported Age
  13986bd8dc90e64d21e9316c VGM unsupported Size
  c33d38376534e1f9d7979f26 VGM unsupported Darkvision
  e9006736d005d410875cde2c VGM unsupported Long-Limbed
  5bcf52999b6911cec60bdd55 VGM unsupported Powerful Build
  1e0697599c51351edf8fe7d6 VGM unsupported Sneaky
  657216a1e710bdce2120ecc5 VGM unsupported Surprise Attack
  a5a30c6e192ef4d8dc7e9c02 VGM unsupported Languages
baeea04ad2b5e837d0a99e74 DMG partial Bullywug
  303f5cf03629f25fabfa94f3 DMG unsupported Amphibious
  7f877817f39fe38c161e3b36 DMG unsupported Speak with Frogs and Toads
  a0e05b7e18bbd52dcca4b3ab DMG unsupported Swamp Camouflage
  3a3e0321785f1f536f8d84d8 DMG unsupported Standing Leap
  39a1939703a26f6c670cdf33 DMG unsupported Languages
c835a3c70bc0d9c12c68f8d7 GGR partial Centaur
  65f2eafa53ff3eb0b9a54f48 GGR unsupported Age
  fbd47030cafd78cf8046f691 GGR unsupported Alignment
  e82558e34b77ad241cd7f796 GGR unsupported Size
  9e3975deffdc765e1da69af6 GGR unsupported Fey
  0faa8944a4679266f21300c7 GGR unsupported Charge
  5dd034267e88f66b22e70dc7 GGR unsupported Hooves
  b7f3a380d88ddb035f1a9bde GGR unsupported Equine Build
  5f0700905aa49449e8ed670f GGR situational Survivor
  531b75f0d47f16271d943b2d GGR unsupported Languages
65ea1b632640bacc8e2aacf4 MOT partial Centaur
  6899d28c5ab9b2dbdd343ac4 MOT unsupported Age
  0a0ef67f36dae90878d8e759 MOT unsupported Alignment
  22646075961c2eb9a034d57f MOT unsupported Size
  e621ec14e3d2832e3edd913e MOT unsupported Fey
  0fed49803f5ce64eaee63e42 MOT unsupported Charge
  fe6688e525f21ee7f95bb638 MOT unsupported Hooves
  f933be2c383f7d68fdccaa8b MOT unsupported Equine Build
  87d34f2b74b922663268a68c MOT situational Survivor
  eb2542eaf765cafb35b34ae2 MOT unsupported Languages
ae65819c0011ced31564f1ee MPMM partial Centaur
  1efe9669d9960f8a0f562a89 MPMM unsupported Creature Type
  9690ea138643700ef9f51b4c MPMM unsupported Charge
  d5fcb8f339a31427e99fb78a MPMM unsupported Equine Build
  76b5fb0a2593ea1323171abb MPMM unsupported Hooves
  5eef3ed45e88f6b46c89a5a0 MPMM unsupported Natural Affinity
edd3d1fe286f83efae0a75e2 EFA partial Changeling
  f6ae681d8d910067da08ec7f EFA unsupported Changeling Instincts
  b92e34f4f63218a8fb6a65e0 EFA unsupported Shape-Shifter
bbba166bf62a23aa61bbfef3 ERLW partial Changeling
  f1134b8004a96eb49374ffa4 ERLW unsupported Age
  256db37f6ecedc51158c4056 ERLW unsupported Alignment
  c06ef780a8ef299324adbeb8 ERLW unsupported Size
  8d314f057b267003a801ce83 ERLW unsupported Shapechanger
  6ef45f9ccf9bc508a022ee19 ERLW unsupported Changeling Instincts
  e7531c32f04a402c472b7532 ERLW unsupported Languages
22ef132a697972833421f6e5 MPMM partial Changeling
  c09c3553ab9967f899f9055a MPMM unsupported Creature Type
  1814643682efafc232c3122e MPMM unsupported Size
  99f28017c8c2559266f8bce1 MPMM unsupported Changeling Instincts
  2f5a6cebe899ea7e7561809c MPMM unsupported Shapechanger
3dc1c56d74aec13c2d2194d1 TCE partial Custom Lineage
  d85437121cc151a344549622 TCE unsupported Creature Type
  97e7eca18b355f0e6e97a8cb TCE unsupported Size
  8f62876616657032ccc68a1f TCE unsupported Feat
  a9a1ea9fc10a4e4ef306cdf6 TCE unsupported Variable Trait
  bdb74fa0c4eb3803f87aa2b4 TCE unsupported Languages
f8542875b248e5d2ddfa87d3 MPMM partial Deep Gnome
  518b55aa1916f7ff2d6771b7 MPMM unsupported Creature Type
  0790147948414033540467ad MPMM unsupported Darkvision
  0815dcc8088f2d351863f480 MPMM unsupported Gift of the Svirfneblin
  2c0b55f32967a098978cfc6c MPMM unsupported Gnomish Magic Resistance
  507b307e29542332172d7b2a MPMM unsupported Svirfneblin Camouflage
8eecc1b3f45c06fb5ee6032f ABH partial Dhampir
  275c8aefc0735482ce7c23d8 ABH unsupported Darkvision
  fb4cf2f676c2888931aa9069 ABH unsupported Spider Climb
  f2d0a86906549ed3f8db8bcd ABH unsupported Trace of Undeath
  821df3d5b3610d84b2269493 ABH unsupported Vampiric Bite
  803bbe7d2e32d07c84facba2 ABH unsupported Drain
  b1f18ba21fd54f42bf5d55f7 ABH unsupported Strengthen
a8bd57cc064c6450c68c81fc VRGR partial Dhampir
  2cd37fd41298431b9e99138e VRGR unsupported Size
  f0331163e563949cc5af6d65 VRGR unsupported Ancestral Legacy
  18ebbcc87d2c4066ef031337 VRGR unsupported Darkvision
  48845069fbf31e83d2625dc7 VRGR unsupported Deathless Nature
  f971d43b3264f654a1396d69 VRGR unsupported Spider Climb
  f6f7f8d5142956ee82d258e0 VRGR unsupported Vampiric Bite
8bf3ffe8c71d4b0c9ea9401a PHB partial Dragonborn
  c5d4cce8753848786d7d0788 PHB unsupported Age
  479738f78eb52a1197efa184 PHB unsupported Size
  2510ea0e8c2c2eecdc806e38 PHB unsupported Draconic Ancestry
  454cce99defe83bc6e65b075 PHB partial Breath Weapon
  4270dd10f14550e37eab18eb PHB unsupported Damage Resistance
  b8b0a51506c59b92a31eb547 PHB unsupported Languages
87969cf837fb0af154ad9bc3 XPHB partial Dragonborn
  1ee987a055da795ffa255784 XPHB unsupported Draconic Ancestry
  ca41c4164a095241a3d7a95c XPHB partial Breath Weapon
  6e2a3bb57f1f56ce69391ade XPHB unsupported Damage Resistance
  a449d23b44281d6edabe4840 XPHB unsupported Darkvision
  518c841d1eeaa68c09a0cb3b XPHB situational Draconic Flight
0cd385038164301330b10770 FTD partial Dragonborn (Chromatic)
  4f15da0d9cf7d72748c5e3c7 FTD unsupported Chromatic Ancestry
  83fa65d322d62934372c7e90 FTD partial Breath Weapon
  bb7f339c80cf87f8c3763ea2 FTD unsupported Draconic Resistance
  9e47d4cfa67f511cd3cbf168 FTD unsupported Chromatic Warding
6dc2990c18997ca3af210a2b FTD partial Dragonborn (Gem)
  c8d167e7b93ac825bc77ab10 FTD unsupported Gem Ancestry
  ad1db289b199e5a3e1796d4e FTD partial Breath Weapon
  3bbcbc7c78b7760a27ad1ca1 FTD unsupported Draconic Resistance
  8255b804c873a943544697b2 FTD unsupported Psionic Mind
  0cca3d4a760daf963a472acc FTD unsupported Gem Flight
afe29e1d36363215ab69ccdf FTD partial Dragonborn (Metallic)
  71d320be7f657f7648ad3821 FTD unsupported Metallic Ancestry
  c813c6f9d4ca84c2d097b68d FTD partial Breath Weapon
  6c544497be9984793495ed57 FTD unsupported Draconic Resistance
  37d8593cf87bf715ee713184 FTD unsupported Metallic Breath Weapon
  956ee909673b054ab8e13659 FTD unsupported Enervating Breath
  861fa759d360290a71014093 FTD unsupported Repulsion Breath
1adb34cfdaf47c261e44fc6b MPMM partial Duergar
  56abfbe1ca3386cc5f4280bc MPMM unsupported Creature Type
  fc3ac5e3a9f1a9546a72ff1e MPMM unsupported Darkvision
  0d4881f53ef324b0c20335cc MPMM unsupported Duergar Magic
  606dfba21b78d40da415b224 MPMM situational Dwarven Resilience
  395802123455f103565f7d83 MPMM unsupported Psionic Fortitude
39fae677b34b6d2e63a99686 PHB partial Dwarf
  b32de10d1344b926ad998659 PHB unsupported Age
  19b59c0bf2f659f999235b83 PHB unsupported Size
  63845b7f875ef3f115ce8a7f PHB unsupported Speed
  866f4768e657469c47c4800a PHB unsupported Darkvision
  4c9b513f9bc3c0c8a533324b PHB situational Dwarven Resilience
  a8d3e42e3baee7b4eb8f7d81 PHB unsupported Dwarven Combat Training
  f0ef13bfae249f7455816ff8 PHB unsupported Tool Proficiency
  98ed6d7a1586221f26b63c3c PHB situational Stonecunning
  4a85d072a4b927270ff0e557 PHB unsupported Languages
631a7024cabdf65aaec1f6f0 XPHB partial Dwarf
  60809b58f3a1ee24513c2ac9 XPHB unsupported Darkvision
  38ede85eb668ba9ffa13b18b XPHB situational Dwarven Resilience
  c8bb9ac4845379f0856006d6 XPHB situational Stonecunning
bb995cea7324d195b0dd84b7 PSK partial Dwarf (Kaladesh)
  a12631ec964c265244cd92e3 PSK unsupported Age
  6717b02a2b0c52a1dc88a61d PSK unsupported Alignment
  6a90f31a1bada030da747097 PSK unsupported Size
  10afa5ca56f075dc819b9112 PSK unsupported Speed
  4b393b7663c135e8ad2aa449 PSK unsupported Darkvision
  08ffef2eca9e50b16306fd13 PSK situational Dwarven Resilience
  c8f212f36b5b62acd7475bf9 PSK unsupported Artisan's Expertise
  9f8e17fdebc20907e556dadd PSK unsupported Languages
0f5ca4996621d8ce5cd3d61e MPMM partial Eladrin
  51fb4c371296249bf0274e56 MPMM unsupported Creature Type
  a4737ded2be01341151a2677 MPMM unsupported Darkvision
  df8bdec0f8607a12d4928883 MPMM situational Fey Ancestry
  1a9371b6a6c8ab2403ec0b19 MPMM unsupported Fey Step
  824fb61f7fc802d73e7dfd0c MPMM unsupported Autumn
  091cc3b53ad8e77d1546cab9 MPMM unsupported Winter
  d08c9c0998ec7da9086efbcf MPMM unsupported Spring
  5d775e1068499d9bbc0b8ad2 MPMM unsupported Summer
  7087d7c3d35cdf079775c625 MPMM unsupported Keen Senses
  146a146b0f7d5d80b89de0b0 MPMM unsupported Trance
7ecafa65492c549fe3a03a81 LFL partial Elf
  efeb3dc1b239ac0d18153226 LFL unsupported Darkvision
  ae1dfe748cba0183cd7e02d8 LFL unsupported Elven Lineage
  edb03c7e13a6e9c3c54603eb LFL situational Fey Ancestry
  189b7532832e773d7001a2eb LFL unsupported Keen Senses
  d9c8a52e11e8c998fa69ec39 LFL unsupported Trance
e90ad179f3e4389c63a6d093 PHB partial Elf
  942347eac3e18293e9037d9b PHB unsupported Age
  eaf32db3a159e7f73b90fead PHB unsupported Size
  0960800cbd7bee885ba71a6b PHB unsupported Darkvision
  4e267aa1f5070592903dbff6 PHB unsupported Keen Senses
  6a6afbe0720379e08cb60156 PHB situational Fey Ancestry
  21e39d66238fe8505e958acc PHB unsupported Trance
  74fb9658cd1216fe25d7543b PHB unsupported Languages
247af073813abc1c3d48ef4a XPHB partial Elf
  63911f7140fb23f5e98e14b1 XPHB unsupported Darkvision
  18ed1baaf12e78a5cd22dd77 XPHB unsupported Elven Lineage
  105b97cd796be0c30213d64a XPHB situational Fey Ancestry
  f570ea412d722d3ca302e343 XPHB unsupported Keen Senses
  eac19ed0d33b2b2233bd3e87 XPHB unsupported Trance
efd59fd305da1976d517acfc PSK partial Elf (Kaladesh)
  8ebae58fd73410db683b3c1b PSK unsupported Age
  f38784405cd00b80e54283ff PSK unsupported Alignment
  f4b4372825ad238a3d0c977f PSK unsupported Size
  47bbcf798a726f93cba8375f PSK unsupported Darkvision
  2241e4b228b2941cc04a63e0 PSK unsupported Keen Senses
  e5eda728a22213f993cc4192 PSK unsupported Elf Weapon Training
  060c680b3cd720c20d733c5f PSK situational Fey Ancestry
  e021c4ebd4f4d355456c3f24 PSK unsupported Trance
  40b96450dcde4f888cffa868 PSK unsupported Languages
  c2a4ed2c6952cf7d3dcc5be4 PSK unsupported Elf Culture
29a71e29161f6b79a61a06a4 PSZ partial Elf (Zendikar)
  d0531e25ff8f95f0d7d00aa8 PSZ unsupported Age
  e38327c12455c29d4fece8d0 PSZ unsupported Alignment
  b701e245950a67fe486eddeb PSZ unsupported Size
  b902b3c83cd39e905879cc1b PSZ unsupported Darkvision
  9050f0e6e21f239ae3f06636 PSZ unsupported Keen Senses
  b51055761814fc05d6a49586 PSZ situational Fey Ancestry
  0af8f50b883befd64474d8a0 PSZ unsupported Languages
25f57427dfc69d9db9680713 LFL partial Faerie
  864dce6eeeace69e77770c5e LFL unsupported Creature Type
  e330788e606ebbcf26896e10 LFL unsupported Fairy Magic
  ddfa62c8961eb9f913bbefa7 LFL unsupported Flight
  ffe92f10901a9a19cc4c3371 LFL unsupported Faerie Lineage
  c7c4340d703677ecab2cf642 LFL unsupported Lorwyn
  548cb4efa7ea0bfdc3a98184 LFL unsupported Shadowmoor
ad0883e004da1b8367db1c04 MPMM partial Fairy
  a33ec3eca3e1b5383e3aaf8a MPMM unsupported Creature Type
  9e9776bf7328b11a29ab2b91 MPMM unsupported Fairy Magic
  26b555a292417df35ca5efa0 MPMM unsupported Flight
0b01e436a4452983aad40baf WBtW partial Fairy
  54a8ab674ca36b254bcfcd7c WBtW unsupported Creature Type
  c377266cf8f696cf9b352f2b WBtW unsupported Flight
  45c1ce87b08f9cae6857d661 WBtW unsupported Fairy Magic
3dc685dc72d1523529815ab8 MPMM partial Firbolg
  7d24f498d1c97c63a72a5929 MPMM unsupported Firbolg Magic
  fb1db040186f699487c2c8a5 MPMM unsupported Hidden Step
  5b5239a312674356fa2ad2a3 MPMM unsupported Powerful Build
  f63f6fa9386b7e10e47ed537 MPMM unsupported Speech of Beast and Leaf
715b4708a7584c93a6194ed6 VGM partial Firbolg
  125eaaf25a5914a227d86879 VGM unsupported Age
  d400639f87e7a0ed28b72840 VGM unsupported Size
  d3875149c5f5b139129db3f6 VGM unsupported Firbolg Magic
  b39c442199316beb2f23c074 VGM unsupported Hidden Step
  19c0566e7eab9ce3edabef1d VGM unsupported Powerful Build
  506a5139e1ac2b0bd8e02142 VGM unsupported Speech of Beast and Leaf
  c9e8a55d5af9cae955020129 VGM unsupported Languages
3fc6ac1c407cd4c2e9123812 LFL partial Flamekin
  6b682fec0d3e2d8f5506c616 LFL unsupported Size
  081135cb2038e8c82d456cdf LFL unsupported Darkvision
  a6b01bd04ebbffc2fbbff556 LFL unsupported Fire Resistance
  c8cb92ecdae76826ac20fcc7 LFL unsupported Reach to the Blaze
97fa84a24f331c4e5a25ca8c EEPC partial Genasi
  3fb90fb65fa0cf0da6d43dfc EEPC unsupported Age
  272c87f739fa2ac8fd83bcf6 EEPC unsupported Alignment
  eb5ca7a2c2a10505d029a5b6 EEPC unsupported Size
  493bad54597af0345a5f653f EEPC unsupported Languages
b376135ff7082eb2ed52a93b MPMM partial Genasi
  7353ddf36a51b84bc63376f2 MPMM unsupported Size
  bdfe4879301907b7f7806a4d MPMM unsupported Darkvision
e3fcdd6f62aef3863fdb5599 AAG partial Giff
  1868c161fb34c92287358be0 AAG unsupported Astral Spark
  f26a061d00e56b769704f172 AAG unsupported Firearms Mastery
  a0819e31daad0550abb406ab AAG unsupported Hippo Build
fac300792fc269a9fe1b6c95 MTF partial Gith
  0f2361a7113893d65a10553a MTF unsupported Age
  57b25ee83401574bae7b92a9 MTF unsupported Size
  eefca1c91963ddbb4a2d9fd7 MTF unsupported Languages
3c944376d2d1d231f512c362 MPMM partial Githyanki
  1f717ed04db3aca9fa1df5f4 MPMM unsupported Astral Knowledge
  e6fc43ee359756145bccfd9a MPMM unsupported Githyanki Psionics
  60ccd62e242f179192d000fd MPMM unsupported Psychic Resilience
c898e6b35ba9dfebc7d5a5de MPMM partial Githzerai
  31d02261732dbd248e977da1 MPMM unsupported Githzerai Psionics
  c44fbf9bf27bba68417cce0f MPMM unsupported Mental Discipline
  3b862d3316c7ac7d0232bbd1 MPMM unsupported Psychic Resilience
c71de763d8ae45cd5297f0f6 DMG partial Gnoll
  c65d6d19f2405c569ff371aa DMG unsupported Bite
  5b91ac3b9ff8b79c87ef41a0 DMG unsupported Darkvision
  b31bedabdae4d57d024ff4f1 DMG unsupported Rampage
3973dd89e07167c2cedee78e PHB partial Gnome
  8dd806ef8e821c5361df7997 PHB unsupported Age
  07186217f7732a0c182fe547 PHB unsupported Size
  e183f952ded34311d92ae6b1 PHB unsupported Darkvision
  1137992591dd0de44e3cca70 PHB situational Gnome Cunning
  9d0bcb3c84f9fbade6bb3353 PHB unsupported Languages
fec032d7b6077cfb1c7ddd24 XPHB partial Gnome
  985f9cd405cc9d17b735e47f XPHB unsupported Darkvision
  35b5327e400ace738c694d63 XPHB situational Gnomish Cunning
  edb10cfea56a2c05c0c93bbd XPHB unsupported Gnomish Lineage
  83237c0a8cd4838048353e0d XPHB unsupported Forest Gnome
  945c68358082977558e8926c XPHB unsupported Rock Gnome
883569580ccac63c5f6a397f DMG partial Gnome (Deep)
  5693cb6cb497bdac13554716 DMG unsupported Innate Spellcasting
  b5c161de3d9d3c0987dce03d DMG unsupported At will:
  951161c88ec1167a14a3bc86 DMG unsupported 1/day each:
  5d793acc4da72a27520d7f65 DMG unsupported Stone Camouflage
  fa6466522d75a7d3c8960ae3 DMG situational Gnome Cunning
  5b8159e1a5ca6fda7adc14ad DMG unsupported Superior Darkvision
  f3192e071b334d44da106144 DMG unsupported Languages
687272d8ff2bb5d40a6ea366 DMG partial Goblin
  95b59e292aeff3c268b39c8b DMG unsupported Nimble Escape
  cfcdeb38301b1af6c1776b0a DMG unsupported Darkvision
  ce36e3491e30e8793e0bf93b DMG unsupported Languages
c924a47f1f763e2091140078 ERLW partial Goblin
  a91bec9e3227e083ad0be70d ERLW unsupported Age
  97564b633e3e9602655a7d61 ERLW unsupported Size
  b3b81981419d27885b84a6b0 ERLW unsupported Darkvision
  e4abc7eec27eadb90f7be1a2 ERLW unsupported Fury of the Small
  c2a34c756d76b1314556175c ERLW unsupported Nimble Escape
  2978fe7490989fd4735f4c35 ERLW unsupported Languages
  af84af04682bdd00df6668f4 ERLW unsupported Alignment
00e8899a89b3a39b9384a19e GGR partial Goblin
  46de1d25f1aaad42e5f76d93 GGR unsupported Age
  872673474ea2b7b682fcb6fc GGR unsupported Size
  c9280535ab8c613a7df52c77 GGR unsupported Darkvision
  0c29600887a63a4b6f7984e7 GGR unsupported Fury of the Small
  acda66eaf68b3c77ec173ece GGR unsupported Nimble Escape
  147ef56bfcbee41bbde01008 GGR unsupported Languages
  96c16519b1ecf005f7618fe4 GGR unsupported Alignment
24bb27d976ddd41e54b08cc4 MPMM partial Goblin
  be34be503183b1efe64e8056 MPMM unsupported Creature Type
  d5583497af5aea4f12304aa6 MPMM unsupported Darkvision
  122ca85047134f8476fbdf7c MPMM situational Fey Ancestry
  2d1f2baf7ca402f68428ed8b MPMM unsupported Fury of the Small
  027d7a5572be37eeda13fd80 MPMM unsupported Nimble Escape
d6895fd98b109974e2961ac2 PSZ partial Goblin
  c12fad8b501ba87d3832b69c PSZ unsupported Age
  96e5452e4b37b31f8d85a586 PSZ unsupported Alignment
  3f6ada063592c38ecac0d7f5 PSZ unsupported Size
  8eae35029eda7458f6bf1706 PSZ unsupported Darkvision
  5acbbaf7268c00ecb6b9ffbb PSZ unsupported Languages
  f83ae250aef26d2c3e0c77af PSZ unsupported Grit
4424cce14771c14db48742e1 VGM partial Goblin
  240ccdb127c964325dc15476 VGM unsupported Age
  97cf0e1dc053007fc7594870 VGM unsupported Size
  fd2766047461133d54cd727c VGM unsupported Darkvision
  d1019ab18387aba7b864dd6f VGM unsupported Fury of the Small
  9f268d054fc415d5e66cf131 VGM unsupported Nimble Escape
  fca593e1ad5f05d1f650fc60 VGM unsupported Languages
be335112dc9e8a48c41ad152 AWM partial Goblin (Dankwood)
  a4ea7266bed5aa5871b60ba0 AWM unsupported Age
  23729591c5567de59d8824d1 AWM unsupported Size
  92e6f02ba216cd3c385b8ace AWM unsupported Darkvision
  4442ccc6083e80fc0244f4de AWM unsupported Speak with Small Beasts
  edda6a1e569bcefb0970d4a0 AWM unsupported Nimble Escape
  f858cb22fc0645e33980dfa8 AWM unsupported Languages
  0695c061d8eb533767bfd527 AWM unsupported Alignment
b5c823e4fa7ed46eb62aa722 MPMM partial Goliath
  0859fc1b5623aaa4a367ce7d MPMM unsupported Little Giant
  46d57edae59896f38fa3677b MPMM unsupported Mountain Born
  82d8ce560e3ad40a6173396e MPMM situational Stone's Endurance
59487451ecbbfd70ab6ccbac VGM partial Goliath
  d2be3e87dd1ecb1a3602f4da VGM unsupported Age
  fffa1ecbabf1adca0522cd40 VGM unsupported Size
  993e833cc77849a455bb04a1 VGM unsupported Natural Athlete
  0243da86d1a3b59742119f33 VGM situational Stone's Endurance
  ccffb29b1cce2d7d2ddd83ae VGM unsupported Powerful Build
  49a28c60b0eee87561c5b885 VGM unsupported Mountain Born
  71f9734837659adca041d9f9 VGM unsupported Languages
102576a70437b45f67405161 XPHB partial Goliath
  eec0c2d349ae4751860dd002 XPHB partial Giant Ancestry
  0318c7df514c60458b9f1107 XPHB unsupported Cloud's Jaunt (Cloud Giant)
  6bf38b4f0a3e0587876c6cdc XPHB unsupported Fire's Burn (Fire Giant)
  9105a91d4aacb490ff8fc775 XPHB unsupported Frost's Chill (Frost Giant)
  128139b738dfe8b09133fba2 XPHB unsupported Hill's Tumble (Hill Giant)
  bd98a4e62d8e336dd8d4ded4 XPHB unsupported Stone's Endurance (Stone Giant)
  32f512d0d88599006604a0a4 XPHB unsupported Storm's Thunder (Storm Giant)
  8ced4beb6d527c63e1726ea7 XPHB situational Large Form
  bd9159c4aec185e04aa949a3 XPHB unsupported Powerful Build
cd4587f8230eb88b115c9b46 DMG partial Grimlock
  d168b15a09582476d95da01d DMG unsupported Blindsight
  6cf2ccf77ef1e4fde890bced DMG unsupported Keen Hearing and Smell
  0975e54e2c0577e330b0095f DMG unsupported Stone Camouflage
  7a113afa2aad7d8d50b2c63a DMG unsupported Languages
ab0b85c628f62e370bf16903 OGA partial Grung
  c4b129667bec936c678fa4dc OGA unsupported Age
  9f814310ad341ecd9b22c64a OGA unsupported Alignment
  8a0943f45d99444ebb930223 OGA unsupported Size
  d64d717082ea8a5f2231d8fb OGA unsupported Arboreal Alertness
  a093b06a25e1f361505d245e OGA unsupported Amphibious
  eaf58eeae0252f647067ef6f OGA unsupported Poison Immunity
  050225cb7415ace2d85bfa50 OGA unsupported Poisonous Skin
  36e5fe220071a9440331cb37 OGA unsupported Standing Leap
  c69db229991a935dc67dc644 OGA unsupported Water Dependency
  3501d28534f9e9ae2564019b OGA unsupported Languages
9ac4dbb7fbeab8a237d6ebbc AAG partial Hadozee
  5d12c3c88ae4721bd7d1b94e AAG unsupported Size
  b744e51f770497ed37f995d3 AAG unsupported Dexterous Feet
  32e8fa529e88b2bea6e0794b AAG unsupported Glide
  d0f882cbe05d8f8be94eb802 AAG unsupported Hadozee Dodge
198d107b8b023ed934f6dade PHB partial Half-Elf
  8ba224445dbfb122f3a7fe6a PHB unsupported Age
  ccda5826938074301e523be0 PHB unsupported Size
  09d1f17fe5ee19751bcea887 PHB unsupported Darkvision
  0b757123faf142c2d444dd8a PHB situational Fey Ancestry
  b3c8c610f62c1850c410cd16 PHB unsupported Skill Versatility
  88f755aa9a094eb83666046f PHB unsupported Languages
9d0632c21a108c4c9ea2e044 PHB partial Half-Orc
  c4ab0ac530b17b7d4eea3da8 PHB unsupported Age
  8c7461d8848b9f0a07164f41 PHB unsupported Size
  f7a0e7e23296740f7ed9dde8 PHB unsupported Darkvision
  5420ccc9e36c619719178f50 PHB unsupported Menacing
  3fb980e66fb560012b13e0ca PHB partial Relentless Endurance
  de1e5f459353662fc572cfde PHB unsupported Savage Attacks
  2f399e19dbd72d2661db54d9 PHB unsupported Languages
532f70c69593ff0c5e572dbf PHB partial Halfling
  462623cce89d85718c2dc663 PHB unsupported Age
  dd80572e54d3dd7742abf363 PHB unsupported Size
  0d7256d5b53e1d599c75f2be PHB partial Lucky
  cdcb5263ff1c8d1aaae83b1d PHB unsupported Halfling Nimbleness
  4620823154ae5e9ad3d28a5a PHB unsupported Languages
4861e1d56491b8f4730b925f XPHB partial Halfling
  a6103eeb35dcb07df8b11083 XPHB unsupported Halfling Nimbleness
  be0d4ad6f00026bf721c40db XPHB situational Luck
  991ee97a8ad0ead4c7b3ba6e XPHB unsupported Naturally Stealthy
a6428af591570bf295fa0645 MPMM partial Harengon
  5dc0fe0747e163c257b37837 MPMM unsupported Size
  7ff25d62ee4460353e896a5f MPMM unsupported Hare-Trigger
  b39857b263eac1caa14f30a8 MPMM unsupported Leporine Senses
  15c2fcb0b7744bfe8709f7fd MPMM unsupported Lucky Footwork
  8fddcc6734c5db392e83eace MPMM unsupported Rabbit Hop
907b98d27806f62167e51414 WBtW partial Harengon
  8eff028156563192ebc1935c WBtW unsupported Size
  d690ccc090461c2d3125513c WBtW unsupported Hare-Trigger
  26d532560e8f6f284b32f912 WBtW unsupported Leporine Senses
  e65ea5a80c8b591227c3b796 WBtW unsupported Lucky Footwork
  c77e5040a194c3656319f919 WBtW unsupported Rabbit Hop
5533ba37807c46add5f77f16 VRGR partial Hexblood
  5f7fe23c63f412adf4dcd9e4 VRGR unsupported Creature Type
  f4ab40c53daf0b131f4d67a1 VRGR unsupported Size
  1c0d4bf1ceacdd1973d75502 VRGR unsupported Ancestral Legacy
  08792fd8488fcf07d71dabfb VRGR unsupported Darkvision
  376f8018e638559712a4fe96 VRGR unsupported Eerie Token
  c21bf197960cf1449ee28a44 VRGR unsupported Telepathic Message
  e07d36af4e886a5a3e867b22 VRGR unsupported Remote Viewing
  183ec7884e00291ea4ef8c6e VRGR unsupported Hex Magic
  a3b552944cde9ed7853bdb5a VRGR unsupported Becoming a Hag
ef29fd0f051cd9cb1ec0ea43 DMG partial Hobgoblin
  66f83166844e16898e775305 DMG unsupported Martial Advantage
  aa437cd2f58edb04130e6cf1 DMG unsupported Darkvision
  d9d88ddd1ff74dd8577b505f DMG unsupported Languages
254a359b4903709fd637158d ERLW partial Hobgoblin
  b25c45d009e3d0c7bc08bf8c ERLW unsupported Age
  1c266629c79513d6504c0f35 ERLW unsupported Size
  7c73cf78f7348b5928616142 ERLW unsupported Darkvision
  731a0c53c4748f0a0dd6efc5 ERLW partial Martial Training
  1822a62b63fda299a67bc2af ERLW unsupported Saving Face
  5e7551bfea86952bddd920fa ERLW unsupported Languages
  9d367ca2367ed939b86a06c1 ERLW unsupported Alignment
433622d9bc2594118b95fbcc MPMM partial Hobgoblin
  2783a7233dcf546aa6696824 MPMM unsupported Creature Type
  1a0135a84dea744cd5cd6f29 MPMM unsupported Darkvision
  ca5fe4ca029a9eacebd4cdfe MPMM situational Fey Ancestry
  bed4ae979e730958e9be2597 MPMM unsupported Fey Gift
  9599061b948c01ac9571e91d MPMM unsupported Hospitality
  9d6315d6b0cfe0021eb6b269 MPMM unsupported Passage
  9eceb72af40f37cb9e32b1fe MPMM unsupported Spite
  18f3f063367f513517aa0c5c MPMM unsupported Fortune from the Many
b8a410668075ee4576bcfc39 VGM partial Hobgoblin
  53630d63282318b6176e3db9 VGM unsupported Age
  3acf2c5ef6f3968ff2c886ee VGM unsupported Size
  097e24ddc9872456d08cd209 VGM unsupported Darkvision
  c7768450957f8c20d54c50bb VGM partial Martial Training
  9d4045162755ccc2aa6aed9c VGM unsupported Saving Face
  54675b3c95042178f5fef982 VGM unsupported Languages
12803798a83f5d4fb8517d02 PHB partial Human
  6877060f4bc304c061a42355 PHB unsupported Age
  e07501aaf80ebaa227334b0b PHB unsupported Size
  a3e3d1df819cd3df90878b75 PHB unsupported Languages
83216879fb805f6c86f1e97d XPHB partial Human
  9b803c2bd23e63a06b1593b4 XPHB partial Resourceful
  ffb88c5f128c83cd7ef54dd5 XPHB unsupported Skillful
  1e0bd339c462d3b7fc825886 XPHB unsupported Versatile
775969a8b4a83504abd72d94 PSI partial Human (Innistrad)
  2cc4ee12f542b9afc48c7d96 PSI unsupported Age
  571760157036bbe1f8d5a8c2 PSI unsupported Alignment
  a2c4972943ce8331286ece0c PSI unsupported Size
  405b381a60f1d8afd737d0b3 PSI unsupported Languages
86658f0fae8f9bdadbc163cd PSX partial Human (Ixalan)
  b02495c14516fa76c460259b PSX unsupported Age
  315abbf4a965303e5bfa007a PSX unsupported Size
  a33efec2728fbe2bd2df7a96 PSX unsupported Languages
  03140cfb03af3ff97a347032 PSX unsupported Alignment
  71f7624f7f9ef82169153453 PSX unsupported Speed
53c8e33e09a0fe7738ae9b30 PSK partial Human (Kaladesh)
  acf4368fd8360004c0847c21 PSK unsupported Age
  092ac13facbe23ad75e26b35 PSK unsupported Size
  1c9ea6a80f13f6fb36202f75 PSK unsupported Languages
  777dc58db9ab9c95dac9952a PSK unsupported Alignment
  1e29fbc9908dd7f641daf826 PSK unsupported Speed
4976601433ec8062b16e8838 PSZ partial Human (Zendikar)
  fdd43f0f1236ef9db847ecd1 PSZ unsupported Age
  eab7b2ffe50d0ba66b2b6f12 PSZ unsupported Size
  68e56fdd67eb7d574c4e9c43 PSZ unsupported Languages
b9b049dfef4bb68c18d718ab EFA partial Kalashtar
  51ab3a4df118780991feae1c EFA unsupported Dual Mind
  3bad218644a31b17bc3afa14 EFA unsupported Mental Discipline
  ed612320b148e495c23d06e3 EFA unsupported Mind Link
  4911d979780be2de0dbc5859 EFA unsupported Severed from Dreams
eb89407ce6dbcee60b116924 ERLW partial Kalashtar
  f0a7641a7be33e08cb219265 ERLW unsupported Age
  88b56d9c99436c6c1d29ce0c ERLW unsupported Alignment
  402538e547a5890be1755b8f ERLW unsupported Size
  f6a609a924ce3e79baa1bbb4 ERLW unsupported Dual Mind
  006e19ddb7c682dd6dacde17 ERLW unsupported Mental Discipline
  8de73919860f170b3b0c58af ERLW unsupported Mind Link
  2e86ed9becabf92b6a2ba080 ERLW unsupported Severed from Dreams
  14198b6561e1bb9efcfd1165 ERLW unsupported Languages
c9024ce35008dc229ac4c9ab DSotDQ partial Kender
  c04405a25bacc2339e2c71a1 DSotDQ unsupported Fearless
  7fe7ddcfb9a93edd5af480ce DSotDQ unsupported Kender Curiosity
  3654e6fb760fcd27940caf5d DSotDQ unsupported Taunt
de19c2b1bf90322a61a0b157 DMG partial Kenku
  d0ec7aee173387c6d1220746 DMG unsupported Ambusher
  bd135e64b20f7088355d0f1b DMG unsupported Mimicry
  cbbc4593e3ae6bc44359be87 DMG unsupported Languages
eda0344eb1a053212ef90f08 MPMM partial Kenku
  053bb90d78ce9a1fbe1367cf MPMM unsupported Size
  437d07110b1804a0e00f78b2 MPMM unsupported Expert Duplication
  2d62445d8df479657cf9d02a MPMM unsupported Kenku Recall
  35431065dac7aa910a0286b0 MPMM unsupported Mimicry
673bf2c993573ffe7b7fea38 VGM partial Kenku
  820cb2acb9c1807a79c2dff9 VGM unsupported Age
  8f98548f24c4af06753e7ad8 VGM unsupported Size
  fe9fd89acd052ad89680e27b VGM unsupported Expert Forgery
  0b9fe6641169339125514cb1 VGM unsupported Kenku Training
  ed2fe0096ce8a8367109457e VGM unsupported Mimicry
  2b5b58cac7ea259b1754c143 VGM unsupported Languages
d0c77cf6faf2a0619df7b4ce PSA partial Khenra
  5a7a34a2f9cb6b36ef241f27 PSA unsupported Age
  8cdeab47c6549f9ccca27988 PSA unsupported Alignment
  6d9c018b3da4c31ee906cfd8 PSA unsupported Size
  b28a66b5c959877848383751 PSA unsupported Khenra Weapon Training
  88eb2ff4e01a9050acec2b83 PSA unsupported Khenra Twins
  cc64e32f4e4a61c1eb189286 PSA unsupported Languages
4bd43090f6bd5db4d2533e3e EFA partial Khoravar
  81d7fed51421f51894970b7c EFA unsupported Darkvision
  4268b32e8b7f0a86783c9584 EFA situational Fey Ancestry
  e2614914b4bb0cc887cc8980 EFA unsupported Fey Gift
  fb0070e6f0449b12441eb6f1 EFA unsupported Lethargy Resilience
  7d4beca5eaf346110c7e0344 EFA unsupported Skill Versatility
9cde36a37999ceaefac0996c LFL partial Kithkin
  7795d6ce205ff4b38d9263bd LFL unsupported Halfling Nimbleness
  1f24977d54355693440228db LFL situational Luck
  a798616761115b2c72e5bbe5 LFL unsupported Naturally Stealthy
  bfc18a1096cdfdcafcde64f0 LFL unsupported Kithkin Lineage
  67bcb2fa7108118a9b0b3b37 LFL unsupported Lorwyn
  fadb9a783df79d6cac9b28d1 LFL unsupported Shadowmoor
aa2cd118582a5986df587620 DMG partial Kobold
  e77d828cd35950c7e25a2719 DMG unsupported Pack Tactics
  741befeef5c99770d7449661 DMG situational Sunlight Sensitivity
  0f5c6dcd37611607bdbeaaa5 DMG unsupported Darkvision
  36dd887b700c1af70c73816b DMG unsupported Languages
b1ad4ec890038c8c781da288 MPMM partial Kobold
  f4ae84b41122f91f73a47716 MPMM unsupported Darkvision
  d4729c46c783b619ce09c68a MPMM unsupported Draconic Cry
  e30d76116025162a3e06375c MPMM unsupported Kobold Legacy
  43d0dd33b5959e0df4a2fbc9 MPMM unsupported Craftiness
  7971ee7dfe665e0c02d2c7c6 MPMM unsupported Defiance
  d652718cd222945d4d474b5e MPMM unsupported Draconic Sorcery
61e97bdd8905458dd85ad988 VGM partial Kobold
  0aa1f1480f1603019a242a02 VGM unsupported Age
  2587f5d7a9288046a72ee301 VGM unsupported Size
  87d65ac4d6cf3328604a75bc VGM unsupported Darkvision
  5b7ac1308dfa068a1983948f VGM unsupported Grovel, Cower, and Beg
  793ab37dac091e7ad8670eb6 VGM unsupported Pack Tactics
  3cfea8d1fee2eac09f2468e4 VGM situational Sunlight Sensitivity
  ba38d3a68a7e4c25f6dc3b2a VGM unsupported Languages
f6e4a5924ad1e7b47d85e148 PSZ partial Kor
  e33d297e14819d8dbcccd318 PSZ unsupported Age
  c88f77cab32ae2327e0f0797 PSZ unsupported Alignment
  73632ec9db7ebfaa642abd8a PSZ unsupported Size
  1441fdf93d91155fc6a235f9 PSZ unsupported Climbing
  da3e385ec19d4acc1f06c1c5 PSZ unsupported Kor Climbing
  6bd204a8f6373179adaa43d2 PSZ unsupported Languages
  6e4c8802cc57f78c75e94044 PSZ partial Lucky
8523c0db0507dfc1a88e5e3b DMG partial Kuo-Toa
  5a8be8a9dec36f97646edcc3 DMG unsupported Amphibious
  ae1d768319f888f20c3da9e9 DMG unsupported Otherworldly Perception
  4acb6feaed543294e7c8daf2 DMG unsupported Slippery
  923843914b5f258d2c45a1b7 DMG situational Sunlight Sensitivity
  5d7cb632c02ebc8dd757098a DMG unsupported Superior Darkvision
  e3b9b79edddf41bd3527cb15 DMG unsupported Languages
1249362125bb275dc81b3bd9 MOT partial Leonin
  7a48f8ba678de1e3d5fff958 MOT unsupported Age
  7348188ae6b9bded9e90b516 MOT unsupported Alignment
  7a0021dc032d494ff1487b10 MOT unsupported Size
  655a8a060840cd24c787bbde MOT unsupported Darkvision
  9e35ffd4b160f1acc090921e MOT unsupported Claws
  dd46cb65cdaada193641cd56 MOT unsupported Hunter's Instincts
  3a86acd62f44c90a042dc8f8 MOT unsupported Daunting Roar
  150f195ca75397ed049b2ac5 MOT unsupported Languages
68501a6aa198b9ad016cdcf4 DMG partial Lizardfolk
  b761b5dc548aba4556499f4e DMG unsupported Hold Breath
  17c0f0aa1d4e5f6721cb7f5a DMG unsupported Natural Armor
  9355296c3fa4c362207a0699 DMG unsupported Languages
12c80a96937bd11f82870a37 MPMM partial Lizardfolk
  a839c921e04076fbe689764b MPMM unsupported Speed
  4a57e955bdabeef72ba28547 MPMM unsupported Bite
  9d8e1a1e5aa64956bb66940b MPMM unsupported Hold Breath
  c16f50057c100952c11c1037 MPMM unsupported Hungry Jaws
  b9cc5ea898032c38e713a330 MPMM unsupported Natural Armor
  1372a2a74638d4ac92a50708 MPMM unsupported Nature's Intuition
b09df49e176641942cf25c6d VGM partial Lizardfolk
  7a9f90ecf8a25d0ef6a38848 VGM unsupported Age
  ca3caccc6d0dadceeb823264 VGM unsupported Size
  c0058f7effe1eeca682cbf01 VGM unsupported Swim Speed
  774dc1cde491e6a1d235c480 VGM unsupported Bite
  2527de0cdafee8337a47ada0 VGM unsupported Cunning Artisan
  5c0608baf73069b365826e44 VGM unsupported Hold Breath
  5affc3c5cfd8e5b0232193ac VGM unsupported Hunter's Lore
  00e7695f75a8da88875cc68d VGM unsupported Natural Armor
  0c9936cab58385498b6e631f VGM unsupported Hungry Jaws
  5c22c9046d0f688d28e03ea5 VGM unsupported Languages
b3ee74da70ee1366d4755232 LR partial Locathah
  c8d3d00d6196900219e3e502 LR unsupported Age
  10ac8b748239b72e11b6713c LR unsupported Alignment
  6d74990a832ec64b30043d78 LR unsupported Natural Armor
  530278313bfa4e0241de953e LR unsupported Observant & Athletic
  f8054b26f63e393292e71cd3 LR unsupported Leviathan Will
  e9253f86237cc2f3d49d1b3a LR unsupported Limited Amphibiousness
  a3d3306d76940aac51959429 LR unsupported Size
  b28ae3ec540633fd18c19e39 LR unsupported Language
a469da64898a9f5462d36eb2 LFL partial Lorwyn Changeling
  4d06355038c0d616fb0b6844 LFL unsupported Shape Self
  ff334bda368cf5ce1aea7f66 LFL unsupported Darkvision
  0d536be68ebf137798624a4e LFL unsupported Delightful Imitator
  ffb8858e8087a6b972cd7ad1 LFL unsupported Unpredictable Movement
c73f5893af092e5bb9eefdf5 GGR partial Loxodon
  84f6812e66cb46bbaa37441e GGR unsupported Age
  bc761e52332207f68d0cd8b5 GGR unsupported Alignment
  5b60e58ef3c19cc87ff02a37 GGR unsupported Size
  b3cd0b81dce3cbd715777fb6 GGR unsupported Powerful Build
  05d2627898998c3a0fd62630 GGR unsupported Loxodon Serenity
  7b8771099b50ef45593a564e GGR unsupported Natural Armor
  a516d2cfca33fab5cbcf63f4 GGR unsupported Tip: AC Calculations Don't Stack
  0544ac772c75bfa06b0488de GGR unsupported Trunk
  95a5b91857e86ca76503412e GGR unsupported Keen Smell
  3c30be4d77fdbf39e4bb46bd GGR unsupported Languages
d44e04bc7844b746ee4fb23f DMG partial Merfolk
  f6412dd81ec75a770cc71302 DMG unsupported Amphibious
  ccda238d9f786728047bd5f3 DMG unsupported Languages
e4a634f2e77b0ef7cc35f6d0 PSZ partial Merfolk
  23412b393b2a7e00a43e297d PSZ unsupported Age
  c5b4077c4054db7ee157c351 PSZ unsupported Alignment
  5d065501467e0e4af10a64d0 PSZ unsupported Amphibious
  e7fb662fdbf67ed292cf7a9a PSZ unsupported Size
  f4e2fef94d7ff74559504f2c PSZ unsupported Swimming
  48779428c204a16e3f35b038 PSZ unsupported Languages
c278d48b08d3e7908f6a98d4 GGR partial Minotaur
  261ba48c9afba57651c6193e GGR unsupported Age
  9d2f5253f4fe83b46d32de1f GGR unsupported Alignment
  11f81943b5f5117984634c08 GGR unsupported Size
  8ace20ef88542cee3d9a9551 GGR unsupported Horns
  888fbc9467736dbcfbe9bafc GGR unsupported Goring Rush
  7721e103b320950a3cc51f9e GGR unsupported Hammering Horns
  71bcecc1c6ac2f3d02d0b699 GGR unsupported Imposing Presence
  59021dd96d50e07917c1d196 GGR unsupported Languages
d6c260209f4e1a7566ce8a98 MOT partial Minotaur
  e68195433825ebe6cb549337 MOT unsupported Age
  b9e3dbac9c70a7d776deb30e MOT unsupported Alignment
  5105ef07d0876095c4916064 MOT unsupported Size
  e48399639e8da32592526f15 MOT unsupported Horns
  e108c1ea8bed37fab8308699 MOT unsupported Goring Rush
  a5178024ac89d9a477e4d994 MOT unsupported Hammering Horns
  ac974006b4dbd85ddd24898c MOT unsupported Imposing Presence
  feb206cc4f8f64a3bd9be0fb MOT unsupported Languages
e61650d91449c81e56422380 MPMM partial Minotaur
  25eb476ae969eecf6f0ccc1c MPMM unsupported Horns
  18bd8c38ca7dcd842e208bdb MPMM unsupported Goring Rush
  ebcccce9166bfb6880bf2a70 MPMM unsupported Hammering Horns
  bf5af76f43ec43db690f22e4 MPMM unsupported Labyrinthine Recall
ebfde4461660e20ea6a5bed3 PSA partial Minotaur (Amonkhet)
  d3a7bbb2759ab1f4887d574c PSA unsupported Age
  be95cd00ed36cb347b015962 PSA unsupported Alignment
  da58bbc016b9c15f752f5cab PSA unsupported Size
  2ca04e9a5caca453e4a78fe2 PSA unsupported Natural Weapon
  6d76aea0c2b06d49814d6c7a PSA unsupported Menacing
  a0d5be00366ee7257da23c33 PSA partial Relentless Endurance
  a3e88bc307cf48905919415f PSA unsupported Savage Attacks
  4cc8d6ed7b2084f7c0d37fc1 PSA unsupported Languages
a16891aa7a92b2dc07c51330 PSA partial Naga
  e9c27520669850da19fa4dd3 PSA unsupported Age
  c0d6cce8b6cc1d0ad0225cfe PSA unsupported Alignment
  567d42c721774630a3254a31 PSA unsupported Size
  7f5cb5210796b3ad926ec879 PSA unsupported Speed Burst
  e5e774ed97245d89b201008e PSA unsupported Natural Weapons
  c2325d80210b2685e6793654 PSA unsupported Poison Immunity
  6d305b28c7c71a9bdfcaec76 PSA unsupported Poison Affinity
  951fd464cd1d208664dd98bc PSA unsupported Languages
20a9c81d29fcf92593c527de DMG partial Orc
  9ee32c6d0d6a26eb5b1da36a DMG unsupported Aggressive
  9dc0b2baed4284d897728c8f DMG unsupported Darkvision
  53f505c97770eb925c0755a1 DMG unsupported Languages
c113c3e24cd33913b4ef8af1 EGW partial Orc
  93559f6e2fd8269a3c410319 EGW unsupported Age
  ed8143f7232d360a6b46f98d EGW unsupported Alignment
  19648de5030941dd0ae686bf EGW unsupported Size
  89afee81ffd63c702eabaddd EGW unsupported Darkvision
  0f5ac8706ab9f5d136161d62 EGW unsupported Aggressive
  2e7b9b7ed9672f2d87140630 EGW unsupported Primal Intuition
  a8a2d3734ff4df3a5bf6f4c9 EGW unsupported Powerful Build
  a5cec629cf91959e04dc6561 EGW unsupported Languages
7a853cdd5c8ab26eb3f734c7 ERLW partial Orc
  2514a94c4699683a796d7f70 ERLW unsupported Age
  b4d29685d25acea464dc953a ERLW unsupported Alignment
  c4f91fefea112de60b0f80ed ERLW unsupported Size
  e909c5ce7691683370a8c4f6 ERLW unsupported Darkvision
  b71fa954810877b44a7d0ebf ERLW unsupported Aggressive
  bd05a0ae8d903de1bc5e1cae ERLW unsupported Primal Intuition
  0798d05bbafc17abc070e316 ERLW unsupported Powerful Build
  b15c75fee0463052fc04f0d2 ERLW unsupported Languages
4340959860b5fa7e4cac31c0 MPMM partial Orc
  ed8b3dd3f1e08d55ad06e726 MPMM partial Adrenaline Rush
  c3aa7bec58b3007a9c4c6304 MPMM unsupported Darkvision
  461b3ff64bbae8a1c41fe0f2 MPMM unsupported Powerful Build
  93ab822c71c1c308d7477531 MPMM partial Relentless Endurance
541ee1dd095dfb9318792a73 VGM partial Orc
  5fc85c98ae3667c6b03b89da VGM unsupported Age
  0c980d64187370665bc5e43a VGM unsupported Size
  9e0bfaf84bfaae1870fc49c9 VGM unsupported Darkvision
  b506dc2b2981c3b2192a75b0 VGM unsupported Aggressive
  e63a7a3912a9c3040b2e023f VGM unsupported Primal Intuition
  9876fbe0da3fcee390610368 VGM unsupported Powerful Build
  6aa9ecfd216c7760170ec05c VGM unsupported Languages
9f6ca5386c04be7a7707527b XPHB partial Orc
  3048766dcf92671ac43939f0 XPHB partial Adrenaline Rush
  bdd59e0cf0f9dda5d20c81aa XPHB unsupported Darkvision
  b59fd0db41b791c974499fb7 XPHB partial Relentless Endurance
ab77b30b1ea991f75c12802a PSX partial Orc (Ixalan)
  a86ece23fb1c0eb745902f74 PSX unsupported Age
  d241c9b85603436d3aa2f666 PSX unsupported Alignment
  cc02a9f4575cca97daf04dbb PSX unsupported Size
  2e72b026626e322159fa21fa PSX unsupported Menacing
  78242dddf5fde8ed29f275ff PSX partial Relentless Endurance
  39a1b006c6f9cd25bbdcfd29 PSX unsupported Savage Attacks
  b5ff5ecad9e47b23980f3b82 PSX unsupported Darkvision
  7ecf7cd40610faf8bd487b9a PSX unsupported Languages
ccb4c31f48a5e607de94698c SCC partial Owlin
  ea843f3df8174aa946847ff1 SCC unsupported Size
  5a86d99eac2970d46e6441ba SCC unsupported Darkvision
  4b2331d9a461ab83076a9d11 SCC unsupported Flight
  1ceb0c4dc0ca461c325ca42c SCC unsupported Silent Feathers
4e2c481d81fd6eaebe62fbe0 AAG partial Plasmoid
  b0d6e00d177581b9a86a9307 AAG unsupported Creature Type
  5cca325425a1f2464421972f AAG unsupported Size
  a61c685b1a6c83567cc032bf AAG unsupported Amorphous
  87c7a46a55373b8cf5381391 AAG unsupported Darkvision
  4399620ca62947637f82d06c AAG unsupported Hold Breath
  e0352e724c30a53192d1d8c9 AAG unsupported Natural Resilience
  e5043b908d4ee9e08803a238 AAG unsupported Shape Self
3a87e281ed5a9f6efea2af89 VRGR partial Reborn
  18333f51e5e3eb7d68e20b17 VRGR unsupported Size
  8b2760acf5a0c42e416c4591 VRGR unsupported Ancestral Legacy
  c6b1ada6b250b8d9bc6408e1 VRGR unsupported Deathless Nature
  b32258762fa9ba524c37f52e VRGR unsupported Knowledge from a Past Life
f0912bfd3bf5c7aa66bf4854 LFL partial Rimekin
  7349db584ce598583d2ce001 LFL unsupported Cold Fire Magic
  2c4da4822745ffeaeaac4e77 LFL unsupported Cold Resistance
  af39828f947baec02cd6b06f LFL unsupported Darkvision
357236599984cad9053eab9c MOT partial Satyr
  d5d326051ed92696caff06c3 MOT unsupported Age
  d04fc6801735374fc337ec96 MOT unsupported Alignment
  46584ed500fd2fb78d34b9a3 MOT unsupported Size
  3c001de3b5eebcdadeb8a296 MOT unsupported Fey
  c5b187db91ba212900ef78f1 MOT unsupported Ram
  6c5f7e24ce6bc476b4780417 MOT situational Magic Resistance
  f5f3615b27c04d94937d2d1c MOT unsupported Mirthful Leaps
  6674d51ab9e89edc814c1b91 MOT unsupported Reveler
  91c7197cfc39c7a15e85b177 MOT unsupported Languages
8f358b6879e35dd74565d748 MPMM partial Satyr
  753aaa9f85870c730a7b0fd9 MPMM unsupported Creature Type
  16c2b62973495f067166c40d MPMM unsupported Ram
  3d1d64008971cf247617e81d MPMM situational Magic Resistance
  702c57f545ca6e5b50fa439d MPMM unsupported Mirthful Leaps
  4fcabeeda267d1d1130b5159 MPMM unsupported Reveler
3b75b4012184646e7f4edf8e MPMM partial Sea Elf
  08c7c8a60d4bf25a87726f47 MPMM unsupported Creature Type
  1c715778f0bc145d38c5184f MPMM unsupported Speed
  0693f3a5b23cea7f498b8cd9 MPMM unsupported Child of the Sea
  7a5eb66ef5669251d1d4ac80 MPMM unsupported Darkvision
  16688959db694d93da5844dd MPMM situational Fey Ancestry
  68fb275489c6233f0af8b58a MPMM unsupported Friend of the Sea
  a0de489396e26170ad712485 MPMM unsupported Keen Senses
  2e9ec75091559c140f0b00eb MPMM unsupported Trance
b84db419043b77c8b2d02deb MPMM partial Shadar-Kai
  5e78bf43e397ffd27f43725a MPMM unsupported Creature Type
  69f3555cbe9cbebd66ff635b MPMM unsupported Blessing of the Raven Queen
  cb03216bf76cebd80e44bc9d MPMM unsupported Darkvision
  4bf2f217400712e1ebd85c90 MPMM situational Fey Ancestry
  8a87d2a97cc0c98cdb3944e3 MPMM unsupported Keen Senses
  ce1d55095f3c72f6d9c20868 MPMM unsupported Necrotic Resistance
  72b16771749d2786646f45e6 MPMM unsupported Trance
0d1f9e9e843a6311ef6933d7 EFA partial Shifter
  259ba12c36ae526a6a76cbcb EFA unsupported Bestial Instincts
  c94d457d69a5d58276b5cf21 EFA unsupported Darkvision
  3ba5e0f21d240048647e5ea2 EFA unsupported Shifting
  39db168d29bc81416d49e970 EFA unsupported Beasthide
  246bfaf1f3136d0cd0cdf894 EFA unsupported Longtooth
  1d5f3425dc82c9eda105d930 EFA unsupported Swiftstride
  f313385e934e2c02333401d1 EFA unsupported Wildhunt
152cfafa16cb2a04b48b6144 ERLW partial Shifter
  b316c98c78d5d17f082943a2 ERLW unsupported Age
  624bba1b15bcc5b5ba187924 ERLW unsupported Alignment
  ca0340fdfc8405eb07d4b359 ERLW unsupported Size
  09fe7d8d4657677baa971c75 ERLW unsupported Speed
  63999cba7d8dc0e49523f55d ERLW unsupported Darkvision
  77388a7b75fa6a293b32b676 ERLW unsupported Shifting
  6ee96d325641e61b2cd8a629 ERLW unsupported Languages
9dd28407d6f7a771f4fc9a91 MPMM partial Shifter
  281af5f8df055c0ae533105b MPMM unsupported Bestial Instincts
  44926392aa241c381c702200 MPMM unsupported Darkvision
  ba1f6499acb8cda20debd70d MPMM unsupported Shifting
  ab66ff6e957aa071d76a8f25 MPMM unsupported Beasthide
  bc18c43d85100c97308315e0 MPMM unsupported Longtooth
  5892430f6d4715dd59d65130 MPMM unsupported Swiftstride
  d080f214e40c2315b7338563 MPMM unsupported Wildhunt
adec1af44c06de067706b3da GGR partial Simic Hybrid
  8880b056e825076101133092 GGR unsupported Age
  85d2359dcc1c32462d5a308f GGR unsupported Alignment
  143f9d71c21ee08fb2b4f6ce GGR unsupported Size
  99b32fd649a802366d17a605 GGR unsupported Darkvision
  bef5e1cc134b0c431da9de91 GGR unsupported Languages
  edbbfe74a6b9b992100a4d65 GGR unsupported Animal Enhancement
  27dda3da1f28d0043dfc6b14 GGR unsupported Manta Glide
  31fa25f34f4d9ecbd2cd7638 GGR unsupported Nimble Climber
  0b37ee972f85ee495db063ed GGR unsupported Underwater Adaptation
  995e0a30e337148361d8acb2 GGR unsupported Grappling Appendage
  93ba8c82628ae34752662a31 GGR unsupported Carapace
  4f69e5951d3c0fcc484bbaf7 GGR unsupported Acid Spit
d4e0376a01fb397a33611256 PSX partial Siren
  29fa3f5d5f0df49392bc4030 PSX unsupported Alignment
  b84f9fbf0cb210431d8efd06 PSX unsupported Size
  a8bc36849ebfc1bd1a44dc22 PSX unsupported Siren's Song
  59ebd55183b1ef5943218ae2 PSX unsupported Flight
  307847e45749d600514b7d88 PSX unsupported Languages
13f537ef09c10c4a2a1a859a DMG partial Skeleton
  9197a59490ce01bfe5938df9 DMG unsupported Creature Type
  00c490910c02f3c40a0a9a5b DMG unsupported Brittle Bones
  c99048ce1e23eb3497f9b64f DMG unsupported Undead Nature
  ac91cf473a4a76a495472ace DMG unsupported Darkvision
  8acde75eb2bc78c8efc07680 DMG unsupported Languages
6702cfccba3527d8429dc4fa MPMM partial Tabaxi
  f06401e96a042728579160ae MPMM unsupported Size
  c0f3102f776c44243bdfd085 MPMM unsupported Speed
  b00d26da2e1afe4fd6ffca77 MPMM unsupported Cat's Claws
  060316312fad2c019b156a43 MPMM unsupported Cat's Talent
  453ac566a9618378685b3cf4 MPMM unsupported Darkvision
  7cb99b6906a62667a83c81ec MPMM unsupported Feline Agility
939f4128f7b8ee102d488c71 VGM partial Tabaxi
  14cb976328abb6f847ed0f28 VGM unsupported Age
  92dd2ffc2d2044aace315773 VGM unsupported Size
  c3cdee44a0b89436840d1607 VGM unsupported Darkvision
  42cf0c9a4273f1a0fe8b81fc VGM unsupported Feline Agility
  8177c55cf7ba7cdd8b960402 VGM unsupported Cat's Claws
  3f98500db39e7905793e0a1f VGM unsupported Cat's Talents
  3d314fe3f9711be90b3b4e41 VGM unsupported Languages
d2b9b80979a01d0f42e8283c AAG partial Thri-kreen
  469322ff569ab9d8f8cf47b9 AAG unsupported Creature Type
  20eb4f7dd9c93024e0f8b670 AAG unsupported Size
  d862656f55b3415d8aa5c3b5 AAG unsupported Chameleon Carapace
  1e44361bcc5bdcbd2d33742f AAG unsupported Darkvision
  e75cff7614c84b4d792471ba AAG unsupported Secondary Arms
  04ea7483083c17b2c9526477 AAG unsupported Sleepless
  8b8ba1b58a7d2a958f1bff07 AAG unsupported Thri-kreen Telepathy
27d069c3d46393f062ec8de9 PHB partial Tiefling
  d239a1e4f6456c753db28415 PHB unsupported Age
  32efb25f2d8abe9284eca66f PHB unsupported Size
  7e2fa859390e113341cfa3c6 PHB unsupported Darkvision
  daca4975ed393806be0b4c9a PHB unsupported Hellish Resistance
  49eaa99b8294960582f5e6c4 PHB unsupported Infernal Legacy
  20eed6012071fa6dba404b36 PHB unsupported Languages
4ed4d4da04996880db98eae5 XPHB partial Tiefling
  f15aaee7821631e2699b5856 XPHB unsupported Darkvision
  a677275a0f404a2c49549b33 XPHB unsupported Fiendish Legacy
  8e4d3966ced26620e6ca2793 XPHB unsupported Otherworldly Presence
e9d531c708d9635c2cc72c1f MPMM partial Tortle
  5747747df74df82e4d14071c MPMM unsupported Size
  ead392c84c9f60173df929ca MPMM unsupported Claws
  91833b21ed55525183fabeda MPMM unsupported Hold Breath
  693f6e0631d31736f662ef29 MPMM unsupported Natural Armor
  6feab2aae0ee5940f2e46bb7 MPMM unsupported Nature's Intuition
  cf6be0ddc558bf8e4e808366 MPMM unsupported Shell Defense
87a0c490e50f70f2919a4add TTP partial Tortle
  2df6e59994aaa5a967d1b661 TTP unsupported Age
  83cc6506ddd3db24ec809a36 TTP unsupported Alignment
  330cc7844389463401a77371 TTP unsupported Size
  e84262080594005f9557f78f TTP unsupported Claws
  ac974b24838c9560e4f4791e TTP unsupported Hold Breath
  1f0f45b30383a743bbc2159a TTP unsupported Natural Armor
  a4f3664e109fbebc653ab0c3 TTP unsupported Shell Defense
  d16f679ef4fcd3db279508e5 TTP unsupported Survival Instinct
  ec8684ec82a0e55e0b69e71c TTP unsupported Languages
b664145e46270e6cb38a041a MOT partial Triton
  703c9335981151bd2b2f1c8f MOT unsupported Age
  b636f975c7ff4be1989e6ca0 MOT unsupported Size
  d54f6f31ca86c150fdcc8313 MOT unsupported Swim Speed
  c6d12eef7b4a68f64447edfd MOT unsupported Amphibious
  8b8e3faac5c1e922a202055d MOT unsupported Control Air and Water
  47ec048cf5a42baf6744924b MOT unsupported Darkvision
  783c88e722ae939377994062 MOT unsupported Emissary of the Sea
  5263d4c9a3f26402a469a77f MOT unsupported Guardians of the Depths
  373cbb5bf46ef4df3fe40bec MOT unsupported Languages
  d41ade7422b540884be38993 MOT unsupported Alignment
c4fea00ad00c48a966adbe78 MPMM partial Triton
  c60d43a8e0ad1ec42e8d7115 MPMM unsupported Speed
  109e5db51b6d18fb59cee723 MPMM unsupported Amphibious
  242d3221fa66965238da9047 MPMM unsupported Control Air and Water
  2cc58dd5a0c4e2e8526a2818 MPMM unsupported Darkvision
  253b40db8ac01ce0becd37b9 MPMM unsupported Emissary of the Sea
  263157560d0e423f34b374c8 MPMM unsupported Guardian of the Depths
eddf23e2695920e6f101b404 VGM partial Triton
  79d35ac8d716e4443452e537 VGM unsupported Age
  583bfa34bfc5c5ecd4a18c26 VGM unsupported Size
  ce6f8bb3f1d8d16d0f0febae VGM unsupported Swim Speed
  02b0cefef57d4dbf5208742b VGM unsupported Amphibious
  7cd41a7962650345eee3acf1 VGM unsupported Control Air and Water
  7ae190527e901cf289ef5591 VGM unsupported Darkvision
  bf1a815487dbd698a1624e94 VGM unsupported Emissary of the Sea
  0ce02bf197812d5a1a9bd593 VGM unsupported Guardians of the Depths
  efced38568799862faced8ff VGM unsupported Languages
2b71a1fe66c5fa8d36797f38 DMG partial Troglodyte
  2d695e5a28705e8a98081510 DMG unsupported Chameleon Skin
  0db2a0fc71d5c1a3ad46f806 DMG unsupported Stench
  9f38fcf4aff58490751cffe7 DMG situational Sunlight Sensitivity
  3a0bc02d082af25bcc11b5b9 DMG unsupported Natural Armor
  9eb2c39e1ed639745eac69b0 DMG unsupported Darkvision
  373c3ec8b22d8c5457c8c6e6 DMG unsupported Languages
248422dd13116bda669145e9 PSZ partial Vampire
  44005c75107903f38f5fce1b PSZ unsupported Age
  ba636544004da2c18e43ed6d PSZ unsupported Alignment
  50ed54e1c53dd5e88bd1749f PSZ unsupported Size
  35b77fd7f1663c61069fc112 PSZ unsupported Blood Thirst
  e2f11c73b40273609f02e7c5 PSZ unsupported Darkvision
  972e0f263cc262453315817b PSZ unsupported Languages
  7508609f367632a175bd2817 PSZ unsupported Vampiric Resistance
8c0f3425839a2a7e7c67b1c7 GGR partial Vedalken
  74273a2f5aa4b2484cd1f7ee GGR unsupported Age
  7a94843e6631f503583f09a4 GGR unsupported Alignment
  0e8558da15a4f3a292b4cf57 GGR unsupported Size
  8ebbaf16ea8b0fa15db34550 GGR unsupported Vedalken Dispassion
  327476f6caa326a273a0c1b1 GGR unsupported Tireless Precision
  2cdf0564e975796912c0bb4b GGR unsupported Partially Amphibious
  70a8f5f4a1739a8bacffe852 GGR unsupported Languages
40d6b05284588da1e3c5b42d PSK partial Vedalken
  69a9a821698ba35c53fa1f9f PSK unsupported Age
  78f1319f349c530a9a76975a PSK unsupported Alignment
  e6a7d7b8c8cec024af9d2b27 PSK unsupported Size
  e119d9869b7ee989186e8153 PSK unsupported Languages
  346a464574766e1fdb01444e PSK unsupported Vedalken Cunning
  28c8f3e953f4d301731cdbf2 PSK unsupported Aether Lore
95cb0c9c383f4e8d7bef46d3 AI partial Verdan
  6e3da04da7e3615629e30883 AI unsupported Age
  373d790ecfa292b459b049f0 AI unsupported Alignment
  742cdb9851351b4c85e4b44f AI unsupported Size
  c4952495aad5fc13969e4e79 AI unsupported Black Blood Healing
  7c86a7c2682db0fbc2cc957f AI unsupported Limited Telepathy
  2a81ee9acb186d0a6030ca52 AI unsupported Persuasive
  4499e667e674e755857a71c0 AI unsupported Telepathic Insight
  56c72f98f08123d997987378 AI unsupported Language
2b74344840db736ca76d2afa EFA partial Warforged
  14a4f4857041cb2b94e86fe2 EFA unsupported Construct Resilience
  9382edfb058e174ce775f47e EFA unsupported Integrated Protection
  ad2133ae51788a0fd232a21b EFA unsupported Sentry's Rest
  8131c4c25097c2359159d4d4 EFA unsupported Specialized Design
  3542fa4fd3457eeff821881d EFA partial Tireless
e1d5fece6ff34c0012ecfe7c ERLW partial Warforged
  40400b8ad0bd5e2fc1e204b2 ERLW unsupported Age
  fd9a3adb863e198e4e3b277c ERLW unsupported Alignment
  e0964b2fdc0c541a7fbcf632 ERLW unsupported Size
  a3b3e4285a3711bbdcffb503 ERLW unsupported Constructed Resilience
  c393e43c613b5b203c265f76 ERLW unsupported Sentry's Rest
  46ee313930a5bc520a110957 ERLW unsupported Integrated Protection
  113642465016c66a8d216d50 ERLW unsupported Specialized Design
  bc2184038153dd4f3f86c480 ERLW unsupported Languages
9b5de2c62a0cb0fe8a535744 MPMM partial Yuan-Ti
  50278b0e4a2d690a7154fea0 MPMM unsupported Size
  074e2fcb035f9659b0936c7d MPMM unsupported Darkvision
  ae91350b962089f9dfbc3c48 MPMM situational Magic Resistance
  8b749a189fe8a5e3ccbf51c5 MPMM unsupported Poison Resilience
  3260462393a522ba75d3c1da MPMM unsupported Serpentine Spellcasting
0e96de2ce2731c7735930e2e VGM partial Yuan-ti Pureblood
  9af426814400503c3bc41ca4 VGM unsupported Age
  ac3965478d46b0a55ed65166 VGM unsupported Size
  753cec4f4a990aa737f5e040 VGM unsupported Darkvision
  2e194d617ea3350bde3fb358 VGM unsupported Innate Spellcasting
  8e37dbc2daed26bdd366c6af VGM situational Magic Resistance
  534d1b28c22a5ec0219f3063 VGM unsupported Poison Immunity
  2f02bebcbf2ef35f6670b73f VGM unsupported Languages
95d8154bf986cb2ad0c1f447 DMG partial Zombie
  13358aaa5fae1710c111b9df DMG unsupported Creature Type
  830edd1c3a08f48dbf24af14 DMG unsupported Undead Fortitude
  a4cecf4ed78226e60bc5728e DMG unsupported Undead Nature
  b460a54211b2c65ac10c5b61 DMG unsupported Darkvision
  49dbbba02c9e2b2223574331 DMG unsupported Languages
~~~~

### subraces

~~~~text
9595771c73eaef4dcd766a6c PSA partial Amonkhet
  5c1cfca2e322831c6aa95a5b PSA unsupported Skills
  2e76752c209f4dbbb056b5d6 PSA unsupported Feat
  fcb3a9cead0e53de18adf38a PSA unsupported Age
  b1c438502edd0b4232068bdb PSA unsupported Languages
  8a99d153ec8ff636389eec51 PSA unsupported Alignment
4742edbcae1ade625e002304 VGM partial Fallen
  b86ebbb6bf2921b7f0c375b6 VGM unsupported Necrotic Shroud
5eae1f545ac0048346c3f11b VGM partial Protector
  5af0078955bcd197cbcccfde VGM unsupported Radiant Soul
cc27f010eb1f74b8e22466bd VGM partial Scourge
  082e288cacccf968c87f409d VGM unsupported Radiant Consumption
823b46fd22276a406ea8bc73 PSA partial Hawk-Headed
  a6ac789199f5f5c2446ce910 PSA unsupported Hawkeyed
a21d8373ddbbd0524296394b PSA partial Ibis-Headed
  9c5d89783b0d741705ff70a1 PSA unsupported Kefnet's Blessing
081779f8c26b3745c26ab6e4 PHB partial Standard Dragonborn
2e8ef9f4a00983015779f881 EGW partial Draconblood
  8e3c9022be44878847303462 EGW unsupported Darkvision
  d537f24635ea9356d378d652 EGW unsupported Forceful Presence
  dde8a85f114563fea31e12d6 EGW unsupported Draconic Ancestry
9d0a529011dbce741e2d2e00 EGW partial Ravenite
  bf6131c902a055a2db675e98 EGW unsupported Darkvision
  06505789038045f5408692e8 EGW unsupported Vengeful Assault
  139ad53177f429dc712c946e EGW unsupported Draconic Ancestry
02d83cdc2f6c01ab9a4aa58d MTF partial Duergar
  1eb94d3e463c22c03ad1fcae MTF unsupported Superior Darkvision
  4886aedb25ce8336681d649f MTF unsupported Duergar Resilience
  4060342f40ca5c29345a8b78 MTF unsupported Languages
  47ce193ea19a9173a5d7bce5 MTF unsupported Duergar Magic
  4b41b042ea15c5025424169b MTF situational Sunlight Sensitivity
980a13453fbc6b64a3692fc2 PHB partial Hill
a14c7db6c0a5435124ec9aa0 ERLW partial Mark of Warding
  0e58d874e1cffef3d94fdabb ERLW unsupported Warder's Intuition
  cdb27ce9a094cf5074b11aec ERLW unsupported Wards and Seals
  9bb91567fb51b6ca54839189 ERLW unsupported Spells of the Mark
90fa1bb3571bcdb727424c5a PHB partial Mountain
  1b83701a54d6867a2974a15e PHB unsupported Dwarven Armor Training
3d801cbb9fbfb594d4ff941b PHB partial Drow
  032a9794e122b306dfee1130 PHB unsupported Superior Darkvision
  71c7644ebf8814057b6d4e88 PHB situational Sunlight Sensitivity
  9f1d8907d0b350ec0ce9565a PHB unsupported Drow Magic
  d2e8d368feae5a5d6497ea82 PHB unsupported Drow Weapon Training
8a2e0340f6679f93ece30f67 DMG partial Eladrin
  4ed191982ee3c16d8a3baeb2 DMG unsupported Elf Weapon Training
  af69f76b5edde5f8aa295a06 DMG unsupported Fey Step
8fb6589594e0ce860eff396a MTF partial Eladrin
  73f72d91c78ad0af09006e76 MTF unsupported Fey Step
  3b10987089c3adf59f5f686f MTF unsupported Autumn
  1b5132533cd00d6f662d9870 MTF unsupported Winter
  cbb59e80a6a1345b8f7aa9a6 MTF unsupported Spring
  1b1fa3c94c9045043e35f6e1 MTF unsupported Summer
3c9203c0f9ae425e34e55e2a PHB partial High
  fba2f47fb88358c4e9cd4e26 PHB unsupported Elf Weapon Training
  8112424e79959c09305023f5 PHB unsupported Cantrip
  ac67af633ff57e50dd9fa6ff PHB unsupported Extra Language
784233ae561189643b520a43 ERLW partial Mark of Shadow
  004e7aa038a9441b87cb0dbd ERLW unsupported Cunning Intuition
  4fb5db5b6af23cb16f5294d8 ERLW unsupported Shape Shadows
  7ef8a4f17d35ca1296bb10b3 ERLW unsupported Spells of the Mark
297df4d15e820c432fb43010 EGW partial Pallid
  735410a46297a2c60f9f52aa EGW unsupported Incisive Sense
  6c442a8a092c1aa3e87c22fc EGW unsupported Blessing of the Moon Weaver
98a875a5530fec39bd1a6a9b MTF partial Sea
  c702264de472b70cd3db3f3c MTF unsupported Sea Elf Training
  6f04a1e5db49b9a0fa77e7a0 MTF unsupported Child of the Sea
  388a82b48e42b9b250c2d73e MTF unsupported Friend of the Sea
  123a45d101617b90600bf127 MTF unsupported Extra Language
ba9d24805f0b090d53ac2317 MTF partial Shadar-kai
  06dc1cf5a660cea407e44e8e MTF unsupported Necrotic Resistance
  73905cfed0af5cf9a4693b39 MTF unsupported Blessing of the Raven Queen
46c0f09a45edd6367ce0d721 PHB partial Wood
  2d50f5d7be023915e8c2c3a9 PHB unsupported Elf Weapon Training
  b50f5460ca0dc44728c31619 PHB unsupported Fleet of Foot
  f56d177b9fd69e7e4452ad9e PHB unsupported Mask of the Wild
59e62c7f7e10f9e70cc157b2 PSK partial Bishatar and Tirahar
  13227472f0b825927b9b81b9 PSK unsupported Fleet of Foot
  92c228beb041572bf0429a71 PSK unsupported Mask of the Wild
88ae8ec8e0935e50080ce858 PSK partial Vahadar
  76f1fa29e505f5558012ab1d PSK unsupported Cantrip
  f38cd1812d10709943a89902 PSK unsupported Extra Language
407da4f8e2d80f97ec17ab7f PSZ partial Joraga Nation
  d98584cfc8ae9d8cf09059b0 PSZ unsupported Mask of the Wild
  b032255bbcfdbc09cc48d6f8 PSZ unsupported Elf Weapon Training
  8d93f8d6def5f0f26eb14a80 PSZ unsupported Fleet of Foot
4bc03fbe128aeac57a83517b PSZ partial Mul Daya Nation
  29735fd32aa777a56219ac07 PSZ unsupported Mul Daya Magic
  72022e0221e152ff1767d163 PSZ unsupported Superior Darkvision
  171b7d7df191604d68c5b2e4 PSZ situational Sunlight Sensitivity
  8f0df89c5cab1e0b868fe4f8 PSZ unsupported Elf Weapon Training
6d823acde18ccb1e3a75fd29 PSZ partial Tajuru Nation
  2b25ebdaadecd90df61f27d8 PSZ unsupported Skill Versatility
ebc570728a149d1ab3f43c60 EEPC partial Air
  43d51e08fd63dc63067d6658 EEPC unsupported Unending Breath
  6afa2b1876499e8e92c276dd EEPC unsupported Mingle with the Wind
c79ef3bee6abe16a7ed3e394 EEPC partial Earth
  5acad4f35c401ce768d94add EEPC unsupported Earth Walk
  59313cc10858c6c53ce2625a EEPC unsupported Merge with Stone
bd3e2a1cf399198ea34c2f67 EEPC partial Fire
  ee6bc653c57ef7a567aafcb7 EEPC unsupported Darkvision
  87705462a827e279a77372b8 EEPC unsupported Fire Resistance
  e5602c2792bedb5dcb9e5180 EEPC unsupported Reach to the Blaze
ac39cdeb265ecc3b4a5b0e0e EEPC partial Water
  39b8e25ce0592cbcd9cc823f EEPC unsupported Acid Resistance
  57952349934fcad44aeb7c66 EEPC unsupported Amphibious
  30b5a2d37da5d4a0a1489492 EEPC unsupported Swim
  e21c790db42beb07bacaf7d6 EEPC unsupported Call to the Wave
81d9f0c69a952b19afbcbcd0 MPMM partial Air
  8dad0b07d1679acd04d41a2a MPMM unsupported Unending Breath
  aaafb4bdaafa75e5d2962896 MPMM unsupported Lightning Resistance
  15b0c23f2a3a6c1d8c09781e MPMM unsupported Mingle with the Wind
32102b0198b0bbdea70fadf7 MPMM partial Earth
  2524863d80deddebd3d7d755 MPMM unsupported Earth Walk
  e62bb1539d017082ea4d7567 MPMM unsupported Merge with Stone
3efaf4f24835825af4713f32 MPMM partial Fire
  84826bcaea3464042c444405 MPMM unsupported Fire Resistance
  43291e7f29c673f275421ab9 MPMM unsupported Reach to the Blaze
81cd68682ecf970b89bd3bf0 MPMM partial Water
  3561d2b3fb9036851bb5f994 MPMM unsupported Speed
  722b0c7c9e3f1db2bf57b354 MPMM unsupported Acid Resistance
  16666d262e700f46dbf64fe1 MPMM unsupported Amphibious
  f1525a1fb18e895dc214edfe MPMM unsupported Call to the Wave
dd3dadb0102ea2fd7fe94e73 MTF partial Githyanki
  478a79e2ee70d70c921bb34b MTF unsupported Alignment
  fc0638c5e55f1911edfed6be MTF unsupported Decadent Mastery
  3abf5f092ac996e3481af81e MTF unsupported Martial Prodigy
  19dc60cbc3bc15c04f5ef636 MTF unsupported Githyanki Psionics
78e67e7bfed7860be5d3c4e8 MTF partial Githzerai
  7db00d6386d1d03062246a50 MTF unsupported Alignment
  61948abcc270dffefc2d5ffd MTF unsupported Mental Discipline
  a4e5633437b0e4c42e2181cd MTF unsupported Githzerai Psionics
638dc22fd88a3f64d3f97715 MTF partial Deep
  69f1b664f0afdf0f313129ce MTF unsupported Age
  791065d2aebe2d27e1b955d8 MTF unsupported Size
  8a2228d0c0a780c38e33adb9 MTF unsupported Alignment
  c4a0d44bd72fd4a4407f4d3c MTF unsupported Superior Darkvision
  c1d17de1edc947d155177853 MTF unsupported Stone Camouflage
  c32c892ae160a3725ac23376 MTF unsupported Languages
988d2dc768c60d034402c46a SCAG partial Deep/Svirfneblin
  70bef35e10cfb03d8e7f8bd3 SCAG unsupported Age
  4d9eddc8f5d42542dd5ae04f SCAG unsupported Alignment
  1a35deb006e2ae415adce62c SCAG unsupported Size
  c9bdfdf0c4df6728327c5ce6 SCAG unsupported Superior Darkvision
  a391d3d38160505d2d382e31 SCAG unsupported Stone Camouflage
  8258b9d1a9dc0360b5c29bbf SCAG unsupported Languages
8a2ac8f71e7a88b441455a86 PHB partial Forest
  6b96ea73bb0005a95e4413e7 PHB unsupported Natural Illusionist
  6a66f5d15c115bc7b7fb2a2b PHB unsupported Speak with Small Beasts
a9d40c844b4e8a784a40a9ff ERLW partial Mark of Scribing
  0d1f6fef7e754bc6168b5c4f ERLW unsupported Gifted Scribe
  9cdec5a5899f9bdd1627fbe1 ERLW unsupported Scribe's Insight
  ccd7a5ef20c5ccd6850a47a1 ERLW unsupported Spells of the Mark
69df53c5280f8d15f99acd1a PHB partial Rock
  4fc6cdb0a5f30244338ae246 PHB unsupported Artificer's Lore
  c45ac27ac35cbcd155ca9465 PHB unsupported Tinker
  9a4593266924f3b301386e5b PHB unsupported Clockwork Toy
  9d36eb0dacac8412f58ca0d3 PHB unsupported Fire Starter
  ddb2897548e88efdd41117a2 PHB unsupported Music Box
7869b1c4ef0e077be1eccd2a PSX partial Ixalan
  1276376d9d51ee3bb3a25d2b PSX unsupported Alignment
  4f5dec479142dfeab62e2c06 PSX unsupported Agile Climber
  9cbb2d9b4be8e868968990e1 PSX unsupported Languages
c2308bed048e7de2d44b6a2d PSZ partial Zendikar; Grotag Tribe
  904c7ed345a414e7ad5fcf80 PSZ unsupported Grotag Tamer
70e53553c83125272ed459be PSZ partial Zendikar; Lavastep Tribe
  431ef5b6b0d0d30f41c5379f PSZ unsupported Lavastep Grit
7b20a2822889c27186eff948 PSZ partial Zendikar; Tuktuk Tribe
  1cd2f31623bca2ae5adb3c93 PSZ unsupported Tuktuk Cunning
28825096dbf413283362f795 PHB partial Standard Half-Elf
19794cdba54c2a35b66ffcc5 SCAG partial Variant; Aquatic Elf Descent
  4af118b58025ca3be896890c SCAG unsupported Variant Feature (Choose 1)
  30cfddd0571a3cdfe427337b SCAG unsupported Skill Versatility
  4dc0d7f7a95de00b0b5bd834 SCAG unsupported Swim
a74759ae3c396d685a161024 SCAG partial Variant; Drow Descent
  6cf8155a5eb469298d0486ff SCAG unsupported Variant Feature (Choose 1)
  63d9593b21fbfe181e17941a SCAG unsupported Skill Versatility
  c19a242a3538ef7ea71f1813 SCAG unsupported Drow Magic
fee79582e5a09ce1aee086ee ERLW partial Variant; Mark of Detection
  ce9d6438969429ea6528a12f ERLW unsupported Deductive Intuition
  993a06136ed8ed30f0aafd3b ERLW unsupported Magical Detection
  c89a89ab57c141253fae07ec ERLW unsupported Spells of the Mark
baf4ac8169ba5eb38d76dca5 ERLW partial Variant; Mark of Storm
  1702b0bdd01dc79e4e9b5b6b ERLW unsupported Windwright's Intuition
  a2a933c9e0151fa6ab8711b5 ERLW unsupported Storm's Boon
  8816f53d26cd12bb029ac587 ERLW unsupported Headwinds
  ac5870a6da9d2f0f55ae2aad ERLW unsupported Spells of the Mark
0f7d796ef4ba6c56aca3aef4 SCAG partial Variant; Moon Elf or Sun Elf Descent
  7591b4cb0b1b9d515886ee18 SCAG unsupported Variant Feature (Choose 1)
  0a1ac131ce047d7f06df948c SCAG unsupported Skill Versatility
  21ba102844382d4297db7b89 SCAG unsupported Elf Weapon Training
  a0bd03dd81b245c54b8d54c9 SCAG unsupported Cantrip
c3a7d29c944ffc3cddeb9890 SCAG partial Variant; Wood Elf Descent
  a82812cb1e864a2b9005f196 SCAG unsupported Variant Feature (Choose 1)
  a704ba43d93facd35792c57d SCAG unsupported Skill Versatility
  d9787a03731d7f31c0c89177 SCAG unsupported Elf Weapon Training
  af0d302489347da0bc5581fc SCAG unsupported Fleet of Foot
  c279d833daf149ae83c38fd6 SCAG unsupported Mask of the Wild
7ebd51eb79828409fc2b446d PHB partial Standard Half-Orc
00336028cc5a23889a3ccf85 ERLW partial Variant; Mark of Finding
  5d0fef9bb7c71772c6dc42dd ERLW unsupported Darkvision
  3d08519ad5bfb60b48dae1f0 ERLW unsupported Hunter's Intuition
  d0e4998b26bf880968ff95e8 ERLW unsupported Finder's Magic
  941bb16877be80f43a085fd7 ERLW unsupported Languages
  f0a031ae0477130ea95c4dec ERLW unsupported Spells of the Mark
a608c6d61480570b25caf3fd SCAG partial Ghostwise
  7cf8b24bd0785fe533d0dd11 SCAG unsupported Silent Speech
e99f00a82219bf44167ea82f PHB partial Lightfoot
  d34d93a2e6bc9f66068ecedb PHB unsupported Naturally Stealthy
a7b553b8fbfd8a0e44699d8b EGW partial Lotusden
  0b91708d898a824845de0f76 EGW unsupported Child of the Wood
  abc7b08e8e9ce04d65ca7f43 EGW unsupported Timberwalk
e33e5710c4b87c54c57dc721 ERLW partial Mark of Healing
  68fe1dee8361fc10278bb5fc ERLW unsupported Medical Intuition
  b551f3f883224eba75dde771 ERLW unsupported Healing Touch
  b62b9b2ae7fed7477397e7a8 ERLW unsupported Spells of the Mark
4ed80b9a0eb91cf81ddeaeff ERLW partial Mark of Hospitality
  5b6dfbaf145330bd12fe7f06 ERLW unsupported Ever Hospitable
  d6d80bda658c46af1550ce0e ERLW unsupported Innkeeper's Magic
  08ae2b284cc19729116a4a54 ERLW unsupported Spells of the Mark
6554f557a521315878de8f48 PHB partial Stout
  8c5ffaaff4f8ccb3dafa4304 PHB unsupported Stout Resilience
d77aeda3a55281477120f62e PHB partial Standard Human
8a34c86ba2e08ccd43fa4ac0 PSD partial Keldon
  a9a820ec7535755cbb779fec PSD unsupported Age
  86cb6e4cf9ea2b6e5285a8fe PSD unsupported Alignment
  7797044e2d73cea7c040dca1 PSD unsupported Size
  d99654e163409ba9a71994ed PSD unsupported Languages
  2823f2af26aa62f001c2f7b0 PSD unsupported Natural Athlete
  3f760435b8ca899c686bf629 PSD unsupported Keldon Resilience
  d417de00fd45b92bec225738 PSD unsupported Icehaven Born
397321be9443447ddf729666 ERLW partial Mark of Handling
  4a67e3a4deb22e896b713591 ERLW unsupported Wild Intuition
  a5c1a00be35146e53e618ebb ERLW unsupported Primal Connection
  70916311053d88389605d0d4 ERLW unsupported The Bigger They Are
  34f14f3d40f1f93c5a427b70 ERLW unsupported Spells of the Mark
37c19f33a63e4fe2e776bedb ERLW partial Mark of Making
  e7d1942b7aa8ac66c8acb7d3 ERLW unsupported Artisan's Intuition
  0b17973e4ce736f55abd8200 ERLW unsupported Maker's Gift
  fbd64c3f5f7a1e551dd4218d ERLW unsupported Spellsmith
  6fb2afd4285062516f19f8f5 ERLW unsupported Spells of the Mark
769d1b7c0e9a8185b03d8306 ERLW partial Mark of Passage
  8f66655c5151938b7accfaa0 ERLW unsupported Courier's Speed
  136b59cf45a98e3cf09e7243 ERLW unsupported Intuitive Motion
  74f86465749d7d0eac96b5ab ERLW unsupported Magical Passage
  2bc0f18ba83d8825e3fa924e ERLW unsupported Spells of the Mark
5a73f520c92841e671b67b27 ERLW partial Mark of Sentinel
  180047b8c505b4b523c6eb0d ERLW unsupported Sentinel's Intuition
  bcea6f0af9c43009864a7b59 ERLW unsupported Guardian's Shield
  26e68f4735e3be555edfdbdb ERLW unsupported Vigilant Guardian
  29a37b5c6a4bed886a9cc320 ERLW unsupported Spells of the Mark
45b5d2da827063701898ca6e PHB partial Variant
  b3199a3acae05dca4fbfd81e PHB unsupported Skills
  42288b595913b87094de4e7f PHB unsupported Feat
2fd2071ad632f53255d22085 ERLW partial Variant; Mark of Finding
  3cabdb1c6d6152741eb8ab9d ERLW unsupported Darkvision
  579d4e4c5126c7d75e287638 ERLW unsupported Hunter's Intuition
  a4ccf6ad0f5b3a3a4b483c46 ERLW unsupported Finder's Magic
  45d985fc9dbd2fadf5dd0837 ERLW unsupported Languages
  f235c6a782950647a110b593 ERLW unsupported Spells of the Mark
3b55bf927b656b23bc573f23 PSI partial Gavony
74f5294d7901a5c888b221dc PSI partial Kessig
  7ddee7a3e595e94d95baf62d PSI unsupported Forest Folk
  a72c341d4e2340f597d2d55f PSI unsupported Fleet of Foot
  6a2bf7e998a5540a28eec208 PSI unsupported Sure-footed
  b6fc29b4c798d6b9f70b94e4 PSI unsupported Spring Attack
7258ed2ab37c8bcba3e48ae9 PSI partial Nephalia
  180fa2e075184aa73a4776ae PSI unsupported Breadth of Knowledge
5362b154fab9197d9d0ad1a3 PSI partial Stensia
  9b31fd437aeafb9b0f559f63 PSI unsupported Daunting
  023d0d67cb281d9a9e56c0e6 PSI partial Tough
a783688bc6511e9ed3d9a919 PSX partial Ixalan; Blue
  c10d19234916cea31d4be228 PSX unsupported Cantrip
  e279c33642dc70c3152a3342 PSX unsupported Lore of the Waters
  81fb834efe15a36320d82dcd PSX unsupported Languages
32ee541341871413e05b8f7d PSX partial Ixalan; Green
  22394e6e742c585986d3df72 PSX unsupported Cantrip
  317ea8e35e3ab4efbfe328ae PSX unsupported Mask of the Wild
  016903e39f812d51b8721f43 PSX unsupported Languages
45732e6c551c4d1903bf0643 PSZ partial Zendikar; Cosi Creed
  eef06bed9b2720016c7227c7 PSZ unsupported Cantrip
  6afa931f04ae610d6583a8c2 PSZ unsupported Creed of the Trickster
69011d4b8103c1d802cc9075 PSZ partial Zendikar; Emeria Creed
  6c097008a37a717c5769878c PSZ unsupported Cantrip
  3dce66b014abdb646a462e1b PSZ unsupported Wind Creed Manipulation
adea6fdbe9d216acb188c5e2 PSZ partial Zendikar; Ula Creed
  c0da89792a9ff5f39f63b359 PSZ unsupported Cantrip
  152fa4200c8986d2875da4e4 PSZ unsupported Water Creed Navigation
b75327a4ea1fc7a195c9dac0 ERLW partial Beasthide
  e9d002792183e015c3d7797d ERLW unsupported Natural Athlete
  0a5c0f5a7e08b10a9915b898 ERLW unsupported Shifting Feature
7770d99ee309c531e92a8cd7 ERLW partial Longtooth
  109ee0b5d247de3532f82164 ERLW unsupported Fierce
  f9691ad429f50b84293e475f ERLW unsupported Shifting Feature
2d0dec08954794ff4905dd31 ERLW partial Swiftstride
  bf92b38b734087ae7bd5d03b ERLW unsupported Graceful
  643a48d363b1896724452752 ERLW unsupported Shifting Feature
7db64438642d6260e4c7c2f8 ERLW partial Wildhunt
  ad37c7a2e32f1fe2b1aa5f49 ERLW unsupported Natural Tracker
  ec831b7d05e6b44c0987cd8a ERLW unsupported Shifting Feature
539d645b06a68be3a958d984 PHB partial Standard Tiefling
d124d2d35718a2857515210a MTF unsupported Asmodeus
387fce08759f8dd7129caaca MTF partial Baalzebul
  a2c992fe82038a9bbb6b68d3 MTF unsupported Legacy of Maladomini
38969ec960c1a938162c9421 MTF partial Dispater
  1850517d2b2c5ae0cf39f82f MTF unsupported Legacy of Dis
4fcb83df9e667f2dec70d4ec MTF partial Fierna
  7e149dbcbb140a5663336b81 MTF unsupported Legacy of Phlegethos
a2d153c564534ff0823ad8ab MTF partial Glasya
  fedcc6660da961ef92d6a543 MTF unsupported Legacy of Malbolge
346c52d366dd389224bf8f0a MTF partial Levistus
  ca5636c09bfcbd35deea253a MTF unsupported Legacy of Stygia
9cc5be9707d49c8ae0680888 MTF partial Mammon
  6b63c43d6c61c37ebcd409e2 MTF unsupported Legacy of Minauros
5e8f229ba6ed18facc9bab4b MTF partial Mephistopheles
  78412c0a99bbc367ee93cd68 MTF unsupported Legacy of Cania
a42756960d8a790db94df8d3 SCAG partial Variant; Devil's Tongue
  385d2ad807446293bc299f50 SCAG unsupported Appearance
  b4b6d15fee19e124d061f4a0 SCAG unsupported Devil's Tongue
39f84a4ffed6a5466eeb223c SCAG partial Variant; Hellfire
  6dd8d09b5c495513440c673e SCAG unsupported Appearance
  57c4d71ef65bb6ebc83dc8fa SCAG unsupported Hellfire
4e7df2d9f0e8a4c9c19b5f1b SCAG partial Variant; Infernal Legacy
  5af605dd2822eae93e6cfe8e SCAG unsupported Appearance
65dee6da4dbe24419406f7bc SCAG partial Variant; Winged
  d4fefdae68d97f035fde1139 SCAG unsupported Appearance
  db29a383c0e49a7adf754773 SCAG unsupported Winged
c09cfe216a42497c12490e4f MTF partial Zariel
  08e4eb3c99d99a19dbb4eaf1 MTF unsupported Legacy of Avernus
a687d1a0a9c2e1aaae574674 PSX partial Ixalan
  94b60f185843b50b4a9eadae PSX unsupported Age
  492af829d0f0bc40d87a3567 PSX unsupported Alignment
  b575c5a203f40503a3785ef2 PSX unsupported Size
  e4cbfddd93dcaee2e934af42 PSX unsupported Feast of Blood
  78dda8baf674c73d07d981a2 PSX unsupported Languages
297275ec4c5c6cc2f93848fe PSZ partial Zendikar
  9fff9e6b94dc85eab4172cb5 PSZ unsupported Null Transformation
~~~~

### backgrounds

~~~~text
d0109d5771b56ae36546ee6f EFA partial Aberrant Heir
  28e5c017fdfdd4151c24a965 EFA unsupported Ability Scores:
  05b066a789fa22d9b376103b EFA unsupported Feat:
  38b9ab9671d2a6ae93aad51c EFA unsupported Skill Proficiencies:
  b52d76d3a9cbde07ba8b5d4b EFA unsupported Tool Proficiencies:
  e08eb09a6aa6e1b31a9d3620 EFA unsupported Equipment:
0d4e84dacae4dfc6ab4bead0 PHB partial Acolyte
  cb6c602a426d43c50c3b6597 PHB unsupported Skill Proficiencies:
  f2960857653c0126ead59dfe PHB unsupported Languages:
  e4818da56fb9f097d854d2b0 PHB unsupported Equipment:
  6e3ee8d49e0dce7113678b26 PHB unsupported Feature: Shelter of the Faithful
  3fc93f80c7c1d12242213af4 PHB unsupported Suggested Characteristics
cda872b7c3f15a5ab4eea91b XPHB partial Acolyte
  753286d411a2eb7ec317cf01 XPHB unsupported Ability Scores:
  31ce633aac8b278a9a20547e XPHB unsupported Feat:
  99cb5346ef35e76176c3ce0f XPHB unsupported Skill Proficiencies:
  eccc404a3cb6e0ca93e1991b XPHB unsupported Tool Proficiency:
  27bfe2fa18430a0c6f71bab2 XPHB unsupported Equipment:
b34b7b611b8b6c733585b664 ToA partial Anthropologist
  9cf306fd4da221966d03b101 ToA unsupported Skill Proficiencies:
  ecf510cddd44d56146d57e24 ToA unsupported Languages:
  782136ff9acffae28fb8db49 ToA unsupported Equipment:
  864e6420ec7269888a81241d ToA unsupported Cultural Chameleon
  81476c6b397dff137dafa5f9 ToA unsupported Feature: Adept Linguist
  c43f261177885990b17d800b ToA unsupported Suggested Characteristics
810d582cb47a756bb3d09151 EFA partial Archaeologist
  5e273fe80ad9c698f32dee00 EFA unsupported Ability Scores:
  c6b15e3f8f3f135e8936179c EFA unsupported Feat:
  fb8118666a62371897932f9d EFA unsupported Skill Proficiencies:
  f1b18ad01827596d7669ec3a EFA unsupported Tool Proficiencies:
  e515b2edec3815186ed4589c EFA unsupported Equipment:
30873e60f380af92d2e752a5 ToA partial Archaeologist
  ad1e4e0476304b6d6f307362 ToA unsupported Skill Proficiencies:
  0051d23cb9ec93861d40a2c7 ToA unsupported Tool Proficiencies:
  6fa5f6e4ef0540210e2a088e ToA unsupported Languages:
  c3d823725fa0e38df9f8824d ToA unsupported Equipment:
  d06ba657c013a28f95c7a184 ToA unsupported Dust Digger
  c33a1b1206c1c9c46a289e9c ToA unsupported Feature: Historical Knowledge
  581485d1d48614c1e1a93630 ToA unsupported Suggested Characteristics
dcd93923dce940a6d812995d XPHB partial Artisan
  c7eeae61010dc0a87455d497 XPHB unsupported Ability Scores:
  0f90effbf4ab67af6e7e101d XPHB unsupported Feat:
  746889c8f6becb5e73989e1c XPHB unsupported Skill Proficiencies:
  36134650e0bba0abc5db15ac XPHB unsupported Tool Proficiency:
  0479d76d2a19affbf8b89d92 XPHB unsupported Equipment:
91c1177d0a6ea642bc7febcf AAG partial Astral Drifter
  de1557b2d293ccac5a05a466 AAG unsupported Skill Proficiencies:
  1012aaa31cdd213fc235e79a AAG unsupported Languages:
  5f0323ebc73a39a0759f30fc AAG unsupported Equipment:
  e5735ca8412f916b08b5be64 AAG unsupported Longevity
  682dbd2cc16df0a11b2f2d71 AAG unsupported Feature: Divine Contact
4d454fe02fefd6967fde6ad7 MOT partial Athlete
  0c4180e83bff03eb693e8c25 MOT unsupported Skill Proficiencies:
  812865871cebd211bf448899 MOT unsupported Languages:
  5b30bdfc90991b8eaf2ea688 MOT unsupported Tool Proficiencies:
  491770951f293dd4203ea322 MOT unsupported Equipment:
  1776b480a95b3507b5f8e4cc MOT unsupported Feature: Echoes of Victory
  ce82de60d0ad39d02217bacc MOT unsupported Favored Event
  a5f219c5bf5667e04f4ee9c6 MOT unsupported Suggested Characteristics
1f9e6d2985de965d52222820 EGW partial Augen Trust (Spy)
  2a5000c29e21abb5f7b95af2 EGW unsupported Skill Proficiencies:
  8ea9798a2100650d33cdd94e EGW unsupported Tool Proficiencies:
  ad162806160529cec270a150 EGW unsupported Equipment:
  aeb9f0663cb1ea2c0f06cdcc EGW unsupported Feature: Spy Contact
  6bcf6a028fb9a8e589a05eb6 EGW unsupported Specialty
  856d7066bd44ee1ddff19a21 EGW unsupported Suggested Characteristics
877f397513fe1abeff805bd3 GGR partial Azorius Functionary
  8b26086946fecc05dce14aac GGR unsupported Skill Proficiencies:
  c6d5a09731a4c5b8cc8fa722 GGR unsupported Languages:
  dd23f25f63b54ed36133ee75 GGR unsupported Equipment:
  b1e483a04f0062fbf46eab76 GGR unsupported Feature: Legal Authority
  baea997e24a80f7e1aaa63db GGR unsupported Azorius Guild Spells
  64d273824249e819a413fe77 GGR unsupported Suggested Characteristics
  15d55bbe3a90081529dd0884 GGR unsupported Contacts
  879320ea8350c9f1e0bd1375 GGR unsupported How Do I Fit In?
4b8374ddc788c583a294ecb8 BGDIA partial Baldur's Gate Acolyte
  d05ba7439cb3a676eaae7b5c BGDIA unsupported Skill Proficiencies:
  b5dc75855cac595f05c162ef BGDIA unsupported Languages:
  4c7bb67b5422f65254d195df BGDIA unsupported Equipment:
  1cfb388e6443a018630da0b5 BGDIA unsupported Feature: Shelter of the Faithful
  fd3a239d1203001ddd895253 BGDIA unsupported Baldur's Gate Feature: Religious Community
  fd27e9bcc35a2361f7a4d6a8 BGDIA unsupported Suggested Characteristics
f73e9f2fd4f526d7dfe4ff32 BGDIA partial Baldur's Gate Charlatan
  9fb3edc8eacf9d18e41324ec BGDIA unsupported Skill Proficiencies:
  66371074863bee2509a1e3d9 BGDIA unsupported Tool Proficiencies:
  39b511caed6b6bd4a522b539 BGDIA unsupported Equipment:
  522a558dd0244488fa4086cb BGDIA unsupported Feature: False Identity
  fd57ead4f6cc0122c4dda3b1 BGDIA unsupported Baldur's Gate Feature: Long-Lost Heir
  40ccf648982808de1d7c0213 BGDIA unsupported Favorite Schemes
  e2eba84f00767f539655de84 BGDIA unsupported Suggested Characteristics
77a29216fc37ef08f72c3232 BGDIA partial Baldur's Gate Criminal
  352ddbb5d582ca3b7e635275 BGDIA unsupported Skill Proficiencies:
  506b5361458175cde400360a BGDIA unsupported Tool Proficiencies:
  5f99d053b765de5977b3476f BGDIA unsupported Equipment:
  d566138d5819128465728dd6 BGDIA unsupported Feature: Criminal Contact
  33707eeaf5da02caf68ea5f7 BGDIA unsupported Baldur's Gate Feature: Criminal Connections
  4368c7056ac751bb8e236e99 BGDIA unsupported Criminal Origins
  97261d5f35964788d8b718b1 BGDIA unsupported Specialty
  f1cb5a09a47a6f4a1366e4e5 BGDIA unsupported Suggested Characteristics
726bbfed8f0806dc9f8a930a BGDIA partial Baldur's Gate Entertainer
  32364dc6476c641b483e4a91 BGDIA unsupported Skill Proficiencies:
  e83c5e897ac5d2b0738b9af4 BGDIA unsupported Tool Proficiencies:
  c83b8859f489e7604a0a966e BGDIA unsupported Equipment:
  7ec6fa195c018d909740f978 BGDIA unsupported Feature: By Popular Demand
  0bd37fcab9c50cd63b7d28ab BGDIA unsupported Baldur's Gate Feature: Backstage Pass
  0815a8cfda17b0b00025dea4 BGDIA unsupported Specialty
  fd3eeef7534190a458ba41b9 BGDIA unsupported Suggested Characteristics
028555f1a81f69475cc7761d BGDIA partial Baldur's Gate Folk Hero
  994f0fdf3b3359376d6b2a50 BGDIA unsupported Skill Proficiencies:
  f542361dec6a040e2cf2dab7 BGDIA unsupported Tool Proficiencies:
  9cf1b24e6f6c6f22930550e6 BGDIA unsupported Equipment:
  1802e163c2a51f598d3b887d BGDIA unsupported Feature: Rustic Hospitality
  07cc033dbf3c3755e19d086d BGDIA unsupported Baldur's Gate Feature: Social Vengeance
  51c97234a86b7090776ea596 BGDIA unsupported Folk Hero Origins
  75240039231efa87bd33378f BGDIA unsupported Specialty
  097be606e3e89329deb849fa BGDIA unsupported Suggested Characteristics
b187e6bceafb780a685b665e BGDIA partial Baldur's Gate Guild Artisan
  331fcb7c105b1d55178d768e BGDIA unsupported Skill Proficiencies:
  1ec8afcd2f3d5ad8f7db1d0e BGDIA unsupported Tool Proficiencies:
  f66846e1d32ca43622431081 BGDIA unsupported Languages:
  23de520149c274f4e237dc8d BGDIA unsupported Equipment:
  2134ddac96a7953b74965181 BGDIA unsupported Feature: Guild Membership
  54421b48025d3c4f40918120 BGDIA unsupported Baldur's Gate Feature: Professional Courtesy
  0ba3c23a65e4ec1a32bb91c4 BGDIA unsupported Specialty
  a4e38102ac38db85fbd7aeb3 BGDIA unsupported Suggested Characteristics
db50e725645601cf11b8392d BGDIA partial Baldur's Gate Hermit
  f3fb854ef7af9acc50dc5c4b BGDIA unsupported Skill Proficiencies:
  7c05a8ce44e472f7e0ed2057 BGDIA unsupported Tool Proficiencies:
  b48ab24ba033cab333dfbd7a BGDIA unsupported Languages:
  4d02a7c2e7c10681f9060902 BGDIA unsupported Equipment:
  526e5b8108155a527513b381 BGDIA unsupported Feature: Discovery
  f72ca7fa4663734a8b9c4cc2 BGDIA unsupported Baldur's Gate Feature: The Real City
  fa95fc2b9bbe7968d066f9bb BGDIA unsupported Hermit Origins
  5772b8a90aa37cd49ca9ae70 BGDIA unsupported Specialty
  dbe09a61333b6f04c5aa6a91 BGDIA unsupported Suggested Characteristics
13084f109fbf3b5b7188fee3 BGDIA partial Baldur's Gate Noble
  a0eb088b44b501018ca761ff BGDIA unsupported Skill Proficiencies:
  4288562c943c084cca0b792e BGDIA unsupported Tool Proficiencies:
  86a95e9c8c6c05835877fa0c BGDIA unsupported Languages:
  0ddd6354a5500def61531f09 BGDIA unsupported Equipment:
  4e6686a4c8b5f6be24826003 BGDIA unsupported Baldur's Gate Feature: Patriar
  b3f72b6d000807c03f804932 BGDIA unsupported Suggested Characteristics
8e0c2c5712ae222125a9f066 BGDIA partial Baldur's Gate Outlander
  87823d488ad98743397e343d BGDIA unsupported Skill Proficiencies:
  621f51c1c82534c3d7652031 BGDIA unsupported Tool Proficiencies:
  7457224e4219dfaed34b5a85 BGDIA unsupported Languages:
  ade6fdd56f9a6d5517da64e3 BGDIA unsupported Equipment:
  31708b6476746309984b8f80 BGDIA unsupported Feature: Wanderer
  ad4caf4acb732e2205b6652d BGDIA unsupported Baldur's Gate Feature: Immigrant Experience
  f4421eb932fc357836602284 BGDIA unsupported Outlander Origins
  73f843d50283c21d8af952d7 BGDIA unsupported Specialty
  8433f71c4ae1967f4dd8f257 BGDIA unsupported Suggested Characteristics
caf46d6008a3f72db4b79e86 BGDIA partial Baldur's Gate Sage
  f39af4feac3513d676b34af7 BGDIA unsupported Skill Proficiencies:
  ba4316ac7eba4f9ea28aec42 BGDIA unsupported Languages:
  7023dfdb6ff25ec0ed343b5d BGDIA unsupported Equipment:
  678ec32c4299b762636c26c0 BGDIA unsupported Feature: Researcher
  27a948cc2a046091380a60b0 BGDIA unsupported Baldur's Gate Feature: Rumor Monger
  a29cb0e24ebfe0bf26fd55da BGDIA unsupported Specialty
  c41ee40565ef14d4161481e7 BGDIA unsupported Suggested Characteristics
5aa52715dcdd1e91739222b2 BGDIA partial Baldur's Gate Sailor
  82f94fa5d1a6065a4cedfd7f BGDIA unsupported Skill Proficiencies:
  6220a180bf438c5e982b1aea BGDIA unsupported Tool Proficiencies:
  601b2bf4530f5a3d3f1fae99 BGDIA unsupported Equipment:
  de507a7b12805e425cd4c1c6 BGDIA unsupported Feature: Ship's Passage
  5f39fc8304b1f9c27d3c2162 BGDIA unsupported Baldur's Gate Feature: Smuggler's Sense
  b3523746e0a73e5d13182343 BGDIA unsupported Suggested Characteristics
05a034818b438b0bdc721a08 BGDIA partial Baldur's Gate Soldier
  458ab45abe9ef38d83f3d3b9 BGDIA unsupported Skill Proficiencies:
  d93e5a2d94ce091684f622af BGDIA unsupported Tool Proficiencies:
  f2652840e250ee7d00e116a4 BGDIA unsupported Equipment:
  42a7fb880083dfddc1ec2603 BGDIA unsupported Feature: Military Rank
  8459bf4cffad87ccf0f5f225 BGDIA unsupported Baldur's Gate Feature: City Guard
  d98170e272fbc9b36ee9f908 BGDIA unsupported Flaming Fist
  61334b9483ed9c9316240c50 BGDIA unsupported The Watch
  3d5387bba19e3dedfcd9ed99 BGDIA unsupported Baldur's Gate Feature: Loyalty Test
  3ad22df8244b61294f94a531 BGDIA unsupported Specialty
  ad79b6bf0f6203b7e03e58f3 BGDIA unsupported Suggested Characteristics
254d370a77d843e9686715ff BGDIA partial Baldur's Gate Urchin
  706ae2b00969b9e26c0ff28a BGDIA unsupported Skill Proficiencies:
  981b622254be9980ceba9d1e BGDIA unsupported Tool Proficiencies:
  4056cd70f4cc90101a2e4e2f BGDIA unsupported Equipment:
  1b273fae968c5e10ef369c6d BGDIA unsupported Feature: City Secrets
  745e1aad91849edfa2ffe2ee BGDIA unsupported Baldur's Gate Feature: Gateguide Connection
  d73ea21fe116a7b6f94932ce BGDIA unsupported Suggested Characteristics
d640b758757af2d75edfdcf0 ALCurseOfStrahd partial Black Fist Double Agent
  e9686c28f576b6616876a910 ALCurseOfStrahd unsupported Skill Proficiencies:
  345d59f2bd852a557aa8089f ALCurseOfStrahd unsupported Tool Proficiencies:
  d29b76c2bf43ac46f1ee904e ALCurseOfStrahd unsupported Equipment:
  6c6cba82ced9b22fcfb5ffca ALCurseOfStrahd unsupported Lifestyle
  0d6d0a5fec67b8ce09099659 ALCurseOfStrahd unsupported Overview
  b960a68188cd78edd64153b0 ALCurseOfStrahd unsupported Feature: Double Agent
  fcee234b613dd3bd60a57258 ALCurseOfStrahd unsupported Suggested Characteristics
df900478934f5650415ca57a GGR partial Boros Legionnaire
  f1270da6d235fd5bced38271 GGR unsupported Skill Proficiencies:
  93425a3fc0b003bb56a70439 GGR unsupported Tool Proficiencies:
  62209ddb43a7766a7b8ef148 GGR unsupported Languages:
  27ab637a45da4e9c5ace3534 GGR unsupported Equipment:
  0e31ba23b4bd592d4ec3934a GGR unsupported Feature: Legion Station
  a72ad16f0b02ecf17de27acc GGR unsupported Boros Guild Spells
  d0c9f92b345b40eaa00a8c7f GGR unsupported Suggested Characteristics
  b4e48abccd47b9955d707fb6 GGR unsupported Contacts
  9b4b59b1c152ce85fdd0f449 GGR unsupported How Do I Fit In?
  dc7b356f6794e56e7e6b038a GGR unsupported Tajic, Blade of the Legion
0097f4e9800a76816fd7bacb ALElementalEvil partial Caravan Specialist
  300f0df7a4dea06f3cc6f385 ALElementalEvil unsupported Skill Proficiencies:
  d5f3e7b24d2f7b065a27b2f6 ALElementalEvil unsupported Tool Proficiencies:
  58f4f64446ed53bfb5144eef ALElementalEvil unsupported Languages:
  c601eddf1d5c60cf9656a0cf ALElementalEvil unsupported Equipment:
  ba5350b1faa17dabe742f34e ALElementalEvil unsupported Lifestyle
  7515578d7d3a255e5f4d588d ALElementalEvil unsupported Overview
  9869e1b21723010c277369de ALElementalEvil unsupported Feature: Wagonmaster
  3bceb4cbba1ac4f5596885d2 ALElementalEvil unsupported Suggested Characteristics
28cc447c4177645ac2585a9d ABH partial Carouser
  7de20763aaba3232329b5fcc ABH unsupported Ability Scores:
  36019e0c852369d2c3dd96c6 ABH unsupported Feat:
  8f58e667d5da0f5ab3291de4 ABH unsupported Skill Proficiencies:
  db924f895c8533efad62f77d ABH unsupported Tool Proficiency:
  6f7a3e0b1a034122f9e50a4b ABH unsupported Equipment:
feff8f3c97e0fdead427a4c5 AI partial Celebrity Adventurer's Scion
  995273c24001dc853a93abf6 AI unsupported Skill Proficiencies:
  653ec8a45513433f86eea973 AI unsupported Tool Proficiencies:
  d602c7edaa8a09c897637c0f AI unsupported Languages:
  3079e0a063ac4fc4ae428b8e AI unsupported Equipment:
  58ae163aeae86fe58f870d8c AI unsupported Feature: Name Dropping
  4007cd8b584feb2fdba3681e AI unsupported Suggested Characteristics
150ba8c7ef829839d08e3b77 PHB partial Charlatan
  6b5fe7fb8da1d5da0ffc1ef6 PHB unsupported Skill Proficiencies:
  cd112a0f4fda5014f091f369 PHB unsupported Tool Proficiencies:
  f73e09eafc0331eec4285030 PHB unsupported Equipment:
  44da0c28ca877cfbb4bf48f3 PHB unsupported Feature: False Identity
  967894e35efe55caa13abf2d PHB unsupported Favorite Schemes
  b2b7a430cfe981550ffd077f PHB unsupported Suggested Characteristics
0c0d77bbe435bd423bca3dbe XPHB partial Charlatan
  7afe0670b558d0c1f8c51402 XPHB unsupported Ability Scores:
  dd0d01277609d9bb29aa8fdf XPHB unsupported Feat:
  8ab6e190a639da02b8ebf822 XPHB unsupported Skill Proficiencies:
  9de11ece68a8d3eb88c67a14 XPHB unsupported Tool Proficiency:
  1ec05fb36fcb6bcd74abbdd8 XPHB unsupported Equipment:
aa4d6ebb69ea263504f5e90b FRHoF partial Chondathan Freebooter
  605138a4c7f38c69f54163a7 FRHoF unsupported Ability Scores:
  cbaaf194d588a0619aaa7299 FRHoF unsupported Feat:
  4c37f754ffad62fcf8929bfb FRHoF unsupported Skill Proficiencies:
  4590d62aaefcf1261f7a76c5 FRHoF unsupported Tool Proficiencies:
  888869e0fce3574de01e0ac5 FRHoF unsupported Equipment:
e58752f46675ebb77f516326 SCAG partial City Watch
  ef355a15bdccd7239a86e86a SCAG unsupported Skill Proficiencies:
  e0b4affbfd6a458391cb238b SCAG unsupported Languages:
  2bc1b8632c8f119ca5054993 SCAG unsupported Equipment:
  5bc8e5f13757e53d554e46e6 SCAG unsupported Feature: Watcher's Eye
  9aebe85912f1cd6fdc695380 SCAG unsupported Suggested Characteristics
a2d1109e4c755ed968dfcde6 SCAG partial Clan Crafter
  ca743a6574fce9cf4eb917c8 SCAG unsupported Skill Proficiencies:
  4c317ca10e2166c621e4a763 SCAG unsupported Tool Proficiencies:
  3ce015710bdff971c09c0d6a SCAG unsupported Languages:
  f243ff48ea2949fc98d48cd9 SCAG unsupported Equipment:
  0444a6e584dab0535368f157 SCAG unsupported Feature: Respect of the Stout Folk
  4375f70c0e98e048e2d2fb0d SCAG unsupported Suggested Characteristics
5c31e65c29a8a1b714019b19 SCAG partial Cloistered Scholar
  b7ac2fce73b2c45efaf50b95 SCAG unsupported Skill Proficiencies:
  042cd1bc0e4d971a6d4a84b1 SCAG unsupported Languages:
  8047c6a50d1ba14dc0ca2a3b SCAG unsupported Equipment:
  b8d2e179c516506e2b364cf0 SCAG unsupported Feature: Library Access
  2e5d61374887ff2352d3ef88 SCAG unsupported Suggested Characteristics
49fe13fd8e9735f1f7eaf6aa EGW partial Cobalt Scholar (Sage)
  e0bea72c19bee9f9e515650d EGW unsupported Skill Proficiencies:
  7fc718082e39af55562fee1c EGW unsupported Languages:
  ef2cb972a576730ee40b074f EGW unsupported Equipment:
  36da9f0cfd5acc1a1287c562 EGW unsupported Feature: Researcher
  38af08a46f64a8f24c064366 EGW unsupported Specialty
  908a6310a3383c2f1049d7c7 EGW unsupported Suggested Characteristics
f47cb7e6a15fa3279f0e2594 ALRageOfDemons partial Cormanthor Refugee
  1063c15d77279aa37e3a7ea4 ALRageOfDemons unsupported Skill Proficiencies:
  e333936748f65d8b2973de7f ALRageOfDemons unsupported Tool Proficiencies:
  752b22b74aab60c964a307dc ALRageOfDemons unsupported Languages:
  ee24d0141621cebb604293bc ALRageOfDemons unsupported Equipment:
  cbc1bdf4cf506d150b8e7981 ALRageOfDemons unsupported Lifestyle
  a292986aec6f4583d3b01c50 ALRageOfDemons unsupported Overview
  a2573665df511181cd3b5534 ALRageOfDemons unsupported Feature: Shelter of the Elven Clergy
  90c275e7998d3ee9d6448a94 ALRageOfDemons unsupported Suggested Characteristics
4eb36a28edf449b74e721a3e SCAG partial Courtier
  3575527982262210afbfdc08 SCAG unsupported Skill Proficiencies:
  eb6ab925ad9b3f848e806a1c SCAG unsupported Languages:
  80ca34e16ba1487437bb12b4 SCAG unsupported Equipment:
  46179fbab9958be62eefc2ae SCAG unsupported Feature: Court Functionary
  7f86527654b2dc388de1e207 SCAG unsupported Suggested Characteristics
6eef52e91c36d305939e90ea PHB partial Criminal
  ab8e9ef4d2b1e5adfd226417 PHB unsupported Skill Proficiencies:
  180c011d7ff22b457354ef7d PHB unsupported Tool Proficiencies:
  e2d0921508e433f85a92ca3a PHB unsupported Equipment:
  e8cc7d91e324d087e50027e7 PHB unsupported Feature: Criminal Contact
  7e5708b1e87404cf09402035 PHB unsupported Specialty
  a07a4ee67196d42a265b2346 PHB unsupported Suggested Characteristics
7434c596cd7dd314192dfac8 XPHB partial Criminal
  c2ffde16c685f46d2459e087 XPHB unsupported Ability Scores:
  c8d05b85b31cab6fe6f8b124 XPHB unsupported Feat:
  26883e7273c4ed78c171c565 XPHB unsupported Skill Proficiencies:
  077fa7fc8c891ca32b629a85 XPHB unsupported Tool Proficiency:
  0d7f3cc7b7e14e973beb3b1b XPHB unsupported Equipment:
bf46370046946f6b95fa7dec PHB partial Custom Background
  f7107d5fa2d9cf0c2fcb5380 PHB unsupported Skill Proficiencies:
  3d429b516b1c2bc5e3cc14b3 PHB unsupported Languages and Tool Proficiencies:
  fe1c29d210a5f46e6c2b3a98 PHB unsupported Equipment:
  b9987273a88e10daa62fe024 PHB unsupported Feature: Choose a Feature
  859c348df09487301b21cf0b PHB unsupported Suggested Characteristics
ba60c5bb54ba389fa32b015d FRHoF partial Dead Magic Dweller
  9c81c5ab2cc1fae2ff4b7c89 FRHoF unsupported Ability Scores:
  517a9b8b7e93a7d67cf77d4c FRHoF unsupported Feat:
  a762822885282dbfa72b71e5 FRHoF unsupported Skill Proficiencies:
  87257c87f7cd615f355bb9da FRHoF unsupported Tool Proficiencies:
  bdca6f67dc8c8cc04c08a9bc FRHoF unsupported Equipment:
85c406941a4a368a521ef4c8 GGR partial Dimir Operative
  ccf97e60ea57f0c184aa025c GGR unsupported Skill Proficiencies:
  031b277aea12181f2568b762 GGR unsupported Tool Proficiencies:
  05e1a613d324171b936bb5d5 GGR unsupported Languages:
  ee323a5212084f999ba617d9 GGR unsupported Equipment:
  33d4dd0359833917bb25bb7d GGR unsupported Feature: False Identity
  a2a32f2b5e9afafedecf30a5 GGR unsupported Dimir Guild Spells
  e80b01f31aed8b42763169b2 GGR unsupported Suggested Characteristics
  1977ed4e59b5810afe0b56cf GGR unsupported Contacts
  ced6f1f99e08c6452964f53a GGR unsupported How Do I Fit In?
cc60956a1c053604e1acda47 ALCurseOfStrahd partial Dragon Casualty
  f904ed3f11640cecd3009f93 ALCurseOfStrahd unsupported Skill Proficiencies:
  866aa81b542297e92ace2678 ALCurseOfStrahd unsupported Tool Proficiencies:
  bea9058aa31c5fc59988cf0b ALCurseOfStrahd unsupported Languages:
  ba8cf6bbbe6fa6af9282ce64 ALCurseOfStrahd unsupported Equipment:
  b2b9759c180487d77788418b ALCurseOfStrahd unsupported Lifestyle
  08a9501020ec2e2a494a8c1b ALCurseOfStrahd unsupported Overview
  a121be1ed757125b57c13eac ALCurseOfStrahd unsupported Origin
  e316a2570bece160c5976e88 ALCurseOfStrahd unsupported Feature: Dragonscarred
  9ed19094050777ee7b49e1f2 ALCurseOfStrahd unsupported Disfigurement (Optional)
  955bdf41032533b949189d9a ALCurseOfStrahd unsupported Suggested Characteristics
ac9699e14eadbae7779e25f7 FRHoF partial Dragon Cultist
  639d2984d8464281853fd421 FRHoF unsupported Ability Scores:
  5c4cc3618179a504a936a5db FRHoF unsupported Feat:
  7102a583a059c095e706dd9b FRHoF unsupported Skill Proficiencies:
  87ff5c9190c2e2041eb91235 FRHoF unsupported Tool Proficiencies:
  a4cc3b97f39270af557c6073 FRHoF unsupported Equipment:
0a829e803243754f0d579b00 ALElementalEvil partial Earthspur Miner
  60d7ae4148fdb2f31416b242 ALElementalEvil unsupported Skill Proficiencies:
  67832c7bdc9951dc3e418513 ALElementalEvil unsupported Languages:
  6341203de5f29a02d08b3b23 ALElementalEvil unsupported Equipment:
  422fda21cd6ffb0d81a23260 ALElementalEvil unsupported Lifestyle
  8aa7fa75be66c5d2e58244b8 ALElementalEvil unsupported Overview
  0e1c4e2af5744292063525ec ALElementalEvil unsupported Feature: Deep Miner
  5cf449bc1f6a58b09f9b59c2 ALElementalEvil unsupported Suggested Characteristics
04ba6cc947c8088e5c13acfd FRHoF partial Emerald Enclave Caretaker
  c25206ab31937712b5a1993e FRHoF unsupported Ability Scores:
  0192b62ff651a2c3bf071a32 FRHoF unsupported Feat:
  318cecda21b461b972933d09 FRHoF unsupported Skill Proficiencies:
  7064a9f484ff72c10cb0312d FRHoF unsupported Tool Proficiencies:
  ef37d85b7afc1707c14158bf FRHoF unsupported Equipment:
5054b07fa65b6b3ede918e3b PHB partial Entertainer
  f10cb463b8436c6f6a392012 PHB unsupported Skill Proficiencies:
  f46ec17975f4489444e617e8 PHB unsupported Tool Proficiencies:
  a58a1a4c2a1282d353d9db10 PHB unsupported Equipment:
  476113da8994cb4b5b7201ff PHB unsupported Feature: By Popular Demand
  ab57d93744385a258b867570 PHB unsupported Specialty
  de82092e21f5708cdd053939 PHB unsupported Suggested Characteristics
fea5cc5af1475fc48748d219 XPHB partial Entertainer
  b77689c63d3f01af1857541e XPHB unsupported Ability Scores:
  01b40c954ea2b3610d549ef7 XPHB unsupported Feat:
  916ea8eb9c32825808c58070 XPHB unsupported Skill Proficiencies:
  2d3f1d1be44a46582844d7c0 XPHB unsupported Tool Proficiency:
  1ca0c35f60b48ca676cfa3d1 XPHB unsupported Equipment:
41e2f34a56d8b5c6639b0f65 BGDIA partial Faceless
  b700a3fcc4c3ae77094408ad BGDIA unsupported Skill Proficiencies:
  69f86e072210ef725ec17d7b BGDIA unsupported Tool Proficiencies:
  22a602445fc92d2090173335 BGDIA unsupported Languages:
  b83a733c740953df64971b7f BGDIA unsupported Equipment:
  6eea99281059e45732153fe8 BGDIA unsupported Faceless Persona
  462697292c519f0ff313131f BGDIA unsupported Feature: Dual Personalities
  56aade7a2f813f0a3d812bd2 BGDIA unsupported Suggested Characteristics
1249882393685c149244e6cc SCAG partial Faction Agent
  2cdabf10212812d0258e3d9b SCAG unsupported Skill Proficiencies:
  fa6431c4575d4ebdf97c1318 SCAG unsupported Languages:
  8444092a66ca6329c9faab0f SCAG unsupported Equipment:
  6a374e15e4a9204415c0ec3d SCAG unsupported Feature: Safe Haven
  91e36d6ded6ebfc4786259a8 SCAG unsupported Suggested Characteristics
487bba9e0c20a9a0900d2d07 AI partial Failed Merchant
  8630021d0f31e83248a4dc86 AI unsupported Skill Proficiencies:
  99aa04542daf6804a1b11d9a AI unsupported Tool Proficiencies:
  7e31a5113502516ecc04ac10 AI unsupported Languages:
  b8307aea02cd808f1396aaa4 AI unsupported Equipment:
  e1c288134e068a1c42f3a9d3 AI unsupported Feature: Supply Chain
  d2292b2ee65aa89df88ffedc AI unsupported Suggested Characteristics
9bb7ab358527dad99587d8b1 SCAG partial Far Traveler
  d4b9f9d45747a2eae5aed53c SCAG unsupported Skill Proficiencies:
  15c2543d6c7171bd11b50fbf SCAG unsupported Tool Proficiencies:
  ab00e53a7f9c0edf3e0c12b6 SCAG unsupported Languages:
  14cccad50fc5d0d02d20c7cc SCAG unsupported Equipment:
  85640863da1455af9ef95f20 SCAG unsupported Feature: All Eyes on You
  01a414d3fecd02794ba2e24c SCAG unsupported Why Are You Here?
  bbb8ce53a9617059148f5b38 SCAG unsupported Suggested Characteristics
177320d613962925831cfd83 XPHB partial Farmer
  517d947a39dab5d211398f0d XPHB unsupported Ability Scores:
  e6245254d8c66358bbc02852 XPHB unsupported Feat:
  139a51f2a234cd0bb59de96f XPHB unsupported Skill Proficiencies:
  efb6fb9c04abe8e93e9128c5 XPHB unsupported Tool Proficiency:
  8ef0190af0a52354f3bb8ec3 XPHB unsupported Equipment:
16daf28035105811d3656617 WBtW partial Feylost
  81220102c325b4f641ef33d2 WBtW unsupported Skill Proficiencies:
  6b186bec8a5b3c0c0a3c90b4 WBtW unsupported Tool Proficiencies:
  34d978f235baf9d148b1cd8d WBtW unsupported Languages:
  06f13116536eb046948404b8 WBtW unsupported Equipment:
  5ecfba415ef4bb7623ba8107 WBtW unsupported Feature: Feywild Connection
  72ec0a06f980bcd4455aba0d WBtW unsupported Fey Mark
  62658b520362abc70c69fabb WBtW unsupported Feywild Visitor
  03ec96f8f666490d406df1f2 WBtW unsupported Character Traits
bd586351a4c647de3f4a1f17 GoS partial Fisher
  b03fb5ad3e9df49ec62cd5a0 GoS unsupported Skill Proficiencies:
  ac1a5feaaee99aa38b972344 GoS unsupported Languages:
  0738cedb5099807f30522b37 GoS unsupported Equipment:
  e9654f83fa3da560ed12475b GoS unsupported Feature: Harvest the Water
  72655f5b859a9f0ded11c776 GoS unsupported Fishing Tale
  ec26ee74b2b122961d68a64a GoS unsupported Suggested Characteristics
510981bcb01d2df65bcd9fc5 FRHoF partial Flaming Fist Mercenary
  6495ad285bb4091d9b45eaa2 FRHoF unsupported Ability Scores:
  247e3e7358541ac500033290 FRHoF unsupported Feat:
  b332e7725affdf687400c781 FRHoF unsupported Skill Proficiencies:
  636592f9f5efa96b3dae00fd FRHoF unsupported Tool Proficiencies:
  f8785412c89ff2a43a33a5a1 FRHoF unsupported Equipment:
5f0e9067ac6d30cd92a1ce82 PHB partial Folk Hero
  cda8f8fb90e2151a475f3a97 PHB unsupported Skill Proficiencies:
  a4a01878903896ef357cc80c PHB unsupported Tool Proficiencies:
  00154f36b264f7d6c55a74e9 PHB unsupported Equipment:
  bde44875fbea9dd9b3120329 PHB unsupported Feature: Rustic Hospitality
  cabab166aec84dac82cc617c PHB unsupported Specialty
  a2f7963aff46777e702262c0 PHB unsupported Suggested Characteristics
c5e4ee8ef84f18a51107a6f4 AI partial Gambler
  5d6ea0ae96d2d54c0bd201ca AI unsupported Skill Proficiencies:
  e944674257b26beb4e4f3865 AI unsupported Tool Proficiencies:
  f6da2dbef3a075fea5ca4b35 AI unsupported Languages:
  f426db77c8845b1cef1b290d AI unsupported Equipment:
  bfa227977ccb2c16a5cf5ec2 AI unsupported Feature: Never Tell Me the Odds
  b943a9cd4091e6d6f1765ed2 AI unsupported Suggested Characteristics
fb009ca4306461db14182d85 ALRageOfDemons partial Gate Urchin
  d09a39ce21efe631eb1fb566 ALRageOfDemons unsupported Skill Proficiencies:
  398a0ddf6c16e27661b59853 ALRageOfDemons unsupported Tool Proficiencies:
  345cf231c9402d2ce2d615ff ALRageOfDemons unsupported Equipment:
  7c0a5eb3dff6bb5ab59bf8ce ALRageOfDemons unsupported Lifestyle
  60368cbc8507e6874dd683e3 ALRageOfDemons unsupported Overview
  67ec2ee632c68238990c34d1 ALRageOfDemons unsupported Feature: Red Plume and Mage Guild Contacts
  1ca3c4d184383bd6a770edb8 ALRageOfDemons unsupported Suggested Characteristics
3cd03c8af229965344e760ba SatO partial Gate Warden
  2db5310d0a5e9fc46e9730b2 SatO unsupported Skill Proficiencies:
  d4719f8a986b56e9a3a8ae18 SatO unsupported Languages:
  d8ed8feab80e642cac5ec783 SatO unsupported Equipment:
  65328cc1920f1e000101ebeb SatO unsupported Feature: Planar Infusion
  74ed842375adc6b24c9ff0b3 SatO unsupported Suggested Characteristics
  c817815e9c69c385d09351f6 SatO unsupported Building a Gate Warden Character
  b8cf69ea4ef2b88793680e54 SatO unsupported Gate Warden Trinkets
3a23b445c5c532bb8d7de08c FRHoF partial Genie Touched
  35530dc56a787af2cbeb8a2c FRHoF unsupported Ability Scores:
  14f693af083c1e6df888487f FRHoF unsupported Feat:
  5a56744a54e8073eaf3400d8 FRHoF unsupported Skill Proficiencies:
  6bae174a035a860ad4a098de FRHoF unsupported Tool Proficiencies:
  42b57550088f1e7ac48547d1 FRHoF unsupported Equipment:
552cb5eec46b0e91550aea62 BGG partial Giant Foundling
  a5bdc4b4f5c4956d1a4b4269 BGG unsupported Skill Proficiencies:
  d981d939984d7510a91d0c13 BGG unsupported Languages:
  e45c0eeecb7d7b948d4d4b84 BGG unsupported Equipment:
  19cad5081455fdc0eabd2870 BGG unsupported Origin Stories
  1a451c54bc542075afba4fdd BGG unsupported Building a Giant Foundling Character
  aa802552904c2f982d57e1d5 BGG unsupported Feature: Strike of the Giants
  56e8d135db32b597c5569780 BGG unsupported Suggested Characteristics
9d6b528c7f87192494e36b9f GGR partial Golgari Agent
  d223587e973d157aa07096de GGR unsupported Skill Proficiencies:
  ebf5d2d75cee11afe964250d GGR unsupported Tool Proficiencies:
  ecc059bdc6ea82c9c07aef85 GGR unsupported Languages:
  de097c3aa6ff6ed2518310b5 GGR unsupported Equipment:
  433848425e776e1c188ff1ff GGR unsupported Feature: Undercity Paths
  6f3af3ae2a0e4642a4f2e355 GGR unsupported Golgari Guild Spells
  7730ec0fad049578eac1ba38 GGR unsupported Suggested Characteristics
  1bc04a7592c0ce28b2bab830 GGR unsupported Contacts
  1cc88d5b56f1654e4b646d9d GGR unsupported How Do I Fit In?
60f202c0e8e2ea6756ea75db EGW partial Grinner
  d9e2e278cc4eb0102f4adae3 EGW unsupported Skill Proficiencies:
  fc43918c719797055e27598e EGW unsupported Tool Proficiencies:
  1f1ca39274c7b56d95cd3b0a EGW unsupported Equipment:
  52023fd19344b15323000100 EGW unsupported Feature: Ballad of the Grinning Fool
  8914602f4ec3ef88434f0249 EGW unsupported Suggested Characteristics
e793a9242417a3c55393280f GGR partial Gruul Anarch
  52494163fccdd37a86431869 GGR unsupported Skill Proficiencies:
  8e6b56f918e3c87ac44d0649 GGR unsupported Tool Proficiencies:
  3d206cf9f9a4d118959ef33e GGR unsupported Languages:
  9d2619b5d4247326f5802f25 GGR unsupported Equipment:
  2353c1c8454d509321098831 GGR unsupported Feature: Rubblebelt Refuge
  dacc444bc3e71dbf214c7ff0 GGR unsupported Gruul Guild Spells
  652d99104f578cb395c5401b GGR unsupported Suggested Characteristics
  1c3fed89aa6326c81dfb5e46 GGR unsupported Contacts
  d9242968264aae4c30fb9789 GGR unsupported How Do I Fit In?
788bc450dd902e2ff13c97e4 XPHB partial Guard
  ea46d95fedf79f08e1fe5423 XPHB unsupported Ability Scores:
  1638637cff2fe23045b58fa8 XPHB unsupported Feat:
  46267854d0f099ce214e5288 XPHB unsupported Skill Proficiencies:
  a48543f5b1ef49ab31e0807e XPHB unsupported Tool Proficiency:
  d3e1b4f4caf16a55aceb575d XPHB unsupported Equipment:
dfc847736138f7ae2fd10b73 XPHB partial Guide
  84151f2955c9b101af200fa6 XPHB unsupported Ability Scores:
  ea8a368b35fa95735a33669f XPHB unsupported Feat:
  416bca1fddeca92b314645e5 XPHB unsupported Skill Proficiencies:
  da451b26927332989b4021bd XPHB unsupported Tool Proficiency:
  6f7bd0b39bef96ed9681c1aa XPHB unsupported Equipment:
aa2cb08ccd6ff37a9ba86560 PHB partial Guild Artisan
  d495de0d823c2e91a2ca88b8 PHB unsupported Skill Proficiencies:
  46849edbbe5f37718efa7266 PHB unsupported Tool Proficiencies:
  c8735b9a0ad4e7e61178522f PHB unsupported Languages:
  8b48fe1813d586ea5f2adc6d PHB unsupported Equipment:
  53363f4795f516d251c05d21 PHB unsupported Feature: Guild Membership
  189f0fd7a2b4c407fc9a4abe PHB unsupported Specialty
  adb46b0af9a91992ee5f1ef1 PHB unsupported Suggested Characteristics
4a8a240aeab33020f29b7986 ALElementalEvil partial Harborfolk
  18cd3abf11c0cdd2151a1865 ALElementalEvil unsupported Skill Proficiencies:
  b40f69fa7908f6a80629af90 ALElementalEvil unsupported Tool Proficiencies:
  ee2f24a343457854e32bf079 ALElementalEvil unsupported Equipment:
  b97f327d38eb8d2b969a3542 ALElementalEvil unsupported Lifestyle
  81a178266fe32fc54bf7513f ALElementalEvil unsupported Overview
  5ddca5c0a0a904a1b8c15376 ALElementalEvil unsupported Feature: Harborfolk
  48797c43d6df7c0ba5973e09 ALElementalEvil unsupported Suggested Characteristics
db7c1e4059d91a700f99c762 FRHoF partial Harper
  921c74615de1169ba0045ee9 FRHoF unsupported Ability Scores:
  bcc3923e1faac0ce327509bf FRHoF unsupported Feat:
  a94d18cba95d3375ffb8dbe5 FRHoF unsupported Skill Proficiencies:
  d1e1de0a8ce0c60cb018ae1e FRHoF unsupported Tool Proficiencies:
  18d95bdbc2b9634e098ad82c FRHoF unsupported Equipment:
dc97c1387c30adab6a95309d VRGR partial Haunted One
  acf0427278841d4801411b45 VRGR unsupported Skill Proficiencies:
  0e35568db5c02164b21a0caa VRGR unsupported Languages:
  d72f3ccc3abd83a7a22ba3d9 VRGR unsupported Equipment:
  d63201dd64d7f8a202006653 VRGR unsupported Feature: Heart of Darkness
  a41972e6960ee657ae6f646f VRGR unsupported Harrowing Event
  b6a577d3278398d426056f01 VRGR unsupported Horror Characteristics
dd889818fe7d2d527522c80f PHB partial Hermit
  bf8fd2319e44d8422f284777 PHB unsupported Skill Proficiencies:
  33a545a0b2e0d50119d052e1 PHB unsupported Tool Proficiencies:
  5155f298c014065574eb41a7 PHB unsupported Languages:
  76b251a3d08ba25472a695b1 PHB unsupported Equipment:
  e264a7c9aaaf52a921fb108a PHB unsupported Feature: Discovery
  3dfc31a135a9c11924e3a231 PHB unsupported Specialty
  19200b6c8516fe73a80af381 PHB unsupported Suggested Characteristics
96360d6e88829c93285c406d XPHB partial Hermit
  37decf3c4cfc4340b9bd576d XPHB unsupported Ability Scores:
  429e75dcadf1a016647f9e7e XPHB unsupported Feat:
  224e88f78088d30ebfc846be XPHB unsupported Skill Proficiencies:
  9e01af138bc8fc7d224f25f3 XPHB unsupported Tool Proficiency:
  c499d16959fcf0b990539589 XPHB unsupported Equipment:
f20647d5b405971b2f880cd4 ALRageOfDemons partial Hillsfar Merchant
  8294d35337fff01341cae2fd ALRageOfDemons unsupported Skill Proficiencies:
  1bbc775c25f733852654d6fc ALRageOfDemons unsupported Tool Proficiencies:
  9bb73323cd70bf0a09813988 ALRageOfDemons unsupported Equipment:
  0de46c3459f06e3ebf6ba1f1 ALRageOfDemons unsupported Lifestyle
  2a9aba79dd2d5492c3fdc508 ALRageOfDemons unsupported Overview
  eba6b0638a17715ce44e538b ALRageOfDemons unsupported Feature: Factor
  a3dba47bfbe7a3913dfb2f8c ALRageOfDemons unsupported Alternate Feature: Trade Contact
  cfaf76ebec8df43b0be55683 ALRageOfDemons unsupported Suggested Characteristics
079a28a765ae421cc4463e15 ALRageOfDemons partial Hillsfar Smuggler
  6531a57000257ea65d0c25a5 ALRageOfDemons unsupported Skill Proficiencies:
  90faac7f43896c7a3773294e ALRageOfDemons unsupported Languages:
  22a12e709c2c75e63bbbb670 ALRageOfDemons unsupported Tool Proficiencies:
  0743ec08d5bcef8a2e54329d ALRageOfDemons unsupported Equipment:
  6b6103f3cba79a890940cba6 ALRageOfDemons unsupported Lifestyle
  ad9cfec4101b87c9da9d02ab ALRageOfDemons unsupported Overview
  3030a426c0c6002941f5c4d0 ALRageOfDemons unsupported Feature: Secret Passage
  cd5660d6705baad2117b2c2b ALRageOfDemons unsupported Suggested Characteristics
cff13c69dc2c2c394d6408b1 EFA partial House Agent
  74c7c6f63670defcb05b599d EFA unsupported Ability Scores:
  987fe60854ba9cf403188874 EFA unsupported Feat:
  09bfe9d54d0e291af9996e77 EFA unsupported Skill Proficiencies:
  ad6393f690f8dd30e10c48be EFA unsupported Tool Proficiencies:
  7e90b2eab8dfd0c52f031016 EFA unsupported Equipment:
dd6f056b6e47f1d6e9be4456 ERLW partial House Agent
  b612d8fef5e25675e5082e9f ERLW unsupported Skill Proficiencies:
  a6307728d44481d6ec6628e1 ERLW unsupported Tool Proficiencies:
  d94b4cfc163fdbecec425cb5 ERLW unsupported Equipment:
  bbff78ae4b5a18bfbd4d77b5 ERLW unsupported Role
  610a991007dff7ca41dcb2f0 ERLW unsupported Feature: House Connections
  3babc9cd62de993201042458 ERLW unsupported Suggested Characteristics
7dd911dfbe9b28ddcaa7e329 EFA partial House Cannith Heir
  8de97b7e61f1a4bbdef1b690 EFA unsupported Ability Scores:
  22c44e04c809d5ddb2c016fd EFA unsupported Feat:
  e2dba73592581f774649ecc1 EFA unsupported Skill Proficiencies:
  fc541bcecacfe39bad3fcabf EFA unsupported Tool Proficiencies:
  900a253ceeabea7fea031fbf EFA unsupported Equipment:
5290d133641c0d6f7326fcc3 EFA partial House Deneith Heir
  947dd96c88892671492e542d EFA unsupported Ability Scores:
  87e2ac112f448bbefe1c8083 EFA unsupported Feat:
  63a5eaa3596c2df900ae1f2d EFA unsupported Skill Proficiencies:
  dd0df8951781e7ac1b86ecdc EFA unsupported Tool Proficiencies:
  62ef23dc3ab3e1d40607a13b EFA unsupported Equipment:
d7d46fd9309fb96ca1577342 EFA partial House Ghallanda Heir
  01b01540911e2784f7ea8601 EFA unsupported Ability Scores:
  91c42b8422e94e02b2b26a1b EFA unsupported Feat:
  bcd402b83bf55c7ffbc47d43 EFA unsupported Skill Proficiencies:
  8f73d622cd19a8cd67171bee EFA unsupported Tool Proficiencies:
  71b2da64268981a833d4d7f2 EFA unsupported Equipment:
af47738fdb0e3d996cd7735c EFA partial House Jorasco Heir
  e88d13660b935361e3b63d40 EFA unsupported Ability Scores:
  9b67e5fd80002dd9a5456296 EFA unsupported Feat:
  422fd1e81ca998639bb70054 EFA unsupported Skill Proficiencies:
  de03c8a10781c643b3b19f00 EFA unsupported Tool Proficiencies:
  2eef6b5e030f3dafcb5afe99 EFA unsupported Equipment:
edca531e0b66a2e1686adb39 EFA partial House Kundarak Heir
  a4ec7abf87d0d466946fea5c EFA unsupported Ability Scores:
  0c8bfa8f658558dc8675e36f EFA unsupported Feat:
  a1f8a9b771c8f96e1d1787c8 EFA unsupported Skill Proficiencies:
  44b11d44c471730b0696558f EFA unsupported Tool Proficiencies:
  ae28f08039edc19389cab8e0 EFA unsupported Equipment:
9fc1e15c52a84745011cc142 EFA partial House Lyrandar Heir
  c62240c986de1dd4b5d8f3ff EFA unsupported Ability Scores:
  503fb93380636752f031bf8a EFA unsupported Feat:
  50183652a136293c8d5080c9 EFA unsupported Skill Proficiencies:
  75a70fd58edf174c5f1b63c6 EFA unsupported Tool Proficiencies:
  bb85581e72244e15d396dc74 EFA unsupported Equipment:
2db8ba1ce6bd292d6ff5430c EFA partial House Medani Heir
  9c1b6fa5a74fe023a64174b2 EFA unsupported Ability Scores:
  8838aa823a8da6918f8e8e33 EFA unsupported Feat:
  c409a52cf0a9a77e54f36f2f EFA unsupported Skill Proficiencies:
  81ace63a95d75901904db445 EFA unsupported Tool Proficiencies:
  5c591768cc007a7a5be323b0 EFA unsupported Equipment:
364aa96dbb28ff4130fb2f9f EFA partial House Orien Heir
  be56c2e53d40ca2d34b9bde7 EFA unsupported Ability Scores:
  8526dec0f286786fbbf0e175 EFA unsupported Feat:
  f69006938dedace91733b4ed EFA unsupported Skill Proficiencies:
  7aef2167ee3a8836f10e8ebf EFA unsupported Tool Proficiencies:
  737e23c42004fe7f98f1f82d EFA unsupported Equipment:
7369418de0d34cb1a96996c2 EFA partial House Phiarlan Heir
  7d9c552da25ada5d22066d1d EFA unsupported Ability Scores:
  bef94326d988206bb808b514 EFA unsupported Feat:
  87016b1fab0963803900fb88 EFA unsupported Skill Proficiencies:
  1771fc3d84d0ae9279fbd3a2 EFA unsupported Tool Proficiencies:
  7ee3d2f011eea2714db2a900 EFA unsupported Equipment:
a7c8b75891a219411883135b EFA partial House Sivis Heir
  119ff8cd5829b6c8c4968a5e EFA unsupported Ability Scores:
  3f02f3c9fe67532fa485777f EFA unsupported Feat:
  8f06554769123af5fe50ee93 EFA unsupported Skill Proficiencies:
  d6514ff2d3b38d0b705c155e EFA unsupported Tool Proficiencies:
  433616cf1e0f8e91ed2d8738 EFA unsupported Equipment:
098e8eb3fa1b86d796722c44 EFA partial House Tharashk Heir
  ee04d399f5ac3ed8ebf41ba0 EFA unsupported Ability Scores:
  6e825ad74c19ab22c1e11890 EFA unsupported Feat:
  d92d8ff4d1d8614550dd0184 EFA unsupported Skill Proficiencies:
  fc253ab91880220e8dc586fc EFA unsupported Tool Proficiencies:
  2c1d6449c9fb43dc6ebf9e2f EFA unsupported Equipment:
db9f56be36b2bb8e29961143 EFA partial House Thuranni Heir
  65f1e9b7f341929f3d72f843 EFA unsupported Ability Scores:
  98a473d2759c0f7492da2de4 EFA unsupported Feat:
  0259f940771afb1f4ecd64bc EFA unsupported Skill Proficiencies:
  c6c557c373768c96560517d4 EFA unsupported Tool Proficiencies:
  9fd0251206caf97fbd33c991 EFA unsupported Equipment:
2ddf1d5602820c5a041c7039 EFA partial House Vadalis Heir
  ea6709746216d697affd7efc EFA unsupported Ability Scores:
  fa3abff12e6ee176899e5455 EFA unsupported Feat:
  27a1c6c7e7ff078c85f135ab EFA unsupported Skill Proficiencies:
  c5e22fdca3c7c8be058528dd EFA unsupported Tool Proficiencies:
  9ff00d90a4c11e10ae38ef9d EFA unsupported Equipment:
24b1449f01adad724a42422c FRHoF partial Ice Fisher
  f90ac05cf93d117e9794c9ed FRHoF unsupported Ability Scores:
  ad9012b44d176ff349c82d8c FRHoF unsupported Feat:
  0430b2993d723725e47077bd FRHoF unsupported Skill Proficiencies:
  f3f241fea703ef43a8b37ad2 FRHoF unsupported Tool Proficiencies:
  40237344ea732ed74194112d FRHoF unsupported Equipment:
c5fd1ebbd4730f1b4877a16d SCAG partial Inheritor
  fe5cf8bdba1f47b53cab9bf5 SCAG unsupported Skill Proficiencies:
  d007e4f3fa429476545ef187 SCAG unsupported Languages:
  93e44c0f456a0e3574da25c4 SCAG unsupported Tool Proficiencies:
  e477bba7260bdbc4b92a060f SCAG unsupported Equipment:
  bc80e8cffaaacbe0161de3df SCAG unsupported Feature: Inheritance
  49258186f837aaee7d751ff3 SCAG unsupported Suggested Characteristics
0481303bb93d0353886e759a PSA partial Initiate
  bb3132f56c76fb9b2480fa03 PSA unsupported Skill Proficiencies:
  6564e45aac1a35a9ef179f00 PSA unsupported Tool Proficiencies:
  db75a746c1606a488fd5b530 PSA unsupported Equipment:
  e580a58fafad3335f0437f38 PSA unsupported Feature: Trials of the Five Gods
  f7f48d0fa289f15656c53225 PSA unsupported Suggested Characteristics
14835576542648c5ba6f249d PSA partial Initiate (Dissenter)
  22f009fe0c157397da849231 PSA unsupported Skill Proficiencies:
  2007d45356855176ef384da2 PSA unsupported Tool Proficiencies:
  4c6390317d1fedc70d47d3f7 PSA unsupported Equipment:
  ef5a2f99aedbff9e5a77bdb3 PSA unsupported Feature: Shelter of Dissenters
  3e4fdbf349a8a7f41dd3edfa PSA unsupported Suggested Characteristics
ecab77f2c29843b75b676f47 EFA partial Inquisitive
  f3da458545005dd18abc8e9d EFA unsupported Ability Scores:
  fe4f44909719c60ba167947b EFA unsupported Feat:
  ea909292f745d148fcc9bb2a EFA unsupported Skill Proficiencies:
  90a4508350000f6bfce96e80 EFA unsupported Tool Proficiencies:
  d2183f0c29762d1332681e45 EFA unsupported Equipment:
c14e5b00ba8a670d9e6b414c PSI partial Inquisitor
  f66cefc6b26b0b4812289c40 PSI unsupported Skill Proficiencies:
  4bc14f331d536fdb4d093624 PSI unsupported Tool Proficiencies:
  5b6877dc88fe468afa00f3ce PSI unsupported Equipment:
  48d7bc30c800475de98436fa PSI unsupported Feature: Legal Authority
278e6c777cabc9dc15e0fea4 VRGR partial Investigator
  03a7b107a85d22d1e506920c VRGR unsupported Skill Proficiencies:
  5dc8cd32b8cde3978b766d6f VRGR unsupported Tool Proficiencies:
  b48514acafbdbb6283fbb71d VRGR unsupported Equipment:
  344b5a16554be8dcd925f486 VRGR unsupported Feature: Official Inquiry
  cca37044e0f33939431dd7e2 VRGR unsupported Path to Mystery
  bf5ce9e7b3905627be2675e2 VRGR unsupported Horror Characteristics
69580b4f71beb529a210a6d9 ALCurseOfStrahd partial Iron Route Bandit
  9893278d027d62a9ef5ffd91 ALCurseOfStrahd unsupported Skill Proficiencies:
  d0f6cf82d762dcef703f5065 ALCurseOfStrahd unsupported Tool Proficiencies:
  15a4a2b71e90be5a94bb6acd ALCurseOfStrahd unsupported Equipment:
  683f5855516a126e1cd70e58 ALCurseOfStrahd unsupported Lifestyle
  1ea853b9a0dda61d48ad3c13 ALCurseOfStrahd unsupported Overview
  5c969ebbeb47fbf4c70fbc94 ALCurseOfStrahd unsupported Feature: Black-Market Breeder
  bb0d9f138fe52037b61b29a5 ALCurseOfStrahd unsupported Suggested Characteristics
f101cc4253d0f0dc82b871ca GGR partial Izzet Engineer
  c3940cfee3368f39e801ee5e GGR unsupported Skill Proficiencies:
  8ce47a37e4f81408e2991a75 GGR unsupported Tool Proficiencies:
  67e96f0a169306869aa7c9e2 GGR unsupported Languages:
  d98a2cd54bcfb8cd945d43d6 GGR unsupported Equipment:
  c70d2d8a8eee7c2878fb1a6d GGR unsupported Feature: Urban Infrastructure
  c9adee781248ae7170797d1c GGR unsupported Izzet Guild Spells
  106cce244ef0d95b7d763057 GGR unsupported Suggested Characteristics
  07e2894b05e324200395bfbb GGR unsupported Contacts
  517195bf8670414b417b8b52 GGR unsupported How Do I Fit In?
4dcc76cbddbdfc909db45248 DSotDQ partial Knight of Solamnia
  06e2b18bac0ccf4133a2d17b DSotDQ unsupported Skill Proficiencies:
  562438e633cc1f30a825692c DSotDQ unsupported Languages:
  6967e11e8c03cca6a68abb5c DSotDQ unsupported Equipment:
  c102a1d2f787ad57c48d4704 DSotDQ unsupported Feature: Squire of Solamnia
  09f4aef4a60f241e6fbef3cc DSotDQ unsupported Building a Knight of Solamnia Character
  371b8cfb56fc6e8f656c2039 DSotDQ unsupported Knight of Solamnia Trinkets
9d06442ae918220cb6e993e3 FRHoF partial Knight of the Gauntlet
  819ec649d405eff25605e3e1 FRHoF unsupported Ability Scores:
  d72322eff338f23c74ffaf28 FRHoF unsupported Feat:
  6f3d14d86b3f425d0ea6398c FRHoF unsupported Skill Proficiencies:
  e7c7b7fa54b7c8ddcf699c9f FRHoF unsupported Tool Proficiencies:
  877510087ebba6cbe8800564 FRHoF unsupported Equipment:
3bc5cfdeedff9d992864a242 SCAG partial Knight of the Order
  16de2b753e0dce34d861bf1d SCAG unsupported Skill Proficiencies:
  85ecc6733a240785972c4b8d SCAG unsupported Tool Proficiencies:
  8e7d291c287931c4ed3625fd SCAG unsupported Languages:
  17f0f603c70d97990c99b69d SCAG unsupported Equipment:
  32c6caf5ec514431edd68255 SCAG unsupported Feature: Knightly Regard
  b070395245a2f9bd4ffec3bf SCAG unsupported Suggested Characteristics
0e162b108bcbf3979a132f73 FRHoF partial Lords' Alliance Vassal
  09ff26645ee41ec00dc9cc70 FRHoF unsupported Ability Scores:
  1709660ba1d66b6f66a88273 FRHoF unsupported Feat:
  ad29ed8cc75062f38992e298 FRHoF unsupported Skill Proficiencies:
  fc182222c204ca2ac5eb6d2d FRHoF unsupported Tool Proficiencies:
  167de8398442539186166633 FRHoF unsupported Equipment:
97b46f32bbe1847f2a9e217f SCC partial Lorehold Student
  b02c8ebb3fad8c99fed925c2 SCC unsupported Skill Proficiencies:
  f2763370657c3082c8518881 SCC unsupported Languages:
  422b66b419599b5b4d3f3cde SCC unsupported Equipment:
  cda7b14cf7020947c18d3818 SCC unsupported Feature: Lorehold Initiate
  7ec9d1f4bc23712fa8d1d29f SCC unsupported Building a Lorehold Character
  e837ceab960c32a9d6577c52 SCC unsupported Suggested Characteristics
  9721b13e8155ebdeff5250ef SCC unsupported Lorehold Trinkets
eca610bc6af2e3023e63e9e2 LFL partial Lorwyn Expert
  967d19ec66e54b11e52c74c5 LFL unsupported Ability Scores:
  0ee40f786126aca2906639a3 LFL unsupported Feat:
  e38f13166e288d0afbb39f9f LFL unsupported Skill Proficiencies:
  5c62fac03b801e24b5ec154e LFL unsupported Tool Proficiency:
  30d8ee1bf65c7aa4df5597a6 LFL unsupported Equipment:
da37dd81c07a3d25422768e0 EGW partial Luxonborn (Acolyte)
  faa9d84b799c7cb677d2b714 EGW unsupported Skill Proficiencies:
  d22c72d8528662af02495f41 EGW unsupported Languages:
  64345d731da43a35d1f5e62b EGW unsupported Equipment:
  86c2506f3db6c494ae9a4239 EGW unsupported Feature: Shelter of the Faithful
  42511964fd5302a8edb37119 EGW unsupported Suggested Characteristics
d468e9fa3ce11868cdf28ff8 DSotDQ partial Mage of High Sorcery
  8518767bc062b2779409638a DSotDQ unsupported Skill Proficiencies:
  f4d49ca2a04b2557a392a043 DSotDQ unsupported Languages:
  7740ff38e611bd92a50e7cb1 DSotDQ unsupported Equipment:
  74c0849d5cc3d48f199a9341 DSotDQ unsupported Feature: Initiate of High Sorcery
  13dea3a831499eb8c1ac6221 DSotDQ unsupported Building a Mage of High Sorcery Character
  b1f4bcd23df391550aabb111 DSotDQ unsupported Mage of High Sorcery Trinkets
f2413c43bc5a647ce2411651 GoS partial Marine
  b0d634a97eb7792687b59b39 GoS unsupported Skill Proficiencies:
  8538e63f011fbae87949fcbe GoS unsupported Tool Proficiencies:
  0231179a8a19986d03fe03da GoS unsupported Equipment:
  5640af94e02cae967b9ecc4c GoS unsupported Feature: Steady
  d4b8ae6ff4fdbbdd7b7f8e74 GoS unsupported Hardship Endured
  0968d6da5794d8d60e57eb13 GoS unsupported Suggested Characteristics
ac5afc6b6080386b1e72e57d SCAG partial Mercenary Veteran
  823a75a2f5b12f56461fc225 SCAG unsupported Skill Proficiencies:
  292ec964120eacae4d64034b SCAG unsupported Tool Proficiencies:
  0a1cb228da2061268a3c7b16 SCAG unsupported Equipment:
  5452eee82d4fb83b3a24c155 SCAG unsupported Feature: Mercenary Life
  338d1bb7293f62d25c1c1e78 SCAG unsupported Suggested Characteristics
f0d635a0746571f06622e2ca XPHB partial Merchant
  49fca4d3f36dbed1cdd0d40c XPHB unsupported Ability Scores:
  c270ebe65e931a4d7326165a XPHB unsupported Feat:
  3cf8ad2570c23ad57e536d03 XPHB unsupported Skill Proficiencies:
  379a2b3358a5971589d2b195 XPHB unsupported Tool Proficiency:
  fac4d2a02f631e622ffb39b9 XPHB unsupported Equipment:
38a15b02ad8a9d9ddfe0edce FRHoF partial Moonwell Pilgrim
  f67718f6efc70973d4f294b0 FRHoF unsupported Ability Scores:
  df3dbb6e11c37f2f958ebedf FRHoF unsupported Feat:
  22df76243fd16e58340bb76c FRHoF unsupported Skill Proficiencies:
  4ff27a71c66f4cfacc93fc92 FRHoF unsupported Tool Proficiencies:
  081619220eadd674ec6676e5 FRHoF unsupported Equipment:
60146a289d43c5da601bb46d FRHoF partial Mulhorandi Tomb Raider
  b9c58d0c683522c4af1786fd FRHoF unsupported Ability Scores:
  022845a64db46c8a6b612ec5 FRHoF unsupported Feat:
  88f8181b5c2b2ea135c6d9ac FRHoF unsupported Skill Proficiencies:
  83fe1016f4359e040654effb FRHoF unsupported Tool Proficiencies:
  91cddc47b8be34dfa92a6968 FRHoF unsupported Equipment:
fea9020f84655f7cd241e4d7 ALElementalEvil partial Mulmaster Aristocrat
  21e3cac6360107a60a123757 ALElementalEvil unsupported Skill Proficiencies:
  673ab127a1993f640f35d098 ALElementalEvil unsupported Tool Proficiencies:
  4cc3c8631c5ae4aeeba940b1 ALElementalEvil unsupported Equipment:
  ef77d7a97fb3e287d3c75a04 ALElementalEvil unsupported Lifestyle
  5a773d4c3a22b787559ed4da ALElementalEvil unsupported Overview
  1e7539817b3906389cf2c2d3 ALElementalEvil unsupported Feature: Highborn
  bb28ca4685390bf2e9524f34 ALElementalEvil unsupported Suggested Characteristics
75c83f6fa552858db63d0b1d EGW partial Myriad Operative (Criminal)
  27aed7b30f41c8d729327b34 EGW unsupported Skill Proficiencies:
  2a419dd78adad6bb37be0db8 EGW unsupported Tool Proficiencies:
  bd73acc2013448320867deee EGW unsupported Equipment:
  2103be36d98f42e65f0bcbe2 EGW unsupported Feature: Criminal Contact
  82e4ba461e4e3d2134562d38 EGW unsupported Specialty
  a5832f4aadd8ff8c10ee8c55 EGW unsupported Suggested Characteristics
86b9b4f6787cc155c2060305 FRHoF partial Mythalkeeper
  eee76d017bfc6f7c0fa2a22c FRHoF unsupported Ability Scores:
  12ec13cd7172c6cf5de1b7ca FRHoF unsupported Feat:
  63f5f649a6c919049c05807e FRHoF unsupported Skill Proficiencies:
  e0272cbef091096ed7db9587 FRHoF unsupported Tool Proficiencies:
  6d029a7d3cf2d794acb7f6eb FRHoF unsupported Equipment:
7035b36a3a4cadf3e33262b3 PHB partial Noble
  b5a1c0aa60074b292ef34b83 PHB unsupported Skill Proficiencies:
  68b4b9a4426f5b94c75d1d9a PHB unsupported Tool Proficiencies:
  b1549ca558f1478f659ef72d PHB unsupported Languages:
  e1e7092e13f6a44c648030a3 PHB unsupported Equipment:
  7edc006a9aa61b42994675cb PHB unsupported Feature: Position of Privilege
  e1fd55271bfee78901c6510e PHB unsupported Suggested Characteristics
13fcad08d30859844cc98ce2 XPHB partial Noble
  884ba43feeb122e7c76f8889 XPHB unsupported Ability Scores:
  2ba13058d853be537e63653a XPHB unsupported Feat:
  47366641b9f23bcb9047dfa8 XPHB unsupported Skill Proficiencies:
  66d0017a186fe26396800619 XPHB unsupported Tool Proficiency:
  fd48b7b26496b03ea743d8ee XPHB unsupported Equipment:
3a6c12ec8246ed89fe76ebed GGR partial Orzhov Representative
  b9ec19bad4b51a8369339d4c GGR unsupported Skill Proficiencies:
  2182646ee8d43545cf178d34 GGR unsupported Languages:
  2be410e7fabab279fe13c8cd GGR unsupported Equipment:
  e31bf3f8d3764a473b76da1c GGR unsupported Feature: Leverage
  6cbaa243e14c821009f1337a GGR unsupported Orzhov Guild Spells
  ffad37fe7911998f9df3e23b GGR unsupported Suggested Characteristics
  b53befef64781fed0c6c3e3b GGR unsupported Contacts
  f25e4f0c2931a9a9648481c3 GGR unsupported How Do I Fit In?
7c1ac1a415eb03739ba48c60 PHB partial Outlander
  578845312109e077c3fb47de PHB unsupported Skill Proficiencies:
  9e4bd3e3f20b2dff6afe8fd1 PHB unsupported Tool Proficiencies:
  9db4e8d12a14cef3a75e8e11 PHB unsupported Languages:
  530340e1f80d1c70d3788069 PHB unsupported Equipment:
  c71b1f74fdbe40a975a5c530 PHB unsupported Feature: Wanderer
  c805d935a9db4d82e7190112 PHB unsupported Specialty
  b4138dcac7764fa17d0761f5 PHB unsupported Suggested Characteristics
298b22f5d131583dd915a1f3 ALCurseOfStrahd partial Phlan Insurgent
  2040c6b1eee457d98f60a1fd ALCurseOfStrahd unsupported Skill Proficiencies:
  3edb3643368297a46318eabc ALCurseOfStrahd unsupported Tool Proficiencies:
  988167882766ad03e2df91b0 ALCurseOfStrahd unsupported Equipment:
  89ef99234bc5f1c6c798cdf2 ALCurseOfStrahd unsupported Lifestyle
  d4cdc87ed9cc9d11d6e7bc09 ALCurseOfStrahd unsupported Overview
  f23b673241d3abcaffdb18ad ALCurseOfStrahd unsupported Origin
  d22c8498922e8c098d648df2 ALCurseOfStrahd unsupported Feature: Guerrilla
  264c21391ebed7320935c856 ALCurseOfStrahd unsupported Suggested Characteristics
93f9d835c3263538b67ef4e1 ALElementalEvil partial Phlan Refugee
  e99b320e8f79c0db249480e3 ALElementalEvil unsupported Skill Proficiencies:
  b3967dcd39ab4b0cb6105a4a ALElementalEvil unsupported Tool Proficiencies:
  89144540f939df32725cf058 ALElementalEvil unsupported Languages:
  f4efb34715ddaf5a47b956e2 ALElementalEvil unsupported Equipment:
  827cc13eafb51172c19f7d90 ALElementalEvil unsupported Lifestyle
  4f6959c1c76599f0e5abc714 ALElementalEvil unsupported Overview
  f0caa017a75f5b2fb0b26c4b ALElementalEvil unsupported Feature: Phlan Survivor
  f3649c1b8b7c33f491669181 ALElementalEvil unsupported Suggested Characteristics
f2c491fabb87a88b55b97ecd AI partial Plaintiff
  de3772c67e7f22b20bd8a0c9 AI unsupported Skill Proficiencies:
  9a4f046769ad90f0389c18f5 AI unsupported Tool Proficiencies:
  8b9566b094b9842df9958fe5 AI unsupported Languages:
  1e35040609c00878f6c3be3d AI unsupported Equipment:
  7da45817dad9f8cbd64b8400 AI unsupported Feature: Legalese
  846a5277821a14da0459e68d AI unsupported Suggested Characteristics
96b95e2602fa3c1a95184642 SatO partial Planar Philosopher
  15293025c1c5cc67209c0add SatO unsupported Skill Proficiencies:
  a61e555451ddad812a973e4f SatO unsupported Languages:
  3bdb58487d0bd6ff90dce3d8 SatO unsupported Equipment:
  8b9b21ceecc5467a35914a09 SatO unsupported Factions of Sigil
  16e14cdf1a3302825f3a4281 SatO unsupported Athar
  984cac09ae99f2de7bd034e7 SatO unsupported Bleak Cabal
  8154069e91b47c0dff036f4d SatO unsupported Doomguard
  d73697288000b92682d9060b SatO unsupported Fated
  e0f6390596fde0a8fee42b96 SatO unsupported Fraternity of Order
  ab9cd3b967688f33be63d0a8 SatO unsupported Hands of Havoc
  03e879a55a6d84f14ae68a6a SatO unsupported Harmonium
  09b7b16e30df20ba11c4025b SatO unsupported Heralds of Dust
  0227997521e093a05bd86af1 SatO unsupported Mercykillers
  fccd111f2b04b1316e4b3dbf SatO unsupported Mind's Eye
  69fd7cf6ce1b318899223e5c SatO unsupported Society of Sensation
  c1a6f0abe92252891fb79c5c SatO unsupported Transcendent Order
  6b9e77eef54df7625d08d0cf SatO unsupported Feature: Conviction
  53b79095dcd2b4d69a43901c SatO unsupported Suggested Characteristics
  5ab77404f750b3c4b3efc593 SatO unsupported Building a Planar Philosopher Character
  6cb08e26034e180fa8eb0a7d SatO unsupported Planar Philosopher Trinkets
e07f34a8b8ae92ba3eb61339 SCC partial Prismari Student
  fe347afe05a48d3a3b2ecd11 SCC unsupported Skill Proficiencies:
  c432acbcd2d0f3e7ae42261e SCC unsupported Tool Proficiencies:
  5e82bf95e2386511e23b636d SCC unsupported Languages:
  9c43002eb6db2940b7b7912e SCC unsupported Equipment:
  56e8be4d01294951bb2a832d SCC unsupported Feature: Prismari Initiate
  2eb11b893204b795b8b6423e SCC unsupported Building a Prismari Character
  704ad68f69846023511d2420 SCC unsupported Suggested Characteristics
  a4fd73c073b0858d7a77cac3 SCC unsupported Prismari Trinkets
5477f8e2e481269d263543f4 FRHoF partial Purple Dragon Squire
  07cb3ad5b69fa27e42159bfc FRHoF unsupported Ability Scores:
  bb1bd0b71eebbc7816054be4 FRHoF unsupported Feat:
  e72ca970740f6e03764ffc99 FRHoF unsupported Skill Proficiencies:
  6ed7c1c74a3ec02b026eb415 FRHoF unsupported Tool Proficiencies:
  03a9efe3d2a4aae0caab2356 FRHoF unsupported Equipment:
a64d1626a33af1f2716cb724 SCC partial Quandrix Student
  8290c8dda1578fa0bd4c4928 SCC unsupported Skill Proficiencies:
  9b4f539a08ba39e23c11c021 SCC unsupported Tool Proficiencies:
  1614a177846a9245aff1b388 SCC unsupported Languages:
  634dd6a6713118dcf034a621 SCC unsupported Equipment:
  2f7f72098df5b39394e3d03b SCC unsupported Feature: Quandrix Initiate
  523039be37be9892c8d37faf SCC unsupported Building a Quandrix Character
  7b232ec3a942c05a155ef8bd SCC unsupported Suggested Characteristics
  9213b50d5f3dcd7d87a45112 SCC unsupported Quandrix Trinkets
0a1e7d49ce37a5cb4a7ebaf7 GGR partial Rakdos Cultist
  863da1795f6960ebaeebb716 GGR unsupported Skill Proficiencies:
  627241876b922aa45830f921 GGR unsupported Tool Proficiencies:
  cca005ed37f5c7509245087e GGR unsupported Languages:
  cc4315602a08452cad21a7a2 GGR unsupported Equipment:
  79823da091b2ff83b6520e80 GGR unsupported A Flair for the Dramatic
  0a8376e5031bd2cefa88b17c GGR unsupported Feature: Fearsome Reputation
  32a6dd1cc3a5e2f6292d64dc GGR unsupported Rakdos Guild Spells
  294fc49a2cb270e7fc0cca10 GGR unsupported Suggested Characteristics
  c8cf152ced2f424dbaf4cbbe GGR unsupported Contacts
  2e393abf77c66d61df496251 GGR unsupported How Do I Fit In?
3fcc609741fbe6736c5d5d94 FRHoF partial Rashemi Wanderer
  19650c44266faa083c4932c9 FRHoF unsupported Ability Scores:
  4092f1ef8de8f18b23e57c4a FRHoF unsupported Feat:
  fe9d4118c260feffb5d7e3c3 FRHoF unsupported Skill Proficiencies:
  bd477a2e9ebe787cc50442c9 FRHoF unsupported Tool Proficiencies:
  ba04a30edfbceb782c597c2b FRHoF unsupported Equipment:
9049a7d73ae7174db3edbaa7 EGW partial Revelry Pirate (Sailor)
  00c366ce336597e58706c3db EGW unsupported Skill Proficiencies:
  733e23be5efcf374073744a7 EGW unsupported Tool Proficiencies:
  a880bcc2f8faabc035af6dc8 EGW unsupported Equipment:
  75fc6811b9e530bf51ee8d34 EGW unsupported Feature: Ship's Passage
  b011667a80acf5fa40e6b2f6 EGW unsupported Suggested Characteristics
7de6fcb9534075f58be55e21 BMT partial Rewarded
  e98f4e03f51a4c8dff273749 BMT unsupported Skill Proficiencies:
  7d4ad3fc89fecaed6c017c9c BMT unsupported Languages:
  5c7f6a7d403c90f0a2072762 BMT unsupported Equipment:
  d0658e0d120ce0992c263491 BMT unsupported Tool Proficiencies:
  34e6fb9dbae892c49bee36dc BMT unsupported Feature: Fortune's Favor
  c6be5422425b771ef66c45e9 BMT unsupported Suggested Characteristics
  5fd8e3e0308de46340583e3e BMT unsupported Building a Rewarded Character
  7c1262ff455330664f8d2a83 BMT unsupported Rewarded Trinkets
086c7b4974645a3f6a79633a AI partial Rival Intern
  b619257f738a3edc10b74e48 AI unsupported Skill Proficiencies:
  9a20c3aae7d1e5bd8a8912d4 AI unsupported Tool Proficiencies:
  28a61599ffc57dfae599d641 AI unsupported Languages:
  76b0b8e1e1c5bccff615b02d AI unsupported Equipment:
  232f03a0650c7dd8d0c1242d AI unsupported Feature: Inside Informant
  6d2271dc3aaf5c5916a4d683 AI unsupported Suggested Characteristics
294710234855a9074ee6e9c9 BMT partial Ruined
  8b9c301f36d635bf2439dda8 BMT unsupported Skill Proficiencies:
  10cf22d6e3b90594892e09de BMT unsupported Languages:
  d509a42606e808c4549a672f BMT unsupported Equipment:
  b0a9ce84ccaa0c9471d2ad63 BMT unsupported Tool Proficiencies:
  0a5a8a363674b7293a0793df BMT unsupported Feature: Still Standing
  e7c1985c773ec886b4f6fafa BMT unsupported Suggested Characteristics
  9a7daccdc89c090f5b4b778f BMT unsupported Building a Ruined Character
  5842bdb6d67b1f2d4298c684 BMT unsupported Ruined Trinkets
fb7e7c02129d85c58c585ce3 BGG partial Rune Carver
  354f6b5aabac14ceb8675b2c BGG unsupported Skill Proficiencies:
  b59c16cbc2bc066769cd6e1e BGG unsupported Tool Proficiencies:
  0dcceadde8f4ef2700965999 BGG unsupported Languages:
  ccc0f421d912d1bf1a81ce25 BGG unsupported Equipment:
  cd341576014ac78a3b96684b BGG unsupported Rune Styles
  1f9d39e500e012dcb18543ab BGG unsupported Building a Rune Carver Character
  7559c23a1235af1a29b7caad BGG unsupported Feature: Rune Shaper
  3ee96a30008c08506505a64c BGG unsupported Suggested Characteristics
ed1001f88e1723d6d9ff6822 PHB partial Sage
  4d232a120445a12fe73d2939 PHB unsupported Skill Proficiencies:
  a6aa949c26ae58e40187ad7d PHB unsupported Languages:
  dbd083920d2a03d09c3985cc PHB unsupported Equipment:
  0ccd372029df817684593c05 PHB unsupported Feature: Researcher
  581838ffc5fbedf8c8720abc PHB unsupported Specialty
  a66f72ecb80f22c2fbd94d02 PHB unsupported Suggested Characteristics
f497b1b2f31f88a527823e54 XPHB partial Sage
  e20a411cff505dc8ad1620b3 XPHB unsupported Ability Scores:
  76525502b2d2437075c9d2a6 XPHB unsupported Feat:
  b7a9cd76422822fc294e2713 XPHB unsupported Skill Proficiencies:
  46450da90bb7a7db16e4ef5e XPHB unsupported Tool Proficiency:
  d4633f0a20d0333e8cb4b961 XPHB unsupported Equipment:
e43c28b0eb785eb847466a33 PHB partial Sailor
  58cf9acab3e90776150622d6 PHB unsupported Skill Proficiencies:
  f39d8c03a4d90513ea8c9f6a PHB unsupported Tool Proficiencies:
  3f678a3b66407cd56176fed9 PHB unsupported Equipment:
  9b5e8041dc3d8f5009fb6b74 PHB unsupported Feature: Ship's Passage
  05a809be9b4753eb09e1733c PHB unsupported Suggested Characteristics
e57023c354d0408d60313c26 XPHB partial Sailor
  560ed67ad84440020fb2d70b XPHB unsupported Ability Scores:
  f1634d969336be5aeaaff388 XPHB unsupported Feat:
  9762eef697837a517ce62a47 XPHB unsupported Skill Proficiencies:
  703d1ed8d4b7d926637535d7 XPHB unsupported Tool Proficiency:
  01111b50789b33500f808b1e XPHB unsupported Equipment:
cedbc273d295a713dbd6900d XPHB partial Scribe
  d611ab67c1e47e78d4bb39a1 XPHB unsupported Ability Scores:
  cf02f36bee94bbc8494792a5 XPHB unsupported Feat:
  9e84d32ae46414af2f82d28e XPHB unsupported Skill Proficiencies:
  1f579894c11291ddcaef4ce6 XPHB unsupported Tool Proficiency:
  fe2a8e159be5bdff90e184b9 XPHB unsupported Equipment:
63f4707bad1dfef6b24161b9 ALRageOfDemons partial Secret Identity
  b45f13d4f153ccde571678df ALRageOfDemons unsupported Skill Proficiencies:
  c7652b91ca8f4e8af2c1754b ALRageOfDemons unsupported Tool Proficiencies:
  976809ff2501c068b22f128f ALRageOfDemons unsupported Equipment:
  e1006716a3848bb17bd7c131 ALRageOfDemons unsupported Lifestyle
  da11bb3eeeefe64634dd076f ALRageOfDemons unsupported Overview
  1649bbbd2a8b0599929be36b ALRageOfDemons unsupported Feature: Secret Identity
  bb49d0c6708ec070380e582b ALRageOfDemons unsupported Suggested Characteristics
0562d0ead77e17fbac499112 GGR partial Selesnya Initiate
  3068993442117bf43a1a1906 GGR unsupported Skill Proficiencies:
  d95360813bb7643ecd2edce6 GGR unsupported Tool Proficiencies:
  4d48f09d29f9ddcf611452a3 GGR unsupported Languages:
  0b06703114ed5402637554f9 GGR unsupported Equipment:
  06f4f64cfeaac9d65014f50b GGR unsupported Feature: Conclave's Shelter
  f834959dc53a97149c7152cc GGR unsupported Selesnya Guild Spells
  3eac95b5c141e89d063f72b6 GGR unsupported Suggested Characteristics
  f9e163734f974e77cd0101ff GGR unsupported Contacts
  29b28d497b32a591b6c03474 GGR unsupported How Do I Fit In?
62f30e80a289e6507e57250d ALRageOfDemons partial Shade Fanatic
  f65b1d4e95d11c3795d4ee06 ALRageOfDemons unsupported Skill Proficiencies:
  2bc97509f848b9f415b9492c ALRageOfDemons unsupported Tool Proficiencies:
  01e384e023240dcc223f089d ALRageOfDemons unsupported Languages:
  b4b81a5343759f32929a7842 ALRageOfDemons unsupported Equipment:
  9d549fdd2db9dff1e24bb431 ALRageOfDemons unsupported Lifestyle
  591a626f2622c4d02944b357 ALRageOfDemons unsupported Overview
  4e06371bbc2f96fe648e796f ALRageOfDemons unsupported Feature: Secret Society
  4788abf0e730902a019203c8 ALRageOfDemons unsupported Suggested Characteristics
48117270fc59684c4cdad9e8 FRHoF partial Shadowmasters Exile
  9d547622976ba6ca5cee640c FRHoF unsupported Ability Scores:
  f2facdf3f661c424a492627c FRHoF unsupported Feat:
  727120b3bc3d3b24aa37a15f FRHoF unsupported Skill Proficiencies:
  b2e661f0b2e8a4512fb49a11 FRHoF unsupported Tool Proficiencies:
  eea9def23faf4a4e07d7a6cf FRHoF unsupported Equipment:
44f7912395bffbe6716a9406 LFL partial Shadowmoor Expert
  9d6929a4fccc27e6832098b9 LFL unsupported Ability Scores:
  c1d9fe02016f4ecf104f58bd LFL unsupported Feat:
  d85dba4c4513a6adaab61ca8 LFL unsupported Skill Proficiencies:
  e64613f942dc75bc2179f0a1 LFL unsupported Tool Proficiency:
  e0965a9cdd42c2e7792627c8 LFL unsupported Equipment:
f44edbf126903b0bd430ae9e GoS partial Shipwright
  44a6614ecbb533d89e124f96 GoS unsupported Skill Proficiencies:
  d017459961bf666da7b3a9d7 GoS unsupported Tool Proficiencies:
  b35eefd51ec8e891a3085049 GoS unsupported Equipment:
  0ab12ba59c8c061fa59656da GoS unsupported Feature: I'll Patch It!
  314a99635359fed608b29b44 GoS unsupported Life at Sea
  bc0fdf4e5bfc2f5a9306d21b GoS unsupported Suggested Characteristics
f6a65f5fac40ecd8c86dd6b6 SCC partial Silverquill Student
  00931cb81760261708fb204a SCC unsupported Skill Proficiencies:
  d5758e4b6aa406446c54bce0 SCC unsupported Languages:
  c484e03df448272954a09f4c SCC unsupported Equipment:
  68cfa781439464e88a6b2946 SCC unsupported Feature: Silverquill Initiate
  734dbb7a8766ec35ccbccfa9 SCC unsupported Building a Silverquill Character
  575910febcfabe3cd2ec4dbc SCC unsupported Suggested Characteristics
  513a2dbcf17b8c3af0bc4250 SCC unsupported Silverquill Trinkets
5c19b1203b50c9d9d208abf6 GGR partial Simic Scientist
  7e0dbca6dd099d722bcb4503 GGR unsupported Skill Proficiencies:
  1909e0db88e9ede3d253c653 GGR unsupported Languages:
  a7820a3b7de021648eb7a582 GGR unsupported Equipment:
  6b59d8b7264f3d2c480e4668 GGR unsupported Clades and Projects
  87269be90e7469a81e32a537 GGR unsupported Feature: Researcher
  eae665ed761bcf4d321b3d3d GGR unsupported Simic Guild Spells
  6024c2e40159dc01c1532067 GGR unsupported Suggested Characteristics
  8567201a8deb1a39f0b1b430 GGR unsupported Contacts
  777e8fc070dc35879dfce8b2 GGR unsupported How Do I Fit In?
265072ead733fc29f0427bd3 GoS partial Smuggler
  f555af612d036e5f6234987c GoS unsupported Skill Proficiencies:
  c297660d0e4d82ef6edfc08e GoS unsupported Tool Proficiencies:
  2b7c895fefdbdc3f90d67e0e GoS unsupported Equipment:
  d8584f3a2ddd9f9b8f0f3951 GoS unsupported Feature: Down Low
  73bb5426218249e60ee448f4 GoS unsupported Claim to Fame
  0e52c9a36534902a5f590000 GoS unsupported Suggested Characteristics
f73ef444639161ace05cec35 PHB partial Soldier
  1273b9b04c1c5c72c066af03 PHB unsupported Skill Proficiencies:
  fe4917d96ad33975b41f5b46 PHB unsupported Tool Proficiencies:
  9be8c1460fbe7686a6717d95 PHB unsupported Equipment:
  e2ee7e4669fce79c22b5f789 PHB unsupported Feature: Military Rank
  987e4d3c60d645f50ba1c8fb PHB unsupported Specialty
  870d2669275058dd1e64da3b PHB unsupported Suggested Characteristics
a271f3c0023b3aad3e3f78f2 XPHB partial Soldier
  fff14f28c3c9504ea7b3b4d3 XPHB unsupported Ability Scores:
  27a709602c29c0fb22aec5e0 XPHB unsupported Feat:
  7690b61cddf011255782af8b XPHB unsupported Skill Proficiencies:
  dd5ee768e10c85463134ee16 XPHB unsupported Tool Proficiency:
  2b89fdeeb555fd790ab90a2d XPHB unsupported Equipment:
1c0d5cc0bce92371845f1843 FRHoF partial Spellfire Initiate
  e13eaec15f3655328bd1ec55 FRHoF unsupported Ability Scores:
  318bc0cb144495b57ada7716 FRHoF unsupported Feat:
  bb84472faace5cf1407fd7ea FRHoF unsupported Skill Proficiencies:
  e75ffec1104f0b9af380ac99 FRHoF unsupported Tool Proficiencies:
  ab0728b443c9590aaa0aad91 FRHoF unsupported Equipment:
7dc01f40bf6bb23db5026b00 ALCurseOfStrahd partial Stojanow Prisoner
  4cd05dca288f8c1e991f5b56 ALCurseOfStrahd unsupported Skill Proficiencies:
  4523ce6c4f3a3ca6711e0c3c ALCurseOfStrahd unsupported Tool Proficiencies:
  946e8edae3e8c4143a10e0c7 ALCurseOfStrahd unsupported Equipment:
  807e7711863feff4196fd561 ALCurseOfStrahd unsupported Lifestyle
  ac2051b57a0d979bef4667f1 ALCurseOfStrahd unsupported Overview
  987de5710518a089a719f821 ALCurseOfStrahd unsupported Feature: Ex-Convict
  3796bb4cb3ac26d29e0c8fdd ALCurseOfStrahd unsupported Suggested Characteristics
6ed3fff4e1a3ae0c5bf65b36 ALCurseOfStrahd partial Ticklebelly Nomad
  3c79dc2828045d8391a7f2ae ALCurseOfStrahd unsupported Skill Proficiencies:
  63f99dc0923ec48d2e3ad664 ALCurseOfStrahd unsupported Tool Proficiencies:
  528ebc3973e8eb62cfa9a937 ALCurseOfStrahd unsupported Languages:
  9c357862646b9414283cf3c9 ALCurseOfStrahd unsupported Equipment:
  61f661621c48be3832c73634 ALCurseOfStrahd unsupported Lifestyle
  d151e030f3bed469601d75b1 ALCurseOfStrahd unsupported Overview
  2c6f0af464fb0d3d7ad7bf65 ALCurseOfStrahd unsupported Feature: At Home in the Wild
  177f5ea02578062e9c894d5d ALCurseOfStrahd unsupported Suggested Characteristics
dc2d4361a17612896b55a717 ALRageOfDemons partial Trade Sheriff
  8b2b61fae033329bc2728336 ALRageOfDemons unsupported Skill Proficiencies:
  76ae849d9e437528eaba6678 ALRageOfDemons unsupported Tool Proficiencies:
  9f47ff7a1e04decc7034d2ea ALRageOfDemons unsupported Languages:
  ebefccee52482d484f54530f ALRageOfDemons unsupported Equipment:
  f91a3232bac994ce8e216ac1 ALRageOfDemons unsupported Lifestyle
  b3b0dcc4a1e6a5a985999d6f ALRageOfDemons unsupported Overview
  f163a6b5c17b561bdaa1783f ALRageOfDemons unsupported Feature: Investigative Services
  e9112d399f81e366c0380e71 ALRageOfDemons unsupported Suggested Characteristics
575d89806df09d393bf29a28 SCAG partial Urban Bounty Hunter
  cb329be29084663753e5378f SCAG unsupported Skill Proficiencies:
  71d315f722fb54cc19e1b7bf SCAG unsupported Tool Proficiencies:
  ee4bcc039d638822240b656b SCAG unsupported Equipment:
  4dc03264ab79c000fcf55890 SCAG unsupported Feature: Ear to the Ground
  9b981e95f0a46e22927cc1bd SCAG unsupported Suggested Characteristics
a4e8f1f0744e330c77b7df4c PHB partial Urchin
  fdd762e8718006212b89996e PHB unsupported Skill Proficiencies:
  734bd047ebacc8088eeefbba PHB unsupported Tool Proficiencies:
  1718ebda8f6bd57ab0614df7 PHB unsupported Equipment:
  089bc9727c5f9722bdc921ab PHB unsupported Feature: City Secrets
  e86c9e5dc8fe743d5efa296e PHB unsupported Suggested Characteristics
377307de1b176139ac89048c SCAG partial Uthgardt Tribe Member
  ea7c13f5f3d42fbc5c7054d5 SCAG unsupported Skill Proficiencies:
  f1028a5728e0210fa1ef4fb2 SCAG unsupported Languages:
  b986963c7e8afd4c467bec02 SCAG unsupported Tool Proficiencies:
  e1ca00effd51409b6519eab3 SCAG unsupported Equipment:
  870120a84001def5fb1c4552 SCAG unsupported Feature: Uthgardt Heritage
  992e7ec8259b916e4cc668cb SCAG unsupported Suggested Characteristics
8b47ce0ae9b2d2c95fc9d6b6 ABH partial Vampire Devotee
  5fc16fa6e1d156c8ffdbcc89 ABH unsupported Ability Scores:
  f6c79001f85cb8b62a1cac77 ABH unsupported Feat:
  040e16ce96a15fcd1a3dc111 ABH unsupported Skill Proficiencies:
  ac51421d04b1b8fe7e0323c3 ABH unsupported Tool Proficiency:
  901e2adb17802495d86ce8c6 ABH unsupported Equipment:
4ae3acb5fa200f4af2036b81 ABH partial Vampire Survivor
  d74144f6403dc703cc62e0c7 ABH unsupported Ability Scores:
  1352dfa3ed4c43e19f8a9e42 ABH unsupported Feat:
  f1f41778331e6b5ea78730ec ABH unsupported Skill Proficiencies:
  a1aaeca32ddf32864546ee3e ABH unsupported Tool Proficiency:
  2efbd0fbc7af1d7c0369553b ABH unsupported Equipment:
01ffd47b691fd774ff345877 SCAG partial Variant City Watch (Investigator)
  45b2bac0c0a3de525650cca6 SCAG unsupported Skill Proficiencies:
  461baaa7f0ced3791d1e86cd SCAG unsupported Languages:
  810115ce4c97a0ee37ce78e8 SCAG unsupported Equipment:
  21262c797c123476622c45cb SCAG unsupported Feature: Watcher's Eye
  1808ca0c763040e2b661c091 SCAG unsupported Suggested Characteristics
caf4563662a67abba67c6fe1 PHB partial Variant Criminal (Spy)
  cc256b42845364c9e724bf28 PHB unsupported Skill Proficiencies:
  e7663ea056b6cb068e3da547 PHB unsupported Tool Proficiencies:
  d7b5809a8f8737e75bb95744 PHB unsupported Equipment:
  c8d1f0f138e0d9ff608294de PHB unsupported Feature: Spy Contact
  eadf2c384dc1068891f66d80 PHB unsupported Specialty
  b8a3a21b418b1e80fda1dc6c PHB unsupported Suggested Characteristics
00e68ead90212e0e6e6238a4 PHB partial Variant Entertainer (Gladiator)
  c9ddf1d50afb0d64ae60a2fc PHB unsupported Skill Proficiencies:
  f9210a61714da321fbb6217d PHB unsupported Tool Proficiencies:
  c7f8bc8c8aab4aebdd2512d1 PHB unsupported Equipment:
  7f2b6245710c13f8ade21d63 PHB unsupported Feature: By Popular Demand
  fe211ab92d499a5b3ce5a578 PHB unsupported Specialty
  41c0fde88d712c3abb00a416 PHB unsupported Suggested Characteristics
ae61e9883694fe1ba3c09f5a PHB partial Variant Guild Artisan (Guild Merchant)
  583865dda7155ca5e22fab3d PHB unsupported Skill Proficiencies:
  c06864dc324ba997157d8486 PHB unsupported Tool Proficiencies:
  5ddb5d05beff3db08da60df2 PHB unsupported Languages:
  9c9f3d98b3409b213cdb6395 PHB unsupported Equipment:
  291cfe8cde2a9a7f27001f0d PHB unsupported Feature: Guild Membership
  f56d6f4276b17278779aea23 PHB unsupported Specialty
  8b73e0efb9d3184a108b098b PHB unsupported Suggested Characteristics
a94cd5ff613ab0d5a2ee26a3 PHB partial Variant Noble (Knight)
  1662fc433410594a1dd4b524 PHB unsupported Skill Proficiencies:
  e8115cb1d7991c18b07c8cfa PHB unsupported Tool Proficiencies:
  50af89b87a8cb6c20a6101ef PHB unsupported Languages:
  05ba0e9280e1f786c99c7752 PHB unsupported Equipment:
  c4bdae28e8aad2c08bb6075e PHB unsupported Variant Noble (Knight)
  be6801eff2b130a42d72f2e4 PHB unsupported Feature: Retainers
  aa32ef5f3b5cb20d1fb27c8c PHB unsupported Suggested Characteristics
da589337b6b4eb8b240a006b PHB partial Variant Noble (Retainers)
  48b31eae93af39f1f3a277b9 PHB unsupported Skill Proficiencies:
  e7787ef56ab55efd9fa1d267 PHB unsupported Tool Proficiencies:
  f12c3c022d59fb2fc45ef639 PHB unsupported Languages:
  66eb2fe479f3574e408761c9 PHB unsupported Equipment:
  1d83d29c58f2197ef973ece4 PHB unsupported Feature: Retainers
  24709c476e0963668c44ddb8 PHB unsupported Suggested Characteristics
2056b62c0efd954bc8a7e7b5 PHB partial Variant Sailor (Pirate)
  351671155bb4f45292183ba5 PHB unsupported Skill Proficiencies:
  2e0096dae6b98f5216ffde5d PHB unsupported Tool Proficiencies:
  106356e5701c083fcb077f75 PHB unsupported Equipment:
  bc454acfc466f01e9ec230ee PHB unsupported Feature: Bad Reputation
  ec0c6bed99134f30415722ff PHB unsupported Suggested Characteristics
10d56510336b0b3ffb6670de PSA partial Vizier
  9636637040a7b7754873fc49 PSA unsupported Skill Proficiencies:
  72045109a2fe3dc1e921bb34 PSA unsupported Tool Proficiencies:
  22ced25acbdb5ed204121a5a PSA unsupported Equipment:
  08346c40699cf4a5bf9fd1cf PSA unsupported Feature: Voice of Authority
  8e83b23f9fad61b56ab392d4 PSA unsupported Suggested Characteristics
b5a549db31abb2fcc881bbd3 PSA partial Vizier (Dissenter)
  aa68c975d6182125adea43e9 PSA unsupported Skill Proficiencies:
  222238e7b11945ec1415188a PSA unsupported Tool Proficiencies:
  6433a39da2215825b25c202f PSA unsupported Equipment:
  ee25651780b38555208fb84e PSA unsupported Feature: Shelter of Dissenters
  5b41317bd855265c83e00896 PSA unsupported Suggested Characteristics
c97a993f12decd79354ce064 EGW partial Volstrucker Agent
  69cbcce307ccf7a9acdfd5e0 EGW unsupported Skill Proficiencies:
  4cc33cd05108655af15008c5 EGW unsupported Tool Proficiencies:
  ded5fce2e8739557f0bdd07e EGW unsupported Languages:
  8300459cf8cb54d4a42c0657 EGW unsupported Equipment:
  4067236864c71978a0555b32 EGW unsupported Feature: Shadow Network
  3ecc203dee8cd65622e36636 EGW unsupported Suggested Characteristics
e8d01199ab64b824f19853b0 SCAG partial Waterdhavian Noble
  52f957ab8a21b6c669534c26 SCAG unsupported Skill Proficiencies:
  6554b1c22fe8b95022dab37d SCAG unsupported Languages:
  ca042af43acb45db221cda76 SCAG unsupported Tool Proficiencies:
  717e5c6f5025ae7c4b7aac1f SCAG unsupported Equipment:
  60e50ba7fc1613f0cdd41785 SCAG unsupported Feature: Kept in Style
  5b25c7a31ebe7a24d0978828 SCAG unsupported Suggested Characteristics
ddc2797171bfaa42c21613e3 XPHB partial Wayfarer
  26531ca0613084b988c28b69 XPHB unsupported Ability Scores:
  908e91b1ee505d5dcd613963 XPHB unsupported Feat:
  695a4dc9f0e2f32e4bda28c9 XPHB unsupported Skill Proficiencies:
  31a93dadb6a8a983706b172c XPHB unsupported Tool Proficiency:
  ece176a8b4b9c68231d99414 XPHB unsupported Equipment:
92e9ccbfe075c7a8336b898a AAG partial Wildspacer
  178a70c959176fd99bda60a1 AAG unsupported Skill Proficiencies:
  94ed6ecec77e1288482c3ca8 AAG unsupported Tool Proficiencies:
  a40be468761d0491f8cc6d74 AAG unsupported Equipment:
  8753fe7456afe7e63b12c018 AAG unsupported Close Encounter
  e0b8d0e4ebad8136ef95d197 AAG unsupported Feature: Wildspace Adaptation
1ba2aeb39331227836f141d7 WBtW partial Witchlight Hand
  6cf8ccf60a56c3cfffaaa08e WBtW unsupported Skill Proficiencies:
  bcec2932db7fdc782e3d6466 WBtW unsupported Tool Proficiencies:
  217298b91f1bc7832688ea85 WBtW unsupported Languages:
  4143973561f5765e91128853 WBtW unsupported Equipment:
  c0d191750e62331d47e72880 WBtW unsupported Feature: Carnival Fixture
  382f60aeeca1d9b819217a6b WBtW unsupported Carnival Companion
  a5154ab6c3138633c8323869 WBtW unsupported Character Traits
f1c1f050684fc86982f1da32 SCC partial Witherbloom Student
  80a4c12048945045e4598538 SCC unsupported Skill Proficiencies:
  2d8c3001b5d23a44a83f32bf SCC unsupported Tool Proficiencies:
  9daf20f7f691c16404c8eff6 SCC unsupported Languages:
  3f27407f6a5d4dd2e72ed2a5 SCC unsupported Equipment:
  cac5fca230786a5fc8119216 SCC unsupported Feature: Witherbloom Initiate
  78dadc4df98c718a39ed7ad7 SCC unsupported Building a Witherbloom Character
  d979be8c83cba9cccf91e921 SCC unsupported Suggested Characteristics
  9e5ad7dc801e18ec0c82b5ba SCC unsupported Witherbloom Trinkets
32be029ff799aec3211fd5f3 FRHoF partial Zhentarim Mercenary
  dd1018d130ddae07699ac679 FRHoF unsupported Ability Scores:
  677511a2a64008fd7dc443da FRHoF unsupported Feat:
  beba36e424323d483b014f28 FRHoF unsupported Skill Proficiencies:
  7adb2606b5b2c2ca33033a73 FRHoF unsupported Tool Proficiencies:
  7719170d047b403b2fd7e534 FRHoF unsupported Equipment:
~~~~

### feats

~~~~text
dac06f9dafba17feab8dd65a EFA partial Aberrant Dragonmark
  e49c01a1ca0af6e57612a8e4 EFA unsupported Aberrant Fortitude
  4cec9c0ac0fefae84092b084 EFA unsupported Aberrant Magic
  ea155364c4a86336263fddc9 EFA unsupported Aberrant Surge
c3d8dca2b62d1cdf864d432c ERLW partial Aberrant Dragonmark
  c3efd7fbeac9f586cd3178e2 ERLW unsupported Option: Greater Aberrant Powers
15a9b10b43f3ca9f27a067a6 XPHB partial Ability Score Improvement
  91e9891d5dcd2d09481e0209 XPHB unsupported Repeatable
030c9002935d2419f8957586 PHB partial Actor
d5366b29e57b5e45be57432f XPHB partial Actor
  4ae02c8381ade7e1f7a6341a XPHB unsupported Impersonation
  4ba394c3ee91e4402cb6a962 XPHB unsupported Mimicry
e77f13ef4308240c36c908db DSotDQ partial Adept of the Black Robes
  762d814496080a4575391fb6 DSotDQ unsupported Ambitious Magic
  a0459d4a034f1d16fd4afad7 DSotDQ unsupported Life Channel
da789836491e66c3e1a7c3e0 DSotDQ partial Adept of the Red Robes
  71099d94c2886f8eedd8eaae DSotDQ unsupported Insightful Magic
  c267d04db43126796cf17c10 DSotDQ unsupported Magical Balance
c82a17f729aa45fe9c72fe7c DSotDQ partial Adept of the White Robes
  df5edb494c5e287c9bba7d6f DSotDQ unsupported Protective Magic
  902e407c713e98b28782fda7 DSotDQ unsupported Protective Ward
082fb9df7c7bf8900340111f SatO partial Agent of Order
  ecb6cb4fc2a0c5530af94793 SatO unsupported Stasis Strike
c55030c1d10d9407e7f7ca59 PHB partial Alert
3180748b34ddb96c6af4ad3f XPHB partial Alert
  459c564809675c69335f6b2c XPHB unsupported Initiative Proficiency
  93c2d2d59047c49d70d83e42 XPHB unsupported Initiative Swap
af09e896d85ad83c591ccef7 XPHB unsupported Archery
10d1aea0cec935e17723839c TCE partial Artificer Initiate
f03a7cabfba43d0a107f9e48 PHB partial Athlete
5393853a7f4c04dde4adb8f8 XPHB partial Athlete
  9d761587d6da7063b563613d XPHB unsupported Climb Speed
  f177f3772bcf64995cc844c6 XPHB unsupported Hop Up
  7bc41cff4b779c9c9a67d242 XPHB unsupported Jumping
597e1234d3aeb42314fd0fdf SatO partial Baleful Scion
  1df78bccd21ac4301c57f2d5 SatO unsupported Grasp of Avarice
f609b3c244f1d4b67b796890 XPHB partial Blessed Warrior
d886891c11617d1be7921e1f XPHB unsupported Blind Fighting
38603f5f3fd21be873a69e29 ABH partial Bloodlust
  c2f75ac86794ab2e9e1304be ABH unsupported Powerful Recovery
  5f18685bd11477973753cb84 ABH unsupported Sanguine Feast
b43430990d7d47dfaf1d9863 ABH partial Bomber
  d06714b88a66f8e4188e57cb ABH unsupported Far Lobber
  94dded8a0df8c0f52ec8fad8 ABH unsupported Long Shots
b66efffe42d71a6429c6f0d4 ABH partial Boon of Blazing Dawn
  c0b28dbcb75330944292dc30 ABH unsupported Beloved of the Sun
  08e3af716c8e8e82fbaa6ead ABH unsupported Blazing Strike
  2cd0618fe942a558a11ec83f ABH unsupported Burst of Sunlight
8acd28cbe98188454b60eba3 FRHoF partial Boon of Bloodshed
  61de3130ed628343db771eee FRHoF unsupported Killer's Fortune
  9d436d8a54e1d34ca6555758 FRHoF unsupported Power from Pain
c611d302a7352471a3ecfebf FRHoF partial Boon of Bountiful Health
  034ce45b05ad1ced41d00bc3 FRHoF unsupported Augmented Health
  a45bdc61b157ebba8c5c3da7 FRHoF unsupported Superior Recuperation
f5e494b2df0ddc5c76b345c8 XPHB partial Boon of Combat Prowess
  807a9f555be2ae7938162edd XPHB unsupported Peerless Aim
f2aed87477bf0e60ebdc00c8 FRHoF partial Boon of Communication
  cc7cea3cdf771cbecb402739 FRHoF unsupported Cunning Speaker
  8ee6cfca0625af7ced394920 FRHoF unsupported Gifted Interpreter
  446b4c1b3b9dfc516c1a321d FRHoF unsupported Mental Communication
b3f994878b39281d24374415 FRHoF partial Boon of Desperate Resilience
  2eb41ae3801df3382310d738 FRHoF unsupported Defense of Body and Mind
4f6cc8e8957295871285261f XPHB partial Boon of Dimensional Travel
  1261c706ccffbbdde6b573ef XPHB unsupported Blink Steps
03fb99c7b62620cc799cf596 XPHB partial Boon of Energy Resistance
  42a9740dbbe64d7b8a8f25e0 XPHB unsupported Energy Resistances
  a30200bd63ddab22eae977e3 XPHB unsupported Energy Redirection
3a757856402c9ace6eea648d FRHoF partial Boon of Exquisite Radiance
  c4312466c314f8bb5c94d1bb FRHoF unsupported Eternal Rest
  68f36d6a7f4013e1efa3529b FRHoF unsupported Powerful Radiance
4fc2122bb8d8866897f1adf2 XPHB partial Boon of Fate
  370df8d185451afe215e6f9a XPHB unsupported Improve Fate
4a3eb6b23cdd2478cca69c2c FRHoF partial Boon of Fluid Forms
  14daf9b69a5b8ccdb7b91cd9 FRHoF unsupported Shapechanger
  1aae34c1153e916abc77b829 FRHoF unsupported Hardy Transformation
c1f90fc248ce96079011dc39 XPHB partial Boon of Fortitude
  031664f3c19efe23ea2f15e0 XPHB unsupported Fortified Health
614af323fe14c932f527f000 FRHoF partial Boon of Fortune's Favor
  4a164d91b600f3299fc5bef0 FRHoF unsupported Saving Throw Reroll
d274f467ed0bed00a1a6f580 XPHB partial Boon of Irresistible Offense
  23521eddd26efaf5cf10af47 XPHB unsupported Overcome Defenses
  810da7e8d82620a0ce60e837 XPHB unsupported Overwhelming Strike
6d20536e65f6e0f06ef14aa1 ABH partial Boon of Looming Shadows
  5a4a1f29c86912c78571d70d ABH unsupported Shadowy Stretch
  b5d38665605534c369a62fda ABH unsupported Dancing Silhouette
116bea45f3ee7e4b7dd10eea ABH partial Boon of Misty Escape
  45c83114256a59b9377b4e4b ABH unsupported Gaseous Form
8cd02f0a3737b7251e7244db FRHoF partial Boon of Poison Mastery
  6b9726b5482aec8c22154a90 FRHoF unsupported Antitoxic
  39cb8157c63722d35d3863b2 FRHoF unsupported Perfect Poisoner
66253f26e036fdae1d1aa0d4 XPHB partial Boon of Recovery
  42911bcfb21e32e023b6234d XPHB unsupported Last Stand
  4a14eb965806ca449e02d1ef XPHB unsupported Recover Vitality
9e09333c1de5a213a0e7ce17 FRHoF partial Boon of Revelry
  30c83fb52faf1808b0417744 FRHoF unsupported Inspire Dance
  8d61ed713529bbc76781b78c FRHoF unsupported Sing Out
c0458474a3b21545179322a1 EFA partial Boon of Siberys
  db5f956f0c9da09e9a01cc3d EFA unsupported Aberrant Magic
7698c01e391843975a649920 XPHB partial Boon of Skill
85cf9fea2fd8bc21b06e0a46 XPHB partial Boon of Speed
  43daf2324c391591fcde2b4d XPHB unsupported Escape Artist
  126be9a036c949a61d35a6ab XPHB unsupported Quickness
d6ae6e26f700adbb3468670f XPHB partial Boon of Spell Recall
  d7bbadfa3bf6da1d1b1d70de XPHB unsupported Free Casting
280179eed5822ced4b14c390 FRHoF partial Boon of Terror
  d28a0dccd611cccf73f07737 FRHoF unsupported Fearless
  f78bb99b3da81495e34120dd FRHoF unsupported Flee, Fools!
  b9ca182bbfc348498fd6813b FRHoF unsupported Intimidating
6d9001245fadd6f9e5878bd0 FRHoF partial Boon of the Bright Sun
  4fac260abc05e6933e4cc489 FRHoF unsupported Daylight Presence
  518a72d1b48ff6150675022e FRHoF unsupported Fortifying Light
61683eb7ace47e40b105d65e FRHoF partial Boon of the Furious Storm
  60c791941d377d123cb12c98 FRHoF unsupported Eye of the Storm
  23430da87f1df208eebc10ad FRHoF unsupported Storm's Strength
3814bba75dad326c842784b5 XPHB partial Boon of the Night Spirit
  06e0caf0c8715133f63e4413 XPHB unsupported Merge with Shadows
  e6795a625815c35f07c19398 XPHB unsupported Shadowy Form
3a114e5c32da95faa7024904 FRHoF partial Boon of the Soul Drinker
  b1191d837a055ab229eecad4 FRHoF unsupported Grave Resistance
  59bef82a8a5386236527d81c FRHoF unsupported Siphon Life
48f3a1a129bacd8ac16b9281 XPHB partial Boon of Truesight
  b0357a911906a598e1883f3a XPHB unsupported Truesight
62ddf3a6f09fb8d15c8c1d14 XGE unsupported Bountiful Luck
9dbe0418080ee3a08fdc9e5e BMT partial Cartomancer
  23d8f2ffed02e4332aa9f3ca BMT unsupported Card Tricks
  257f2b7de583e83d66ef157b BMT unsupported Hidden Ace
060fa9e81b2e428713b827db PHB unsupported Charger
cc7cce1d246a25c487dff0a9 XPHB partial Charger
  c46297e850ad9ce5094c2ebd XPHB unsupported Improved Dash
  189aec77234fd6a98a965008 XPHB unsupported Charge Attack
7abf45050f02d0c9fcbea84c TCE partial Chef
ae0767e3c5d584cbaa56b621 XPHB partial Chef
  c780a229cd1fa3abb8b70999 XPHB unsupported Cook's Utensils
  07fe598991f39ef1101d00f3 XPHB unsupported Replenishing Meal
  fe1a8b36776bdaef4e4ad140 XPHB unsupported Bolstering Treats
49bfa3c7486e92d6dd8c764e LFL partial Child of the Sun
  3a704e22fe8356ee5a38c065 LFL unsupported Eyes of Eirdu
  c4a826c9231057bd3f26b710 LFL unsupported Faerie Fire
d91d4e68658db7c8f67d2d35 ABH partial Cloying Mists
  70af10b24a5b83fd134f91cd ABH unsupported Arise, Fog
  b041f222d05e18bd3b1fc062 ABH unsupported Grasping Mist
527771a4a35b973227f9c1b3 SatO partial Cohort of Chaos
  5e25cbc0d0479158306b7c3f SatO unsupported Chaotic Flare
db2a728ce62505f8c005148b FRHoF partial Cold Caster
  929f53cb8464342c78db67fc FRHoF unsupported Cantrip
  8b4dcd3f57b2b569fa5f38d8 FRHoF unsupported Frostbite
ac5d736fe75a8d13955ce72c XPHB partial Crafter
  04d3e4e135c789a298720902 XPHB unsupported Tool Proficiency
  b37601cd37526888eae7cea2 XPHB unsupported Discount
  9dd7a5daca378ba307213c50 XPHB unsupported Fast Crafting
45c256cafbf7f8c5d60f75a5 PHB unsupported Crossbow Expert
8d48cacd60a6b4e7ef6a8d53 XPHB partial Crossbow Expert
  360a419a89af76c62cc7c5cd XPHB unsupported Ignore Loading
  188d1c4580a0ba0bbbecfb59 XPHB unsupported Firing in Melee
  61e78d7e6d12a45a33da7fd3 XPHB unsupported Dual Wielding
d8d28edd77c46862d3c7a5b6 TCE partial Crusher
9739715ecf844006193be162 XPHB partial Crusher
  abd2cf169625945a740e3dd5 XPHB unsupported Push
  b5054d293392443a51f97fd5 XPHB unsupported Enhanced Critical
bb7b8268ae5c6b5d243672bc FRHoF partial Cult of the Dragon Initiate
  f6f5502b340e4934e5192d53 FRHoF unsupported Dragon's Tongue
  0b56a832c03a26c89711958c FRHoF unsupported Dragon's Terror
  357f52845ad09ffc68685a92 FRHoF unsupported Inspired by Fear
0d9b5530056d4956e9ebf37f XPHB partial Defense
5ead1fe3ab4b8aa16190c50b PHB unsupported Defensive Duelist
c0d418e1912808458628815c XPHB partial Defensive Duelist
  1dd6e36db761e393f92e24f2 XPHB unsupported Parry
b106da33318267afff20c909 ABH partial Delicious Pain
  be8a430e14a631896d44952d ABH unsupported Toughened Flesh
83b9eab2bcfaf3e7e402e181 DSotDQ partial Divinely Favored
0f076b9a8eb5a1dfa0eab034 XGE partial Dragon Fear
b8c48427b375337810045fc0 XGE partial Dragon Hide
295a333f6a57f1f5623a41f3 FRHoF partial Dragonscarred
  334d53f923532e9b6ef3a1b1 FRHoF unsupported Damage Resistance
  37977d3a40bb07855e5216ca FRHoF unsupported Fearsome Power
5b3038018e58c4c07a8a8f7c XGE partial Drow High Magic
f0424e1f6d62e44edcb62aa6 XPHB partial Druidic Warrior
c864be980e094d3a7f54c769 PHB unsupported Dual Wielder
7087e2c91e62141b3b1da220 XPHB partial Dual Wielder
  8b603de60b67fedcc56154fa XPHB unsupported Enhanced Dual Wielding
  1e790f025eddefda14f89ba9 XPHB unsupported Quick Draw
24a48df8e0287f45a78e4d68 XPHB unsupported Dueling
dcd5f0f0420b8ca1a9e7df39 PHB unsupported Dungeon Delver
aeb87cb31687dd70c7608261 PHB partial Durable
5a7d684884ac345a621a1c6e XPHB partial Durable
  4a135d0b5e356d5c89fb11b6 XPHB unsupported Defy Death
  99a38e5a074cffc6fb9a73b4 XPHB unsupported Speedy Recovery
2919a3ff75cb06b78b9ba694 XGE partial Dwarven Fortitude
5a1e840dee561aba5eff310f TCE unsupported Eldritch Adept
91e97f6cadcc6a082f101d17 PHB partial Elemental Adept
4356eb55ddb5997c975dd15e XPHB partial Elemental Adept
  3b539dc0dde9782c6cf3f484 XPHB partial Energy Mastery
  1aabc6bf1253604d0d4f5b0a XPHB unsupported Repeatable
77301466cf0e1cb7842948e9 XGE partial Elven Accuracy
840effedaf01dcc8317f6ae2 BGG partial Ember of the Fire Giant
  daf1c6c23a3f19134d90a1cf BGG unsupported Born of Flame
  b67fe494eb899d899dd87038 BGG unsupported Searing Ignition
eb97a903514eb2f7d8781bf6 FRHoF partial Emerald Enclave Fledgling
  f45023936095de64a26d6be7 FRHoF unsupported Speak with Animals
  76fed747a806f1e53765e4ff FRHoF unsupported Tag Team
625f891f86a7324c782edfaa FRHoF partial Enclave Magic
  a9f7f0165f0f5f5ef19a3127 FRHoF unsupported Friend to Animals
  bc1656accaaaa24842dda142 FRHoF unsupported Two Hearts, One Mind
cbfd2b2848b702404b8130a3 XGE partial Fade Away
c80b49f47d080ef59cb56387 FRHoF partial Fairy Trickster
  38ed5ae6043cfcb2c814ee4d FRHoF unsupported Faerie Trod Trotter
  402c6b9cc08800f76184d952 FRHoF unsupported Flustering Strike
1903f61839b22b25b9032a42 XGE partial Fey Teleportation
1ee68b63b31b187a2de6c464 TCE partial Fey Touched
ea86721dc8fd2cc1a35842e2 XPHB partial Fey-Touched
  548621a392c98645aab9c764 XPHB unsupported Fey Magic
691984ec68bf50578bbee160 TCE unsupported Fighting Initiate
c2b12e2084e781023a65bd58 XGE partial Flames of Phlegethos
543036a6a47a297f483f7ebe BGG partial Fury of the Frost Giant
  ec7c7e0becfe8b9655de103c BGG unsupported Born of Ice
  c156868364eb79a709389f17 BGG unsupported Frigid Retaliation
5a58a6ee2a83aa99deb6489d FRHoF partial Genie Magic
  71f52c2dd6eb9ea1032083b1 FRHoF unsupported Wish Magic
cf5386db18c7f9d6cb040218 FTD unsupported Gift of the Chromatic Dragon
  f1492300306d0e517dd15ef7 FTD unsupported Chromatic Infusion
  bc472111f277a007872d9e26 FTD unsupported Reactive Resistance
2db6c8f7cf10b798d73ea8d2 FTD partial Gift of the Gem Dragon
  57e21cd0f562634114b5b6cc FTD unsupported Telekinetic Reprisal
0cb72c597f744ec07af4481f FTD partial Gift of the Metallic Dragon
  926e4b88ecbff5fee59a7be9 FTD unsupported Draconic Healing
  b5871ee8dfe01a389801ef74 FTD unsupported Protective Wings
74eb8a85bfe98a8d52ee935f PHB unsupported Grappler
227ddb34baf9304ff0bed606 XPHB partial Grappler
  6e95b1294c2b75c23b510079 XPHB unsupported Punch and Grab
  9a156d5413d745067c8f24af XPHB unsupported Attack Advantage
  30bf59c3a632d34780fffb58 XPHB unsupported Fast Wrestler
2e4ccf74e26af62416c6bc43 XPHB unsupported Great Weapon Fighting
c60c616bde5d50de8b779232 PHB unsupported Great Weapon Master
d0583321b0c53e4ca771f6d8 XPHB partial Great Weapon Master
  7234125ffa9c6ffa2f0ed073 XPHB unsupported Heavy Weapon Mastery
  f4e5499fbfa1ee11bfdc6b8a XPHB unsupported Hew
3ba7f9c45258ffd8385d22e5 EFA partial Greater Aberrant Mark
  eb80e23b8a181fadb5fa1098 EFA unsupported Improved Fortitude
  3d676799aabbf03f373571b2 EFA unsupported Mark of Inspiration
1299da3d4fb05b055e8fc4ff EFA partial Greater Mark of Detection
  bd95c4850146029277456d53 EFA unsupported Improved Intuition
  f6cc66f49d382b741090d27c EFA unsupported Shared Detection
6d38f1f8a930ec05700067b0 EFA partial Greater Mark of Finding
  f07c39642e9ac7246202aa80 EFA unsupported Improved Intuition
  353e6af8f6cbe6fdb89f9f7d EFA unsupported Improved Finding
1b608d01c09205ce0bf9b503 EFA partial Greater Mark of Handling
  81d8b1fc3a6a5de7b7c62f6c EFA unsupported Improved Intuition
  fcbcc5dc81cd952d5852a47a EFA unsupported Improved Handling
  88960b7c2d11d1f07cc6e3d5 EFA unsupported Subdue Animal
12d3f7ff46dc095a88c04194 EFA partial Greater Mark of Healing
  221c1395ac4fc89a9aa78a05 EFA unsupported Improved Intuition
  2e51bce902d0623ed9194fec EFA unsupported Improved Healing
6bc70f21ed781635cdc107ed EFA partial Greater Mark of Hospitality
  fd272f678dc593db136dc6b4 EFA unsupported Improved Intuition
  d294fdad056aaf412487bea0 EFA unsupported Improved Hospitality
28b0a8ed2298625be8b78dc8 EFA partial Greater Mark of Making
  0bcc849e47f63ef7d4eacaf5 EFA unsupported Improved Intuition
  969c28cbc52825907e38e37a EFA unsupported Improved Making
9ddf2516c261657276e71a73 EFA partial Greater Mark of Passage
  3ed435986b6b7591ccd6a7dc EFA unsupported Improved Intuition
  5db5e13aea0d4c97009fae52 EFA unsupported Improved Passage
cbe9ae74bdd70c473becf740 EFA partial Greater Mark of Scribing
  1c562b9f7107fad2158f8cf1 EFA unsupported Improved Intuition
  fb2271b301a05b2dda982f2b EFA unsupported Inspired Scribing
d72359eb5b789593ff698a0d EFA partial Greater Mark of Sentinel
  d3205fcecec3c8a4aea8060d EFA unsupported Improved Intuition
  ba3cab759cfcfda2e9b9a2d2 EFA unsupported Improved Sentinel
469be4f0e65e39eae6cba72d EFA partial Greater Mark of Shadow
  4ea5e8c59249423ee1a29562 EFA unsupported Improved Intuition
  507c2213935579d3e30c6880 EFA unsupported Improved Shadow
bd7290d7fd5da869cdec0b1e EFA partial Greater Mark of Storm
  a9a1d21b856c59a822d4c2c5 EFA unsupported Improved Intuition
  1c399f89f8191b92793d5fab EFA unsupported Improved Storm
ec0fd1a9523715e5b30adbc2 EFA partial Greater Mark of Warding
  9f786ff98663d00a01687fbe EFA unsupported Improved Intuition
  fa39aaa246a9300837e39f1c EFA unsupported Improved Warding
84f9eeb8031b0058f417e621 BGG partial Guile of the Cloud Giant
  e16c374420fd0c57a469c8f6 BGG unsupported Cloudy Escape
4a79dc8948fc371da5646931 TCE partial Gunner
32eee4dfa09f898ec53a5152 FRHoF partial Harper Agent
  dff93b287e5f7194c936dde8 FRHoF partial Thieves' Cant
  c3c60d5f4096da365aa1af8e FRHoF unsupported Instrument Training
  becfafa12164b947ed8ef1ab FRHoF unsupported Distracting Melody
16cd1d8aa90a7f23740928a4 FRHoF partial Harper Teamwork
  172618f86f5fd3f58f5c711c FRHoF unsupported Withering Wordplay
  52aa417790fbda3846eca729 FRHoF unsupported Inspiring Willpower
9de33472a4c3888ee970da38 PHB unsupported Healer
91b637055b28121f76661516 XPHB unsupported Healer
  08d105bc11c46d55e8e1659c XPHB unsupported Battle Medic
  f1188950a80c33040c8c8308 XPHB unsupported Healing Rerolls
401516c41665a6a6d51a1972 PHB partial Heavily Armored
e6f1dc7936dbdb98a7cfc0fe XPHB partial Heavily Armored
  b7f6df1081ec228d37789755 XPHB unsupported Armor Training
8a3a781cb2637fed1ff625c1 PHB partial Heavy Armor Master
0f7b9122886d6149b3f94460 XPHB partial Heavy Armor Master
  199deea7dbaf5be876d7b01f XPHB unsupported Damage Reduction
bdc2cfe2b29326193d1e5503 XGE partial Infernal Constitution
85a9c7881c18ab1acad29855 DSotDQ partial Initiate of High Sorcery
26ddefa24712936a3cb0af43 PHB unsupported Inspiring Leader
50a5246ca20bb15a86036526 XPHB partial Inspiring Leader
  4f2bed3e338abe5524db3430 XPHB unsupported Bolstering Performance
4b4a6a3d1dffcee49f1394ee XPHB unsupported Interception
ae6a6a78f0a6062df5c5eb0c PHB partial Keen Mind
2c19a31c0aa45f0eac6a5cb2 XPHB partial Keen Mind
  76c5e17094136513eb3e0406 XPHB unsupported Lore Knowledge
  db7e1e4f543db948e9d6ac65 XPHB unsupported Quick Study
0ca77c5228c2c0b4be8172bd BGG partial Keenness of the Stone Giant
  61d73912f66cfa13ac433190 BGG unsupported Cavernous Sight
  e026845464c456c44fe519d1 BGG unsupported Stone Throw
d71ceac0cd274b82f31e120b DSotDQ partial Knight of the Crown
  cd9b6e7de5e522ec506b438c DSotDQ unsupported Commanding Rally
  82e36d772862366e1e93fe82 DSotDQ unsupported Membership in Knightly Orders
e53e73a5e93d8d48a9ab4172 DSotDQ partial Knight of the Rose
  c10b434bbe98b4e9adcb2125 DSotDQ unsupported Bolstering Rally
  2c5b21121f7a4674b1ffc71b DSotDQ unsupported Membership in Knightly Orders
94074e442f5d318fa835a990 DSotDQ partial Knight of the Sword
  636d0c2d7b833cf5bb3eaa48 DSotDQ unsupported Demoralizing Strike
  b0520ef673a03f47f00d22a6 DSotDQ unsupported Membership in Knightly Orders
0071abf0505e6ba15d06960d ABH partial Light Bringer
  13ff4a2a71eebbc35ff1f4c8 ABH unsupported Sacred Magic
  8b2ec20cda2ce4dea65a9347 ABH unsupported Solar Luminance
  129cee194a1674278ed8a4c8 ABH unsupported Sun's Healing
3072915e3c49ff24a6afe48d PHB partial Lightly Armored
6382eb6d9e199e1e29c50822 XPHB partial Lightly Armored
  5cb8718cdb84d254a4116bf5 XPHB unsupported Armor Training
432105090bd36cc5ae24a0b6 PHB partial Linguist
3a27ecd8134afc01ec294aff FRHoF partial Lordly Resolve
  18e79c0ac30ad47339fc3763 FRHoF unsupported Standard Bearer
0a388075689d6e83dcf4ce54 FRHoF unsupported Lords' Alliance Agent
  90fb024de903120ea0d20d84 FRHoF unsupported Inspiring Strike
  0d6814562d26dc74d7d823be FRHoF unsupported Reassert Honor
561ffc5bf6be8e3069b965f2 ABH partial Love Bites
  f25283dd13d9f1bafcc806c9 ABH unsupported Endearing Pain
61100038494609c025702c96 PHB partial Lucky
07cdb78fd64d8a5463058ee3 XPHB partial Lucky
  4f4611518828ce832cbeacf8 XPHB unsupported Luck Points
  fa19d5d8b4280c6af8820576 XPHB unsupported Advantage
  b4f7c5b01b49d92f747bb1bf XPHB unsupported Disadvantage
08b69f00f1f350529247e7d5 PHB unsupported Mage Slayer
9e129afd9f02eba7b8bf3a2c XPHB partial Mage Slayer
  dcfe3ffab1800c83485a8a1a XPHB unsupported Concentration Breaker
  776c99cb9e6147b0a58b7915 XPHB unsupported Guarded Mind
1f75133d0e1770de655947f2 PHB partial Magic Initiate
59240a1a9f5651ba75f2ad3d XPHB partial Magic Initiate
  b2399012fcca0d1fb9a3ad1f XPHB unsupported Two Cantrips
  c7f0a474eecd8465c28c3698 XPHB unsupported Level 1 Spell
  9167431e19440a202fd684f7 XPHB unsupported Spell Change
  9bf745c0e447f43ea5aaa220 XPHB unsupported Repeatable
0c83460137bb6adde7a7ba22 XPHB partial Magic Initiate; Cleric
  a3a3def8709420748f7c6192 XPHB unsupported Two Cantrips
  028bff10223d81819e1f9b60 XPHB unsupported Level 1 Spell
  24f353973ddf85629cf8dc66 XPHB unsupported Spell Change
  c72007c817905a4972467328 XPHB unsupported Repeatable
85668e97dffd084fafbe98f6 XPHB partial Magic Initiate; Druid
  e52af21525b58b481f3ee872 XPHB unsupported Two Cantrips
  ee1735c6df86dcf736b99392 XPHB unsupported Level 1 Spell
  ef04b02d3f15d797a0337ddc XPHB unsupported Spell Change
  1ce011b3764b99bc6fc8db56 XPHB unsupported Repeatable
2bbbe35defbcc9c5c5631332 XPHB partial Magic Initiate; Wizard
  0e5f384d834698460ae6b11c XPHB unsupported Two Cantrips
  df5b8ae2d7e7806b9c6eef2c XPHB unsupported Level 1 Spell
  51b368af787ee05d5f47e7c1 XPHB unsupported Spell Change
  dd871e02c3e547b174543185 XPHB unsupported Repeatable
e5b37e7adce7bec1f954281a EFA partial Mark of Detection
  982ee04f945ee1b3e8de4f70 EFA unsupported Deductive Intuition
  0505cb45be1d205b6773d8d6 EFA unsupported Magical Detection
  7d86bb6282af393939f19a3e EFA unsupported Spells of the Mark
30bc253b9c4280bf916cb670 EFA partial Mark of Finding
  0ade6927271ca96841908a72 EFA unsupported Hunter's Intuition
  2249167fa22bad07b8cf2f6e EFA unsupported Finder's Magic
  b04b9e4976ed501c79bffc9b EFA unsupported Spells of the Mark
26236bef2104402bf659a146 EFA partial Mark of Handling
  aecf46c34efa9a91819e76dc EFA unsupported Wild Intuition
  c04008c8e9db5d3c3a7c595e EFA unsupported Primal Connection
  42d7c72f26cc26c5159b8a00 EFA unsupported Monstrous Connections
  eec7fd756e72b6adbb6da776 EFA unsupported Spells of the Mark
45ddd07bd05ad7cc50a70633 EFA partial Mark of Healing
  d1f20dc4f0b34d0d42ad7f24 EFA unsupported Medical Intuition
  649b8ce07942a11fcc3b2ee2 EFA unsupported Healing Touch
  89a0fe99bc93fdce2de853b7 EFA unsupported Spells of the Mark
66eae2213eaff3bd21f0cbbc EFA partial Mark of Hospitality
  2df3ac65e8c2276f7b01a294 EFA unsupported Ever Hospitable
  c68dc8cb4d3a924523c4b1ce EFA unsupported Innkeeper's Magic
  3f54520265ccc405ba089a78 EFA unsupported Spells of the Mark
6159885fe770c1172e2e3eab EFA partial Mark of Making
  94fa91ff38a05890e3431c3b EFA unsupported Artisan's Intuition
  6b3f22b6b47803b276280948 EFA unsupported Spellsmith
  5a97abf85b6557873459db75 EFA unsupported Spells of the Mark
9ab82523b48c2037e224ccdf EFA partial Mark of Passage
  72d36bbbe4d727f50ae02456 EFA unsupported Courier's Speed
  521c85244fb296a21d9c18af EFA unsupported Intuitive Motion
  17d3c0e8f880da72e4b58ce5 EFA unsupported Magical Passage
  bdf3e8786f16ec872a9cacf6 EFA unsupported Spells of the Mark
c68d15f59492695f33ac84ee EFA partial Mark of Scribing
  058c518b892c76703478e35b EFA unsupported Gifted Scribe
  02756f5626e438ebced0df06 EFA unsupported Scribe's Insight
  e635688b009cfae37bfbe09d EFA unsupported Spells of the Mark
6858f4091d0b5ebaae6fffa3 EFA partial Mark of Sentinel
  125e1321c46b952e59e1efd9 EFA unsupported Sentinel's Intuition
  fab51721441ba66bc107a1da EFA unsupported Guardian's Shield
  5c738e702b116c1493176a6b EFA unsupported Vigilant Guardian
  20da5ba0b9b0d065c1792883 EFA unsupported Spells of the Mark
d3547f4ea10deaad61a5482f EFA partial Mark of Shadow
  4fba69a5d6b75c1cda90f361 EFA unsupported Cunning Intuition
  d767e1d178a38bba40c84319 EFA unsupported Shape Shadows
  fcb93c77356a7398e7df96ea EFA unsupported Spells of the Mark
ccb3749df2ed05a41adf3062 EFA partial Mark of Storm
  67880ea30ce76f8dc21da1ce EFA unsupported Windwright's Intuition
  69959754a9f1b97c8a8cbd01 EFA unsupported Storm's Boon
  269a7181cb8dca22cbe111c3 EFA unsupported Storm Magic
  7abcba93d3e2c9e00bf98b1d EFA unsupported Spells of the Mark
607f63a867b87bdfa0dd43c5 EFA partial Mark of Warding
  1202d962be992f6d5d6cddd5 EFA unsupported Warder's Intuition
  24afc9c5914a0f30c2c40407 EFA unsupported Wards and Seals
  c4d671cb87caff619abc2095 EFA unsupported Spells of the Mark
94a2415f851c80c84c51a1c8 PHB unsupported Martial Adept
38c42079275f2275a3c5a7f0 XPHB partial Martial Weapon Training
  66034e16fbdb8b1dd3829f51 XPHB unsupported Weapon Proficiency
3a6aceeeb62155cc9fc2fa56 PHB partial Medium Armor Master
690404ff74e5a125a677d933 XPHB partial Medium Armor Master
  6420bc371aa312d734ff5587 XPHB unsupported Dexterous Wearer
ee29dfef00a4ded97e247a5a TCE unsupported Metamagic Adept
7170090b3948157d5b585a17 PHB unsupported Mobile
420ed4cc3fa8db721fba6a6a PHB partial Moderately Armored
25e62022b5ed6649370a43e1 XPHB partial Moderately Armored
  f0f78451430e5955c4cecba1 XPHB unsupported Armor Training
9e2ff5a9bc37d6a9cd3daaf8 PHB unsupported Mounted Combatant
325cb4a79771f252bf6d7846 XPHB partial Mounted Combatant
  664145e5e1c74fc7be5c58dc XPHB unsupported Mounted Strike
  82902a2a49b8e20d86624d67 XPHB unsupported Leap Aside
  cf468d54f1fc58dbef823279 XPHB unsupported Veer
670317cba747f38e684dbf08 XPHB partial Musician
  747c58b649f5e3fd7ca68854 XPHB unsupported Instrument Training
  7d487d9b9972cc4fefaf30e6 XPHB unsupported Encouraging Song
e8050d4ddfd68505e6c19d4c FRHoF partial Mythal Touched
  5aaae068dfb249783e232688 FRHoF unsupported Mythal Ward
fe42278c953ee595dd8dcf74 PHB partial Observant
033b0128600571e0891673c6 XPHB partial Observant
  f027629d8a4c9a64f03ac7e1 XPHB unsupported Keen Observer
  753422cddd79368333104b3c XPHB unsupported Quick Search
05ec8a53afa2e381607ade5b XGE partial Orcish Fury
1d39b2d7b90147caac8071f5 FRHoF partial Order's Resilience
  32fbe64755cf26350465f3e9 FRHoF unsupported Resurge
  0b593ea692329fe411b4eb78 FRHoF unsupported Stronger Together
e9a599269e4390195b12003a SatO partial Outlands Envoy
  58d345f11724228903cc272a SatO unsupported Crossroads Emissary
f22422b5363580c2ce901a89 TCE partial Piercer
4a9c5c681c8f1f35f9a336e9 XPHB partial Piercer
  d46acf466581ef1e5bfb4b56 XPHB unsupported Puncture
  cc9dacae5e4ff63b42eac7a1 XPHB unsupported Enhanced Critical
f845c4a757bece31ac4d2cd1 SatO unsupported Planar Wanderer
  d0b4e34f843b6197b977b24b SatO unsupported Planar Adaptation
  c26c7f4a3d8fe2a97bb6cb7c SatO unsupported Portal Cracker
  8ab5d926f8f99ebdbef474d0 SatO unsupported Portal Sense
021ec8f18e23e7bde4e4ea8b TCE partial Poisoner
ed4f69e3fdc81fa58cb34332 XPHB partial Poisoner
  366ca4ced8500ae8f9dac53b XPHB unsupported Potent Poison
  8f5a13b75ad1eff53c3b6c5e XPHB unsupported Brew Poison
0bcd257969ebb9dd4a940b7f PHB unsupported Polearm Master
3ca7146fa2c4b9e363fb126e XPHB partial Polearm Master
  8e5e78c62a84ed183252ba0b XPHB unsupported Pole Strike
  3f5ab7a7e99b9ff0eecaf200 XPHB unsupported Reactive Strike
21f673226cc610b2057ddf35 EFA partial Potent Dragonmark
  e63dc3cfca2ede62227fa024 EFA unsupported Dragonmark Preparation
  96769f5e8128b21308db20ba EFA unsupported Dragonmark Spellcasting
e7072556a7e0579878896b94 XGE partial Prodigy
c0f1c26bc7aea7c010c55b9b XPHB unsupported Protection
99a0f563c98b0b296bd7d89d FRHoF partial Purple Dragon Commandant
  39c17058e0db74706dfb33ba FRHoF unsupported Encourage Ally
  bbe1b9aa125f580ff66b3604 FRHoF unsupported Last Stand
1950085677507a9eaf7ce0f6 FRHoF partial Purple Dragon Rook
  bbe6a25b078e18d1216bd6b6 FRHoF unsupported Entreat
  234223f6a6d40987273de9c2 FRHoF unsupported Rallying Cry
1d6e8cb4d1044f7676f7fbdb ABH partial Putrefy
  91163b78510b5fc6fd22e250 ABH unsupported Necrosis
d4a876f7fb600f3ebbc73849 PSK partial Quicksmithing
  865d77ccb893eee4e2838f05 PSK unsupported Clockwork Toy
  f8a69bb11a76a1f5e0237912 PSK unsupported Fire Starter
  0b42575048655d4ed78d6f97 PSK unsupported Music Box
6e3585f9176bd807b0c5ae18 ABH partial Rebuke
  5bbedd85b3d80063822b64cf ABH unsupported Radiant Strike
b5c5b22bd21c50dcb9e5d151 PHB partial Resilient
5a998e86c4be69934e17961f XPHB partial Resilient
  27b39b1178813bac5167d262 XPHB unsupported Saving Throw Proficiency
487c5973442516de1d1edb7e ERLW partial Revenant Blade
dd005c6075f658f8b36d9622 SatO partial Righteous Heritor
  8e50a643a2526ea6a20de537 SatO unsupported Soothe Pain
408307dce8ff060c05c253fc PHB partial Ritual Caster
1a717500b12b3f382c0b9fa5 XPHB partial Ritual Caster
  e5239e9d79464f114760b6ae XPHB unsupported Ritual Spells
  eec48aa9e09a99f8aa136399 XPHB unsupported Quick Ritual
34234e18e56effb774475b40 BGG partial Rune Shaper
  415633c54bf151d8ec39c7c7 BGG unsupported Comprehend Languages
  5523bf14b689de1bfd8156d7 BGG unsupported Rune Magic
96e8cff33ef8888229743249 PHB unsupported Savage Attacker
a1f41f6164fd59903b717991 XPHB unsupported Savage Attacker
38ad23b36c74909de0f306f9 SatO partial Scion of the Outer Planes
f60fa8992c256517be629c53 XGE partial Second Chance
598a02eb105a09f2b0275d93 PHB unsupported Sentinel
977bd91a8eb258b8af63770c XPHB partial Sentinel
  d8386d73e3a716c9ae5a79fb XPHB unsupported Guardian
  ae60d6501eeb1e640990da05 XPHB unsupported Halt
3870c00a02a5c684788de047 PSK partial Servo Crafting
e7ce227800ec2084d83fbfa9 TCE partial Shadow Touched
233243ca0a40734ce6088389 XPHB partial Shadow-Touched
  7a79b25984ff9ec1649ed825 XPHB unsupported Shadow Magic
286536bbc91eec2bd4d54516 LFL partial Shadowmoor Hexer
  5b8a9b78cb3243f3f396a042 LFL unsupported Hex
  aae0bd5ae2dc68ae4cc0d583 LFL unsupported Curse Magic
7b3da5dc140248336be17e24 PHB unsupported Sharpshooter
eebd7a6e4ae4fdfad56f241b XPHB partial Sharpshooter
  1b6c8255c6eb46a097d10f48 XPHB unsupported Bypass Cover
  1a11b6f9ef358372720afc1d XPHB unsupported Firing in Melee
  fc3ef5e31cae77ed3b65d859 XPHB unsupported Long Shots
553f1ddc4b954d2be7767733 PHB situational Shield Master
c090e9dfea5128b37ef60eaa XPHB situational Shield Master
  d0b1aa4ad31ab974e8c60d83 XPHB unsupported Shield Bash
  1d3eaedfaad181aa2c142bd0 XPHB unsupported Interpose Shield
02b0a9710f7c6ae2079cf5d9 TCE partial Skill Expert
675276667cac76121b19a971 XPHB partial Skill Expert
  274bb8295d70911b59258d72 XPHB unsupported Skill Proficiency
  f74fc17459a7ac0714413de5 XPHB partial Expertise
8428615a96c34ae17cc5ca51 PHB partial Skilled
94fd3c3e0f028bbb17e9bd96 XPHB partial Skilled
  23125bc02f17f54df6081a10 XPHB unsupported Repeatable
4367935acbfebc7ae836507a PHB unsupported Skulker
04f79921a45ca15b44061d58 XPHB partial Skulker
  b0da5aaa9b242ad3ed118cec XPHB unsupported Blindsight
  bc3db2844edc318d78fbd927 XPHB unsupported Fog of War
  4084698828da26a950f85c14 XPHB unsupported Sniper
d853f139d66ffe1bbabf0226 TCE partial Slasher
02a3f52de4740f0d7fea02b0 XPHB partial Slasher
  12675f9e942c19fa5c0f61a3 XPHB unsupported Hamstring
  2b7b27ef60d64ac15744a304 XPHB unsupported Enhanced Critical
098201e9ef9048c6c40045b4 BGG partial Soul of the Storm Giant
  e673065ce7d89a15706f939b BGG unsupported Maelstrom Aura
495544b3d547504e8c7791f6 XPHB partial Speedy
  53f8a78d438d95cfad5df12a XPHB unsupported Speed Increase
  46b688d77b1f20e6a9a83891 XPHB unsupported Dash over Difficult Terrain
  bf61719254a91fcb319961c8 XPHB unsupported Agile Movement
c2773882b2352815e7f2ba99 PHB partial Spell Sniper
ab0974ada1b552f4320d30c6 XPHB partial Spell Sniper
  26dd5821e9e0e4238b716906 XPHB unsupported Bypass Cover
  d2b86816b571fd747ae30ce2 XPHB unsupported Casting in Melee
  7746b37794c9fc61614671b9 XPHB unsupported Increased Range
20b9b3fd14396b7f496a8f23 FRHoF partial Spellfire Adept
  b827af050323c087639dc76d FRHoF unsupported Fueled Spellfire
  a4fcbf1c154a51c34b54ed62 FRHoF unsupported Searing Spellfire
bda40cfbb9fd743ec64c661b FRHoF partial Spellfire Spark
  df56702ffbfa27a0aec525ee FRHoF unsupported Magic Absorption
  7b4ef54b33a37aec06df8338 FRHoF unsupported Spellfire Flame
6be26ed82b8087058fbdac7d XGE partial Squat Nimbleness
c0a2878c6318620449fa2e12 DSotDQ unsupported Squire of Solamnia
  a9f760f2a15c0c81c0da4644 DSotDQ unsupported Mount Up
  7cfb0650593b01014f37c179 DSotDQ unsupported Precise Strike
  59b2eeef981aeb05796c5d9b DSotDQ unsupported Membership in Knightly Orders
f463f51963e309f8d871984b FRHoF partial Street Justice
  5e86d4d7374774f3fe8ae00c FRHoF unsupported Headlock
  6305a39b2ce6ad14fbded19a FRHoF unsupported Sturdy Knot
  6b8f4c7969852694f2325efe FRHoF unsupported Tough Talk
2c35c0c77d7365ef8c12ad3c BGG unsupported Strike of the Giants
  3ed6e40c05670817f4745942 BGG unsupported Cloud Strike
  e5096da31e5678c380ad8755 BGG unsupported Fire Strike
  c093c93b5e2c8073aac77213 BGG unsupported Frost Strike
  cf58f267d44edc2a81ef5606 BGG unsupported Hill Strike
  fc66b7e23bd32d5479281e77 BGG unsupported Stone Strike
  37955b3ee75b0c5ea3251557 BGG unsupported Storm Strike
6caca86754df2108aa558fa4 BGG unsupported Strike of the Giants; Cloud
  1ae5ac3c04c463ed20dffd06 BGG unsupported Cloud Strike
  42d183ab9a050d4a2a4b644e BGG unsupported Fire Strike
  eb793a8f958d2b60e6b041d7 BGG unsupported Frost Strike
  1b8e3b8b25a6076e484a1355 BGG unsupported Hill Strike
  e863d78cde98725e9c9bf371 BGG unsupported Stone Strike
  d9053f95ef0894bb77c77df7 BGG unsupported Storm Strike
90d2987bf3167d3a08783315 BGG unsupported Strike of the Giants; Fire
  e4931158fc8e0c0d689945f7 BGG unsupported Cloud Strike
  0a8d23833031a5731c1e4596 BGG unsupported Fire Strike
  7896a98751cebf3e407289b8 BGG unsupported Frost Strike
  2332460413b6f745d6f16db8 BGG unsupported Hill Strike
  0d91d7eafe40e8b6bafcf913 BGG unsupported Stone Strike
  a1f33840764513bf3be9f969 BGG unsupported Storm Strike
fa37d6b684246a495d4fcb6d BGG unsupported Strike of the Giants; Frost
  d55ddd9cc672d18499c51e6a BGG unsupported Cloud Strike
  730e98f482f16c46a9b1a6a8 BGG unsupported Fire Strike
  598a6d47c82f0dff261fe01d BGG unsupported Frost Strike
  73947679ccb98b3e37e59c3a BGG unsupported Hill Strike
  ed1263f8a7aa3aba99d2b8b7 BGG unsupported Stone Strike
  61add98f444fdd28123148cc BGG unsupported Storm Strike
55a092f0f79eb740b152f02a BGG unsupported Strike of the Giants; Hill
  df65abf620afe0fa952633bc BGG unsupported Cloud Strike
  e00e09e80a77e56b3c6e1109 BGG unsupported Fire Strike
  af425b4951c67d6565101c51 BGG unsupported Frost Strike
  c533786bf3fb5e7c10885881 BGG unsupported Hill Strike
  d766ac171bfbd9305279da69 BGG unsupported Stone Strike
  755858d1012450d5368a6bc4 BGG unsupported Storm Strike
fcd57d53704f5d0717ee1d21 BGG unsupported Strike of the Giants; Stone
  0401b55fd9561b499964556a BGG unsupported Cloud Strike
  19967632c97bc42f9271bf53 BGG unsupported Fire Strike
  90b5f7092114e51c0344ea24 BGG unsupported Frost Strike
  a4c9fd38f0b6ca983c1f4d3b BGG unsupported Hill Strike
  410c24cebb9ff000e1ddb69b BGG unsupported Stone Strike
  0fd3a27b24ddc706f248eb0c BGG unsupported Storm Strike
559b34c325888e033a8d0e81 BGG unsupported Strike of the Giants; Storm
  6ed60771a0017acbbaf7fcdb BGG unsupported Cloud Strike
  182feb9fc555bb232ce80059 BGG unsupported Fire Strike
  64a80b90263ea4b668dcfd5d BGG unsupported Frost Strike
  f88bff0d60c4db80edf7de9c BGG unsupported Hill Strike
  caf704cecefa5f1fa98464d8 BGG unsupported Stone Strike
  1dcd3f856c621cfe9aa1a61d BGG unsupported Storm Strike
baa1f9be76d9a26b13ca3a52 SCC partial Strixhaven Initiate
f6a535b0ab7f3f369b23b4ef SCC partial Strixhaven Mascot
3f2a2619f5e137f59ddb1d7c MTF partial Svirfneblin Magic
ea37e4b150f695cd5b42a14e PHB partial Tavern Brawler
8a98b8ac764855e6a33d37e2 XPHB unsupported Tavern Brawler
  9719c7b9fdd3807cf78116fc XPHB unsupported Enhanced Unarmed Strike
  e049111efd7dae9c6e1792e9 XPHB unsupported Damage Rerolls
  93f4138a40840d2d21a3f82d XPHB unsupported Improvised Weaponry
  43d07769ce3545f71e11be6a XPHB unsupported Push
0648942e28281bab99360407 TCE partial Telekinetic
abc3e92a5cfdf8a51f962049 XPHB partial Telekinetic
  7cad328cc6e372383fa9ba52 XPHB unsupported Minor Telekinesis
  7d5164d4e4eeb8e871f9dd5b XPHB unsupported Telekinetic Shove
a420b2fd3c990205f35f0d83 TCE partial Telepathic
94ab04dd62e029a91c3129fc XPHB partial Telepathic
  b2a1d882c0dc17e236d7e437 XPHB unsupported Telepathic Utterance
  875ed68ac6abac3bd44f5e7b XPHB unsupported Detect Thoughts
cf7dc0edb3ea56612a95d3f7 XPHB unsupported Thrown Weapon Fighting
be3554937028e2dc0a0d9a91 ABH unsupported Tireless Reveler
63d786d9373ebc43d3f242c6 ABH partial Treacherous Allure
  b30551aca333f82486d020a6 ABH unsupported Enchanting Presence
  359b71de08540ed10f441f1a ABH unsupported Inevitable Betrayal
bfaaadbceb6c410a35da0b1a XPHB unsupported Two-Weapon Fighting
96aa8dfb72bc142b72c5802e FRHoF unsupported Tyro of the Gauntlet
  beec316f6c0be6c414d6c49d FRHoF unsupported Stand as One
  0852494cd39f8672c909aa8d FRHoF unsupported Vigilant
0c402dc012f857093f9366f5 XPHB unsupported Unarmed Fighting
d54f67a560bc1491e7106a6e ABH unsupported Vampire Hunter
  3e6d778f392229cf2018dc84 ABH unsupported Adroit Escape
  200979f4fefd0162f9c0eec2 ABH unsupported Vitality Ward
4179f79c9c7bd5b5d439ed7e ABH partial Vampire Touched
  67bd3e29c5a46202a4da19c8 ABH unsupported Vampire Magic
4d04033cba19c4a7b288099a ABH unsupported Vampire's Plaything
  8f37de800fbff05b0a83a795 ABH unsupported Decanting
  20fc722a73a353edf0074c2f ABH unsupported Timely Retreat
  baa3aef5784a33e6744444b6 ABH unsupported Vampiric Connection
2f95379b8018bafc9cc6fdea PSX unsupported Vampiric Exultation
9066f4a4eea5013b29bb0926 BGG partial Vigor of the Hill Giant
  28604bc66fc42e64b24e9460 BGG unsupported Bulwark
  624a0acd52aec0fca6e10bf8 BGG unsupported Iron Stomach
2fd4f0c4382bd7fc8945fb54 PHB situational War Caster
f91d248913ab61433757a4e6 XPHB situational War Caster
  abd41e51b0336a71d176649d XPHB unsupported Concentration
  3093746517c960cb39b5bb6c XPHB unsupported Reactive Spell
  e4148155a6a34a7906929d6d XPHB unsupported Somatic Components
c93611c3b17c2cfeef1eeb44 PHB partial Weapon Master
b3613e37b2b221b3f8b9d9bb XPHB partial Weapon Master
  d09a8e0d7b3a9c5febdafa18 XPHB unsupported Mastery Property
fc0281b24d99d79eb8d329f2 XGE partial Wood Elf Magic
937bbe3a17a42e3e73990cbf FRHoF unsupported Zhentarim Ruffian
  ffc59a21fb87781a12e32b56 FRHoF unsupported Exploit Opening
  07e76a66ed07a01b2eb95ff6 FRHoF unsupported Family First
6e20528fce2171a987f65db9 FRHoF partial Zhentarim Tactics
  d17b033aa00d6d2b796618d0 FRHoF unsupported Retaliate
  64a9c9e2567e72ded5d68cb3 FRHoF unsupported Versatile Merc
~~~~

### optionalFeatures

~~~~text
78db98db016b1a3ea7adbf6b PHB unsupported Agonizing Blast
8a1cc647342aa5a7716171b0 XPHB unsupported Agonizing Blast
  4e7a0e2f19f591d0ae8a1461 XPHB unsupported Repeatable
74a7342b2ac3b9540fafabcf TCE partial Ambush
1ae942c041a1f880d40bf952 XPHB partial Ambush
190895039b96d2378e2e37f8 TCE unsupported Arcane Propulsion Armor
169406056812779e543d1dc1 PHB unsupported Archery
036ad1dc98ce42ccbd89c2bf TCE unsupported Armor of Magical Strength
d8eb58b172fe3108c578aa9e PHB situational Armor of Shadows
468fe0636daaf81dd7c25b96 XPHB situational Armor of Shadows
7c5d38c5c9eeb9e44b848a8a PHB partial Ascendant Step
639594e0b79200a40218fb9a XPHB partial Ascendant Step
517495ba14fb317e0187f47f XGE unsupported Aspect of the Moon
7e17823caa26207f33797753 TCE partial Bait and Switch
dcd05bd0178afb34f8a4e122 XPHB partial Bait and Switch
e55ff649df303bed756b0b16 XGE partial Banishing Arrow
b11edb7d8dc652995206033b PHB partial Beast Speech
b8ed6d9ffafbc17d745722b4 XGE partial Beguiling Arrow
710ad813f2ca649b4c65d7bd PHB partial Beguiling Influence
40b240f580a1b458dfece90a PHB partial Bewitching Whispers
85d232ec7c254eb304b98422 TCE partial Blessed Warrior
e274f01aee0d8a8d48da3766 TCE unsupported Blind Fighting
5b1734ccc7835103df371934 TCE unsupported Bond of the Talisman
a4775077950e66069994ff3f PHB partial Book of Ancient Secrets
67a59f81eacecf04c28b93c9 TCE unsupported Boots of the Winding Path
abd40700f3aa2f4ac1e2adfa TCE partial Brace
61fb4329c08b109c79e4d8ab PHB partial Breath of Winter
5ff221fdc638fb8f191fabcb XGE partial Bursting Arrow
efd40b039cb1546b777510fc PHB partial Careful Spell
19555e797b5766df96e997ac XPHB partial Careful Spell
d65e5ab0fa04e30e58c2f4f1 EFA unsupported Celebrated in House
4487e22b053d54c6de9e6b42 PHB partial Chains of Carceri
e21445e7b84fef2adfe0fffe PHB partial Clench of the North Wind
577356889fd8c5ae61c041b9 XGE unsupported Cloak of Flies
246172a83d2219df4734e24e TCE unsupported Cloud Rune
ee29b4ce1f21c9aa5d1a6287 PHB partial Commander's Strike
c4ded1d71ecb436e7025d817 XPHB partial Commander's Strike
0719a48bf9f34ada582c2555 TCE partial Commanding Presence
c1903a75950808b630b412df XPHB partial Commanding Presence
9fd0002daa52ffad5dbd38cb PHB partial Defense
cfce4f4b7b914d72a9b1b21c PHB unsupported Devil's Sight
1c8947d070017e003c7c63d0 XPHB unsupported Devil's Sight
5d3eae0f20b39da9f139ecb7 XPHB unsupported Devouring Blade
e9982e83fa22b2b5d102b772 PHB partial Disarming Attack
415453ffc227188a36719195 XPHB partial Disarming Attack
b5baecba3d7322a655b9a7a0 PHB partial Distant Spell
a52d18ae69077a82fbf4a0ac XPHB partial Distant Spell
3d54c9807acd69ffe345dd6c PHB partial Distracting Strike
879c20a30f547727d58190e0 XPHB partial Distracting Strike
753f6e3c732c61c2d91ed32c PHB partial Dreadful Word
8d515e35c52fc0743cb0ac83 TCE partial Druidic Warrior
74aa4031b48cf6a05564be4a PHB unsupported Dueling
6c8dea2e1978f14379840382 TCE situational Eldritch Mind
3f10186d76e0c79e278ae932 XPHB situational Eldritch Mind
73faa96cdc12a8ff3abe2066 PHB partial Eldritch Sight
c791166fb536867798b1e7a3 XGE unsupported Eldritch Smite
598b6550805bf49abfe23807 XPHB unsupported Eldritch Smite
988cf38afca0c5b540d923d1 PHB unsupported Eldritch Spear
17835c5b97b9cedd6e403764 XPHB unsupported Eldritch Spear
  f26acae90516eb1a76fc8abb XPHB unsupported Repeatable
4e0f526a1e26b42f6e18b386 PHB unsupported Elemental Attunement
8c9b6fb4407e79cca40ed6c4 PHB partial Empowered Spell
517cb4adf4ac38dd5e05bfd3 XPHB partial Empowered Spell
455082ba0c50d754a2013b71 XGE partial Enfeebling Arrow
50d2f599b3ae6820c278f7bc TCE unsupported Enhanced Arcane Focus
be8738817d5f4ccce3f85479 TCE unsupported Enhanced Defense
a399ade43c66f603ff414a40 TCE unsupported Enhanced Weapon
bfc69c9307c191f2ac64ac97 PHB partial Eternal Mountain Defense
7a31cb56ebda1cf6cfef0ab6 PHB partial Evasive Footwork
2dad793d6577a026f7ef86cd XPHB partial Evasive Footwork
d959a98892c45052ba02ce56 PHB partial Extended Spell
126ce24a1dcb6f6cda5552c5 XPHB partial Extended Spell
6d84093edd2bb22bdfd2b0f3 PHB unsupported Eyes of the Rune Keeper
eb78d089157e6bf254611eaa PHB unsupported Fangs of the Fire Snake
7a6dc0279a083cf1c3a5098c TCE partial Far Scribe
0a6ade5c4ce5159e66b8e960 EFA unsupported Favored in House
5b93eac5b2d9886a68839383 PHB partial Feinting Attack
d1706058ef024fb9ee9ebf10 XPHB partial Feinting Attack
ee5c8e6f5a51947f67931317 PHB partial Fiendish Vigor
a39b000e4d93635fdbe19747 XPHB partial Fiendish Vigor
f25f9b0827539e3b18c0c98f TCE unsupported Fire Rune
b163f08de0a913a5bacb501c PHB partial Fist of Four Thunders
3490d00a0b58120dc7557b7f PHB partial Flames of the Phoenix
d9d35f965633d0fec6b78a93 TCE unsupported Frost Rune
19b26f612eaccd36e91ffb7e PHB unsupported Gaze of Two Minds
5d676d5bcd34168c82236e3f XPHB unsupported Gaze of Two Minds
f3bf429fbbdcb799415b992b XGE unsupported Ghostly Gaze
c6a25c94887e40e8467646ff XGE situational Gift of the Depths
f2b4bef5b626eb6af00c1946 XPHB situational Gift of the Depths
9dc9acaa9cdbef8e6bba821d XGE unsupported Gift of the Ever-Living Ones
5ec1febb342fb3e6ee9a599e TCE unsupported Gift of the Protectors
0b0698375d5f259f4e9124fa XPHB unsupported Gift of the Protectors
5f725f4b7c5bc84c2ffe7647 PHB partial Goading Attack
490558bcb5609791a505bb6f XPHB partial Goading Attack
3c9f7629cf81640ced85f1bc PHB partial Gong of the Summit
6ea41368ed631596c0a6c154 TCE partial Grappling Strike
6f7141859343e09c81205b45 XGE unsupported Grasp of Hadar
cb494fa6fc715c66f2194f5f XGE partial Grasping Arrow
280c058abab729ea57ee6b97 PHB unsupported Great Weapon Fighting
6b11d802a43904dd13252560 PHB partial Heightened Spell
a33573d5e61592360fe58404 XPHB partial Heightened Spell
781e3103f24706c0f9ca5f0e TCE unsupported Helm of Awareness
cab774d06190625157d8741f TCE unsupported Hill Rune
8f15143d88e330a4ba34e468 TCE unsupported Homunculus Servant
928f55f9d34c6161f9ecb64a XGE unsupported Improved Pact Weapon
0580ccd0dc0be1dd5a7c625d TCE unsupported Interception
1afbabbf9ad2ef04abc1ec27 TCE unsupported Investment of the Chain Master
f7052d92df9b15b86473e239 XPHB unsupported Investment of the Chain Master
  5bb4fa4c7c35eea9ffdc9c8a XPHB unsupported Aerial or Aquatic
  5c3518dfb0a1efd52f20f56b XPHB unsupported Quick Attack
  3d1e492dd657d8fc5f766304 XPHB unsupported Necrotic or Radiant Damage
  27737d906a543948d0621d08 XPHB unsupported Your Save DC
  233534ca4c128b05d5e311ff XPHB situational Resistance
18e35f08fd5c72a9ff93a2c8 XGE unsupported Lance of Lethargy
69af9342c8c1ea4bc02d7c9a XPHB unsupported Lessons of the First Ones
  4fa37cedfdc39acb6c2483d2 XPHB unsupported Repeatable
3d4c760c18cbee83ba3d297d PHB unsupported Lifedrinker
666fa55f4e83b90de7abc9b4 XPHB unsupported Lifedrinker
edc64978cf09736de421d817 PHB partial Lunging Attack
1d3e4bda1b3dcffce7f0291f XPHB partial Lunging Attack
15ffe359c5c089b1591e3145 XGE unsupported Maddening Hex
2000ef691fd0950e63880b12 PHB partial Maneuvering Attack
fc9f38ebbc415ada267c8323 XPHB partial Maneuvering Attack
2c376f1a21be7953c164cd38 PHB partial Mask of Many Faces
bd7b1e1066d97d46deede842 XPHB partial Mask of Many Faces
6a10ba69e7dd83e62e4e0d11 PHB partial Master of Myriad Forms
b5552cd5ff4f886b00e0d6ff XPHB partial Master of Myriad Forms
91e2f1887dce17944c520ae6 PHB partial Menacing Attack
d5b1e3c445574a3f27b7a1c8 XPHB partial Menacing Attack
05fec0e2605da0405b6b1b09 TCE unsupported Mind Sharpener
1535215d9d8481b04837ddc5 PHB partial Minions of Chaos
1dd17642f5a2509f4ebb3893 PHB partial Mire the Mind
4b7a40ae227b3734e93a67f3 PHB partial Mist Stance
fbe5af828dfbfec50f5b8ffc PHB partial Misty Visions
74683ed0156947dac4532816 XPHB partial Misty Visions
d230ce44f1ee47bca8760115 PHB unsupported One with Shadows
376efd46eb84b7caed284cdc XPHB partial One with Shadows
fbd04f5b4d61dfbb63b4a034 PHB partial Otherworldly Leap
5c3407a750171afc3a86bf22 XPHB partial Otherworldly Leap
d9dd5ad695a5a1241a4091c7 PHB unsupported Pact of the Blade
bc702c48acc7b93bd238f5ce XPHB unsupported Pact of the Blade
077d161b73caf8f748560dfa PHB partial Pact of the Chain
fc2be38795573cc11e416e22 XPHB partial Pact of the Chain
1a49bf3544777b3854c970e2 TCE unsupported Pact of the Talisman
fee2ae0bf4d360f388b1b9e8 PHB partial Pact of the Tome
d9502c4f746e679c8262efe3 XPHB partial Pact of the Tome
  a5f9e9ee3f301d2cbe461c83 XPHB unsupported Cantrips and Rituals
  f336d7cc3d2eb463e883891a XPHB unsupported Spellcasting Focus
b61bd8b436710e5b1e66adea PHB partial Parry
8f6c8a531dcc45bfce79aa38 XPHB partial Parry
e98caf9466a46944835f2ad3 XGE partial Piercing Arrow
1e8e1b47efd65f77e823b705 PHB partial Precision Attack
53e08974d2c7c8ca7932e125 XPHB partial Precision Attack
8fe5d4325684603042208f88 EFA unsupported Preeminent in House
d10063c7ff04dd15dfd48bb9 PHB unsupported Protection
c92752850f8e6416f6170ee5 TCE unsupported Protection of the Talisman
ca406483f5cd2eeeb8886539 PHB partial Pushing Attack
6df6c1861285d1861ed63132 XPHB partial Pushing Attack
c25162166c1d9175d94fbdc7 TCE partial Quick Toss
e6b06f416c9c77c0338cd641 PHB partial Quickened Spell
d9b1137ef0d96c9ff51d0ef1 XPHB partial Quickened Spell
da37ea8dd77e9a024cbe5527 TCE unsupported Radiant Weapon
0dd91bf90c9dae084403924a PHB partial Rally
bd925c89c19019ef6a742440 XPHB partial Rally
246aacf578c16cb8bd95b110 TCE unsupported Rebuke of the Talisman
b0f1b1a00a9a1781ebf84c27 EFA unsupported Recognized in House
824b945de77d98f251847b8c XGE unsupported Relentless Hex
ea1020a9dbd26884d2057a75 TCE unsupported Repeating Shot
653cf6d04cd26cc8b6f2ee6a PHB unsupported Repelling Blast
9b99994a19bff503edf08b1c XPHB unsupported Repelling Blast
  7917dacb40d331258c0b547e XPHB unsupported Repeatable
fdd92357dbcbc5140e02b71f TCE unsupported Replicate Magic Item
1c903ffb80f11ed2ddd32e09 TCE unsupported Repulsion Shield
c65dba502a854e59d75f228b TCE unsupported Resistant Armor
479b288a5019d5717d740d1b TCE unsupported Returning Weapon
9089a35f2a1b4540758d8ffa PHB partial Ride the Wind
0eee8165ebce233c1c6c583c PHB partial Riposte
8b08a4c4e2c442c4fbc4e908 XPHB partial Riposte
14cd0945ad3efac657ed47ff PHB partial River of Hungry Flame
92148ffa85d2240859f15aa8 PHB partial Rush of the Gale Spirits
a4a7432fc60c7136bd7d37ca PHB partial Sculptor of Flesh
8549918afc3e9cc16a1c9f81 XGE partial Seeking Arrow
e64680be094ed87d6840fbdf TCE partial Seeking Spell
acea898d4f0525072ef7a291 XPHB partial Seeking Spell
a99d79064f2fecc21fca2d08 XGE partial Shadow Arrow
7a49d18ced10707d857fe08a PHB unsupported Shape the Flowing River
ee8cb268c1cb065479b6cf79 XGE partial Shroud of Shadow
cb1088096ab0bfbc1cfcbf97 PHB partial Sign of Ill Omen
b0d5dcddee245a8a4b4c9fb6 TCE unsupported Spell-Refueling Ring
f25f6917291bab15996cfbce TCE unsupported Stone Rune
3e9f29758eb9beb90b58b441 TCE unsupported Storm Rune
ebba825354ad2479fd81808f PHB partial Subtle Spell
7c2437727f2bbac3ff7508c9 XPHB partial Subtle Spell
74cf713c030bdfa955f083d1 TCE unsupported Superior Technique
a45fe90f637bbcf8326da882 PHB partial Sweeping Attack
6378252c87209c5ee4e3942d XPHB partial Sweeping Attack
3b4a881fbd248589134dd34d PHB partial Sweeping Cinder Strike
a620140ef5b9182f59a6f8ee TCE partial Tactical Assessment
fdb9da7c22bb76b1be9f98a9 XPHB partial Tactical Assessment
067bc7240dcf059aa9d91fc5 PHB partial Thief of Five Fates
ea8fc7cd3ccfc2becec3e429 PHB unsupported Thirsting Blade
debeffdcdca78365ab4b7a7e XPHB unsupported Thirsting Blade
540bcf2afa33d966dc9b7c17 TCE unsupported Thrown Weapon Fighting
7bc2529e4c2a625e294946b4 XGE unsupported Tomb of Levistus
3f3c6267c89e760807473507 TCE partial Transmuted Spell
8b63523dc0b4d5904070732c XPHB partial Transmuted Spell
74bbc5859f9c829bea70474b XGE partial Trickster's Escape
301b99b43a1f9afa8328c30c PHB partial Trip Attack
7321d0467a01c0fc1687aabf XPHB partial Trip Attack
bfbfc735decdbee5cbb1b233 PHB partial Twinned Spell
c180b969f2f17556dc159707 XPHB partial Twinned Spell
fc8aa3858a04563036e30ff4 PHB unsupported Two-Weapon Fighting
7631650c79a2e22b78b11d3d TCE unsupported Unarmed Fighting
6f46f14e6469170c4ad5dbaf PHB unsupported Unbroken Air
59aeda717fc93c6b0269954c TCE partial Undying Servitude
13fc07d2972c1ec54193c9f0 PHB partial Visions of Distant Realms
0906ac3258f7e95c84e2f57c XPHB partial Visions of Distant Realms
c0371a9979c7c847f2c39046 PHB unsupported Voice of the Chain Master
c936cb0ed6b0708a1dc00ca2 PHB unsupported Water Whip
5ef5adaa974310e4f35f2c82 PHB partial Wave of Rolling Earth
d88f149caaa6879080129a5c PHB partial Whispers of the Grave
2f105e192c90afd37945ccb2 XPHB partial Whispers of the Grave
f524d6108ec8aed409b6e56f PHB situational Witch Sight
a2769e2d28232a2156a392e0 XPHB situational Witch Sight
~~~~

### charoptions

~~~~text
c79a69d87959f9b276d6d6cf IDRotF unsupported Alagondar Scion
4e73744d85113a55cac3b3b9 MOT unsupported Anvilwrought
  88fba563deafb1f3453efe16 MOT unsupported Constructed Resilience
  ae3090b1a0bbb5af2db2a669 MOT unsupported Sentry's Rest
cb5fda4b820d0035b7a3fb87 HotDQ unsupported Cult of the Dragon Infiltrator
806f86576337f992795b9d8c OotA unsupported Deep Delver
bf0c1f9e9ea72f273cfd91eb IDRotF unsupported Doppelganger
d960fd1d817aaae740e9b316 HotDQ unsupported Dragon Scholar
b15f2ec8c0e7f3663a32f99c IDRotF unsupported Drizzt Fan
a5a1f10d65de6ae4a360811e VRGR unsupported Echoing Soul
  62f5f8a9be1f4a445e33e0d4 VRGR unsupported Channeled Prowess
  ec194b6586affa1da640dff0 VRGR unsupported Inherent Tongue
  2809a613e5d914710f6d6051 VRGR unsupported Intrusive Echoes
16367e62244fbea8f3c90e2a IDRotF unsupported Elusive Paramour
8480a8c1f845a31495a91f97 IDRotF unsupported Escaped Prisoner
a197d2f4959fe5c94b84f636 VRGR unsupported Gathered Whispers
  971fcf715ca17dfb290d0e05 VRGR unsupported Spirit Whispers
  fa907566749542c211c1dc8e VRGR unsupported Sudden Cacophony
  3da02f424cbebd3609de7e42 VRGR unsupported Voices from Beyond
1be3ca3b2ef2684425e4e6a5 MOT unsupported Heroic Destiny
  c8ab12495e8d042d1bc0dd83 MOT unsupported Defy Death
  65e2a8f1a20263612817a18f MOT unsupported Hard to Kill
4390d48d2cdcffb0baeb9f38 EGW unsupported Hollow One
  549ca42cfdc6e9a83a3f12c0 EGW unsupported Ageless
  86b6e4c3d734c1f62a8587b0 EGW unsupported Cling to Life
  024fcf15a9a17ac642a32df2 EGW unsupported Revenance
  dac7b02d334ba144ca0dc7bb EGW unsupported Unsettling Presence
b6a6d3bef4be6eba6c076fa1 MOT unsupported Iconoclast
  91eda017b9238e2d7c375cb6 MOT unsupported Enlightened Protection
  40c3a21eaddd3ae6e17b9772 MOT unsupported Reject the Gods
  eb9c7210289943a9562b9ce0 MOT unsupported Iconoclast Hero
  b80df450e19a6531c4aee40a MOT unsupported Iconoclast Paragon
  44f4e715d2a9d3c99cc724a5 MOT unsupported Iconoclast Archetype
4bd7e22f828f38af3baac677 VRGR unsupported Inheritor
069c9e14ade1d4dd5c624e28 MOT unsupported Inscrutable
  e6a6719413b0151bc6574828 MOT unsupported Psychic Shield
  f047ee5ef134920ab7ed0420 MOT unsupported Sphinx's Shroud
b2cf2b044a3d62ab76f83e68 MOT unsupported Lifelong Companion
  f29b0684f051592229003878 MOT unsupported Boon Aura
  2acd5d61ad534fff393f2e83 MOT unsupported Companion's Protection
ae2323bf57fee0461c442d8a IDRotF unsupported Littlest Yeti
dc5a7e5909847ca6cf7c5b99 VRGR unsupported Living Shadow
  c77ebaa4a5d8fadb7c7a6002 VRGR unsupported Grasping Shadow
  a3ec3ea4fcc09f9332f32524 VRGR unsupported Shadow Strike
  00cf00e952189dbc61d58014 VRGR unsupported Ominous Will
e0e10e9ed8f538920d7540db IDRotF unsupported Midwinter Child
fc6b782f8ac917a2890b4c27 VRGR unsupported Mist Walker
  a4d69cd62e5cdf2d91c42d92 VRGR unsupported Misty Step
  5fb40a7ff1e9a06799d1b8ba VRGR unsupported Mist Traveler
  acb195bfbd717bccf244cbcc VRGR unsupported Poisoned Roots
aaf36d325f59f9712014a898 VRGR unsupported Mist Wanderer
5c38c5660f7fc512b5e39844 MOT unsupported Nyxborn
  e1760aadc97be94a8bf3b86c MOT unsupported Cloak of Stars
  cee9ae89ce8737e78b2d8111 MOT unsupported Nyxborn Resistance
6a589875830e87ba1d001ae0 IDRotF unsupported Old Flame
4feda41c26f016b86933eebd MOT unsupported Oracle
  a585aa0e5a1f3f461a788d1b MOT unsupported Ears of the Oracle
  f630efb745cdf61b64d89f33 MOT unsupported Oracle's Insight
  73457002de9a7ed43d4299f8 MOT unsupported Oracle's Piety
  ae0ccc8ecd3b6dbfe2b9799c MOT unsupported Augur
  8887c9b243df6d328ee8e5d1 MOT unsupported Seer
  cd6f5df917ca52d4aca8560c MOT unsupported Sibyl
  ff315298ec3f3502ea72b7c5 MOT unsupported Divine Oracle
93fca5a6e0022d256ac86df3 IDRotF unsupported Orc Stone
895916266529e23e3d0c84be IDRotF unsupported Owlbear Whisperer
862df621c9d4ebded3931171 MOT unsupported Pious
  3f31f40a03c75822dc8aef64 MOT unsupported Pious Protection
  4107dcbdffd6cb47397e461b MOT unsupported Religious Study
  00e135fe6309eb8a7a0a25d3 MOT unsupported Starting Piety
63e2e49189b9a9045437637f IDRotF unsupported Pirate Cannibal
1a9435f2bd5f6a68cad49011 IDRotF unsupported Reghed Heir
1552dad9bc91480dc54d2e23 IDRotF unsupported Reincarnation
5d2b64f277cef3ed45f0a7a9 IDRotF unsupported Ring Hunter
08dadf9d2d2e264607b327b3 IDRotF unsupported Runaway Author
faefef4de58270a32429e14d VRGR unsupported Second Skin
  40488bff6119917aa6484c0a VRGR unsupported Transformation
  b5e879ebf62c0560d04499bd VRGR unsupported Involuntary Change
605cedd48fecb4d24b966826 IDRotF unsupported Slaad Host
fffc4ac7e108d969fb91a63c VRGR unsupported Spirit Medium
1669598ccb3feb37fd6b0e2d IDRotF unsupported Spy
032deeb9f4248518b89fa46b VRGR unsupported Symbiotic Being
  be2078dfff967c7e2880803e VRGR unsupported Entwined Existence
  2a822a309fc3b0992b43d6f4 VRGR unsupported Sustained Symbiosis
  e1be6148b66040fcf51f41d4 VRGR unsupported Symbiotic Agenda
471015b1b6145673572741e4 VRGR unsupported Touch of Death
  070e8d7653e9fce0f2929599 VRGR unsupported Death Touch
  400d16f5767f9dfcabfde509 VRGR unsupported Inescapable Death
  2ed2e6e04553f9abaac30592 VRGR unsupported Withering Contact
5f216e6ec1b0fcdfb1b38514 VRGR unsupported Trauma Survivor
4a7cdef004a853736b4e28ae VRGR unsupported Traveler
046c865282b010c7edd97a4e OotA unsupported Underdark Experience
615878275967db8753934fc5 MOT unsupported Unscarred
  e29dd64f3ebeb2261cfae9b4 MOT unsupported Unscarred Resilience
830bd1a1ff310da18b44c9a4 VRGR unsupported Watchers
  4862c2971ddd6a4e6e09bda1 VRGR unsupported Borrowed Eyes
  f58c3ffaf1626c44e37532fd VRGR unsupported Dread Presence
~~~~

### items

~~~~text
294f9c1402b4b0d671335248 TCE partial +1 All-Purpose Tool
89dc13cca25c97ff21f0e2c8 TCE partial +1 Amulet of the Devout
fc65c1f8a0d5cc40a125ca25 TCE partial +1 Arcane Grimoire
a4fbca3876b496fe1fb8d40d TCE partial +1 Bloodwell Vial
0f0d24b862ea493b3861e7ad FTD partial +1 Dragonhide Belt
cb97a75e96ea9a97c6ab03e2 BMT partial +1 Fate Dealer's Deck
cff7971c9b9981eadac29573 TCE partial +1 Moon Sickle
dd90242a58e584cc9b5cc1d4 TCE partial +1 Rhythm-Maker's Drum
243e9c022830b0bc3319a524 DMG partial +1 Rod of the Pact Keeper
01c9e0cf8fbb631fbb9960b5 XDMG partial +1 Rod of the Pact Keeper
8aa6b3607fdf5ddb21e6057b DMG partial +1 Wand of the War Mage
7595506a326b14294e7343a6 XDMG partial +1 Wand of the War Mage
8d795e2fbf6e1fea2b6f2022 XDMG unsupported +1 Wraps of Unarmed Power
5b2cbaa54eb44ac4797b2dd0 BMT unsupported +1 Wraps of Unarmed Prowess
ecb0afb123d8a28f4bef0b12 TCE partial +2 All-Purpose Tool
9fc1ff3c441ec55df4e965f4 TCE partial +2 Amulet of the Devout
7cb71d9d54c78bd811b6b6ca TCE partial +2 Arcane Grimoire
5e910864aa9a8c0d86c2433d TCE partial +2 Bloodwell Vial
3335d09310712049def496f9 FTD partial +2 Dragonhide Belt
7dcc7b805f2c94a894eba5be BMT partial +2 Fate Dealer's Deck
3610608827685fa875f78421 TCE partial +2 Moon Sickle
7983f0925363a62dfbb40782 TCE partial +2 Rhythm-Maker's Drum
6e98d6cc438dd6343d9a9735 DMG partial +2 Rod of the Pact Keeper
891083ef3baab003c1ac834e XDMG partial +2 Rod of the Pact Keeper
0152c18f83d3a65bc3ed5bc2 DMG partial +2 Wand of the War Mage
1a7dceccda2ccd9f11193beb XDMG partial +2 Wand of the War Mage
7535a88af5ce568a85fd4980 XDMG unsupported +2 Wraps of Unarmed Power
28ab8502d3043aa456cb97f1 BMT unsupported +2 Wraps of Unarmed Prowess
a35b42d357fb133718072211 TCE partial +3 All-Purpose Tool
2178c48c78434c2daa1e9b3d TCE partial +3 Amulet of the Devout
c9967c71c930adfb24383ad9 TCE partial +3 Arcane Grimoire
78c84242e452cf7681d55b1e TCE partial +3 Bloodwell Vial
24aba1cb8d410b2e043621c8 FTD partial +3 Dragonhide Belt
3574398a249e62b287fd1baa BMT partial +3 Fate Dealer's Deck
87f340288264222b728e257e TCE partial +3 Moon Sickle
5ade6479887e9dee3717c28e TCE partial +3 Rhythm-Maker's Drum
880afb6cdeca02ebd070ff1b DMG partial +3 Rod of the Pact Keeper
d3c8fcdf56e94cb44ee7ad0a XDMG partial +3 Rod of the Pact Keeper
bc7d1c93e818ca090cd37ae4 DMG partial +3 Wand of the War Mage
1d0badec05916393be4cc9f7 XDMG partial +3 Wand of the War Mage
585bf9cac4aad313d83ebed2 XDMG unsupported +3 Wraps of Unarmed Power
275b2cb7041fecc7964dfc93 BMT unsupported +3 Wraps of Unarmed Prowess
5f4ce0f2a904050e5cf42f01 PHB unsupported Abacus
2940bf0af1da0102b28de2d1 IDRotF partial Abracadabrus
54a5cc1a8cfe343c484d8e00 CoA unsupported Accounting and Valuation of All Things
  d3b5516e1a97a4805c09e9b9 CoA unsupported Random Properties
  26921607e645e423c8185879 CoA unsupported The Soul Trade
  b4f863d10883d629908d2a59 CoA unsupported Mammon's Tax
  ae0e3007c474051ff8d9ac14 CoA unsupported Negotiation Tactics
  8c2cd59d0986e5f8ffdd6442 CoA unsupported Transcribed Spells
  a2bb052e7114c2ae9d28e3ee CoA unsupported Destroying the Tome
7893f1fa56ef978f21d2dbbb XPHB unsupported Acid
4109cadc1c322723e7705104 PHB unsupported Acid (vial)
5585b8195f75ea2ea8cc59c6 TCE partial Acid Absorbing Tattoo
  9331a14cf65ea7009ed0f8e6 TCE unsupported Tattoo Attunement
  72d6be9cdfd7dbcb43621bca TCE unsupported Damage Resistance
  83f26e2252d834989177338c TCE unsupported Damage Absorption
c02d04426d1b6d44b77cf303 WDH partial Adamantine Bar
02a78a281e73915a344b4273 WDH unsupported Adjustable Stilts
04513dd400da77f3d76258eb FRHoF unsupported Adventurer's Ring
4dbeaa422526aa75eef3c688 BGG unsupported Adze of Annam
  bc338cdd479984bb2ab868c3 BGG unsupported Random Properties
  3e3179bfb66b9cd06a18f228 BGG unsupported Magic Weapon
  25e6805ab8b8a2e1e7878797 BGG unsupported Divine Mattock
7d32ade2c5220e437fe9b623 ERLW unsupported Aerenal Trinket
a3dda76d5bd3e40717d71bf4 DMG unsupported Airship
822672fb071d9ffc32a292d4 XPHB unsupported Airship
466b7def0ad7bc50bb960c62 MOT partial Akmon, Hammer of Purphoros
  9d08fdf2df917fefded1eaf5 MOT unsupported Hammer of the Forge
  2e5ce993be0c4652bc851c8c MOT unsupported Blessing of the Forge
  c56790ab4e2db383783092cd MOT unsupported Piety 10+
  4321f3894da18d996fdde15e MOT unsupported Piety 25+
  611eef357553cbd8ad16b739 MOT unsupported Piety 50+
  bc5acbac3a48304d681857ff MOT unsupported Reforged
  4c19f59c3d95fdf549fbe345 MOT unsupported Spells
  75a7176597dbc79d65864721 MOT unsupported Destroying the Hammer
c001a517454eaae03259ab44 TCE partial Alchemical Compendium
f597b1ef8a5bda8587bef3a1 SCC unsupported Alchemist's Doom
2262b7d5e86c905b5f48e7d5 XPHB unsupported Alchemist's Fire
9040536f1eeeba2291a646d3 PHB unsupported Alchemist's Fire (flask)
e2686b551fa4098308f7c956 DMG unsupported Alchemy Jug
7ac07e183f5c2ec388f7c2c9 XDMG unsupported Alchemy Jug
77223d85c66553a3eb8a1aae CM unsupported Alchemy Jug (Blue)
884e47fcc24bf24511e5eaad CM unsupported Alchemy Jug (Orange)
5c677dffeaf05683f8e85302 PHB unsupported Ale (gallon)
bfd9f35b70257b35925f704f PHB unsupported Ale (mug)
c87d77ec3ac61663da29b233 XPHB unsupported Ale (mug)
b80efaa49ce519e58551a68a DMG partial Alexandrite
696fe3469609977268912d6c XDMG partial Alexandrite
2e1f5e8fb77869e8bea126a1 DMG partial Amber
bf084b072c298adab781418d XDMG partial Amber
e9d1112ca7bf2a6dd13efee7 NRH-TLT unsupported Amber Runestone
2451d6c2cd3980fa369ac3ca DMG partial Amethyst
62d7469395e94e7c1e36bfad XDMG partial Amethyst
068b64b4f48b82044b74dc39 FTD partial Amethyst Lodestone
  313104da925f313ccec81718 FTD unsupported Flight
  6b7a3f62d30e129cca06c4bc FTD unsupported Gravitational Thrust
  475551433f1ec151aa81a844 FTD unsupported Reverse Gravity
fe0a06962f5ba8a595a41cf4 PHB unsupported Amulet
34bbebcbc5eaaaa0e4aa8cac XPHB unsupported Amulet
4780f1bd589847b0daf0adb7 CoA unsupported Amulet of Appearance
c871f9259926b030c69eb10c CoA unsupported Amulet of Betrayal
d03e5aced2eaa3adce3cb726 PSX partial Amulet of dinosaur feathers (Sun Empire)
3204a82fb7d1bd8eb3962e4f CoA unsupported Amulet of Duplicity
  f92e8307e6ceff043b4acc33 CoA unsupported Curse
61a4231eb6b2d5d695fea41b NRH-AT unsupported Amulet of Harmony
fc5f845f35ce4b23e396f9d6 DMG partial Amulet of Health
59397e9ebe81f22755c31320 XDMG partial Amulet of Health
a99a13242bfb90f5685ab0ed DMG unsupported Amulet of Proof against Detection and Location
481cb2c6cbfa2e50a6688fe7 XDMG unsupported Amulet of Proof against Detection and Location
1cacd0b3b197695b16b31d0c TftYP unsupported Amulet of Protection from Turning
ae6181b063e6f0e116e1bee0 ToA partial Amulet of the Black Skull
6cac06e8f07c8e8468202ed1 EGW unsupported Amulet of the Drunkard
879a528d729eab32b765dc03 CoA unsupported Amulet of the Inferno
  83893a615d9773bc36158289 CoA unsupported Random Properties
  a4d150216fba84d9ea1a214a CoA unsupported Infernal Fire
  c83a486f202879092d23162c CoA unsupported Raging Inferno
  d0c94deeb620c1a3ef5768d4 CoA unsupported Everburning
  91147aa285681c1e89b97a6c CoA unsupported Destroying the Amulet
d84264c520c7e939aa830572 DMG unsupported Amulet of the Planes
ccb4b458bd96dc4a18498946 XDMG unsupported Amulet of the Planes
1c0ff83c15bedbe4434fb496 DMG unsupported Animated Shield
4d652ec84d02b85682170c18 XDMG unsupported Animated Shield
3419762ba3962653f707c411 QftIS partial Antigravity Belt
  279f6ed03c6e424a5ec2a8f2 QftIS unsupported Activating the Belt
  d85475fce51cd78c47266a95 QftIS unsupported Replacing the Energy Cell
18a7cd5a756c41caeb20e9f6 XPHB unsupported Antitoxin
d6790108304af4cba49de72f PHB unsupported Antitoxin (vial)
f1e976e7c92612f0322304d1 DMG unsupported Apparatus of Kwalish
  8367564329b8f6da3eda5506 DMG unsupported Armor Class:
  d1a9107ce920489b8bbbc263 DMG unsupported Hit Points:
  92e12ed582a339b580188ff6 DMG unsupported Speed:
  c80e04d27f602bc7367da47e DMG unsupported Damage Immunities:
ee2942c4174273dbdbf0155e XDMG unsupported Apparatus of Kwalish
d202d1dd261fbf9e8d785d9c DMG partial Aquamarine
abe169d6759190906bc41426 XDMG partial Aquamarine
db218019c78b536265a8dceb ToA unsupported Arcanaloth's Music Box
7141d35062d8eb0d8a41d695 NF unsupported Arcane Battery
e5e02c36e5a28b4edb4c8c55 EGW unsupported Arcane Cannon
  7d01172fbb63e3df0d3dc4bd EGW unsupported Acid Jet
  0defb3dd5c23e504099c41a1 EGW unsupported Fire Jet
  9eaaabe41b8db84e25c85d7f EGW unsupported Frost Shot
  05ee7fdbdd1d57f480b563fc EGW unsupported Lightning Shot
  3cc4a89efa5591a405ce2bd9 EGW unsupported Poison Spray
beca972134144dd7421d0e8c ERLW unsupported Arcane Propulsion Arm
5c1b0d19559913458803bb09 ERLW unsupported Argonnessen Trinket
dbdebdcde57869ce97ad3639 DMG unsupported Armor of Invulnerability
c5ee50e1a6a1f53cc76e35c8 XDMG unsupported Armor of Invulnerability
  3b7e6ee1a64827ea0fd363d5 XDMG unsupported Metal Shell
28b6e7d83af35f9d027b6914 DMG partial Armor of Vulnerability (Bludgeoning)
  7bf78ecedb3f26f81557d2f2 DMG unsupported Curse
6e7d0cbd58fb35744ae25263 DMG partial Armor of Vulnerability (Piercing)
  9e7d370bf4f2bed242b86e5c DMG unsupported Curse
0a260b02906cece7d3963e33 DMG partial Armor of Vulnerability (Slashing)
  7d00b5ca7ab536d60aee16d4 DMG unsupported Curse
8b46867088cac3b3b5894dad DMG partial Arrow-Catching Shield
2437e71ca1a6f17bf123c8ec XDMG partial Arrow-Catching Shield
6f5c30447342a5cc9fb9e358 FTD unsupported Ascendant Dragon Vessel
17af588ee108ec1981f82221 FTD partial Ascendant Dragon-Touched Focus
  029f3a66c40185db383c298c FTD unsupported Chromatic
  5ac19de7f1247cabeb97e388 FTD unsupported Gem
  a9c5afd8e730e07f6757a815 FTD unsupported Metallic
  050994c57cc6339e9113ebb5 FTD unsupported Chromatic
  10f9a53231e0e7d83ac489b1 FTD unsupported Gem
  15b969a64d567316b737195b FTD unsupported Metallic
1149ca563ef2c32fbfb2e67e FTD partial Ascendant Scaled Ornament
58c5d6732cee53167ff7f1b7 DMG unsupported Assassin's Blood
bd19dd86c05e16ae377d6714 XDMG unsupported Assassin's Blood
d889d3eed26c2b6273cf6b51 TCE partial Astral Shard
ded22247ff702e5c83ab3362 TCE partial Astromancy Archive
4fd245600f6b3917c7a9b96a TCE partial Atlas of Endless Horizons
e0791c90e1ab5095b59e17f8 FRHoF unsupported Axe Beak
942bfc069c609081bdf4ab6e IDRotF unsupported Axe Beak
5a3961206349d1a9ca5666a5 DMG partial Axe of the Dwarvish Lords
  1c736ead75d4341f0571eed2 DMG unsupported Magic Weapon
  c4f48fe6693c07847cd8830a DMG unsupported Random Properties
  cf3a1891ab4b888eaab8d663 DMG unsupported Blessings of Moradin
  0ba9dc8a4d030b0dcfa62303 DMG unsupported Conjure Earth Elemental
  7b74ccfd371f9809616ecae7 DMG unsupported Travel the Depths
  d6540da877b2454d6ff767f1 DMG unsupported Curse
  3b8dc5d387cfdab6bc6414e0 DMG unsupported Destroying the Axe
b759490580d76f540cbf12af XDMG partial Axe of the Dwarvish Lords
  934533d606afbc93642c74c6 XDMG unsupported Magic Weapon
  9df9fdc89292eb797bf9fe59 XDMG unsupported Blessings of Moradin
  c1ca30ce44cc993fbe383294 XDMG unsupported Darkvision
  030cef9fe5d4858a1faadcc2 XDMG unsupported Fortitude of Stone
  2b4753fa75282455099bbf0b XDMG unsupported Gifts of the Creator
  ce2e57542052fd768b278e74 XDMG unsupported One with the Forge
  e438284f5863c4fdc512e0fc XDMG unsupported Sunder
  32e22c5d2077cc3deb4a161f XDMG unsupported Conjure Earth Elemental
  7c05419fe2020aaca9140279 XDMG unsupported Random Properties
  003775b9ea5f3850514184b9 XDMG unsupported Travel the Depths
  c6ef45eccefc71e255ec4711 XDMG unsupported Destroying the Axe
8ef0de45f2fbbc689fd5f66c GGR partial Azorius Guild Signet
2e77b47179dbe1f6b7ade50f GGR partial Azorius Keyrune
a5ca44a5a2769750ffd5d78d WDH partial Azuredge
  3a5dc49ccc42f627e03e051a WDH unsupported Hurling
  609ea7fdf2c10140ca5f9cfb WDH unsupported Illumination
  512b69a17d84f28a0bfc3684 WDH unsupported Sentience
  405e51c92bcc6ba4877912d5 WDH unsupported Personality
208886d670b94df31e295000 DMG partial Azurite
f841052e6a3b9dcd79b89aac XDMG partial Azurite
6ee9a8ab17e03fffbdd3befc XDMG unsupported Baba Yaga's Dancing Broom
68a2a50525369d824df94b8f TCE partial Baba Yaga's Mortar and Pestle
  fd3c40529f183c78859f24a7 TCE unsupported Random Properties
  5a9545bcbbc407b3665e8b59 TCE unsupported Properties of the Mortar
  066e152377d336c65d4d4aae TCE unsupported Properties of the Pestle
  0e891d21855d0e4b49c09788 TCE unsupported Perfect Tools
  f2a04c980a45d8a56dc8ced8 TCE unsupported Primal Parts
  dcd7c2ea8a3fa31e8102c820 TCE unsupported Traverse the Night
  e1d2ade50c1bb3d4325c449a TCE unsupported Bones Know Their Home
  65715d35c0ea9f28272a23eb TCE unsupported Destroying the Mortar and Pestle
06ab2fe048de77a1db012ec2 TCE partial Baba Yaga's Pestle
6f07d59e47bea48c570c7489 PHB unsupported Backpack
ba2c8d411e99b5d05c703db9 XPHB unsupported Backpack
dd2fc3a214bd9b13993de139 WDH unsupported Backpack Parachute
30e0ea4beaa17d0abbffdafa WDH partial Badge of the Watch
5f95f20d468eba3d9693fad4 DMG unsupported Bag of Beans
186707512794be86bb10337e XDMG unsupported Bag of Beans
d5c152d3bf95387a1fc1c324 DMG unsupported Bag of Devouring
70a3c004c09e8eeb7a54a2aa XDMG unsupported Bag of Devouring
ecd6319df1724a8e2a9b9a6e DMG unsupported Bag of Holding
e3eb2ee017917ca5d8fb491b XDMG unsupported Bag of Holding
b2cadcb827f3876aa9aa5a4b DMG unsupported Bag of Tricks, Gray
0e4ed928c07029def1df249e XDMG unsupported Bag of Tricks, Gray
ec6ff45ec1653e6b6263eb3e DMG unsupported Bag of Tricks, Rust
21d8232bbcbaf557a9f70d17 XDMG unsupported Bag of Tricks, Rust
2f74bff7971095ea2f039f87 DMG unsupported Bag of Tricks, Tan
2475c03fb3d9e292225fe737 XDMG unsupported Bag of Tricks, Tan
047ea04ad016200b06b0a010 BMT unsupported Balance Card
d07646960eca242ad22b7ce9 TftYP unsupported Balance of Harmony
1e4010a1ddad99cb24b4e2bf BMT unsupported Baleful Talon
b881af95ed7c8d0707633a66 PHB unsupported Ball Bearing
52fb581c3793b7afe9f58998 XPHB unsupported Ball Bearings
efcc74f1aacbb29da5afc822 PHB partial Ball Bearings (bag of 1,000)
3ecf3a0feb350e88f038b973 PotA unsupported Balloon Pack
b0d6e2c9c08555118df84f7e DMG partial Banded Agate
cef0a3bc63b0c244518663d8 XDMG partial Banded Agate
7d09ec6425314b463dcad039 SKT partial Banner of the Krig Rune
  d1edb0c96cc0c432c4d3bb03 SKT unsupported Mark of Courage
  6639f8975f842cec31655014 SKT unsupported Sentinel Standard
  c6315a25d92b89dc9fd93873 SKT unsupported Standard's Shield
  e22df89dbba5268659ee2657 SKT unsupported Gift of Battle
69a74dfcb1ff7b11168cb194 WDH unsupported Barking Box
877c1a4ffadc384ae5447d38 PHB unsupported Barrel
eeab79e602c70774c27fe345 XPHB unsupported Barrel
f97aaa7cccf0d490c597ccd6 LLK unsupported Barrier Peaks Trinket
ec33f04a85aafc4d30e0ffda TCE unsupported Barrier Tattoo (Large)
  dfce0f404f646302d231a268 TCE unsupported Tattoo Attunement
  cf707dc78bec2e4536b5a012 TCE unsupported Protection
db27930ef9914bb08555312e TCE unsupported Barrier Tattoo (Medium)
  8da9b8d3d2e3b7465684a4d9 TCE unsupported Tattoo Attunement
  10c806e569854b151e263cbc TCE unsupported Protection
3757ae8a84b69438cf3c9388 TCE unsupported Barrier Tattoo (Small)
  eea2371ad25d74ad81752a17 TCE unsupported Tattoo Attunement
  6c0b823a9332ab0c5d619bf0 TCE unsupported Protection
b5903a9fcd39fac57904c798 AAG unsupported Basic Fishing Equipment
df72036376417c295a101ef9 XPHB unsupported Basic Poison
a72f53be154982194a22068a PHB unsupported Basic Poison (vial)
4d70165fb1a526f5ae5c10dc PHB unsupported Basket
c73467475885eeed557fe148 XPHB unsupported Basket
0a5fcd8a8ea58effa76d391f EGW partial Battering Shield
741e056029d102a11524f540 BGDIA unsupported Battle Standard of Infernal Power
6f1b04744cb420dfb2e456a6 DMG unsupported Bead of Force
b02938c865bb58f12c69ba20 XDMG unsupported Bead of Force
284c14f16a193158fc724383 XDMG unsupported Bead of Nourishment
caccb8a7358a05b0b6797f17 XGE unsupported Bead of Nourishment
dbd605a79b649b5186b0914c XDMG unsupported Bead of Refreshment
4934a956a813899ff7eadc79 XGE unsupported Bead of Refreshment
ad9c0ff51c4a8b01d91fa995 PHB unsupported Bedroll
b8af0aaaf557beb30044e70d XPHB unsupported Bedroll
f82b0bbcf5d937d188dbba41 XDMG partial Bejeweled gold bracelet
ed3d868d125fb4f67477ea4b DMG partial Bejeweled ivory drinking horn with gold filigree
8f57f4fa71132810cf86bee6 XDMG partial Bejeweled ivory drinking horn with gold filigree
fc1a759715828abab67d7b3c PSX partial Bejeweled ivory drinking horn with gold inlay (Brazen Coalition)
4c20339bd885fdf94fe8aee6 ERLW partial Belashyrra's Beholder Crown
  b5cda8dbaffc80edae4e89ec ERLW unsupported Spells
  eef2a1063a3db21c18f1bd30 ERLW unsupported Symbiotic Nature
c8825cefa27416d41e09392b PHB unsupported Bell
0348bd3645f9489fcf52969b XPHB unsupported Bell
c0622d28e74fec32274816db TCE partial Bell Branch
98a0f9fa8d4f3bf57f18dec5 DMG partial Belt of Cloud Giant Strength
1e57f1a01742e00920c411d0 XDMG partial Belt of Cloud Giant Strength
a4bcfc8f3d23a2d340c31ac2 DMG partial Belt of Dwarvenkind
f14cbe206dd2693ddfcb2988 XDMG partial Belt of Dwarvenkind
  d042278b5efb79f0341657f6 XDMG unsupported Dwarvish
  a10ebde97e25c2ebeb54fef9 XDMG unsupported Friend of Dwarvenkind
  4d9d07e7e55ece52620e4f37 XDMG unsupported Toughness
  3bdab752edb84bb8ae605600 XDMG unsupported Darkvision
  136a6646a12081cb3606f7af XDMG unsupported Resilience
9bf6425523515a2dc6cb1f7f DMG partial Belt of Fire Giant Strength
70b141ec150ca190eef03aec XDMG partial Belt of Fire Giant Strength
0aba0c3860939449d38a8565 DMG partial Belt of Frost Giant Strength
b84dc916e2fe3ee32443cba2 XDMG partial Belt of Frost Giant Strength
116d550003f6bf5e18a7be11 DMG partial Belt of Hill Giant Strength
31ec56fc9e4aa03372a86e24 XDMG partial Belt of Hill Giant Strength
da02847e410777ad2954c279 DMG partial Belt of Stone Giant Strength
a75d9da51385fc638f7801fa XDMG partial Belt of Stone Giant Strength
9466d807e715703b012b30f4 DMG partial Belt of Storm Giant Strength
9040524e3918efc9b0f3f458 XDMG partial Belt of Storm Giant Strength
19b4248349a689482a891322 BGG unsupported Bigby's Beneficent Bracelet
  5d5228413c84bb81792fd5fc BGG unsupported Random Properties
  98e24ecac8011e14d1a667cb BGG unsupported Dexterous Fingers
  c1a1ae4303076379a839b167 BGG unsupported Force Sculpture
  41a634e9d4e232d8ded8c632 BGG unsupported Helpful Hand
f5fd781fa1dc60145618110f PHB unsupported Bit and bridle
154396437b924ae32b8bf968 JttRC unsupported Biza's Breath
8a7069b9bde92744e1936531 WBtW partial Black Chromatic Rose
53456360b751dd3c4ab54235 WDMM partial Black Crystal Tablet
dd104724919e1ed59ae228e0 HotDQ partial Black Dragon Mask
  2c0e9e534f9761c9e1b78748 HotDQ unsupported Damage Absorption
  96f3ad35d0832b2f5710b765 HotDQ unsupported Draconic Majesty
  3f08b94394f387e40881c773 HotDQ unsupported Dragon Breath
  204dd88f1fd65bf729ba599d HotDQ unsupported Dragon Sight
  6fedcfbc1c7339810ddedafa HotDQ unsupported Dragon Tongue
  25b8463fc2628ebfd83f6b67 HotDQ unsupported Legendary Resistance
  fd1d2380c188b858e840bb7b HotDQ unsupported Water Breathing
9448de6ea12fc34a7ee80271 DMG partial Black Dragon Scale Mail
f8cdd6698f4532c6bfa616c9 XDMG partial Black Dragon Scale Mail
05b4792a09fde81ad63bc482 JttRC unsupported Black Ghost Orchid Seed
d89c69b7cd6aab240aea81cf DMG partial Black Opal
2fc270278be4a4ae37d4d771 XDMG partial Black Opal
818e7ad706df0c95b84c7a0c DMG partial Black Pearl
e7582a19cb5d8297f4581c3b XDMG partial Black Pearl
8e3b35b228eb7919d4455122 EGW unsupported Black Sap
6b3a03e3829210024277c46d DMG partial Black Sapphire
575abd7462779e71171ce0e7 XDMG partial Black Sapphire
84f6a271f055cd6bcfa175b8 DMG partial Black velvet mask stitched with silver thread
e79ce056bba96ebec1af4545 XDMG partial Black velvet mask stitched with silver thread
16902c94869e54d2aa364716 DMG partial Blackrazor
  213a3a3c19fd6d549095aff0 DMG unsupported Devour Soul
  e79e0196f0a389b5ebcb6bef DMG unsupported Soul Hunter
  af057a84111e4abf632f0718 DMG unsupported Sentience
  c1e50c9401ad912a0d0d2704 DMG unsupported Personality
a09fcceb7a86a380ca5df21e XDMG unsupported Blackrazor
  ffb4c3bd43311da74ba708d9 XDMG unsupported Devour Soul
  c4c303fa79eab24740e6c125 XDMG unsupported Haste
  fca1bd6b882c1cb049f28af9 XDMG unsupported Sentience
  92a6c403a61b95752cb01224 XDMG unsupported Personality
  3ec8f59ac8fdf7df7b0535d2 XDMG unsupported Destroying Blackrazor
c13caf147efb3141648fbdec WDH partial Blackstaff
  cffac811bce76f209e7538b0 WDH unsupported Power Strike
  e7ce763a271818554f021e04 WDH unsupported Spells
  59da6864429091eeba192f0d WDH unsupported Retributive Strike
  460bbd4921a5dd84ad53529e WDH unsupported Animate Walking Statues
  bf3e0af0ca7eca8115f84e91 WDH unsupported Dispel Magic
  3b2e2f3dc90ac14663d06960 WDH unsupported Drain Magic
  644c30b1cc4ad8529c3b69e9 WDH unsupported Master of Enchantment
  4d57d7b43602b1ed51d2efc9 WDH unsupported Sentience
  431189a16c265e56d2c891ee WDH unsupported Personality
  c1a814585533041aa3f99670 WDH unsupported Spirit Trap
ed205e2125194d2cb6f84662 BGDIA unsupported Blade of Avernus
  ee9c22d1bc576ba89eec05c9 BGDIA unsupported Random Properties
  e8b2e9d1bbacf1f4cea5c238 BGDIA unsupported Ruler of Avernus
  dd2a4bc66bdd71fb55b28cc7 BGDIA unsupported Infernal Recall
  ebc0ba1d33ab0d9d6aadcb06 BGDIA unsupported Destroying the Sword
3259847c34b8e6d47c019c99 EGW partial Blade of Broken Mirrors (Awakened)
  f52f916f58a6376233d9b047 EGW unsupported Sentience
  533028211789a80ce4eec454 EGW unsupported Personality
  f5b1c7cba457efc8f0ae4f63 EGW unsupported Dormant
  2a07cd953b93f4114e5996c0 EGW unsupported Awakened
  55675c0e502575bbe35ec6d0 EGW unsupported Betrayer Artifact Properties
5c16da3673853e78c1b71069 EGW partial Blade of Broken Mirrors (Dormant)
  ba2ce807bf0806e1f15d8320 EGW unsupported Sentience
  e706bf137cee51e4c636853d EGW unsupported Personality
  fdb9da3f8b8d7a37f7b00d29 EGW unsupported Dormant
  6d52dd6d5334ff4f5cb04b58 EGW unsupported Betrayer Artifact Properties
f48b8eaa2e51eb4703b0c1e9 EGW partial Blade of Broken Mirrors (Exalted)
  4a3ce10b6689c01db5e3a8a2 EGW unsupported Sentience
  6a9ca7429f4fbebec3075fd1 EGW unsupported Personality
  58d505ba9516941a9a162a36 EGW unsupported Dormant
  1faa9755f2de8fc4b19419d4 EGW unsupported Awakened
  cf76714c0eedada48925a51f EGW unsupported Exalted
  dbf586c2b1664696154c0483 EGW unsupported Betrayer Artifact Properties
f6446a723620d403197d451f PHB unsupported Blanket
6f6f6aba77b20b0e268c8771 XPHB unsupported Blanket
ea4b8ae3d3367b81f8179c6c WDMM unsupported Blast Scepter
400889a5bf6470463d5070b5 BMT partial Blasted Goggles
  8492663e029ac7aced9eeabd BMT unsupported Cursed
cae3c490f309a2355e186dda EGW unsupported Blasting Powder
2682b15681fa33ddaa0ba11a EGW unsupported Blight Ichor
96d794bb3bd35b86a43f8047 PHB unsupported Block and Tackle
8f53ecd499bbc172201fda53 XPHB unsupported Block and Tackle
edfc666f31a33adbfd336576 SKT unsupported Blod Stone
56971ee84d18828b8a0f4926 TCE partial Blood Fury Tattoo
  0f9ea57c83155a3d0dd440d3 TCE unsupported Tattoo Attunement
  7414f6b7792bfdd69bdee52f TCE unsupported Bloodthirsty Strikes
448971c8253ff47aba41fe46 IMR unsupported Blood of the Lycanthrope
778a48166bec1753baf0f139 IMR unsupported Blood of the Lycanthrope Antidote
b656b6acadc38002b3af6d2c CoS unsupported Blood Spear
5ea7f526f1047a7d8ef59fb8 EGW unsupported Bloodaxe
cef8cef14c0b4718aa487f84 BMT unsupported Bloodrage Greataxe
8dda4682390b643ccf8be0eb DMG partial Bloodstone
0b22f84f9fb9098692755b39 XDMG partial Bloodstone
2a4bf25e7b22992aa7ed4da6 WBtW partial Blue Chromatic Rose
dad628cd3540aa4225957119 RoTOS partial Blue Dragon Mask
  24efadc21394d55329df5465 RoTOS unsupported Damage Absorption
  9072b489ba87c6aa57146713 RoTOS unsupported Draconic Majesty
  2117e9d68e8a80a9abe49110 RoTOS unsupported Dragon Breath
  c1dd46029eb606532494ab1e RoTOS unsupported Dragon Sight
  68d1133c878ea6c0fe2e6e43 RoTOS unsupported Dragon Tongue
  820d2ad0a468646fba4ad24e RoTOS unsupported Legendary Resistance
  c4da7689bafd14d0c5c5570a RoTOS unsupported Lingering Shock
bfd59950c6b450be912139d1 DMG partial Blue Dragon Scale Mail
4c2336df81c41f529d873662 XDMG partial Blue Dragon Scale Mail
e9b75902721c41660c60d289 DMG partial Blue Quartz
38b5e3bf32caf143607592c5 XDMG partial Blue Quartz
0bce3ead5d9bb94e0b76eb58 DMG partial Blue Sapphire
ae2e43d07dc66947269e464d XDMG partial Blue Sapphire
825ac8ddd9bbdec7dee9b2b6 DMG partial Blue Spinel
6e5a13c4b9cbf8a10e2c5d66 XDMG partial Blue Spinel
330ffe5f1f457c1440825671 ToA unsupported Bob
33710a917024a2430195c20b WBtW unsupported Bobbing Lily Pad
af11667f8d765a9454eee745 DMG unsupported Bomb
895f17fa7486b3e794af0824 XDMG unsupported Bomb
eabd77b7b1cf5d9c4e80e712 AAG unsupported Bombard
a190588e1596db3c05d3dee5 SDW unsupported Bonecounter
51d94a003a169de3bb65be0a PHB unsupported Book
a154faf68e26a09f6d7ca9b0 XPHB unsupported Book
aa2fa5b9220053b46073d519 DMG partial Book of Exalted Deeds
  08f7c4fa2641294196b40798 DMG unsupported Random Properties
  4325ed7693a67914bb664081 DMG unsupported Increased Wisdom
  ffd591134f4f8e2b4fe8b76a DMG unsupported Enlightened Magic
  b6712b7e635f25af50ff137d DMG unsupported Halo
  b717c4618b3e38d63b2919de DMG unsupported Destroying the Book
77e343b5bde4ae73183606e4 XDMG partial Book of Exalted Deeds
  1e9d7b61539fc8855a83155a XDMG unsupported Celestial Calm
  7549f879ddaf5aafa8226637 XDMG unsupported Divine Wisdom
  b387adb2403ba0d2fd23e100 XDMG unsupported Enlightened Magic
  d1044a5ac2e7217ec53c8d52 XDMG unsupported Halo
  d1cb94864069b975cfd65812 XDMG unsupported Random Properties
  7d814f3dc14ecd4342e2dbb5 XDMG unsupported Destroying the Book
ab72173fe826b6bfbac6e20a DMG partial Book of Vile Darkness
  9b6b031844cc58b07623785f DMG unsupported Random Properties
  63f2aba3b85a91fe0f1b8bd0 DMG unsupported Adjusted Ability Scores
  40008c2bbd14c42ed6b07e3c DMG unsupported Mark of Darkness
  9c5a6665adf3719e86c2dbde DMG unsupported Command Evil
  e9f8fefec7b70e6c5c2f6c46 DMG unsupported Dark Lore
  51267d65e830a3a3e09242a1 DMG unsupported Dark Speech
  0e6564404d55a832d0726d38 DMG unsupported Destroying the Book
2fbf62e1fb5e8d87a1d1f2a6 XDMG partial Book of Vile Darkness
  c53c34684b010442de8d6dd1 XDMG unsupported Adjusted Ability Scores
  fca8b58b41dc4a9fb77e5f4d XDMG unsupported Tireless Form
  455a98a09805e8f1782de437 XDMG unsupported Random Properties
  a68a6f42afe56eae3f56f89f XDMG unsupported Spells
  60ead81700d498b27684c599 XDMG unsupported Vile Lore
  797e6fad2a26feafc71f8669 XDMG unsupported Vile Speech
  f2ba68c299912f9a4370e01c XDMG unsupported Destroying the Book
dd3193d70433b96983159a90 KftGV partial Book of Vile Darkness (Variant)
  e7fc773c47a55d6b2db05425 KftGV unsupported Circle of Death
  6c8f18ff13b6fb79650c9274 KftGV unsupported Condition Immunities
  e2c839207bea060f1bd293ab KftGV unsupported Evil Presence
  157109e69d8dc65233212d4a KftGV unsupported Adjusted Ability Scores
  70d00016c901248dc6c6d26b KftGV unsupported Mark of Darkness
  21943bf06b7083fecb8a6f5f KftGV unsupported Command Evil
  7b0786421430297307ff2a4e KftGV unsupported Dark Lore
  96ba496b6781b427c90b6abd KftGV unsupported Dark Speech
  72eeed71e91f81b2c56888cd KftGV unsupported Destroying the Book
52ee5f855624c9041c7ead26 ToA unsupported Bookmark
35bd6c5eba07407aaf694c87 BMT unsupported Boomerang Shield
4d935fb68a31bb983ff4821f DMG unsupported Boots of Elvenkind
3b62ed4e8a25659f260ece56 XDMG unsupported Boots of Elvenkind
aebdbf97888df5040308603f XDMG unsupported Boots of False Tracks
d6203a5cbb730418f480a210 XGE unsupported Boots of False Tracks
84d5afb368275b76fdc732d9 DMG unsupported Boots of Levitation
e5d8a5a019618bbe8ea51f66 XDMG unsupported Boots of Levitation
682ab1edc6aab5d84bb93a2a DMG partial Boots of Speed
38f834e09e82de65d18c61a3 XDMG partial Boots of Speed
a8980e18c1b5b40e39d3ac58 DMG partial Boots of Striding and Springing
fca144a38490fe47ca13c10f XDMG partial Boots of Striding and Springing
d03b8e61eceb247cf4c31349 EFA unsupported Boots of the Winding Path
57ac4e8f395d32267d78af11 DMG partial Boots of the Winterlands
8b3e1bd6a4c4406b58493ffe XDMG partial Boots of the Winterlands
  2371c10ec35eb06626d5c525 XDMG unsupported Cold Resistance
  abd3caef14885efeb001b027 XDMG unsupported Winter Strider
582b55ceb8bd04d7c7bef2a3 HotB unsupported Borderlands Tabard
d9dfc308f18a4236cac81e6b GGR partial Boros Guild Signet
584893e6d89cbcda329eccb6 GGR partial Boros Keyrune
79c7cfa829166ffbea33904d SCC unsupported Bottle of Boundless Coffee
e7877ba3f94571b3c5074f1e DMG partial Bottle stopper cork embossed with gold leaf and set with amethysts
38962c72e60c94e1c17dcf53 XDMG partial Bottle stopper cork embossed with gold leaf and set with amethysts
ae81e37c6609fb1acf350232 PotA unsupported Bottled Breath
aebf0b8e8ec69ce12aeba378 DMG unsupported Bowl of Commanding Water Elementals
4b70245a5d77c821b55966f1 XDMG unsupported Bowl of Commanding Water Elementals
d17ec5058628898c214bf9d2 DMG partial Box of turquoise animal figurines
46d21f42c495d751659908ce XDMG partial Box of turquoise animal figurines
02fcaa33e81d74f59ba06fb9 TftYP unsupported Bracelet of Rock Magic
  46a1d26c8cd55521a3af2aad TftYP unsupported Curse
1688bb7d337a630f2088bc8b WDH unsupported Bracer of Flying Daggers
98a4a73b10618771e3f38ab1 DMG unsupported Bracers of Archery
21fa3db2f02e1e510474c35b XDMG unsupported Bracers of Archery
9ea0857348b6061c300eda5d CoA partial Bracers of Asmodeus
  df62fd33a6d7fff545af7269 CoA unsupported Curse
  09f9b54b1345bfcd6d5473de CoA unsupported Corrupting
3569fd32e8cc7f5bc315f7db PaBTSO unsupported Bracers of Celerity
698a9b130a5c7422edfac958 DMG partial Bracers of Defense
5987a9d0926c634212f1c6a6 XDMG partial Bracers of Defense
d3a14de3f6cf908d7cf51e03 DMG partial Brass Dragon Scale Mail
8d2b1ffbf34ef14c0bd69e7c XDMG partial Brass Dragon Scale Mail
c314f6969a06fcd1c2496dba DMG partial Brass mug with jade inlay
8875ba025f76ffd93e7c93fe XDMG partial Brass mug with jade inlay
0c48be5c16558937cd5d3690 DMG unsupported Brazier of Commanding Fire Elementals
a0b523ddecd2a1ed0e64b97c XDMG unsupported Brazier of Commanding Fire Elementals
442974feb7927aa49ac4061c XPHB unsupported Bread (loaf)
0c6e0139b792d7c9397cf412 BMT partial Breastplate of Balance
  c84ce07e338aacf6924eb68b BMT unsupported Equalize
  1ec0257e917721de2b768c1e BMT unsupported Expunge Imbalance
c84cbd200b4c0f2c871f0d72 EGW unsupported Breathing Bubble
d6df77ecc2f749ea1f78b0ba IMR unsupported Bridle of Capturing
3eda8d6a9e2d683923d92cdb FRHoF unsupported Bright Fungal Cloak
22d707584ee4a0c32c73c6fe DMG partial Bronze crown
754d4d488ac57f29bb71260a XDMG partial Bronze crown
5a5388c62ddbb87d4393c62b DMG partial Bronze Dragon Scale Mail
d6d2924a7b568a6616b8053d XDMG partial Bronze Dragon Scale Mail
7959e78b44fdd5494de30114 PSX partial Bronze spyglass (Brazen Coalition)
e2121ffea23f98aab6899a29 EGW unsupported Brooch of Living Essence
6c2848df801770c1687ff83c DMG partial Brooch of Shielding
6be82124363b98bfbb7d76b5 XDMG partial Brooch of Shielding
0a35723cb80fc495c2e924fa NF partial Brooch of the Elements
598c6ce8b5bfdca5ddc49d8e DMG unsupported Broom of Flying
ab35a2933835f7415c3bdfd2 XDMG unsupported Broom of Flying
ded072f0ef6dfdf9cf25b8e7 PHB unsupported Bucket
1147d74e1b206e64dd9e4b08 XPHB unsupported Bucket
b0fbecb94b65581ba358ef9a PHB unsupported Bullseye Lantern
25dda3114c318d069ee9e377 XPHB unsupported Bullseye Lantern
17b21ef2ec76a0cb5d0aa98e XDMG partial Bundle of sheet music representing the lost dirges of a famous composer
0b9b5e257c4a9b14dc9f4100 PHB partial Burglar's Pack
f2f6158e1a67530d465ca406 XPHB partial Burglar's Pack
80eccced9886a65c13bcc68f DMG unsupported Burnt Othur Fumes
c7908853919dac625eae8076 XDMG unsupported Burnt Othur Fumes
2a789a92e43ebf0552b9ab17 EGW unsupported Butcher's Bib
657d0b8aa9edb01aa52f33b7 FRAiF unsupported Calimemnon Crystal
  0571a6ec0ec001099e552523 FRAiF unsupported Properties of the Crystal
  4f292180c41f4220da1c30f0 FRAiF unsupported Arcane Focus
  edfa5e90f1f40105eb2f5f76 FRAiF unsupported Flight
  6410d9488bb01761bfb3bc45 FRAiF unsupported Spells
  413f44af7c646a5a057f60a6 FRAiF unsupported Aura of Cold
  533527382828fa4df5e919cc FRAiF unsupported Healing/Damage Rays
  a5017b4055a0b4ef1525c3a7 FRAiF unsupported Damage Ray
  13084fd15aa2a4d2c4b7f78e FRAiF unsupported Healing Ray
  a54872a298c70dd5bc36982e FRAiF unsupported Random Properties
  835b93430efbffb963433412 FRAiF unsupported Destroying the Crystal
f67a884e7bae3741d6ef9bc8 PHB unsupported Caltrop
ccc7b52f0f845419c830707b XPHB unsupported Caltrops
bbf8f0fb162c117781d49ee1 PHB partial Caltrops (bag of 20)
6f3be190c00d2f0e2958e6a9 PHB unsupported Camel
c0f7c16874849f2caa44283b XPHB unsupported Camel
f9590408b0064662751d7aa9 PHB unsupported Candle
b01ebd6cd74a0c4cdf69e091 XPHB unsupported Candle
3dad280d4738c56039f5eee7 BGDIA unsupported Candle Mace
84e0c251c289380c5fa79672 DMG unsupported Candle of Invocation
c9845ea948ebc710d0647a66 XDMG unsupported Candle of Invocation
35262026311d04a62defabee XDMG unsupported Candle of the Deep
4eb7fdd11e4e5ba489d8a417 XGE unsupported Candle of the Deep
84f12a0e592c48854b8af523 CoA unsupported Canian Fork
  61bc41d52808f45aebcdcbda CoA unsupported Curse
  7b8025240ca4676686e97509 CoA unsupported Corrupting
da7ae75feafb8b816fe3ce39 ToA unsupported Canoe
c94d31c0eb7e1c172f4c6e40 PHB partial Canvas (1 sq. yd.)
f17afca8518e5ce6cb91b747 XDMG partial Canvas (1 sq. yd.)
26b6bacaea05ea0ba9d5fc14 WttHC partial Cap of Vanishing
e85e735b70ac41b66d073054 DMG unsupported Cap of Water Breathing
2e1d4aa9c9e8036316aeb06a XDMG unsupported Cap of Water Breathing
482ca8bda4c434a307571b28 PaBTSO partial Cape of Enlargement
1babb351f2517486c2bb7955 DMG unsupported Cape of the Mountebank
fe3b17c58ad45b210211fb31 XDMG unsupported Cape of the Mountebank
86c023dbbd09b5cc79f3fae1 BMT unsupported Card Sharp's Deck
  6bf67ce77e6efb358d63e879 BMT unsupported Deadly Deal
  8687409747e42982f4df76f6 BMT unsupported Spray of Cards
ac6a6e3f395c5ec5b5b3edf3 DMG partial Carnelian
56d72a406ea23a25768916ff XDMG partial Carnelian
e5e11463b2aebfb76b7f085e DMG unsupported Carpet of Flying, 3 ft. × 5 ft.
4972dd0fbd2ebbe77f4ec7b1 XDMG unsupported Carpet of Flying, 3 ft. × 5 ft.
001e6e3e254e4f8a292c60d4 DMG unsupported Carpet of Flying, 4 ft. × 6 ft.
d26ba13bdc40b3ebd98d0064 XDMG unsupported Carpet of Flying, 4 ft. × 6 ft.
d6731c1ae084aad2c9b2a64e DMG unsupported Carpet of Flying, 5 ft. × 7 ft.
d3b183dcf3a16fe436215085 XDMG unsupported Carpet of Flying, 5 ft. × 7 ft.
394e5ec875d6372358c77c94 DMG unsupported Carpet of Flying, 6 ft. × 9 ft.
c9c1512fbd55da6af6b1c582 XDMG unsupported Carpet of Flying, 6 ft. × 9 ft.
3a994e0de3807348d694b57e PHB unsupported Carriage
9f42c4c528e62e732f1be579 XPHB unsupported Carriage
78354acc9169149865896aee DMG unsupported Carrion Crawler Mucus
2c3134179bfea2d8957b3595 XDMG unsupported Carrion Crawler Mucus
695b68300a8ff0e3008671c1 PHB unsupported Cart
21d9de85e918061187eb81ee XPHB unsupported Cart
69d74cec564fbcccc3fc7880 AI unsupported Cartographer's Map Case
  4019f4f35cbdc56d4b79438c AI unsupported Map of Shortcuts
  9d8f01ccfd3160c397475316 AI unsupported Map of the Moment
fc0373d5d183b1ebd6787fdd DMG partial Carved bone statuette
81dad2018fd69c040123e18b XDMG partial Carved bone statuette
d9593618d0ff4fddce193d17 DMG partial Carved harp of exotic wood with ivory inlay and zircon gems
5359e9f75c0bfa4c5d743821 DMG partial Carved ivory statuette
ad298b8b7f3b9e24421f37f7 XDMG partial Carved ivory statuette
26759c758627d228c3dd9d77 PSX partial Carved jade statuette (River Heralds)
b5dd6b7954f77c9efc6b3e6b XDMG partial Carved wooden harp with ivory inlay and zircon gems
1be7b66c8a7b792172a50ebe SCC unsupported Catapult Munition
0969c5d46415d9c28aa19a4b IDRotF unsupported Cauldron of Plenty
dab6201f7ee1ea67bf309bfa TCE partial Cauldron of Rebirth
96f746456040a344caf8ab9a XDMG partial Cauldron of Rebirth
  bdc54f7cadd5c080da6eeeb8 XDMG unsupported Brew Potion
  6ca5f3a84560be39e8752f42 XDMG unsupported Raise Dead
c22bf1c574986c1a0ae914fc DMG unsupported Censer of Controlling Air Elementals
7a830771ba6bc4296a7cde82 XDMG unsupported Censer of Controlling Air Elementals
564cc98436ce5a04f1a0306d DMG partial Ceremonial electrum dagger with a black pearl in the pommel
d29db07c69f4d44900decfe9 XDMG partial Ceremonial gold armor with black pearls
e38fb54a33e72a05d10ddd8f PSX partial Ceremonial silver dagger with gold pommel and black pearl (Legion of Dusk)
84ced89fbcaff38ab42bbedf XPHB unsupported Chain
10198c592f188a00c9389227 PHB unsupported Chain (10 feet)
13a1138163aee4e688dc03f8 DMG partial Chalcedony
f563a842e79c4b78c7796f99 XDMG partial Chalcedony
35fbcce75b2f7785cbf391d1 PHB unsupported Chalk (1 piece)
583204cc096da16d509efa27 PHB unsupported Chariot
6d2657a6e4d12dbd05dcb038 XPHB unsupported Chariot
bc18a35310aa2c89016c17e6 XDMG unsupported Charlatan's Die
5f5994617d7c491fb3954a62 XGE unsupported Charlatan's Die
94c92c4b2507379e60ca07eb GoS partial Charm of Plant Command
0b8f894cbcbd882121fc6748 WDH partial Charred Wand of Magic Missiles
31591fb2acace94732547e6d XPHB unsupported Cheese (wedge)
e22b6d40f7d39d9e38bb3c51 PHB unsupported Chest
a3f4628ed2c0db50c277fbbc XPHB unsupported Chest
f1437e1146d8b2893919a3ba WDMM unsupported Chest of Preserving
bbf6b12cecd7e80b96feb8ce PHB partial Chicken
edee86b4c8541664095d79e5 XDMG partial Chicken
31d83f121eb5c664ce2f57f8 VEoR unsupported Chime of Exile
63ad71763ca8b878bf21396e DMG unsupported Chime of Opening
954103104cdae0533e771d2d XDMG unsupported Chime of Opening
fcc12168a17dfdc5268a48cf AitFR-AVT unsupported Chip of Creation
  e110165f4b3ae274cd65410b AitFR-AVT unsupported Linked Room
  a87df27bf27edde3c2917fc3 AitFR-AVT unsupported Demiplane
  b870faf254c92925240755c9 AitFR-AVT unsupported Destroying a Chip
9bd008c844e9a4b5038be7d6 AI partial Chronolometer
  7539905fb88cdc6e996a8682 AI unsupported Time Bandit
  ad39d8183e362a9e9e5a029a AI unsupported Fate Swap
  7065d48306169975e0f8932f AI unsupported Part of a Whole
09ca9b47c412e5d9f9971b19 DMG partial Chrysoberyl
6e287e219e6ab7e6e4cdea42 XDMG partial Chrysoberyl
1a33660210d4e9184bc74de0 DMG partial Chrysoprase
4cc1dedd770666d153bfcc6a XDMG partial Chrysoprase
c95db4f26830456a5bf26f85 PHB unsupported Chunk of Meat
3258bf2cfaca7b5015004ccb PHB partial Cinnamon
7d3346dd1efb0b7fe00a60b9 XDMG partial Cinnamon
f2aa28a5d262f0f699352f8c DMG unsupported Circlet of Blasting
5283aca792f9555999240379 XDMG unsupported Circlet of Blasting
9b214217d37ddd58d50c66c9 WDMM partial Circlet of Human Perfection
5bb5f7e3657dace2cba6202a DMG partial Citrine
50dde9a72657ca1b13aa3002 XDMG partial Citrine
e62740f355165fc90a884950 SKT unsupported Claw of the Wyrm Rune
  e84150ad74c4d654d09b1c8f SKT unsupported Wyrmslayer
  af53a4888ec2418954100d94 SKT unsupported Wyrm Shield
  f5ab1fa310f6c7512e32fa5b SKT unsupported Wyrm Ward
4b80bdf5cf922cc97e314964 PotA partial Claws of the Umber Hulk
3afe6f132d3ebacc12a22c2d ERLW unsupported Cleansing Stone
ad6273ca65708df8b552be63 PHB unsupported Climber's Kit
e02a20882c08bf60639f14ef XPHB unsupported Climber's Kit
d336205ca94b1c030542b0e4 DMG partial Cloak of Arachnida
477ad6556d25849ecb415d5f XDMG partial Cloak of Arachnida
  75c9fd3f018af6b710aee6b4 XDMG unsupported Poison Resistance
  1e5c8e2fb3097ce82de3e122 XDMG unsupported Spider Climb
  886abf8e9a4a3fa1d560f0b4 XDMG unsupported Spider Walk
  c855e09f2a54be695a5cde13 XDMG unsupported Web
bf6e5200f8d4a87a4c9597ec WttHC unsupported Cloak of Billowing
  aba3ef4e77a240e4012e6f8a WttHC unsupported Special Use:
e2c37a71ca3d942adb729dcf XDMG unsupported Cloak of Billowing
5681e4ae491d037a061b3ff5 XGE unsupported Cloak of Billowing
d577cb678c8f052541a8117a DMG unsupported Cloak of Displacement
189475a89e57ddec6034eb0d XDMG unsupported Cloak of Displacement
fee8529f935bf0a95a7f806e DMG unsupported Cloak of Elvenkind
6418fb68d469af1742c1c583 XDMG unsupported Cloak of Elvenkind
b85d8b6fde6ace44e64e027d DMG unsupported Cloak of Invisibility
d6db3deccf27609218858118 XDMG partial Cloak of Invisibility
3d61ae1f1e1b377c5a2b3bea XDMG unsupported Cloak of Many Fashions
66926b2b632ccb2a323951ad XGE unsupported Cloak of Many Fashions
1cb81fcf3e44246c71fce18e DMG partial Cloak of Protection
8e0db2dd196d425dbef7e25c XDMG partial Cloak of Protection
96775ff4d93fa0de66c58d33 DMG unsupported Cloak of the Bat
b272e579c133c5a8aac9175c XDMG unsupported Cloak of the Bat
16368a10960195555adedda9 DMG partial Cloak of the Manta Ray
9013f8be19364b0454c699cc XDMG partial Cloak of the Manta Ray
f90b04524cbab3c1deefe250 XDMG partial Clockwork Amulet
81361ebd7d72eabe295c3c18 XGE unsupported Clockwork Amulet
f3db5ee9a0b21db9c731ab2e SKT unsupported Clockwork Dog
febf2b1b3db7bf7a65592703 DMG partial Cloth-of-gold vestments
4c0896bf7a8db70aa7f15e94 XDMG partial Cloth-of-gold vestments
a7c466ace205d473486cf86f PSX partial Cloth-of-gold vestments (Legion of Dusk)
24a5963c6f44eb90bc2d3863 XDMG unsupported Clothes of Mending
e098de389117edade1e12e8a XGE unsupported Clothes of Mending
fffa0f8deb53ce1117d8c6f3 IDRotF unsupported Clothing, cold weather
62134d4a7cae98be7ae23a81 PHB partial Cloves
a613387bc8c7e2e8101171f1 XDMG partial Cloves
f80692f26f1fc3d49c62214c TCE unsupported Coiling Grasp Tattoo
  2b4249032f8f03e3fb2daf19 TCE unsupported Tattoo Attunement
  9447ef0374637c58998fd296 TCE unsupported Grasping Tendrils
59a8b88e9c53b0d72cb4cb56 AI unsupported Coin of Decisionry
  9c9b76cd53afddf080b1b1f2 AI unsupported Better Odds
0d05da65c48b361dede9686e EGW unsupported Coin of Delving
ea83f5bab6a9c8e9cc9cf03b TCE partial Cold Absorbing Tattoo
  c7acc4e91e9cc7fd68f9fada TCE unsupported Tattoo Attunement
  1a52685977dbdccfc691cc7e TCE unsupported Damage Resistance
  371654c4b638c2c04f993f9f TCE unsupported Damage Absorption
e9cabf2237df79de433809d3 BMT unsupported Comet Card
29be8d9051fff583e7d81382 XMM unsupported Command Amulet
a004baa2fa23c1998914c0bc PHB unsupported Common Clothes
0532cfb0d789404f35be1307 ERLW unsupported Common Glamerweave
04001c3f68a63c56d241d7a2 XPHB unsupported Common Wine (bottle)
0de3c4621794fa09a7da717f PHB unsupported Common Wine (pitcher)
e260a13a92969ff7fc9900f5 PHB unsupported Component Pouch
9cc78e736c37f1f3b3306f09 XPHB unsupported Component Pouch
b9de95a005d0ac1561921676 RMBRE unsupported Concertina
afe87cd573f91004a949feba TTP unsupported Conch of Safe Rest
3091400b5111912934e10874 SKT unsupported Conch of Teleportation
674812ae20274c00cc3a4902 QftIS unsupported Concussion Grenade
6b90b68ecc2145edea6a8d01 CoA unsupported Condensed Order
22f17879631b61644a9122cc KftGV partial Constantori's Portrait
  704480064a4a9bbf22fae49a KftGV unsupported Sentience
  f1f5250315abb055e588d64c KftGV unsupported Personality
  c790493a2de5fe5f02849a23 KftGV unsupported Wealth of Information
  901ecc9401d9686531387803 KftGV unsupported Guardian Portrait
bbf190f90fa366e85abf5647 PHB partial Copper
682da4620ca2c266b513fad5 XDMG partial Copper
8c0e0ac3035f355a10128124 PHB partial Copper (cp)
e8f1b9ea04254e3e28f9570c GGR partial Copper Alms-Coin
839ef9e1e113729359d81338 DMG partial Copper chalice with silver filigree
69d756c3115ed15f7ed65a0e XDMG partial Copper chalice with silver filigree
c9e4e409c92929bea3e604ce DMG partial Copper Dragon Scale Mail
ff9eca925d4e2e9baca733e0 XDMG partial Copper Dragon Scale Mail
78c16efbd46ad3531fd9ba67 PSX partial Copper stein with silver filigree (Brazen Coalition)
12ba509e89816e0c0a2c1333 GGR partial Copper Zib
09163476fd48fa43dec56c4e DMG partial Coral
9226a6b64ffd6b74910615a6 XDMG partial Coral
3a83fbae50757a9cab4b12db XPHB unsupported Costume
6670d222ec635c5fff8ac658 PHB unsupported Costume Clothes
c6d9ee0ae0226754d83e23a9 PHB partial Cotton Cloth (1 sq. yd.)
dcc94304419d5506c60e5b9e XDMG partial Cotton Cloth (1 sq. yd.)
5b5fc5b3e2d757a173529f3c FRHoF unsupported Covered Wagon
99b860e06f57ee510d9cfccc PHB partial Cow
34c246d5b03070d14a39ed7d XDMG partial Cow
daae2d51e8a7a8bf3130bce9 CM unsupported Cracked Driftglobe
2421ca232247ef36c06fc8db IDRotF unsupported Crampons
fcc4355c98694b02f7abeaf9 TCE partial Crook of Rao
  8c32d0948034b8df19ab4020 TCE unsupported Random Properties
  e9603067f6d5847118e0f210 TCE unsupported Spells
  69d59dd99a95555d96aaaa5d TCE unsupported Absolute Banishment
  3b835dcb5ddc1854b821a687 TCE unsupported Failing Matrix
  ba94bbc1447b57d7e0d84123 TCE unsupported Iggwilv's Curse
  186d7824dea80333c53ea694 TCE unsupported Destroying or Repairing the Crook
66e052f7474ef0c6d0fa95cb PHB unsupported Crossbow Bolt Case
38b6a4b1999609d89675d2fe XPHB unsupported Crossbow Bolt Case
228f1b450550acea7098a82b PHB unsupported Crowbar
0711471d7fb517f9a4b77264 XPHB unsupported Crowbar
b7020ac87dab92743640a96a FRAiF unsupported Crown of Horns
  345511a80f8f1b7f1b4e52e7 FRAiF unsupported Cursed
  f14ec97e522572ac1f7baa23 FRAiF unsupported Bound
  261dd072f3c6a7cf4dc0e89b FRAiF unsupported Cruel
  0e4e4f83a02ed474cb2b8a2b FRAiF unsupported Doomed
  974939be8b72ea93b92a1e4d FRAiF unsupported Cone of Undeath
  3415fee7a987ac176a55d721 FRAiF unsupported Damage Immunity
  5ca3f407946a599e11c6bf7b FRAiF unsupported Fear Aura
  a4549bfa33cc4ce18aabc312 FRAiF unsupported Myrkul's Hand
  8fee1d607ffe1ff9155600d1 FRAiF unsupported Teleportation
  799832bc2b260e044b82dec4 FRAiF unsupported Random Properties
  3c3387ecafded6afe3eb9ec0 FRAiF unsupported Sentience
  7385f3792032044dbbeedf74 FRAiF unsupported Personality
  985b56dc369c04212c67fdcd FRAiF unsupported Destroying the Crown
67b3a7814c350f568d0a5d10 VEoR unsupported Crown of Lies
  bc6cf1629e16f94cf9261b5c VEoR unsupported Random Properties
  835cfd6c095325cf41cb769b VEoR unsupported Perfect Disguise
  5a5cfc51b64a550cf3ba46fd VEoR unsupported Destroying the Crown
6a9895f86904ddff21c6613b IMR unsupported Crown of the Forest
4e97f9c494348c3b8abf7175 BGG unsupported Crown of the Wrath Bringer
  02996dcc86fa35332f167d0c BGG unsupported Invoking the Rune
8410387219e3186dd86a3fc2 BMT partial Crown of Whirling Comets
  b01629977ce0b38722f19072 BMT unsupported Star Flight
  6f37d3ddb56d4ce86489a14e BMT unsupported Starlight Strike
  23fae5927131078f547b8757 BMT unsupported Whirling Hail
7c7cdf5a150d161ef5c4b6aa CoS unsupported Crusader's Shortsword
057e31448815e1b935e590cf DMG unsupported Crystal Ball
6d7f0b578c09a65d34a952e1 XDMG unsupported Crystal Ball
32557d8d12cc3b54103aba2a DMG unsupported Crystal Ball of Mind Reading
199611cfab1c323fde470d91 XDMG unsupported Crystal Ball of Mind Reading
f30e3f6d0b3a15f0978f5165 DMG unsupported Crystal Ball of Telepathy
3a1625ae56c005edfc0d3003 XDMG unsupported Crystal Ball of Telepathy
e58b2f9b7df50b65b51b59e9 DMG unsupported Crystal Ball of True Seeing
5f9ce6279c78bf5c42415a56 XDMG unsupported Crystal Ball of True Seeing
bb652c0120c3a99125de9fa1 TCE partial Crystalline Chronicle
39b907c56ea2825f38f0ad57 DMG partial Cube of Force
f94052cd09cf121a35d12c4f XDMG partial Cube of Force
a92d739e03c951148d257b1f XDMG unsupported Cube of Summoning
3d38d20478bd2d162ca9a291 DMG partial Cubic Gate
f4ddcc4a7ac18f078eea4d82 XDMG partial Cubic Gate
  d76e77b05ffd6bfdd6cad3fc XDMG unsupported Gate
  f71812a41e47f7274e2f4a0e XDMG unsupported Plane Shift
b9a73796eb4c6698a422a50d SCC unsupported Cuddly Strixhaven Mascot
2cc3a30fd35065204d927d59 FRHoF unsupported Cult of the Dragon Trinket
7213b981ef88da1513c8d755 HotB unsupported Cultist's Robe
cea7f34021f30211d50f105a GoS unsupported Cursed Luckstone
  694b863bd7e74db52c13a079 GoS unsupported Curse
a9186614fc466bafe2d40cb5 DMG unsupported Daern's Instant Fortress
eea6b5d1485a8fc141ef591a XDMG unsupported Daern's Instant Fortress
691b190818c667e9aa44a26e WDMM unsupported Dagger of Blindsight
15231ba32f0d9571cec98be7 WDMM unsupported Dagger of Guitar Solos
575461f2213c536d21e946f3 DMG unsupported Dagger of Venom
901339218fc5ec22333627eb XDMG unsupported Dagger of Venom
f6b0b5d8bac9b0291e0a05fe AAG unsupported Damselfly Ship
e950e5d034b1183076540e23 ToA unsupported Dancing Monkey Fruit
4742b69d12efb637060c319f EGW unsupported Danoth's Visor (Awakened)
  b5e4cb11fa35ade508888e90 EGW unsupported Awakened
  19a57ae883445c6b6b6cb76a EGW unsupported Dormant
efa1a941af5e2ec2d86bef81 EGW unsupported Danoth's Visor (Dormant)
  fbd994a2996c7febe74c3883 EGW unsupported Dormant
c47e2fc51b385a9f9b1507a9 EGW unsupported Danoth's Visor (Exalted)
  99aabb5ae8126246ee9ae090 EGW unsupported Awakened
  ba2a40cb63aa58b093795470 EGW unsupported Exalted
  f88185375f33d5c96e46c491 EGW unsupported Dormant
1be4998068affc4ae768762f QftIS unsupported Daoud's Wondrous Lanthorn
  8404b0502b7abc205f9cd574 QftIS unsupported Random Properties
  44fc0c37fc015ce0e47b78ef QftIS unsupported Precious Fuel
  6afecfc4a0f49dc9a817da7c QftIS unsupported Revealing Light
  5b38caa02d74408e7ddbd965 QftIS unsupported Lenses
  4008019146ae088bec9973b9 QftIS unsupported Destroying the Lantern
879e8d93b6d4deea1d5a8c54 XDMG partial Dark Shard Amulet
  17ea68b53044dbdca889c179 XDMG unsupported Spellcasting Focus
  22035c7fe89ff3cefa6be5f6 XDMG unsupported Unknown Spell
b0610a9bb599c163652ada71 XGE partial Dark Shard Amulet
05dd159ac11f62eebb163a50 OotA partial Dawnbringer
  2517d285e319664cfa84db4f OotA unsupported Sentience
  b52aefb113c3f98f62a92e11 OotA unsupported Personality
889951dd67d60e75da529d81 FRAiF unsupported Deathdance
f4dc05eefd3c78c47e5c1e63 DMG unsupported Decanter of Endless Water
3ceb39b775f599c8b429cf9c XDMG unsupported Decanter of Endless Water
  984ddeab87b82841b152d377 XDMG unsupported Splash
  e74385020251adacfdbe7d73 XDMG unsupported Fountain
  222d19d26fa7da8927751a7d XDMG unsupported Geyser
86ecac897c48290331f18e62 BMT partial Deck of Dimensions
  ea8273b6ba79e08f7c3f83dd BMT unsupported Marked Card
  912341d7f94c75720c3c52d3 BMT unsupported Riffling Portal
  80ecf37283af9a5026c8df0b BMT unsupported Shuffling Stride
50af76f84661985a1568b114 DMG unsupported Deck of Illusions
00933409010ed755301a691c XDMG unsupported Deck of Illusions
bfb603c2efa82606e5663cc5 BMT partial Deck of Many More Things
  ae176c352d5854247b8ca1aa BMT unsupported Aberration
  e5fa0db63b136daf4c71fe2d BMT unsupported Beast
  90c76c513137ce68fa5d4eca BMT unsupported Book
  b00eab66f0b15501d7e06216 BMT unsupported Bridge
  68ca80e29b329825e3bc9a5c BMT unsupported Campfire
  f04fe5a498f61473c39d03f7 BMT unsupported Cavern
  dba5b42ccf5d5da5b283db64 BMT unsupported Celestial
  a7ec95d2a2d9198ceb8edacd BMT unsupported Construct
  f2d928ed0dba83f2b2373ef0 BMT unsupported Corpse
  0bb53bd3046d95102bcbe5a1 BMT unsupported Crossroads
  e51f74f1518bdb73713e984d BMT unsupported Door
  4ba86f74f36f10c1972b42a5 BMT unsupported Dragon
  bf415dad6bdfa93bee9b4694 BMT unsupported Elemental
  32fbce76fae0293c08eefb73 BMT unsupported Expert
  264324f1cc1f648873b32a33 BMT unsupported Fey
  50ff82551efcc68c8f4102fb BMT unsupported Fiend
  dcb9bc74f552407825b68330 BMT unsupported Giant
  0d0eaeae9963d92e5759b164 BMT unsupported Humanoid
  5826e7c899682772883d279c BMT unsupported Lance
  c77b7f8f7e9d9c99c34179d1 BMT unsupported Mage
  e5c44b7e8bcff26a7e3e6cdc BMT unsupported Map
  fbe86da7b435409de24a3b22 BMT unsupported Maze
  5274afac5f2ac2f53ce0a6f2 BMT unsupported Mine
  92fd61cb1d4d33b8919e9ca6 BMT unsupported Monstrosity
  b660ee42220b67f008426b19 BMT unsupported Ooze
  36ad77599509858f41f84dd2 BMT unsupported Path
  5fb99673189340b92166cd95 BMT unsupported Pit
  6eb0ab5ae2ea81d7f9df1c26 BMT unsupported Plant
  8248966c14d55ae05e9e9d2b BMT unsupported Priest
  113f4a9a68757ac5810f27dd BMT unsupported Prisoner
  d7f98e1b969baa0402b47d9f BMT unsupported Ring
  c6932252131cd41724ca6e14 BMT unsupported Shield
  9a22c93fef644fa768d7b878 BMT unsupported Ship
  6a8ae1db73f59c2a1b12f931 BMT unsupported Staff
  fc258799910d6b7b209bc180 BMT unsupported Stairway
  0ab8c70380ea377cb297e00d BMT unsupported Statue
  d66fe4e0f8a085c987249271 BMT unsupported Tavern
  d9f00acc3c7287ad47082b92 BMT unsupported Temple
  3e302d77e5d879f2fc582973 BMT unsupported Tomb
  a666814d2c6293cbaa3cc6ca BMT unsupported Tower
  dd670a3e5d6d5650686fa714 BMT unsupported Tree
  161f0d6f17b85291599d6231 BMT unsupported Undead
  6d6149c343842f8c364385bc BMT unsupported Warrior
  6c9f4a06bd51c5d89f94f529 BMT unsupported Well
3ad4c3ffc101dcff496bdf71 BMT partial Deck of Many Things
30ed8352ff537113d2462935 DMG partial Deck of Many Things
  6dc9acff76c8417dc5ec482e DMG unsupported A Question of Enmity
  f084fbe538903b8bcf00e104 DMG unsupported Vizier
  accad6f0be55309e35106cfd DMG unsupported Sun
  d7fee2cfa7f51046f4f6bbf3 DMG unsupported Moon
  74f99825789273fd37c9dfc2 DMG unsupported Star
  6f2417c5dffbc828cfe8976f DMG unsupported Comet
  4a17e771579f7e34a7f43002 DMG unsupported The Fates
  46e72075babac5dd952f06d2 DMG unsupported Throne
  973784252ec5469c9a85f211 DMG unsupported Key
  91acedf84c05ad610e682d33 DMG unsupported Knight
  b35e5149dca32e716cb38ada DMG unsupported Gem
  2dfe9f5be445b39e058e8a0c DMG unsupported Talons
  d02937e73b5569703acc93b9 DMG unsupported The Void
  5be259284d81192753c02a92 DMG unsupported Flames
  bbcf481823236deec4fc7996 DMG unsupported Skull
  0c61241e67dd7420c4f4d771 DMG unsupported Idiot
  9bd688bb1b5cea058dbd3294 DMG unsupported Donjon
  af272ede8535754d5ebc7ecc DMG unsupported Ruin
  756a53c7cfdb950a19b4fee2 DMG unsupported Euryale
  9ae518ede79c2dc0cf5861b4 DMG unsupported Rogue
  535ced56b4329446d587af03 DMG unsupported Balance
  781c9e0e2c3c2fe443d3591f DMG unsupported Fool
  b2afa3b218d49de163459d31 DMG unsupported Jester
e1b114d796c14de8f68715e6 XDMG partial Deck of Many Things
  4d59e2327ac54a4b12ae7086 XDMG unsupported Balance
  05aeab1c22a206a92e6a3f6c XDMG unsupported Comet
  6f83232c2055fa8b00d61894 XDMG unsupported Donjon
  19ce69c63fa0bd5614ae6730 XDMG unsupported Euryale
  c8c9f291bf856f7911745f63 XDMG unsupported Fates
  4ba4d4875388aea4fa00c9c9 XDMG unsupported Flames
  b0d71cb8db60a4abed0ed58f XDMG unsupported A Question of Enmity
  f1a2098f36ba648dbdc7ad5b XDMG unsupported Fool
  93d2a7918e16a6300a47ec73 XDMG unsupported Gem
  f702034446cd417984e6382a XDMG unsupported Jester
  04e6ad9e18b769549a68c0c8 XDMG unsupported Key
  81e892540a9998ab1b7dd375 XDMG unsupported Knight
  8611995c3e44d5beafe1641f XDMG unsupported Moon
  105bb26d6e037b81a624c728 XDMG unsupported Puzzle
  e3953d6a7d309ac63f567ba1 XDMG unsupported Rogue
  6d455af84bb2c69bfa135cad XDMG unsupported Ruin
  2a80762ae4c2d8106b526e3a XDMG unsupported Sage
  663bfd7b83f94096e5ead3ca XDMG unsupported Skull
  3be5b09ee68b661ed79bee43 XDMG unsupported Star
  b1937020848292f435257010 XDMG unsupported Sun
  5047760dc38905bb0d6eef5e XDMG unsupported Talons
  e8e845e11aee7bd54645f341 XDMG unsupported Throne
  01cce81380f50475e38d9350 XDMG unsupported Void
460860d9813bc00037d0bd22 BMT unsupported Deck of Miscellany
9dc0aa1a2e3e61396eda3e91 BMT unsupported Deck of Oracles
6787bf921f74a61cd61e9de1 LLK partial Deck of Several Things
  0745263b915c80e8d67602e1 LLK unsupported Balance
  e68c2e9f04dd78ff66cdfe06 LLK unsupported Comet
  d75dcb4a8542b9ba8db98f01 LLK unsupported Donjon
  50c864daa176dddfadbdb54f LLK unsupported Euryale
  538fd118906a8ef842b02369 LLK unsupported The Fates
  7618209e72534095a1978a24 LLK unsupported Flames
  f2c13a90c10b9f2c4ff6e032 LLK unsupported Fool
  de581ce27385807af04bf07d LLK unsupported Gem
  dce8a588a398fb499ffceabb LLK unsupported Idiot
  5d6b27a168eb486947fff1de LLK unsupported Jester
  557e0e011f5c97b25613944e LLK unsupported Key
  0f5230f33749a05a93155db3 LLK unsupported Knight
  256d807fe23b317368f9f241 LLK unsupported Moon
  ac8dc92164a56ff0af1a6fd6 LLK unsupported Rogue
  d77047a353d9106922d663f0 LLK unsupported Ruin
  d2b57b379467e40b907af6a0 LLK unsupported Skull
  d68c08ceda3aa5c1c34a9859 LLK unsupported Star
  39fc3b0b2a5d2247030c5f34 LLK unsupported Sun
  4fa823fa7bed03db0f23c221 LLK unsupported Talons
  9fce8534594f031bf57bf3f0 LLK unsupported Throne
  3d0d1832ff5c11035393f1b6 LLK unsupported Vizier
  e79327dd9562ed90d1f3488a LLK unsupported The Void
  31b61f8e07e9eb46542ed8d6 LLK unsupported Using the Deck of Several Things
6191c50d9c9acd757f0edb25 BMT unsupported Deck of Wild Cards
c7e2720d1bb270f5cd5185ae BMT partial Deck of Wonder
  6d0c7a288874c0ab20eb4b0b BMT unsupported Beginning
  29005361db706308051897db BMT unsupported Champion
  84aefff4094f114879f61919 BMT unsupported Chancellor
  b5698a486f4f9de4e6ce1781 BMT unsupported Chaos
  252f1695ad6c198e24519ba6 BMT unsupported Coin
  8efe124cb1321e598c5edf73 BMT unsupported Crown
  7073b7972f25768cbe25b2fe BMT unsupported Dawn
  de6f63f78d2aec49269dad23 BMT unsupported Day
  30aacd9209c8154ffacfa25a BMT unsupported Destiny
  497724b48c2b10bada0cc3fd BMT unsupported Dusk
  f3baf411a66796eb15e3dec2 BMT unsupported End
  78889fd8b2f5a5e32fee6054 BMT unsupported Isolation
  122e52bcc1c9f6eeba4366f4 BMT unsupported Justice
  3dd25ce7a3cbd65f7ea96ef5 BMT unsupported Knife
  18fb0ab5ce1e9aa5ba68bfce BMT unsupported Lock
  5129a0e449788222885379ff BMT unsupported Mischief
  9d11a88c79d57130669fc8b5 BMT unsupported Monster
  fcbc54394598715ad767e14b BMT unsupported Mystery
  045426452d2a3cb943a61738 BMT unsupported Night
  677ce1c00c9a1c99e32641fb BMT unsupported Order
  a4159304c3747fe6da050aa0 BMT unsupported Student
  6da1b9922436a233a94ec232 BMT unsupported Vulture
9d9c98059c087d6709cb8a84 MOT partial Dekella, Bident of Thassa
  19cfb3227f12e6c7a04ab7ab MOT unsupported Bident of the Deep
  e47353d51df059a6eeac5850 MOT unsupported Blessing of the Deep
  7c4723a490e0e03f649e9d77 MOT unsupported Piety 10+
  195a066dc7477d3c828bf900 MOT unsupported Piety 25+
  2dda385a1c72e2d96691a7d9 MOT unsupported Piety 50+
  44f9887f2bf09b67698e877a MOT unsupported Command the Deep
  a9f6e125e2d461134286a5b0 MOT unsupported Aquatic Metamorphosis
  d4a9e1d9abc3d892a6f21aa5 MOT unsupported Destroying the Bident
8f216602efdc94e1287453f4 BGG partial Delver's Claws
  e3a827675c4eca52da5d7664 BGG unsupported Invoking the Rune
49b0f299570d056e84e483a1 DMG partial Demon Armor
  182b0891a970ab8db3b8c7ea DMG unsupported Curse
1e2701569c7394fe66d3d6bb TCE partial Demonomicon of Iggwilv
  9fcca3026e02cbc46622d4e7 TCE unsupported Random Properties
  eb0c901c7ed504d573a5d9d8 TCE unsupported Spells
  cdee5e85226a663a0ccde89a TCE unsupported Abyssal Reference
  a896f27ac9c131642be1e68b TCE unsupported Fiendish Scourging
  2f451b3edbc132bf8d63acf5 TCE unsupported Ensnarement
  57a95ec1fa48bd6010cb853c TCE unsupported Containment
  584b5ff8446d6598f993b270 TCE unsupported Destroying the Demonomicon
4ddee388306fcc798dc889c2 XDMG partial Demonomicon of Iggwilv
  41ab161d83d01fc107bbcaf2 XDMG unsupported Abyssal Lore
  a0f4b1cfb97f9c5ae8f9eae0 XDMG unsupported Containment
  f14b96ff9e3d336595c5f7af XDMG unsupported Ensnarement
  819c4263d8c4096acde70b08 XDMG unsupported Fiendish Scourging
  5fac4ec219145af83290d35c XDMG unsupported Random Properties
  1b60f4d8e48544adb00313b3 XDMG unsupported Spells
  48836d0f5ba2c2dcbb2b76bd XDMG unsupported Destroying the Demonomicon
c49c1166f916c9edd727b10b FRHoF unsupported Desert Clothing
3749156bfb36504672d095c2 XDMG partial Detailed, life-sized dragonborn skull cast in electrum
46ded2f66c2ccf3508667aa7 PotA unsupported Devastation Orb of Air
  f3a0a0a5d84a712e49fa1e18 PotA unsupported Air Orb
265514078e98865fb963d7ad PotA unsupported Devastation Orb of Earth
  a69e57612ba6e864f1e0a297 PotA unsupported Earth Orb
23fac12d5f62854bc7473f32 PotA unsupported Devastation Orb of Fire
  d71c2b99622fab3a3f3881fa PotA unsupported Fire Orb
68d9f5c9cde1f3431028c896 PotA unsupported Devastation Orb of Water
  7619aeb0c555895db49580c8 PotA unsupported Water Orb
0b3711a15ec760a966de1460 FRHoF unsupported Devil Mask
66c1f6a694bedef7ce7e95e7 ToA partial Devlin's Staff of Striking
85e1c199273f8f0b0751de06 TCE partial Devotee's Censer
49359a42f765d968d797e228 DMG partial Diamond
e482e959d72f83f58d86a3ee XDMG partial Diamond
240ae9013554186139e42931 PHB unsupported Dice Set
e15710ca2449aff320423441 XPHB partial Dice Set
  44eee7c94213d15e27724a65 XPHB unsupported Ability:
  ac267530ac5e8bdb71604f91 XPHB unsupported Utilize:
ba4a0324ba437309c6dd742c AI partial Dimensional Loop
  ba85529c07f497057a0c008b AI unsupported Dimensional Cloak
  df9f9348719d4a8285146443 AI unsupported Fold Space
  0231bb6ff1c1354b4e9485a7 AI unsupported Part of a Whole
2225ac6e72079cf54ea14ca3 DMG unsupported Dimensional Shackles
0d5c165b87458ea2cf5d918b XDMG unsupported Dimensional Shackles
94a10cd0180da2b3cd549b2e GGR partial Dimir Guild Signet
91b1ee866c122c0807ae3c0c GGR partial Dimir Keyrune
5ac8f844f2fc1cc0a60c2a98 PHB partial Diplomat's Pack
fb29a586e27e84c92a004a0f XPHB partial Diplomat's Pack
d0ee59c068e474f64ae57ec2 PHB unsupported Disguise Kit
fab6444b0818cdc55148164f XPHB partial Disguise Kit
  03a81d676945f85ca77e30d2 XPHB unsupported Ability:
  292caed567e51862aa45ec9d XPHB unsupported Utilize:
  e38587f272d0383cddbcf378 XPHB unsupported Craft:
bc40dc0701490407347050d0 EGW unsupported Dispelling Stone
2778cae55bf27c6f182d6e10 ERLW partial Docent
  de7b1c1058fb9a08ba7e1f39 ERLW unsupported Sentience
  fcd9b11bb624dc921cf943ba ERLW unsupported Life Support
  202bd6f43c7b8a762a92d7b4 ERLW unsupported Random Properties
  f68c17aaa89fea45c3a1e866 ERLW unsupported Personality
df41f9d3b0127c043feb254f AI unsupported Documancy Satchel
  3fa3b0b4fcf5993a4c8408f8 AI unsupported Satchel of Holding
  44577eeadbb4d0c5a6ef0f9f AI unsupported Scroll Humidor
2664bb539a3f082207309a43 WDMM unsupported Dodecahedron of Doom
300cb36b16b3223d81e3c6c1 IDRotF unsupported Dogsled
327c0d7ed65ac44cb13d336b BMT unsupported Donjon Card
4af5ff6117c3339b19865202 BMT unsupported Donjon's Sundering Sphere
  26589b2ccaa72981890f464b BMT unsupported Dimensional Anchor
  afe1ed790f532844a0c81efa BMT unsupported Isolating Smite
545ea7a9856ea1ffccffd829 PHB unsupported Donkey
ee520aece27aafccde434410 XMtS unsupported Dowsing Dagger
fb32d607acf660495143d5c3 RoT unsupported Draakhorn
564361b027018ac249bd5d74 ToA unsupported Draconic Longsword
f35701940b4b00d72f82d436 PHB unsupported Draft Horse
7203e56aadc885e30d81a99a XPHB unsupported Draft Horse
253c6a95054398565dfd2c53 WDH partial Dragon
6a0cddcf939e7f3b369bee86 PotA unsupported Dragon Sensing Longsword
2da64a5a3462b484f2025c15 SKT unsupported Dragon Thighbone Club
8157c272efb80d22a5eebcfa ERLW unsupported Dragon's Blood
fd6fdc441e24948ade8db365 PHB unsupported Dragonchess Set
bc181dfc89c9b553030c7126 XPHB partial Dragonchess Set
  c1e665d46eb92ede5f44bb0c XPHB unsupported Ability:
  83d9d998c1a0ebd07968a7a4 XPHB unsupported Utilize:
e221367bff49b6d2d768ccca HotDQ partial Dragongleam
5b6124b84e1f2a1fddb500c3 LMoP partial Dragonguard
cc86becc8d2a1f65d759bdf4 PaBTSO partial Dragonguard
c3452756fdbd86cd15158430 WDH partial Dragonstaff of Ahghairon
34349901c147ef53e609d0b4 RoT unsupported Dragontooth Dagger
  7074f57fc6a92d85fe7afee4 RoT unsupported Draconic Potency
69e38a9083149d222df40d36 WttHC unsupported Dread Helm
  a236dc21477c15af659debba WttHC unsupported Special Use:
d889d3caa943872d75c9173e XDMG unsupported Dread Helm
98fea1ccbeba201f54e055d8 XGE unsupported Dread Helm
75fdc747a02415f9c56e4342 ERLW unsupported Dreamlily
4ddd918e4e49b4bce9a56720 DMG unsupported Driftglobe
f338cd6a76e2f341c710a665 XDMG unsupported Driftglobe
4227505c78e6809fab910129 DMG unsupported Drow Poison
5a2ea9c8e783325ded6fb0b1 PotA partial Drown
  83985c82f7411e173b136444 PotA unsupported Water Mastery
  e9cf030e3ff29d0600753515 PotA unsupported Tears of Endless Anguish
  62b755fae1496de891d42fd0 PotA unsupported Flaw
faf6a66f83e1811e856cd3f8 PHB partial Dungeoneer's Pack
b72c77348d78ae35196827d5 XPHB partial Dungeoneer's Pack
cce5c51e09d8c020ac55260a TCE partial Duplicitous Manuscript
888cb9d79417d038258ec3f7 EGW unsupported Duskcrusher
8395025035c54b5ebbacb17d WBtW unsupported Dust of Corrosion
a8fe4c10aeb644a2f019d119 EGW unsupported Dust of Deliciousness
c26d5fec6306ab70a5df7016 DMG unsupported Dust of Disappearance
797e281fc778f37862ba1f37 XDMG unsupported Dust of Disappearance
2a40d2ad5cb16fa0bcd4ccd6 DMG unsupported Dust of Dryness
deacbe82eeb0cb267dad6ff4 XDMG unsupported Dust of Dryness
aea4b7e45f655921f4a471e7 DMG unsupported Dust of Sneezing and Choking
abb8acec7ca386e519b25b72 XDMG unsupported Dust of Sneezing and Choking
8d24dc3180a6fcb0f3da832e IMR unsupported Dust of the Mummy
f147408d707462a22275fde1 DMG partial Dwarven Plate
e43c29833edab7314c652145 DMG partial Dwarven Thrower
6398b5b6ba952af6757e9326 XDMG partial Dwarven Thrower
3985b9083dc7f2972299134c DMG unsupported Dynamite (stick)
7197954067b421ec72af413c XDMG unsupported Dynamite Stick
20dd50d92242d420b9de7481 ERLW unsupported Dyrrn's Tentacle Whip
  d7a06eb12cd8e4818d15cd7c ERLW unsupported Symbiotic Nature
c4c3b019ad36e5af16044bb4 TftYP partial Eagle Whistle
55de4f55c34720d6d50e2873 XDMG unsupported Ear Horn of Hearing
2bf3395dce84c9447d8309e1 XGE unsupported Ear Horn of Hearing
f66c6b3eeb053c0b3a9df8a2 CRCotN partial Earring of Message
a4f8b93f68911c31abac6bf4 ERLW partial Earworm
  9da957a3c55106b20bb656e8 ERLW unsupported Spells
  8af8ceb52019ccbcaf52fea1 ERLW unsupported Symbiotic Nature
c0127385ef395e771ea17cfa DMG unsupported Efreeti Bottle
96a449c19cd8941caca5f6a1 XDMG unsupported Efreeti Bottle
a3e6b670e97be03a0d64fdc3 DMG partial Efreeti Chain
44f712f4bc63d53fa3639610 AI unsupported Elder Cartographer's Glossography
1470720f34d11caac89a72f6 TCE unsupported Eldritch Claw Tattoo
  68dfe2cbdc8fce9814cb1562 TCE unsupported Tattoo Attunement
  ec8af3c098ab29085d442a9a TCE unsupported Magical Strikes
  d590784638be2add47b078ff TCE unsupported Eldritch Maul
14974fdd71099c1aa5347d99 WBtW partial Eldritch Staff
  cac2fb8ff005ae7f38199cf2 WBtW unsupported Eldritch Attack
  7c44edd1fd6765d8e4b73da1 WBtW unsupported Eldritch Escape
c6eb49e0dc92672fa292bcc5 PHB partial Electrum (ep)
14db8b40f999e9b41a0b410a GGR partial Electrum 50-Zib Coin
f48957baf3e784d69c64725c TCE partial Elemental Essence Shard
fd69736234ede2f6fc90acc5 TCE partial Elemental Essence Shard (Air)
  80f0b814a1ca6df3f90a5e3e TCE unsupported Property
3b7ec0081041fdd65e73c3ff TCE partial Elemental Essence Shard (Earth)
  e22a9ea3583ddc923f10778f TCE unsupported Property
345eb195e362ff9af18ce46b TCE partial Elemental Essence Shard (Fire)
  53ca1f48822e4a58464a5a8a TCE unsupported Property
5c9ab2eaea1f33c6f86ee7c3 TCE partial Elemental Essence Shard (Water)
  eb6cc49df577a1628ffb2414 TCE unsupported Property
82f887808c66b0ce2e16b163 DMG unsupported Elemental Gem, Blue Sapphire
eb1c2163d698b546f6038c87 XDMG unsupported Elemental Gem, Blue Sapphire
63763fdbea0bedcfbbd8dd5a DMG unsupported Elemental Gem, Emerald
217f326758930da2589d7145 XDMG unsupported Elemental Gem, Emerald
19047b0d5353387b2633f16c DMG unsupported Elemental Gem, Red Corundum
9cb0808a13f54ce13465a0cf XDMG unsupported Elemental Gem, Red Corundum
8b9dac22f92996c4cfbcff27 DMG unsupported Elemental Gem, Yellow Diamond
28b61fc24cdc5455d8c3104b XDMG unsupported Elemental Gem, Yellow Diamond
0207dc218cf65ac64b66fb1f PHB unsupported Elephant
6eeed588b6e8d53ae386abed XPHB unsupported Elephant
dfdf0565ec68c62e384bcf6c DMG unsupported Elixir of Health
1e20541ddaf63fdbe0676b41 XDMG unsupported Elixir of Health
5c89d7746b45702023c148a9 DMG partial Elven Chain
515cee888bbb52c0134487ec BGG partial Elven Thrower
2edf6b375084eaf2edc1a46b MTF unsupported Elven Trinket
2605405630a2c2ea4fc8c07b PHB unsupported Emblem
ef3577e01a649b2617aef8f0 XPHB unsupported Emblem
d9b10f587928f2c5b77164bc DMG partial Embroidered glove set with jewel chips
5cc7b3d4e8cf732973efc383 XDMG partial Embroidered glove set with jewel chips
8713f4ed0415a47a7e4a6a73 DMG partial Embroidered silk and velvet mantle set with numerous moonstones
cb1632a8b953140ac24bcde8 XDMG partial Embroidered silk and velvet mantle set with numerous moonstones
94eab10876e0be37f314ee01 DMG partial Embroidered silk handkerchief
3a46e25bedcabb511ed36ae8 XDMG partial Embroidered silk handkerchief
22926a38195c61bce1cf540c DMG partial Emerald
d69f556dd77493c756f6898c XDMG partial Emerald
7f14e8618acbeb59afc0e350 FRHoF unsupported Emerald Enclave Trinket
522bf2c5aadff63f1ccb6260 FTD unsupported Emerald Pen
0e92219da9b08916fad0fea5 LLK unsupported Enchanted Three-Dragon Ante Set
06ab2855581b89831da3ff05 XDMG unsupported Enduring Spellbook
7a204e703cc91e9759fd0fa7 XGE unsupported Enduring Spellbook
db39c3d0e22dc68f764a4425 XDMG partial Enspelled Staff (Cantrip)
af26f81868214b07a39165b7 XDMG partial Enspelled Staff (Level 1)
ab3917fe58d278261943a70c XDMG partial Enspelled Staff (Level 2)
d66aaff7abe8924839204ca8 XDMG partial Enspelled Staff (Level 3)
e8e920a2e81c7705c55cee85 XDMG partial Enspelled Staff (Level 4)
57469a444c673d33452c241f XDMG partial Enspelled Staff (Level 5)
944d35341c68d9992ef201e5 XDMG partial Enspelled Staff (Level 6)
7d4f1bf6c91e21caf32e5be7 XDMG partial Enspelled Staff (Level 7)
d01d9e81b01cf026d51cdd0b XDMG partial Enspelled Staff (Level 8)
2cc49c713685005bb751fcb8 PHB partial Entertainer's Pack
ef515dbd5a7d74934297c520 XPHB partial Entertainer's Pack
321b5f74d0e78e4a2e63403b MOT unsupported Ephixis, Bow of Nylea
  387b7e976b133f55d8876efe MOT unsupported Bow of the Wild
  1060b9991497027035b398f2 MOT unsupported Blessing of the Wild
  318709a9903c9f52cc4b77b1 MOT unsupported Piety 10+
  a633946214fbf58abd3c45d6 MOT unsupported Piety 25+
  dbb971614eed95ca42e59e5a MOT unsupported Arrows of the Seasons
  746d8f3fe4500145478b885c MOT unsupported Spring
  324058354c23a4b154c0bb6a MOT unsupported Summer
  11ce912271c3406682c11262 MOT unsupported Autumn
  a09f068db3c7f0c1e0017b2f MOT unsupported Winter
  1a424bce07155837e581ca1c MOT unsupported Destroying the Bow
07dd02dfbc032b49b83c9039 XDMG unsupported Ersatz Eye
10bb34a24fe3aef25aa81298 XGE unsupported Ersatz Eye
8e3969c90cc96d9088b97a53 DMG unsupported Essence of Ether
1fe0a52e73ca964c144ce690 XDMG unsupported Essence of Ether
44231a5748e8bdedd552dad8 BMT unsupported Euryale Card
e1210d357cc50aabc136b81e BMT partial Euryale's Aegis
  6aa2c0d52063b833a541db22 BMT unsupported Blessing of Euryale
  cd6c8be5ab9aa4c34e0c2be4 BMT unsupported Petrifying Heraldry
  38140205838732d4a5e47754 BMT unsupported Spellcasting
1351eb2f25ea4d59fc513e03 ERLW unsupported Everbright Lantern
93bc3c608f440d00cc8cca16 DMG unsupported Eversmoking Bottle
2f939fab4acb8e218716375a XDMG unsupported Eversmoking Bottle
9d85e6653c8d40ea7f32884e PHB unsupported Exotic Saddle
88f37e81e1133074a99c97ac XPHB unsupported Exotic Saddle
ebb0d1a7006bbbf664d35b6b PHB partial Explorer's Pack
01d9b0647d2c62d240abb584 XPHB partial Explorer's Pack
77070a6e9743797f6df69986 EGW unsupported Explosive Seed
89a9115476d8df34258a4837 DMG partial Eye Agate
f6475f415f123923b084c16e XDMG partial Eye Agate
640590309849ea7418035a15 DMG partial Eye of Vecna
  c978ad9dccb0ccb73583045e DMG unsupported Random Properties
  d74713ee221422d42639b707 DMG unsupported Properties of the Eye
  fd9f6308da787b4fd0631fb2 DMG unsupported Properties of the Eye and Hand
  14c8e33e5eb458279eb9adab DMG unsupported Destroying the Eye and Hand
55e11b4150255d5c2ecf531b XDMG partial Eye of Vecna
  0f4576324190e1950a7ef24a XDMG unsupported Random Properties of the Eye and Hand
  8a700c99a4c87da5aaa5ff45 XDMG unsupported Attuning to the Eye
  2b6216f74724f3afae6e210b XDMG unsupported Properties of the Eye
  fe8c26cb866686f7ac5b758e XDMG unsupported Truesight
  ad28d1e2b31f844d0dec0018 XDMG unsupported Spellcasting
  3a04600f56273ac076534eca XDMG unsupported X-ray Vision
  9421e0abe4a1b35a65de8a45 XDMG unsupported Destroying the Eye and Hand
5f18c2e67529cee59ed1365f XDMG partial Eye patch decorated with tiny blue sapphires and moonstones
0d2d4a1cff6bccbec0da6d18 DMG partial Eye patch with a mock eye set in blue sapphire and moonstone
8c071ca5d531ab8200988e17 PSX partial Eye patch with a mock eye set in blue sapphire and moonstone (Brazen Coalition)
a036e7d8dbd17aa2b6afe807 DMG partial Eyes of Charming
3db8f34f8214fc7bd800058f XDMG partial Eyes of Charming
1d55fe0876b7078584401b21 DMG unsupported Eyes of Minute Seeing
99fdaa67d1096b3fbca7679b XDMG unsupported Eyes of Minute Seeing
50a41e7c7f417193f66343f8 DMG unsupported Eyes of the Eagle
1c793c656ca2d5d3c719b6df XDMG unsupported Eyes of the Eagle
fd211b90ac24ea2477158722 WDH unsupported Eyescratch
7fe1cbc70c18e391ae2bc1bb BMT unsupported Fabulist Gem
  59610fd04f5119ecb5182cf3 BMT unsupported Counterfeit Coins
  2665f08ff3fb680f762903ef BMT unsupported Illusory Fashion
020221c8c297b067847c34b5 SKT unsupported Faerie Dust
c79ba252c16bad94c0bf7d7e AI partial Failed Experiment Wand
d61a37cf0d578056d5f51bac WDMM unsupported Falkir's Helm of Pigheadedness
cef591400d82f3fe2e60f16e BGDIA partial Fane-Eater
e145ebb33e37e48b92183324 AI partial Far Gear
  b47f5d2da05a0d3f596852ab AI unsupported Aberrant Ally
  2b1243b846fbbec7be0781fa AI unsupported Unnatural Bane
  6159a15076934b95e9c4149c AI unsupported Part of a Whole
7b522f47b564a39ea00e84cf TCE partial Far Realm Shard
a93388a99d47d795246c01d2 DSotDQ unsupported Fargab
8c9e637753d48052f20e345a BMT unsupported Fate Cutter Shears
  f3de545c22f14ece7524f663 BMT unsupported Ever Sharp
  0dcbceca428c3daf8c6717f5 BMT unsupported Sever Threads
161f5a572af8b43c234b2d8a BMT unsupported Fates Card
acd79917c34ef51b0ec2eb1c WDH unsupported Feather of Diatryma Summoning
f85f656dcd199da05fad3af4 ERLW unsupported Feather Token
2a40a8bc9968c16774dd1042 PSX partial Feathered mantle with emerald clasp (Sun Empire)
95cf4cd02f70eb443f4a22a2 PHB unsupported Feed (per day)
fe7fe36b4a7a9a8552b3aa49 XPHB unsupported Feed (per day)
dea8892882ba2e1bd0cef71b TCE partial Feywild Shard
89ea609834148e1232acaac3 WBtW unsupported Feywild Trinket
f18b08268a8967b40bc88a69 FRAiF unsupported Ffolk Sailing Ship
5a74a486bee05cb7882996b5 DMG unsupported Figurine of Wondrous Power, Bronze Griffon
  e8d61b95d4c38c415c078c72 DMG unsupported {@creature griffon||Bronze Griffon}
cad18394e7d224a71c488c68 XDMG unsupported Figurine of Wondrous Power, Bronze Griffon
  8b11b80baf73d8cd98c08946 XDMG unsupported Bronze Griffon (Rare)
8eabbe737b2361cb08ab1e8e DMG unsupported Figurine of Wondrous Power, Ebony Fly
  d85ccef5bab263ede3f32adb DMG unsupported {@creature giant fly|dmg|Ebony Fly}
8cd7982ee98b5901035dfad1 XDMG unsupported Figurine of Wondrous Power, Ebony Fly
  f4d7bfade4e7310108fefb9c XDMG unsupported Ebony Fly (Rare)
e2aaa356e48e4b8f3e76c7ad DMG unsupported Figurine of Wondrous Power, Golden Lions
  3353c50ed17036d858b437b9 DMG unsupported {@creature lion||Golden Lions}
b6440ad7dea52a170a726fc0 XDMG unsupported Figurine of Wondrous Power, Golden Lions
  6a7be4b53cf379d17fa13ad9 XDMG unsupported Golden Lions (Rare)
30c7726c710754121e60d512 DMG partial Figurine of Wondrous Power, Ivory Goats
  ce714cc341f8a0f20900befb DMG unsupported {@creature riding horse||Ivory Goats}
1c373cfbaf34c9f7e4e407fa XDMG partial Figurine of Wondrous Power, Ivory Goats
  58bdc2320ab70e0cb65a8336 XDMG unsupported Ivory Goats (Rare)
  da0a451be8a102c1ee41d89d XDMG unsupported Goat of Terror
  b0d97829dfcc8d17d8ca4dae XDMG unsupported Goat of Traveling
  75787dfe4600ea18900daa26 XDMG unsupported Goat of Travail
751ebbf4245b285587abb734 DMG unsupported Figurine of Wondrous Power, Marble Elephant
  8ea4af52091afbee9470f4f5 DMG unsupported {@creature elephant||Marble Elephant}
c4f15b547e5eb04177429ac4 XDMG unsupported Figurine of Wondrous Power, Marble Elephant
  e74b4608efcc0f4fa58984aa XDMG unsupported Marble Elephant (Rare)
b64b080aea7c71f2df57978b DMG unsupported Figurine of Wondrous Power, Obsidian Steed
  e4ca4e846a6c4f655093d6ed DMG unsupported {@creature nightmare||Obsidian Steed}
906a702e1c63f0058a67af41 XDMG unsupported Figurine of Wondrous Power, Obsidian Steed
  91a5ae51013a11ddf37f7858 XDMG unsupported Obsidian Steed (Very Rare)
82121e0a2b0e55d10e56c4ca DMG unsupported Figurine of Wondrous Power, Onyx Dog
  4ec51aeed60d8ce0580e9bf5 DMG unsupported {@creature mastiff||Onyx Dog}
98188b9e11f6fabe094010fc XDMG unsupported Figurine of Wondrous Power, Onyx Dog
  81a09202d8e98b96daafac1e XDMG unsupported Onyx Dog (Rare)
892681893264cab3c90b7f1b DMG unsupported Figurine of Wondrous Power, Serpentine Owl
  a61e585f236c3ae93c598a77 DMG unsupported {@creature giant owl||Serpentine Owl}
80eb7d56b0aa17eea38d3a1f XDMG unsupported Figurine of Wondrous Power, Serpentine Owl
  153a0d4e6bc3748751889bd8 XDMG unsupported Serpentine Owl (Rare)
f7d603e23167da0dda9d8fe6 DMG unsupported Figurine of Wondrous Power, Silver Raven
  b5c9673c3e8230b59380d8ba DMG unsupported {@creature raven||Silver Raven}
70835dfffd9f18b7660ea9a3 XDMG unsupported Figurine of Wondrous Power, Silver Raven
  9ca0809669b4d42d2d54bb24 XDMG unsupported Silver Raven (Uncommon)
c3785f7f9fc17c459b7265b0 ERLW partial Finder's Goggles
a9fdc39cc66ec9b57781c522 PHB unsupported Fine Clothes
b97fe5e473ba056613157cc5 XPHB unsupported Fine Clothes
1c44329022a5fbf472dc97a0 DMG partial Fine gold chain set with a fire opal
6fb1a3ed6544d73733c35f28 XDMG partial Fine gold chain set with a fire opal
c2d20854b9fac5f3443d4446 PSX partial Fine gold chain with fire opals (Legion of Dusk)
1fef23d7835c3ce96d8940f5 PSX partial Fine robe with dinosaur feathers and silver embroidery (Sun Empire)
4b92939190eb380d8104c619 PSX partial Fine steel rapier with gold filigree hilt (Legion of Dusk)
4fa8246a365df69475921969 PHB unsupported Fine Wine (bottle)
02518404e7e8bf029e0e9fdf XPHB unsupported Fine Wine (bottle)
8cc602ddf943c34adf2ca63a PSX partial Finely articulated jade glove (River Heralds)
80ea23c31e41b79796b7070c TCE partial Fire Absorbing Tattoo
  369e9023692d1577969db248 TCE unsupported Tattoo Attunement
  9d15b157af72f859db273df1 TCE unsupported Damage Resistance
  d18a5679e1fcf17428dc1043 TCE unsupported Damage Absorption
3b01fd8680fc1eaa5e831058 DMG partial Fire Opal
495d67631652604da8baa57e XDMG partial Fire Opal
e05fb478a5851baf71a5851c AAG unsupported Fish Suit
f6ed676a967c3b6387bcb567 PHB unsupported Fishing Tackle
02e04d8ec1a4ce112862ef9a FTD unsupported Flail of Tiamat
83ebb93c1d779cbe9a252375 TftYP unsupported Flame Tongue Shortsword of Greed
a98d95215222f9686325bd43 BMT unsupported Flames Card
2d585b86090f0b1e2457182b PHB unsupported Flask
45444f583e7dcc5f98ef1b1e XPHB unsupported Flask
58ccdee8ab48f9f33f23f142 PaBTSO unsupported Flayer Slayer
278b6f7fe89fd8a6f8c19d15 VGM unsupported Flensing Claws (Huge)
45b366b29163b515c2ac6a11 VGM unsupported Flensing Claws (Large)
50aea0a67798ee047a2489c2 VGM unsupported Flensing Claws (Medium)
0e42b5539baa674e1a69fc2d VGM unsupported Flensing Claws (Small)
e489db7fd3b4c4621cc4d592 PHB partial Flour
c14685e8d743bd4974c8a180 XDMG partial Flour
72c0a959c5dfba2cffdab7f2 MOT partial Flying Chariot
  ddb36733546fce16cfba5b8f MOT unsupported Chariots
510ee5e57b4d810c2e16d2d2 DSotDQ partial Flying Citadel Helm
  5cd7ebc0496a2e7c5735aef6 DSotDQ unsupported Transfer Attunement
  634be64d0de89ce4dc47ba59 DSotDQ unsupported Crash
8692f3d16a7f9cdc42b469f4 AAG unsupported Flying Fish Ship
4a2560066db0eb6ec55a542f FRHoF unsupported Flying Snake
b55aaba716408ba6a1643c36 DMG unsupported Folding Boat
423158c0e9178d671ec40dbe XDMG unsupported Folding Boat
  1a9dd6e89144b030c2f51cb8 XDMG unsupported First Command Word
  480f7521fb9547d66ea6a798 XDMG unsupported Second Command Word
  381416af71267d25b1e87330 XDMG unsupported Third Command Word
7f57e6a444c4f9a887d9e779 BMT unsupported Fool Card
689e119300cacda6f552f23c TCE partial Force Absorbing Tattoo
  628215436a140cd3a2a5e31c TCE unsupported Tattoo Attunement
  0842fcefb44c3d7734f2a302 TCE unsupported Damage Resistance
  23b93de479ee2a559a6c007f TCE unsupported Damage Absorption
f83d5b867308bff4ae4f5d15 PHB unsupported Forgery Kit
c5d6448b8c83f104411c9c41 XPHB partial Forgery Kit
  1acb0980947d248a7a4b1a54 XPHB unsupported Ability:
  a9da1a59666bb8bb11c2482a XPHB unsupported Utilize:
dab3dea7ab71e4ed24b23fc3 NF unsupported Fork of Eddy Summoning
27860a63270497aee3c99fbf DMG unsupported Fragmentation Grenade
823eb150094e45ef5c9c89fc XDMG unsupported Fragmentation Grenade
16c050cfa2f286d62f6c1015 ERLW unsupported Frostfell and Everice Trinket
dc115c9581c4789e1fee3086 TCE partial Fulminating Treatise
e1ea7bed1ae9a7892d181e24 LLK partial Galder's Bubble Pipe
c787dd8d7fa56cdc07a89983 DMG unsupported Galley
d7d64ab5cea4f43fa63c1185 XPHB unsupported Galley
6c56295ba2026e756b17c4f7 FRHoF unsupported Garb of Light and Shadow
e05b939d55840b9c9eac2545 DMG partial Garnet
a6b7c08d1b7aa5460f4a55eb XDMG partial Garnet
1670052d0da38251fc709094 SatO unsupported Gate Warden Trinket
bee2fe3ace55c968eb1adceb BGDIA unsupported Gauntlets of Flaming Fury
a7958a25d4e7bc0a0d31fda3 DMG partial Gauntlets of Ogre Power
9d31711b1fb362f327ac233e XDMG partial Gauntlets of Ogre Power
ca1c7b85b5e9630030983eb1 CoA partial Gauntlets of Rage
4dc6150427169c7b91fa3f7d SKT unsupported Gavel of the Venn Rune
  dec22e83d5fd519ecb7f9f9e SKT unsupported Arbiters Shield
  dcd595ce8173e656aa737001 SKT unsupported Bond of Amity
  6d1a82e41b60164629505ef6 SKT unsupported Gift of Truth
b6220766ccf8a13ce4fbdc96 BMT unsupported Gem Card
996f46c5d4bbdfced25300a9 DMG partial Gem of Brightness
a273967124e931137cbc8925 XDMG partial Gem of Brightness
  8eb32e2e1c47699c1f354a2a XDMG unsupported First Command Word
  4a8619c249b491cd98aeb512 XDMG unsupported Second Command Word
  41b4adf8421789f94a44b0b4 XDMG unsupported Third Command Word
1c13107a8eef9bc2b9d8abac DMG partial Gem of Seeing
716ec3874e21250266c8d7b8 XDMG partial Gem of Seeing
d6d67296e9d63f27de8637ad FRHoF unsupported Genie Robe
4fa6d060b671c208c5c83269 ToA unsupported Ghost Lantern
fa1a799ceb1c5c5a72ae1e0c TCE partial Ghost Step Tattoo
  a5e3da4da78ac58bffb85b10 TCE unsupported Tattoo Attunement
  86192cc16197c5a51ff65802 TCE unsupported Ghostly Form
b4d1832826e7bdf43d3ef888 BGG unsupported Giant Trinket
24be06bc8363c0a80ef08226 XDMG partial Gilded royal coach or funeral barge
25fb6e039b668244797ad563 PHB partial Ginger
d9aaf1156d408874255af8fa XDMG partial Ginger
1f48664ab74c927e07fb1d0b DMG partial Glamoured Studded Leather
b65e08ef1bdcd2dd59eea24b XDMG partial Glamoured Studded Leather
1556faa55d8cd6cd871d15bb PHB unsupported Glass Bottle
8f2631e8c1886b7d5bb28361 XPHB unsupported Glass Bottle
5610d06d7484d32ffdf5b5db DMG unsupported Gloves of Missile Snaring
3abd342f2ead0816dae3fa01 XDMG unsupported Gloves of Missile Snaring
4be76a25f8a7638e26d87d7e CM partial Gloves of Soul Catching
9cee57b423d45f5b13b1142a DMG unsupported Gloves of Swimming and Climbing
e226e82cd862af4d375f01fa XDMG unsupported Gloves of Swimming and Climbing
8574e98d95caaa58920d6326 DMG unsupported Gloves of Thievery
d365ab074afaed1bc30d49e5 XDMG unsupported Gloves of Thievery
b30cb4d866231ecc2fe1799e BGG unsupported Glowrune Pigment
  ce7c7577b1440ca5a29f5e1b BGG unsupported Journey Rune
  e030c84a853c5e63ebf0abdf BGG unsupported Life Rune
  4672d9d02a9fd65a0eac64da BGG unsupported Light Rune
  b88f57d070fb2e1c37f999c3 BGG unsupported Mountain Rune
  61a0ace6d4e82a508fb1913d BGG unsupported Shield Rune
86939afdac1bc31b426b2fe7 DC unsupported Gnomengarde Grenade
13282073737a6ed8f347ba90 PHB partial Goat
a287ade7936be6dc25a680fb XDMG partial Goat
c58f044483d70139c8a80b59 DMG unsupported Goggles of Night
4e744a466acb4a66656b39e9 XDMG unsupported Goggles of Night
744f0f1dd417a40ba12fa3ba EGW unsupported Goggles of Object Reading
8bf3260cd3a3b97fca473c69 PHB partial Gold
278a7b8c39fd285619d9c8cd XDMG partial Gold
0aae739fe8a1ec0b35eb0b58 PHB partial Gold (gp)
d9dc907d32a228e56bf5a711 GGR partial Gold 5-Zino Coin
8b58ce3dc0657e2448a6e8bb XDMG unsupported Gold Bar (5-pound)
557663ed9533e6b5b8a09049 PSX partial Gold basin with rubies (Legion of Dusk)
82d22860431e269ae7388c04 DMG partial Gold bird cage with electrum filigree
f8a0b943d7e66eab10ef48b8 XDMG partial Gold birdcage with electrum filigree
d39a02ec2869549af7c17646 XDMG partial Gold bracelet
f0548d55cf12ccecf3e564c5 FTD unsupported Gold Canary Figurine of Wondrous Power
  22c605ae0573e04b95e0bfd7 FTD unsupported Giant Canary Form
  96cd7eec7f2192283c10cb3f FTD unsupported Gold Dragon Form
e9eec8b3829ce49b3362554a PSX partial Gold chalice (Legion of Dusk)
77ff94eab134bc16a4103048 PSX partial Gold chalice set with emeralds (Legion of Dusk)
5a29a8a9967f67e4fd9d97d9 DMG partial Gold circlet set with four aquamarines
a0ba3f057d75dae4d2f7a326 XDMG partial Gold circlet set with four aquamarines
95f3863480da322641eb4b18 XDMG partial Gold comb shaped like a dragon with red garnets as eyes
7938a04f7838ed2736b7ed1c DMG partial Gold cup set with emeralds
c8a36254f06871f2eadd7bbb XDMG partial Gold cup set with emeralds
546f08ba6e0b218e57f6abef DMG partial Gold dragon comb set with red garnets as eyes
cb0fe6cedf0c4d63f5ee3312 DMG partial Gold Dragon Scale Mail
141854d6890cb48d8972c765 XDMG partial Gold Dragon Scale Mail
fafc2d06b184fb4cc9e097c2 XDMG partial Gold idol
d11deba822ca4de692a94871 DMG partial Gold jewelry box with platinum filigree
9d9cb3e2d40dacc82ed6559c XDMG partial Gold jewelry box with platinum filigree
d909cb0994ed771c405dfd6e PSX partial Gold jewelry box with platinum filigree (Brazen Coalition)
d431c5a7252340c2405ed484 DMG partial Gold locket with a painted portrait inside
46adde9f0c951e1ac8bc3488 XDMG partial Gold locket with a painted portrait inside
9fdf8715944aceb9cce20d5b PSX partial Gold locket with a painted portrait inside (Legion of Dusk)
608c2ad1cb10850714711b48 DMG partial Gold music box
314f06ab810e38dfefe6d29a XDMG partial Gold music box
5c1bd8d03644fefb655c37ed PSX partial Gold music box (Brazen Coalition)
432d7ed0127fa92298cd9bdc PSX partial Gold pendant with black onyx (Legion of Dusk)
256671fefcb6f96595b4874d DMG partial Gold ring set with bloodstones
d67584cd00581ad20e6ccf3a XDMG partial Gold ring set with bloodstones
f53b7b56b3d2933df58dc8e6 PSX partial Gold ring with turquoise (Legion of Dusk)
08e9639ee8b4a0fff85defd2 XDMG partial Gold statuette set with rubies
c87d88a996751951b0ab7159 GGR partial Gold Zino
a2b521753ebbd73613fd6e38 PSX partial Gold-plated ceremonial helmet and pauldrons (Legion of Dusk)
c1f69979639c448fc5c64bac PSX partial Gold-plated sextant with topaz (Brazen Coalition)
92a193ef7b4a9350fadd02f8 GGR partial Golgari Guild Signet
6bad5f8f5d30db7f403d29f6 GGR partial Golgari Keyrune
cc4ae9829bbf7d6c5c2c2817 BGG unsupported Goose Egg Trinket
6de05db6f288f1017d345c81 PHB unsupported Grappling Hook
ceaf826e479cc3f0be4df6fb XPHB unsupported Grappling Hook
08acae11b81c937aa823533e BMT unsupported Grasping Whip
8bc22d18fb432b284739565d OotA unsupported Gravenhollow Compass Ring
236aee9c2906c0b7ae2e294f MTF partial Greater Silver Sword
9983b2bec4b157925bc5fc99 WBtW partial Green Chromatic Rose
c2b2f00cd1fdbb101adf4c90 CoS unsupported Green Copper Ewer
56386f58e5386d6db721c1a5 RoTOS partial Green Dragon Mask
  99dfe774619a2fa2476effc2 RoTOS unsupported Damage Absorption
  f65427df325f58e000bdab32 RoTOS unsupported Draconic Majesty
  bf1ecf5dd0f5f29edd5b70c8 RoTOS unsupported Dragon Breath
  5dda12281f24386b9b02d714 RoTOS unsupported Dragon Sight
  38a5dbcb88f0e582e35a548c RoTOS unsupported Dragon Tongue
  6faf72ed578a1e5a264845b3 RoTOS unsupported Legendary Resistance
  b739519e607701d30c6b48b4 RoTOS unsupported Water Breathing
cd92c5432acf07e11d6f5079 DMG partial Green Dragon Scale Mail
2c71d733c1d05499e1d4328e XDMG partial Green Dragon Scale Mail
df5d784b2b57e0ab98958f5d DMG unsupported Grenade Launcher
abed019597110f9f953be221 XDMG unsupported Grenade Launcher
a2dd95a58fc805c91413ff26 EGW partial Grimoire Infinitus (Awakened)
  1bbcc15b5e67e95a71f39a68 EGW unsupported Awakened
  c55ace49e3d7442cbd5d85d4 EGW unsupported Dormant
f3029285da5050b571e196c8 EGW partial Grimoire Infinitus (Dormant)
  7d045288ddf6af4699f7f0c7 EGW unsupported Dormant
63f2bbbed2815ae0d493279d EGW partial Grimoire Infinitus (Exalted)
  750152f718337f3fabd92433 EGW unsupported Awakened
  850624b16051d3f27e79ae33 EGW unsupported Exalted
  d7c15005a129c4b41eb495fe EGW unsupported Dormant
64a56912f95635273f9d30e1 EGW partial Grovelthrash (Awakened)
  49137fe0672dad3e86d98842 EGW unsupported Sentience
  7bc58be56d099bf0991e6779 EGW unsupported Personality
  a912127f887d5b4ded9fdd35 EGW unsupported Dormant
  550714b45d12608691526512 EGW unsupported Awakened
  a0420fd8bb97f951dd337ef9 EGW unsupported Betrayer Artifact Properties
16714c40d0a08826c1624c4d EGW unsupported Grovelthrash (Dormant)
  e6a80cb92805706a03883ad4 EGW unsupported Sentience
  2c9e127f74173b83b7a26d89 EGW unsupported Personality
  fdef1772e17b70bd4ef63b46 EGW unsupported Dormant
  2387ac419b9760ef082cce16 EGW unsupported Betrayer Artifact Properties
2a80df8d3f5070b4a2690eb8 EGW partial Grovelthrash (Exalted)
  c10194f9e653c77b7a235d5e EGW unsupported Sentience
  dd102b57bb931d505ee011b8 EGW unsupported Personality
  e54753bc6d9680fb2b71e324 EGW unsupported Dormant
  d79f83ce5561e44fc66de95a EGW unsupported Awakened
  6955eae5924b8b0a154720cc EGW unsupported Exalted
  92c71dc6cbe0970628a6ce72 EGW unsupported Betrayer Artifact Properties
e943c7ef2a2ddbbef4d4c7cc GGR partial Gruul Guild Signet
4887c9e234c56d93b0c04f3b GGR partial Gruul Keyrune
005bc51b4e1db40188eeb641 TCE partial Guardian Emblem
8540cd7fcdc05b906c2a9793 CoS partial Gulthias Staff
  9c14532adc2485ddd5a3ed7b CoS unsupported Vampiric Strike
  1da41014df390c426ca0eb3c CoS unsupported Blight Bane
5f1bd2c42a31ccf186f839bd XDMG unsupported Gunpowder (keg)
437339e7f114f9694910cc0d XDMG unsupported Gunpowder (powder horn)
0593f9cb51cead723da23022 DMG unsupported Gunpowder Horn
2268072996057179dfe0b10b DMG unsupported Gunpowder Keg
0cb760fe446aa90f705aaf89 SKT unsupported Gurt's Greataxe
f1e57527c218eeca207b73b5 MM unsupported Hag Eye
d259435323f0c7232d911a7a XDMG partial Hag Eye
  437455494c5bc552341153dc XDMG unsupported Coven Sensor
  8527217304a1eb861a042e68 XDMG unsupported Creating a Hag Eye
b5591df8a8f1893c1c993a40 PHB unsupported Hammer
7a62aaa16cd20c747c404199 BMT partial Hammer of Runic Focus
00bc8655ea7ffa982beaf16f DMG partial Hammer of Thunderbolts
  74e3b379239b9d944585c60d DMG unsupported Giant's Bane (Requires Attunement)
f93bd67815410e7b0e1eda38 AAG unsupported Hammerhead Ship
4e3f7fc30b7217a5214c20b8 JttRC unsupported Hammock of Worlds
cb512cbac163195be0ddef99 DMG partial Hand of Vecna
  54f6b85704ee4bf7a5f2b215 DMG unsupported Random Properties
  8c3e0dbdc9666d5e00165075 DMG unsupported Properties of the Hand
  4c22a195b6e0b54bd972a84f DMG unsupported Properties of the Eye and Hand
  e32108aca4395a78e9a9f231 DMG unsupported Destroying the Eye and Hand
0ce3bfe794be0b002c584fa2 XDMG partial Hand of Vecna
  c2c129d7b023c94197698404 XDMG unsupported Random Properties of the Eye and Hand
  2cc946c3e6bf92250f37a2e3 XDMG unsupported Attuning to the Hand
  b1089beff9accd6e1bc59c37 XDMG unsupported Properties of the Hand
  13aecc6b01f33c1d6f6d1c36 XDMG unsupported Great Strength
  591535893f308da84ed9631b XDMG unsupported Icy Touch
  ec19943607c22066cb147cf8 XDMG unsupported Spellcasting
  4d1bce82492fb25b17b387a5 XDMG unsupported Destroying the Eye and Hand
74a7fb22927ee23a3cc16321 XDMG partial Handheld mirror set in a painted wooden frame
f59863a637ceff5c5338d7de WDH partial Harbor Moon
7edd09947d926831962e6dbc VRGR partial Harkon's Bite
  a866500ec36f45448fa1c4c2 VRGR unsupported Curse
4326610988ccdc7789561172 BGG unsupported Harp of Gilded Plenty
  c0e970469ccd7cb0f4317dd5 BGG unsupported Stalwart Song
  84b63536c0cceaefb3315f54 BGG unsupported Feast of Plenty
  2436b243681ee3c8d7281578 BGG unsupported Soothing Melody
  3fd77ad936787e3aba9e692a BGG unsupported Sentience
4e27cd21820db199aca6d667 FRAiF unsupported Harper Pin
  793710415a223aeb1a894bfa FRAiF unsupported Silver Harper Pin
  ae1dcd51073b55bc7c8e010b FRAiF unsupported Golden Harper Pin
61d56236efa86de79a3fee4c FRHoF unsupported Harper Trinket
dd86405d532eacbc9b8c54d6 DMG unsupported Hat of Disguise
056f68eea69eb0b3c02593cd XDMG unsupported Hat of Disguise
d672447635bb86db835af23d XDMG partial Hat of Many Spells
  8da49f38484759fceba87f05 XDMG unsupported Spellcasting Focus
  5e660e781c5e6778f872a927 XDMG unsupported Unknown Spell
11862d80d516a935618b5197 XDMG partial Hat of Vermin
19fc8713591592e0f22ea999 XGE partial Hat of Vermin
a7e473badb3b68ee1410a77f NF partial Hat of Vortexes
71f1303904f18e62d5d3ee35 XDMG partial Hat of Wizardry
  5c1164c979829075d4419906 XDMG unsupported Spellcasting Focus
  ab2212bc0c1f958985e2c4c3 XDMG unsupported Unknown Spell
754893e377480d670541b647 XGE partial Hat of Wizardry
4d41dddb43b1ebb49dd2a071 HotDQ partial Hazirawn
  7ae7b01409bddbd96af938f1 HotDQ unsupported Increased Potency
  f39075760f2ad4f3fba4add9 HotDQ unsupported Spells
  e3e674866d21ad4def35be46 HotDQ unsupported Wounding
74b92ca5a21ab4a9535ecdb3 DMG partial Headband of Intellect
97021548e2b74f5e0f28ab54 XDMG partial Headband of Intellect
49aa3ac2f0b06c7877b65338 PHB unsupported Healer's Kit
6a53df659486ecd7284948c2 XPHB unsupported Healer's Kit
5684fac781603984e5bec741 TCE partial Heart Weaver's Primer
d0173a07125daab81ea802a3 MM unsupported Heartstone
8383cd78f1a78db5c0983c9b TftYP unsupported Hell Hound Cloak
  0817e68ef3eca976a2090fdc TftYP unsupported Curse
eb68d7a08eb34468ca1f162f EFA unsupported Helm of Awareness
5675ad2203a9e558fa44b27e DMG partial Helm of Brilliance
85aa3bd5a2aa75c5f9dff5aa XDMG partial Helm of Brilliance
  99591bc0192c8b1f5d13912c XDMG unsupported Diamond Light
  d1885bd742e38d90b2eec85e XDMG unsupported Fire Opal Flames
  5f9d8ff7d6c42714b6221a72 XDMG unsupported Ruby Resistance
  8b8e8d10a91a996f47106585 XDMG unsupported Spells
  b41ba9571f5939eade8e1ff2 XDMG unsupported Taking Fire Damage
e13ce64a9a6094d7626c4e37 DMG unsupported Helm of Comprehending Languages
ded4a5985a9db621c6279466 XDMG unsupported Helm of Comprehending Languages
956abbd8ad409df05015b94b BGDIA partial Helm of Devil Command
d623b9c3f9ee51aaa84bfad1 HAT-LMI partial Helm of Disjunction
  b5cff5d27a66019ab73d67f0 HAT-LMI unsupported Magic Item Disjunction
  e6d0bd60407c36602be307f4 HAT-LMI unsupported Spell Disjunction
  99561d04fbcc4fa0d822f879 HAT-LMI unsupported Wave of Force
420eadf1ef1a7450f6b9f3a1 BGG partial Helm of Perfect Potential
  28d15457a38252a763114fbe BGG unsupported Random Properties
  87a418ed88375be7708ab944 BGG unsupported Master of Guile
  c7a2695366c5d08b3f5d28ed BGG unsupported Arrow of Elemental Havoc
  209c730db6ca72ab18685c59 BGG unsupported Spellcasting
ec410f8e5d9e75a2bdd69f31 DMG unsupported Helm of Telepathy
56159cc6a7fd107b1835f298 XDMG unsupported Helm of Telepathy
af7eea9cde2569a8debbde39 DMG partial Helm of Teleportation
cbc1e05b96a937f1eece96ee XDMG partial Helm of Teleportation
98527c9979a39f6402435162 MOT partial Helm of the Gods
b7f365d8c77085b55d70530e WDMM partial Helm of the Scavenger
  67a1faf6bdb85e418e3a0d35 WDMM unsupported Passive Properties
  6e9f3bca3521f772e320af26 WDMM unsupported Active Properties
  f552446fcf0374cecbe52b63 WDMM unsupported Drawback
669da8b78fddf101e80a3f77 GoS partial Helm of Underwater Action
2821a8680051409f224cd13c DMG partial Hematite
c461b24b32dd2c780b6deb23 XDMG partial Hematite
83f22d272198f6b050a11f5b PHB unsupported Hempen Rope (50 feet)
57d460fbad1abf6fb526a8d2 PHB unsupported Herbalism Kit
0145f662e5d618a7bc1ebe72 XPHB partial Herbalism Kit
  194bacf5f2a1e3db56a7dec3 XPHB unsupported Ability:
  7f30cd41347c52ede21e2d53 XPHB unsupported Utilize:
  da730769a9a6c2902ca71392 XPHB unsupported Craft:
62b8ec930dc0e3b35b20b394 QftIS partial Heretic
  0fabd23abc772a40c33f0196 QftIS unsupported Destroy Devotion
  dbae8ae4130fe37603e0e206 QftIS unsupported Faith Hunter
  ef0b64fa45b8c83e1505cf86 QftIS unsupported Sentience
  76064c045d8f8fc8032b8cf5 QftIS unsupported Personality
0d05044d14694839ec15e27a LMoP unsupported Hew
dcf158bbad68cab572c9ba25 PaBTSO unsupported Hew
dec7eaf45b3d1d1c220ca4c4 DMG unsupported Heward's Handy Haversack
45e5a614aa09ff46e2c51a47 XDMG unsupported Heward's Handy Haversack
eb5358b3f937e8154f5e527d XDMG partial Heward's Handy Spice Pouch
f3847993b7effa5ad25c5386 XGE partial Heward's Handy Spice Pouch
5bd6b4818556716da86db3cb LLK partial Heward's Hireling Armor
fa4b120acfd54a9e74e98450 EGW partial Hide of the Feral Guardian (Awakened)
  b767f594a278cc9e720e34a2 EGW unsupported Awakened
  4d702e236e6ea6258651fa4a EGW unsupported Dormant
9719e5283aacd646c54eda64 EGW partial Hide of the Feral Guardian (Dormant)
  143cff20b93c5ffd0c16e074 EGW unsupported Dormant
17faaf6eaee0f38335403cfe EGW partial Hide of the Feral Guardian (Exalted)
  edfc1410109d9928e35f4fe3 EGW unsupported Awakened
  0bbcabf417bb651fdb18af07 EGW unsupported Exalted
  dbe9d4b1c3621080cd92b815 EGW unsupported Dormant
2633e711fb2ecafa18483a5c HAT-LMI partial Hither-Thither Staff
3f77ca902b206972a82d7c91 WttHC unsupported Holly's Handy Haversack
05922507c8208c7c78fa7a17 CoS partial Holy Symbol of Ravenkind
  27b14aa65ff37f1e68398fb9 CoS unsupported Hold Vampires
  2fa8fd9d645cf9bc91d59546 CoS unsupported Turn Undead
  8a232ac1becc7fc91d8b438a CoS unsupported Sunlight
26897acbff6838e74bc6eaea XPHB unsupported Holy Water
497513674ab1f907a60f85e2 PHB unsupported Holy Water (flask)
99beeaab9a7f1e695c1a3b61 PHB unsupported Hooded Lantern
5676c2d3a393d164c870be35 XPHB unsupported Hooded Lantern
99dd3b7c4c78dc880ec8a4c0 IDRotF unsupported Hook of Fisher's Delight
0a2eaefb658f4830c50e9d0f BGG unsupported Horizon Puzzle Cube
1ab97e52c65076c113381b70 HAT-LMI partial Horn of Beckoning Death
09c6ef2be65e546db02cce78 DMG unsupported Horn of Blasting
b865a1de83ecf5d441aab590 XDMG unsupported Horn of Blasting
a444f0775d1913eaf70302d8 XDMG partial Horn of Silent Alarm
d48e7304807972b7a610fbde XGE partial Horn of Silent Alarm
5efb709bea847a2cb4b4fccd WDMM unsupported Horn of the Endless Maze
fc6a0db9378487321cd2531d DMG unsupported Horn of Valhalla, Brass
cdd0ca840c50fbba4d7a73b1 XDMG unsupported Horn of Valhalla, Brass
68135173d279dd32f7e2ca3c DMG unsupported Horn of Valhalla, Bronze
a21c605a36dee62199d6fe73 XDMG unsupported Horn of Valhalla, Bronze
45cdb439ea0fd08a35238de1 DMG unsupported Horn of Valhalla, Iron
249852ef2e929bd9fa4ea46e XDMG unsupported Horn of Valhalla, Iron
a17c51ba644d6ac3233e2205 DMG unsupported Horn of Valhalla, Silver
c183c2dfb7b5dd189a6f861a XDMG unsupported Horn of Valhalla, Silver
8681f2397969e59bbd42e371 WDMM unsupported Horned Ring
32b745bc403cd1caa3038ed2 VRGR unsupported Horror Trinket
de78a87e85fc7bcaa05a5f63 DMG unsupported Horseshoes of a Zephyr
21383e6836d7ffc454aba055 XDMG unsupported Horseshoes of a Zephyr
f769f9544d8fabbf1ab2d631 DMG unsupported Horseshoes of Speed
9acd2cce97d12d149f90ad26 XDMG unsupported Horseshoes of Speed
75e146e49dde6903b13a21fb PHB unsupported Hourglass
84c5a927e37cae30bff68247 BMT unsupported House of Cards
e242cd43fe0d29dc0521cb67 PHB unsupported Hunk of Cheese
ae8baee4f37b9854442d8862 EGW partial Hunter's Coat
662232f773b1b348453dbb76 PHB unsupported Hunting Trap
010984182f7ccac68d2ce9a5 XPHB unsupported Hunting Trap
8a9aec26fdaf5eaa739ef2d6 IDRotF unsupported Icewind Dale Trinket
d3db28861cf0d49b4709056b CoS partial Icon of Ravenloft
  9fd8e0ea6b052a801cd8cb07 CoS unsupported Augury
  b6910c3e56a3802a931e8670 CoS unsupported Bane of the Undead
  502d51d8faec2038a66f4bbc CoS unsupported Cure Wounds
70aa6986183194de23e3170d WBtW partial Iggwilv's Cauldron
  7454f2315cc8c4f7d4b47516 WBtW unsupported Attunement
  005fe8a48c7ec37c31d091e1 WBtW unsupported Random Properties
  a88f87f60f952b228dfc7a65 WBtW unsupported Gold Cauldron
  01832e7fc423f5a78220ffbb WBtW unsupported Iron Cauldron
  9d0ffedcda33a0d255d8041a WBtW unsupported Destroying the Cauldron
  841fe07477917b7be5d54e1f WBtW unsupported Reconstructing the Cauldron
  fb5cfb38d6870c472a7410b2 WBtW unsupported The Witch Queen's Cauldron
e0220404f322f5a0cc634ad6 DitLCoT unsupported Iggwilv's Horn
19774a44aca23aac873b1b71 TCE unsupported Illuminator's Tattoo
  69b7b98b6eb9d9921ce52619 TCE unsupported Tattoo Attunement
  3a4fb7f6302d236b3dea3b52 TCE unsupported Magical Scribing
da919fd7b485f2891fba3488 GGR partial Illusionist's Bracers
8322f255fbd74ff2d33f5a9e DMG unsupported Immovable Rod
a2199446ae9621944860acb9 XDMG unsupported Immovable Rod
98a4edc7ad73f5844b4570d9 CoA unsupported Infernal Amulet
  dbc1bb1d69d5abf224959bd3 CoA unsupported Curse
  8e3bc7eb917d99bbb31fb458 CoA unsupported Corrupting
d98eda0df76b579bb638f158 CoA partial Infernal Plate Armor
  b15c442eff1a254ad909cd38 CoA unsupported Curse
  d30c599fb44c335b489c2ce3 CoA unsupported Corrupting
257ea22f17dde0ae4bd7efcd BGDIA unsupported Infernal Puzzle Box
87937d410523bb280bf58514 MTF partial Infernal Tack
8fdb81e620deb8fb3e6ee297 EGW unsupported Infiltrator's Key (Awakened)
  f1cdd311abea34d214856125 EGW unsupported Awakened
  5dcc879543b13d327d5c7144 EGW unsupported Dormant
66ad513f6617e9374a15adec EGW unsupported Infiltrator's Key (Dormant)
  ca48db122980963c7c84c3e3 EGW unsupported Dormant
fa0285b55ef4447800c092d8 EGW unsupported Infiltrator's Key (Exalted)
  402ffd8da317eb90a9a43564 EGW unsupported Awakened
  c2d2fe2774321db6cbd57a43 EGW unsupported Exalted
  e5d533c8e67ef1cab73935a7 EGW unsupported Dormant
998123eecc989583afc2520d SKT partial Ingot of the Skold Rune
  a6ea70b712bfa10557dfa057 SKT unsupported Runic Shield
  c7cd2d84ec94ce6fe6615578 SKT unsupported Shield Bond
  b842d9ee37b55924b891831f SKT unsupported Shield Ward
  54926b23f32bf39ae3cab563 SKT unsupported Shield
  e9ebebffc8489df5890d268f SKT unsupported Weapon
022974e910a007db4f409a77 XPHB unsupported Ink
ecd48f6184110ef60e8ae448 PHB unsupported Ink (1-ounce bottle)
a42add3fd3d24b99f2f66d55 PHB unsupported Ink Pen
da65bc3dad03a6ec238e2312 XPHB unsupported Ink Pen
4c7cebcb76d572c98fd1e586 ToA partial Insect Repellent (block of incense)
fe7ec3c34e4822bbd1d981f5 ToA partial Insect Repellent (greasy salve)
72be905003ac841f97dd924a HotDQ unsupported Insignia of Claws
f113a76f9fcd76d9d13adef5 XDMG unsupported Instrument of Illusions
00d8567935d480e6017cf5c2 XGE unsupported Instrument of Illusions
5c7f488320a9871d7e2c064f XDMG partial Instrument of Scribing
127fd44a06548bbb06bc2eea XGE partial Instrument of Scribing
b4e2c6b4a80f3194ea2c7ebf DMG partial Instrument of the Bards, Anstruth Harp
ee7dbeb55e78453448fbe92c XDMG partial Instrument of the Bards, Anstruth Harp
b5b5caf097a8922d05896a46 DMG partial Instrument of the Bards, Canaith Mandolin
6228849cade49b9fb51dff61 XDMG partial Instrument of the Bards, Canaith Mandolin
db98a7616b638bb65ca52aae DMG partial Instrument of the Bards, Cli Lyre
e7db940ff8bb6543fbaa3b40 XDMG partial Instrument of the Bards, Cli Lyre
47b93235409663238d9f90cf DMG partial Instrument of the Bards, Doss Lute
f7bee1aa5246ee2e6e01c633 XDMG partial Instrument of the Bards, Doss Lute
9c055c8299b65e5101064c98 DMG partial Instrument of the Bards, Fochlucan Bandore
fe37a8dcc2bd9e5ee4b1f96f XDMG partial Instrument of the Bards, Fochlucan Bandore
0492e29cc2c562bd07e0f931 DMG partial Instrument of the Bards, Mac-Fuirmidh Cittern
6b00fdcca975b754c2034abd XDMG partial Instrument of the Bards, Mac-Fuirmidh Cittern
e4ef444347730abc4f38afc2 DMG partial Instrument of the Bards, Ollamh Harp
432593b4d4876cfd485481e0 XDMG partial Instrument of the Bards, Ollamh Harp
96c619a39d30039707d3eefc IMR partial Ioun Stone of Vitality
bd5b96db555ae9f8c3dafde0 DMG unsupported Ioun Stone, Absorption
71e48a4c626d76a43de9f76e XDMG unsupported Ioun Stone, Absorption
293ec810f0167d13fea12855 DMG partial Ioun Stone, Agility
a18de5156b12881d604a5210 XDMG partial Ioun Stone, Agility
6d8f95994c81cab8e7e8a457 DMG unsupported Ioun Stone, Awareness
326e9685f0328a7266e5c0c6 XDMG unsupported Ioun Stone, Awareness
3582223bc02335a7fa91328f DMG partial Ioun Stone, Fortitude
739f96188286576785227ed0 XDMG partial Ioun Stone, Fortitude
37fefd6503a81b729430ae73 DMG unsupported Ioun Stone, Greater Absorption
d8aedd08e4e18e9d1e493eba XDMG unsupported Ioun Stone, Greater Absorption
7b33adc24fbf46081e77d7cf LLK unsupported Ioun Stone, Historical Knowledge
7be7d0b8e82c9aee158ea6d9 DMG partial Ioun Stone, Insight
f6412b5863ebf417bd61b548 XDMG partial Ioun Stone, Insight
5870fc19ccc8498ae0240201 DMG partial Ioun Stone, Intellect
578c3f3a53938fb6cb9fa302 XDMG partial Ioun Stone, Intellect
f1405e0f92fdc07b21b393c3 LLK unsupported Ioun Stone, Language Knowledge
ea582b7eaffeb6f8fdbcd37a DMG partial Ioun Stone, Leadership
11c41510a0eff5c18373791f XDMG partial Ioun Stone, Leadership
725dc2cf6ec218dabc944771 DMG partial Ioun Stone, Mastery
b69f36baba5acc2235300bb3 XDMG partial Ioun Stone, Mastery
58e2659a9e495483720f39a8 LLK unsupported Ioun Stone, Natural Knowledge
fd8731c8cc2f3032b8b22633 DMG partial Ioun Stone, Protection
7da604974747bf5841c48267 XDMG partial Ioun Stone, Protection
7f884ca6871858ff5d897011 DMG unsupported Ioun Stone, Regeneration
615c15229d2a9c4a8701948b XDMG unsupported Ioun Stone, Regeneration
66f33ef4e9a8f62a89ec1abb LLK unsupported Ioun Stone, Religious Knowledge
17cc2bd0497344f481b213f2 DMG unsupported Ioun Stone, Reserve
ac7d59d6eb758f26ebc5d6bb XDMG unsupported Ioun Stone, Reserve
70aac40aa4d4f44a07b15a66 LLK partial Ioun Stone, Self-Preservation
35fe55bbc7c164a437c634fe DMG partial Ioun Stone, Strength
fd4382420b12646a5bd82ea5 XDMG partial Ioun Stone, Strength
2c5d7e9a430b07e6680a7e16 LLK unsupported Ioun Stone, Supreme Intellect
07d2cab7945bc83328d94a67 DMG unsupported Ioun Stone, Sustenance
8c8fa30f66dca86696bb70f4 XDMG unsupported Ioun Stone, Sustenance
3dd41c03f3387dc0755bd8b7 PHB partial Iron
4876c476b52a14d5ff8a316a XDMG partial Iron
5778fea76db271fdf502dc51 IDRotF unsupported Iron Ball
9eedb1deeda79662d7a4092e DMG unsupported Iron Bands of Bilarro
263a280928399d1bea0f594d XDMG unsupported Iron Bands of Bilarro
e5f120a7f5cb8dd36ced91a4 DMG unsupported Iron Flask
3c5d36e6cbafd5ab4255dd51 XDMG unsupported Iron Flask
ed167d3022d6fef989527420 PHB unsupported Iron Pot
59920b798c9d1de220234bcb XPHB unsupported Iron Pot
ab5068170322ccf7eb836c1c PHB unsupported Iron Spike
9afce0d41d3b3975a1df4792 XPHB unsupported Iron Spike
204f1e76678e5aa96db0e53a XPHB partial Iron Spikes
5c469bbb160e98bc32d5579e PHB partial Iron Spikes (10)
588781d52147175ba5906394 PotA partial Ironfang
  0db215eb0b3e3da2234e2a01 PotA unsupported Earth Mastery
  13925a806d7d5c9aa55299c6 PotA unsupported Shatter
  de637a07666c872dd8c73b6c PotA unsupported The Rumbling
  a6a34b2e9d1ff4b1525f56c4 PotA unsupported Flaw
9ea8de78a19ade9faea07bc0 VRGR unsupported Ivana's Whisper
447dfa750b6cef12baa7ec3f GGR partial Izzet Guild Signet
c07ea6d3a5ddad5be46ba9d4 GGR partial Izzet Keyrune
fa116a2a4349a47ae55dd89c DMG partial Jacinth
5d66a4cc73a64123aa60f284 XDMG partial Jacinth
6d4894b0ab534d466a32b0cf DMG partial Jade
65ce24589725da9878902da2 XDMG partial Jade
9cbef135421f5b4bb72372c0 PSX partial Jade bowl (River Heralds)
d5bcbe04eace631fa27cdcf4 PSX partial Jade breastplate (River Heralds)
fab866ab9a11c38bd12c1c1f XDMG partial Jade game board with gold playing pieces
32abae07c53b6ca744a01400 DMG partial Jade game board with solid gold playing pieces
12a861e86ccfbee10f14b07b PSX partial Jade headpiece (River Heralds)
15fa1def8f0fb14a87626c5c WDMM unsupported Jade Serpent Staff
bb3ab5a44b2ee49a708e5467 PSX partial Jade sword with amber (River Heralds)
f86a5bcc22a6508a4fc3c2ac PSX partial Jade totem with diamond eyes (River Heralds)
1745a12b8552162b15505faf CoS partial Jakarion's Staff of Frost
a9a709af21c06eb4186b4825 DMG partial Jasper
0391f55224ffaac9992df9e1 XDMG partial Jasper
3b7a9d35fbda04f764e03915 TftYP unsupported Javelin of Backbiting
  44308df8f0eaaee6c1a49bb0 TftYP unsupported Curse
7f474c691495c6af97024a8d DMG unsupported Javelin of Lightning
f6cb688ca96a226f0026f698 XDMG unsupported Javelin of Lightning
  bc949106979c0bc6976d9fc5 XDMG unsupported Lightning Bolt
9bc52e1f1fd57646391fb87f BMT unsupported Jester Card
aa470c3eaa8b145059fcb1c1 BMT partial Jester's Mask
  a7bdb443e0f458c11c9faff4 BMT unsupported Charismatic Focus
  a20008a3f63f56c8f002210a BMT unsupported Marvelous Escape
  23901c52281d9dc4fb9e631d BMT unsupported Topsy-Turvy
dbe18f1f895b4f5bc7d5f707 DMG partial Jet
cc2c8207a995f1816b8a5f70 XDMG partial Jet
d96dce23179d2c46acc88429 CRCotN partial Jewel of Three Prayers (Awakened)
  d57230c3d35efd0cc49f6516 CRCotN unsupported Awakened State
  745038e82d53394b0bf390fa CRCotN unsupported Dormant State
82084766f4e8049166c27376 CRCotN partial Jewel of Three Prayers (Dormant)
  d24a48eff80e206047592493 CRCotN unsupported Dormant State
dd62c9a4ba2da8509e984aec CRCotN partial Jewel of Three Prayers (Exalted)
  d9930bc9b2057d14d8828447 CRCotN unsupported Awakened State
  8b2f0252923903a8845c0cdd CRCotN unsupported Exalted State
  c2683b1699d716b99c3e8b0e CRCotN unsupported Dormant State
d5f7e08aa0e115848a2ca9c0 DMG partial Jeweled anklet
b9b24b42eaaa38839e0bb2fe XDMG partial Jeweled anklet
4996c01f1abbc1ecedd03643 PSX partial Jeweled anklet (Brazen Coalition)
a7c605031f4438eab3462e15 DMG partial Jeweled gold crown
b17204a4012c371d65a6b98e XDMG partial Jeweled gold crown
2435e60ebccc192efa902291 DMG partial Jeweled platinum ring
cca4cf77aea5122b8a3066c0 XDMG partial Jeweled platinum ring
4b7f6d980b7ac28f102f8076 PHB unsupported Jug
ff76848288ae3b27a8553c81 XPHB unsupported Jug
fcf2463695659de3cfedbba9 TftYP unsupported Junky +1 Dagger
1af9469b143848f77887e80d DSotDQ unsupported Kagonesti Forest Shroud
5221bf5b148a4b2888334d90 DMG unsupported Keelboat
1ae5da687220ac0b8c491200 XPHB unsupported Keelboat
9a9309d4f1b4b2f9b832894a LoX unsupported Keg of Alchemist's Fire
d05375b2146bf08543fc1a56 DMG unsupported Keoghtom's Ointment
2b58070980b7016527fbe409 XDMG unsupported Keoghtom's Ointment
357a72c12846f4afe819413a BMT partial Key Card
db33165e7adb957d184bfd5d ERLW partial Keycharm
e0d6babfd4ad8960606b3060 AitFR-AVT unsupported Keystone of Creation
  fa738cf75ace61caf0ae77a6 AitFR-AVT unsupported Random Properties
  f90aa5b7b0cefdb8744ade5d AitFR-AVT unsupported Extradimensional Places
  2214c35da19476c4d62852f2 AitFR-AVT unsupported Raising Structures
  2d1da47f25993035dff5ffdc AitFR-AVT unsupported Connected Spaces
  831981fae6d30d4fa52233a5 AitFR-AVT unsupported Destroying a Keystone
  af95ab2ebcf58c84ab2f2848 AitFR-AVT unsupported Construction Details
  95225ee877680326f99b7150 AitFR-AVT unsupported Demiplane Design
  d6a6811c850f5f363a56fdcc AitFR-AVT unsupported Physical Structure Design
  cba0e34c9d96952a2182ea45 AitFR-AVT unsupported Manifestations
d6cde08c3ddd2e1230af76bd MOT partial Khrusor, Spear of Heliod
  485fa3a6ae3c650df5bf253a MOT unsupported Spear of the Sun
  dbd86a0dc14e823234efce35 MOT unsupported Blessing of the Sun
  d0cdaa78856f581e04879913 MOT unsupported Piety 3+
  3fa929c69e630b139e62efae MOT unsupported Piety 10+
  5fdd89bbfc8422b3ef22fbca MOT unsupported Piety 25+
  20cb1f4863e4b649996bcebf MOT unsupported Piety 50+
  c6bbc4cdeae9e19fbae1bb04 MOT unsupported Luminous
  bb3293de890fd731d30532e4 MOT unsupported Sun's Retaliation
  802932fd2cd3d1224289f7f8 MOT unsupported Spells
  79a02bfd46781e2b7c6c3e28 MOT unsupported Destroying the Spear
36feb5d64dff5c348aa98ef3 ERLW unsupported Khyber Trinket
69f7bd98cc4d853da88760eb WDH unsupported Knave's Eye Patch
c7926c9623ec25a70275d8dd CoA unsupported Knife of Stolen Resistance
7c060e4944f23f86b8d107a3 BMT unsupported Knight Card
aabb2f630b2959234a2d188b SKT partial Korolnor Scepter
87f540dfa093ef405794e20e ERLW partial Kyrzin's Ooze
  1e841982113100529e51e54e ERLW unsupported Resistant
  3d0868e46c7addf33c4b5347 ERLW unsupported Amorphous
  12ac6e90cc8d0587a2db2952 ERLW unsupported Acid Breath
  5152cccdff186d3186f36242 ERLW unsupported Symbiotic Nature
02099b13b3e4e3e547d59fb2 XPHB unsupported Ladder
1ec3be40490344e50e9776e3 PHB unsupported Ladder (10-foot)
a09b334f63d4976ff73e4828 PHB unsupported Lamp
fe3de6a9166bc2ea694e28d5 XPHB unsupported Lamp
c98b5dd3bcacd38dc401bca0 AAG unsupported Lamprey Ship
9112fdbc1af58718d8d7dc80 DMG unsupported Lantern of Revealing
b6de1b170a2fed2f29ec6afa XDMG unsupported Lantern of Revealing
32501022dc3c8cdd5149ab64 IDRotF unsupported Lantern of Tracking
bb081383639a04f48628307e DMG partial Lapis Lazuli
71d4797544cd86bba75a611a XDMG partial Lapis Lazuli
8d4d5d06dfdac366cc2ad375 DMG partial Large gold bracelet
92125308321c30a5f5952001 PSX partial Large gold bracelet (Legion of Dusk)
23a83956a924ca9af790dc1c PSX partial Large jade totem (River Heralds)
cb2fb48093fb6805d428ecf0 DMG partial Large well-made tapestry
0c952c1b8ba0fe4f7fad351b PSX partial Large well-made tapestry (Legion of Dusk)
9898dcaf1ac98929a849b090 BGG unsupported Lash of Immolation
  450252cff959857571e67597 BGG unsupported Invoking the Rune
a53917828b89175e6900f374 EGW unsupported Lash of Shadows (Awakened)
  39f71207e5db3c57a1e2e426 EGW unsupported Sentience
  7d7e29b4b577c093665a2278 EGW unsupported Personality
  c60fe45e66c853fbe6bc9ca0 EGW unsupported Dormant
  57215c44f503a00e5560b222 EGW unsupported Dead Eyes
  422b66ff99f0527772c239c3 EGW unsupported Serpent Venom
  3f4855ca2731864f491c5d99 EGW unsupported Awakened
  a9ee566d042e91bd8484e5ca EGW unsupported Betrayer Artifact Properties
828ab517c0d99f8a335aaa34 EGW unsupported Lash of Shadows (Dormant)
  1c8180079585fc802d3234c1 EGW unsupported Sentience
  08152205d5a74c50739fcc82 EGW unsupported Personality
  24fce971db72a7fd62268a0b EGW unsupported Dormant
  8a56470e80ed27ef382472a0 EGW unsupported Dead Eyes
  9ca04367ab849f8ad4a9f1b8 EGW unsupported Serpent Venom
  020d4b0234e2614a5d055bac EGW unsupported Betrayer Artifact Properties
49572d9b3191add5956bcb9a EGW unsupported Lash of Shadows (Exalted)
  5aeb2e09f45383882e5b7b48 EGW unsupported Sentience
  c6080cad746925321119d850 EGW unsupported Personality
  3130fea78b75dd5916696575 EGW unsupported Dormant
  d215a0d8227307b95311f147 EGW unsupported Dead Eyes
  4c663434df2c549c928822bd EGW unsupported Serpent Venom
  f129a5e8a2046d438b544beb EGW unsupported Awakened
  6e8a21acc517a9f1c51e5fda EGW unsupported Exalted
  263e02210679c569ff8af6bf EGW unsupported Betrayer Artifact Properties
323429d929c4c46dc6b0e956 LLK partial Leather Golem Armor
  2c34608ceedb6d3c2006ac93 LLK unsupported Immutable Form
  9acecb7ddb88cda82a7d8dfe LLK unsupported Lightning Absorption
  373cb090493c662333e4f29c LLK unsupported Curse
  66f69298f510510c8627e55d LLK unsupported Aversion of Fire
  e47f7b3717f4fa4275a5882b LLK unsupported Berserk
05c60109b77a3ff5736e1003 JttRC unsupported Lesser Hammock of Worlds
044c81bd28da06d84db4cfc4 TCE partial Libram of Souls and Flesh
1217611311161d85151becb1 TCE partial Lifewell Tattoo
  16c319ff0b28a0094d01a075 TCE unsupported Tattoo Attunement
  606bc8fabd14ea2ec11a6690 TCE unsupported Necrotic Resistance
  799742892cf4be1efa440a38 TCE unsupported Life Ward
4bfcb51c80992c86bd9aa0af LMoP unsupported Lightbringer
f056a55097d04c3fa3ffcc6d PaBTSO unsupported Lightbringer
b820f5a6e2d33e21e6bafed6 TCE partial Lightning Absorbing Tattoo
  637963fb907f2e94638074d3 TCE unsupported Tattoo Attunement
  939b3baba58cd894911ba2cf TCE unsupported Damage Resistance
  8bc71d1bbd7cba1f49516565 TCE unsupported Damage Absorption
97b797bf2efc7ad27376a120 PHB partial Linen (1 sq. yd.)
9674142d670d5a81c248a938 XDMG partial Linen (1 sq. yd.)
cea768041ad6f3b0c5a4945e ERLW unsupported Living Gloves
  8dd4611665e4f71b4f2bd8d6 ERLW unsupported Symbiotic Nature
d958030631d48f0a7b4e98f0 AI unsupported Living Loot Satchel
  fba1b34bd56d613c1f8ab18c AI unsupported Secret Satchel
  05ed02709b39c6d4603a1cff AI unsupported That Thing You Need
  dcc08483ca5f8472fd7fd931 AI unsupported Portable Hole Satchel
  cc23aaa8a4d3991fa19c9e6f AI unsupported That Expensive Thing You Need
e6685ac2822ecc93fb46de9f AAG unsupported Living Ship
be0ecd0dcad97a569e669579 TftYP unsupported Loadstone
  d55473cdff23e2d5cc3243d4 TftYP unsupported Curse
d1d3ca8e181d078ff65b752e PHB unsupported Loaf of Bread
5b0a031fa5eae9f3b71f51a1 PHB unsupported Lock
41bc9ace40b750ac3a7c0464 XPHB unsupported Lock
6e052bfc59208c05379856b0 XDMG unsupported Lock of Trickery
f29fb3c0c3ecf60d199217e3 XGE unsupported Lock of Trickery
652cea9cb75e6e77118ab54e FRHoF unsupported Locking Spellbook
387af2a3acaf51086ded72fc XDMG unsupported Lolth's Sting
22c813ecf290df98ffbbcd39 BGG partial Longbow of the Healing Hearth
  303fe8009b15f31010603ad1 BGG unsupported Curative Arrow
  7a98e915080b8fc888acad6e BGG unsupported Spellcasting
3043b39a3b087decb6a8789c DMG unsupported Longship
d5ddaef91d96f7788444b25c XPHB unsupported Longship
08c7ded977c66ab4dab4823d WDH partial Lord's Ensemble
  982849009373f1bf9869aa54 WDH unsupported Lord's Helm
  1a6bfe26bcd9d07275a50b64 WDH unsupported Lord's Amulet
  ed61c912e5a945bd5f2074c9 WDH unsupported Lord's Robe
d413b378e332843b49f8cde6 FRHoF unsupported Lords' Alliance Trinket
e65308af4e959d8d084a7cc3 SCC partial Lorehold Primer
a2dcb9ea715ae674f7c854de SCC unsupported Lorehold Trinket
3bee949254001baba8c4fb6d PotA partial Lost Crown of Besilmer
fc31a9c8e53510a7e70e87d6 TCE unsupported Luba's Tarokka of Souls
  8db27d0ed8dcbf584e283b21 TCE unsupported Random Properties
  42137c44f4f6eb66dfb97cd6 TCE unsupported Spells
  480a4ba71453e633a4f7936e TCE unsupported Enduring Vision
  99e20e0f6c532421872d33ad TCE unsupported Twist of Fate
  b02c8266514168c910a30959 TCE unsupported Weal
  59fc02ee394b5f7e41fd5485 TCE unsupported Woe
  311393bbd05dba909fe1f047 TCE unsupported Prisoners of Fate
  4b535c62c6bde1627323e524 TCE unsupported Shuffling Fate
  4ed0bca97bf78912ef566476 TCE unsupported Destroying the Deck
  5c11ceae33deaf7327d34128 TCE unsupported Mother Luba and the Vistani
a9cdd0902b0b6c95071c6bcd BGG unsupported Lucent Destroyer
  796b3d4a520ea7a183930b38 BGG unsupported Invoking the Rune
341035a0de1ec8af47eae8c9 PaBTSO unsupported Luminous War Pick
4a048b62920c66c0dee32eb6 PSX partial Lute crafted of exotic wood with mother-of-pearl inlay and zircon gems (Brazen Coalition)
38361d1e599f6759be1ed0e9 XDMG unsupported Lute of Thunderous Thumping
  423b4021f552de9c1e95c030 XDMG unsupported Sing and Swing
2608246547f9d4c7e4db9445 EGW unsupported Luxon Beacon
  e2d850f27522fd11339b56d7 EGW unsupported Fragment of Possibility
  64e10cb417f2d739bf57ba17 EGW unsupported Soul Snare
56d1cdf4a075b45e455fa27e TCE partial Lyre of Building
f103b6e9e18e3294caa1572d DMG unsupported Mace of Disruption
0000153e4d7f7601122c3399 XDMG unsupported Mace of Disruption
  6c954e4d67c14775c61f1eca XDMG unsupported Light
0e418ead6ca1b4f4305e9563 DMG unsupported Mace of Smiting
b92a663c2079144516cc29c6 XDMG unsupported Mace of Smiting
76cc797927e3b2afbf58769b DMG partial Mace of Terror
652ff3045d624b16ff6a3ac2 XDMG partial Mace of Terror
a2c9beb109fdc37a324c0841 EGW partial Mace of the Black Crown (Awakened)
  32b227961d8ebb4dad611cd1 EGW unsupported Sentience
  6622c1bde48d5baec463c7ec EGW unsupported Personality
  980921752f6be9f2dfd7a176 EGW unsupported Dormant
  b77bebc6322a997718632cda EGW unsupported Awakened
  4a0bac19861eb07824535a52 EGW unsupported Betrayer Artifact Properties
7718a0e15809360bb8d95017 EGW partial Mace of the Black Crown (Dormant)
  6d88c13c3b198feeafb601a1 EGW unsupported Sentience
  a64048f7260e56109a23a47f EGW unsupported Personality
  d66d3d23caa838a562a9e189 EGW unsupported Dormant
  f32a391df0f1b630764e201b EGW unsupported Betrayer Artifact Properties
8171e35d6e17ffad868b455d EGW partial Mace of the Black Crown (Exalted)
  e0f7250eb6a17350509e3191 EGW unsupported Sentience
  f9418524afc62e26ccc66a64 EGW unsupported Personality
  6f45f5a407006dff79a69029 EGW unsupported Dormant
  fc43c2545f4fbebcc7e9069a EGW unsupported Awakened
  e80e40386e018da5f165041a EGW unsupported Exalted
  8c97a684bd11497859ec081e EGW unsupported Betrayer Artifact Properties
73fbdc2f17af4240a135d293 TftYP unsupported Macuahuitl
83f166156271512978e11e80 WDMM partial Maddgoth's Helm
68fdbfde25fd4df45ba274ae NF unsupported Magen Handbell
  e753c91555a9786d71d06f62 NF unsupported Berserk Magen
7334217dc2bd6fff355ac552 PHB unsupported Magnifying Glass
c942165cdbf78b8a736328f8 XPHB unsupported Magnifying Glass
a73512d3f66d7ec4e4cede46 DMG partial Malachite
c383235cb5c3319caaded9dc XDMG partial Malachite
22b936d903d223bd7fcdb402 DMG unsupported Malice
2f58e330a11a5cf3e3b5d43d XDMG unsupported Malice
706438392d920065d6bd30bd PHB unsupported Manacles
f16b8df64c5dbe0c2955b3fc XPHB unsupported Manacles
15590e03a2147b20d4d28f23 EFA unsupported Manifold Tool
6f1742a90cb3f44cce5e22dc DMG unsupported Mantle of Spell Resistance
48df322545a1b270b575fed6 XDMG unsupported Mantle of Spell Resistance
12182eec5be89cd2547b1b7c DMG partial Manual of Bodily Health
b644022ac40c4b08a49cf1cf XDMG partial Manual of Bodily Health
26481ba1166f9ed1bece101b DMG unsupported Manual of Clay Golems
da6498b22af2cce7476fa247 XDMG unsupported Manual of Clay Golems
f402b372939cc4c67eb0d21b DMG unsupported Manual of Flesh Golems
8ab7953348dc0eba8a75a086 XDMG unsupported Manual of Flesh Golems
35b6a1f1cde6dc96ecf3aeb9 DMG partial Manual of Gainful Exercise
d9b42326bb3c06a202b74d43 XDMG partial Manual of Gainful Exercise
d0ea1dc930b5ba1d340d987a DMG unsupported Manual of Iron Golems
40e4f1b243d568ba003f7764 XDMG unsupported Manual of Iron Golems
2899f4d1f2ea42c18ee885e4 DMG partial Manual of Quickness of Action
3216196df607fee9b48546c1 XDMG partial Manual of Quickness of Action
c75e77a89e31eaf2936323e9 DMG unsupported Manual of Stone Golems
10f7b46fc016ce82c45fb7e1 XDMG unsupported Manual of Stone Golems
9f5cbc650666b8163950aa15 XPHB unsupported Map
07180216e2130f59b3bc45aa PHB unsupported Map or Scroll Case
45d2e85dc5c1bc2ec4fd4da8 XPHB unsupported Map or Scroll Case
55b8b121d64573375e8bc609 PSX partial Marble font with gold inlay (Legion of Dusk)
1540695e59e624b4f5a2d8b8 NF partial Mask of Changed Appearance
  4b83d947a0cac0df968e9738 NF unsupported Regaining Charges
82bc64d526cce037f7c9781e ToA partial Mask of the Beast
5c64f50345e583334246ec32 RoT unsupported Mask of the Dragon Queen
465ecd47009e0230ca4a0178 SCC unsupported Masque Charm
e4f1108de6e3af2ea3c98c6e TCE unsupported Masquerade Tattoo
  ca8ce5b24713f30ea784ea66 TCE unsupported Tattoo Attunement
  027ba0665b532d32ec1ab20b TCE unsupported Fluid Ink
  24a0487057faaa19dd21201c TCE unsupported Disguise Self
2b5248db96cb3f7914c8c6ac MM unsupported Master's Amulet
23a98594d7ca82d32274dde4 PSX partial Masterpiece painting in mahogany frame with gold inlay (Legion of Dusk)
f8f82b629a9ba3480664e6ef PHB unsupported Mastiff
8b5da47f98c06e845ae7416d XPHB unsupported Mastiff
586d181c127e37979b8f12ed MOT unsupported Mastix, Whip of Erebos
  c445241dceb448f9216742d2 MOT unsupported Whip of the Dead
  1ff5382362c04be95a700fe9 MOT unsupported Blessing of the Dead
  1bdc8bcc3c67c7a511c5ea19 MOT unsupported Piety 1+
  93cd68d1845eade28269acf9 MOT unsupported Piety 25+
  54b6a79754f17f057ca07c40 MOT unsupported Piety 50+
  179bd0547799751bfe446564 MOT unsupported Erebos's Claim
  6e2048a7f842aac961b5df0a MOT unsupported Destroying the Whip
e8306f95556a88e74ab3046d BGDIA partial Matalotok
31ad75a928f80265443c9490 WDH unsupported Matchless Pipe
43dcc51beefc9b64c1f45328 FRAiF unsupported Mechanical Wonder (Domestic)
8ba27c3d208eb4503c34a70a FRAiF unsupported Mechanical Wonder (Flying)
598f9c268b66e4761dceccfb FRAiF unsupported Mechanical Wonder (Gyrocopter)
813e011ebe831f13b96962d5 FRAiF unsupported Mechanical Wonder (Mobility)
356cf3bb336d14cc1ebc21c5 CRCotN unsupported Medal of Muscle
c8174fbea09678822c7bf1d6 CRCotN partial Medal of the Conch
b4cab004f1ae797179adee63 CRCotN unsupported Medal of the Horizonback
8fe0fcd0545b8d8cb416c79d CRCotN unsupported Medal of the Maze
a5eb95a254df94406078c827 CRCotN unsupported Medal of the Meat Pie
c2c9f422115e3218f8814ec2 CRCotN unsupported Medal of the Wetlands
9f1256fa49a65bfb790515e9 CRCotN unsupported Medal of Wit
c5653249e593bb1e28e0628c DMG partial Medallion of Thoughts
6fe6027ab3199a285de293bf XDMG partial Medallion of Thoughts
45a955d9b3acf400210919e9 ToA unsupported Menga leaves (1 ounce)
64bfb56abd481506566c6992 PHB unsupported Merchant's Scale
3864c571b2bd47f07775bfb7 PHB unsupported Mess Kit
c50ab4458669752a06c28d8d DMG unsupported Midnight Tears
5d88476242d68df53a8243d2 XDMG unsupported Midnight Tears
6ef593523add0d85d8ac6e40 TCE unsupported Mighty Servant of Leuk-o
  14eeb1115d7c6a3ea0dbd518 TCE unsupported Dangerous Attunement
  63d45033fb36ad4ae8651b12 TCE unsupported Controlling the Servant
  799eefd524a9a5005a599e70 TCE unsupported Ghost in the Machine
  35e598284377b1625d24fb3f TCE unsupported Self-Destruct
  0f13259be0735ae9926a1b46 TCE unsupported Destroying the Servant
eefe1e5e2f11c54e8b75cdf7 PHB unsupported Military Saddle
15ea415671c115376ca8a60e XPHB unsupported Military Saddle
4269669609aa4c869e582077 SatO unsupported Mimir
  a516b4d7a6509625fc78bb5c SatO unsupported Esoteric Knowledge
  22807d5831c8eb26694ae0e9 SatO unsupported Planar Knowledge
6486b58d2329dc6ae9d4ebe9 PaBTSO unsupported Mind Crystal (Careful)
  5e59515a5f455efaf4855ea0 PaBTSO unsupported Modify Spell
d7c8af7f0880f83730c07212 PaBTSO unsupported Mind Crystal (Distant)
  14f7715311c5ed8a53e01001 PaBTSO unsupported Modify Spell
1dfbe3aa04926a0de6c8eae2 PaBTSO unsupported Mind Crystal (Empowered)
  d0dc29c37e55bb0d92ad4204 PaBTSO unsupported Modify Spell
b024b964dabf0b87e2b3ff98 PaBTSO unsupported Mind Crystal (Extended)
  7b4dc6c7b75c890584c6a7b0 PaBTSO unsupported Modify Spell
cecd3c785da1ed99297999ea PaBTSO unsupported Mind Crystal (Heightened)
  afd690a21ca58eb6e536ac54 PaBTSO unsupported Modify Spell
75ba015462ac66cd10376d4b PaBTSO unsupported Mind Crystal (Quickened)
  dd309d2a0bbcf14e003490b9 PaBTSO unsupported Modify Spell
d6bc8dd03851f79fc920e109 PaBTSO unsupported Mind Crystal (Subtle)
  f5867c4a7365e54411c83e0f PaBTSO unsupported Modify Spell
81b7f4be13cfe6e851e1775d WDMM unsupported Mind Flayer Skull
b0658719c050642b23b98e4f VGM unsupported Mind Lash
9c456e8117b1037bf8813573 EFA partial Mind Sharpener
aee2515b1b13f8ed0499af8b PaBTSO unsupported Mindblasting Cap
719a0f061fdf3a19dbb6c6f5 PaBTSO partial Mindguard Crown
beea5a6f1d2f2c689ef618ce PHB unsupported Miner's Pick
619a5cc4c6cc2ce981666dea XPHB unsupported Mirror
c2d2b2c7ed7f9b24cb743221 DMG unsupported Mirror of Life Trapping
abeb79e07b4e366dea9f9ca4 XDMG unsupported Mirror of Life Trapping
0fb0feb756ffca73d9a76afb DSotDQ unsupported Mirror of Reflected Pasts
2c958f0cf5ba74ce97fbcc8b TftYP unsupported Mirror of the Past
288fd84875646e4fb021b5a4 BGG partial Mistral Mantle
  9dbc372fdf5bd122c7b0bfae BGG unsupported Invoking the Rune
62bf57b4cb9a9e3eb5dd4c96 GGR partial Mizzium Apparatus
0db3eedc951572e780bdc423 GGR partial Mizzium Mortar
  d61eb5e9483dbf711243f92a GGR unsupported Molten Spray
  1c4a244dc847ecd643647df4 GGR unsupported Mizzium Bombard
5d711e85a6419a506ff1f49f FRHoF unsupported Monster Camouflage
027629bc4314ffc88dd5c9d8 VRGR partial Monster Hunter's Pack
8ee64864eb82b86a4b0d3785 GGR unsupported Moodmark Paint
f7fc84aade7bb1393880ca1e BMT partial Moon Card
b95840d4b9618c81d8227ebe DMG partial Moonblade
  f4637d484c9646fce5b8174f DMG unsupported Sentience
  0b4beee83ca96519c6e7f4dc DMG unsupported Personality
75e7d094dd1aba66b7122c14 DMG partial Moonstone
5f5056f77cb26b9b59286c1e XDMG partial Moonstone
ba5ca5e516af30d59122ff36 EGW unsupported Moorbounder
f827473c2ce58a6386f94421 DMG partial Moss Agate
cb447f0b1c92fa91ea7cf5a2 XDMG partial Moss Agate
e78feab25cb58466b44eb38c ERLW unsupported Mournland Trinket
0a6277488e8ada466c8e4cb8 PaBTSO unsupported Mudslick Tower
2ae193d0042351b9970cf9e4 PHB unsupported Mule
db8478a6019b1ff7fba4ca05 XPHB unsupported Mule
e147e05409a18cc2ceb53cc0 IMR unsupported Mummy Rot Antidote
6dc4c1774bbedcaa08c41b7b SCC unsupported Murgaxor's Elixir of Life
316149036f1ea59cb870d14b SCC unsupported Murgaxor's Orb
  4054507b6d9071c6dfa560ef SCC unsupported Sentience
  c44381439f9fcdf611ee8b78 SCC unsupported Curse
  17fa1b58ff067261fe7415a6 SCC unsupported Unconsciousness
  3a492ae14d850fd57e0a9d2d SCC unsupported Visions of Terror
  b3ae600326c1170a026449f6 SCC unsupported Magical Signature
  dc6275fa225a1c787c282693 SCC unsupported Destroying the Orb
5828347ad883f32198fc12fe EGW partial Muroosa Balm
e1996a5296596acca0b0c16e XDMG unsupported Mystery Key
bc475c5fc90024088e7690b0 XGE unsupported Mystery Key
848af22b1658fea12d3190bc NF unsupported Mythallar Bracelet
dccb1669f1151304fa689233 NF partial Mythallar Cloak
a6a76176d0f277e6cf904b9b DSotDQ unsupported Narycrash
e7e69e1eb3a8ba4a1b60beff TCE partial Nature's Mantle
73defabad58da912c6e3e46f XDMG partial Nature's Mantle
6ac404f94f7ce3dd2084f136 AAG unsupported Nautiloid
99cd10db33138d44e2d125e7 SKT unsupported Navigation Orb
93bce4590515f301eb2dd547 PHB unsupported Navigator's Tools
ce7a0e81412312f744c38a5d XPHB partial Navigator's Tools
  2ae998ea37168a854f9c4b26 XPHB unsupported Ability:
  2a66fc58f75431619e763c35 XPHB unsupported Utilize:
a424d0b19f61c68d05ae46b8 DMG unsupported Necklace of Adaptation
64b430b30434fee9bee9e0c3 XDMG unsupported Necklace of Adaptation
1174f9f16413d899077d6f74 PSX partial Necklace of electrum medallions with red and blue tourmalines (Brazen Coalition)
194b64106625374a3b1bf721 DMG unsupported Necklace of Fireballs
e27ddef33eab2a132d01c086 XDMG unsupported Necklace of Fireballs
3e465d4b2ed386500c40aaa6 PSX partial Necklace of jade and pink pearls (River Heralds)
6551d13559ca4812497a9e79 DMG partial Necklace of Prayer Beads
50fb3ed44c0334c5d4f37a01 XDMG partial Necklace of Prayer Beads
88736ed03141cc2a1f96933c DMG partial Necklace string of small pink pearls
1b1c5719f2d38770f7426bfb XDMG partial Necklace string of small pink pearls
d69ac19ae067f6b65d0c5d68 TCE partial Necrotic Absorbing Tattoo
  17bc8bd111e125a88f4a0fb1 TCE unsupported Tattoo Attunement
  4d394fe4ce25337d8108dad4 TCE unsupported Damage Resistance
  bf2616ccc89b1fa356e53bc0 TCE unsupported Damage Absorption
441e85afbc9a94ab666479b6 EGW unsupported Needle of Mending
34bd57cdbba70d4a35a01915 QftIS partial Needler Pistol
  bb24e551f9f75b472ef81c85 QftIS unsupported Replacing the Energy Cell
a6ad0a79de131d805c7ec277 VRGR partial Nepenthe
  65e6700a81e03345348eb59f VRGR unsupported Sentience
  e02742b660e20f3bea141600 VRGR unsupported Personality
26d2fe4790b8182783c41d79 XPHB unsupported Net
570679501e1c627a1bc85376 CM unsupported Nether Scroll of Azumar
c44be4a8eaeb99dc5b0c2a6e PaBTSO partial Netherese Ring of Protection
4db31dd6acf05f83a93efd6d WDH partial Nib
97e7058d88173d7f916c4581 TftYP unsupported Night Caller
2674e4eb27a873f13dc25fcc MCV2DC partial Nightbringer
  bc3e675ce7199dc960e78b08 MCV2DC unsupported Blessing of the Dragon Queen
  e2b261078f09b1981e804fa3 MCV2DC unsupported Eyes of Midnight
  a6f6983d74c09839d2496daf MCV2DC unsupported Midnight Shroud
e02ba4faa37ab1603c63e044 EGW unsupported Nightfall Pearl
9a1904f8d4a764677a466a60 AAG unsupported Nightspider
4651efc99c1c981ac01057f3 UtHftLH partial Niko's Mace
85fff5616309d088597ccbed WDH unsupported Nimblewright Detector
b67e98f85bcbd0244ad1e187 BGG partial Nimbus Coronet
  bd32a06dc0e89ef2b043d5ca BGG unsupported Invoking the Rune
5b34d476a0bc4504c970efdd DMG unsupported Nolzur's Marvelous Pigments
9d73988cabae28d69f8e77da XDMG unsupported Nolzur's Marvelous Pigments
6d8840884222b3d459892168 FRAiF unsupported Norlander Longship
b30e6e0e53baf506f37c0cdb DMG unsupported Oathbow
87e77caf8f24d0b2d636726c DMG partial Obsidian
dec7df26e242de7115e233bc XDMG partial Obsidian
d7b06e0cbc81ec3d52a7d98d BGDIA partial Obsidian Flint Dragon Plate
a9db6aed20c9d60062e17a48 DMG partial Obsidian statuette with gold fittings and inlay
74b2501fa80ffc01b4437b94 XDMG partial Obsidian statuette with gold fittings and inlay
f844b46eb701b9dabcf3afcb AI unsupported Obviator's Lenses
  bd142040eeb316fbb3f50104 AI unsupported Enhanced Lenses
b761c58081c03ed713251281 AI unsupported Occultant Abacus
  740a6ca48f4a39b593572d07 AI unsupported Read the Kill
  15b37b786cd59165ed2d7abb AI unsupported Eldritch Occultant
  016e43f6d33ed184bea36694 AI unsupported Bring Out Your Dead
  756ba1659eef7ec44c279ff4 AI unsupported Bead of Instant Karma
  4483727ef4a8eb5d1eb25739 AI unsupported Bead of Diverted Karma
  973c64913971bacb80b8bffa AI unsupported Correct the Balance
a3f9791ec934c6fea7f9f209 XPHB unsupported Oil
  0b68de14e6e601a2662afeea XPHB unsupported Dousing a Creature or an Object
  42420deaee6b3211e28c03b2 XPHB unsupported Dousing a Space
  a93a751866a549ebbedf56d3 XPHB unsupported Fuel
e16620db3a75ac98e5f1293c PHB unsupported Oil (flask)
e6af8d096a5da213e38f9d14 DMG unsupported Oil of Etherealness
6559fd8dd440ff066e3fba53 XDMG unsupported Oil of Etherealness
a7302adda5fb8e727095c2be DMG unsupported Oil of Sharpness
bcb05e9a0a1e8b6f3d896804 XDMG unsupported Oil of Sharpness
88c6553ecaac6f453bd6b2dc DMG unsupported Oil of Slipperiness
cc1a788fa770ed1f2102f681 XDMG unsupported Oil of Slipperiness
c950792a4713536480fba35d DMG unsupported Oil of Taggit
9706eae58dba2388fef7a6b7 XDMG unsupported Oil of Taggit
2b6bb883f1bfade1b7876194 DMG partial Old masterpiece painting
c7bdc6db78a95e38c6088e5a XDMG partial Old masterpiece painting
6167c1d3341d7ee97f4bc87c EGW unsupported Olisuba Leaf
01e53d973a41b8a75938f0cd DMG partial Onyx
537fe313bbdbf436738f566b XDMG partial Onyx
ff09d0783a0d4064a3ccba0b DMG partial Opal
e69d5086d30911a54494967b XDMG partial Opal
a9be4a06487b34c909659ec5 SKT partial Opal of the Ild Rune
  a264558ff26bbf119e0a41c0 SKT unsupported Ignite
  3170a73338e0eda144067339 SKT unsupported Fires Friend
  9a9911f6ce43cbbca1bf7134 SKT unsupported Fire Tamer
  4c9b92f70b8bad40e6ec766f SKT unsupported Gift of Flame
  fa057cbd7392fb99f171df0c SKT unsupported Weapon
  3175a8fe136fd880a8e65261 SKT unsupported Armor
acf29ea59f5261d3017625c8 FRAiF partial Orb of Damara
  498a5d716d5f72388e9e1095 FRAiF unsupported Properties of the Orb
  eb17932ba0a3de12ca6fae9e FRAiF unsupported Dragon's Breath
  61952a31ab9ddf151f36fa9a FRAiF unsupported Fear Aura
  b66c87f8e70b604a31ae62af FRAiF unsupported Flight
  b8e4f908d4bd042b570df0ba FRAiF unsupported Random Properties
  b7aa812e02bd3ff9886872a0 FRAiF unsupported Spellcasting
  ee84f6ca31b8de8c252e0c3f FRAiF unsupported Dragon Transformation
  fb047601712b14c660a23727 FRAiF unsupported Destroying the Orb
431aec83e53336a27ccbe61a XDMG unsupported Orb of Direction
aa8f29a5df0497727840fc20 XGE unsupported Orb of Direction
a02e665fd41811f0b485b5f9 DMG partial Orb of Dragonkind
  1884fd73f1c9a0be7800f802 DMG unsupported Random Properties
  d921f5d1b51cbcd4593f3640 DMG unsupported Spells
  7aa5ed1e3300231b980311fb DMG unsupported Call Dragons
  a531208118340c095e32ef6c DMG unsupported Destroying an Orb
ef9cd00c934e2944c85dc8e8 XDMG partial Orb of Dragonkind
  88fa2a5577891cd03f92bc69 XDMG unsupported Random Properties
  a46843a86fa7875e9a20a43f XDMG unsupported Spells
  8a40287d14c5a8c4b125e32a XDMG unsupported Call Dragons
  909c93e35bc9fe38db32f103 XDMG unsupported Destroying an Orb
065c2e73d1844614ea3678af WDMM unsupported Orb of Gonging
c5fd682bdcafa7890e4c964f BGG partial Orb of Skoraeus
  a153a6a606eaeaa0bf3e01a2 BGG unsupported Abundant Components
  4498c8bd3e2aa676aa3918cb BGG unsupported Astute Mind
  581dd26a740096e401f08240 BGG unsupported Divine Sight
c75e5ee44682859c2b5d158d SKT unsupported Orb of the Stein Rune
  584b68042de4fd6233a0142f SKT unsupported Indomitable Stand
  d598bfc9fba8610e6e678989 SKT unsupported Stone Soul
  18892b69208ada26fc843b52 SKT unsupported Earthen Step
  e3aef3bcdf0e588f9efc6862 SKT unsupported Gift of Stone
  f47f35a4b2f5afca8bffb625 SKT unsupported Shield
  57b148b90c119472c3d4b11c SKT unsupported Boots
a1f66478fb0e92b4de279642 EGW partial Orb of the Veil
  fcf4bf692adf270747af0d1d EGW unsupported Curse
fd5167fa58a23c3fdafa5070 XDMG unsupported Orb of Time
5639bf870dac6b93768cca05 XGE unsupported Orb of Time
bcb51d37473d8c0b28f02907 IDRotF unsupported Orc Stone
1a8a2af0cc7847c3b8e2e0c9 PotA partial Orcsplitter
  dfb666be6e6233bcd5115ebb PotA unsupported Sentience
  39b83afa99ed3a3fcec7cefb PotA unsupported Personality
ee2084c0219721c0dd2bf11d CM unsupported Orcus Figurine
c9bd78db473caa7e97df08c9 FRHoF unsupported Order of the Gauntlet Trinket
4ad354263d190e2e65cdd163 WBtW unsupported Ornithopter of Flying
e2fa0f65f67b59cab0366a9c AI partial Orrery of the Wanderer
  19f7dbf5f4f82b3b51db294a AI unsupported The Sum of Its Parts
  b9fd30441aae2c674f1011ca AI unsupported Future Echoes
  77fd3006a9c7d7cf33a994bf AI unsupported Into the Void
  445cedb88a91849d77903f6b AI unsupported Master of Travel
9d1f890e6decb65e91a2e82b GGR partial Orzhov Guild Signet
04c1fda69babd28c7f055f52 GGR partial Orzhov Keyrune
9c7a602170d61463a6581d5d TCE partial Outer Essence Shard
b7d78349371e0cb08d1c2830 TCE partial Outer Essence Shard (Chaotic)
  08ca9a482338ce3e28a39793 TCE unsupported Property
feae3dadb319a6d5e87c801a TCE partial Outer Essence Shard (Evil)
  fbeede1afdbf61ae74f2d2e6 TCE unsupported Property
d662221e71d3bf43c573540c TCE partial Outer Essence Shard (Good)
  c896c63158af75937fdb50ff TCE unsupported Property
e8ce20fd444cb46b1cb3a890 TCE partial Outer Essence Shard (Lawful)
  948cbc15f23f9c212df8641d TCE unsupported Property
ef899c6b5ae7ee357345c9d3 WDH unsupported Oversized Longbow
d4b8f29e72a55e337182d5e6 PHB partial Ox
a3e5cf30e9e8226178b0552b XDMG partial Ox
5ba7db8826c60736d6ec2bec PHB unsupported Pack Saddle
9d0edbd001cb8876f0c97ee7 DMG partial Painted gold child's sarcophagus
388d7ca94f565686f9165821 DMG partial Painted gold war mask
fca48dce6384984b04b410d3 XDMG partial Painted gold war mask
998dbe1b3145201f33994623 DMG partial Pair of engraved bone dice
31c037982ba236b575ce3679 XDMG partial Pair of engraved bone dice
40777957cae3a6a470955376 PSX partial Pair of engraved bone dice (Brazen Coalition)
55fb39f8b0940e2b7d189b5c DMG unsupported Pale Tincture
58e1413d6991a9dbea879903 XDMG unsupported Pale Tincture
833611bc471e5eb5c7a87760 XPHB unsupported Paper
cdc258c7f1f6c1c9f6a0d549 PHB unsupported Paper (one sheet)
f1ea904fe026c7f080de45b4 WDH unsupported Paper Bird
15c3172682ef864375da7970 QftIS partial Paralysis Pistol
  5e7e891ea093d5444e624a46 QftIS unsupported Replacing the Energy Cell
388d88520ac3323532741580 XPHB unsupported Parchment
9461e71cf673d3df4c1ad8c9 PHB unsupported Parchment (one sheet)
a0606ebe1ea24e2c33bd156b GGR partial Pariah's Shield
2b9fc24c9eea6231c50ac8a9 PotA unsupported Pathfinder's Greataxe
b11596abe9e94faf4c67ddac DMG partial Pearl
67550aa29471bb7448333d4e XDMG partial Pearl
1cb109804e4e1b9775a7e4cb DMG partial Pearl of Power
79ce777fc0f4f67903735787 XDMG partial Pearl of Power
14f13405b49ac93482c84e86 WDMM unsupported Pearl of Undead Detection
c744740d9449d87e333ae172 SKT partial Pennant of the Vind Rune
  a580aff7080ac4d92afc1c32 SKT unsupported Wind Step
  35bb0e3aba01ba853e23e678 SKT unsupported Comforting Wind
  87e4a75ad28860327682faad SKT unsupported Winds Grasp
  27e7e8c61a69beab43d2d05b SKT unsupported Wind Walker
  8057ac0acaa2b42d7881d341 SKT unsupported Gift of Wind
  1b051f59a1dcf129e405e2e1 SKT unsupported Armor
  0e051476407d10ccf14eb65e SKT unsupported Boots/Cloak
af579efc9200510862b62d89 PHB partial Pepper
a22ffbdefe2f117597f4f303 XDMG partial Pepper
f51868a8e2faa3a540aae4a0 GGR partial Peregrine Mask
2dfbb0b89aa86b6224cddc49 XPHB unsupported Perfume
231d2c22182113178dd48bfe PHB unsupported Perfume (vial)
e41894eaee7408a6337baafc XDMG unsupported Perfume of Bewitching
0f62703dc41e6ca7a893d612 XGE unsupported Perfume of Bewitching
81a1d2c7eab29c4d3724ef5b DMG unsupported Periapt of Health
875dcdfe352d76c5c226d8ce XDMG unsupported Periapt of Health
394ff05a3a9cdf0b84134ad8 DMG partial Periapt of Proof against Poison
c2416e5668c4c7b16912087d XDMG partial Periapt of Proof against Poison
09cf4836201d7b4b0a13c578 DMG unsupported Periapt of Wound Closure
a1d7ead35a36e7525ce2ae59 XDMG unsupported Periapt of Wound Closure
  54739ee21ad51c6749656278 XDMG unsupported Life Preservation
  2ae542361d85e53cf4897c2d XDMG unsupported Natural Healing Boost
40ebbfa2b28b9f84f02f535c DMG partial Peridot
7a487a22329f0d74c7f1011e XDMG partial Peridot
0db4d351dc6e4d112c93d6bd ToA partial Petrified Grung Egg
806948a6c98ff24d31a5af2f PSX partial Pewter mug with green spinels (Brazen Coalition)
8b8fba7fc2c039ad632714b9 DMG unsupported Philter of Love
c18e132a0f9a67fd517dfa44 XDMG unsupported Philter of Love
7c2ce6c7dcc39f09d6003657 AI unsupported Piercer
d662a9b469c0a159f297ef26 PHB partial Pig
623b1b5e9ff50c5904796c08 XDMG partial Pig
c303a5864196f20d06c7988e GoS unsupported Pipe of Remembrance
eac4cc2274a8c05b41cf1177 XDMG unsupported Pipe of Smoke Monsters
7e837ef1e6bdca668297de64 XGE unsupported Pipe of Smoke Monsters
52e394fa0b8de4b92c7ffaca DMG partial Pipes of Haunting
63b7a9110edc4513c7bf4790 XDMG partial Pipes of Haunting
c74763f2c4aab7f734e0eada WttHC unsupported Pipes of Pestilence
40d4620aeafc9340e18e5831 DMG partial Pipes of the Sewers
4b444a644ac2bb2b16857059 XDMG partial Pipes of the Sewers
153a1a82d013b0bd4b732d86 XMtS unsupported Pirate's Cutlass
fafd79d427354d49b3b239a4 PHB unsupported Pitcher
3bd7409dbaee5c715ae74e7a PHB unsupported Piton
840ca02502a432b561b73f1f OotA unsupported Piwafwi (Cloak of Elvenkind)
3dd9164b9c3bd29348eb09fd OotA unsupported Piwafwi of Fire Resistance
556fc5933447650a00f998bd WBtW unsupported Pixie Dust
de5eef8a435bf16e7255ad31 AitFR-THP unsupported Planar Key
da22e2e5de809a8879ce92f4 SatO unsupported Planar Philosopher Trinket
8d3d0610cdd2c3582645413b TCE partial Planecaller's Codex
7c26f1e1f881c45778ee644b DMG unsupported Plate Armor of Etherealness
986c7b0f25a9afb076d3d68e BMT unsupported Plate of Knight's Fellowship
d88962bfc5b0ea06e8aa8ce1 PHB partial Platinum
2bb21462cde6f8481a353ea3 XDMG partial Platinum
d1c3329e1685b1808ed3f796 PHB partial Platinum (pp)
0b5b8953f0fa440047db4ab1 GGR partial Platinum 10-Zino Coin
00ba39497b5afc153fec644d GGR partial Platinum 100-Zino Coin
c32b7d544252fabfdb28cd22 DMG partial Platinum bracelet set with a sapphire
dd699aefa9cd8ac118905cdf XDMG partial Platinum bracelet set with an emerald
b8c86952bb82bc68eabe7c67 PSX partial Platinum headdress with topaz sun symbol (Sun Empire)
21b0540868acdc19a3942ee8 PSX partial Platinum ring with yellow sapphire (Sun Empire)
a312643a68cadffd0ac7d38a FTD partial Platinum Scarf
  3372243fef29e2ac515855ac FTD unsupported Breath of Life
  1831654a7d43b49a386eff7c FTD unsupported Platinum Shield
  3bcf7fc0f8e2cd423f235bea FTD unsupported Radiant Hammer
6bf99622744d7e82f4cd5984 PSX partial Platinum staff topped with amber (Sun Empire)
b87d258079e11b41001f7681 PHB unsupported Playing Card Set
b26845088c3908eb708c1cc5 XPHB partial Playing Cards
  d02095fee6f5ecdc1a15473f XPHB unsupported Ability:
  baf31e3a3c62339874080204 XPHB unsupported Utilize:
5c820b8d9229225be1ee3e8c TCE partial Poison Absorbing Tattoo
  bd1621a6706330f4e5e9ed3f TCE unsupported Tattoo Attunement
  46c7bbda7079deba14f5f8db TCE unsupported Damage Resistance
  50d17152f3a72c90339842bd TCE unsupported Damage Absorption
6e88bfbfdfd4783f7ace8d4c WttHC unsupported Poison Soaked Kukri
ac1d3795ec9563a85ecaa54d PHB unsupported Poisoner's Kit
b2ec9ae6d9e9dbee2d1e2bea XPHB partial Poisoner's Kit
  213099d5989b8321c0e3f212 XPHB unsupported Ability:
  7c5ffbd5b96cc8315d5c018b XPHB unsupported Utilize:
  5d34fd3e1c2b804234086811 XPHB unsupported Craft:
08d364ffeceacb2ad0506eae XPHB unsupported Pole
71bd2ddb3ea8272f244f23ab PHB unsupported Pole (10-foot)
3748f353aecc65d72f38f693 XDMG unsupported Pole of Angling
0865f07b1bd0149d753a6d09 XGE unsupported Pole of Angling
32382b24f84726487133b315 XDMG unsupported Pole of Collapsing
5d915e5a915ce49f4222e2b5 XGE unsupported Pole of Collapsing
341ba0be3499f04bee3dd414 PHB unsupported Pony
01b12ac87a76a87e582a8ded XPHB unsupported Pony
a443435a1f6b16e0141111c0 DMG unsupported Portable Hole
830b7dbc00349d805553bd69 XDMG unsupported Portable Hole
10a3e49751c2c8c4191e5c87 PHB unsupported Portable Ram
1d46f97588c68f205fd8dd4e XPHB unsupported Portable Ram
9b0c20d2464e411743ce7d6d SatO unsupported Portal Compass
347152393159be26422947a1 AI unsupported Portfolio Keeper
  9a36741c66e8ef76347abc66 AI unsupported Cards of Sending
  bf0014d1d0d3df1309041673 AI unsupported Charming Introduction
0bafe45e8ddc90eafb528fe9 XDMG unsupported Pot of Awakening
9e029d17ec5f5660c6596ac0 XGE unsupported Pot of Awakening
25fe1e56c350fa89953133b0 DMG partial Potion of Acid Resistance
233dcb00e37391314a1a896e XDMG partial Potion of Acid Resistance
9afac429f1a1641646163045 WBtW unsupported Potion of Advantage
792211c7d211dcaae7685bb7 DMG unsupported Potion of Animal Friendship
ba454cc4b1026bcd1050e270 XDMG unsupported Potion of Animal Friendship
7ba12b5d79e949e01117a65f MOT partial Potion of Aqueous Form
  5d47d1cb3ffc57f0747123ff MOT unsupported Liquid Movement
  21426ecbaad0394f8b82999b MOT unsupported Watery Resilience
  a37b9eb78493050bf94fdcbe MOT unsupported Limitations
1946ddaf37578bc399b4425c DMG unsupported Potion of Clairvoyance
c73cb4a953dec8e5e9343c02 XDMG unsupported Potion of Clairvoyance
2a248e02c2ebfc580856cf63 DMG partial Potion of Climbing
ab074db272c3c964a80560be XDMG partial Potion of Climbing
be0b25bccd35a7f4167a49ea DMG partial Potion of Cloud Giant Strength
38a701a7b2afb9965d076bbe XDMG partial Potion of Cloud Giant Strength
0d3868471f6f50e0aa2702a1 DMG partial Potion of Cold Resistance
daf5b4f15ccb37c3c29297a5 XDMG partial Potion of Cold Resistance
fb50359926834f240d20a0f0 WDMM unsupported Potion of Comprehension
7a53732ad8caad2b08873ecc XDMG unsupported Potion of Comprehension
7380ee54fb70628164ffdaca DMG unsupported Potion of Diminution
f665eabbdf4f9a14345d7d17 XDMG unsupported Potion of Diminution
c3e82508b029aae40b1b70cc FTD unsupported Potion of Dragon's Majesty
dc95dd8446934faab38b2b77 DMG unsupported Potion of Fire Breath
8f767c98ec7d3628e94d23ae XDMG unsupported Potion of Fire Breath
b4c80582e238d1057c6cd1b8 DMG partial Potion of Fire Giant Strength
c5e78f5c02330bca6da8b017 XDMG partial Potion of Fire Giant Strength
9e2628bab8cc64ee666f1e58 DMG partial Potion of Fire Resistance
08c6bf618d009000cc416d3f XDMG partial Potion of Fire Resistance
d0aa9a032c0f25a8dbef931d DMG partial Potion of Flying
ae0f73acfdc8c416f9d78555 XDMG partial Potion of Flying
9724d0824ec92eac440e1e5f DMG partial Potion of Force Resistance
2225c3cbc77304a91c871c4b XDMG partial Potion of Force Resistance
14e98543d9b3e95c1e260338 DMG partial Potion of Frost Giant Strength
6443786a0305ba1ae057a0d9 XDMG partial Potion of Frost Giant Strength
fd8b71bc8234421fcd9e5b49 DMG unsupported Potion of Gaseous Form
eddbb2ada40a1f7927eb28de XDMG unsupported Potion of Gaseous Form
0d58a5e4c65946533b7d1139 SKT unsupported Potion of Giant Size
b2c9c297c1bc86287c888ca8 DMG partial Potion of Greater Healing
aa28065068eeceb5aeb73b10 XDMG partial Potion of Greater Healing
31482bd9c200a0c14539be1e XDMG unsupported Potion of Greater Invisibility
a431698449a651db553f6207 DMG unsupported Potion of Growth
5ce6beb52be42e7ceac2b7a3 XDMG unsupported Potion of Growth
6ee914a9e8500e056a7ab6ea DMG partial Potion of Healing
d02124cd4b173a2dde44c3c8 XDMG partial Potion of Healing
487e5a0754ebbd334c571964 DMG unsupported Potion of Heroism
5942fc8c71462fbfeecc3e22 XDMG unsupported Potion of Heroism
7750c642824033e4e3b6ff32 DMG partial Potion of Hill Giant Strength
9af6510614fc7ff633c63649 XDMG partial Potion of Hill Giant Strength
e70ebd2ad395704fd5e7ee87 DMG unsupported Potion of Invisibility
f4732728c8d9877192af4678 XDMG unsupported Potion of Invisibility
1686245adc134cedb5e56795 DMG partial Potion of Invulnerability
3f0d52311ab0a2f5224b8b0c XDMG partial Potion of Invulnerability
48334543ecdf4ad1e8c17106 DMG partial Potion of Lightning Resistance
d95a1e765335011a1287cf7a XDMG partial Potion of Lightning Resistance
535487a4bd3d6e3fe668d10d DMG unsupported Potion of Longevity
d3dd5ce12537eff5fb3639ee XDMG unsupported Potion of Longevity
dbb1a2bf67f557363c203982 EGW unsupported Potion of Maximum Power
e1998f47c85bdbd567bfee5e TftYP unsupported Potion of Mind Control (beast)
c581cf95851456a6accaf4ca TftYP unsupported Potion of Mind Control (humanoid)
86220e7f1cd65d225910266a TftYP unsupported Potion of Mind Control (monster)
03c2e5cb2c2e9827bc4cc8d8 DMG unsupported Potion of Mind Reading
8fd1392098f555864c710c88 XDMG unsupported Potion of Mind Reading
fc201d2bd092803be466e976 DMG partial Potion of Necrotic Resistance
c0190a2da450acb422799e3a XDMG partial Potion of Necrotic Resistance
84ba760e030d043914bac48e DMG unsupported Potion of Poison
90b6ae5cf5b70bccc836864b XDMG unsupported Potion of Poison
cc8a59540b7b350121cb53e8 DMG partial Potion of Poison Resistance
5a66a443bef88b33fedb95d6 XDMG partial Potion of Poison Resistance
fba19f819a29da47b67c43f0 DitLCoT unsupported Potion of Polychromy
200a04ba52a39bfec0809da5 EGW unsupported Potion of Possibility
7719941d881651cd8e69ffc0 PaBTSO unsupported Potion of Psionic Fortitude
b0682bdf8f0c1812db7e333f DMG partial Potion of Psychic Resistance
40e7ed7747bdb049ddba1e82 XDMG partial Potion of Psychic Resistance
d430fbd1dcccde2f7ab0e3d3 XDMG unsupported Potion of Pugilism
51ae59d0e8fbfc4404058471 DMG partial Potion of Radiant Resistance
80f055697d3d714f243125dd XDMG partial Potion of Radiant Resistance
460c18cdb3255029495ebc39 DMG partial Potion of Speed
5cd22144b6fd4cb386473a19 XDMG partial Potion of Speed
05601cfbb5c0278336934630 DMG partial Potion of Stone Giant Strength
17fe10f3476283f8c30bc2ca XDMG partial Potion of Stone Giant Strength
54de2c64c2cd427857131590 DMG partial Potion of Storm Giant Strength
961e0fcc6de230413934c930 XDMG partial Potion of Storm Giant Strength
8111eb699cb6c0f020a37705 DMG partial Potion of Superior Healing
976cfb3ed6ffe64df035db96 XDMG partial Potion of Superior Healing
a6b8f401d033dc8104c6e89f DMG partial Potion of Supreme Healing
53a2c1b7dd91975617a74a93 XDMG partial Potion of Supreme Healing
d72a3a640440b34f55bb125c DMG partial Potion of Thunder Resistance
b7f529a5c6894b6eb708149b XDMG partial Potion of Thunder Resistance
217bc1db51f28ac1adc16a10 DMG unsupported Potion of Vitality
6a2d0c09fad8a92f80f390be XDMG unsupported Potion of Vitality
baeb36775694a5d1212c4e28 WDMM unsupported Potion of Watchful Rest
cdf5b798e77eaa9cc65c887a DMG partial Potion of Water Breathing
ac46a6937053fba7e1c7b135 XDMG partial Potion of Water Breathing
4d4784f8e259b2ed4b5b96db PHB unsupported Pouch
bd634a861eddee88061e71d1 XPHB unsupported Pouch
ae4206e1efe289a9608cde7f LLK partial Powered Armor
  9906caa3cfe727fc1fccb74a LLK unsupported Powered Armor Options
  af0ed012a9534dc19cdbc5ce LLK unsupported Automatic Defenses
  875bd842b568ecb838f6e742 LLK unsupported Battle of Wills
  0dd7a6cefa5cfffc09ad2254 LLK unsupported Stasis
  965edf969fafb0c3c07d4b49 LLK unsupported Alternative Power
8136503bf61fa0c835b8d9b6 QftIS partial Powered Armor
  f887ba8d0c7b1741065d6b71 QftIS unsupported Activating the Armor
  be47725b7ac99539c266f92c QftIS unsupported Augmented Physicality
  38c70f4d447d413d01569199 QftIS unsupported Environmental Adaptation
  77dbedb49df209782091abe8 QftIS unsupported Force Field
  d4c163cbc25f873eae6399d7 QftIS unsupported Propulsion
  42614cf0180f4bf79cf0fe3d QftIS unsupported Replacing the Energy Cell
a6b1f87ba7a06e086733fd0c BGG unsupported Prehistoric Figurine of Wondrous Power, Carnelian Triceratops
  817b5ace4613889076fdf166 BGG unsupported {@creature triceratops||Carnelian Triceratops}
aee346ef01cf4d688738f883 BGG unsupported Prehistoric Figurine of Wondrous Power, Jasper Tyrannosaurus Rex
  f682d068fede69e89aa78090 BGG unsupported {@creature tyrannosaurus rex||Jasper Tyrannosaurus Rex}
daec21dfbe61a756625caa9c BGG unsupported Prehistoric Figurine of Wondrous Power, Kyanite Pteranodon
  4a363f493d458403768b011e BGG unsupported {@creature pteranodon||Kyanite Pteranodon}
501bdba61adc6b76e7e6ce95 BGG unsupported Prehistoric Figurine of Wondrous Power, Pyrite Plesiosaurus
  26cf56a548cf14e1f2c06e24 BGG unsupported {@creature plesiosaurus||Pyrite Plesiosaurus}
a5395124ff910dd8c01478dc FRAiF unsupported Prespra
f14239a3427988f9a71d9b01 GoS unsupported Pressure Capsule
8b3e676b669cc8e0e866864a EGW unsupported Pride Silk
9ea166541627f114fccb254f EGW unsupported Pride Silk Outfit
bb7dfc0d4c57a4e2c2057b1d PHB partial Priest's Pack
102718dc561e58568cee5d14 XPHB partial Priest's Pack
04e995d527f0e3be2483e4ac XMtS unsupported Primal Amulet
7a3e859b7a8d356d855c4aa5 SCC partial Prismari Primer
8bdb5b7da72c28801020762a SCC unsupported Prismari Trinket
9a6e44b40aaa19068eb5ba07 NRH-AT unsupported Prismatic Well
832d345019e5bc7d893f1ff2 WDMM unsupported Professor Orb
4a729beab36c2baffcf65d60 IDRotF unsupported Professor Skant
8a68a9deb32fb8aad2f0f4ab WDMM partial Propeller Helm
991edbdfb4d6feb6d05baa27 FRHoF unsupported Prosthetic Limb
b5eb58a0c227e8bb9e15a130 TCE unsupported Prosthetic Limb
3f4de8b0ee856f715b794459 XDMG unsupported Prosthetic Limb
0e4f42013c29f410eedc3603 TCE partial Protective Verses
a0bce0bc817f9b50926b89b9 XMtS unsupported Prying Blade
cfd0c8a7fbdeefa253a7f058 IDRotF partial Psi Crystal
607de2bc9600342fb5b48e79 TCE partial Psychic Absorbing Tattoo
  5fdfc8ade840a383c69e91b5 TCE unsupported Tattoo Attunement
  bd5771148f9b23cb9db39b96 TCE unsupported Damage Resistance
  1f071f5fdc75a60dd4ebb72b TCE unsupported Damage Absorption
4f7f4a48540a039297431f1b XPHB unsupported Psychic Blade
f03fce23d55fdb8739557128 FRHoF unsupported Purple Dragon Knight Trinket
397ea07df33f3731bef8621f DMG unsupported Purple Worm Poison
0eaa6bdc0828b0e11f6fa2ef XDMG unsupported Purple Worm Poison
106c0573e750cd48d892f663 BMT unsupported Puzzle Card
eace91c45f07c4320a2c99fb GGR unsupported Pyroconverger
706b0cf6496a1f07cf6872d2 MOT unsupported Pyxis of Pandemonium
  c4df28cb07c2ab3388a40d99 MOT unsupported Curse
9ba97e7dec813f6727cfa1e4 DMG unsupported Quaal's Feather Token, Anchor
  4cfc39bbf1ba350514e44469 DMG unsupported Anchor
32e7076a71630902c1312bf4 XDMG unsupported Quaal's Feather Token, Anchor
aff6b32957bb97729407e86c DMG unsupported Quaal's Feather Token, Bird
  e34bc8383f9221a5967d7081 DMG unsupported Bird
2508b257ad75adfe8dfd287f XDMG unsupported Quaal's Feather Token, Bird
ba10c637b16c50a41b28556e DMG unsupported Quaal's Feather Token, Fan
  3cafc603d3890d6fd7429026 DMG unsupported Fan
fe4fedbdc2db423dc977ab91 XDMG unsupported Quaal's Feather Token, Fan
6160959841ee2a7261e8bc9f DMG unsupported Quaal's Feather Token, Swan Boat
  024445d7d190f8e7859fc4d4 DMG unsupported Swan Boat
91d51501cdd4a517b929f18c XDMG unsupported Quaal's Feather Token, Swan Boat
ece44c94ef6e59db5bdac90c DMG unsupported Quaal's Feather Token, Tree
  b787a904587143fa6d690f48 DMG unsupported Tree
f9bcce353a8f644577eaf165 XDMG unsupported Quaal's Feather Token, Tree
199161a04e71033fdc410df0 DMG unsupported Quaal's Feather Token, Whip
  df21b1a4e5782441806b6c06 DMG unsupported Whip
f8f5c46b8ec62d6ed2d5e1ee XDMG unsupported Quaal's Feather Token, Whip
6050d8c017d63045851682d3 SCC partial Quandrix Primer
79f28df5cc80a6431ef72bea SCC unsupported Quandrix Trinket
8f2b14fbd222fa3a26dcd11f XDMG partial Quarterstaff of the Acrobat
  9462343b664ac0d3bda9ec62 XDMG unsupported Acrobatic Assist (Quarterstaff and 10-Foot Pole Forms Only)
  48ee6ab380085640b11b2c34 XDMG unsupported Attack Deflection (Quarterstaff Form Only)
  880168e5ebee05cd6b7a65cc XDMG unsupported Ranged Weapon (Quarterstaff Form Only)
0233f2fab6fad3099e0fd88b DMG partial Quartz
0b2bd645d44390cd96655e78 XDMG partial Quartz
04c6cea149090c1c72b2c1a5 PHB unsupported Quiver
0561fc2d53bacc127799a8c4 XPHB unsupported Quiver
602bc731dd59d583120ea44f DMG unsupported Quiver of Ehlonna
da6b0fd30813e704a9477bee XDMG unsupported Quiver of Ehlonna
b5d09f206afbd6e2ee9729b2 CM partial Radiance
17f5f831158487931b4b7ff2 TCE partial Radiant Absorbing Tattoo
  7a431497e59c698334c52be6 TCE unsupported Tattoo Attunement
  be433bd1fff4bd675bcdfbe8 TCE unsupported Damage Resistance
  8ee1ffbaed36f8f43c41958a TCE unsupported Damage Absorption
7fe376f63abf42572e7d939b ToA unsupported Rain Catcher
d75f2bf30b8243c611f850ab GGR partial Rakdos Guild Signet
3aa6fd150ca14ea6992e9b81 GGR partial Rakdos Keyrune
2972a94174dfde61c8ddfa22 GGR unsupported Rakdos Riteknife
  ef7fdfe90a811a184cdafe75 GGR unsupported Siphon Vitality
  2ffb0da698b608ed7ec05baf GGR unsupported Annihilation
ae26e96e6c30b39059b01ad2 CoA unsupported Ranseur of Torture
  4685becc3fcc1e8967a9e7d0 CoA unsupported Random Properties
  87c99c8801701d0fd8772ea7 CoA unsupported Wounding
  86fb0afe5b43c3a4082abcc4 CoA unsupported Execution
  9aaa781d55d9a07b9828933e CoA unsupported Staggered
  bc3c310603ea6633104499f7 CoA unsupported Interrupting
  e9e7b677a1890b114986b3a9 CoA unsupported Destroying the Ranseur
0a4f281261a817e8f0aaa6f5 XPHB unsupported Rations
075436b29d7ebbc04dc03e2b PHB unsupported Rations (1 day)
b48ef3990aad318df25a9785 BGG unsupported Reaper's Scream
  a6ff1285d09c9c26945727a4 BGG unsupported Invoking the Rune
eb547ecdc8cff74ab8aba18d WBtW partial Red Chromatic Rose
f9b0e780ef7fa69da2d9aef3 RoTOS partial Red Dragon Mask
  7c880faacb6f6a03a1bf2767 RoTOS unsupported Damage Absorption
  e583e8da00a7ad799251a2b5 RoTOS unsupported Draconic Majesty
  46090bede170400fff5c8dc0 RoTOS unsupported Dragon Breath
  75e3b577c2b91a8d48e3cf36 RoTOS unsupported Dragon Sight
  b1501dd7c535797a629afede RoTOS unsupported Dragon Tongue
  f31b849a2762543e282bd7d3 RoTOS unsupported Legendary Resistance
  1c4e2c79503cf86eb24d5150 RoTOS unsupported Dragon Fire
200112d95f2250f534a87cff DMG partial Red Dragon Scale Mail
b685c4a5ae5f980392858d50 XDMG partial Red Dragon Scale Mail
e00b6e2c20c4db876885105c HAT-LMI unsupported Red Wizard Blade
168bb0083fab5952155ac07b FRHoF unsupported Red Wizard Trinket
d79493c72efa6ff9ab44be6b EGW unsupported Reincarnation Dust
0533b6ef5b85ce5ff50f1d57 PHB unsupported Reliquary
aa87ea0a3bd94a8f4b9a850f XPHB unsupported Reliquary
0aa3a9483396442ff7549df4 LFL unsupported Reliquary of Dawn
1588322de8c53844a261a785 LFL unsupported Reliquary of Twilight
1b96099e77ec3b5fe46e1c89 EFA partial Repulsion Shield
43d9084e1cd8ce1510c43131 PotA unsupported Reszur
03f47d27ad86b87a2bfc3363 TCE partial Reveler's Concertina
3f4c8e8f3cbc361b00f513c0 DMG partial Rhodochrosite
9624de4671320f56300b9191 XDMG partial Rhodochrosite
8edca6fae30e6d05c4872819 PHB unsupported Riding Horse
2e143ba14280285b42d5c871 XPHB unsupported Riding Horse
3972c9ffa24d6437c46fb16c PHB unsupported Riding Saddle
364c8f70e8a8b830597a32ba XPHB unsupported Riding Saddle
0fca3b8bf223a8c51fe91eeb DMG partial Ring of Acid Resistance
e6d0d46924ca40ae86c69cda XDMG partial Ring of Acid Resistance
faa4b771a8fe546c371e25b4 DMG partial Ring of Air Elemental Command
20f155153d33f0972b0fc65c BGG unsupported Ring of Amity
  4d055c8580484b5133676560 BGG unsupported Invoking the Rune
089171b3611a4b844ff99254 DMG partial Ring of Animal Influence
4f7d37bcf17d4c1ec99ee8cc XDMG partial Ring of Animal Influence
45fbc38347917d5618eebe3a DMG partial Ring of Cold Resistance
dd914bff31023875db544869 XDMG partial Ring of Cold Resistance
9275f4946bdd206abbb923c7 CoA unsupported Ring of Collecting
d28f275e1a1639ce3ab79300 DMG unsupported Ring of Djinni Summoning
6a13fed7f93086825e927288 XDMG unsupported Ring of Djinni Summoning
5b7f0eaf56a7c5c734be8015 DMG partial Ring of Earth Elemental Command
bcb4ce194d50ad8208ff42c2 XDMG partial Ring of Elemental Command (Air)
  61497afc39326c8deeb26277 XDMG unsupported Elemental Bane
  e840741b8c18962295c1a783 XDMG unsupported Elemental Compulsion
  efe4487a061fca4161f0bf4e XDMG unsupported Elemental Focus
  c0ae4a2ef6220e170eb6bc65 XDMG unsupported Air
  986ba3e1b106efacb21e31fe XDMG unsupported Spellcasting
cd554ed7770f90e520809e33 XDMG partial Ring of Elemental Command (Earth)
  861844f0ae3e5639f975ba88 XDMG unsupported Elemental Bane
  c606c4ec91a120f7285b988f XDMG unsupported Elemental Compulsion
  37b3c46f832072f05a8f3ff7 XDMG unsupported Elemental Focus
  402d8d56be3bf0a947a9450d XDMG unsupported Earth
  e78fc7cfe08bd9f247aaaaa5 XDMG unsupported Spellcasting
2ba2b41a287a905148c90852 XDMG partial Ring of Elemental Command (Fire)
  4cb2b8d643925295e86217d6 XDMG unsupported Elemental Bane
  238b3b92fff87d3d487c79c2 XDMG unsupported Elemental Compulsion
  7bfeb13cfd6b837fb72f2894 XDMG unsupported Elemental Focus
  22c457c5716ba46d43e28163 XDMG unsupported Fire
  e991ef470b52b6dffac35af6 XDMG unsupported Spellcasting
e56ce650be70bb1c4f2059c8 XDMG partial Ring of Elemental Command (Water)
  ea49d258fe064564311d2b2b XDMG unsupported Elemental Bane
  416537d7a0ab177d94b1b439 XDMG unsupported Elemental Compulsion
  80e38469ab7ab3d7214e19bc XDMG unsupported Elemental Focus
  6da73590ed009dce42eb6447 XDMG unsupported Water
  f40edde847d587f330b63e70 XDMG unsupported Spellcasting
e5876e54414075329e2e064f DMG partial Ring of Evasion
b88b95418cae41af154d0b7c XDMG partial Ring of Evasion
374d20854e798bb4260a251e DMG unsupported Ring of Feather Falling
f8c485875a869adbbacb2500 XDMG unsupported Ring of Feather Falling
26abc899c7408a5009fd4462 DMG partial Ring of Fire Elemental Command
0b1747c5f8f529ab54148f11 DMG partial Ring of Fire Resistance
94d138a9d1b1c388e94acf4f XDMG partial Ring of Fire Resistance
d43c5ddd7377ef2228dba85f DMG partial Ring of Force Resistance
7c61e42a153358b99509ce4b XDMG partial Ring of Force Resistance
b0163ae9d3f89e3108a94bf9 DMG unsupported Ring of Free Action
d30bcc1a3fe667fea0d407a9 XDMG unsupported Ring of Free Action
8fe16db24b9a5a14acdff29f DMG unsupported Ring of Invisibility
451d816b94f0ef3f76631d9d XDMG unsupported Ring of Invisibility
6a41589ad7911a6077b2566f DMG unsupported Ring of Jumping
025ec7742ece5ccc77aded79 XDMG unsupported Ring of Jumping
6999390bbd171ae2a0f59e0b DMG partial Ring of Lightning Resistance
951d2e6e6970548288f8ebc7 XDMG partial Ring of Lightning Resistance
a9a68bd0f0de4c1ed4dba20b DMG unsupported Ring of Mind Shielding
6ec99103061fdb712dde4562 XDMG unsupported Ring of Mind Shielding
489154c3479b99605766dc82 DMG partial Ring of Necrotic Resistance
bf3148eeed08e0b4d7a4aba1 XDMG partial Ring of Necrotic Resistance
f7eefce0faccf0ba1f749366 EGW partial Ring of Obscuring
a46c7e4d3670a92d8c5c2351 DMG partial Ring of Poison Resistance
64309631cee2f7c300c8cb11 XDMG partial Ring of Poison Resistance
0aa5564e3691169a12e4aab8 DMG partial Ring of Protection
896d5c0ac97516f2415e179e XDMG partial Ring of Protection
5f961680c76be634cb4c7df0 DMG partial Ring of Psychic Resistance
87db61e8b490e179c045dfca XDMG partial Ring of Psychic Resistance
020a7f674ca6fc3f9f6c0cb6 BMT partial Ring of Puzzler's Wit
12b59c632df937cac18f2e52 DMG partial Ring of Radiant Resistance
21218642cbe25c46d95a5b4e XDMG partial Ring of Radiant Resistance
69b25dfb7d71b7a64a2ee3c7 CRCotN partial Ring of Red Fury
  836f5dd420216e0b0c682293 CRCotN unsupported Ruidium Rage
  6fb8fe8a3aad91db5215aeb3 CRCotN unsupported Ruidium Corruption
  90037578c648bd5b594cb1e0 CRCotN unsupported If Ruidium Is Destroyed
9c42748376a079d3cc54df0d DMG unsupported Ring of Regeneration
75f677deb84edeaf9429eb1f XDMG unsupported Ring of Regeneration
1f293bba07c48438c891d83e DMG partial Ring of Shooting Stars
  0743e198c685391679724ab6 DMG unsupported Faerie Fire
  39f5eeb828382c5206e3ec8f DMG unsupported Ball Lightning
  9ae77e37695b4cb86a2db223 DMG unsupported Shooting Stars
049f51c806c1b606b6e1663f XDMG partial Ring of Shooting Stars
  3bad5fa48c3f0c76dff0a15b XDMG unsupported Faerie Fire
  214028772f241c544324f4d2 XDMG unsupported Lightning Spheres
  9fb32255c1e7486be7f53959 XDMG unsupported Shooting Stars
4cb9e580f7cb3a02a110909d DMG unsupported Ring of Spell Storing
bb6e0373a53ae924aeddf16d XDMG unsupported Ring of Spell Storing
01be562052dd7485db4138f6 DMG unsupported Ring of Spell Turning
42de3ef35da808712b5244fe XDMG unsupported Ring of Spell Turning
b19963ff987a23ee6174624a DMG partial Ring of Swimming
51b0932b909b450b49df6a76 XDMG partial Ring of Swimming
b4fc191d6e0087ec1896db85 DMG unsupported Ring of Telekinesis
66d18b1e8f9414636ecbb16a XDMG unsupported Ring of Telekinesis
7eded7846013b2ad5bb94edc EGW unsupported Ring of Temporal Salvation
9e12f13c685b9b5c0e34610d CoA unsupported Ring of the Copycat
061d1761fa2349c511c806cb PaBTSO partial Ring of the Orator
faa07eb47ebfca560727d454 DMG partial Ring of the Ram
98c40f15ffedd65d3a449455 XDMG partial Ring of the Ram
683ffce605c90d6f3bf9ef42 DMG unsupported Ring of Three Wishes
5c7eef73c2deef4ff70bcf90 XDMG unsupported Ring of Three Wishes
9c5bef1a82ddd4c1f82601e1 DMG partial Ring of Thunder Resistance
695761905704080af8407b4d XDMG partial Ring of Thunder Resistance
40b06bd59f9710b1337a8d21 CoA partial Ring of Treachery
5bce72d47abe3e1e1502c703 WDH unsupported Ring of Truth Telling
49140f3c349b4cd4c21e4f55 DMG partial Ring of Warmth
596b4bf91bbcd2c3535c89a0 XDMG partial Ring of Warmth
fbe254849948718911e2ea1a DMG partial Ring of Water Elemental Command
28a26fb967615a8dc7f70945 DMG unsupported Ring of Water Walking
87bb9231615a7b4b68434abf XDMG unsupported Ring of Water Walking
c6d19024e5ab3e58f609698e ToA partial Ring of Winter
  5fe1b83fc2aba84ede04e08d ToA unsupported Sentience
  049131e7eb091473cb304a3d ToA unsupported Nondetection
  64aab9befe4a377b6476db06 ToA unsupported Frozen Time
  254cd734b30dff756558359e ToA unsupported Cold Immunity
  f101a077565a98cd9e57129b ToA unsupported Magic
  566c5d5679da1482afdaac8b ToA unsupported Other Properties
  414a96bdbefbf09602d888bb ToA unsupported Destroying the Ring
87b17b77c4121a2e8a03af1c DMG unsupported Ring of X-ray Vision
e7de234cbddb15d211b50665 XDMG unsupported Ring of X-ray Vision
53131ff362c389b561dc0c7d XDMG partial Rival Coin
  b9a9a6e37bf3eb4a5f39d7d1 XDMG unsupported Heads
  7462de411c8aa14094364d00 XDMG unsupported Tails
7acee0716adce2fe19099713 XPHB unsupported Robe
416addfe179659bc488aaa17 DMG unsupported Robe of Eyes
f022e563a11636294fe5ae2b XDMG unsupported Robe of Eyes
  e03e5004a8d64f7f09b82a36 XDMG unsupported All-Around Vision
  e2a1c4b06a66f16401f833c1 XDMG unsupported Special Senses
  22ed6c0b82fd9438156df3c8 XDMG unsupported Drawbacks
a27732ae27f3ecacf094dabf DMG partial Robe of Scintillating Colors
4c71d75e0755462d37020085 XDMG partial Robe of Scintillating Colors
3cde7f4d286c49d046a75d09 SKT unsupported Robe of Serpents
5cbd0a64bb73618f2fc5c327 DMG partial Robe of Stars
317ca9a310d12cb008bd6dc5 XDMG partial Robe of Stars
c3cb43251116e716ac0bd44b TftYP partial Robe of Summer
0aa440f17c70ebfb060bbfa7 DMG partial Robe of the Archmagi
0446f8a6027629dceabe4494 XDMG partial Robe of the Archmagi
  940d483aba7f55d1da06353c XDMG unsupported Armor
  10bf8d029486f58f17ac9007 XDMG unsupported Magic Resistance
  75648eef62f306c3af9e7e1f XDMG unsupported War Mage
3800c78f0e8fde87ad531050 DMG unsupported Robe of Useful Items
1f4baa378e4bae80d185c76d XDMG unsupported Robe of Useful Items
0e4a4d03480847883f0b141f PHB unsupported Robes
023d2bcf69e9a649660a3cc2 QftIS partial Robot Controller
  d8ad72259a299ab526f236fa QftIS unsupported Control
  8f018d0cca0f7d62db1688e6 QftIS unsupported Disrupt
  d36fb5e1a3c81150d3138512 QftIS unsupported Replacing the Energy Cell
9b74d582dbd7a96928b0e885 DMG unsupported Rod of Absorption
857df83d13b0f374e31fe2d1 XDMG unsupported Rod of Absorption
33e53b93c68c1ae78793db2c DMG partial Rod of Alertness
  5b31a3526df378f91ee78a60 DMG unsupported Alertness
  509bf1be9114c955c85726f4 DMG unsupported Spells
  9d36cc2906796b52a4647f7b DMG unsupported Protective Aura
b2eda416f3dbc842b8974a22 XDMG partial Rod of Alertness
  f21a70e24d6351765fe80657 XDMG unsupported Alertness
  d5cd89a37967e6b407e005a4 XDMG unsupported Protective Aura
aaa00e797fe97599b14cd82f BMT partial Rod of Hellish Flames
  e1b788b31b6770316501e712 BMT unsupported Hellish Resistance
  0c414053b9b91abb3d7f6af5 BMT unsupported Searing Rebuke
  8ebac07cbcead2414143151d BMT unsupported Surge of Brimstone
278fe2406244f0ac1a1b7536 DMG unsupported Rod of Lordly Might
  05bb39a3f963650070dd3124 DMG unsupported Six Buttons
  7c6ede99939f2986dbd94981 DMG unsupported Drain Life
  b04ec649aad88ffa6480a012 DMG unsupported Paralyze
  ff7cb9421a3bb240c7b6fa8c DMG unsupported Terrify
1fbfcfc3d24f5110d22820b5 XDMG unsupported Rod of Lordly Might
  c9eb38f472b53ec3eb04cfea XDMG unsupported Buttons
  e50a6fc21df01228f6336754 XDMG unsupported Button 1
  6e7697109d509c780587a656 XDMG unsupported Button 2
  539ea1f14a61ae60320ab1ae XDMG unsupported Button 3
  89856ee60f9e829a8263578e XDMG unsupported Button 4
  fdfe0fb2cd90fb003cd74810 XDMG unsupported Button 5
  daf13cbf8827d0015da12fb4 XDMG unsupported Button 6
  70ff594dd0f55369edfb3af9 XDMG unsupported Drain Life
  ecc1874ae84b0d0fc4fa6b77 XDMG unsupported Paralyze
  e3d387da98614e6a903275e4 XDMG unsupported Terrify
6ef4b001c0884051e7c3d700 DMG partial Rod of Resurrection
2b439ef43c56a10f4243befa XDMG partial Rod of Resurrection
9f8a23ecc66cc992c7aad106 EGW partial Rod of Retribution
43f90141345ad999f8ae1201 DMG unsupported Rod of Rulership
9584a285fcdfd105932b9c2e XDMG unsupported Rod of Rulership
18026e9d7ed54f3cc3a13755 DMG unsupported Rod of Security
2edd94918a0103a5127336c0 XDMG unsupported Rod of Security
f468693f5f17d0d4d282a083 VEoR partial Rod of Seven Parts
  f8cb1a8664f20b02e4b5381a VEoR unsupported Possessing the Broken Rod
  32aaf87d051419c97b2a458c VEoR unsupported Possessing the Whole Rod
  328f2d45524f7ae2c29f9db5 VEoR unsupported Magic Weapon
  429cb7e301fe813ef4193f5e VEoR unsupported Rod Spellcasting
  afa826ea54451ad80dda25ca VEoR unsupported Ultimate Law
  66b9c4bb0644be447a8077ff VEoR unsupported Destroying the Rod
0c9172ca0d4ecc21d777667e SKT partial Rod of the Vonindod
603a0e3cf8a2a35849285097 BMT unsupported Rogue Card
5d98c80448dd3f8ce47f1bda BMT unsupported Rogue's Mantle
  8939831c20d952eb7649ac1f BMT unsupported Darkvision
  c498d0e0d5a65e571c9223c1 BMT unsupported Move in Shadows
  1b003b7719ae0fcaec777e73 BMT unsupported Willful Enmity
08e713b38364356990151c1a XPHB unsupported Rope
b42b9ce2d0307b9565ed0a69 DMG unsupported Rope of Climbing
5c4628fa7015911a663e09ed XDMG unsupported Rope of Climbing
e3167674f0eca80291043972 DMG unsupported Rope of Entanglement
fb87975b29cccfa326944fc4 XDMG unsupported Rope of Entanglement
13a46999b034e56a140fd243 XDMG unsupported Rope of Mending
8b57568e9e171f0d676eb46f XGE unsupported Rope of Mending
8e142cf8548586858721f055 AI partial Rotor of Return
  18dfeada995fce7d6ed35491 AI unsupported Borrow Object
  a9e15012899d8ce6e32e68b6 AI unsupported Recall Code
  c1f2b32d445b740d6b528c9d AI unsupported Part of a Whole
392ca2381b9ab875b0564d99 DMG unsupported Rowboat
f1bad9f7ae2c7f470239d2f5 XPHB unsupported Rowboat
c31687311c34c737e124c610 DMG partial Ruby
4ab55938b98badb8a892e75d XDMG partial Ruby
33c547b5dc4e782d3f6eb67c XDMG partial Ruby of the War Mage
8696759ceff40190534f5a38 XGE partial Ruby of the War Mage
8b516891896a579f1359dfae CoA partial Ruby Rod of Asmodeus
  2ea689788c5b391ed2087988 CoA unsupported Random Properties
  f9e6f0109ab5be9cb46550a1 CoA unsupported Bow to the King
  8d871625c50a349368fa3d9a CoA unsupported Acid, Cold, and Lightning
  2d98e3a5f1aed265d211ec16 CoA unsupported Reactions
  b0968f03089dce7e5dfa3ea8 CoA unsupported Destroying the Rod
8b4c70cfe57c943908cc8722 FTD partial Ruby Weave Gem
cc65815f1a821ebf97b2c845 CRCotN partial Ruidium Shield
  389b5a79233cb291b825fd2b CRCotN unsupported Psychic Reflection
  7cb08d2b7c11c1363f6a1325 CRCotN unsupported Ruidium Corruption
  7ca05aa669acfaf5c3794d36 CRCotN unsupported If Ruidium Is Destroyed
3b978a8dff30414a73c62148 BMT unsupported Ruin Card
332a0f01a3e7bcc9cdce92ad EGW unsupported Ruin's Wake (Awakened)
  16b95e6a368fe6326d1cf1a3 EGW unsupported Sentience
  d5593d67d9aebad00cb0ff1b EGW unsupported Personality
  9ec99cd99c30e074d38afe44 EGW unsupported Dormant
  673f6a6579a8dbc4c7d85df7 EGW unsupported Awakened
  e2e1ff71145b18359049b58f EGW unsupported Betrayer Artifact Properties
2834e6c82c97a5a3097b08d7 EGW unsupported Ruin's Wake (Dormant)
  59eb7e866c49d390a13e1dca EGW unsupported Sentience
  fabf640e8400f2cdb377d089 EGW unsupported Personality
  c18a960a93735e331aff557e EGW unsupported Dormant
  62121239f7d0200c80c91454 EGW unsupported Betrayer Artifact Properties
dd839751f913a4bbae7f02a0 EGW unsupported Ruin's Wake (Exalted)
  ec40aab728ef6049c5689ab1 EGW unsupported Sentience
  3c64024236fccd9c70ef3b2a EGW unsupported Personality
  811a6bcec175f2b45527e46e EGW unsupported Dormant
  aa2b43575e84f868614315c2 EGW unsupported Awakened
  86e68f83d1eb8454817d0193 EGW unsupported Exalted
  6627cc373dad0992ac3431a4 EGW unsupported Betrayer Artifact Properties
bd2ee781916e742e497a66a2 IMR unsupported Ruinblade
  4f412a7fcd693b2334ff9e8e IMR unsupported Blighted Ruin
  0761fb008b422fd690072740 IMR unsupported Destructive Ruin
  f9e7bb8b2e5472b7fb24d496 IMR unsupported Curse
  adee7ab1cfa130751d45b67c IMR unsupported Sentience
  f7e81f4db2f59011b7d5a85b IMR unsupported Personality
760dbc91018cbc374c1a7d59 BMT unsupported Ruinous Flail
b4866fc92e5a86a0d698ddac DC unsupported Ruinstone
fb018e28fd2638b22432c591 FRAiF unsupported Rusted Hulk
872a5759160cba78f4ce8f35 ToA unsupported Ryath Root
0d459908eeef307053492e01 PHB unsupported Sack
77979376ddd83067d15c9813 XPHB unsupported Sack
5f0e9abf5363635ded2d3155 DMG unsupported Saddle of the Cavalier
1a92aecacdebee81a2838171 XDMG unsupported Saddle of the Cavalier
3c42f1168506296083ae8c5e PHB unsupported Saddlebags
00a6683bafa466d6cf1e2d67 PHB partial Saffron
52d7bb1f65d84c3640ba4b33 XDMG partial Saffron
6252587f5594d0a55c952540 BMT unsupported Sage Card
56228183d1dc8e706e97bc30 CoA partial Sage's Mirror
eedcb7c7e8811456fc0317b4 BMT partial Sage's Signet (Bear)
51468100ec18facc3b04a4ba BMT partial Sage's Signet (Hart)
8651b28086d097b3684aa35f BMT partial Sage's Signet (Lion)
be010276dbc5bf1b69fd4df1 BMT partial Sage's Signet (Serpent)
2422fe6e45cf9d65785bd005 BMT partial Sage's Signet (Songbird)
2668d2c061d188d38b772707 BMT partial Sage's Signet (Wolf)
b871a0eca5db9c517a566c3a DMG unsupported Sailing Ship
4d68a0f11bcb485a5e68178e XPHB unsupported Sailing Ship
7e3986cf10038af0519478e2 CoS unsupported Saint Markovia's Thighbone
f6645eda4ce3b0c37f05726a PHB partial Salt
2f6f1a25d44d95975bfd01a7 XDMG partial Salt
db6413e7abcbbb2fd0e7c4ee BGG partial Sanctum Amulet
  e8ab4b0333f699a5c1138d6a BGG unsupported Invoking the Rune
7afe3ddb80df3b6eccd76dc5 FTD partial Sapphire Buckler
9fe89fda75cb53481b4cbf2a DMG partial Sardonyx
26df4dccd0709c83a890a717 XDMG partial Sardonyx
4f0b043d166471aac475a3c7 ERLW unsupported Sarlona Trinket
086fabe745d8c3f2b98a14e9 DMG partial Scarab of Protection
7e43dfb83e4ff73024419b94 XDMG partial Scarab of Protection
  6308ac1ffbf5aa74ae5309ee XDMG unsupported Defense
  6332eb38bc4b7e259c9c3cee XDMG unsupported Preservation
  cfad454a48a574f7421e42ac XDMG unsupported Spell Resistance
18462d16c8be3e4775269f8f PHB partial Scholar's Pack
7ed300af6b89e8c722d375ab XPHB partial Scholar's Pack
90a9fa8cc86f46e9ec31becd DMG unsupported Scimitar of Speed
9775764be28a8f1dd52090c7 XDMG unsupported Scimitar of Speed
af004f763060aa31fc806e06 WBtW partial Scissors of Shadow Snipping
ab90fe0009d478c2e9c43754 ToA unsupported Scorpion Armor
  3dbe86d42c4835e630e6029c ToA unsupported Curse
c972698ff18a86b176ebae41 AAG unsupported Scorpion Ship
b9c7aad54a5adbd3285ee77b CoA unsupported Scourge of Shadow
  395df774ff6e69e2a2f6edf8 CoA unsupported Random Properties
  9dfadc339a950fbd52719622 CoA unsupported Keen
  f40f9345c9a2816847fec11f CoA unsupported Fast Reflexes
  859f5dbc37c77292d926fa82 CoA unsupported Veil of Shadow
  243f5fab9e4e2839e7df6e10 CoA unsupported Destroying the Scourge
067be584e295e7a529e70f14 ERLW partial Scribe's Pen
a2da232169503c4e7c37a425 XDMG unsupported Scroll of Protection (Aberrations)
79c0d3eb3c251d3c95670580 XDMG unsupported Scroll of Protection (Beasts)
ca60cc91617e30168a1d52de XDMG unsupported Scroll of Protection (Celestials)
0cec3d8ab6ea9fdb85f141b8 XDMG unsupported Scroll of Protection (Constructs)
369c28bf0485acf9a11b83c7 XDMG unsupported Scroll of Protection (Dragons)
28990fb1c2dea28393d0d07f XDMG unsupported Scroll of Protection (Elementals)
8de94670ea88a678795c8cc6 XDMG unsupported Scroll of Protection (Fey)
9f7b7c046a642d869a71cde0 XDMG unsupported Scroll of Protection (Fiends)
d1a9a0a0107bb420ad2a15ba XDMG unsupported Scroll of Protection (Giants)
fbe9cbdb210ef82ab5d911cc XDMG unsupported Scroll of Protection (Humanoids)
dd661ec5f5e07bf04fae0efd XDMG unsupported Scroll of Protection (Monstrosities)
ed3798a8035b9ceda0d69d6d XDMG unsupported Scroll of Protection (Oozes)
82852e6341764b9ab93a4daa XDMG unsupported Scroll of Protection (Plants)
168e85f5506473639d03beb6 XDMG unsupported Scroll of Protection (Undead)
262610d26a946942813cde46 DMG unsupported Scroll of Protection from Aberrations
473663cf5e6a9efbd5cf7149 DMG unsupported Scroll of Protection from Beasts
67bc37c2892a95d4bcfec8b2 DMG unsupported Scroll of Protection from Celestials
c1fab5ac51daebe2d197821a DMG unsupported Scroll of Protection from Elementals
cc667da3ed53b72f3a30aca0 DMG unsupported Scroll of Protection from Fey
d54ea727e71c6efc0b4950ae DMG unsupported Scroll of Protection from Fiends
4e9194df54cb72e9410d8bd2 DMG unsupported Scroll of Protection from Plants
6b13e0bf751544cae24f44fa DMG unsupported Scroll of Protection from Undead
d4a63055c3b4fc7ca0f90428 IDRotF unsupported Scroll of Tarrasque Summoning
b44174480af37d9350833e09 IDRotF unsupported Scroll of the Comet
1042974f4763c8cdabc20abc XDMG unsupported Scroll of Titan Summoning (Animal Lord)
fd26305f52bcd612f50b4648 XDMG unsupported Scroll of Titan Summoning (Blob of Annihilation)
aa34b2fc5e642c08726407a0 XDMG unsupported Scroll of Titan Summoning (Colossus)
0f1adec6f594090e687cc15d XDMG unsupported Scroll of Titan Summoning (Elemental Cataclysm)
021a1b47dd3a99b49a9062dd XDMG unsupported Scroll of Titan Summoning (Empyrean)
664a1c24eec61bcfe350c7a1 XDMG unsupported Scroll of Titan Summoning (Kraken)
1be3fc016ce5761eaf3105de XDMG unsupported Scroll of Titan Summoning (Tarrasque)
1c6501b7ad77a71055dbffad PHB unsupported Sealing Wax
ad0a6b2d74eb0f032f31c4a6 BMT unsupported Secondhand Steal Trinket
931ecdc123ebb8ec75ebe6e1 PotA unsupported Seeker Dart
6ed60fb19de36cf8f4b05100 GoS unsupported Sekolahian Worshiping Statuette
bf650377647bfb3d13c7949c GGR partial Selesnya Guild Signet
6e94339475b8e026fa6e9f69 GGR partial Selesnya Keyrune
a79306dab4500b922a36e909 AI unsupported Sending Stone
  78e5604214bf5e8018a81cb0 AI unsupported Rumor Mill
  fcef443a45083330bf5ba23a AI unsupported Improved Rumor Mill
11db1d8acc1da846ab82122d DMG unsupported Sending Stones
a9940fa0ac12ad3802779952 XDMG unsupported Sending Stones
3d7073c6c477a38c3d690aa5 SatO unsupported Sensory Stone
  2eb2ba4969338ee2c64a47ae SatO unsupported Record Sensation
  9eecd5e49ffde1f6dfa3cdf3 SatO unsupported Siphon Sensation
954632e6d153a1860ca967af DMG unsupported Sentinel Shield
0a02e591bc614d48025be806 XDMG unsupported Sentinel Shield
f3b948842887e06591df4531 CM unsupported Serpent Scale Armor
daf4ae50aaca0943e4591c14 DMG unsupported Serpent Venom
6b09cfd70f786bfac9609e28 XDMG unsupported Serpent Venom
c860553361541e6840eb48d5 CM unsupported Serpent's Fang
a876425571842264a6f3d788 XDMG partial Set of gold nesting dolls
13836867d40bf951330f2299 TCE unsupported Shadowfell Brand Tattoo
  79c137ec1472cfef3b8a44f4 TCE unsupported Tattoo Attunement
  b328050b7fe687fbd01f4a7a TCE unsupported Shadow Essence
  99d69154d9313c5b85d08140 TCE unsupported Shadowy Defense
8a5763b7cef1d2a7c7e0ccb3 TCE partial Shadowfell Shard
0730b68f54614b7cadb776b1 WDH partial Shard
9df11d20458d7989b714ce5b SKT partial Shard of the Ise Rune
  6abcb0357edc175867c43e38 SKT unsupported Frigid Touch
  6135c7500a2bb70453701b0a SKT unsupported Frost Friend
  1fb60e236130fb0acc0f7a4c SKT unsupported Icy Mantle
  2dbbda286694fb62f7305e05 SKT unsupported Winters Howl
  73fb0f9c4360f566df523716 SKT unsupported Gift of Frost
  0c7dc5258bb5fbb19864caee SKT unsupported Cloak
  dad691b032080f4ef201d70c SKT unsupported Boots
7ff66acf6406e6a79a23b627 KftGV partial Shard of Xeluan
  9cd458681b7dc0b11552f5ad KftGV unsupported Empowered Magic
  843c07ec934e2e1b57a4b023 KftGV unsupported Enhanced Strength
  81d36adcac079cadc3c1affe KftGV unsupported Curse
035ede70829420ab85e9e8f6 KftGV partial Shard Solitaire (Black Sapphire)
  bf33a50431afba352af7b5dd KftGV unsupported Rift Step
  1019a0de43fb17ff648407ea KftGV unsupported Spellcasting
c0a4c01a60da508bb69b5eee KftGV partial Shard Solitaire (Diamond)
  5105b7f97cdf01b84126d41a KftGV unsupported Rift Step
  ff4ca35a9219f11bb2bbc50c KftGV unsupported Spellcasting
eeb5cc31837cd12e2b50285c KftGV partial Shard Solitaire (Jacinth)
  9b7ae75beb22ee790b54ffc7 KftGV unsupported Rift Step
  01a52c5655e05310ffe5de84 KftGV unsupported Spellcasting
53e15551a6194c0959eaf633 KftGV partial Shard Solitaire (Rainbow Pearl)
  127b2b878887571156289e52 KftGV unsupported Rift Step
  0eb9431fa31f3febfa840295 KftGV unsupported Spellcasting
e0f82f9467b7ef2f0cb9cc2f KftGV partial Shard Solitaire (Ruby)
  fc6cd62759bb454df79d6bcf KftGV unsupported Rift Step
  1896af96e9fd141f58248fd4 KftGV unsupported Spellcasting
b05a6042a497eef54a86364a TftYP unsupported Shatterspike
c6a5b0013ec02aae9df33c32 BGDIA unsupported Shatterstick
73e5225cd98fba89b7635447 PHB partial Sheep
b4068cb72ebccf361a3d9171 XDMG partial Sheep
f0e67093e3b9d7cef1f88603 IDRotF partial Shield Guardian Amulet
373dc10e38d204223d1a3ae8 XDMG unsupported Shield of Expression
87584b365034e9bd67d1d0f3 XGE unsupported Shield of Expression
feede5731f8fd7fbf79bee7b VGM unsupported Shield of Far Sight
e988078b3606ffe65535ec77 DMG unsupported Shield of Missile Attraction
  4461f032ecc1ec4645c5cd53 DMG unsupported Curse
608f4012d24f6871c26a490b XDMG unsupported Shield of Missile Attraction
  43c439926db631a04d5c3c04 XDMG unsupported Curse
093cb5d3115b5e7ecc54ebfc ToA unsupported Shield of Shouting
8b65e74aa655ecd4fbc64a1e BGG partial Shield of the Blazing Dreadnought
  004815dea5943ebdc8cd5159 BGG unsupported Blazing Soul
  2868c2cb0e0ead90f3eed230 BGG unsupported Cleansing Fire
  cdf7043466702143e22bcfe0 BGG unsupported Shield Bash
708c6234c4efbf01a261e3f2 XDMG partial Shield of the Cavalier
  b72e3d0382348b273631e3f7 XDMG unsupported Forceful Bash
  536217d0b119f9bb886bae07 XDMG unsupported Protective Field
9db6d88d4e9f1fbfcfbb419f BGDIA partial Shield of the Hidden Lord
  cedb9f6802e8f931d7a60544 BGDIA unsupported Sentience
  b4d6901f008f36b4d2628394 BGDIA unsupported Gargauth's Personality
  d3ee9c03bcef6febd36d2912 BGDIA unsupported Freeing Gargauth
2a157a7fac5207aeb6f0d6b5 CoS partial Shield of the Silver Dragon
0406523f068b4dcc556a4c4f BMT partial Shield of the Tortoise
  1c3b426c409e830898efd6cf BMT unsupported Curse
3f9ad8e453a7519ac9107ed1 WDMM partial Shield of the Uven Rune
  c901ebe92d5235e9c931512c WDMM unsupported Winter's Friend
  edb1193b25a8b6b9c161300c WDMM unsupported Deadly Rebuke
  0f04dbd31e73eb9d69cd9b12 WDMM unsupported Bane
  7dce21e4c2a806e2a5ecd868 WDMM unsupported Gift of Vengeance
c809dd0c98a6807fc4571d3c ERLW unsupported Shiftweave
bc73f16eb573feeec8595fdb PHB unsupported Shovel
a22166d4463196d3ba8da29c XPHB unsupported Shovel
c860c17cb6372e1d84eb7371 BMT partial Shrieking Greaves
  9162024f2674c680bb17ade9 BMT unsupported Curse
280a8560f4497914fba8bdb2 AAG unsupported Shrike Ship
41d66c17fbfa343e50844e0f PHB unsupported Signal Whistle
9ac573c9895ccd6482dd9db5 XPHB unsupported Signal Whistle
6db76ecdf51541ced212bf0f PHB unsupported Signet Ring
9c78b251c242ce8d87200885 XDMG partial Silk
d3328b437e363165f12521b3 PHB partial Silk (1 sq. yd.)
b2bca0cae58d687e531a3ca6 DMG partial Silk robe with gold embroidery
5f82c7d95beb0e290d246e5d PHB unsupported Silk Rope (50 feet)
357e1f4b720de373fb32185c XDMG partial Silk vestments with gold embroidery
d617297632fd8b757e5be10e EGW partial Silken Spite (Awakened)
  7d7dbdaa1d5d8de364548b95 EGW unsupported Sentience
  b3322e2fc4c7f2053d355d10 EGW unsupported Personality
  2c20b23fc0aa346992a6a046 EGW unsupported Dormant
  07b8ced87cd8dc29c739e2e2 EGW unsupported Awakened
  cc972375460e5b53f3f2e6ab EGW unsupported Betrayer Artifact Properties
1d65f0bc76c950b786c7a7e1 EGW partial Silken Spite (Dormant)
  6a4e28f0e9b6c574681f90c1 EGW unsupported Sentience
  c4c8a9ec3798d70bd14704fb EGW unsupported Personality
  ef33db9511ca144c39509be3 EGW unsupported Dormant
  5420778770b1b942991f1c3b EGW unsupported Betrayer Artifact Properties
16f6b7e88263fb3d94db149a EGW partial Silken Spite (Exalted)
  6119a24b34e3502b627f301e EGW unsupported Sentience
  c30dd36bbbaa4df82980d6d0 EGW unsupported Personality
  4388f9f3773905110fd831a8 EGW unsupported Dormant
  585b168cdde6cdbd72b30ac2 EGW unsupported Awakened
  3ab0a75ce12803d5ef60aa1c EGW unsupported Exalted
  1d5dcc73d81f1a0276d76a71 EGW unsupported Betrayer Artifact Properties
ceff8c312262e2b7f63bd08e PHB partial Silver
be9d4609034f5fca117cc27e XDMG partial Silver
7ecc75f280e8336d11630928 PHB partial Silver (sp)
916cb5ba5870a27e5bcd62c4 GGR partial Silver 25-Zib Coin
2afb1ae2b0a3f695b64d7751 DMG partial Silver and gold brooch
e6d03e24dbc53de265c21c5d XDMG partial Silver and gold brooch
0741107bd7c98476f5a1f487 XDMG unsupported Silver Bar (2-pound)
83c617e60f2cd22dcc27e5f0 XDMG unsupported Silver Bar (5-pound)
d76e7f9efe72ae40c52ddc6e DMG partial Silver chalice set with moonstones
98162f4ad25d8967d112d57f XDMG partial Silver chalice set with moonstones
1273b4d1933e2ae12868f2b0 DMG partial Silver Dragon Scale Mail
fc67e8fec88b34cbc1bbf23d XDMG partial Silver Dragon Scale Mail
3bb6cd267073d0dd630d00ea DMG partial Silver ewer
66645608be4e3c574e10bb10 XDMG partial Silver ewer
d443c6474af02be39f2d5469 PSX partial Silver headdress with amber and red-coral feathers (Sun Empire)
e90d6c5dc84552f26391edba PSX partial Silver medallion (Sun Empire)
280c40826f7d0118778ea8c6 DMG partial Silver necklace with a gemstone pendant
ad8283c28669e024b83c1821 XDMG partial Silver necklace with a gemstone pendant
d533aacf7a97e57161f65fce PSX partial Silver necklace with an amber pendant (Sun Empire)
a1412ae3f953a5433dd9c735 PSX partial Silver shoulder piece with amber and garnet (Sun Empire)
a63a3d8c60e825207e211647 MTF partial Silver Sword
ca1e7147a0f2a1df30056e9e DMG partial Silver-plated steel longsword with jet set in hilt
9127d7ace174238e23c95331 SCC partial Silverquill Primer
a0e6d6d319e500c5957cfb23 SCC unsupported Silverquill Trinket
b56cddec3711d7f7c87b2efd GGR partial Simic Guild Signet
c9879fafba628d4be44d8204 GGR partial Simic Keyrune
b803a4dbc6eac47eb668c3c6 ToA unsupported Sinda berries (10)
3ea75828dd12a103d900b4a9 MOT unsupported Siren Song Lyre
758e5f95957f76b1156f46b0 BMT unsupported Skull Card
fc87effa01ba8905b53129e9 BMT partial Skull Helm
086d57f9654a8538badbd71d CoA unsupported Skull of Selfish Knowledge
f0a30eb575edd7affa3d4ce2 GGR partial Skyblinder Staff
fd360d6b0272bf53e78f46f2 EGW unsupported Skyship
bffdc19a9be1ae954281af16 PHB unsupported Sled
19673a79ae693f9b1d49a375 XPHB unsupported Sled
55e27097e0ed0b9b306fbb40 FRHoF unsupported Sled Dog
e7e6925d1ce724f75947f67b IDRotF unsupported Sled Dog
62e1325f5cb3f86000b657e7 PHB unsupported Sledgehammer
aad4170520de297a73878523 QftIS unsupported Sleep Grenade
6f66a6eb81372b2e59c13426 MOT unsupported Sling Bullets of Althemone
4f8c2de162350dadabb4c848 BMT unsupported Sling of Giant Felling
298d7be67e1efde91d9a0cf5 DMG partial Slippers of Spider Climbing
098ca957918e977c42ff4348 XDMG partial Slippers of Spider Climbing
c3df23d1c2d9d61484d47a99 FTD unsupported Slumbering Dragon Vessel
0a2100b7f727f3579d60817a FTD partial Slumbering Dragon-Touched Focus
721d9633536729b532ab0eb0 FTD unsupported Slumbering Scaled Ornament
c598b520fce145ecb8da91c2 DMG partial Small gold bracelet
d4274a0940853a1d01c6d923 DMG partial Small gold idol
570e53761e93c7d9336d7f0f DMG partial Small gold statuette set with rubies
595a1068bb835823aa420f45 DMG partial Small mirror set in a painted wooden frame
a9f99518dd1fc06bcf0a32da DMG unsupported Smoke Grenade
c1d66aaa5929978f263dcb6b XDMG unsupported Smoke Grenade
7fe01cc2fe14c6af110106a9 WDH unsupported Smokepowder
5d332a672b9e812e11863a5c WBtW partial Snicker-Snack
  56b3ab58d657b5808407d2fb WBtW unsupported Sentience
2885c180fb928a8102eb71c2 IDRotF unsupported Snowshoes
77d1d8b4ce67c83a1b22c069 PHB unsupported Soap
02c1e0030a7164fd85e69f7c EGW unsupported Soothsalts
12d7ea36e6f15a4f32ac2107 XMtS unsupported Sorcerous Spyglass
a97d6a5a65bd86edf5ab6887 MM unsupported Soul Bag
26f6dd03b5773520fad0a8bd BGDIA unsupported Soul Coin
  564aa7c4de1fde038e195e6f BGDIA unsupported Carrying Soul Coins
  3e8e86f0ac0de4f9d9fcea30 BGDIA unsupported Using a Soul Coin
  5d584a0944765d2b936f6555 BGDIA unsupported Drain Life
  5a8959222ac287072a6d404f BGDIA unsupported Query
  4b6b8ca71fdcecde7949af3a BGDIA unsupported Freeing a Soul
  c4de67b75aabeaa15e9c2760 BGDIA unsupported Hellish Currency
f57c3f3b3c8f10e6d4278e94 CoA partial Soul Coin
  9cae4cf5a6598622caf520df CoA unsupported Carrying Soul Coins
  ddac922c18d103c9e3d0edf3 CoA unsupported Using a Soul Coin
  387a9ce4700ee407c985c97b CoA unsupported Drain Life
  07a36092f16b79cdade76d9f CoA unsupported Query
  eb52505d4af5ee3305a58dbf CoA unsupported Freeing a Soul
  ba2bfa60451661887beb7bf9 CoA unsupported Hellish Currency
3f8d83e971d76674144c523c DMG unsupported Sovereign Glue
4608f8e1ec37035bdb0b83d3 XDMG unsupported Sovereign Glue
1c8b4b9a76483a176ce17ac7 AAG unsupported Space Galleon
770e909d464c1e1934d4c83d QftIS unsupported Spaceship Trinket
935ac40bd2b4dabf1683d4ba ERLW unsupported Speaking Stone
2d6ea3a648927f8922150bbf WttHC unsupported Speaking Stones
75c9ba30574ed5786e3522e0 TftYP unsupported Spear of Backbiting
  189dd798960f372fe6489874 TftYP unsupported Curse
2aaf4eddb203c16938021d47 EGW unsupported Spell Bottle
b344f334568de39f08cdae7e OotA unsupported Spell Gem (Amber)
27e0f345e48d6f04bb9b35ae OotA unsupported Spell Gem (Bloodstone)
130e92d3b4c9b574cd43fb35 OotA unsupported Spell Gem (Diamond)
cab25862a2cf55cd9c1d4881 OotA unsupported Spell Gem (Jade)
5601a7d3b9ae039782e8af39 OotA unsupported Spell Gem (Lapis lazuli)
5d521f327af2ba38fcf61fdd OotA unsupported Spell Gem (Obsidian)
dc2a72ccb2f9d3396549af00 OotA unsupported Spell Gem (Quartz)
0e0ba64cba1b2fb1dabc4495 OotA unsupported Spell Gem (Ruby)
d525e3bb4be07f776ad21b5f OotA unsupported Spell Gem (Star ruby)
a46e16aa15bd9bc06190d9d9 OotA unsupported Spell Gem (Topaz)
889e961e5e53295687f16875 DMG unsupported Spell Scroll (1st Level)
680db5473dd2996433609c0f DMG unsupported Spell Scroll (2nd Level)
27545f51174d56b6fa39a2bc DMG unsupported Spell Scroll (3rd Level)
64208408c3aea02fe7d654a2 DMG unsupported Spell Scroll (4th Level)
8bcee69c69766ede87a71fa3 DMG unsupported Spell Scroll (5th Level)
1c702324f190f7cf70e7fade DMG unsupported Spell Scroll (6th Level)
c87b181d0d5df3869ddfe3ed DMG unsupported Spell Scroll (7th Level)
2aff67f588518ad0705d56f3 DMG unsupported Spell Scroll (8th Level)
a2591858c305c7b6f2761be3 DMG unsupported Spell Scroll (9th Level)
3e99bee9831cdd6784bee6dd DMG unsupported Spell Scroll (Cantrip)
c0d933eda9520bac1c3ff718 XDMG unsupported Spell Scroll (Cantrip)
c92d758d2c26199446aef113 XDMG unsupported Spell Scroll (Level 1)
  06904566d4a3ed73963365ee XDMG unsupported Copying a Scroll into a Spellbook
27f50b20446eb703f49b557b XDMG unsupported Spell Scroll (Level 2)
  17d8ae4f72a5eb1ad6fa884e XDMG unsupported Copying a Scroll into a Spellbook
39bbf5f9f5017a28971f2b68 XDMG unsupported Spell Scroll (Level 3)
  79c2bbfd054b36f7eaf1b84e XDMG unsupported Copying a Scroll into a Spellbook
fcbac20c615f3526b8545837 XDMG unsupported Spell Scroll (Level 4)
  d8308402ae222bf22d92f187 XDMG unsupported Copying a Scroll into a Spellbook
bd04ab572fdc729ff992879c XDMG unsupported Spell Scroll (Level 5)
  9117ba6e234e87f324e293e6 XDMG unsupported Copying a Scroll into a Spellbook
bac253719091ade020efffbe XDMG unsupported Spell Scroll (Level 6)
  3b5c22ca763f7bdc8119ee5f XDMG unsupported Copying a Scroll into a Spellbook
f5a9ff65580aa4b4dcb2cbf1 XDMG unsupported Spell Scroll (Level 7)
  566c4a7264cab86d001a1aa6 XDMG unsupported Copying a Scroll into a Spellbook
8da11f283864d65449ce396f XDMG unsupported Spell Scroll (Level 8)
  cec7cd79e215dcb673ee5467 XDMG unsupported Copying a Scroll into a Spellbook
b10956394867beac00666f7a XDMG unsupported Spell Scroll (Level 9)
  0764057872096d714cb6cd17 XDMG unsupported Copying a Scroll into a Spellbook
66ff6b64d1b098a729e0fe7c EFA partial Spell-Refueling Ring
973be78349ce0d2ececf4e7c PHB unsupported Spellbook
5a8e7f0ffc0501454a6873ef DMG unsupported Spellguard Shield
425d41f757eeb68e80a86f47 XDMG unsupported Spellguard Shield
9f6423a329994166deaa1bbc AAG partial Spelljamming Helm
  f22bce27f20260ebd7d31946 AAG unsupported Transfer Attunement
  a76bde87eaf2880e2f8906e9 AAG unsupported Cost of a Spelljamming Helm
1014d33fff054ee5f6a4bb23 ERLW unsupported Spellshard
543609e77cfa5262a6ec8834 TCE unsupported Spellwrought Tattoo (1st Level)
182b14dc042ab162d614aac3 TCE unsupported Spellwrought Tattoo (2nd Level)
5bba42a715df9bce8faddead TCE unsupported Spellwrought Tattoo (3rd Level)
964999eceb573621eae583f4 TCE unsupported Spellwrought Tattoo (4th Level)
fbbfd220a25f0cad7568ceee TCE unsupported Spellwrought Tattoo (5th Level)
13eb60265cb46e7f6acb2ce1 TCE unsupported Spellwrought Tattoo (Cantrip)
da047ed13c5774cd861cc7ec DMG unsupported Sphere of Annihilation
0e8c81d1583f345ceae21a91 XDMG unsupported Sphere of Annihilation
  b18fbba90018e32372357880 XDMG unsupported Controlling the Sphere
  c0e01ce03220abe32a8beccd XDMG unsupported Sphere Interactions
c04caa1903a2b63104e33cdd LMoP partial Spider Staff
2fdc2bddc6df42626765f3ca PaBTSO partial Spider Staff
  664ba6aed3d6dcbb5a7d7b70 PaBTSO unsupported Spells
417288a486752b04781d43b0 GGR unsupported Spies' Murmur
fd16175ebbb16995e20b719a WttHC unsupported Spiked Shield
  09f4b1dd5902f53e074e94b7 WttHC unsupported Shield Bash
  680d3b81a016f417afd49654 WttHC unsupported Spike Salvo
6cfc043bb44df0ce7af1366c BMT partial Spindle of Fate
  d31c8fb68573b7df9c9d0d06 BMT unsupported Battle Foreknowledge
  e8037003da91f82444332d66 BMT unsupported Doom Foretold
  b1640ef8154cd48dc1b138be BMT unsupported Twist of Fate
4ebe7c64995eb4552025d408 DMG partial Spinel
6d27797d2c93222ac17d8f81 XDMG partial Spinel
fcd3bceb71a2c790b427e6c3 XDMG partial Spirit Board
46dd3fa398ce6d8064c44314 PHB unsupported Sprig of Mistletoe
13df50b85a037cff9af52662 XPHB unsupported Sprig of Mistletoe
d645d3086abde12367b68444 PHB unsupported Spyglass
e37ab9da18173557c6b2cce4 XPHB unsupported Spyglass
3ab9c6c6dfe4d7185a376f5f AI unsupported Spyglass of Clairvoyance
67d420c0d271816356d0ec07 AAG unsupported Squid Ship
24d262bbf33805954872556e PHB unsupported Stabling (per day)
00c8b43ee47bfb7eef351f4b XPHB unsupported Stabling (per day)
d8af4b55519aa0f6a9bfd6a0 XDMG unsupported Staff of Adornment
eb92004ab68b71fa61868d8e XGE unsupported Staff of Adornment
4a1f0934828acb3db749f035 XDMG partial Staff of Birdcalls
  accaa3b936b3fd7552f256ce XDMG unsupported Regaining Charges
b8c5a40342a286bc48ddee78 XGE partial Staff of Birdcalls
7147cef4388d279d577c5dfc DMG partial Staff of Charming
b8a91a628c0cb01a4ada54b0 XDMG partial Staff of Charming
  3359ff8d18ade10e58e253b4 XDMG unsupported Cast Spell
  c5ee199ad4f38c0e1c08932e XDMG unsupported Reflect Enchantment
  892210eed39a90e3caee7efe XDMG unsupported Resist Enchantment
  d947b299edcb11330c830794 XDMG unsupported Regaining Charges
8dfda4a70e44802fa7db2648 LMoP partial Staff of Defense
dd2b20f01035e19eb6525a84 PaBTSO partial Staff of Defense
  6de4b4157cc128365366d879 PaBTSO unsupported Spells
8a57a45f7d7faf9178774b1f EGW partial Staff of Dunamancy
  39e8cfed33a5288b86fb53fb EGW unsupported New Possibility
291c43b4effc8d5614807eb3 CM partial Staff of Fate
  ed06a18ada40507532e766f4 CM unsupported Altered Outcome
1693926170e1aae723af72ef DMG partial Staff of Fire
eebbb8523d6b1b6061e84f08 XDMG partial Staff of Fire
  277b6c4586a133cbfe2fb650 XDMG unsupported Spells
  bcd2d215120d141d3705759b XDMG unsupported Regaining Charges
00f5f74677f48238359ebd4f XDMG partial Staff of Flowers
  6c593d42ed5abc6718eab6db XDMG unsupported Regaining Charges
4d84c3131b4a81158011904e XGE partial Staff of Flowers
caa2780ba79b796953d65966 DMG partial Staff of Frost
f5efd686026db423fadc0f34 XDMG partial Staff of Frost
  160e181e7e1b1676694dbbbb XDMG unsupported Spells
  1f51e9efb61a29aacdecdd70 XDMG unsupported Regaining Charges
6f78e05e5ad641fb475fe513 DMG partial Staff of Healing
144f52f6649fd7aae64b261a XDMG partial Staff of Healing
  b7c658a184a40b81b1686724 XDMG unsupported Regaining Charges
76543a98f01f662e2bcf485d DMG partial Staff of Power
  b2f5d822508821e06b873072 DMG unsupported Power Strike
  73e6234076c2aac82f64901c DMG unsupported Spells
  4d61a6f73472dcf83e6ec36f DMG unsupported Retributive Strike
3af3d3dcc3d8e92841b3ba84 XDMG partial Staff of Power
  9bf90bf37b819ff9e0ea944c XDMG unsupported Spells
  0fecad5123290ecc79bb7da0 XDMG unsupported Regaining Charges
  d2f8c8fa34a6667f0c7bd646 XDMG unsupported Retributive Strike
3e7655d61f8bb547f9eb8321 QftIS unsupported Staff of Ruling
  20ac43125dfece0a1eb73493 QftIS unsupported Orb of Lightning
  00e3ccfa9ba385745eac50bd QftIS unsupported Staff to Snake
  ccd821485b0ed031342c82fb QftIS unsupported Thunderclap
59845ee476c2b38e360c8321 DMG partial Staff of Striking
bb45ec0fe44c34d772f17be4 XDMG partial Staff of Striking
  3fb5b2eed1ca1be6735cf951 XDMG unsupported Regaining Charges
4cc45a019cde6ae5156d921f DMG partial Staff of Swarming Insects
  8eab78798853d01bc465dc37 DMG unsupported Spells
  ae91d4c71c58d3df2bd24bf5 DMG unsupported Insect Cloud
778b858cd56469eef03dacab XDMG partial Staff of Swarming Insects
  be294b9cf624e44cc38fcba1 XDMG unsupported Insect Cloud
  e4bf6ae6113b7717d76c6ec0 XDMG unsupported Spells
  748a0d51bded482228a310e2 XDMG unsupported Regaining Charges
eab87ad890c2df7b0dd52e33 DMG partial Staff of the Adder
a2966f9cd19c1d0bfc568b2f XDMG unsupported Staff of the Adder
d4f76a3f98c7fe0df24e5cb9 ToA partial Staff of the Forgotten One
  0d58f40b6cbe96c61a518ad1 ToA unsupported Beneficial Properties
  8864dfe466cdae6bd1ba80ae ToA unsupported Invoke Curse
  bdfcb9d084a12cf77e92d273 ToA unsupported The Forgotten One
  f8da2788a4356150e935c499 ToA unsupported Destroying the Staff
c00c5ecb89adffb862bc7393 EGW partial Staff of the Ivory Claw
d1d4fbdc9386ec2ccf39efcd DMG partial Staff of the Magi
  944bb90b0815367b11da3315 DMG unsupported Spell Absorption
  4f0a0fd8f652fbf7636348e2 DMG unsupported Spells
  05b8f3f63b44598f6db9f3a4 DMG unsupported Retributive Strike
6fe63157ac23df44aad8e5dc XDMG partial Staff of the Magi
  67fa8a1c2cef7a71b1f7ba02 XDMG unsupported Spell Absorption
  760ef9b20ce3c77e1922128c XDMG unsupported Spells
  14b57240cdd48c0184c90889 XDMG unsupported Regaining Charges
  4d1bece3da72eb95147eb4b9 XDMG unsupported Retributive Strike
a5cb1058655db5bd5bc7f887 DMG partial Staff of the Python
31b680bf51646bbfb43167ac XDMG unsupported Staff of the Python
45ae2049ee8ac4337b0f384f BGG unsupported Staff of the Rooted Hills
  7c2a0480512d58ee7be78f94 BGG unsupported Invoking the Rune
38c9c4c513f8ba420a0a0249 DMG partial Staff of the Woodlands
  5329d205016d0ea6f6e9179a DMG unsupported Spells
  ab463d60fbedbe7ec563b92d DMG unsupported Tree Form
9514d5e98937eb7319ae2433 XDMG partial Staff of the Woodlands
  3dd07d399790bc5c455b1436 XDMG unsupported Spells
  6723688c26009aee95870db4 XDMG unsupported Tree Form
  f11b0257649c4d7830197725 XDMG unsupported Regaining Charges
af356dc1bb76ba09a1fdd084 DMG unsupported Staff of Thunder and Lightning
  3d5c2471a992cd05c2af930f DMG unsupported Lightning
  9afd5181c2f65fe26459cdc0 DMG unsupported Thunder
  c6c5cab96d4a12a6509e37cc DMG unsupported Lightning Strike
  83df1e4d07e6298d0c4bc58c DMG unsupported Thunderclap
  2d2f22bd425d774a10e5afaa DMG unsupported Thunder and Lightning
d9075782dab5615d7b7abbdc XDMG unsupported Staff of Thunder and Lightning
  7ba6086c9efc1554e36d9a51 XDMG unsupported Lightning
  c33201ffd5d1d12b9a1585d4 XDMG unsupported Thunder
  1bd47f67c053fed89be755b2 XDMG unsupported Thunder and Lightning
  cf2134b01c0ac1084c15fcd0 XDMG unsupported Lightning Strike
  2e15e84383c66112ba44cf34 XDMG unsupported Thunderclap
338c685a01b2dba611d1fdb9 DMG partial Staff of Withering
2077b6d448f4b0c6cae26028 XDMG partial Staff of Withering
dad4a207088579173336aa80 BMT unsupported Star Card
449080c339a9cecf83a7cb78 AAG unsupported Star Moth
a95a7e29aa13c10bdb63a9a0 DMG partial Star rose quartz
43b230676a0b78e5e10a40c0 XDMG partial Star rose quartz
3f38591bbfd58190e54ffcdd DMG partial Star Ruby
56850d7c0014d7c7d6da08ca XDMG partial Star Ruby
fd4f6d42f9cf3059bd7c90ab DMG partial Star Sapphire
d5f8f12673c31f319acd3e32 XDMG partial Star Sapphire
ea262d08377a0cc3beb9772b PaBTSO unsupported Statuette of Augury
e91547cda9aa938aeb1f11b0 CoS partial Statuette of Saint Markovia
40d940508f488118e24fd705 WBtW partial Steel
  a855f84842ba96dece2229ea WBtW unsupported Revivify
  38eaff66ddade1b0c57c0f3d WBtW unsupported Sentience
24958bcda606933cc0446f63 PHB unsupported Steel Mirror
4fb256335ca218e05615b383 FTD unsupported Stirring Dragon Vessel
5fa093524dd1d61c1cff17ea FTD partial Stirring Dragon-Touched Focus
  71aa7c682f8859c7c4d91ce5 FTD unsupported Chromatic
  e8c042a89742af296eac2171 FTD unsupported Gem
  99323e4be725c098eadccd0d FTD unsupported Metallic
a8fbe80ad7f07ea74b3ae9df FTD partial Stirring Scaled Ornament
78ce45a62f6b685a332ae59f DMG unsupported Stone of Controlling Earth Elementals
1a875503a0dfd548ae27dd1b XDMG unsupported Stone of Controlling Earth Elementals
e313e553335bd92005526022 AitFR-AVT unsupported Stone of Creation
  37a978afcbc44d1e3ce5c3b9 AitFR-AVT unsupported Random Properties
  8e8c526f05ab9fa2f5a81f4b AitFR-AVT unsupported Stone Smithing
  1eeb91a1543ce9354fbe760b AitFR-AVT unsupported Cut into Pieces
  feb32aa6852c060756636471 AitFR-AVT unsupported Raze or Reshape Creations
  9ae488a67c71eaf74459f010 AitFR-AVT unsupported Destroying the Stone
9b8fdc73cd9d5dc1f35e048f WDH partial Stone of Golorr
  e8fab450e3a5d43c8180f2ac WDH unsupported Random Properties
  ad00bf19a73758d21413b388 WDH unsupported Legend Lore
  33b48d8947c6983e9cc59cf8 WDH unsupported Failed Memory
  3359cc09fba2751129cafc84 WDH unsupported Sentience
  651a3ba36630f0d016b1e9bd WDH unsupported Personality
  0864dee33558183ff262c6f1 WDH unsupported Destroying the Stone
b65a6679a07ab1c6afb28ea0 DMG partial Stone of Good Luck
da2a1c97e620b010472aefdb XDMG partial Stone of Good Luck
415dda164ad37a9689e47ba8 TftYP partial Stone of Ill Luck
  1f91a4471745a89770744586 TftYP unsupported Curse
58fad070180e459109591f75 BGG partial Stonebreaker's Breastplate
  56c990b6c5a5651efe4d7f1b BGG unsupported Invoking the Rune
8d598bf934383d205e87d963 BMT partial Stonemaker War Pick
  ff5b050c3798fd9bf32957a8 BMT unsupported Meld into Stone
  f66a8b1a39602c9991edee38 BMT unsupported Petrification
13a4b18634c7534beb7d0e2b OotA partial Stonespeaker Crystal
40de05896b0f7ea461f6da39 CM unsupported Stonky's ring
357b0addcfc7c24d5158121d PotA unsupported Storm Boomerang
e96b71624609e9d0b95e2695 EGW partial Stormgirdle (Awakened)
  f6746052542b9be8791ccfcc EGW unsupported Awakened
  ff3b0282f4862c3eed5998cc EGW unsupported Dormant
e0a1779662cf17014b9ff3f1 EGW partial Stormgirdle (Dormant)
  c6270344891d35c755e2cc65 EGW unsupported Dormant
7faafd569a0125804479eba6 EGW partial Stormgirdle (Exalted)
  e874d442e243be68d95a80c4 EGW unsupported Awakened
  a6e6249c7a23033ceb875d05 EGW unsupported Exalted
  597ae973242c8e119c1ddc22 EGW unsupported Dormant
d64ab844f0f5d33b4e6bdffd XPHB unsupported String
acd2ab42de822a92d08053c1 SCC unsupported Strixhaven Pennant
a53bf7233fba678bf94f52b3 WDH partial Sun
e73e39ccefdbb010a1bc515d PSX partial Sun amulet on a beaded chain (Sun Empire)
a6c7d22c78660c8bd4b82438 DMG unsupported Sun Blade
f114dc51e5ce0e0a1594906b XDMG unsupported Sun Blade
  c6085af7dc6c4c096e0f1722 XDMG unsupported Blade of Radiance
  98d21e5269da6590beee27e8 XDMG unsupported Sunlight
98094080c738257d4fd8e441 BMT unsupported Sun Card
477b2d6e523a35f580db75f8 BMT partial Sun Staff
  0fba9634bd5dee85b734a5b4 BMT unsupported Solar Focus
  8dfff1e300840485a951b606 BMT unsupported Sunny Glow
2099719868ea184987b37d29 GGR unsupported Sunforger
189bcebb4b285c98997cadd2 CoS unsupported Sunsword
  412ac209c031d4fbb1e1a123 CoS unsupported Sentience
  66c2ff49492207f2a336c9a0 CoS unsupported Personality
f0cc9e8c8bbc484c36794840 VGM unsupported Survival Mantle
97ed58168fdd653ad28f8707 XDMG unsupported Sword of Answering
c23181b6bb1e850a46bd69c5 DMG partial Sword of Answering (Answerer)
d127adf4b3dc6eb1cf441aac DMG partial Sword of Answering (Back Talker)
6b36371dd249da72e18e5516 DMG partial Sword of Answering (Concluder)
655f9fc7af48d87f63860d8e DMG partial Sword of Answering (Last Quip)
cc846a8fb309b83ed02cf411 DMG partial Sword of Answering (Rebutter)
0b9690dbcdf114d9d281530e DMG partial Sword of Answering (Replier)
1e159d2732fd115941de8e84 DMG partial Sword of Answering (Retorter)
f6ad6930dbeadee3f2988ebe DMG partial Sword of Answering (Scather)
659142c5596e92de9206d3b9 DMG partial Sword of Answering (Squelcher)
c5a72c272d0e44942babf307 DMG unsupported Sword of Kas
  cae8b367c0b4af322bc09781 DMG unsupported Random Properties
  0a74c7401eebe8455df5b2a3 DMG unsupported Spirit of Kas
  e1cff4f2e3afc487bafd9e71 DMG unsupported Spells
  218220c47184fc8842d687d5 DMG unsupported Sentience
  d38c7712e8ca795361ef75ff DMG unsupported Personality
  03083a6d030996951f4f7bf6 DMG unsupported Destroying the Sword
264a23f3fee57c3701ceb6f5 XDMG unsupported Sword of Kas
  aafec123e0b4c38ae5b560df XDMG unsupported Bloodthirst
  e655628bd70dfdfbbfc6fecb XDMG unsupported Magic Weapon
  1ef2edd5ee8284b9a5998617 XDMG unsupported Random Properties
  e24f598f933b4a74cd0e5c63 XDMG unsupported Spells
  79424ec3a167ce6e16a6397d XDMG unsupported Spirit of Kas
  008023c6f38da1c91f32063e XDMG unsupported Battle Hunger
  518acf45d0c435a850840fd4 XDMG unsupported Blade of Defense
  598ba9033d59334c61f93733 XDMG unsupported Necrotic Resistance
  fa3c6d30c673b50a207de8c4 XDMG unsupported Sentience
  8803c9be8045a1de92eefb8d XDMG unsupported Personality
  0008eb68571c87e2c3dcd96b XDMG unsupported Destroying the Sword
24c237bffe9f85559a84ee08 GGR unsupported Sword of the Paruns
90c64e270740049363fe4cab BGDIA partial Sword of Zariel
  cf96b3f6a34847ca92f8f7c9 BGDIA unsupported Attunement
  714c8756bfccd157d1d5c967 BGDIA unsupported Angelic Language
  5e10593bd4b051ea3db2dca3 BGDIA unsupported Celestial Resistance
  6d7e17e6ad4179e3622c2a64 BGDIA unsupported Divine Presence
  1bd319c94234681f386c1af8 BGDIA unsupported Feathered Wings
  a7b3aab65c39074098ddef72 BGDIA unsupported Truesight
  111b74310b37d05c3696b6ec BGDIA unsupported New Personality
  7060bb7fc264f3abce8ec679 BGDIA unsupported Holy Light
  544786fbd248dcd72f0ef6c6 BGDIA unsupported Random Properties
  35f4d855bdd80995ceb32628 BGDIA unsupported Searing Radiance
  3c9f2f0b9e7983c06373a8d6 BGDIA unsupported Sentience
  f0850d6101ed5ceee8bde0eb BGDIA unsupported Truth Seer
  f31cc5b3b4eb070ec26bd84c BGDIA unsupported Destroying the Sword
2e8cac6611203753a835bd25 HAT-LMI unsupported Tablet of Reawakening
be039aa2ad6163bd4514d6fa BAM unsupported Talarith
688c76f2de2bac33c7ddc82a DMG partial Talisman of Pure Good
f5db9f2e7dccfc150320b525 XDMG partial Talisman of Pure Good
  c706a8dd73b1bde6a2e54da1 XDMG unsupported Holy Symbol
  5b39048da5e77c725607fb68 XDMG unsupported Pure Rebuke
94768e43e2f1d53e9dae53c7 DMG unsupported Talisman of the Sphere
cb96b30c5675947ba83ae837 XDMG unsupported Talisman of the Sphere
b9fe14786eb1be6d6f4c2632 DMG partial Talisman of Ultimate Evil
ec132a1ed0c1cdc4eba1e77d XDMG partial Talisman of Ultimate Evil
  f87105e80c0e587a103fc2b7 XDMG unsupported Holy Symbol
  9f02ea570596eb271445edd7 XDMG unsupported Ultimate End
ca31445cdb104e6b1c4c9d15 XDMG unsupported Talking Doll
c7bf22e2d37bfb2752b3bccc XGE unsupported Talking Doll
1c67a398d592f2f90e27a4a3 BMT unsupported Talons Card
e2e9f6f82d8a15464ead9844 WDMM unsupported Tangler Grenade
7ed355d7a4e917b6ff8432f1 PHB unsupported Tankard
a73486b503ac043e3a9ecac9 HotDQ unsupported Tankard of Plenty
e18784d863ee1a87be489328 XDMG unsupported Tankard of Sobriety
5bd1b816690a92178741c176 XGE unsupported Tankard of Sobriety
bda129f4eae9b9af027bc5a7 WDH partial Taol
8045ad4ded1241a23edb5517 DitLCoT partial Tasha's Creeping Keelboat
f6060b25194518acc09da619 WDMM partial Tearulai
  3637a27ea724019c256f0193 WDMM unsupported Spells
  fa81dae93ac81291afc154dc WDMM unsupported Sentience
  e3b547d60b400800a9df9c36 WDMM unsupported Personality
501080fa2781c92571a5521c TCE partial Teeth of Dahlver-Nar
  576d656de9e4860e26ed4b60 TCE unsupported Using the Teeth
  8707799abcac27f81eabc291 TCE unsupported Sowing Teeth
  8a4abe7fbf55e72a87555e1b TCE unsupported Implanting Teeth
  0a14637bc5d7fb814bc77a65 TCE unsupported Recovering Teeth
  537d96cc480644700dc9c3e3 TCE unsupported Destroying the Teeth
859ec52f0800d5b129873e05 ToA unsupported Tej
67d63eed4985ed40cb408768 CRCotN unsupported Teleportation Tablet
b07123588f484715c2b3565a WDH unsupported Teleporter Ring
40bb7b5e7cc96d18bd0e8de5 BMT unsupported Telescopic Transporter
3b47417294dd97c0f7fb8ed6 XPHB unsupported Tent
0a4997afe02a04686f4e4bfb DMG unsupported Tentacle Rod
dffdad83612b8ea8e835d589 XDMG unsupported Tentacle Rod
9d55d340e362415d8fa2c06b FRHoF unsupported Thayan Spell Tattoo
  ab5838798f26d20dec9d7934 FRHoF unsupported Inking Thayan Spell Tattoos
0d58e57ff89083cd782e3872 EGW unsupported The Bloody End (Awakened)
  d963d002abc21fd798954d22 EGW unsupported Sentience
  e95ed1211a9a04d3ac8a37ff EGW unsupported Personality
  5628bbce0281eb075b5b48c5 EGW unsupported Dormant
  a10beb76085798cc5c951faa EGW unsupported Awakened
  0c8f89e4c596bd86d4717dcd EGW unsupported Betrayer Artifact Properties
cbca995abca2837f4c793273 EGW unsupported The Bloody End (Dormant)
  671f559d6e87de6f3d1b1cc1 EGW unsupported Sentience
  6920d850bc4b494e7a75dc23 EGW unsupported Personality
  c5fb0aa8fc2009efef226a9e EGW unsupported Dormant
  3534f6b3de07b5be6b10204b EGW unsupported Betrayer Artifact Properties
934ce139bf59e8d50d1ef533 EGW unsupported The Bloody End (Exalted)
  73e50bdbf2d4fb08f04bb4db EGW unsupported Sentience
  ae9f105f06eda6c071cd94ed EGW unsupported Personality
  66185e3ace28a9d72715632c EGW unsupported Dormant
  edd232038899624edcd6e722 EGW unsupported Awakened
  999e7ed76c3dc50da5816a47 EGW unsupported Exalted
  d261552cae680e760687a7cf EGW unsupported Betrayer Artifact Properties
113269459b29f5755d9f1b53 IDRotF unsupported The Codicil of White
1d92ee9cebb91d5965656e18 IDRotF unsupported The Incantations of Iriolarthas
05ab6f4e898cd5260bff596b IMR partial The Infernal Machine of Lum the Mad
  4f2ee17ad68ea2067aedbce2 IMR unsupported Silver Wire
  f58057f1aff2494c2fd939c0 IMR unsupported Summon Monster
  2b2c21aa0469a4e350006e57 IMR unsupported Wish
  9ed4065aee30537694bb2374 IMR unsupported Random Properties
  326c59b974fad5b79a8b8bd2 IMR unsupported Destroying the Machine
9739ca5d587a6fe19657e977 EGW unsupported Theki Root
550a106f9c213c828c05654c IDRotF unsupported Thermal Cube
142935ae681d51014fb051d5 IMR unsupported Thessaltoxin
8ee6baf32d1f196464ca857f IMR unsupported Thessaltoxin Antidote
bc118723a48b6a4a4e2f3086 PHB unsupported Thieves' Tools
947b1cd9d2509170d17cf17a XPHB partial Thieves' Tools
  c4920a729c4fee25a71548b5 XPHB unsupported Ability:
  0b5a33fbc2c262a32d06f0c3 XPHB unsupported Utilize:
80111f66b50abc921968875d PHB unsupported Three-Dragon Ante Set
abbfacce463bc8c3b18afb05 XPHB partial Three-Dragon Ante Set
  fb902b2a8840b364f38ae18c XPHB unsupported Ability:
  ac9fed8eb75c93a4b06812ce XPHB unsupported Utilize:
5ae4718e9647855f0ce9bc77 BMT unsupported Throne Card
1a26a20e924a39f0c06d3239 TCE partial Thunder Absorbing Tattoo
  392250efdd0f7939ad199d2d TCE unsupported Tattoo Attunement
  efa1cd06b208ceab89d093b4 TCE unsupported Damage Resistance
  1f83941b50e7d0de70c3b9c4 TCE unsupported Damage Absorption
4a2f889a3753231e9d0b3e8e BGG unsupported Thunderbuss
  da5f37e669e1e96a28a44f34 BGG unsupported Invoking the Rune
35b92f6109c80d7a7c952767 XDMG unsupported Thunderous Greatclub
  15e1619aadadccbbadbf27b0 XDMG unsupported Clap of Thunder
  0ee8deec9e4236fcaae9b012 XDMG unsupported Earthquake
9123ead5d8695a238102d77f BMT partial Tidecaller Trident
1b20f16b78e324ec3136f9a5 DMG partial Tiger Eye
6df4b02441c9d910c96eea78 XDMG partial Tiger Eye
ca8d69853600cae90eed407e AI partial Timepiece of Travel
  40f526b5cb238d84e7a36cbd AI unsupported Turn-by-Turn Directions
  a682d8ddba762a413daff8af AI unsupported Get Away From It All
  6f58b951b27d9c827ca26213 AI unsupported Part of a Whole
0447fed8c163a02e4b7cbf18 PHB unsupported Tinderbox
16b91f53a428e04f70b691ed XPHB unsupported Tinderbox
a6ff3bbbf783688132099068 PotA partial Tinderstrike
  49f11d22f7d60b1a583903b8 PotA unsupported Fire Mastery
  81bb61f013fbfb59bc627ac0 PotA unsupported Dance of the All-Consuming Fire
  b555804aa8057e28de3be6f5 PotA unsupported Flaw
c61a067bcc67277077dbf190 PSX partial Tiny jade figurine (River Heralds)
e08607ca6e9ef408e8cb633f DMG partial Tome of Clear Thought
46011b6e680bf42c8c9d00dd XDMG partial Tome of Clear Thought
c808b21cf783d1315d59ac0d DMG partial Tome of Leadership and Influence
48892fb734bf89ccd0dec2bb XDMG partial Tome of Leadership and Influence
3a46bb2be8e8f15b290763f3 CoS unsupported Tome of Strahd
a326e37cc10941b8f826b1f4 FRAiF unsupported Tome of the Dragon
878ce9775faca0093e095cff DMG partial Tome of the Stilled Tongue
26348b74ac41be33dac80669 XDMG partial Tome of the Stilled Tongue
ea1a2c1fcb0d75913a747d59 DMG partial Tome of Understanding
a29f188e49029353099c3727 XDMG partial Tome of Understanding
9377f1bbed369e6e6b66d851 DMG partial Topaz
47a1b41f5763b6281af7345e XDMG partial Topaz
debf9611fb7fea8b664865f5 FTD unsupported Topaz Annihilator
5530fa776828e9a0bbf485c0 PHB unsupported Torch
53e5961b58c2703ae9a209d8 XPHB unsupported Torch
800b48d6f0cfaddb4a615494 DMG unsupported Torpor
7f171abe72215e2a0d785a11 XDMG unsupported Torpor
a707f7c676c265c245abb36b PHB unsupported Totem
70fae2ed356336dc7b34b349 DMG partial Tourmaline
7cd8af8695eab45777555ac0 XDMG partial Tourmaline
f95ba3633315e03c9893d43d AI unsupported Travel Alchemical Kit
de2831f22a545a9d2b96a8d9 PHB unsupported Traveler's Clothes
812ea2ef2ae56c7ad5b34d7d XPHB unsupported Traveler's Clothes
fadaccb0ad3ded84df1c4966 PSX partial Treasure chest crafted of exotic wood with gold fittings and opals (Brazen Coalition)
8bec75d97ded32867f24c06c DMG partial Trident of Fish Command
4cc02c32acf7454cb7d42c6c XDMG partial Trident of Fish Command
dd197da51f68863507f9f7c2 AI unsupported Trinket
28fd4380e4f9de4c30e2308c CoS unsupported Trinket
762e564682fa1fdf356620a7 EET unsupported Trinket
0e5a64c6ff0a90d76aeae01b PHB unsupported Trinket
416200dcc941c2a4fa1657fa XPHB unsupported Trinket
42150f0ac63e27f0fadaa3e1 CoA partial True-Ice Shards (Dagger)
  3aa059fbe917619327cf87f2 CoA unsupported Random Properties
  2d3f8753c8ebb0164e794145 CoA unsupported Sub-Zero
  572db4015ab169c298f91989 CoA unsupported Mental Command
  78e313ca24cab45809f03df8 CoA unsupported Omniscient
  eb65519a8c4be76ef7f9e7de CoA unsupported Destroying the Shards
09a76bc8ff87e4775ee433a6 CoA unsupported True-Ice Shards (Rapier)
  2e3faf47dcc9cdd9138182eb CoA unsupported Random Properties
  1dfbe49ee82bdcdf2da31aed CoA unsupported Sub-Zero
  67015dfff0dc32489a94295c CoA unsupported The Best Defense
  486b8798528a2e3be231ce19 CoA unsupported Mental Command
  6b161529ad37dce6f6030397 CoA unsupported Omniscient
  2c0cff4b4ac8fb63e5aa31d3 CoA unsupported Destroying the Shards
b1be29c747173f43e48b19fa DMG unsupported Truth Serum
2100c667fa5a6d2ba8a7e46d XDMG unsupported Truth Serum
87f6e4cca88ed7bdc6fa3697 DMG partial Turquoise
a4aeabf1ca2e9f62f3c893e8 XDMG partial Turquoise
78aa8ce35dd28a2a1217438a AAG unsupported Turtle Ship
a025c59a244d8e5d8c6a916a MOT unsupported Two-Birds Sling
bb6797aab01af36745fc78ee PHB unsupported Two-Person Tent
10d28ff6a72cabbd4526b793 AAG unsupported Tyrant Ship
937a08228826400e4fc64b08 FRAiF unsupported Ulcrun
1abc0ad2d0af6e88aebce499 XGE unsupported Unbreakable Arrow
1da9ee7fe4ce536743337e65 ERLW unsupported Uncommon Glamerweave
4ef358c35946594d3993ef05 DMG unsupported Universal Solvent
78f808a545a5f8615a41bd51 XDMG unsupported Universal Solvent
5085a33ef346632b073fe9f2 XMtS unsupported Vanquisher's Banner
ce239c288fcf8ee2265b31de WDMM unsupported Vanrak's Mithral Shirt
60efb434da549de727af62a4 PSX partial Velvet doublet with gold buttons (Legion of Dusk)
bcecc6c0dd4f58e78c065342 ERLW unsupported Ventilating Lungs
665035ce667bfbcca7a9adf3 EGW partial Verminshroud (Awakened)
  b249c5781b7ba92302b1de50 EGW unsupported Awakened
  2748b6c36dbda217f949ce2c EGW unsupported Dormant
7898333ec3283dad3bf955e1 EGW partial Verminshroud (Dormant)
  fae9cffd9ad976b2e63db838 EGW unsupported Dormant
d57045e7a6d4392dd4c6e79e EGW partial Verminshroud (Exalted)
  ee59119094af1fece25eff4b EGW unsupported Awakened
  999aec3571e6f24b13631ceb EGW unsupported Exalted
  d873585c456711d67a7bc54f EGW unsupported Dormant
bab9e867b3b3ddd030b989de XDMG unsupported Veteran's Cane
75d8e79d3ea672f453e3f690 XGE unsupported Veteran's Cane
8d00f73ae0d76be2c37f511b PHB unsupported Vial
d9c18ecf9373573426234c2a XPHB unsupported Vial
d06f863f579152bb40f6b6ab CoA unsupported Vial of Greed
6c222d9c58f50fa6bfe825fd WDMM unsupported Vial of Stardust
0b69984c2e718be57e25e7d7 AZfyT unsupported Vial of Thought Capture
f21a5e46f3802c2cf7b68a86 BMT unsupported Void Card
1705c63edbf91567eab537bb BMT unsupported Voidwalker Armor
  baa1059b4debbe53949db010 BMT unsupported Curse
83f7e766888c3b456aeca95b AI unsupported Voting Kit
e8b558eea6ef26abdc7e7666 EGW unsupported Vox Seeker
1c1bd77125e5eb70992b78a7 GGR partial Voyager Staff
bac9746c8f5e6006dc884120 PHB unsupported Wagon
3d8506d488470e104702316c XPHB unsupported Wagon
68eedf1f3ce033474a67d7f2 FTD unsupported Wakened Dragon Vessel
9b0a500ec94c1c626313c2ba FTD partial Wakened Dragon-Touched Focus
  17a0213f02989a33d6f980c7 FTD unsupported Chromatic
  b8d21fcea9a2ad7ad7003af9 FTD unsupported Gem
  a95800e36664b9c585d8b7f7 FTD unsupported Metallic
  604a2e9ca2c7ad2311b84467 FTD unsupported Chromatic
  b75fb705de0e4447bbf2bb10 FTD unsupported Gem
  d3c10158093ff1c605a697eb FTD unsupported Metallic
00f0d72f0c90fd724cd59e35 FTD partial Wakened Scaled Ornament
927b51476a18182b563dccd2 DMG partial Wand of Binding
  3eae8eb96cba47ed56246827 DMG unsupported Spells
  053aca7ab1456d47dfb5622e DMG unsupported Assisted Escape
4fddf2711e3e4b74da7d646b XDMG partial Wand of Binding
  6d19d45e8f99791d07b2d418 XDMG unsupported Spells
  74249a8c323b7ec54c1f5d3e XDMG unsupported Regaining Charges
8902bd92b253f2887f054b37 XDMG partial Wand of Conducting
  b41a3fa98c13f375c9e07185 XDMG unsupported Regaining Charges
2deaf063b5eb8de541f59086 XGE partial Wand of Conducting
25b5a135f6bd0c601ad35b5f DMG partial Wand of Enemy Detection
5eb2ba26afc3c5bf602288ce XDMG partial Wand of Enemy Detection
  58a5b6451eab122ab91e952b XDMG unsupported Regaining Charges
fd5bf5ccd4b4c031373bf141 TftYP partial Wand of Entangle
a6c335c200164c8f8b451659 DMG partial Wand of Fear
  b665d7e7b28c15155efa4dd2 DMG unsupported Command
  e5f3b6af378943f511332bc0 DMG unsupported Cone of Fear
cc26a7fef089345ac249b237 XDMG partial Wand of Fear
  b2e9772aecc38880c2ddfb9b XDMG unsupported Spells
  4e2a0b9e2801a19ba848e91b XDMG unsupported Regaining Charges
4b22b3052d0329fb90d8e644 DMG partial Wand of Fireballs
dcdc0ca07268486b216f4fd9 XDMG partial Wand of Fireballs
  8f444e59ee87ebecc0f37518 XDMG unsupported Regaining Charges
b312c1e5fdeaa3753bdafeb3 DMG partial Wand of Lightning Bolts
953e624ae7f45000182195fd XDMG partial Wand of Lightning Bolts
  572c671c42997864ed4f6c09 XDMG unsupported Regaining Charges
93c55f5022cf64b7a2bbcfdf DMG partial Wand of Magic Detection
f068220bf5e255c37932b43b XDMG partial Wand of Magic Detection
350ef51f2e76e5f00555526f DMG partial Wand of Magic Missiles
a9de66ecfc686eefa29ff81c XDMG partial Wand of Magic Missiles
  b9fd96459a5ad58d3acf9124 XDMG unsupported Regaining Charges
c6ded24ca6916d600b73fc50 DMG partial Wand of Orcus
  8dbab7923516114818e82ecc DMG unsupported Random Properties
  e19ff8ecf16b00a7b67f4e4b DMG unsupported Protection
  136dde1c95d3a906d5828def DMG unsupported Spells
  cfdf208b762db2085e891af0 DMG unsupported Call Undead
  66fabad109423fb216ec0a3f DMG unsupported Sentience
  1c570215d29ca69ce7e00342 DMG unsupported Personality
  c8d44968e02df8c90ec256db DMG unsupported Destroying the Wand
0abb9f9443635294c0e2678b XDMG partial Wand of Orcus
  0583837fdbc0a9f24847d69b XDMG unsupported Magic Weapon
  f1ebc618b8b498e67164b898 XDMG unsupported Random Properties
  08e15331df1355606a0eddb1 XDMG unsupported Protection
  c09b709ab1dd1d002bd86b04 XDMG unsupported Spells
  f956e48bced5aad7d9a3b29a XDMG unsupported Call Undead
  582628e3b91f8629e742b918 XDMG unsupported Sentience
  3461d8bb457782f52e8c2ff6 XDMG unsupported Personality
  e1ba620b5962bb8b7dc4ce92 XDMG unsupported Destroying the Wand
22973eb28d09fc8855801ffb DMG partial Wand of Paralysis
81d801d83688a42e71300c02 XDMG partial Wand of Paralysis
  c32c790348c7433a82879b70 XDMG unsupported Regaining Charges
f9f9fef1b002a368ff066839 DMG partial Wand of Polymorph
f75405c6b4ac3e7708e0517d XDMG partial Wand of Polymorph
  4fbd80f579a6f433977a1d2b XDMG unsupported Regaining Charges
d5bb7c38d9893f8971ff7f02 XDMG partial Wand of Pyrotechnics
  c5f95dbcbaf162c8880cb6e6 XDMG unsupported Regaining Charges
109d74c4036f306bb502594e XGE partial Wand of Pyrotechnics
2db3c807dcdf086380a211cf XGE partial Wand of Scowls
2c4fdec0c9d9606922a472e3 DMG partial Wand of Secrets
138ef78f646bd83058d3ea37 XDMG partial Wand of Secrets
b0074fab31fa2bc8a3b49772 XGE partial Wand of Smiles
d3e85433d974b6745a3a5533 OotA partial Wand of Viscid Globs
fcdb1a8fd6f0efe799cb0ca1 DMG partial Wand of Web
21f85a755d5e49ac76d79d3e XDMG partial Wand of Web
  f0389bdd34a4e6b2555a6c7c XDMG unsupported Regaining Charges
a5c1bcfe8441b00717caf363 HotDQ partial Wand of Winter
4f0efbc9787750fbbf8a6fe8 DMG partial Wand of Wonder
5116d579e293840491ac459f XDMG partial Wand of Wonder
  df02f47c762ae04f5412a1b1 XDMG unsupported Regaining Charges
1209181077d2b2cc20dda09d ERLW partial Wand Sheath
8e2e6055f0abe9359a0daf27 BGG partial War Horn of Valor
  cc25e967bd3d02f12edf31b3 BGG unsupported Invoking the Rune
7ba1d717b23a1fb8d3c7d37c PHB unsupported Warhorse
5bd42565c863e197d6e80ad7 XPHB unsupported Warhorse
c6b8803c2ca4ce06faf85f50 FRHoF unsupported Warm Fungal Clothing
2279210138937108545bfdcd BMT unsupported Warrior's Passkey
  5c66fcc7053c1bd948352969 BMT unsupported Transforming the Key
c986d0f468401d9be3998e03 DMG unsupported Warship
3653f625558a6c5e008bd766 XPHB unsupported Warship
75da93273a3b849e8e1fd02f AAG unsupported Wasp Ship
0bf0eb5894573e4682e6d813 CM partial Watchful Helm
b8ddbe10c88828d1f715a895 PHB unsupported Waterskin
53f247d8282ad37db979334e XPHB unsupported Waterskin
045129233ff52eb3ce0e7aa9 DMG unsupported Wave
  5db15b93f53deaf249881036 DMG unsupported Sentience
  c56baa595b7acbca3c6f7770 DMG unsupported Personality
019761891afcc6197cb3622b XDMG partial Wave
  036d0bcd6441bd3e195d9a7e XDMG unsupported Combat Ready
  103de165651c83171ace3ad7 XDMG unsupported Underwater Adaptation
  f838bc67c7459f08d96adb76 XDMG unsupported Aquatic Command
  14aff75694b000518f7dce8f XDMG unsupported Globe of Invulnerability
  edba070844ab9976e0dbad03 XDMG unsupported Sentience
  b07068c19b369ba1e7448215 XDMG unsupported Personality
  6629d2012dbaa43c858a2499 XDMG unsupported Destroying Wave
cd56f718d6e99e1e65e1be64 BGG unsupported Wayfarer's Boots
  9be049532f9d13cdbcc0b2cd BGG unsupported Invoking the Runes
5f1a72b16f17ef5c6fe8e430 TftYP unsupported Waythe
  29218bcbcc480d0994a64e0a TftYP unsupported Sentience
  8a63097ba775c368e4ee4839 TftYP unsupported Personality
8bdfbe9d6c2348dc9e940838 PotA unsupported Weird Tank
408039c3cefc84caeee21ede DMG unsupported Well of Many Worlds
44c37b5fd1932b95e02546c6 XDMG unsupported Well of Many Worlds
dfbf846fb41cdcf8b4328b3b XDMG partial Well-made tapestry that is 10 feet by 10 feet
ac02e06a1c23b0f52b536b5f FRAiF unsupported Whaleboat
1710767a404ab3e02d02c1e7 PHB partial Wheat
05bd98947c00851cf8f5386f XDMG partial Wheat
ac836801a559fbbc6586d23d AI partial Wheel of Stars
  e5c96b401a57222756f2fa93 AI unsupported Portent of the Stars
  e081f99cd9b4486350dca825 AI unsupported Alter Gravity
  447148ffdbc16d56b7f7a74b AI unsupported Part of a Whole
2feafb7f80a9e7132df30526 ERLW unsupported Wheel of Wind and Water
0dbb57af454b0d1583de5a3e DMG partial Whelm
  aabe329541e22999f88a140b DMG unsupported Thrown Weapon
  1209d3ede8b2521937615eea DMG unsupported Shock Wave
  7609a9a6e09cbc67058874ab DMG unsupported Supernatural Awareness
  21983f8c4cbc4bcb8f971352 DMG unsupported Sentience
  f875a1906890de4eff7cde90 DMG unsupported Personality
9835ba269b3e737e1ad76c5b XDMG partial Whelm
  698f1a4d6e0fb0992f425f1f XDMG unsupported Hurl
  26fdd776d917f5b045a0396d XDMG unsupported Shock Wave
  cba4974864e58a96dd9ca9f5 XDMG unsupported Supernatural Awareness
  723b7b66e1af8cb9123c57a3 XDMG unsupported Sentience
  8599c5fb8085b414a2dde087 XDMG unsupported Personality
  1afba8689603954fa1a24275 XDMG unsupported Destroying Whelm
4a10a6ec1a839974d006c8ae PHB unsupported Whetstone
dbbf55b397b991281e0e5909 AI unsupported Whisper Jar
  8c9e1da3851688392b96cfe1 AI unsupported Whispered Encyclopedia
  0265122e435d8391e17d6b92 AI unsupported Whispered Warnings
  b69a7467fc0eaf46ad680663 AI unsupported Whispered Arcana
4338dade9f948339e6e0cfd9 OGA unsupported Whistle-Stick
aadb4c9831ee6f53dba7ea96 WBtW partial White Chromatic Rose
6b60012a415b08045a620817 TftYP partial White Dragon Cape
fa9be932d5721cade0bb93bc RoTOS partial White Dragon Mask
  86a4f745c444d0ec25a3178c RoTOS unsupported Damage Absorption
  02118cea07c06aaf4e8c925f RoTOS unsupported Draconic Majesty
  aa2a1fe41e67b6cc5cf9df76 RoTOS unsupported Dragon Breath
  5c3398161a20ba545baba07e RoTOS unsupported Dragon Sight
  ad5a9f93a57ba8aa67ada3b3 RoTOS unsupported Dragon Tongue
  e4f700de915ec0fad3b0d985 RoTOS unsupported Legendary Resistance
  29ca5ba0f217d90c0dc5e5e3 RoTOS unsupported Winter's Fury
05939d99c2190d499707a930 DMG partial White Dragon Scale Mail
e38dc5ce26e7e165db0e61a0 XDMG partial White Dragon Scale Mail
5e0037b239ff58f6b676e1d3 JttRC unsupported White Ghost Orchid Seed
18803f72ccd0995308a854fc ToA unsupported Wildroot
6c9fc878a0e8d83eabe3b0bd AAG unsupported Wildspace Orrery
04de47396459e61c9b19affb EGW partial Will of the Talon (Awakened)
  7d2f661d416077857409125e EGW unsupported Sentience
  55697c39709c0e060a69c10a EGW unsupported Personality
  040c091544c0397e9324a736 EGW unsupported Dormant
  1ee22995fae06fcd20bfa67b EGW unsupported Awakened
  5af6ee1d5a82e61c16f2de68 EGW unsupported Betrayer Artifact Properties
e08d0fda87983bcfa1890d63 EGW unsupported Will of the Talon (Dormant)
  22e49d2c347e18c4a50a90fb EGW unsupported Sentience
  6b56248e2cf0cad4b43aab92 EGW unsupported Personality
  9b12f6a1677213b4fb86b9aa EGW unsupported Dormant
  8b40a069f54069552cf1555e EGW unsupported Betrayer Artifact Properties
f20861152b609a697064ef87 EGW partial Will of the Talon (Exalted)
  434ce0901462994d3a47acf8 EGW unsupported Sentience
  4bf42aa30e889730e35fbcf1 EGW unsupported Personality
  b6bfdd40d6d07c8c014810e0 EGW unsupported Dormant
  abc6ceb3438ed6cc99d1e2cb EGW unsupported Awakened
  e02fe0a4a59c1408cb28ba99 EGW unsupported Exalted
  5a5e94e499b7a49712089387 EGW unsupported Betrayer Artifact Properties
0a9b5654d8170315f33ddbc8 EGW unsupported Willowshade Oil
dafda144b41a31cc56a434e0 DMG unsupported Wind Fan
f0164cbea85b3487dfcaa961 XDMG unsupported Wind Fan
b941f9299b0df4365309ea42 FRAiF partial Windskiff
bee6a92dad0f9d2d99e5adab PotA partial Windvane
  d362de41dd4ccd1b3e4fff13 PotA unsupported Air Mastery
  54b13c53b795aa292cdd827c PotA unsupported Song of the Four Winds
  9776d47be6e30560f4e5c1ae PotA unsupported Flaw
f62e03534bcd5a770c4eec32 DMG partial Winged Boots
ec85e965518a3786dc899fc9 XDMG partial Winged Boots
9af479935061eeaa0dd8e2b4 DMG partial Wings of Flying
2dc4e209e7615d6f530ea59f XDMG partial Wings of Flying
6136ada2ecb3120f37f5017e PotA partial Wingwear
96a1c6d9803f1866ee08e506 FRHoF unsupported Winter Camouflage
cb1bde2d613add63cfdcc178 HftT unsupported Winter's Dark Bite
5495f2c0ad0db7da2e4e133c WBtW unsupported Witchlight Vane
  15fbf1b66fc312c06b5c75a5 WBtW unsupported Magic Weapon
  53b4ec13da33cedafa35d49f WBtW unsupported Sense Mood
  319a20e7bb2d9f3e3be20feb WBtW unsupported Sentience
  178b18084231f7c0e028d001 WBtW unsupported Additional Properties
5046e7a4faecab89ee963dd7 WBtW unsupported Witchlight Watch
  8bb11ff4f446c744ac35fc03 WBtW unsupported Carnival Setup and Takedown
  d352ea506adbd5bb289bfbdc WBtW unsupported Additional Properties
93d985e068d15ba7d9cb5fd1 SCC partial Witherbloom Primer
90eeb0f8207744d15d489357 SCC unsupported Witherbloom Trinket
c6106ab16da6382868557bd7 WBtW unsupported Woodcutter's Axe
f55c438e4ccb3d740f123128 EGW unsupported Wreath of the Prism (Awakened)
  9e96211a6aae808acdffa071 EGW unsupported Awakened
  d56964c6df0b7c7ee1241e5b EGW unsupported Dormant
fafc1d7b1ed74961e4a49d4b EGW unsupported Wreath of the Prism (Dormant)
  04ea5514ffbca3de7498c340 EGW unsupported Dormant
8b80c1d9942257588d15c810 EGW unsupported Wreath of the Prism (Exalted)
  19ab1224b565c9339c02ab4d EGW unsupported Awakened
  27dccf7d78b4263bc0c55b90 EGW unsupported Exalted
  d74ad123499abf0efe297d1b EGW unsupported Dormant
a3d40a31bfd85d36d0b8e5b2 CoA partial Wrought-Iron Tower
  dc65f0fd79eeaaf4911dbd25 CoA unsupported Random Properties
  815265ea18f64c2cca303575 CoA unsupported The Best Offense
  fe81b5e088fda383f88a35a0 CoA unsupported Rulership
  615174a1eb7274c24d6bd26f CoA unsupported Slag
  688e80ac430561b92fdb601a CoA unsupported Destroying the Staff
e8931fb7ed7e1b2ddcaa9637 ToA unsupported Wukka Nut
6ce4e691505ad7a172af0181 WDMM partial Wyllow's Staff of Flowers
ea5efc9b07638565e7832ce4 BGG unsupported Wyrmreaver Gauntlets
  6efe337ce4d8fe9610c2842d BGG unsupported Invoking the Runes
628d29024fe5ca328802163c SKT partial Wyrmskull Throne
  84042651e8fafa7897db365d SKT unsupported Properties of the Throne
  4cb38930f164f8e554ea9811 SKT unsupported Destroying the Throne
4ce69600bf35d1448523dfd1 DMG unsupported Wyvern Poison
fa4bfcbc66fd0c4697eb5364 XDMG unsupported Wyvern Poison
9f6620648eddf514aa554f5f ERLW unsupported Xen'drik Trinket
71d6e6a3ad119b037731330d ToA unsupported Yahcha
1bd5a090169fa60e1c7d382e FRAiF unsupported Yellow Death
3ad1fb7529fa861bae67c961 DMG partial Yellow Sapphire
73aef3e076c19b743f7da760 XDMG partial Yellow Sapphire
403226404881ed54aa6b8328 CoS unsupported Yester Hill Axe
7fd9f6440a03964298136b43 PHB unsupported Yew Wand
5207c02f5d169b1683810b73 XPHB unsupported Yew Wand
cbf486e3641cbd004a0b766c IDRotF partial Ythryn Mythallar
  3cc2d22b8c5aa21ab39151c9 IDRotF unsupported Touching the Mythallar
f72a82cbabf3ce6e1d45f517 ToA unsupported Zabou
a33f8fd9c71f84de343e5f81 FRHoF unsupported Zhentarim Trinket
10677ba0189f035a7afeffcd DMG partial Zircon
9dc9640c97b821cb1f111609 XDMG partial Zircon
dbe0b88d7dcb00fa900444a2 PHB unsupported Alchemist's Supplies
dde6e3e1a03202e948cfa082 XPHB partial Alchemist's Supplies
  1eb12ba02a40ac2181e92f28 XPHB unsupported Ability:
  2f969c6d5fff025c45ce928e XPHB unsupported Utilize:
  669eca59098346c7539305c4 XPHB unsupported Craft:
bd9f999f840916b75be27816 DMG unsupported Antimatter Rifle
9ca29a2c8f6ce1e8b1aab72d XDMG unsupported Antimatter Rifle
8a739eb20019f3bf15631360 PHB unsupported Arrow
1dfb534d5d8bf2c54898b494 XPHB unsupported Arrow
50c3b67b24f9ed38ddf19449 PHB partial Arrows (20)
217fb6a01e892a2064d1248a XPHB partial Arrows (20)
d73aaed758bb5b2b36d47ccf DMG unsupported Automatic Pistol
03ac5801f14d35b427513690 DMG unsupported Automatic Rifle
6ad9e84eb54b75a95be41a60 XDMG unsupported Automatic Rifle
e2225b9dab73e75256893d50 PHB unsupported Bagpipes
010fedd0ddf492c2c0ba331d XPHB partial Bagpipes
  c07d748d4e8f22fbaf7f86df XPHB unsupported Ability:
  84cd78cd0e2332b77b1df72f XPHB unsupported Utilize:
1ee14609ab58b2b26df7361d FRHoF unsupported Bandore
4929ea3aac86cc8fd3697835 PHB unsupported Battleaxe
e1cb89e5115fab679a47c3c2 XPHB unsupported Battleaxe
f4a0edf72676e5190bee84d4 SCAG unsupported Birdpipes
e87d115d78b59d42dc2f3804 PHB unsupported Blowgun
d844c17c9b69352473a2fb2b XPHB unsupported Blowgun
7d52c6d51e7b7dec374569ed PHB unsupported Blowgun Needle
ff1a4e6913484172762e16e0 PHB partial Blowgun Needles (50)
dfe6da7c29fa2dbe2be998ad XPHB unsupported Bolt
f9303763c475161d597815b0 XPHB partial Bolts (20)
78c1f4093fd6134ccaf6ccc7 PHB unsupported Breastplate
9dbb9695904705fb1f81831e XPHB unsupported Breastplate
928e4521793285ae720bd1f8 PHB unsupported Brewer's Supplies
ed01fdbaca691ee16f540616 XPHB partial Brewer's Supplies
  ea8f16dd27d6754d7189417b XPHB unsupported Ability:
  7c2bd8ce13d6f98dbc765f85 XPHB unsupported Utilize:
  caef60a0d775e187151bc510 XPHB unsupported Craft:
3440b3838dec5f27d8af1a7a PHB unsupported Calligrapher's Supplies
f15a4f595166a1ba6932f3ea XPHB partial Calligrapher's Supplies
  bcb183e5c1766c483bc3fb2c XPHB unsupported Ability:
  120181e34cbef526007bd0f9 XPHB unsupported Utilize:
  3a2dd125e69c0ce0744651e6 XPHB unsupported Craft:
7297ce9d2e0caea78e7578c5 PHB unsupported Carpenter's Tools
807e844afc494ce6af3bb0b2 XPHB partial Carpenter's Tools
  777fced7e64dc4d6993af359 XPHB unsupported Ability:
  7ee20885bea080511c623164 XPHB unsupported Utilize:
  d8a028d8dd82d75d4607e53e XPHB unsupported Craft:
ff73ed58a2d2582361f72dd7 PHB unsupported Cartographer's Tools
91a4975cc893e467ccea4f0b XPHB partial Cartographer's Tools
  9a8e764c61e1d9d2119197f8 XPHB unsupported Ability:
  40b7192ed66daf9775834f3d XPHB unsupported Utilize:
  8cca14afa44d9d921f8c09e3 XPHB unsupported Craft:
2cefaefafda987e6a2ac7d15 PHB unsupported Chain Mail
1012c3a4eefcea12c67fef9f XPHB unsupported Chain Mail
5699784439790ab189be02eb PHB unsupported Chain Shirt
8be0535fcb2124d9d8eacc45 XPHB unsupported Chain Shirt
09f2ab922a1c0529ba7f3bd0 FRHoF unsupported Cittern
bab6a642595133fe28ca2aeb PHB unsupported Club
11acffb0069792d6ddd7a1f6 XPHB unsupported Club
ca0224d84c7ab2d921e3bc9f PHB unsupported Cobbler's Tools
3a53257f9c18de513611fa9b XPHB partial Cobbler's Tools
  412af3e3a07a970dc25dbcfc XPHB unsupported Ability:
  81b0330de06e40bdfbae6699 XPHB unsupported Utilize:
  51c54a442c8b2de2db7930dd XPHB unsupported Craft:
dc48cdbf5221780c77bdf93b PHB unsupported Cook's Utensils
ebc64120825206bd75af2b6d XPHB partial Cook's Utensils
  40e0ea164b54e9edccf7ef85 XPHB unsupported Ability:
  3c1d10aecf710d8b9fe632d6 XPHB unsupported Utilize:
  5ddb6b42637ed44a4680890f XPHB unsupported Craft:
5a576a681cb3a9b89b6964f6 PHB unsupported Crossbow Bolt
7aad1e4f25a0604315d112a8 PHB partial Crossbow Bolts (20)
0bd71ceb4df1b32588c71c1e PHB unsupported Crystal
29ee52751507c5396e2c1827 XPHB unsupported Crystal
222948e7bdd747fe52c918b9 PHB unsupported Dagger
993c96f5c63120a2fcfa58a6 XPHB unsupported Dagger
3e5939d19d1454d6ea2bd048 PHB unsupported Dart
640a8ad53fe172e41426244e XPHB unsupported Dart
a4c2c9b96b66dda328029402 ERLW unsupported Double-Bladed Scimitar
  b1a0394915171709dc8946f1 ERLW unsupported Special
686811015e0c7406f66c3371 PHB unsupported Drum
b256584777e2ec3e1db62f05 XPHB partial Drum
  272462dfa4145ed52a5592d5 XPHB unsupported Ability:
  830f153bc18a27d37b9d3cd2 XPHB unsupported Utilize:
e8c96b063f467b26f8039d6a PHB unsupported Dulcimer
e4728354d624ed1f455418a6 XPHB partial Dulcimer
  386fcd0331ac2c9991e1c275 XPHB unsupported Ability:
  578987766ce6759ff4ee01dd XPHB unsupported Utilize:
43a01d6733a12db2cbe0823a DMG unsupported Energy Cell
3e03a4a70926c002ddab4bb0 XDMG unsupported Energy Cell
4387e98f5981d352bebdbb54 XPHB unsupported Firearm Bullet
9bae0dbd22a96b1408d83692 XPHB partial Firearm Bullets (10)
7e5a0c0a7b74651786b797b7 PHB unsupported Flail
acd984461ff4bbf60f47506a XPHB unsupported Flail
b4e060f2a6138fb606733fde PHB unsupported Flute
aad2db26774c03f0c71f7928 XPHB partial Flute
  fc3fc870e8005e9ca0d2e2de XPHB unsupported Ability:
  7e6ad70a8e01e2335da467a0 XPHB unsupported Utilize:
8082a72a38714b3451ceab65 PHB unsupported Glaive
611240c2cbcb15ca39745c93 XPHB unsupported Glaive
32fa4f82a41063939b39120e PHB unsupported Glassblower's Tools
378eebeb9178032b95603dc7 XPHB partial Glassblower's Tools
  f087a8e7df8df214f1f159e4 XPHB unsupported Ability:
  d6514220bd7573fffe04e9a4 XPHB unsupported Utilize:
  709da305aeaf986341c72afb XPHB unsupported Craft:
f1352c0e098d5c07782ba4f9 SCAG unsupported Glaur
c781e65df78b79f1bed398fa PHB unsupported Greataxe
53e200f81f6d9489b1102c91 XPHB unsupported Greataxe
2e116ad48fb722e43f7fafa0 PHB unsupported Greatclub
0653c50f02bb4860c52429c7 XPHB unsupported Greatclub
43611d7b0014f6754f77ecb3 PHB unsupported Greatsword
320f4062386d475737dc4183 XPHB unsupported Greatsword
118aacedfed1f7c3926a3dff PHB unsupported Halberd
d1ff1fbe8e20021448642a4b XPHB unsupported Halberd
f4cefd56c3bd185d0231786e PHB unsupported Half Plate Armor
e6749b56f6133975c9947760 XPHB unsupported Half Plate Armor
a6d1be0fbed69db6e3b58ce3 PHB unsupported Hand Crossbow
83991adb0be756a54ca47968 XPHB unsupported Hand Crossbow
5f3ae8701dccb517712f4e15 SCAG unsupported Hand Drum
3fcd1185b1cfd4ff539c6612 PHB unsupported Handaxe
34336197b7a9cb501adb0f51 XPHB unsupported Handaxe
5517119236791afec36bcc4e PHB unsupported Heavy Crossbow
7bb6f53e48a7cb5a750c7bc7 XPHB unsupported Heavy Crossbow
52a28f130c4e085331c18483 PHB unsupported Hide Armor
5bd80f8c806cb031bcc713ce XPHB unsupported Hide Armor
e52a3ad48933fba6c24921ff OotA unsupported Hooked Shortspear
99ccb280d340314ef03e40bc DSotDQ unsupported Hoopak
  92c28945ce25b84f7e955ebb DSotDQ unsupported Special
80fcd7f116de10d2ff288caf PHB unsupported Horn
92f743276c13809c538fc9f0 XPHB partial Horn
  665d69a578488cee929e28e0 XPHB unsupported Ability:
  780b946210e164183aeffd7d XPHB unsupported Utilize:
8c214f9fa5debccf94288a24 DMG unsupported Hunting Rifle
5f2bde8b1e31c1edc29cfc74 XDMG unsupported Hunting Rifle
78f0ff96fde046362366d14b PHB unsupported Javelin
60c811de6b38ed5349e8eb30 XPHB unsupported Javelin
f9914a75f799e52a814ceb17 PHB unsupported Jeweler's Tools
9dca2cc246935f6aa1b0c8d7 XPHB partial Jeweler's Tools
  c584f29298c743e0dde8c4d8 XPHB unsupported Ability:
  a12f084832c7a7abab3c8a96 XPHB unsupported Utilize:
  6cfdbdf87c4271d9723906e7 XPHB unsupported Craft:
293ab28358f829e6cd4aabb6 PHB unsupported Lance
  c94e5a3803009e4969534e67 PHB unsupported Special
bda2f2a5eff995bd97593565 XPHB unsupported Lance
4d1c1a835ef2cc0c7c0472d2 DMG unsupported Laser Pistol
10621b986dffaa3445451c72 XDMG unsupported Laser Pistol
94ae661701e28f70016dc3a1 DMG unsupported Laser Rifle
b625f96d24f63d0f78d9fa4c XDMG unsupported Laser Rifle
d788a592d7aa2200c4a59aa2 PHB unsupported Leather Armor
2eee2598264b9143af87264f XPHB unsupported Leather Armor
74749c3e77bb76b9fcfdd7a9 PHB unsupported Leatherworker's Tools
59b1adc76974a162cce3e98a XPHB partial Leatherworker's Tools
  7528c77b4945154bcc343bcc XPHB unsupported Ability:
  2e659c1d766ba9e280bcf9e4 XPHB unsupported Utilize:
  a365343aee6bed4cbae74cad XPHB unsupported Craft:
72ab508db88791a594f1b1dd PHB unsupported Light Crossbow
1696cc7195545e29a661040d XPHB unsupported Light Crossbow
1d0ccbacf1f9b4245392f007 PHB unsupported Light Hammer
9bc73574152c85ce172d0eb4 XPHB unsupported Light Hammer
0037da184d72c59fe49d2ccb OotA unsupported Light Repeating Crossbow
d2dbe60f569eb1a56de6c43b PHB unsupported Longbow
e7c18e1af08e065043bf67d6 XPHB unsupported Longbow
100284ff4edcf32b80fec7b5 SCAG unsupported Longhorn
9ab063071c8e60d91ccd0ca1 PHB unsupported Longsword
93d8359165a23498914f6de7 XPHB unsupported Longsword
290d0596d7f411e3d48927fe PHB unsupported Lute
61d07e9165143dc77ecd2dfc XPHB partial Lute
  5e732363b6324f956d092f24 XPHB unsupported Ability:
  18af85f53df8772ca1fa26eb XPHB unsupported Utilize:
9e1b33ac833db76f0771c722 PHB unsupported Lyre
3830a56b9fb26369af71827e XPHB partial Lyre
  59c87a26d77152b53b9a741b XPHB unsupported Ability:
  ec9a382e39e2ecb91ae6e982 XPHB unsupported Utilize:
700b5fec73def0c12ee988ee PHB unsupported Mace
cd31abcee2b196095ef06b95 XPHB unsupported Mace
53b839cdc69406807949f7bb PHB unsupported Mason's Tools
3bf34f9ceb9223406608bca2 XPHB partial Mason's Tools
  0949b8fff400979b35e871dd XPHB unsupported Ability:
  ebf1e790dd80cb9c35b480a3 XPHB unsupported Utilize:
  c4132b5b731a6fc89ad1392b XPHB unsupported Craft:
a29333133fbdf47f165ed27a PHB unsupported Maul
6a951971f70efb8acc476f4a XPHB unsupported Maul
99d5a1100dd985e015e3d8c5 DMG unsupported Modern Bullet
26dc84d3c3b27c6c59ccd378 DMG partial Modern Bullets (10)
8a173e84c8228b6ddcc00192 PHB unsupported Morningstar
3b21070cb9d45a37325f41c2 XPHB unsupported Morningstar
d3434c02b8c489c8f5c3179f DMG unsupported Musket
9831f66870b00f62c2e33578 XPHB unsupported Musket
2ad6902addac1c98fb0160d8 XPHB unsupported Needle
8ebe703432235ee9a1f6a1d7 XPHB partial Needles (50)
433f91358fa97f7f9730ce0f PHB unsupported Net
  4dd4d01fb740474e8596d83e PHB unsupported Special
1b117dcb0243d0d8efaadefa PHB unsupported Orb
d64744bbbda06e993ad50319 XPHB unsupported Orb
a2eaab93e73096b58c1a786a PHB unsupported Padded Armor
65420a892181a2828ae8d033 XPHB unsupported Padded Armor
d18fa52a96427cfba39a673b PHB unsupported Painter's Supplies
1f56178c76c8481771b54b68 XPHB partial Painter's Supplies
  f598bc675bb7f0ac8554ec86 XPHB unsupported Ability:
  d447a4beb265d83f590c5d5c XPHB unsupported Utilize:
  f44ca4c2c8e78bcad5076a59 XPHB unsupported Craft:
fa61f34b7b20becf1a4725e5 PHB unsupported Pan Flute
f51631aa6a4b2b4f6174314d XPHB partial Pan Flute
  bcd0f5e902d4018b4340059d XPHB unsupported Ability:
  3635426bd49ab435b3879db4 XPHB unsupported Utilize:
1b8a944cf2164d57a08c7f98 PHB unsupported Pike
5a8ca300219dc190c67a4bad XPHB unsupported Pike
5fd69b1022972ae205c98645 DMG unsupported Pistol
ba60e3141abb39f337a534e9 XPHB unsupported Pistol
f79016e8f9e7252bea74501f PHB unsupported Plate Armor
c70ee98976ff3bdf733559b1 XPHB unsupported Plate Armor
7301184e12c1ede82d530a73 PHB unsupported Potter's Tools
3800e9f5608c621f66536c34 XPHB partial Potter's Tools
  7d08d9756d2a3ec0b540c793 XPHB unsupported Ability:
  c91c0a1a3426297eb540dcb2 XPHB unsupported Utilize:
  1d0ba339d187ffaa780bf82e XPHB unsupported Craft:
f159471026d9d3ed2f7ca784 PHB unsupported Quarterstaff
c4996d55ec9e830bf8636b73 XPHB unsupported Quarterstaff
2512dbcc60ebe822ceabbf35 PHB unsupported Rapier
1048eba61f8fc951e5f7c06f XPHB unsupported Rapier
cbccbc7b7402fac30b9add85 DMG unsupported Renaissance Bullet
656d337764956218871be8b6 DMG partial Renaissance Bullets (10)
08af05a36bce4e210b1e9607 DMG unsupported Revolver
ae76cd1af0fdca5ffa7c4af0 XDMG unsupported Revolver
5ef5d2ed99a2f05f0960a799 PHB unsupported Ring Mail
6aa06e1b97c00a282fa4cee2 XPHB unsupported Ring Mail
49a75ccc82bc891df36bdfd0 PHB unsupported Rod
e5c666b92c60ac1d5615b5da XPHB unsupported Rod
42c27dededcede9ba47cf570 PHB unsupported Scale Mail
332f91e665c52ecb30cc59df XPHB unsupported Scale Mail
1336be416d9c461d9808f894 PHB unsupported Scimitar
4fdf153aac97661fc7fc6134 XPHB unsupported Scimitar
1f8859ebccaef44781443550 XDMG unsupported Semiautomatic Pistol
465b19532fc641530402009f PHB unsupported Shawm
64f127d970e79de1e6adf2bb SCAG unsupported Shawm
4b8e14dbf1396c58f9bce203 XPHB partial Shawm
  e5f59530248a07c2c5fc9a75 XPHB unsupported Ability:
  de0dc0c307806f3fb3cc6667 XPHB unsupported Utilize:
ecceeadba2c54bd9ca3ea44b PHB unsupported Shield
cce2e0d8391e9a22e8a2bffc XPHB unsupported Shield
1ebe442bb72c4c0d4192d29c PHB unsupported Shortbow
fa10d3b79724f101943bcc8b XPHB unsupported Shortbow
79e071fecb49a756cd764466 PHB unsupported Shortsword
2f6896ab017e405fefb242a9 XPHB unsupported Shortsword
9345ab8a064eaab3c5943a58 DMG unsupported Shotgun
0f10dd6ebba665c65ef61efd XDMG unsupported Shotgun
9250470d712e6f5d54944b9e PHB unsupported Sickle
5be856fd323d46ea258bdb46 XPHB unsupported Sickle
022d5a8653c66caddf6864f3 PHB unsupported Sling
3a14e8bc888cd7d9a4607972 XPHB unsupported Sling
c10c667b97a0d178b98a9ffb PHB unsupported Sling Bullet
431f652cac05859e7f6a977f XPHB unsupported Sling Bullet
acd80797787bdc9f6c735f07 PHB partial Sling Bullets (20)
71f9ada50f415b6e3fc95559 XPHB partial Sling Bullets (20)
b4147e3ee0255273cdda8c38 PHB unsupported Smith's Tools
66e3c2c9c457ccc805dbdc0a XPHB partial Smith's Tools
  c8df8a197565e80725543834 XPHB unsupported Ability:
  f6c5d1b0de031a51dbb5b2d3 XPHB unsupported Utilize:
  18add4bafca5925b93b454d8 XPHB unsupported Craft:
2a79c168b1eb138875e31a40 SCAG unsupported Songhorn
812e2da99d4ed2f02f9111ea PHB unsupported Spear
c715df9e867db0b70f938441 XPHB unsupported Spear
3a04952715110170973ca055 SCAG unsupported Spiked Armor
9e9986672d934972b9df1bb4 PHB unsupported Splint Armor
f8e8088f84695aa637fab67f XPHB unsupported Splint Armor
92001b8e0eefa6231fda82e0 PHB unsupported Staff
30e580597bd328c1cf0c8084 XPHB unsupported Staff
7e89c674383d5eb58047ec65 PHB unsupported Studded Leather Armor
ec3cb6c4aa76f46b6c1c66ce XPHB unsupported Studded Leather Armor
94aa4eb407b1357a9e78edec SCAG unsupported Tantan
3bf4a7450a7161921e70f58e SCAG unsupported Thelarr
f377b7b462ba4b1a70e123e4 PHB unsupported Tinker's Tools
db168497b196c429346abbf1 XPHB partial Tinker's Tools
  6c58306c9776577099251e89 XPHB unsupported Ability:
  5f11a49257b2ee51584351a6 XPHB unsupported Utilize:
  1d1b94237cc17d61c7f3a4ea XPHB unsupported Craft:
8e5d2d7077ab4611dee1abcd SCAG unsupported Tocken
1130af8dd91a24d2925d6d2c PHB unsupported Trident
dd1988ffa0a059f3f913b6a0 XPHB unsupported Trident
e58cf5c1b8f82c836fc992b2 PHB unsupported Viol
5ba1f63343f198bc87a5a3f7 XPHB partial Viol
  23139a6a9ef7c8612735f992 XPHB unsupported Ability:
  4c5002261edbb3ab737e3b75 XPHB unsupported Utilize:
746eeb8ab3790bf18157dcda PHB unsupported Wand
6c159ed058a0300536703253 XPHB unsupported Wand
07702ccae644d58df1bba7bb PHB unsupported War Pick
92d0bfd2a0fd040a6d559ab5 XPHB unsupported War Pick
d2579fc3040eeeb6997c2369 SCAG unsupported Wargong
0a7e9524b7d6fd4f95f5da87 PHB unsupported Warhammer
3975e01fe1bb3ed6c39e6bc4 XPHB unsupported Warhammer
f3a2229096d596f85c662bdf PHB unsupported Weaver's Tools
58d4e82791b7085bf4edf729 XPHB partial Weaver's Tools
  365cf15aea08a1c296309551 XPHB unsupported Ability:
  a87d4dbf5a63c40ab068447a XPHB unsupported Utilize:
  1b8ce4e89a680a68436c5f2d XPHB unsupported Craft:
4ad66383407646767ff21ddb PHB unsupported Whip
c59142ddd6bb2a7c47d8f088 XPHB unsupported Whip
07a35c3ecad6add8f48a8282 PHB unsupported Woodcarver's Tools
3f97f80edb2a765df25e2549 XPHB partial Woodcarver's Tools
  a136ab6b26f00d08bafde556 XPHB unsupported Ability:
  9b560a65f1ad2295a59974b1 XPHB unsupported Utilize:
  f95fa0f375ebe33073e35cae XPHB unsupported Craft:
1a2204b048887b9ffce24f56 PHB unsupported Wooden Staff
55831d9d513ebf80aeb4f5c3 XPHB unsupported Wooden Staff
e32228af7896a519d6b9891d FRHoF unsupported Yarting
1d76e145bf261881cf3df62a SCAG unsupported Yarting
f4fd0be3deb6696889f29d80 ToA unsupported Yklwa
89d7e823764f8b15e47705a6 SCAG unsupported Zulkoon
~~~~

### itemGroups

~~~~text
ae563e425ddf2cd258a0ffcf TCE unsupported Absorbing Tattoo
  464431fe2d053441023524cb TCE unsupported Tattoo Attunement
  4e5e826ba1aa825283839ae4 TCE unsupported Damage Resistance
  e81233cd6ee99386e253d1ff TCE unsupported Damage Absorption
243c690e1b6cc24e76811d55 PHB unsupported Arcane Focus
2fcb84fe5d61eeb14f3a7b8c XPHB unsupported Arcane Focus
b15eebceb10139b0f91d0dee DMG unsupported Armor of Resistance
962eaf9c8915759f464c5765 XDMG unsupported Armor of Resistance
cf9b7a7d885f30f3eafe56cb DMG unsupported Armor of Vulnerability
1e19be77ff2a6a9da144f203 XDMG unsupported Armor of Vulnerability
b1b4aa6eab3d4ef452358b79 PHB unsupported Artisan's Tools
5127743e199f1e86a2c743c2 XPHB unsupported Artisan's Tools
3fda3928cd9a47882a8d2ca7 DMG unsupported Bag of Tricks
51625a799c40dba6203c60ca XDMG unsupported Bag of Tricks
469ba3fd20e6b28509f498ec DMG unsupported Belt of Giant Strength
56232d38ff0df555ecfad414 XDMG unsupported Belt of Giant Strength
547191f12821e67d1a4c546e EGW unsupported Blade of Broken Mirrors
abd4abe2efb2bd75095be3eb DMG unsupported Carpet of Flying
035deb0d42f16c69fc3a0473 XDMG unsupported Carpet of Flying
79633b19e1b40659bfb67ce3 WBtW unsupported Chromatic Rose
9d49b7a411394bae3b946f44 DMG unsupported Crystal Ball (Legendary Version)
0a57b3999046c41cb515fa9e EGW unsupported Danoth's Visor
dff2fd481080e06bb9f5327a PotA unsupported Devastation Orb
a69175c27c20ae7cedd005c4 DMG partial Dragon Scale Mail
0f5c636ecdd1015d3d1a0114 XDMG partial Dragon Scale Mail
3b7517fd42328f593f303d82 FTD unsupported Dragon Vessel
301b1d352360658cb60911ba FTD unsupported Dragon's Wrath Weapon
e24276781f1c0e13fd3137c7 FTD unsupported Dragon-Touched Focus
bb1ab32b0cb3569e368562eb PHB unsupported Druidic Focus
a862ef51c0005f5147970921 XPHB unsupported Druidic Focus
180ce7664c082072a2272719 DMG unsupported Elemental Gem
e0a014722e7cdaa3c7ac2732 XDMG unsupported Elemental Gem
e3b46af089a8dc866df581dd XDMG partial Enspelled Armor
532dc240c8fd133cd4d8acfd XDMG partial Enspelled Staff
7095be336229172d0e40013a XDMG partial Enspelled Weapon
015fb4c156d701983681cbb9 DMG partial Eye and Hand of Vecna
  5524b6600c26ef318b21a9e1 DMG unsupported Random Properties
  ef617ebc1d9a13d37817b7ba DMG unsupported Properties of the Eye
  3f45eecf5ef95d6d168d2c91 DMG unsupported Properties of the Hand
  63b2b80c5e3984b213a790a6 DMG unsupported Properties of the Eye and Hand
  4aff14125c9e9e98c55121ce DMG unsupported Destroying the Eye and Hand
ca7cda3b20afae7ae91e459f XDMG partial Eye and Hand of Vecna
  1655f5e995ffba03be04b4d0 XDMG unsupported Random Properties of the Eye and Hand
  b16f700f1f3e607e36337c6e XDMG unsupported Attuning to the Eye
  f8801f60f2b98efa7b1d8119 XDMG unsupported Properties of the Eye
  5ba2d8760144a92009ce2c29 XDMG unsupported Truesight
  327a7267b65d13213b61c187 XDMG partial Spellcasting
  daeb544fc3283c498259d7d0 XDMG unsupported X-ray Vision
  cee0a952e85aeb5bd9ac73f0 XDMG unsupported Attuning to the Hand
  1e1d2c718764172a657c241a XDMG unsupported Properties of the Hand
  e49f43ab70b63ab50a766c5e XDMG unsupported Great Strength
  c9dc3849d915a714efc81e6e XDMG unsupported Icy Touch
  a575c4bf75a5345766187cab XDMG partial Spellcasting
  d14ac68cdbebdb9f8e8b1f92 XDMG unsupported Properties of the Eye and Hand
  9223d904687456d8201e461a XDMG situational Danger Sense
  d4515fb40fc68e32f7b1052c XDMG unsupported Necrotic Reduction
  4c0184707ef9135f5d5f58f0 XDMG unsupported Poison Immunity
  cb961ab39ea793034f1d7185 XDMG unsupported Regeneration
  7ea64bf1de0f795e8d556247 XDMG unsupported Wish
  976b4dacfac74e83a7b0fe77 XDMG unsupported Destroying the Eye and Hand
343f5817b726939ad4e40913 DMG unsupported Figurine of Wondrous Power
78256a69adc879b4ddc3838f XDMG unsupported Figurine of Wondrous Power
6ed607d85222df7793fb8485 VGM unsupported Flensing Claws
d566fa56dd6705835ce0bc33 PHB unsupported Gaming Set
5d5e200e03bbb435b20b9e45 XPHB unsupported Gaming Set
02d15f3e344752a0582c987b ERLW unsupported Glamerweave
a623eaf5da1198d83dff4c3e EGW unsupported Grimoire Infinitus
210711e0605a876fff2b2f26 EGW unsupported Grovelthrash
651d163e37b8fe17cb087cf0 GGR unsupported Guild Keyrune
b90ff86c9f534d9812cfff44 GGR partial Guild Signet
78fa8af39d14dd5218a8a40b EGW unsupported Hide of the Feral Guardian
2e68ff7d397ce95ab400c3a7 PHB unsupported Holy Symbol
ea70d6dd108ebcf2aa988b0b XPHB unsupported Holy Symbol
41fb6ea8a331254c3d0c2b3d DMG unsupported Horn of Valhalla
9d6813448eb42a3705863c5c XDMG unsupported Horn of Valhalla
5bd981b221a66fbc98192a2f ERLW unsupported Imbued Wood Focus
a5ca6b294533358d81db4aec EGW unsupported Infiltrator's Key
91008e20c645a68fd81d8e1d DMG unsupported Instrument of the Bards
2974018ec3cae14afe812e03 XDMG unsupported Instrument of the Bards
ad0c28698c6ab222dc8da585 DMG unsupported Ioun Stone
d2cba436c805afe8abce2061 LLK unsupported Ioun Stone
b0be1e6ca820bd0779510ed9 XDMG unsupported Ioun Stone
27eb68499333ae0f75aab17c CRCotN unsupported Jewel of Three Prayers
e9140366eec35d68df6e6ef2 EGW unsupported Lash of Shadows
908fdd1379462712f6c0dff4 EGW partial Mace of the Black Crown
daec95d1132690c39280fe95 DMG unsupported Manual of Golems
5e8d0ac8e0a09b016303bd37 XDMG unsupported Manual of Golems
00ca83146f5c4668be3cc2d4 FRAiF unsupported Mechanical Wonder
50034db03424131f34df394c PaBTSO unsupported Mind Crystal
c450ff3b40d5cdb120f6060f FRHoF unsupported Musical Instrument
bf77842a436eec5f3b945de4 PHB unsupported Musical Instrument
766ad35a7eac029eb8ef5a8f SCAG unsupported Musical Instrument
38d23e3a990b8e41a748f256 XPHB unsupported Musical Instrument
474265fc1948c83a70d3f1ac ERLW unsupported Orb of Shielding
214f1620ebba0ed7d9457134 DMG unsupported Potion of Giant Strength
4c41469ff3fe66240f4d2994 XDMG unsupported Potion of Giant Strength
f03b25541454bca44b5552a4 DMG unsupported Potion of Healing (*)
548c393965803a120f8474b8 TftYP unsupported Potion of Mind Control
58935d6683ea885b1e88449c DMG unsupported Potion of Resistance
56563fa0d5238efd0cf7faf6 XDMG unsupported Potion of Resistance
d22066308911107557fb5bb1 DMG unsupported Potions of Healing
37806c7e878c4df0a9e1f24f XDMG unsupported Potions of Healing
755c4b45386f71d368a3051d BGG unsupported Prehistoric Figurine of Wondrous Power
457d25b40b224ce8dc7ec5e8 DMG unsupported Quaal's Feather Token
37616df5021037787ea90518 XDMG unsupported Quaal's Feather Token
92e3920cd864d73d17ea6afa DMG partial Ring of Elemental Command
566a0e652ea7d67af6f19498 XDMG partial Ring of Elemental Command
2acffcfe090804548d919738 DMG unsupported Ring of Resistance
a228abdfc4be8db0028d43c0 XDMG unsupported Ring of Resistance
56fdc1f4ad8c36faea949c65 DMG unsupported Rod of the Pact Keeper
2e765543768fe44249f82890 XDMG unsupported Rod of the Pact Keeper
74d507d9cf22f345645578b0 EGW unsupported Ruin's Wake
9cb15442cc812b5e200d1661 BMT unsupported Sage's Signet
dcd5535f8346ec14946f0486 FTD partial Scaled Ornament
77b3afd07d4faf3dc287a4d6 DMG unsupported Scroll of Protection
d98157428969cc2ccbda288d XDMG unsupported Scroll of Protection
ac37508d5209330a04fc35a1 XDMG unsupported Scroll of Titan Summoning
a099697726161bc3c2437eb9 KftGV partial Shard Solitaire
  136efebe8ed9046fd30bb867 KftGV unsupported Rift Step
  b8e010f22008651ca593c455 KftGV partial Spellcasting
43b36b6518f2da82bc375be9 EGW partial Silken Spite
22b08de224ee9d8971f39a9d OotA unsupported Spell Gem
fbefda8571f91d130a94cc36 DMG unsupported Spell Scroll
31848c1b72c8637191a2bdcb XDMG unsupported Spell Scroll
3356179e5b1c02620f4b3faf TCE unsupported Spellwrought Tattoo
c45e9e46a5c09213681b5e91 EGW partial Stormgirdle
ed0c06c4d02ec6f8aa149f5c DMG unsupported Sword of Answering
c7672e0f34f87fe661bc892a EGW unsupported The Bloody End
c5c6aa566ac521320fcd494a CoA partial True-Ice Shards
  be42c1b78da9cbb366f93e46 CoA unsupported Random Properties
  1f131f8bdffdcfda5115ab54 CoA unsupported Sub-Zero
  81360c6c841a895045d971f4 CoA unsupported The Best Defense
  e2e40d7d27270a7c829c27d3 CoA unsupported Mental Command
  07acd1134c7c1e0a8e81497c CoA unsupported Omniscient
  25401682e526fc63944dc741 CoA unsupported Destroying the Shards
1993e9dc83c385868eeded44 EGW partial Verminshroud
01b955300a99be0b1d1515b8 DMG unsupported Wand of the War Mage
8f56b8a0fe724231dde39a39 XDMG unsupported Wand of the War Mage
b740c5b4e375a527f64f72a3 EGW unsupported Will of the Talon
417167b06eec9055452f5b77 XDMG unsupported Wraps of Unarmed Power
e9d0ea4c9e55fe565dcce368 BMT unsupported Wraps of Unarmed Prowess
5595cca0a4f29791ca232a4b EGW unsupported Wreath of the Prism
~~~~

### itemEntries

~~~~text
1bb09872eda51d4a6431e4fc TCE unsupported Absorbing Tattoo
0fb0762efa7dfdbfad331926 DMG unsupported Armor of Resistance
b7c50353a450a03cd7c47b70 XDMG unsupported Armor of Resistance
0ee9504893d43c2d5783aac5 WBtW unsupported Chromatic Rose
05488c519d21a79079f3202d XDMG unsupported Dragon Scale Mail
933a62393e66d6cb65ec4477 DMG unsupported Grenade
37f4a6db2c961db1a02739cd XDMG unsupported Grenade
91489ba44bbb7a0a342e1aea XDMG unsupported Ioun Stone
c1a6891542753da188f0141b DMG unsupported Potion of Resistance
418e9f0c41c518b9dcb0b4e7 XDMG unsupported Potion of Resistance
dfdd564ee381c562b7a7c5a0 DMG unsupported Ring of Resistance
30f77cbb2b05acc9bb57effe XDMG unsupported Ring of Resistance
eee2cc57806d96aca8812626 XDMG unsupported Scroll of Protection
~~~~

### magicVariants

~~~~text
8be8211e4a5c7a851f7ca910 DMG partial +1 Ammunition
ab2cc1638e9492085d4a865a XDMG partial +1 Ammunition
b0dd6ee80082a8a4399b2ee5 DMG partial +1 Armor
36816c95a8f7c41380e3f04f XDMG partial +1 Armor
396ebd18dec007a5936f8cbc DMG partial +1 Shield
92b4df2d94f4f4a100b830e5 XDMG partial +1 Shield
e9aa836d91e8982d4f18f06c DMG partial +1 Weapon
0ef28e78fd7571e86943b0a2 XDMG partial +1 Weapon
06b9e1329833699247f740e1 DMG partial +1 Weapon (no damage)
576f8e1f956a6a124b47af1f DMG partial +2 Ammunition
2f76ac3cd2002a1546647b8f XDMG partial +2 Ammunition
baeadeae6e24f10b653783af DMG partial +2 Armor
d7c65783f282903685f3f522 XDMG partial +2 Armor
347a1304bb8ec1ecba4c7fe6 DMG partial +2 Shield
febc6c737dbf3e4db57dfd75 XDMG partial +2 Shield
ff89a60d50592835f120bb49 DMG partial +2 Weapon
26814ae76a2f19cb9d788ff8 XDMG partial +2 Weapon
69f1b504782b0acde2dffc2f DMG partial +2 Weapon (no damage)
3044f0dec9925af1954a2e05 DMG partial +3 Ammunition
007332785b1fda67ca2b41ed XDMG partial +3 Ammunition
3f64e40745cb289d8ec8bd3e DMG partial +3 Armor
14d3406cb7babb3bad5cde8a XDMG partial +3 Armor
45db06c517dfe56dc6f46ff1 DMG partial +3 Shield
fa778192c3cef03f0875a6eb XDMG partial +3 Shield
74046ac6c4551518c1f4dfe8 DMG partial +3 Weapon
e981865fe1c31d56feb8b754 XDMG partial +3 Weapon
d90acea0d73a5d73900b7a66 DMG partial +3 Weapon (no damage)
bd461f159a5db9ba7c0231d5 EGW partial Acheron Blade
  a004106cef600f731993f760 EGW unsupported Dark Blessing
  7affc44a5bc0e0b1e15a8bae EGW unsupported Disheartening Strike
0f9704cf08c0b21c19f0d0c5 XGE partial Adamantine Ammunition
6c2e0a2f292c8206f513c50b DMG partial Adamantine Armor
512d5dd41bd764bc12e4ae13 XDMG partial Adamantine Armor
f4d32c4be3fcac5cc253e3b9 XGE partial Adamantine Weapon
e536d9833a25edf8024a67bc XDMG partial Adamantine Weapon
474ee69bc7371c00f14168b3 XDMG partial Ammunition of Slaying
a27d8f9f0a1550293290d92d BMT partial Antimagic Armor
015ec613240325f653459013 ERLW partial Armblade
992a65fdce7ac727f5ab064d DMG partial Armor of Acid Resistance
29a6413c7bf6af60c6c50e6d XDMG partial Armor of Acid Resistance
c3c0981db08e9bf28d860f6d DMG partial Armor of Cold Resistance
f30b18d8bf78995652bdbeb0 XDMG partial Armor of Cold Resistance
22bc736e34632a34f16c9fad DMG partial Armor of Fire Resistance
f8fc1bf9ee749f92b745b780 XDMG partial Armor of Fire Resistance
6b9b8934038b4b2dad64e6f4 DMG partial Armor of Force Resistance
9dfb250df88af12294f6660a XDMG partial Armor of Force Resistance
e8d0d882d10bbe0d6a2fc754 BMT partial Armor of Fungal Spores
82252cc96cb86059db608818 XGE partial Armor of Gleaming
939f99c6842eb0e2e5f2224e XDMG partial Armor of Gleaming
89ec5b9a37f4c048ac87979f DMG partial Armor of Lightning Resistance
c61f19228cd03d2e7fdb3d2c XDMG partial Armor of Lightning Resistance
74ab375f13b3ad1758b79df4 DMG partial Armor of Necrotic Resistance
85571406f680b464f1496fc4 XDMG partial Armor of Necrotic Resistance
5651e833157611b35f0788b6 DMG partial Armor of Poison Resistance
c010c4b60abbd0a96cc58e75 XDMG partial Armor of Poison Resistance
3d366d3e3827327889534347 DMG partial Armor of Psychic Resistance
fcf128a95653810439967703 XDMG partial Armor of Psychic Resistance
e5dcc7fce53a946dce7040bb DMG partial Armor of Radiant Resistance
07ea5d50b2c512f8b1b7a801 XDMG partial Armor of Radiant Resistance
af017c25f8f444d32a1e25ed BGG partial Armor of Safeguarding
  1724ed7072b7beaae94f28d3 BGG unsupported Invoking the Rune
221ead863175655e2e5fc60a BMT partial Armor of the Fallen
28e5ed639213987f231a5df6 DMG partial Armor of Thunder Resistance
ba466ba3ac447e5aad1a4f37 XDMG partial Armor of Thunder Resistance
d01102d3741b0b752b5d9027 XDMG partial Armor of Vulnerability (Bludgeoning)
  b89db573608bdfd544862b0a XDMG unsupported Curse
545f1c0844ee6eae99925607 XDMG partial Armor of Vulnerability (Piercing)
  f1ee5307093be5f2c2c6fe77 XDMG unsupported Curse
0964cb2274ada4640424a02e XDMG partial Armor of Vulnerability (Slashing)
  f39bea63ff2ce8c6c3df6c9a XDMG unsupported Curse
362b46aa73cfc17ada6d24fb BMT partial Armor of Weightlessness
9545f7b9eaa5af229f6380eb DMG partial Arrow of Slaying
b50684c540681f5776f5e6fb FTD partial Ascendant Dragon's Wrath Weapon
dbf4154a8a2bed1a6be0b1d2 PHB partial Barding
70cd6ab352dd258bf6c3aece DMG partial Berserker Axe
  1966457243cb418c7d4efe66 DMG unsupported Curse
d3bac95662cb18c8cb6b0d7d XDMG partial Berserker Axe
  d90a19a2c5dd534919c2d5e1 XDMG unsupported Curse
f8d8926dd68d6e4923fee629 LLK partial Blade of the Medusa
  2032b29d7f6f8c8d14870d42 LLK unsupported Curse
9b5fcdc00c04297bdb8ef720 BMT partial Bloodseeker Ammunition
5a0980b18504aa66cfd07790 BGG partial Bloodshed Blade
  99b660c65cebcde618f767c5 BGG unsupported Invoking the Rune
e93c2987aad009733cd27bd6 BMT partial Bow of Conflagration
25cef1af053c23a11ad520d2 BMT partial Bow of Melodies
  01324513bb4f2a9a3af66eef BMT unsupported Melody of Precision
  380e21223209320d66bf77f4 BMT unsupported Melody of Reverberation
25bf43b643e0445780a804ef XGE partial Cast-Off Armor
3c5534c4a68b9f27bda59b4c XDMG partial Cast-Off Armor
29bfe4a8b36d09c2715706ff BMT partial Clockwork Armor
5fe15afd69e80bd5152c25bb EGW partial Corpse Slayer
6b5860d63d98f33381a76920 FTD partial Crystal Blade
7dc45648053598e139af55e8 DMG partial Dancing Sword
2b3189cf82e5c3b2cdbcc90f XDMG partial Dancing Sword
5e484abbfa18d32ee1a75758 EFA partial Dazzling Weapon
05bf320a96bead6d0d013459 DMG partial Defender
fa765f07b05f978121ae197b XDMG partial Defender
da03c89451bd0b36f98fdb16 XDMG partial Demon Armor
  ca334f2d3dd7d30c9683f07f XDMG unsupported Curse
0d4fb5a6f9effb770cc5b7c8 DitLCoT partial Demon Skin
4ca66a19aec5947f2fa29f81 CoA partial Demonbone Polearm
  5aebbb8e12cd908a12ead48c CoA unsupported Curse
  b2f7a09e0e82bab8715824b6 CoA unsupported Corrupting
287a624fb9e735d6fc7919fa DMG partial Dragon Slayer
646c956c49cbfe3c096a35c4 XDMG partial Dragon Slayer
3de70f3bbd591deb33fb15ba FTD partial Dragon Wing Bow
bf5675f5c48f84b03af102c4 FTD partial Dragonlance
8ee4a9b56f5508501a7cceeb BMT partial Dried Leech
fefd1dd30fb1e7375b20982a MM partial Drow +1 Armor
b02e4ec4cc82f5e54b55e816 MM partial Drow +1 Weapon
f4a0fb817ceb83bbb7631336 MM partial Drow +2 Armor
9f1d04c24be439d67518a470 MM partial Drow +2 Weapon
c40635498070e96884f84a44 MM partial Drow +3 Armor
200185939fdfb2b8f6c3b498 MM partial Drow +3 Weapon
734e9c9e0bdb2738e69794c5 XDMG partial Dwarven Plate
1bafbe9be6f90295b6e3ff55 XDMG partial Efreeti Chain
05f1973c1a70b6de31e03ca6 XDMG partial Elven Chain
14aa2f737211238fb799ee6c XDMG partial Energy Bow
  0cb3d559d00eada608ee51e2 XDMG unsupported Arrow of Restraint
  3896a147263404433001bf7c XDMG unsupported Arrow of Transport
  ca72c182c37fefbfc018db8d XDMG unsupported Energy Ladder
a0ade62d790522bd1788302b XDMG partial Enspelled Armor (Cantrip)
62f2828cd43b3956650f79b0 XDMG partial Enspelled Armor (Level 1)
d21892bf1089ab3bbe946b65 XDMG partial Enspelled Armor (Level 2)
d655f0cb30f3cbeb953dbc52 XDMG partial Enspelled Armor (Level 3)
bc96163c1adc96533ab10ca3 XDMG partial Enspelled Armor (Level 4)
5b14717292f83c8dced34965 XDMG partial Enspelled Armor (Level 5)
90b2f9ca3f570c353c602cba XDMG partial Enspelled Armor (Level 6)
ba1e7578faba6f2625d78ff2 XDMG partial Enspelled Armor (Level 7)
b6cd45f8bf5439372a048352 XDMG partial Enspelled Armor (Level 8)
2c060b67c347f078e4fc2db9 XDMG partial Enspelled Weapon (Cantrip)
d2ce45cda0ae55b2b6c114fd XDMG partial Enspelled Weapon (Level 1)
cda3d33da443197dfda5a6a2 XDMG partial Enspelled Weapon (Level 2)
c22b8b473251bda4f69ffcc5 XDMG partial Enspelled Weapon (Level 3)
3b20be761fca879fefe1fb7b XDMG partial Enspelled Weapon (Level 4)
3ae67fa2e0a9a7b2e4386fe4 XDMG partial Enspelled Weapon (Level 5)
36a11dd525a060b24e82dde0 XDMG partial Enspelled Weapon (Level 6)
4e413450f39e8d3666f69bba XDMG partial Enspelled Weapon (Level 7)
c08bfb25e08a17b8f9707da9 XDMG partial Enspelled Weapon (Level 8)
6107d34de5148e393bb9a09c XDMG partial Executioner's Axe
8178b679633c83c0b0afaae9 BMT partial Feywrought Armor
3f2902cd4fabb2a090ea122a DMG partial Flame Tongue
357ebe7485454b5ef62de424 XDMG partial Flame Tongue
fccc1c652fb52961cce1b165 BMT partial Fool's Blade
  205ad8cc97cd88df954ff2d0 BMT unsupported Fool's Feint
  d5c08ea1daaebffddd35b0d1 BMT unsupported Misdirect
f01ad46bb38458e442891059 BMT partial Forcebreaker Weapon
616ab597e766fc8236a4f8a3 DMG partial Frost Brand
9764ae08a57e9170fe171c14 XDMG partial Frost Brand
7f6ac3374bdac64586d1c97b LLK partial Gambler's Blade
  542698aa3a23ff28073b59aa LLK unsupported Curse
8dc942bbe50e2de2f32b9e60 DMG partial Giant Slayer
69b852f0a2cb8510f7e6b890 XDMG partial Giant Slayer
7cd1f0217908262e19fd79bf BMT partial Glimmering Moonbow
1c022f5f218ca3049b846f96 BMT partial Gloomwrought Armor
3c166a2e3a5f9baab497f08c XDMG partial Hammer of Thunderbolts
  1dc524cc7290be851c79aa5f XDMG unsupported Giant's Bane
  6f6a9231ae3daca7b9e240e7 XDMG unsupported Giants' Bane
  99c15520152adc8e74645f5a XDMG unsupported Might of Giants
c59eaa7dd131e3a702d9084f BGDIA partial Hellfire Weapon
60bfe7de20b2dd539e6e7b89 DMG partial Holy Avenger
5f91321bad3b749ab5a504d6 XDMG partial Holy Avenger
ba8e2cb7fd64b43e18223c97 ERLW partial Imbued Wood (Fernian Ash)
a78d43bfb6deaea82f8394fe ERLW partial Imbued Wood (Irian Rosewood)
7297dfed6bd287643f0f2158 ERLW partial Imbued Wood (Kythrian Manchineel)
5c2a6a54bb57b28c46e7ddac ERLW partial Imbued Wood (Lamannian Oak)
a30f3b706c4f0878b4ea3faf ERLW partial Imbued Wood (Mabaran Ebony)
c56da8b67ae0f00d197413e5 ERLW partial Imbued Wood (Risian Pine)
32b56d30f29454a9a4ecf60a ERLW partial Imbued Wood (Shavarran Birch)
46ce8882c14b1e8bd8718020 ERLW partial Imbued Wood (Xorian Wenge)
a9c0f6f85950ac3e03e052b2 EGW partial Last Stand Armor
979a7480e6ba803a7d081cef ERLW partial Living Armor
  dd576514d9bfd753c1adde51 ERLW unsupported Symbiotic Nature
0deb8826f7f3f71cebb9e21b DMG partial Luck Blade
  415d532363b44af64bc182d5 DMG situational Luck
  f81359a2af3b7f48d5507c7d DMG unsupported Wish
d460d145a0a9f875266547f5 XDMG partial Luck Blade
  ffadcff503fe31589d14cbb8 XDMG situational Luck
  6acaa176b8e3540525bac304 XDMG unsupported Wish
6865545ee709851ed6d49b86 DMG partial Mariner's Armor
51b029cdbe3b2fb45ad9bbc7 XDMG partial Mariner's Armor
f6efb8a0dfdf35ec8e7a466a VGM partial Mind Blade
8de97feba8639374697fe5fc VGM partial Mind Carapace Armor
35ac8d07101784c051588b35 AI partial Mithral +1 Armor
58f75d5b29a11c61c940130c DMG partial Mithral Armor
e226de1a82f7ea0f5a32e1d3 XDMG partial Mithral Armor
6b627cb65c0d332ca23af34a GGR partial Mizzium Armor
4496f0a4ff14e00f8116bd35 MOT partial Molten Bronze Skin
7e40a8cbab78b86950fbbbfc XGE partial Moon-Touched Sword
0321b581ffbceac0b3814a08 XDMG partial Moon-Touched Sword
9cf8a123926c832a92cc8e02 XDMG partial Moonblade
  3d8847b0cf9cba04f45fa1b6 XDMG unsupported Minor Property
  5c9ee72f72a3cb6c6a88a3bd XDMG unsupported Sentience
  49274a706aedb120782ddbe4 XDMG unsupported Personality
e9d0ef6092921260b79f9c80 DMG partial Nine Lives Stealer
f9b3e6da95688c2407933d05 XDMG partial Nine Lives Stealer
  8c5450379d6ba96ec9bda802 XDMG unsupported Life Stealing
c4f0e5793810e7be9e0c7714 XDMG partial Oathbow
6a060e6df4f1c7f9ad9749ba ERLW partial Orb of Shielding (Fernian Basalt)
b608efce9356499d00504f51 ERLW partial Orb of Shielding (Irian Quartz)
c021454c770c8c0f5dbec254 ERLW partial Orb of Shielding (Kythrian Skarn)
56636a8f20dbcbed0a3a4b92 ERLW partial Orb of Shielding (Lamannian Flint)
f2075944dbdc04cf379239ec ERLW partial Orb of Shielding (Mabaran Obsidian)
5ea6280a38a1ae2a4be57d5f ERLW partial Orb of Shielding (Risian Shale)
92393fe74fca3df396ef605d ERLW partial Orb of Shielding (Shavarran Chert)
338d404b25c63507ebc7dc80 ERLW partial Orb of Shielding (Xorian Marble)
5ed59e8ab27063d93a3a8452 XDMG partial Plate Armor of Etherealness
dd0aa41135131391f92ca13b LLK partial Polymorph Blade
  00a5f33c71ac08c36bd3768d LLK unsupported Curse
0ff909866fd7f6eeedd27bba EFA partial Repeating Shot
cd7eb363c1352980c2d5fb9b EFA partial Returning Weapon
5717579e3c465c7290a6915f CRCotN partial Ruidium Armor
  9c54e2b91915696c9b29406e CRCotN unsupported Ruidium Corruption
  de90d32152005e5efcbe3cdc CRCotN unsupported If Ruidium Is Destroyed
7d7e512d694b856a87d6bdd2 CRCotN partial Ruidium Weapon
  40a7ac05556c6f13ad65916e CRCotN unsupported Ruidium Strike
  ceaa8443806285d58b52ad50 CRCotN unsupported Ruidium Corruption
  d28606a608c73c7e7f233dab CRCotN unsupported If Ruidium Is Destroyed
204929a96a788fd2427a8194 PHB partial Silvered Ammunition
80244fa76e53846a3a581ad9 PHB partial Silvered Weapon
abed76faf9f97df67997b086 XDMG partial Silvered Weapon
1f2f6c629f00dc1da718a63d FTD partial Slumbering Dragon's Wrath Weapon
36107f61740442ee4afe5a16 XGE partial Smoldering Armor
0c9911234f198a2aaf5b59fd XDMG partial Smoldering Armor
b3160f8fb6dc5de453918fcf BMT partial Starshot Crossbow
  42d8913c5bbbf84b4a6061ea BMT unsupported Constellations
  69ce1c9e79c6a826bfb68ef9 BMT unsupported Balance
  532373c23be0e97caf5d8e73 BMT unsupported Flames
  3e434e8f743d5c4efb53807b BMT unsupported Rogue
301b09275ae06c42949102e3 FTD partial Stirring Dragon's Wrath Weapon
06dea6bda3dab712dff0ef5f CoA partial Stygian Spear
  328fa23f0115f1b5f85b9ccb CoA unsupported Curse
  9c3a44d265524c847c6d285b CoA unsupported Corrupting
491d19dcfca25e15756ca2c8 DMG partial Sword of Life Stealing
54ffb23e69c61a27d2f919f6 XDMG partial Sword of Life Stealing
35b35a318abe3a7ff9c4ae08 CoA partial Sword of Retribution
  92ccd59aa5ded60b5c699a0b CoA unsupported Curse
  598edc910e28a2ddb50c75b4 CoA unsupported Corrupting
31f6c7d4071d827bbca09085 DMG partial Sword of Sharpness
76512ce40879c5760c96ab39 XDMG partial Sword of Sharpness
10f6e429f1efd42e921b7116 BMT partial Sword of the Planes
61c94dbfa8e082e3c81a4f25 DMG partial Sword of Vengeance
  6910bbedd2575880132a2572 DMG unsupported Curse
044a8efd38f2c58114acbaaa XDMG partial Sword of Vengeance
  d17acd04cb3a4d95da2dd1af XDMG unsupported Curse
dbf3201d42c14024d66061e2 DMG partial Sword of Wounding
3afb3701ae584ba6364dd34d XDMG partial Sword of Wounding
1a11574bcf409cbdbfa437cc XDMG partial Sylvan Talon
  26906a6af34a9c0c3ef37ef2 XDMG unsupported Secret Message
5d6001dd75274ea37108f941 AI partial Vicious +1 Weapon
39c4b88df0ffa31e31994caf DMG partial Vicious Weapon
515eddfda53d1012b476b0b3 XDMG partial Vicious Weapon
3e0f8a14284d97179bf30e80 DMG partial Vorpal Sword
6543b4c7928dbe4432d3a884 XDMG partial Vorpal Sword
5c28f82169de792b43df0f76 FTD partial Wakened Dragon's Wrath Weapon
2747f335c91927e73a0c367b XGE partial Walloping Ammunition
d710e1578a807c607c45ff53 XDMG partial Walloping Ammunition
e63c0fd06113569328db3825 CoA partial Weapon of Agonizing Paralysis
8afb7449a2fc8e0edc64b7de EGW partial Weapon of Certain Death
820668e5d36401afbf39642e BMT partial Weapon of Throne's Command
  f7352502e3c49ea50a3bad8d BMT partial Spellcasting
b97df8ab9c8a29edd7e9658a DMG partial Weapon of Warning
8b9cf75e8b11d273e7176d92 XDMG partial Weapon of Warning
  f1363cef87917bd6249a315d XDMG unsupported Alarm
  7d7bd9426b87218d64cc4674 XDMG unsupported Supernatural Readiness
a3b7f8ea3906ec20279b0970 BMT partial Winged Ammunition
ad568abb29f9e0095e90d2b5 BGG partial Zephyr Armor
  90b89f1b798ad89c192e7015 BGG unsupported Invoking the Rune
~~~~

### spells

~~~~text
e9664783d127c57789d9bd5a AAG partial L2 / Air Bubble
4c894abe0ad3b0814363ef66 AAG partial L5 / Create Spelljamming Helm
7ba90c10d4b73b44e56409fc AI partial L1 / Distort Value
1fe89a33a361a433c1753972 AI partial L3 / Fast Friends
d5bfd8c9dbe14795ea6d7d70 AI partial L2 / Gift of Gab
f54fe8793557cacea5b4269e AI partial L3 / Incite Greed
16bcccaab4eccfb56422d683 AI partial L2 / Jim's Glowing Coin
2c0445b49f9db28dfd0b3be4 AI partial L1 / Jim's Magic Missile
1e8c894bb76d2d38b2bf13b8 AI partial L3 / Motivational Speech
07cd9417eb435a70793cf3cf AitFR-AVT partial L3 / Linked Glyphs
  e5a2cbdd526df4d96f87f17f AitFR-AVT unsupported Alarm Glyph
  eb2c8906b0ac3c1077394c8e AitFR-AVT unsupported Spell Glyph
5f02e3359f00c49ee3a6f29a BMT partial L3 / Antagonize
1568dc72227bfea4671344fa BMT partial L4 / Spirit of Death
dc77fa8cc4ed8d078b40b9aa BMT partial L2 / Spray of Cards
cd4d75d909ef55dfcf7e589b EFA partial L2 / Homunculus Servant
  cecb58e1074b4f342aa6cc17 EFA unsupported Combat
2a0f446e7759d097f689742f EGW partial L8 / Dark Star
59c49087512fc036d913c28e EGW partial L2 / Fortune's Favor
9fb1a16a9e7980861cf83af5 EGW partial L1 / Gift of Alacrity
4704bc13f1a343f9886a20c1 EGW partial L6 / Gravity Fissure
f9a2644fa6148fca76b5e947 EGW partial L4 / Gravity Sinkhole
3220f60fd869115e87cd7f55 EGW partial L2 / Immovable Object
35cd54905b5be3520448e5f9 EGW partial L1 / Magnify Gravity
4d638a3fd8bd415846edc660 EGW partial L3 / Pulse Wave
3f7ae7568bd005817bcf06cd EGW partial L9 / Ravenous Void
1f8ec515bd74409e8ff41428 EGW partial L8 / Reality Break
bbbc413e046adbf9fbda90b1 EGW partial Sapping Sting
8f19888970b3d8cedd287f19 EGW partial L5 / Temporal Shunt
af49d0cd0828729cd3b8090a EGW partial L7 / Tether Essence
7c152d83a48942bb4b3ed1f4 EGW partial L9 / Time Ravage
d3a5454a4288f96cc1821a47 EGW partial L2 / Wristpocket
d0db9db9ddcaf020c890780c FRHoF partial L5 / Alustriel's Mooncloak
  805d36f65e87d100e06389a1 FRHoF unsupported Liberation
  8394e7fa038b87573a19ac9b FRHoF unsupported Respite
07ca5e2ec9695a3db7a28efa FRHoF partial L4 / Backlash
ce662eddf11099669fdb622f FRHoF partial L9 / Blade of Disaster
df5a36599f32ef6a8236ec24 FRHoF partial L3 / Cacophonic Shield
e7437f9ebeb363e8a0aa69fd FRHoF partial L3 / Conjure Constructs
  e8ae7029b04e57966b7739e9 FRHoF unsupported Clockwork Force
  458235e41cab9187143d1b0e FRHoF unsupported Orderly Ward
2fa291d230707ffec69f8b1b FRHoF partial L2 / Death Armor
077ee4a9c7d126d3013339b2 FRHoF partial L2 / Deryan's Helpful Homunculi
2d942c6f92468e082aeb43ae FRHoF partial L6 / Dirge
  22675564e31f24b1ee781e8c FRHoF unsupported Casting as a Circle Spell
9961bd7c9a1b1a316cfd7645 FRHoF partial L4 / Doomtide
  353e94e148e729e6ba21fefd FRHoF unsupported Casting as a Circle Spell
4ae7e582c6b331255924da26 FRHoF partial L6 / Elminster's Effulgent Spheres
  a2aa5fa135c4c880d51b915a FRHoF unsupported Absorb Energy
  4691d2815a5debdb11b5acd5 FRHoF unsupported Energy Blast
921f355127faca66fa58aabe FRHoF partial L2 / Elminster's Elusion
b47568ddec031b32e5a518d4 FRHoF partial L8 / Holy Star of Mystra
b9d700612ed0e02ca74bed9c FRHoF partial L3 / Laeral's Silver Lance
ececf0fbd70d37a0866da433 FRHoF partial L7 / Simbul's Synostodweomer
61182528313ed4f218763ab2 FRHoF partial L5 / Songal's Elemental Suffusion
  ec8fb45aabc55a151d85b67b FRHoF unsupported Elemental Immunity
  1b6b31f9d4ad214e23f2d58c FRHoF unsupported Elemental Pulse
  733556cb94a825d791033210 FRHoF unsupported Flight
  ed2d1424494509c92e050f3d FRHoF unsupported Casting as a Circle Spell
4da46cd24cab4c34a5bf67b7 FRHoF partial L1 / Spellfire Flare
800a6a909d5f14b43aa76af1 FRHoF partial L4 / Spellfire Storm
  9c26af979668d0463cb5f42e FRHoF unsupported Casting as a Circle Spell
19b06a5467862b25622961ce FRHoF partial L3 / Syluné's Viper
  f4d20f1c0c518a08770f8fb6 FRHoF unsupported Climbing
  10cfedce2d694768c70d0eb4 FRHoF unsupported Venomous Bite
560aa323c78fd6700ef7fea5 FRHoF partial L1 / Wardaway
36ce4ebf20ce5e77f8d9eca2 FTD partial L3 / Ashardalon's Stride
a1680838a877deb2f3da0db3 FTD partial L7 / Draconic Transformation
  a17ed66f4c0f2a7e4b2f7354 FTD unsupported Blindsight
  8edb137d36115a217e25016a FTD partial Breath Weapon
  9ba2d30c36caf4b020bc9e56 FTD unsupported Wings
84070036e512d3a48fdbe9de FTD partial L6 / Fizban's Platinum Shield
  9a9b501947d6e2c953d68242 FTD unsupported Cover
  848da7f8517adfc8559c8be7 FTD unsupported Damage Resistance
  bd7848452d2f97b921d6204e FTD situational Evasion
77349c1a9312b3be974094a9 FTD partial L2 / Nathair's Mischief
b62f8c22eb7e3bf7fee3218f FTD partial L4 / Raulothim's Psychic Lance
0bc42f455a2038d5e5d8be30 FTD partial L2 / Rime's Binding Ice
d20076ac3863aec4cbf90187 FTD partial L5 / Summon Draconic Spirit
f1baa3b98b0ec9e9e40dfb38 GGR partial Encode Thoughts
c992e0449d17515e0279f8b7 IDRotF partial L7 / Create Magen
7a00cb69f4786e2eaeb89b06 IDRotF partial L1 / Frost Fingers
e9bd89f5238a00434603b449 LLK partial L2 / Flock of Familiars
0de4c3c7b9b7a663fed5c1d3 LLK partial L4 / Galder's Speedy Courier
7f661d8f6af13fc92c0e9604 LLK partial L3 / Galder's Tower
16935d8bfa0c3b9d4692cba8 PHB partial Acid Splash
9bd6e3d3b949da103969ff85 PHB partial L2 / Aid
0ff1318af37486ed147749a0 PHB partial L1 / Alarm
12783fb7af1df125f2669f91 PHB partial L2 / Alter Self
  6ca29c1326d29eda6094fde9 PHB unsupported Aquatic Adaptation
  a23d219fbdc7e05c0ecf4b3d PHB unsupported Change Appearance
  4e07d67e01a5db9cf3aac287 PHB unsupported Natural Weapons
cfdaf74a467a233a292c5e70 PHB partial L1 / Animal Friendship
5c778b1807cd6a5412062c15 PHB partial L2 / Animal Messenger
1f36f4cb2bc919fc7fcc0cae PHB partial L8 / Animal Shapes
02cd03a7db058b2ba92bb78d PHB partial L3 / Animate Dead
143abb87a03cd8ed1e2267dc PHB partial L5 / Animate Objects
3371a54af6ea7074cf0f3f64 PHB partial L5 / Antilife Shell
87753db31b196012183f14bf PHB partial L8 / Antimagic Field
  8544b8e57d652d066eb322a3 PHB unsupported Targeted Effects
  484423047c7216a381f50bb6 PHB unsupported Areas of Magic
  9ddf8253b68311fea071c67e PHB unsupported Spells
  753857093847651a5da6c675 PHB unsupported Magic Items
  55c0fb20ce9c304da64ab948 PHB unsupported Magical Travel
  2fb451284114ef3750e3d445 PHB unsupported Creatures and Objects
  4b7060d3db8880c88049c993 PHB unsupported Dispel Magic
e13e27087edf2c6e0a919f52 PHB partial L8 / Antipathy/Sympathy
  d44c63f933e7e579c501fed3 PHB unsupported Antipathy
  db5bfc0bfed1fd73a09d3b38 PHB unsupported Sympathy
  e6aa9307da3cd4f0e179f6dd PHB unsupported Ending the Effect
ef80b6c4b25c5a5cad5bc647 PHB partial L4 / Arcane Eye
1e49938d780d97b88c7ae5c9 PHB partial L6 / Arcane Gate
1fb11f083966e79e5e206065 PHB partial L2 / Arcane Lock
5b370ed8427bc40de4ca6b36 PHB partial L1 / Armor of Agathys
45bc95b2ff06f1730af7ae72 PHB partial L1 / Arms of Hadar
c299716eebb5ffef837964ac PHB partial L9 / Astral Projection
b906c3fa2471145db047c91a PHB partial L2 / Augury
25aff78ac16e24ff913c83fd PHB partial L4 / Aura of Life
d8bfd11dc9af42d507ec6b4b PHB partial L4 / Aura of Purity
8203c50414be5d890ee0156d PHB partial L3 / Aura of Vitality
ce76b81cbc9d941c58c1fce7 PHB partial L5 / Awaken
b3379d7216550675d7cdf7c7 PHB partial L1 / Bane
ecc511b4fbce9c1234a66d33 PHB partial L5 / Banishing Smite
4586f485c8a7088b3f26102c PHB partial L4 / Banishment
b3c3fc92b4f307cbf653c5bf PHB partial L2 / Barkskin
b2d75b47cd5d8345f79173db PHB partial L3 / Beacon of Hope
5b476989b66742c02bf462b6 PHB partial L2 / Beast Sense
1b05a9397411ab929f460b5b PHB partial L3 / Bestow Curse
28c135e8604049aa2386a15e PHB partial L5 / Bigby's Hand
  ebf5c105196c0106191a8080 PHB unsupported Clenched Fist
  55d5d61b51ff3b4a05f7106d PHB unsupported Forceful Hand
  6fbf790dd16e63e0ad5aa6ab PHB unsupported Grasping Hand
  019e9f177cde9d5711b4cef4 PHB unsupported Interposing Hand
8529021cc04db1aa1ab5b876 PHB partial L6 / Blade Barrier
fc5cf7905ce05507cb235856 PHB partial Blade Ward
1a4177ddbe611adf039c54b4 PHB situational L1 / Bless
e09ba8334534f2df725a00d6 PHB partial L4 / Blight
321597137c5b419c46109806 PHB partial L3 / Blinding Smite
fbbb941c47f84150a25b7f2a PHB partial L2 / Blindness/Deafness
7d74cb32ab948b49bdf243d0 PHB partial L3 / Blink
374130f9ba4339723957930d PHB partial L2 / Blur
88e5b49c89ade6c9265fb440 PHB partial L2 / Branding Smite
19b183d7575337a0a80965dc PHB partial L1 / Burning Hands
92702c7f3e35904ff5ed854b PHB partial L3 / Call Lightning
c95c16f829cbd54b2a6769fe PHB partial L2 / Calm Emotions
7301e0553d5ec17783ad201d PHB partial L6 / Chain Lightning
895cba6852e02be0221ada5c PHB partial L1 / Charm Person
de71092d258fb60f321893ac PHB partial Chill Touch
466d0e3d0c7953387707f000 PHB partial L1 / Chromatic Orb
1e613866d07ddc097fd1665a PHB partial L6 / Circle of Death
e9217ca0f1182790a233a603 PHB partial L5 / Circle of Power
f9a7d3916d5ae91c54e7d96e PHB partial L3 / Clairvoyance
da083bce71e68091df90111e PHB partial L8 / Clone
b863a75869a56d34ce215f1e PHB partial L2 / Cloud of Daggers
6c62ede782284094a4625279 PHB partial L5 / Cloudkill
ee3295316a5ceaa393ad78b4 PHB partial L1 / Color Spray
444bfbe637bb336a6bdc0aa7 PHB partial L1 / Command
  8a1f2dd067aa60c50faf61c2 PHB unsupported Approach
  dc10f1e5fcf8a2e4083180ae PHB unsupported Drop
  94e4d55e7799b90e9d8b642e PHB unsupported Flee
  d227f389781ed39728d3951a PHB unsupported Grovel
  5749b32ee9ec26b83d7b5df3 PHB unsupported Halt
e0133d2424575ff234787643 PHB partial L5 / Commune
a53aa2a9468c0acef3c5111f PHB partial L5 / Commune with Nature
dc01e3faa191ac5fb0c77dd9 PHB partial L1 / Compelled Duel
8e6f3202b8941e1dda77b98c PHB partial L1 / Comprehend Languages
cacacd3c9a57666b70c7575d PHB partial L4 / Compulsion
39439743353feb10dc7aa465 PHB partial L5 / Cone of Cold
2b9e42f9d4845a7cf155087e PHB partial L4 / Confusion
91155628ffa6d12f0546e479 PHB partial L3 / Conjure Animals
c2abac2dddd9e297b3b6d0fc PHB partial L3 / Conjure Barrage
cf9fe83a928e86edf5c58a4c PHB partial L7 / Conjure Celestial
fa1519c233d93014b2b06a7b PHB partial L5 / Conjure Elemental
820ab0b1a029afa1f2b7e39b PHB partial L6 / Conjure Fey
5202452e58a89b25114f29a6 PHB partial L4 / Conjure Minor Elementals
1bf8cbc7efeac17163719d81 PHB partial L5 / Conjure Volley
0ef66b13c45726722a9d0780 PHB partial L4 / Conjure Woodland Beings
06ca19701a56fdbeb87ae641 PHB partial L5 / Contact Other Plane
6aba27e0e90379d31581833f PHB partial L5 / Contagion
  b7caf3a449ef598ee8347eaa PHB unsupported Blinding Sickness
  d75324d54d13bec275b604ac PHB unsupported Filth Fever
  0a1d64b24a5c0a30be0a05a5 PHB unsupported Flesh Rot
  33f7aad86e0d9dc44f1e34f2 PHB unsupported Mindfire
  34cb62a570b1db43b6373630 PHB unsupported Seizure
  355f2c6774c132bbf77cb89b PHB unsupported Slimy Doom
8bc94fb3e426f147203470bc PHB partial L6 / Contingency
b53d696b1361716aea079974 PHB partial L2 / Continual Flame
886ab426248392c049e68c08 PHB partial L4 / Control Water
  5931c0ebc889f63e98872f62 PHB unsupported Flood
  b78db6c75fcda4ecced2e6f1 PHB unsupported Part Water
  bb938923e2ad6824fa51fdcd PHB unsupported Redirect Flow
  c3d2c9c9e23b98521a53de83 PHB unsupported Whirlpool
300812f9d57621cabb75c42b PHB partial L8 / Control Weather
e82bfb55505511ec25452b80 PHB partial L2 / Cordon of Arrows
6b0fe28fd685005fc5a9256e PHB partial L3 / Counterspell
0b66552a0da6990ebb9690dd PHB partial L3 / Create Food and Water
8ebd3b489ced4f58b384ed0b PHB partial L1 / Create or Destroy Water
  0e67913e11b69fbd89b585dd PHB unsupported Create Water
  d292c22e2230ac6c99a70fd6 PHB unsupported Destroy Water
e527686abc44b77c9bc97ab4 PHB partial L6 / Create Undead
c9ebdfdf566717da469b3b40 PHB partial L5 / Creation
10052bf99e24c552a7baded4 PHB partial L2 / Crown of Madness
75313374eaeb75a200ae5f92 PHB partial L3 / Crusader's Mantle
7fc683ba29495f69eb61c9e3 PHB partial L1 / Cure Wounds
d5ab825f808c80462ef5d8e3 PHB partial Dancing Lights
f1c8e3ffa2c9e94fdb637ac4 PHB partial L2 / Darkness
288056ac5742f8902bc08733 PHB partial L2 / Darkvision
dc6158e0035ad35f84d1527a PHB partial L3 / Daylight
e603dadd30d9ebe3c8b303b9 PHB partial L4 / Death Ward
eb6e639554713f6a122d62c0 PHB partial L7 / Delayed Blast Fireball
7d90a7655379223a2311a28b PHB partial L8 / Demiplane
df04f4d85920a7718afba0c6 PHB partial L5 / Destructive Wave
b8720108016e80446d41cb33 PHB partial L1 / Detect Evil and Good
ffde65576ca4180e21a2037d PHB partial L1 / Detect Magic
8af4316f9318214c6cb4ff25 PHB partial L1 / Detect Poison and Disease
50d762bd7f20a0f382603cb5 PHB partial L2 / Detect Thoughts
508f3297d06f95ade685100e PHB partial L4 / Dimension Door
35ece3e57f31eb614268a6e0 PHB partial L1 / Disguise Self
b1bd6894c5ec17812a7dadd7 PHB partial L6 / Disintegrate
c790fdb060c05ea609cc6653 PHB partial L5 / Dispel Evil and Good
  169fb6d1aa78e2bb0c43ecf1 PHB unsupported Break Enchantment
  fe5e50d075d7047401a80305 PHB unsupported Dismissal
9e5fb8f0e89e7a93ea68cd69 PHB partial L3 / Dispel Magic
9b06518e37e2a25efb4019bc PHB partial L1 / Dissonant Whispers
27173cf6038c31948dd27756 PHB partial L4 / Divination
35ec6de42da1f06162eb04dc PHB partial L1 / Divine Favor
9a42cec76d7ee9212b5fbd30 PHB partial L7 / Divine Word
0dee3be3b30f048bc5564190 PHB partial L4 / Dominate Beast
5d76020f835ad0d56025f465 PHB partial L8 / Dominate Monster
c6c7bdaf2f28722da47df4bc PHB partial L5 / Dominate Person
8564a190afc1d0c606bf6e03 PHB partial L6 / Drawmij's Instant Summons
99b7d85237c6f31b31eeee44 PHB partial L5 / Dream
48fc8ec690a7dc67eab1f859 PHB partial Druidcraft
4e6390c26ab352a9fffc1543 PHB partial L8 / Earthquake
  4fa82dd2933e7c0d59b14dec PHB unsupported Fissures
  37160da97c536d0dce1db66c PHB unsupported Structures
9026511b5f69699abfce58e1 PHB partial Eldritch Blast
166e3aa0c747f8a321e90aa7 PHB partial L3 / Elemental Weapon
d407bc38bd5bc368fbbf5509 PHB situational L2 / Enhance Ability
  e15640073739f00796de873a PHB unsupported Bear's Endurance
  0417df04a7a4a0bc4fd9bdfd PHB unsupported Bull's Strength
  1cabea02398a3a98486b2bae PHB unsupported Cat's Grace
  4eee89faadc960b084a5de9d PHB unsupported Eagle's Splendor
  9c88291e6e9dc54bfa7facf9 PHB unsupported Fox's Cunning
  cfb08e74b052f08e2be7a6ef PHB unsupported Owl's Wisdom
3c91198f211539385cdf22e6 PHB partial L2 / Enlarge/Reduce
  5d3d3964d3ba371a26f46192 PHB unsupported Enlarge
  3249d490a296b6251c763e53 PHB unsupported Reduce
62353fc493e917cc431b285a PHB partial L1 / Ensnaring Strike
1674c5664f1a5ca6f0e1d896 PHB partial L1 / Entangle
fc8972b4a450bac4548a7978 PHB partial L2 / Enthrall
6b92987b107b9097d3252f63 PHB partial L7 / Etherealness
d60882c2b4f6d1847272c2f7 PHB partial L4 / Evard's Black Tentacles
fc9539900c35695d14c249ab PHB partial L1 / Expeditious Retreat
9bbced2c29e53e91dca488b4 PHB partial L6 / Eyebite
  fc5bf1ff1222a73ddf5c57b2 PHB unsupported Asleep
  114752ba0c76f431204b97a9 PHB unsupported Panicked
  ce84620818c44001f398c768 PHB unsupported Sickened
9a64c8f95968ea291bac8b84 PHB partial L4 / Fabricate
f4f173216c1b1b3c0f3790c8 PHB partial L1 / Faerie Fire
6d62cbcad0829f96004567e3 PHB partial L1 / False Life
ed3257ae6c95797070e380e5 PHB partial L3 / Fear
6947eafedef22b92df04806a PHB partial L1 / Feather Fall
647db28493805d8d7515e012 PHB partial L8 / Feeblemind
cda1915275d89a56c8a4860e PHB partial L3 / Feign Death
315175f21f260b5cc347f97a PHB partial L1 / Find Familiar
2e13f3865b86d77a217ca536 PHB partial L2 / Find Steed
c7b0c50f4371e1e7fc849ff0 PHB partial L6 / Find the Path
bbed2179bce093dcb651146c PHB partial L2 / Find Traps
10920083861bd5ebb5807af7 PHB partial L7 / Finger of Death
78c415c064e9527a87f700dd PHB partial Fire Bolt
39c9e1946054665a20079bc6 PHB partial L4 / Fire Shield
a6ad866f40621a6a98d39f61 PHB partial L7 / Fire Storm
060a72a682dd90e878e3337a PHB partial L3 / Fireball
a499d804a5ae72266176356f PHB partial L2 / Flame Blade
0db702680cd3233cc8db0a40 PHB partial L5 / Flame Strike
ed037ef482d1d0ffb0a35d5b PHB partial L2 / Flaming Sphere
7492c30dbf02fbc80fb98974 PHB partial L6 / Flesh to Stone
bb90be00738628b19d919718 PHB partial L3 / Fly
c8dbe473437ee56f681b5d4e PHB partial L1 / Fog Cloud
c739daa37fc2e0f6f906b7d2 PHB partial L6 / Forbiddance
fb2aad4234971f21c34ad4a1 PHB partial L7 / Forcecage
c939a282a0374717f73a8597 PHB partial L9 / Foresight
f49054f33341a2e53fa1331c PHB partial L4 / Freedom of Movement
67088eeacc71b5fc1a9eda5e PHB partial Friends
f76e196cfea29868b895fd17 PHB partial L3 / Gaseous Form
079368029cc5f77d1306c7d5 PHB partial L9 / Gate
07cf374082c7ecc79b9de0b2 PHB partial L5 / Geas
71e8edbe6b3de8653d3d49ae PHB partial L2 / Gentle Repose
364c71a8acb92b73a855cdba PHB partial L4 / Giant Insect
1f6af82f18260ad468251983 PHB partial L8 / Glibness
a6845b17dff3d90325fdb7d6 PHB partial L6 / Globe of Invulnerability
967d2165a8c7ad75f4fbac06 PHB partial L3 / Glyph of Warding
  9daaa06cb540a3cb7bc2791a PHB unsupported Explosive Runes
  dd77fc7cc54e583fea7d0931 PHB unsupported Spell Glyph
18ef8be2b5f19bae669ad9ae PHB partial L1 / Goodberry
df7368d626cbf5b5d16c8963 PHB partial L4 / Grasping Vine
a8f92fea471836b8de314325 PHB partial L1 / Grease
4e20d431e1210b59e3479e2b PHB partial L4 / Greater Invisibility
5051097943edf6eb7e2af31d PHB partial L5 / Greater Restoration
322ceb6b4049dbc99711e03f PHB partial L4 / Guardian of Faith
d2ca7b98433a6d0c672562b0 PHB partial L6 / Guards and Wards
  11da7ec046dbfcbf096cfc45 PHB unsupported Corridors
  49258a14abcf61ecf2e0746f PHB unsupported Doors
  bd8a54b3ad79ec99d30c112c PHB unsupported Stairs
  8188ed97603b6dfd7e0cad22 PHB unsupported Other Spell Effect
b8c987cc58d8d55797d1138b PHB situational Guidance
1148c20f47bfcdba66850fd9 PHB partial L1 / Guiding Bolt
8ccf7519605264243a127983 PHB partial L2 / Gust of Wind
024bc6306eb7991e13c5d48c PHB partial L1 / Hail of Thorns
de096e776982c417849815f1 PHB partial L5 / Hallow
  471ded607b62afd0c508ca7a PHB unsupported Courage
  cc0a1fcbccbaa80d95b2604f PHB unsupported Darkness
  20511f30630cd98f9a1b56ce PHB unsupported Daylight
  c90ddfc557471dcffbfa1a7f PHB unsupported Energy Protection
  311acc245de6c44d1cd56f48 PHB unsupported Energy Vulnerability
  5bb8237566000af271a5d3aa PHB unsupported Everlasting Rest
  d130f6425348aa3bb006a4bb PHB unsupported Extradimensional Interference
  3aad6888845c83b4bd5d5275 PHB unsupported Fear
  1f872e9d621bd576f1f6eb55 PHB unsupported Silence
  3aa010318209614c133a7e89 PHB unsupported Tongues
445e7aba37bdb8e386a61021 PHB partial L4 / Hallucinatory Terrain
e9817b041e20d0b822ff662a PHB partial L6 / Harm
d58d06061224e8e71bf14d59 PHB situational L3 / Haste
d75b4506881f7d93aa3ac94b PHB partial L6 / Heal
48d40151f84f93306fde3d3d PHB partial L1 / Healing Word
b1006db4d6abe1cf4fce4eb3 PHB partial L2 / Heat Metal
5a9c38a1ea6b76a82e191d1c PHB partial L1 / Hellish Rebuke
f0e13674584754c4480c2d9e PHB partial L6 / Heroes' Feast
3eb95aa372d4fccd7e959c41 PHB situational L1 / Heroism
7ccb1ac9699deb4adb04d57c PHB partial L1 / Hex
6ba64e32f6620b68e3a6a2a5 PHB partial L5 / Hold Monster
6a1f7b6fcffeef108f61c820 PHB partial L2 / Hold Person
d4d19a8ba7de4a82392d4f2c PHB partial L8 / Holy Aura
2af541a9169fe1c788280272 PHB partial L3 / Hunger of Hadar
22882e3faf2c388eaa09c33c PHB situational L1 / Hunter's Mark
b73482a601074bcaf77ab9e6 PHB partial L3 / Hypnotic Pattern
f2a98abbcec87a0e6fd2e4c6 PHB partial L4 / Ice Storm
236d761fcaf31b5c3f2ec25a PHB partial L1 / Identify
b0e0208affc5ae21f72c9af4 PHB partial L1 / Illusory Script
23b8d6bc46066b8492efc1fe PHB partial L9 / Imprisonment
  eaa67a5c7172d71099bb79ee PHB unsupported Burial
  59d8880fc7c5d0b9e2b55f0e PHB unsupported Chaining
  606a1678d568f2b7c6f73b9f PHB unsupported Hedged Prison
  b1a08000d256028747891331 PHB unsupported Minimus Containment
  9dadc99d1bd0a399b16a7bb3 PHB unsupported Slumber
  58df48c21813f09a792cd46f PHB unsupported Ending the Spell
5778a92da953d5bee118c066 PHB partial L8 / Incendiary Cloud
7b19e43796827a1d15dd3463 PHB partial L1 / Inflict Wounds
5a83c2c6d88e278111b2072a PHB partial L5 / Insect Plague
3e8a9b8543ef23633f27855d PHB partial L2 / Invisibility
31f19ea2ba16cde47f806c44 PHB partial L1 / Jump
5552def6576f9abe67042535 PHB partial L2 / Knock
28bd58e9abc6943ca7fcd2af PHB partial L5 / Legend Lore
7584c5a2f0a4efc7766f5ec0 PHB partial L4 / Leomund's Secret Chest
a693d21f59f19fef9b36a270 PHB partial L3 / Leomund's Tiny Hut
e5e80894573c8f1ad6c6d314 PHB partial L2 / Lesser Restoration
790c9a06a6842fe88ceee798 PHB partial L2 / Levitate
8a13194b129b041a16c9b09b PHB partial Light
58861447bd41e36c5223e3d7 PHB partial L3 / Lightning Arrow
19d70673c5f2ef9c23579dd6 PHB partial L3 / Lightning Bolt
fe1667deb30a6b5545f89830 PHB partial L2 / Locate Animals or Plants
f8ab9f28ae5c28f8718e873f PHB partial L4 / Locate Creature
a934c5a0530da17a1bda53a0 PHB partial L2 / Locate Object
bfd22841341cbe3b4559c6a8 PHB situational L1 / Longstrider
c7e9cbbd82b806518d6b2ce6 PHB situational L1 / Mage Armor
5bda9db3ba1f6272d9f76dda PHB partial Mage Hand
e2d644a0345b8eb052292479 PHB partial L3 / Magic Circle
63decf15350bf585753530ca PHB partial L6 / Magic Jar
ee555ad80b6ed8fc0e52a435 PHB partial L1 / Magic Missile
27be1258bb42db4e43e3551c PHB partial L2 / Magic Mouth
107a1255d10a367e2f47d0ba PHB partial L2 / Magic Weapon
34ac222ad6c2c5474df3c300 PHB partial L3 / Major Image
8eb0259da5cb9a87d4959ae0 PHB partial L5 / Mass Cure Wounds
e246853c87099d9d69230c7a PHB partial L9 / Mass Heal
6de32888d92f4f854c95dd6b PHB partial L3 / Mass Healing Word
04f3fc1363a08e91ee85235f PHB partial L6 / Mass Suggestion
23e22cd1353e0fecb129e178 PHB partial L8 / Maze
4be4a57c78fdceb073cb5f23 PHB partial L3 / Meld into Stone
a89862798d0e82193eac3899 PHB partial L2 / Melf's Acid Arrow
a3afe30dbe4d2725daf1564f PHB partial Mending
ca009e8ded41830b808d9147 PHB partial Message
0f1da99856dfdc9161229d07 PHB partial L9 / Meteor Swarm
01c9b0600b24e28b030a415d PHB partial L8 / Mind Blank
91fb999e8371249697efd68b PHB partial Minor Illusion
55d632b843600181ea0b87d0 PHB partial L7 / Mirage Arcane
21af402632e1d61c02789ba8 PHB partial L2 / Mirror Image
9107b721046ba5afa7be7b01 PHB partial L5 / Mislead
f7db02f4324d2d0228473751 PHB partial L2 / Misty Step
3e0bec626ad35a9281d6b150 PHB partial L5 / Modify Memory
ef724480fbd64da36e036d70 PHB partial L2 / Moonbeam
4a81992d5c4a2b7437a316eb PHB partial L4 / Mordenkainen's Faithful Hound
e97cc066b569b52dbd56fc71 PHB partial L7 / Mordenkainen's Magnificent Mansion
e108e3cea6a228086a99d09b PHB partial L4 / Mordenkainen's Private Sanctum
8f186c78602dbde454e8f819 PHB partial L7 / Mordenkainen's Sword
f7b721cd9429a47476f0d487 PHB partial L6 / Move Earth
6ebc41f74e781df3484bba3b PHB partial L3 / Nondetection
c020d7d95ab0812826154361 PHB partial L2 / Nystul's Magic Aura
  68e7fc3108d7b6cd43b0b34b PHB unsupported False Aura
  840a9de4b9e2c0b15afb1ed1 PHB unsupported Mask
1c0a86281777c4d3edce90f2 PHB partial L6 / Otiluke's Freezing Sphere
c876f364a7d056394c6674e5 PHB partial L4 / Otiluke's Resilient Sphere
4d9b76a44ccb17be152be48d PHB partial L6 / Otto's Irresistible Dance
2d920191b041d79b27b4d407 PHB partial L2 / Pass without Trace
54090bc6ddd929ede854f7e1 PHB partial L5 / Passwall
ee56037088a3b071cb471bf2 PHB partial L2 / Phantasmal Force
a77edcc93203bcf9721aba5e PHB partial L4 / Phantasmal Killer
05a3849ff87ba9eaeee53054 PHB partial L3 / Phantom Steed
5fd1fabb07e369878c1730e1 PHB partial L6 / Planar Ally
06b414745cd7cb4394154977 PHB partial L5 / Planar Binding
9fe7b00ef9327c64a3a24114 PHB partial L7 / Plane Shift
41854f65f0714d1bba26c945 PHB partial L3 / Plant Growth
2eb9b2415f693ba4faf321ce PHB partial Poison Spray
97e57e0eeb46b1ef38f1a164 PHB partial L4 / Polymorph
28e870e272895ac26c8ddfc7 PHB partial L9 / Power Word Heal
b6bed86491be4df61bd58942 PHB partial L9 / Power Word Kill
2e5609300dca698c7ef6530b PHB partial L8 / Power Word Stun
5102b52ddc758b694aa5f6a3 PHB partial L2 / Prayer of Healing
39e3cf2548248600a28248d4 PHB partial Prestidigitation
88a943ba1656785f11e28f44 PHB partial L7 / Prismatic Spray
  8ef07eaa4bb97cb7198a27fb PHB unsupported 1-Red
  32c3f91297f3e157ed3c23ec PHB unsupported 2-Orange
  b42ca845838721eca0392ee9 PHB unsupported 3-Yellow
  ed2fac291cfc3c9128b29d93 PHB unsupported 4-Green
  02ff4be0b506fa3fd132ed4b PHB unsupported 5-Blue
  b5b4e9ffb4ef2cbc908a7675 PHB unsupported 6-Indigo
  dc5b9c7c4acb6d7f168ddcc3 PHB unsupported 7-Violet
  7c1ae69c544c051e3d720086 PHB unsupported 8-Special
5576e2005a8881f84093e8bb PHB partial L9 / Prismatic Wall
  496512a87cfab60b00a6f8f4 PHB unsupported Red
  0cb1cd58bc7bba6e614c0a54 PHB unsupported Orange
  bdd16b81ad53bef1e485cf5d PHB unsupported Yellow
  b210cb80ca71dd3c6de59850 PHB unsupported Green
  2f0c7cdfe56da3e7ef8e47d3 PHB unsupported Blue
  1aca64be8dd1c4e3a0ba1634 PHB unsupported Indigo
  6a39c4b80c2a08c6c5cef8a0 PHB unsupported Violet
8cf4fb77f006b6040dd35162 PHB partial Produce Flame
fb92ba3389cea58b9b66dcfa PHB partial L6 / Programmed Illusion
c3de4e45245025d62fa3d3cc PHB partial L7 / Project Image
3f0707772b4f0324a05ac02b PHB situational L3 / Protection from Energy
1d11f3e7ad28df9ef60d998f PHB partial L1 / Protection from Evil and Good
8cc5fd4c19e9c7edba272181 PHB partial L2 / Protection from Poison
3a42580dc93acaa328acf8dc PHB partial L1 / Purify Food and Drink
6e0d69671a21dc67e9b9d889 PHB partial L5 / Raise Dead
399f3c9147498f32b0c833b2 PHB partial L5 / Rary's Telepathic Bond
a1a683feda140d1191221d4e PHB partial L2 / Ray of Enfeeblement
5fb6f01d806244df24f4af29 PHB partial Ray of Frost
e5de5740daa8473b6a937982 PHB partial L1 / Ray of Sickness
4f50f6dfe5626ace53707c64 PHB partial L7 / Regenerate
9e0e2d1771e49b0a4c092b68 PHB partial L5 / Reincarnate
f81e259ac9b8f83cb5ca3de6 PHB partial L3 / Remove Curse
cbd389c7df542387577d475c PHB situational Resistance
41503266fdde7e2aced26357 PHB partial L7 / Resurrection
f630b3d837ecfaed5ba2ea76 PHB partial L7 / Reverse Gravity
b3df6ab2bd9b0c1801af84ec PHB partial L3 / Revivify
0bb41b3e43079a97a8d4c5d1 PHB partial L2 / Rope Trick
8d9412fb8f5ae2c2d58495e1 PHB partial Sacred Flame
4397aab31c1a8fe95bd77372 PHB partial L1 / Sanctuary
43163fd40989ab2f86801191 PHB partial L2 / Scorching Ray
3516c7469f3834f3c988919d PHB partial L5 / Scrying
c4d14070b6de99f06d292ec6 PHB partial L1 / Searing Smite
6a9b5a93e7495c8429cef8f9 PHB partial L2 / See Invisibility
cf097a5ee80a553ceabdf616 PHB partial L5 / Seeming
67aa9993bffa33c8d96283a2 PHB partial L3 / Sending
9a561b8d14c22990c67c0fc2 PHB partial L7 / Sequester
62271abc3ca9995e6081f362 PHB partial L9 / Shapechange
18fd169a9aad957320ea6ae5 PHB partial L2 / Shatter
d2f76da5136d1053c06ebe56 PHB partial L1 / Shield
493c5ee0c05a66a5d9c78a99 PHB situational L1 / Shield of Faith
fc3fe23e5379f64609c21b7a PHB partial Shillelagh
9b38699d1476497b738a8d87 PHB partial Shocking Grasp
c99a9990103fe2ca0ba09185 PHB partial L2 / Silence
574a70ef80a9991bcc5fd2dd PHB partial L1 / Silent Image
0894c8c46e7b35a1caacb9fa PHB partial L7 / Simulacrum
5d9298377903b6c0fc7c9f47 PHB partial L1 / Sleep
9565f6230b443bec52a48775 PHB partial L3 / Sleet Storm
f2fa1d589e2706ad60bb0a5f PHB partial L3 / Slow
b289e2fca317e04a9209e4a3 PHB partial Spare the Dying
ac39e079c7524de62023d142 PHB partial L1 / Speak with Animals
65e5f08c92f0b2cebdda7eb8 PHB partial L3 / Speak with Dead
43d7a7f79e5906a27eb3161a PHB partial L3 / Speak with Plants
d833eb9252afe09d9e923c20 PHB partial L2 / Spider Climb
d257842fa07e6d2819e9d954 PHB partial L2 / Spike Growth
a187a2176ab9999f8537d7c3 PHB partial L3 / Spirit Guardians
df3125c45e9011fc73966280 PHB partial L2 / Spiritual Weapon
ee7f7be50f01ee86c6e723c1 PHB partial L4 / Staggering Smite
900309647a6b8c2f4f9edbe5 PHB partial L3 / Stinking Cloud
59fb5e79dccc18ed54202022 PHB partial L4 / Stone Shape
bb0e878638aeefa10675bfb2 PHB partial L4 / Stoneskin
ed80a8d7f82464e969f4b780 PHB partial L9 / Storm of Vengeance
  7739a8d73e4c3644da456746 PHB unsupported Round 2
  241d2eb966169439458257aa PHB unsupported Round 3
  3cbd4c15c77543d3af8dc701 PHB unsupported Round 4
  9a2ab303ca3f90907ca262fb PHB unsupported Round 5–10
7d4c7ca99caca51634c829a8 PHB partial L2 / Suggestion
1deaf6afae7205dfeb153831 PHB partial L6 / Sunbeam
3bf88c77b73c3a7ad6833adb PHB partial L8 / Sunburst
a665e6a251cd392c20acba6d PHB partial L5 / Swift Quiver
c7cc68cd476554a3df883f7b PHB partial L7 / Symbol
  09033d806b55a380c988731a PHB unsupported Death
  56aeb5b8fcbb8b9dd24553ba PHB unsupported Discord
  0a9b05b2af98c1c4f71f1f05 PHB unsupported Fear
  d5807c64e804940748ef2dbd PHB unsupported Hopelessness
  29c35d9b09261b60a99b52e1 PHB unsupported Insanity
  9527276551b88fe82ba8add7 PHB unsupported Pain
  f96ff1bd529def575ee77aff PHB unsupported Sleep
  aa409375338e8c51fb39e43d PHB unsupported Stunning
53d84a4023d555440de5adb9 PHB partial L1 / Tasha's Hideous Laughter
ada947da81b97ea1757e9583 PHB partial L5 / Telekinesis
  b57e4e156174d6718d11003e PHB unsupported Creature
  bfb8094f6d850fe15f10dc15 PHB unsupported Object
3ed1680404c79f3f57703398 PHB partial L8 / Telepathy
8afa9fc68ff57be3159776c3 PHB partial L7 / Teleport
  1947da4b3aa2aad7417e91c3 PHB unsupported Familiarity
  7a27c051456c7b06fa589f94 PHB unsupported On Target
  3a48acf8f85f1ad1dd26e158 PHB unsupported Off Target
  aceac01134d27c56889975e0 PHB unsupported Similar Area
  a1063a6d21991779717a8ab1 PHB unsupported Mishap
a51bd83d6281bbc438a52c2d PHB partial L5 / Teleportation Circle
035a62590774aa4aedb7dd1d PHB partial L1 / Tenser's Floating Disk
58294c3904619efc9cd5d4a2 PHB partial Thaumaturgy
93408e7dbc53820bf91b07f4 PHB partial Thorn Whip
7df6cbc7ba044651e392ba2c PHB partial L1 / Thunderous Smite
97aa1eaf4ddb4c0ed5fdfaab PHB partial L1 / Thunderwave
28b2ae42e0ec727f94f10d2f PHB partial L9 / Time Stop
02db7df2e8010587c54e9e44 PHB partial L3 / Tongues
812a7a26b6f8a46422050b34 PHB partial L6 / Transport via Plants
1815d7ab86e15b55e0553b93 PHB partial L5 / Tree Stride
1e109c06c27867869558c41f PHB partial L9 / True Polymorph
  fd0415f849dbea9abc349ba2 PHB unsupported Creature into Creature
  39323d8d3808b38aa82638bc PHB unsupported Object into Creature
  1e8f90c9ca72b3dad2c3163b PHB unsupported Creature into Object
3108e498fda426f54ddd6d52 PHB partial L9 / True Resurrection
f877d353d93541106e5a4296 PHB partial L6 / True Seeing
243f2cd80ba8e915c2b774ed PHB partial True Strike
d9ce9f140bfd06722fd706c8 PHB partial L8 / Tsunami
434a0fe5252013a54a3ba653 PHB partial L1 / Unseen Servant
f43c10422373633d3c967a4c PHB partial L3 / Vampiric Touch
9bf43d3c8b12072c021f9f3b PHB partial Vicious Mockery
4f6a84077994fb5799b7a56b PHB partial L4 / Wall of Fire
4aeb12710d8aa72411e314fa PHB partial L5 / Wall of Force
c2725ab9e68582dcd53c68bf PHB partial L6 / Wall of Ice
90bd996648aa6e746c795a6f PHB partial L5 / Wall of Stone
9d31b3326d935326b8a6ca8d PHB partial L6 / Wall of Thorns
0561512d585f62a83fb8bf67 PHB partial L2 / Warding Bond
549f8a3d373ecee3784b50be PHB partial L3 / Water Breathing
d0a76bb0b0907abeefa94f0d PHB partial L3 / Water Walk
ef2983ee6fd389d743ffa690 PHB partial L2 / Web
c56cb921e8f29a3dc9ea6199 PHB partial L9 / Weird
42ec9717b5a603ee3b261066 PHB partial L6 / Wind Walk
f251b726b3daa32dea01f9c9 PHB partial L3 / Wind Wall
0a7f43c0964d24d18f5d69f6 PHB partial L9 / Wish
de27d57b1255ed24c1238efe PHB partial L1 / Witch Bolt
9d33147fdf78dfcf033d4db6 PHB partial L6 / Word of Recall
df3f816b715d7bc1550c2bcf PHB partial L1 / Wrathful Smite
290f30d18d89f2c841d405f2 PHB partial L2 / Zone of Truth
93c202c95fd90fcad2c922da SatO partial L4 / Gate Seal
4e52a87252a5d33ad92d0b1a SatO partial L2 / Warp Sense
4a0c0a7dd42953f7f04bb9d6 SCC partial L2 / Borrowed Knowledge
25b79030374e4b96c5ae5b4f SCC partial L2 / Kinetic Jaunt
55a883b35aa2097fe36d7193 SCC partial L1 / Silvery Barbs
2e7d960698c32399afb02ced SCC partial L2 / Vortex Warp
5b7aa0d3d8fbf1da09422d49 SCC partial L2 / Wither and Bloom
1482173693b2e571a0307faf TCE partial L9 / Blade of Disaster
376b6b72c831e92ebe7b25db TCE partial Booming Blade
c63bc5f26317f64c58289249 TCE partial L7 / Dream of the Blue Veil
a6a4476efe7c517f2842b9ab TCE partial Green-Flame Blade
6c0c55804ac4a639c96fda0c TCE partial L3 / Intellect Fortress
baf9d53f6d51ac9973a26965 TCE partial Lightning Lure
f3c7e11ca3922dd0cbeef789 TCE partial Mind Sliver
3da969651128ba4cbf1fa9f5 TCE partial L3 / Spirit Shroud
9e8f0ca0d6b4df13b7ba1eef TCE partial L4 / Summon Aberration
3955d250e369828fe6562cf4 TCE partial L2 / Summon Beast
ce63c949b6d1cbc471ef49a8 TCE partial L5 / Summon Celestial
df23e75ff70561d2f02d20ca TCE partial L4 / Summon Construct
430411eda6cbf72599c1e3da TCE partial L4 / Summon Elemental
6433778d02f87c988448c930 TCE partial L3 / Summon Fey
63aceee5f0b1cb768d1136ad TCE partial L6 / Summon Fiend
116585ccbc910991861bec93 TCE partial L3 / Summon Shadowspawn
14bc28fbdd672e751fec4149 TCE partial L3 / Summon Undead
fe44c6255b6fbd795bc7b02f TCE partial Sword Burst
538459ce48fe07bd9a627936 TCE partial L1 / Tasha's Caustic Brew
3ef76dfa128a5f780b2a618e TCE partial L2 / Tasha's Mind Whip
a3d445f60e808dbd8cbf8886 TCE partial L6 / Tasha's Otherworldly Guise
aeacc096d1af06a8634a14fd XGE partial L8 / Abi-Dalzim's Horrid Wilting
fac0d955aeaf50f8e7954d83 XGE partial L1 / Absorb Elements
617f74c3fae1708ec2d11588 XGE partial L2 / Aganazzar's Scorcher
2c9fe3a817eedaadd5885182 XGE partial L1 / Beast Bond
e0c5d27ebd2c395167db0f73 XGE partial L6 / Bones of the Earth
dd1d18be96b1d7b19ff17f1e XGE partial L1 / Catapult
b9721560e0b4ad3174968aa3 XGE partial L3 / Catnap
be1d54923dd11447fbe541e1 XGE partial L1 / Cause Fear
5b0a34f67cf100eda9652cce XGE partial L1 / Ceremony
  48c0844a293a9b1ad184d183 XGE unsupported Atonement
  9ee70cb5e8bb932e5f4f4af6 XGE unsupported Bless Water
  e79eb931b214519a6ef8c015 XGE unsupported Coming of Age
  0aaf59d197431ed7f99dcde6 XGE unsupported Dedication
  21b9a9562910725bc5644c1f XGE unsupported Funeral Rite
  82fb434e303da54f7555a269 XGE unsupported Wedding
6dd6930f5f95ee018b901a8f XGE partial L1 / Chaos Bolt
38ff2d12b9a8ac9c5d3e6a14 XGE partial L4 / Charm Monster
bd4ab85cbe55a9d5ff60becc XGE partial Control Flames
065e69188a147f945a38fb77 XGE partial L5 / Control Winds
  357910063dcccf8db803a0e6 XGE unsupported Gusts
  0ea09853267b842069b1c8b4 XGE unsupported Downdraft
  3e36092e13746c0cadcfce79 XGE unsupported Updraft
f618a716e94dd90994897525 XGE partial Create Bonfire
6803ae6b26864584e06725b3 XGE partial L6 / Create Homunculus
8efdde53292b182431b4d46e XGE partial L7 / Crown of Stars
16687711cde4889b0537c290 XGE partial L5 / Danse Macabre
2cb8bd33a6d8a3cc7f0d75e4 XGE partial L5 / Dawn
9374499bcda5e5bb5ba4c254 XGE partial L2 / Dragon's Breath
4f394c145d97ceac806fcc30 XGE partial L6 / Druid Grove
  c0e77071e5913af788a69f79 XGE unsupported Solid Fog
  6c36a1f567ba1023ca34a542 XGE unsupported Grasping Undergrowth
  ec6fdb11391ae149a537a5a8 XGE unsupported Grove Guardians
  f857bba59418e0b87adf78b5 XGE unsupported Additional Spell Effect
44e42ac3f81787d2129d7db7 XGE partial L2 / Dust Devil
47fcae02320f669dad2d2a3f XGE partial L1 / Earth Tremor
d05c99890b94f445047b44da XGE partial L2 / Earthbind
f65468593dc3047854df2cbe XGE partial L4 / Elemental Bane
9c0b2e8e0376376ede4aca1c XGE partial L3 / Enemies Abound
117d230b0d79b6bd9090f8b9 XGE partial L5 / Enervation
76e9afa368bab57ff992ea35 XGE partial L3 / Erupting Earth
6d539f474db4bf49d4631aae XGE partial L5 / Far Step
675d014c67a87f56714e3eb0 XGE partial L4 / Find Greater Steed
  f66b599376efc37772985a85 XGE unsupported Dragonnel Steeds
fbfea3ac23976bb2d9aae4ed XGE partial L3 / Flame Arrows
1849c5b708bc0cbbe7687ba6 XGE partial Frostbite
307b226d0d9263b34575a42d XGE partial L4 / Guardian of Nature
  c585b1b2aeea9c657f02004e XGE unsupported Primal Beast
  4fef6b225e3861be1626b79f XGE unsupported Great Tree
bc1827292a782347296e6837 XGE partial Gust
dcedab30b683e0cef6d2d24a XGE partial L2 / Healing Spirit
bdc764f01a47a10ce07e03de XGE partial L5 / Holy Weapon
497504bc8a54da774802c478 XGE partial L1 / Ice Knife
d854f4a5c02979aa554fb4c9 XGE partial L8 / Illusory Dragon
0b2d4768514bb5faf2dac6be XGE partial L5 / Immolation
5b0524f12b1766fd27d01d82 XGE partial L5 / Infernal Calling
1edd00553121510e47b1a258 XGE partial Infestation
4982edd64f12161f2769d1ae XGE partial L6 / Investiture of Flame
dc82d532a73bf196360dfb09 XGE partial L6 / Investiture of Ice
27428ddc6e6c8ed4d73ffca2 XGE partial L6 / Investiture of Stone
4f8d7d8257b80aebf58b5ff7 XGE partial L6 / Investiture of Wind
98ae24bfe1dd1054dd5b4935 XGE partial L9 / Invulnerability
297d6d67ebfe9e87391d4670 XGE partial L3 / Life Transference
bd67039a92b52c00ba7c3425 XGE partial L8 / Maddening Darkness
26b01e29bb994d915178bad2 XGE partial L5 / Maelstrom
359367a3787a349b95145ded XGE partial Magic Stone
3c61d12ff4e7ad3bfc2b3935 XGE partial L9 / Mass Polymorph
19c87a05a7e107f482fc66aa XGE partial L2 / Maximilian's Earthen Grasp
086b02d16eb93a37b95157be XGE partial L3 / Melf's Minute Meteors
e160ab09171515a4f7c6a37e XGE partial L6 / Mental Prison
fe0d15e2d2a5e9445de12136 XGE partial L8 / Mighty Fortress
e561baac2130335e45dbceeb XGE partial L2 / Mind Spike
dd1514fd1bf3b85afaf08171 XGE partial Mold Earth
6b15c866fd12185a4097a81a XGE partial L5 / Negative Energy Flood
0ab52cb2b4c1bfd9c54069cd XGE partial L7 / Power Word Pain
5509d45adedbd63ad79ae770 XGE partial Primal Savagery
de7f29df4b760ed6620c9a16 XGE partial L6 / Primordial Ward
e40e77be2ffc1a2049c3d7d6 XGE partial L9 / Psychic Scream
6c97fa9b5e5b28f4958cf048 XGE partial L2 / Pyrotechnics
  873119721d15de547b76ffa5 XGE unsupported Fireworks
  5df71b1bd386c8bd7755c5b9 XGE unsupported Smoke
24452492a7ae0b04666f628c XGE partial L6 / Scatter
3f04ee0e8c9791d39a2236a4 XGE partial L2 / Shadow Blade
05ae6d20cb1fe22de9efe69a XGE partial L4 / Shadow of Moil
34ba4754ed3b77418d23bf06 XGE partial Shape Water
dfa2560e6869fe8f0f29fdc3 XGE partial L4 / Sickening Radiance
23341ad6dfb8b1c55ef90136 XGE partial L5 / Skill Empowerment
0eabab658432a79b2a5b5d74 XGE partial L2 / Skywrite
372ab42979d28441b66206d0 XGE partial L1 / Snare
1951ee8438a14f23c7be8064 XGE partial L2 / Snilloc's Snowball Swarm
df256768aa19b2247857024e XGE partial L6 / Soul Cage
  5619270f1382dcb084b992b3 XGE unsupported Steal Life
  59c1ce5984a3b77a1eff37b0 XGE unsupported Query Soul
  20c2276f9ef9bba90ce21fda XGE unsupported Borrow Experience
  ded5759ca0355393d6845993 XGE unsupported Eyes of the Dead
c290599e27d2d4c2f06b3a7c XGE partial L5 / Steel Wind Strike
5934fbeec476e8881278e9ce XGE partial L4 / Storm Sphere
16ba67744cd4d39f618034a1 XGE partial L4 / Summon Greater Demon
0332779c1e7fd54a7fb436a1 XGE partial L3 / Summon Lesser Demons
cd01bffe0e2c4b27486b4071 XGE partial L5 / Synaptic Static
42da721b6a14f0445b3b36a8 XGE partial L7 / Temple of the Gods
c94458415233bf085afb4a06 XGE partial L6 / Tenser's Transformation
567a48464e99894a86d4e227 XGE partial L3 / Thunder Step
1a5198af749e98ba1d9cf7cd XGE partial Thunderclap
122a25ac8447b3d8c74cd5b1 XGE partial L3 / Tidal Wave
99835f49e79e867d9d41317d XGE partial L3 / Tiny Servant
992c0f3c55c4a6f7527da955 XGE partial Toll the Dead
e8375c5426b58104754dbfd1 XGE partial L5 / Transmute Rock
  9660074e916601e5bff68369 XGE unsupported Transmute Rock to Mud
  2388bb49ba61aed31be99f5e XGE unsupported Transmute Mud to Rock
88890c2459e3d9c4a2efb6f4 XGE partial L4 / Vitriolic Sphere
8529d25f95b8e6c34f7bfaf3 XGE partial L5 / Wall of Light
25d9864ca89eb9949de590b9 XGE partial L3 / Wall of Sand
d9a72c1a472b8aff2ed22183 XGE partial L3 / Wall of Water
4a2524582d379600fa2eba05 XGE partial L2 / Warding Wind
f21a164327a787f033a7429d XGE partial L4 / Watery Sphere
27a0dd111b1c297edf79d46a XGE partial L7 / Whirlwind
bbb03ebc74a911d58dfcbf0c XGE partial Word of Radiance
31b7ae6629f59c36256b9a09 XGE partial L5 / Wrath of Nature
  31674e5a35f9d9ab07c0701a XGE unsupported Grasses and Undergrowth
  3db7dca7eeb611a8ab41c6ea XGE unsupported Trees
  7a4b4ac5329786ee515d2929 XGE unsupported Roots and Vines
  7820088be770a31ad9e2d9c4 XGE unsupported Rocks
08c97c2170b219ac928d27bc XGE partial L1 / Zephyr Strike
d33c5a3958dfce8515d3e8ee XPHB partial Acid Splash
b369d61c96116bb77136eb84 XPHB partial L2 / Aid
dcebc6c1a39a33c691b0a870 XPHB partial L1 / Alarm
  36ffa50bbf4ea3a412aa7652 XPHB unsupported Audible Alarm
  1f5e717896b62741de14dc0a XPHB unsupported Mental Alarm
5c6ad9b1660b477ec4a566bd XPHB partial L2 / Alter Self
  146bde1603c1124bc4d18dff XPHB unsupported Aquatic Adaptation
  aa890edbb77cf4f2db6791e9 XPHB unsupported Change Appearance
  1c78a66544a1d0e9c190e7b7 XPHB unsupported Natural Weapons
f5509528f0b936ad65887e30 XPHB partial L1 / Animal Friendship
a9b192a4163970b268951d73 XPHB partial L2 / Animal Messenger
48b2ac40e40d6e0e029c0182 XPHB partial L8 / Animal Shapes
06c3c2d3be5db272c12fd717 XPHB partial L3 / Animate Dead
0ec1a5665d88cf07ae093fa5 XPHB partial L5 / Animate Objects
f7897e32f066e197412b2f7b XPHB partial L5 / Antilife Shell
12cc832118be02bcdb5d8b13 XPHB partial L8 / Antimagic Field
c65bb927c0dd87a4de36a535 XPHB partial L8 / Antipathy/Sympathy
  0da35107a3eafe3368d968ac XPHB unsupported Antipathy
  cfa2c3b5f729b0e3feeadb80 XPHB unsupported Sympathy
  30b2efa987039d7075f88c23 XPHB unsupported Ending the Effect
a4e40c5600ca72508d3b0355 XPHB partial L4 / Arcane Eye
2c3352beb873f92b4145c8d8 XPHB partial L6 / Arcane Gate
8d97796574b4b731a644bcc9 XPHB partial L2 / Arcane Lock
7ce84f7a266078862200fb77 XPHB partial L2 / Arcane Vigor
389f26760e16e542dc5c5cd5 XPHB partial L1 / Armor of Agathys
d8432f672bf0c19993d0dc57 XPHB partial L1 / Arms of Hadar
4b1bf0ae592c866303484baf XPHB partial L9 / Astral Projection
2ec5d13da31c31020161679f XPHB partial L2 / Augury
638739090dc7992e9db5cc28 XPHB partial L4 / Aura of Life
d3ddfdf58da8b15ad792fd29 XPHB partial L4 / Aura of Purity
87c6212f56559449502de5b3 XPHB partial L3 / Aura of Vitality
1dac8fdb8347b9f6f28c88b3 XPHB partial L5 / Awaken
6d278a6f6bce5a38a789ae46 XPHB partial L1 / Bane
ebf2be65e2959cd9e40837fc XPHB partial L5 / Banishing Smite
2b02c4dc3a4a6c9170708708 XPHB partial L4 / Banishment
868c48c0664ab25537f792a1 XPHB partial L2 / Barkskin
6e20713d234b6697e80260f7 XPHB partial L3 / Beacon of Hope
ea9f65466038fa3bfc9f38ca XPHB partial L2 / Beast Sense
fce5085344c183e530e9d455 XPHB partial L8 / Befuddlement
90902df5e6e0f937c36760b3 XPHB partial L3 / Bestow Curse
f1ea79ddc07fd82d321e6069 XPHB partial L5 / Bigby's Hand
  bdb6c4ef860d506845233901 XPHB unsupported Clenched Fist
  283ebf9db56566f8d91fc9fb XPHB unsupported Forceful Hand
  ac0a161fa95ba00b530a452d XPHB unsupported Grasping Hand
  d77651c3591756c02e5139fe XPHB unsupported Interposing Hand
cdcd18af9824dd5eb815164a XPHB partial L6 / Blade Barrier
bbbb3860d37662207da85f98 XPHB partial Blade Ward
010d87b4a3326c460435c375 XPHB situational L1 / Bless
52af8175024e997f49423a0a XPHB partial L4 / Blight
399ebf935cabf8a77e648700 XPHB partial L3 / Blinding Smite
5583872824dd4ddbfecbf170 XPHB partial L2 / Blindness/Deafness
b6d20dd9f34173dc481c2aec XPHB partial L3 / Blink
25cb18c5e67a2a3d4bd51957 XPHB partial L2 / Blur
015995a9109d91068a6297b5 XPHB partial L1 / Burning Hands
48e67f01982371b36980f5dc XPHB partial L3 / Call Lightning
de613cbb09a380fee6d8a8ae XPHB partial L2 / Calm Emotions
7f53059cb6544793fb97e36f XPHB partial L6 / Chain Lightning
ad396ee1a924de64c85c24be XPHB partial L4 / Charm Monster
efb260d0a855208bae44e3f5 XPHB partial L1 / Charm Person
b6e74fd580e1e760f75800b8 XPHB partial Chill Touch
df4d7dddfb08bc21efa4e40f XPHB partial L1 / Chromatic Orb
61d7489c1ae888453e6e86d6 XPHB partial L6 / Circle of Death
b910a1a9afd59db91afe7df0 XPHB partial L5 / Circle of Power
393197d4d465e5787a1d4120 XPHB partial L3 / Clairvoyance
6c1092c8a723617f1be9935f XPHB partial L8 / Clone
f220ad0f8c10f913b3cf3b04 XPHB partial L2 / Cloud of Daggers
41ebd5d39a39ef6f3294c17d XPHB partial L5 / Cloudkill
2bf345904a027eaabdd17212 XPHB partial L1 / Color Spray
78a36fb9776f508d6ac30d43 XPHB partial L1 / Command
  37e2b38fbcfecdb32a8250cf XPHB unsupported Approach
  cb2e874d63b44e76116657ca XPHB unsupported Drop
  180b66d57ab037234ae159ad XPHB unsupported Flee
  a9567c84d2889f308a8ac2f6 XPHB unsupported Grovel
  41f25e1ef8f481f21dfdf95c XPHB unsupported Halt
3f5d26bbf55adc377cc6a161 XPHB partial L5 / Commune
b7ae224fc069016bf1937a3a XPHB partial L5 / Commune with Nature
a0eb2b3ac5ca3754a5daba9b XPHB partial L1 / Compelled Duel
46ab843f36a9dfd12fec2052 XPHB partial L1 / Comprehend Languages
4af2f29f0fe17a3aef987b8c XPHB partial L4 / Compulsion
2e17019a046901611cc11981 XPHB partial L5 / Cone of Cold
426cd6c2f0db571771186a7d XPHB partial L4 / Confusion
9235a2634775584ee2bce0b9 XPHB partial L3 / Conjure Animals
a35dcd25974515c40a2c21b3 XPHB partial L3 / Conjure Barrage
1d3cfa6f366e7d0b797ac5f3 XPHB partial L7 / Conjure Celestial
  f65a11d886f38a5142aa0a33 XPHB partial Healing Light
  ac159d47b02fccfcebda1375 XPHB unsupported Searing Light
01a26e80f9e848db8406d6c8 XPHB partial L5 / Conjure Elemental
b4428327c65f4884bd9dfc80 XPHB partial L6 / Conjure Fey
4c892f88fd3a80b65e720784 XPHB partial L4 / Conjure Minor Elementals
8e1fdcabfa3ed46967af412f XPHB partial L5 / Conjure Volley
700f1e2c5fd50def3c1eb04c XPHB partial L4 / Conjure Woodland Beings
91cdf455b8d50bb7006b9a43 XPHB partial L5 / Contact Other Plane
50eadcb394c565a746ddb979 XPHB partial L5 / Contagion
bb717496a73d1ac7c5a504f4 XPHB partial L6 / Contingency
8db0cbc6134aabcdaa1d0d4b XPHB partial L2 / Continual Flame
20d71f677ecd0470e2e5a42c XPHB partial L4 / Control Water
  d74ac0dbfdc1b9b97cdfe3d7 XPHB unsupported Flood
  b0a2946f0ecfac1fa909048f XPHB unsupported Part Water
  b917653f641632aca8586dee XPHB unsupported Redirect Flow
  02ab49ac05bcca75c3e7f1c4 XPHB unsupported Whirlpool
b1b628298d0a52a4f1cacf8e XPHB partial L8 / Control Weather
972d498fcb7d613c286bbd8b XPHB partial L2 / Cordon of Arrows
3c1bafd2c7e11e8793fee572 XPHB partial L3 / Counterspell
756cb34bb6a701ee79eab178 XPHB partial L3 / Create Food and Water
c863f89e3cbe47392c22898f XPHB partial L1 / Create or Destroy Water
  eff02ac8cfd2b525dcaf9b5d XPHB unsupported Create Water
  97bd74edec3e9cc19cc5361c XPHB unsupported Destroy Water
b3de6f8ff3964dc692715c5f XPHB partial L6 / Create Undead
08f90219dae289a3e01e921f XPHB partial L5 / Creation
36a2c532dbfbac2c1048b819 XPHB partial L2 / Crown of Madness
ff8f03c20987c3fc29169167 XPHB partial L3 / Crusader's Mantle
614512d2a7ff3eab1d619d3a XPHB partial L1 / Cure Wounds
1be321177220453e673300ce XPHB partial Dancing Lights
12289940f641a3e8a296f6a2 XPHB partial L2 / Darkness
6dd314b47720b2a1b01f9c1c XPHB partial L2 / Darkvision
5aa07210abbc50dd63fda90c XPHB partial L3 / Daylight
0d184c6b57fd40bedafa640e XPHB partial L4 / Death Ward
a7e17857da1b9002f6bdf001 XPHB partial L7 / Delayed Blast Fireball
a21d8dd70b7ef2affa424ff1 XPHB partial L8 / Demiplane
873387e29b3e169153752d60 XPHB partial L5 / Destructive Wave
3da2db9ba430f2eb110d3921 XPHB partial L1 / Detect Evil and Good
e69a7781735954113c0801a5 XPHB partial L1 / Detect Magic
0f4a5adc5a268742f20e3196 XPHB partial L1 / Detect Poison and Disease
15daedbbe958a7b1455c1ef2 XPHB partial L2 / Detect Thoughts
  2211830f84550625bcd06749 XPHB unsupported Sense Thoughts
  c536af76f2e177d5f44056ea XPHB unsupported Read Thoughts
762c3ced9af9f0de2052208c XPHB partial L4 / Dimension Door
e252e2a642df0562ba9f0b53 XPHB partial L1 / Disguise Self
3656995e595e59c2491e0eb8 XPHB partial L6 / Disintegrate
83276e0db23142a9569ad1b5 XPHB partial L5 / Dispel Evil and Good
  7f2276102f099b747ba76aa1 XPHB unsupported Break Enchantment
  4f415d0bed222e1dbb8decad XPHB unsupported Dismissal
29a7462b6db25ef53c6dbb5c XPHB partial L3 / Dispel Magic
a2e3fb88605ca26c803d159f XPHB partial L1 / Dissonant Whispers
ede0fa6008dca9ee3faf8e91 XPHB partial L4 / Divination
08bc789086531cce21b5ec89 XPHB partial L1 / Divine Favor
7973b9acce9b418370cf4a5e XPHB partial L1 / Divine Smite
24e650ff7e950089a58893e6 XPHB partial L7 / Divine Word
875d61daf0c6d0201e25dd29 XPHB partial L4 / Dominate Beast
e667928e8305f6ae207cf86a XPHB partial L8 / Dominate Monster
f0f32a009fcd19550f4ee4e1 XPHB partial L5 / Dominate Person
ccdb1e9bd8bc2f2aab531568 XPHB partial L2 / Dragon's Breath
950f5d543622a43cca4db4b2 XPHB partial L6 / Drawmij's Instant Summons
bde288a54d0a9ebab9563b0a XPHB partial L5 / Dream
6447bc8f247f9160afedda04 XPHB partial Druidcraft
  decb263020dbdcd0e7885ffc XPHB unsupported Weather Sensor
  b46a30f37208a3fa199fea73 XPHB unsupported Bloom
  28e0302973605c48b6a7c171 XPHB unsupported Sensory Effect
  2910001d6e330c99eec9fc88 XPHB unsupported Fire Play
7afe280b47352022c1e0f2ab XPHB partial L8 / Earthquake
  05c3a6834fd2f172b15b9666 XPHB unsupported Fissures
  627b7e922797bcf5210d60a9 XPHB unsupported Structures
5204020b666a40f1e83ead32 XPHB partial Eldritch Blast
41d61b8e2f0e5a240edfb666 XPHB partial L3 / Elemental Weapon
6bdba9c8cec4b4e8b103847e XPHB partial Elementalism
  039a90ea46eb24124c3661a9 XPHB unsupported Beckon Air
  765ae01e87e0fea19fd10f9b XPHB unsupported Beckon Earth
  02112d161d1465ae22de0567 XPHB unsupported Beckon Fire
  ad6eea307ef3151cba6965f5 XPHB unsupported Beckon Water
  874c46e849f6a2f273d354e4 XPHB unsupported Sculpt Element
6e5ea9990ed9cbf92a54e7c9 XPHB situational L2 / Enhance Ability
10dce76a79ed752c8c9e2873 XPHB partial L2 / Enlarge/Reduce
  6b4289c0b60a0ba43cb771cd XPHB unsupported Enlarge
  b0d85f9032c7b0339a93d7ee XPHB unsupported Reduce
44935b56dafe6d5a06ec9a8a XPHB partial L1 / Ensnaring Strike
d053e3a6da64546ca29dc4ac XPHB partial L1 / Entangle
e6f60ab0002cc25953f31aa4 XPHB partial L2 / Enthrall
1a9649b92fb9127400d9691e XPHB partial L7 / Etherealness
8c61535df277c47d757abe10 XPHB partial L4 / Evard's Black Tentacles
fa29d017436ef2d0036abbda XPHB partial L1 / Expeditious Retreat
2aac13a73b4986a2abe576dd XPHB partial L6 / Eyebite
  48a6976e4d54a1e950b943a0 XPHB unsupported Asleep
  46cddf21b4105339cc1ce53e XPHB unsupported Panicked
  3e9c271a7ddae293e376363f XPHB unsupported Sickened
8a9e68b21fe8c5b609bc5087 XPHB partial L4 / Fabricate
2b506e2e06bb2a834702d9a3 XPHB partial L1 / Faerie Fire
cdc35db74371f08c57aedd8e XPHB partial L1 / False Life
023f752201c3168b4da846c6 XPHB partial L3 / Fear
f8efdd7551ce7e253ea96da6 XPHB partial L1 / Feather Fall
cf98ee66c19bc3c2d64a3f87 XPHB partial L3 / Feign Death
ddb76e698a1636c1fbc050c1 XPHB partial L1 / Find Familiar
  30645fa888b4c05b8335ba6a XPHB unsupported Telepathic Connection
  d03bbb6932467b880e6dae72 XPHB unsupported Combat
  f8e8c9216c6bb885095a597c XPHB unsupported Disappearance of the Familiar
  3c0b2597c202e2bfac2ea0ef XPHB unsupported One Familiar Only
6234448bee7aeb6c43272497 XPHB partial L2 / Find Steed
  1bc7a9c77baed8c28dc7d9dc XPHB unsupported Combat
  7c828b8c23f8dc9e95a83aa8 XPHB unsupported Disappearance of the Steed
011e2767ddd1d3f7dff1337a XPHB partial L6 / Find the Path
a1a5192ae0236843890726d8 XPHB partial L2 / Find Traps
2d2f8557332aaed957cbf8cc XPHB partial L7 / Finger of Death
4e83f62f81252a0fd0bb07d5 XPHB partial Fire Bolt
a518e43bcf3167898bb865db XPHB partial L4 / Fire Shield
b743cbf773f37cf6222a8a4a XPHB partial L7 / Fire Storm
8541360504e847d343db2111 XPHB partial L3 / Fireball
ead70d46ddef22a039540da5 XPHB partial L2 / Flame Blade
50a92b97f7834b5c8e1a2a69 XPHB partial L5 / Flame Strike
7bfe3dc60bf3eb6b5418b1fd XPHB partial L2 / Flaming Sphere
38eb34483b44dd4670adb0fe XPHB partial L6 / Flesh to Stone
583ecefc6de0f9fff08bdb9e XPHB partial L3 / Fly
a925966e628498218151ff52 XPHB partial L1 / Fog Cloud
39cbab0eecb6a2bfc93ccce6 XPHB partial L6 / Forbiddance
0514776e7ae2015d0db71068 XPHB partial L7 / Forcecage
57d45ccd110914ca8c0a9ebe XPHB partial L9 / Foresight
6b13f16af1e3008ce51e8d71 XPHB partial L4 / Fount of Moonlight
28129f1ef72c485f9df90f16 XPHB partial L4 / Freedom of Movement
c40d9e20e5784fc6ac127b58 XPHB partial Friends
557643fec2c2e8c0ad57017e XPHB partial L3 / Gaseous Form
15bde9a43cc245d32abe3e4f XPHB partial L9 / Gate
33f162e49b0f55b9cb203145 XPHB partial L5 / Geas
9404fc7c48bd534f5f4424f2 XPHB partial L2 / Gentle Repose
6427de9cfc62b72b19a650bd XPHB partial L4 / Giant Insect
c3dd3274ea6218eb4ba76039 XPHB partial L8 / Glibness
f31c7fef2399234609156d95 XPHB partial L6 / Globe of Invulnerability
f1e7933a3cdcdee5ad1afff8 XPHB partial L3 / Glyph of Warding
  e9a6cc35ecfbc46798bb64e7 XPHB unsupported Set the Trigger
  a816e6e08324974be60f2637 XPHB unsupported Explosive Rune
  ce735f8ab861b9976d93c298 XPHB unsupported Spell Glyph
fe08629bc4925e7c90448b9c XPHB partial L1 / Goodberry
d9b08696055a5ad501b7a29e XPHB partial L4 / Grasping Vine
963776b2e6b04b762c4f4df3 XPHB partial L1 / Grease
459cac099cd4c2d4d052f8c0 XPHB partial L4 / Greater Invisibility
0901db62fd888e1686ef05df XPHB partial L5 / Greater Restoration
c7ae6161e89485f824db05da XPHB partial L4 / Guardian of Faith
8c13064295bb77babc8a07cf XPHB partial L6 / Guards and Wards
  fbc8711ef67a6926c8afef45 XPHB unsupported Corridors
  68ac518075e3cd3f4d6fd52e XPHB unsupported Doors
  825eb04b357805759eba9976 XPHB unsupported Stairs
  71e8e85c440d1fce6851af0e XPHB unsupported Other Spell Effect
f137188cc406469c8c4517fe XPHB situational Guidance
781323b7f680a4ccdf4f548d XPHB partial L1 / Guiding Bolt
e8029e02a5c899b6ac47fdc8 XPHB partial L2 / Gust of Wind
e3a55b96b5611dc821b6e9eb XPHB partial L1 / Hail of Thorns
4a007c2d8f5537c09c58fc56 XPHB partial L5 / Hallow
  0892d61ef91285f99edb122b XPHB unsupported Hallowed Ward
  5f02c3fe1017181cc2f8fd4c XPHB unsupported Extra Effect
  2cdaf6ac165bffe54b11257e XPHB unsupported Courage
  f34ee9257e0128653c95e823 XPHB unsupported Darkness
  6d8b1bcd68eef40c4742346f XPHB unsupported Daylight
  559eef0621d20d0749cf1101 XPHB unsupported Peaceful Rest
  ca020327c630123590911298 XPHB unsupported Extradimensional Interference
  e0801e822339942e80e23744 XPHB unsupported Fear
  5839baac1fada46c763a326e XPHB situational Resistance
  63fa6441f25ede6b0883b912 XPHB unsupported Silence
  e6383baa734a82dcb7740926 XPHB unsupported Tongues
  05d58562f449a9c8cb9e44d7 XPHB unsupported Vulnerability
f4008ad22ccffbb1249b5774 XPHB partial L4 / Hallucinatory Terrain
51dccbebaad2d33513dc99be XPHB partial L6 / Harm
c0fd153fb8152e9b54ec5e06 XPHB situational L3 / Haste
c2d8efb023b44b495f131ae9 XPHB partial L6 / Heal
4a97c2c1809f1fbd073415d6 XPHB partial L1 / Healing Word
a28eafe22e00cf9c2e441420 XPHB partial L2 / Heat Metal
f342642eadc749bde2d16f04 XPHB partial L1 / Hellish Rebuke
ecd546eff62a7fddd72bbd36 XPHB partial L6 / Heroes' Feast
ba7fd3db0b54dbd590b98073 XPHB situational L1 / Heroism
578a1a1dc61b8a73a31b0f37 XPHB partial L1 / Hex
056812e6b65447a999b26443 XPHB partial L5 / Hold Monster
c4be3487e830c5ff88d0d68e XPHB partial L2 / Hold Person
acb1fa07fb447c66436462a5 XPHB partial L8 / Holy Aura
24d57e2011ece2271ea7fbf3 XPHB partial L3 / Hunger of Hadar
8d11a3d6f3acdb9447d40b15 XPHB situational L1 / Hunter's Mark
b3ac6c7d376d10250248ba0e XPHB partial L3 / Hypnotic Pattern
a23759d2d16362c57de6e3ad XPHB partial L1 / Ice Knife
43c683559edb79b01c40171d XPHB partial L4 / Ice Storm
2b50d98173d3ff1777eab25e XPHB partial L1 / Identify
e5f36670313f349e63c9f4e1 XPHB partial L1 / Illusory Script
7b9c25e8269da4550987b213 XPHB partial L9 / Imprisonment
  fe96fd52ac340b1380e1868e XPHB unsupported Burial
  37bf74b424fa73297da9f015 XPHB unsupported Chaining
  4826c6eca27273a9ec61de2f XPHB unsupported Hedged Prison
  a56d95eab9ba64d367f1f026 XPHB unsupported Minimus Containment
  c561e7baeed88db860b4735d XPHB unsupported Slumber
  8231d59ecf4a16cc6920eacb XPHB unsupported Ending the Spell
1bdc067d471ee14ac6312f2b XPHB partial L8 / Incendiary Cloud
fd6e0dc6436a77d1ee720d02 XPHB partial L1 / Inflict Wounds
0e2c524006a768d67ca46c38 XPHB partial L5 / Insect Plague
314b282f0daa93645c3aea76 XPHB partial L2 / Invisibility
933b928100e878352acadb3a XPHB partial L5 / Jallarzi's Storm of Radiance
2d4fe3f6945d7de936460520 XPHB partial L1 / Jump
6237abb0d21b14d33c4285ec XPHB partial L2 / Knock
c35f85245e4bcbd0554d0ed2 XPHB partial L5 / Legend Lore
8d8e7c30a5561c81878ac176 XPHB partial L4 / Leomund's Secret Chest
b742590434a5cb18fa22775c XPHB partial L3 / Leomund's Tiny Hut
325dfe75b4e458468fd7bb65 XPHB partial L2 / Lesser Restoration
ec1888edbf7e8bb89b687599 XPHB partial L2 / Levitate
fd3a0bf352e765f2019839cd XPHB partial Light
4c8e9d795d1a472fb9bc06ac XPHB partial L3 / Lightning Arrow
cb13d4e1b0d2feb9d6548d00 XPHB partial L3 / Lightning Bolt
c5473c25fa66cbf30b137f2f XPHB partial L2 / Locate Animals or Plants
9cefd69aa203fe15048c7e35 XPHB partial L4 / Locate Creature
7f024dd10d250d1ee3f582ca XPHB partial L2 / Locate Object
219180208e469aa976c2451f XPHB situational L1 / Longstrider
5e13d1584192689a4ebca4ca XPHB situational L1 / Mage Armor
5b2ab3b77e4f137266fd0f0a XPHB partial Mage Hand
32ffe252da4a4847b16157bd XPHB partial L3 / Magic Circle
8482fe46882f3bcc977cd531 XPHB partial L6 / Magic Jar
a5220755dfb0d2566c777979 XPHB partial L1 / Magic Missile
4e6ac1b5b66a132035079b82 XPHB partial L2 / Magic Mouth
5bca8405abeafafee9d71c17 XPHB partial L2 / Magic Weapon
192d03a21cfe6ed0a506ab51 XPHB partial L3 / Major Image
2b1c0458464d50591dc102c2 XPHB partial L5 / Mass Cure Wounds
417f5d6d0aae2479b13be638 XPHB partial L9 / Mass Heal
1b587696ebf2f0df73bf4a54 XPHB partial L3 / Mass Healing Word
68a23c91d9cd9d0441a18e93 XPHB partial L6 / Mass Suggestion
a9e63e64be4574975a7963c0 XPHB partial L8 / Maze
6065aca06f2372b45055c7ea XPHB partial L3 / Meld into Stone
351e1482180012abb8b8ec4b XPHB partial L2 / Melf's Acid Arrow
452106fa7458814853d64da3 XPHB partial Mending
08ca41f395bf0382af61e556 XPHB partial Message
681849de030af9ccf95aedc4 XPHB partial L9 / Meteor Swarm
ef0a7cb470e11321ee25d69b XPHB partial L8 / Mind Blank
ece3fe9106882395405c9d4c XPHB partial Mind Sliver
d5e6d1054eacedb99e45cb40 XPHB partial L2 / Mind Spike
d33dc11a445a67033b07d493 XPHB partial Minor Illusion
  84712fd3ca628da7502cad8d XPHB unsupported Sound
  b8166f50cadc9b51edca1971 XPHB unsupported Image
a19495f054800982c2560ad2 XPHB partial L7 / Mirage Arcane
836a9b61f796f6bb9d998257 XPHB partial L2 / Mirror Image
9f01fbb046e100dcecd93da3 XPHB partial L5 / Mislead
253c04148349779e5dfbd099 XPHB partial L2 / Misty Step
4a90dedb6b14f2832ec8469b XPHB partial L5 / Modify Memory
433363910111916696e3f9a8 XPHB partial L2 / Moonbeam
46495d9ed16b4a2b3a88d720 XPHB partial L4 / Mordenkainen's Faithful Hound
a6a1b1477a1ade6677933f9e XPHB partial L7 / Mordenkainen's Magnificent Mansion
f06b9bd9a714b18c4dbb0f6e XPHB partial L4 / Mordenkainen's Private Sanctum
eb3dc78cec84793c22e2bbeb XPHB partial L7 / Mordenkainen's Sword
f7b32cf7d4b89c4bfaaa7100 XPHB partial L6 / Move Earth
6172ededa31ebd2ee9c4e539 XPHB partial L3 / Nondetection
d0aa7414242d0625a8024574 XPHB partial L2 / Nystul's Magic Aura
  af55db419e6d9730799b516b XPHB unsupported Mask (Creature)
  1f3b9bd0cd67850a2eb217cc XPHB unsupported False Aura (Object)
9a5a4f54e911ddab4d75f3f7 XPHB partial L6 / Otiluke's Freezing Sphere
27dc4e6e6b886f1d47961d5d XPHB partial L4 / Otiluke's Resilient Sphere
89e51c52259485efff834dcf XPHB partial L6 / Otto's Irresistible Dance
46b54e789088cfa6ad1181a3 XPHB partial L2 / Pass without Trace
840be081248b26beaae21e74 XPHB partial L5 / Passwall
3d607d9492d8daab56ef6743 XPHB partial L2 / Phantasmal Force
9f209754dabf5577f7c6f11c XPHB partial L4 / Phantasmal Killer
6470482253d1e1d6394ede62 XPHB partial L3 / Phantom Steed
c71c7cf6f0c31f332c3112cc XPHB partial L6 / Planar Ally
c00709ec70c61d19890d02cb XPHB partial L5 / Planar Binding
3027dc5131cdeafb24869dd3 XPHB partial L7 / Plane Shift
6330ec592d32a6d753480fc8 XPHB partial L3 / Plant Growth
  07470d719c377307b3412838 XPHB unsupported Overgrowth
  7d91380e509f153da6c83183 XPHB unsupported Enrichment
bdf78638fd4217efe472cddc XPHB partial Poison Spray
62d541b20cc8664785456bf5 XPHB partial L4 / Polymorph
4a332b3b971992b0c10c2a8d XPHB partial L7 / Power Word Fortify
aae71a4597f400776e17e095 XPHB partial L9 / Power Word Heal
9e691725ec1d479478de22ca XPHB partial L9 / Power Word Kill
dd6802309db091122a99d5eb XPHB partial L8 / Power Word Stun
eb5a44704e1a7e623df2a3a9 XPHB partial L2 / Prayer of Healing
3c006719400b072f6c3dc3c3 XPHB partial Prestidigitation
  609c3558df06934fcdd2fe5f XPHB unsupported Sensory Effect
  cf3b1d693c83e18fdbec550d XPHB unsupported Fire Play
  bb579c38ad32885b12ddf2dd XPHB unsupported Clean or Soil
  3c4656d9fedc50b6bd457f2b XPHB unsupported Minor Sensation
  63127ddbe3d89316e038c1d5 XPHB unsupported Magic Mark
  4db815f18cd635f7cd2e46af XPHB unsupported Minor Creation
9219d8ba76531a7aabc7583d XPHB partial L7 / Prismatic Spray
4f6d6551d1bf1ae86b0d268c XPHB partial L9 / Prismatic Wall
3acbc46c29e058f701608047 XPHB partial Produce Flame
227120bd72e0507fd69145ff XPHB partial L6 / Programmed Illusion
5ac227f088dede2be6d7d058 XPHB partial L7 / Project Image
a7ab3a33158574522035295e XPHB situational L3 / Protection from Energy
2f19027bd7f5efa55bf1ca09 XPHB partial L1 / Protection from Evil and Good
0bd4e0a0a8e92e05e54f9d3b XPHB partial L2 / Protection from Poison
513282070f045e419d7a5b65 XPHB partial L1 / Purify Food and Drink
4a6b9db1c496539f69bfec22 XPHB partial L5 / Raise Dead
a579c87c5adf7fa55b5e1905 XPHB partial L5 / Rary's Telepathic Bond
e252a89ece5cb02f5fbe6785 XPHB partial L2 / Ray of Enfeeblement
19af5a17436df7591e31d0e4 XPHB partial Ray of Frost
ea0cb01da7485f1ab174c005 XPHB partial L1 / Ray of Sickness
b9322f0d1f67d91f0d4ca0af XPHB partial L7 / Regenerate
dd1006c481cea7292f14ebff XPHB partial L5 / Reincarnate
6dbd03a31126982f684593f3 XPHB partial L3 / Remove Curse
56ce1c334472a6885386d785 XPHB situational Resistance
556197da84a7bc46eaac4ac7 XPHB partial L7 / Resurrection
68a040f829d52eba5358ac85 XPHB partial L7 / Reverse Gravity
16002c86b83cbc40cce38322 XPHB partial L3 / Revivify
70746d676ce4312ea9a1b82d XPHB partial L2 / Rope Trick
5908c98ceaddbd3fbed9a601 XPHB partial Sacred Flame
eb41242704d9dd6ed5e0c210 XPHB partial L1 / Sanctuary
57bf6033d4890c873b9ff878 XPHB partial L2 / Scorching Ray
d8247e62ff84f6178a929187 XPHB partial L5 / Scrying
b93a9f166866887aa9daf55b XPHB partial L1 / Searing Smite
a03378057bffde1a644604da XPHB partial L2 / See Invisibility
6bd5884b1b2e5fe4116106f9 XPHB partial L5 / Seeming
b45673d355273e1952c46a60 XPHB partial L3 / Sending
05fb034ee28c1cee122799bb XPHB partial L7 / Sequester
a0d0a8395d8944aa2c535dea XPHB partial L9 / Shapechange
99f8185aaa33b923518acb5c XPHB partial L2 / Shatter
e6d0e609c1c477db882cdd34 XPHB partial L1 / Shield
137467dae22c6e31cd63d1eb XPHB situational L1 / Shield of Faith
422db29757893999bbd1039d XPHB partial Shillelagh
42d639f380db2ccefb62885f XPHB partial L2 / Shining Smite
e01c31bba260bf762ed202e9 XPHB partial Shocking Grasp
71519d1169e9f00a171dbfa9 XPHB partial L2 / Silence
e3fb22ed82a562df2499e0dc XPHB partial L1 / Silent Image
178c4e64bef7d4cc4439d798 XPHB partial L7 / Simulacrum
557cc08e9035790a6d65b2a3 XPHB partial L1 / Sleep
3f1ea02ce9700ee538386b5e XPHB partial L3 / Sleet Storm
a7bed523aa34c8721b7bb30f XPHB partial L3 / Slow
2986af23b5e284c37d98cc48 XPHB partial Sorcerous Burst
b17bc05a084dfd0f3aa54ad7 XPHB partial Spare the Dying
bd0f7d1a10198d2813608e8f XPHB partial L1 / Speak with Animals
d100782174f615b658c31472 XPHB partial L3 / Speak with Dead
ae812631bfac97d2ebf33e2a XPHB partial L3 / Speak with Plants
6ecfb71e69c3c7c0bce61d74 XPHB partial L2 / Spider Climb
f6169b21b275c1d810bf2526 XPHB partial L2 / Spike Growth
6708ca66549bf6c5d413824f XPHB partial L3 / Spirit Guardians
b3c375c4ca08842f226b4b42 XPHB partial L2 / Spiritual Weapon
883e088556d6b2bd87ce5170 XPHB partial L4 / Staggering Smite
761dbe551d5e228a2ccd1d02 XPHB partial Starry Wisp
a792b19256f7e903326b3011 XPHB partial L5 / Steel Wind Strike
b62e71557cc2fb50db16f4ca XPHB partial L3 / Stinking Cloud
1d5e35d505881c26d24bd8aa XPHB partial L4 / Stone Shape
c2476905136851440193a082 XPHB partial L4 / Stoneskin
ea85fb219158ab83d10e421d XPHB partial L9 / Storm of Vengeance
  4202f643ab9f740ab4f5ea72 XPHB unsupported Turn 2
  0a69b2746bfbed2a54640921 XPHB unsupported Turn 3
  b05f19dbc5c726fe5f9a1075 XPHB unsupported Turn 4
  6bb49b4134272c0f7dcd2007 XPHB unsupported Turns 5-10
bc43da96bd5dc4e253d6fcfc XPHB partial L2 / Suggestion
119cb71e0a229811f2404ba2 XPHB partial L4 / Summon Aberration
df374d68dd8d9c4aed122b4e XPHB partial L2 / Summon Beast
e22d2f33980b931b1828d728 XPHB partial L5 / Summon Celestial
2bc83a31b0fec5219b4ece7b XPHB partial L4 / Summon Construct
30d41a40634f335332702a53 XPHB partial L5 / Summon Dragon
b645e702d503288f0b2cfeb0 XPHB partial L4 / Summon Elemental
9bbcb309c1f7f869463f1634 XPHB partial L3 / Summon Fey
eda87789e2ae9837488ff178 XPHB partial L6 / Summon Fiend
0812a68f0f33e4ee4f4b779b XPHB partial L3 / Summon Undead
f88e64e53564a5767c127198 XPHB partial L6 / Sunbeam
8d29813abd834fa19203a41a XPHB partial L8 / Sunburst
c5a5a27d481cc90227308083 XPHB partial L5 / Swift Quiver
479380e63830223c034cbd1c XPHB partial L7 / Symbol
  603382cd29f5ebe62353f309 XPHB unsupported Set the Trigger
  117e9af8a4379376cc24c432 XPHB unsupported Death
  6330a6d4b1eed5b54b3e2e14 XPHB unsupported Discord
  55ab6cc32358f1ae18f167c3 XPHB unsupported Fear
  fea1c176eb00ba8dd0e5277f XPHB unsupported Pain
  520c4786a6938aeabcea66c5 XPHB unsupported Sleep
  a037cc80c942b8e9a8a26246 XPHB unsupported Stunning
f4b2aa4c61655c23ccb1cea6 XPHB partial L5 / Synaptic Static
259e63c5dffed9a858c5f0fa XPHB partial L6 / Tasha's Bubbling Cauldron
5278a51a31234b57fbe1c426 XPHB partial L1 / Tasha's Hideous Laughter
718cabc77a6bcda034101287 XPHB partial L5 / Telekinesis
  d6a7002b3ff9ad8148ddf559 XPHB unsupported Creature
  775c14b78a767bc823a81436 XPHB unsupported Object
05b4e3ff1d92ace21ada69b3 XPHB partial L8 / Telepathy
6e59ae6cdc2d34db2bcbbad9 XPHB partial L7 / Teleport
  835982bfc5db26d6ff587559 XPHB unsupported Familiarity
  fd3855a5995f89bebc8f017b XPHB unsupported Mishap
  67a635b96ebb068ae022a54f XPHB unsupported Similar Area
  c59f8dc2fd5927585f78ce2c XPHB unsupported Off Target
  a66b4986e6895ace145542cb XPHB unsupported On Target
4d767c092c5ff2a018a8c99b XPHB partial L5 / Teleportation Circle
1a8bdaf8907a401b6928593e XPHB partial L1 / Tenser's Floating Disk
be741ec0d6ffd85076697876 XPHB partial Thaumaturgy
  1503a0e803c49bd3db333a52 XPHB unsupported Altered Eyes
  192958df9ab12fe40364351c XPHB unsupported Booming Voice
  752c14ff61c669a5a3d46670 XPHB unsupported Fire Play
  aef514dd04ff2f00de516928 XPHB unsupported Invisible Hand
  2f33cff8fdabfb865115d84b XPHB unsupported Phantom Sound
  017ec223b93bb9845f86609d XPHB unsupported Tremors
3bd199745ee97b74e1e4c421 XPHB partial Thorn Whip
e15c832a5368a25fbd14e2d8 XPHB partial Thunderclap
7c2f25939e9064a2aa6c7301 XPHB partial L1 / Thunderous Smite
fd297705e0a7a81640de4db4 XPHB partial L1 / Thunderwave
823d241807095d9c170cb838 XPHB partial L9 / Time Stop
c3df759310428a544efc788e XPHB partial Toll the Dead
2c5287d8595b7bf3435d364b XPHB partial L3 / Tongues
5bbb5227495abd4eb7cb1dac XPHB partial L6 / Transport via Plants
78ed8c41b21d78b57e1bd188 XPHB partial L5 / Tree Stride
35293556c66632383655b2d6 XPHB partial L9 / True Polymorph
  88a9855dfb63bccd9deaee56 XPHB unsupported Creature into Creature
  924e6431f299f35909ba2196 XPHB unsupported Object into Creature
  f97cfbb1b6f0718fd4a1d867 XPHB unsupported Creature into Object
117fe521add60b9d2e8ebbef XPHB partial L9 / True Resurrection
ab73ec34e2fe77965ac77a35 XPHB partial L6 / True Seeing
511b5a7c875afed1abfb7e6f XPHB partial True Strike
009d9aa6a87874d2fc09d8a6 XPHB partial L8 / Tsunami
0832153138ab728cbad59097 XPHB partial L1 / Unseen Servant
c0f0fc7ca3ba541d1ae8844a XPHB partial L3 / Vampiric Touch
2fd238c80598853ef42296d2 XPHB partial Vicious Mockery
d38658df0ea402c58a30275e XPHB partial L4 / Vitriolic Sphere
351de80b620f0a2aa6bdcb0d XPHB partial L4 / Wall of Fire
1c66507008e7af526adb5a81 XPHB partial L5 / Wall of Force
82288508101446b1c4003abb XPHB partial L6 / Wall of Ice
9d6fc6118864c01726f37196 XPHB partial L5 / Wall of Stone
b54a342fac1e30775fde51b0 XPHB partial L6 / Wall of Thorns
5012d392b08bf555e9035813 XPHB partial L2 / Warding Bond
8cd6cf663ccedcd32afc3abf XPHB partial L3 / Water Breathing
2fc9fbc46536e749bd553213 XPHB partial L3 / Water Walk
966696ef8b24b55c990f2f67 XPHB partial L2 / Web
018f895d5d2d2a703f5eff36 XPHB partial L9 / Weird
146ed9bee1c534cf29705669 XPHB partial L6 / Wind Walk
edaa4a2a8cd26e37c667a923 XPHB partial L3 / Wind Wall
9ed25146a388ceedc88b761b XPHB partial L9 / Wish
  5b8b81d98f948e53d146ae5a XPHB unsupported Object Creation
  3100e19f44096373fc72a8d6 XPHB unsupported Instant Health
  bb70a4aceb901d9dea9f3405 XPHB situational Resistance
  ef66c21b87dfaf0e2ddf9c08 XPHB unsupported Spell Immunity
  00e7366633b75b1fe8cd042f XPHB unsupported Sudden Learning
  b8cb57e1c6c56f455e79038c XPHB unsupported Roll Redo
  5164932471321b95d2cb7b4a XPHB unsupported Reshape Reality
204b35cde4e45ea209fcdbb0 XPHB partial L1 / Witch Bolt
3e2da72f097d303afff5a736 XPHB partial Word of Radiance
c30ecdc980e2a61d97fbf26a XPHB partial L6 / Word of Recall
ba4478417b0b150c0bb88955 XPHB partial L1 / Wrathful Smite
053c3be26c2d1aedab498828 XPHB partial L5 / Yolande's Regal Presence
24a0ed9e8e12b54acbe57647 XPHB partial L2 / Zone of Truth
~~~~
