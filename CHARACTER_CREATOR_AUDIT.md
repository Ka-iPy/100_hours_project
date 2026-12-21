# Character creator completion audit

20 December 2026 · Working tree based on `deb5fa8` · Node 26.7.0 · Chromium 152

**Protect older saves first.** In a controlled recovery test, submitting previewed choices on 81 synthetic sheets missing their creator record removed leveled spells from 50 and reduced ability scores on 26. Eighteen sheets lost both. Separately, five tested subclass transitions rejected both keeping and removing overlapping spells. New characters can also show “All choices complete” while missing required choices, equipment or derived stats.

This review includes the in-progress creator, story-table and sheet changes present in the checkout. Expected grants below come from the local catalog descriptions and the project's own rules. The audit scripts leave live characters and accounts alone. No gameplay fixes or data migrations are included.

## Repair order

| Priority | Player impact | First acceptance check |
|---|---|---|
| 0 | [Older saves can lose grants](#0-legacy-draft-recovery-can-lose-data) | Preserve the original book, feats, ability increases and HP through a same-level rebuild or block the write with an exact list of unresolved inputs. |
| 1 | [Leveling can erase earlier choices](#saved-choices-disappear-when-the-class-level-changes) | Advance a PHB Bard 10 to 11. Keep both Magical Secrets picks and preserve the choices when saved as a draft. |
| 1 | [A subclass conflicts with spells already known](#spell-grants-overlap-with-an-existing-book) | Advance an already complete Wizard who knows Minor Illusion into School of Illusion. Resolve the overlapping grant and save exactly once. |
| 1 | [Finished characters lack required choices or grants](#2-the-completion-counter-misses-required-work) | A fresh PHB Ranger must account for enemy, associated language where applicable, and terrain before claiming completion. Show a specific manual ruling when a choice has no supported picker. |
| 1 | [An origin applies both old and replacement traits](#heritage-replacements-and-languages) | A Winged Tiefling gets wings and no Infernal Legacy book. Test all 11 replacements and keep the original spells on the standard heritage. |
| 1 | [Players cannot finish a saved equipment package](#4-drafts-inventory-and-campaign-changes) | Finish Carouser package A after saving a draft. Offer the matching gaming set for each specific proficiency. |
| 1 | [Starting and advanced characters get different equipment](#4-drafts-inventory-and-campaign-changes) | A Rogue advancing to Assassin receives the same two new kits as a freshly built Assassin. Reopening or updating again adds nothing. |
| 1 | [AC, initiative, movement and training are wrong](#3-numbers-that-disagree-with-the-catalog) | Verify the species and feat cases below in preview, saved JSON, sheet and export, including a gear change. |
| 2 | [Draft changes mix incompatible inputs](#4-drafts-inventory-and-campaign-changes) | Make prior commitments and the consequences of changing them clear before the player loses selections. |
| 2 | [Review, saved status, trace output and export disagree](#5-input-source-and-export-consistency) | Preserve unresolved rulings, separate spellbooks and explain calculated values using the original source. |
| 2 | [Stale biography after a background change](#6-story-text-can-go-stale-when-changing-backgrounds) | Replace generated text with the new background's result and leave manually edited text intact. |

[Run the checks and review the scope of each test](#verification-and-reproduction).

## 0. Legacy draft recovery can lose data

**Reproduced on disk with a synthetic older file.** Build a level 1 PHB Human Sorcerer with Soldier, Light, Shield and Tough through the model, without a `creation` record. Save and reload, obtain the reconstructed inputs, then submit them unchanged to the advance controller. Light survived. Shield and Tough disappeared, maximum HP went from 8 to 6, and the saved status became draft. The creator does give a generic warning to check class order, spells and feats. It does not identify the omitted entries.

[CreationRecord.js](models/rules/CreationRecord.js#L12) reconstructs ordinary spells by excluding entries with an origin. [CharacterBuilder.js](models/CharacterBuilder.js#L598) attaches a Spellcasting origin to ordinary leveled picks. The fallback also defaults feats to an empty list. [SheetEdits.js](models/rules/SheetEdits.js#L169) restores manual and transcribed additions, leaving these omissions in place.

### Recovery test across all ordinary classes

The `--recovery` diagnostic builds 27 class printings at levels 1, 5 and 20 with the first listed subclass once unlocked. For each pass, create a fresh ready character with the same deterministic selections as the round-trip audit, remove only its `creation` field, save in isolation and load again. This simulates a missing record on a current-format sheet. Historical files can differ. In a separate comparison of all 56 cases with ordinary leveled spell picks, the reconstructed inputs omitted all 569 of those picks.

| How the same 81 cases were submitted | Persisted result |
|---|---|
| Reconstructed inputs unchanged | 32 drafts lost 261 leveled spell selections in total. 17 stayed ready. 28 updates were blocked by feature checks and four by Wizard checks. |
| Use the preview's returned feature selections, [as the form does](views/characterCreator.ejs#L1792) | 58 drafts, 17 ready, six Wizard updates blocked. 50 saves lost 441 leveled spell selections in total. 28 previews lost ability increases. Two of those Wizard updates were blocked, leaving 26 saved regressions. A PHB Fighter 5 lost two Strength points, going from 16 to 14. A PHB Fighter 20 lost 20 maximum HP. |
| Supply the original rules mode as a control | Both preview and saved scores stayed intact. 50 saves still lost 441 leveled picks. The six Wizard updates were still blocked. |

For a legacy class, [missing rules metadata](models/rules/CreationRecord.js#L112) selects Mixed mode. [The resolver](models/FeatureResolver.js#L237) uses a different advancement choice ID in that mode. A direct request rejects the unrecognized choice. Preview drops it and exposes an empty slot, which can then be saved. Recover the edition and slot IDs before pruning choices. Compare books, advancement selections, ability scores and maximum HP against the previous sheet before allowing a destructive rewrite.

**Until repaired**, keep an original copy before resaving characters that predate the creator record. Compare exact spell and feat identities before committing a rebuild. Keep automatic grants, class picks, manually added entries and unknown origins distinct. This test establishes a failure path, not how many real accounts are affected. No live saves were inspected.

## 1. Advancement can get stuck

### Saved choices disappear when the class level changes

**This affects current-format sheets too.** Start with a ready level 10 PHB College of Valor Bard and choose Acid Splash and Blade Ward through Magical Secrets. Increase only the level to 11. The spellbook validates, but the feature step asks for both level 10 selections again. Submitting the old keys returns “Invalid selection for features”. Saving the preview selections as a draft removes the original picks. A PHB Circle of the Land Druid going from 10 to 11 loses Arctic and the nested bonus cantrip selection in the same sequence.

[Selection IDs](utils/featureSelectability.js#L56) include the source level. [Class sources](models/Character.js#L163) use the current class level. [Bard spell grants](models/rules/SpellGrants.js#L143) and [subclass spell-list choices](models/FeatureResolver.js#L572) inherit that changing level. For example, the ID for a level 10 choice changes from `class|Bard|PHB|10|Magical Secrets Spell Selection · Level 10` to `class|Bard|PHB|11|Magical Secrets Spell Selection · Level 10`.

Use a stable source and acquisition level, migrate existing keys and preserve nested picks whenever they are still legal. Check Bard, Circle of the Land and Divine Soul, including cases where a later feature really does allow a change. Compare the first preview before refilling any empty fields.

In a one-off check of 315 ready subclass builds at each starting level, **31 of 945** next-level previews dropped existing selections. These are affected transitions, with some subclasses repeated. Only the two level 10 examples above were also submitted with the empty selections to check what reached disk.

| Advancement | PHB Bard | Circle of the Land | Divine Soul | Affected previews |
|---|---:|---:|---:|---:|
| 5 to 6 | 0 | 3 | 2 | 5 |
| 10 to 11 | 8 | 3 | 2 | 13 |
| 19 to 20 | 8 | 3 | 2 | 13 |

The three Druid rows per level cover the PHB subclass under PHB and XPHB classes and the XPHB subclass. Both Divine Soul XGE class editions lost the chosen affinity. A PHB Bard going to 20 can have all six earlier Magical Secrets picks reopened at once.

### Spell grants overlap with an existing book

**Reproduced with previously ready saves.** At the level before subclass unlock, learn the listed spells normally. Advance one level, select the subclass, and preview with the original picks. Then remove the overlaps and preview again. The first book fails validation in both cases.

| Starting class | Subclass and target level | Overlap tested | Rejection on removal |
|---|---|---|---|
| Druid PHB | Circle of Stars TCE, 2 | Guidance | 1 cantrip replaced, 0 allowed |
| Wizard PHB | School of Illusion PHB, 2 | Minor Illusion | 1 cantrip replaced, 0 allowed |
| Wizard XPHB | School of Illusion PHB, 3 | Minor Illusion | 1 cantrip replaced, 0 allowed |
| Wizard XPHB | Illusionist XPHB, 3 | Minor Illusion, Color Spray, Disguise Self | 1 cantrip and 2 book spells replaced, 0 allowed |
| Sorcerer XPHB | Lunar Sorcery DSotDQ, 3 | Color Spray, Ray of Sickness, Shield | 3 spells replaced, 1 allowed |

The fourth row includes two automatic audit picks for the Savant group. Choosing different Savant spells avoids those two conflicts. Minor Illusion alone still fails. For Lunar Sorcery the example needs multiple overlaps. The five results are specific failing paths among 50 tested transitions with overlaps, not a count of completely unusable subclasses.

The PHB Wizard case also failed both actual update requests. With three cantrips including Minor Illusion and a full six-spell book at level 1, keeping it produced “Review Wizard spell selections for this class and level.” Replacing it with Mage Hand produced “Wizard · Cantrip replacements · 1 selected, maximum 0.”

- [Progression.js](models/rules/Progression.js#L101) excludes all granted names from ordinary picks. [LearnedSpells.js](models/rules/LearnedSpells.js#L31) charges removed names against the old book. [The picker](views/characterCreator.ejs#L1355) also removes fixed spells from the pool.
- Model how each source handles a duplicate. For example, Improved Minor Illusion explicitly offers a different Wizard cantrip when already known. Preserve the original learning history and apply a compensating pick where the feature allows one. Test that unrelated replacements still cost a swap.

**Some collisions are avoidable.** On all eight PHB Bard paths the first two Magical Secrets options included a previously learned cantrip, at level 6 for Lore and 10 for the others. The level 2 PHB Circle of the Land bonus cantrip picker also offered a known cantrip. At level 3 the XPHB Abjurer offered Absorb Elements and Alarm, Evoker offered Burning Hands and Chromatic Orb, and Illusionist offered Color Spray despite those spells already being in the respective books. Avoiding the overlapping options let all 12 paths reach level 20. [The grant picker](models/rules/SpellGrants.js#L121) considers existing grants but adds ordinary input spells to its exclusions only for Pact of the Tome. Show which options would displace a known pick before the user reaches the spell step.

## 2. The completion counter misses required work

[CreationRecord.js](models/rules/CreationRecord.js#L16) counts registered groups, subclasses, heritage, gear and class books. The [preview](controllers/characterController.js#L705) also returns a separate list of unsupported text. That list never affects readiness. [Coverage.js](models/rules/Coverage.js#L19) uses names for some hints across editions, so even the text list can miss a gap. The [review](views/characterCreator.ejs#L1934) reports success when the tracked budget is full.

**Browser reproduction.** Select 2014, Human PHB, Ranger 1 PHB, Soldier PHB. Leave variants off. Choose a gaming set, one Human language and three Ranger skills. Review shows **5 / 5 · All choices complete**. Save and reopen. It still shows 5 / 5. No favored enemy, associated language or terrain is recorded. Natural Explorer appears under review text. Favored Enemy does not. The 15 unspent point-buy points in this example were allowed by the configured budget and are independent of the missing groups.

| Source | Missing or incorrect creation behavior |
|---|---|
| Ranger PHB | Favored Enemy at 1, 6 and 14 and Natural Explorer at 1, 6 and 10 need their own decisions. Preserve the alternative for two humanoid peoples. Test replacing either or both features with TCE variants. Deft Explorer does offer language and expertise selections. |
| Barbarian PHB, TCE Primal Knowledge | Enabling it leaves the total at two class skills at both level 3 and level 10. The expected totals are three and four. [The handler](models/FeatureResolver.js#L328) only takes the revised branch. |
| Mystic UATheMysticClass | The class and six orders are selectable. The level 1 and 20 rows call for 1/1 and 4/8 talents/disciplines respectively. Neither picker appears. The catalog has `data/psionics.json`. Order of the Avatar also lacks two bonus disciplines and medium armor/shield training. Wu Jen lacks the three Arcane Dabbler spells at 6. Flag the unsupported progression explicitly until implemented. |
| Simic Hybrid GGR | At level 5 only the three first-level options appear. Selecting Nimble Climber gives no climb trait and no second enhancement. Carapace and the other later options are unreachable. Check [group extraction](utils/featureSelectability.js#L216) and [selection IDs](models/FeatureResolver.js#L77) for multiple choices with the same title. |
| Verdan AI | Both Small and Medium are offered from level 1. The source specifies Small until the change to Medium at 5. [Variable size handling](models/FeatureResolver.js#L535) turns this into a free choice. |
| Custom Background PHB | Two skills are available. There is no source background selector for the feature, equipment package or suggested characteristics. Selecting the third training package yields one tool **plus two languages** instead of two total proficiencies. The raw third template is also short a tool. |
| Haunted One VRGR | Only the restricted language is offered. A second language is missing. Feylost has a similar data shape but its prose calls for just one, so adding every key indiscriminately would be wrong. |
| Mulmaster Aristocrat ALElementalEvil, Vizier PSA, Vizier (Dissenter) PSA | Each gets one combined 27-option list. Each description calls for one artisan tool and one instrument. [Training resolution](models/FeatureResolver.js#L164) merges the pools and reads the first count. |
| Haunted One and Investigator VRGR | The equipment description asks for a Horror Trinket. The generic item survives, but the creator has no choice or roll for that item table. |

### Feat eligibility

**Squat Nimbleness XGE is locked for eligible Small characters.** Use 2014 Fighter 4, Soldier, PHB Lightfoot Halfling or Forest Gnome. Each preview shows size S and lists the feat as unavailable with the reason “dwarf or small race”. A Hill Dwarf sees the feat and a Medium Human does not. The [race check](models/rules/PrerequisiteEngine.js#L167) treats the catalog's “small race” as a literal species name. Test fixed sizes and switch a variable-size character between Small and Medium. Keep the separate Dwarf exception.

**Mixed-edition eligibility needs a policy.** Choose a PHB Fighter with an XPHB Elf in Mixed mode. Select Drow, High Elf or Wood Elf and add Drow High Magic, Fey Teleportation or Wood Elf Magic respectively. The lineage is recorded in the species spell-list choice, yet all three return a hard prerequisite warning of “elf”. The matching PHB subraces pass. Svirfneblin Magic similarly accepts PHB Gnome with the MTF Deep subrace and rejects Deep Gnome MPMM. Decide which equivalent lineages count across printings and display the specific lineage requirement either way.

### Heritage replacements and languages

Use a level 5 PHB Fighter, Champion and Soldier. Save a draft, reload it, open its creator inputs and apply an unchanged update. These cases persisted. [Species resolution](models/rules/Origins.js#L17) removes the text of replaced features, but several underlying fields still feed the builder.

| Origin | Observed grants and expected result |
|---|---|
| PHB Tiefling with a replacement for Infernal Legacy | **11 variants retain the parent spellbook.** Baalzebul, Dispater, Fierna, Glasya, Levistus, Mammon, Mephistopheles and Zariel MTF plus Devil's Tongue and Hellfire SCAG also receive their own lists. Winged SCAG gets flight and all three old spells. Keep only the intended heritage benefits. Standard PHB and Asmodeus MTF each had one base book as expected. |
| Tiefling, Variant Infernal Legacy SCAG | A separate twelfth case duplicates Thaumaturgy, Hellish Rebuke and Darkness in two books. Check that each daily use has a single source. |
| Half-Orc, Mark of Finding ERLW | Keeps Orc in addition to Common and Goblin. Menacing disappears from the feature list while its Intimidation training survives. Soldier converts the duplicate to a free replacement skill. Using Acolyte instead confirms the Half-Orc origin on Intimidation. The Human version correctly has only Common and Goblin from its origin. |
| Vampire, Ixalan PSX | Receives the Goblin's 25 ft climb speed. The [special case](models/rules/OriginPassives.js#L58) checks name and publication without the parent species. Restrict it to Goblin and verify the Vampire keeps its own traits. |
| Merfolk, Ixalan Blue and Green PSX | Both parent and child add language groups. Picking the first option successively produced Common, Dwarvish, Elvish, Giant and Gnomish. The local entry describes Common where used, Merfolk and one other language. |

**Named languages become unrestricted replacements.** [The resolver](models/FeatureResolver.js#L424) turns the catalog's `other` marker into a replacement. Grung OGA starts with no known languages and the pool omits Grung. Kalashtar ERLW lacks Quori and gains a replacement alongside its legitimate free language. The same pattern affects 19 playable base printings in the checks, including Aarakocra EEPC, both Aven, Gith MTF, Khenra PSA, Kor PSZ, Leonin MOT, Loxodon GGR, Merfolk PSZ, three Minotaurs, Naga PSA, Siren PSX, Vampire PSZ and two Vedalken. Keldon Human PSD also lacks Keldon. Distinguish a named language or communication method from a choice in the description. Keep genuinely optional campaign languages separate.

### Subclass grants checked separately

These examples were checked at the feature level with Soldier and a standard Human or revised Dwarf. The checks compared the relevant local feature text to actual choice groups, training, languages and traits. Some branches correctly grant a spell while omitting another benefit. Most training passes through [FeatureResolver.js](models/FeatureResolver.js#L251).

| Class, subclass and book | What is missing |
|---|---|
| Cleric, Knowledge Domain PHB 1 | Blessings of Knowledge gives no two languages or two trained knowledge skills with doubled proficiency. |
| Cleric, Nature Domain PHB 1 | Acolyte of Nature offers the Druid cantrip but omits Animal Handling, Nature or Survival. |
| Cleric, Arcana Domain SCAG 1 | Arcane Initiate offers Wizard cantrips but omits automatic Arcana proficiency. |
| Rogue, Mastermind XGE 3 | Master of Intrigue omits disguise and forgery kits, one gaming set and two languages. |
| Wizard, Bladesinging TCE 2 | Training in War and Song omits light armor, one one-handed melee weapon and Performance. |
| Wizard, Bladesinger FRHoF 3 | The revised training omits the eligible martial melee weapons and skill choice. Keep this separate from TCE. |
| Fighter, Arcane Archer XGE 3 | The cantrip and shots are offered. The Arcana or Nature choice is missing. |
| Fighter, Banneret FRHoF 3 | Knightly Envoy omits Polyglot's language and Well Spoken's skill. |
| Barbarian, Path of the Giant BGG 3 | Giant Power offers the cantrip but omits Giant or a substitute language. |
| Monk, Way of the Ascendant Dragon FTD 3 and Ranger, Drakewarden FTD 3 | Tongue of Dragons lacks its language choice. Drakewarden still gets Thaumaturgy. |
| Bard, College of the Moon FRHoF 3 | Primal Lore offers a Druid cantrip but skips Druidic. |
| Sorcerer, Draconic Bloodline PHB 1 | Dragon Ancestor omits Draconic. Blue creates a resistance trait containing a raw spell filter tag. [The generic dragon table parser](utils/featureSelectability.js#L218) treats the damage column as a resistance even here. Ancestry alone does not grant permanent resistance at 1. |
| Rogue, Scion of the Three FRHoF 3 | Dread Allegiance offers spells without a linked deity or resistance. Selecting Blade Ward produced no poison resistance and the grant's origin was Bloodthirst. Bind the three columns of each row together. |

## 3. Numbers that disagree with the catalog

**Reproduction.** Use Mixed catalog, Wizard PHB 1, Soldier PHB, six base 10s, no flexible increases selected and no armor. The controller returned **AC 10 for every printing below**. Values include fixed origin bonuses. [Equipment recalculation](models/Character.js#L799) handles sidekick natural armor and some class formulas but skips these species rules.

| Species and printing | Expected AC | Calculation |
|---|---:|---|
| Tortle MPMM, TTP | 17 | Shell, independent of Dexterity |
| Autognome AAG, Lizardfolk MPMM and VGM, Thri-kreen AAG | 13 | 13 + Dexterity modifier |
| Loxodon GGR | 13 | 12 + Constitution modifier with fixed Constitution 12 |
| Locathah LR | 12 | 12 + Dexterity modifier |
| Goblin PSZ | 11 | Grit, 11 + Dexterity modifier |
| Warforged EFA and ERLW | 11 | Integrated Protection, +1 |

A Tortle MPMM Fighter also auto-equipped chain mail and shield for AC 18 and speed 20. The shell plus shield should give 19 without a chain-mail speed penalty. Test each origin with shields, armor, class defenses and changes of ability scores. Apply alternative AC formulas once and keep additive bonuses separate.

| Additional check | Observed behavior |
|---|---|
| Harengon MPMM and WBtW, Wizard 5, Dexterity 10 | Initiative 0 instead of +3 from Hare-Trigger. |
| XPHB Fighter 4, trained Insight and Perception, Observant | Only Investigation is offered. Existing skills are filtered out, preventing either Expertise upgrade. Keen Mind similarly excludes trained History. |
| XPHB Fighter 4, Strength 14, chain mail, Speedy | Speed remains 30. [Heavy armor](models/Character.js#L849) suppresses Speedy along with class features, although its increase has no armor condition. Athlete also produced no climb trait. |
| XPHB Dwarf, Soldier, manual Strength, Dexterity and Constitution all 20 | The background allocation disappears with no warning. [Ability resolution](models/FeatureResolver.js#L205) registers nothing when every allocation hits the cap. Explain which scores to revisit. |
| Human PHB, manual Strength 20 | The stored total is 21 after the fixed increase. Decide how manual overrides should interact with ordinary caps. The current path gives no warning. |

## 4. Drafts, inventory and campaign changes

[StartingGear.js](models/rules/StartingGear.js#L110) resumes previously pending slots. [CreationRecord.js](models/rules/CreationRecord.js#L143) then replaces the rebuilt equipment and currency with the previous inventory plus those additions. This protects spent coin and sold gear, but also drops newly earned grants.

| Reproduction | Result | Acceptance check |
|---|---|---|
| Advance a **ready** XPHB Rogue 2 to Assassin 3 | Both new tool proficiencies appear. Neither Disguise Kit nor Poisoner's Kit reaches inventory. A direct level 3 build gets both. The advanced record says ready. | Reconcile new feature grants by source and acquisition event. Test a repeated update, then sell a kit and update again. |
| Save a Fighter draft, add Orc Stone IDRotF on resume | Direct creation gives the stone. The resumed character lacks it. | Show new option equipment in review, grant once and preserve later charge use. |
| Save Gate Warden SatO with campaign unspecified, then choose Planescape | The original background is correctly held. A fresh eligible build gets six background inventory entries and 10 gp. The resumed draft has neither. The gear endpoint lists the packages without checking campaign eligibility. | Distinguish never-awarded packages from awards already spent. Make held packages visible as held in step 6. |
| Save an incomplete PHB Fighter and switch the draft to Wizard | The Wizard keeps chain mail, shield and Fighter gear, with no Wizard spellbook item. A new Wizard gets a different package. | Make inventory retention explicit when changing the starting class. Reconcile outstanding slots with the chosen policy. |
| Open a ready Ranger and select Bard instead | Chromium allows the selection. Preview returns “Add new levels after the existing class progression” and offers Retry. | Disable an impossible change or route the user to the affected class control. Preserve their previous picks. |
| Change a ready PHB Fighter to XPHB Fighter or a level 3 Champion to Battle Master at the same level | Both controller updates were accepted as drafts. The recorded level sequence compares class names. | Decide whether this is retraining or an allowed rebuild. Show the specific changes before committing. |
| XPHB Dwarf Fighter, Carouser ABH, package A | All four gaming sets are rejected. Carouser adds generic gaming-set training with no specific set picker. The form asks the player to go back to step 5 for a choice that is absent. Package B, 50 gp, works. | Offer a specific set in step 5 and carry it into the package. A draft saved with package A cannot just switch to B. |
| XPHB Dwarf Fighter, Spellfire Initiate FRHoF, Playing Card Set, package A | The item is named Playing Cards. The other three sets work. Both [the picker](public/js/starting_gear.js#L68) and [server](models/rules/StartingGear.js#L87) compare lowercase display names. | Match equivalent tool and item references by a shared key. Retest all four sets for both backgrounds as well as Rewarded and Ruined BMT. |

**Choice recovery.** A Dwarf Soldier with XPHB Fighter 2 and Wizard 2, interleaved, can pick Acrobatics and Animal Handling and then have zero options for Scholar. Fighter's available list intersects Scholar only at History for this setup. Selecting History restores the option. [The UI](views/characterCreator.ejs#L2127) says to make prerequisite selections without naming one. Link to the earlier field and list the eligible skills. This case is recoverable.

**Expertise can require more skills than the character has.** Alternate XPHB Ranger and Rogue levels, Ranger first, with Dwarf, Soldier, Beast Master, Arcane Trickster and ability increases. Soldier supplies two trained skills, Ranger three and multiclass Rogue one. Rogue uses four Expertise picks and Deft Explorer uses one. At character level 17, [Ranger 9 asks for two more](models/FeatureResolver.js#L645) with only one eligible skill left. Changing the skill names did not help. Reversing the starting class or taking Skilled at character level 7 and choosing skills allowed completion. Explain the shortage before the affected level and give a way to record a ruling if the player has no spare proficiency. A player advancing an existing Ranger cannot simply reverse class order.

**Held campaign feats look active in the summary.** With House Cannith Heir EFA, Mark of Making appears in the feat list both with and without Eberron. Without the campaign, a separate warning says the feat is waiting and its spellcasting benefit is withheld. The [builder](models/CharacterBuilder.js#L418) retains an inactive feat. The [preview](controllers/characterController.js#L719) sends names only and [step 8](views/characterCreator.ejs#L1847) displays all of them together. Show the held state beside each affected feat. All 14 EFA Heir backgrounds cleared their campaign warning when set to Eberron.

**Review status.** The [Hall index](models/Character.js#L37) omits status and remaining count. The [sheet link](views/character.ejs#L26) switches on remaining count alone. A manual ruling with zero remaining picks is easy to mistake for a finished build. Surface draft, review and ready separately and retain the specific pending reasons.

## 5. Input, source and export consistency

| Area | Evidence and next check |
|---|---|
| Form and controller | The manual form accepts 1–20. The controller accepted Strength 30, resulting in 31 for PHB Human. It also accepted numeric `stats: 1`, an unknown ability mode, `level: true`, numeric alignment and fractional XP. `stats: { str: 14 }` silently produced Strength 11. Validate shape, supported keys, whole numbers and modes consistently. Keep any intentional override explicit. |
| Catalog enforcement | Zombie DMG is excluded by the NPC filter but accepted by create. An invented variant string was accepted and omitted. [Creator filtering](controllers/characterController.js#L49), [request validation](controllers/characterController.js#L607) and [variant selection](models/CharacterBuilder.js#L289) should agree or describe separate policies. |
| Sidekick creator inputs | In 2014 mode, save an Ape XMM Warrior at level 1. Request the creator inputs, set the target level, remove the old level order and preview with the saved ID and revision. [The returned species source](models/rules/CreationRecord.js#L113) duplicates the creature book. [Edition validation](models/rules/RulesetResolver.js#L15) rejects it as a revised player origin. This affected 314 of 2,739 raw replays covering 134 creatures, with 298 combinations from XMM, 10 EFA, 5 LFL and 1 XDMG. [The browser form](views/characterCreator.ejs#L2211) already clears these fields. Have the API return consistent sidekick inputs too. |
| Traceability | A saved Wood Elf Wizard's 35 ft speed and +1 initiative both pointed to “Base Value”. Proficiency +2 had an empty source list. The source endpoint returned “Unknown attribute” for `hp`, `languages`, `tools` and `equipment`. Saving throws did return class references. Preserve species, class levels, ability dependencies and choices explicitly through reload. See [source cases](controllers/characterController.js#L736) and [base fallback](models/TracedModifier.js#L274). |
| Multiple spellbooks | Wizard 1 / Cleric 1 with Magic Missile and Bless saved two books. The main Spells tab and Markdown use the first book's stats and list. Other books are reduced to name lists in grants. The Rules panel does iterate the books. Show each book's ability, DC, preparation and grant origin, and shared slots only once. |
| Empty spellbook | A noncasting Fighter with zero books exported “Innate & Granted”, INT, DC 10 and attack +2. [The helper](controllers/characterController.js#L979) always creates a spell data object. Render the empty state in Markdown as on the sheet. |
| Catalog text | Wizard weapon training exposed raw item tags in Markdown. The six Strike of the Giants variants retain all six benefit descriptions. The [loader](data/loader.js#L135) shallow-merges feat versions and leaves entry modifications unapplied. Verify Fire shows only its own effect, while preserving the shared text. |
| Review details | [Step 8](views/characterCreator.ejs#L2231) lists class, spell and feat names, but omits most publication codes, skill and tool results, full equipment, currency and preparation details. It is hard to detect the missing grants above before saving. Show a per-source summary and a before/after list on advancement. |

## 6. Story text can go stale when changing backgrounds

Save a Criminal PHB draft with personality roll 1, then resume as Soldier PHB and choose personality roll 2. The saved roll correctly moved to Soldier. The saved personality still showed the Criminal text. Clearing the roll during that change left the same stale text. The same two failures affected ideals, bonds and flaws. In all four fields, a different roll within Criminal updated the text as expected, and manually written text survived a background switch.

[Progress transfer](models/rules/CreationRecord.js#L148) copies the old traits and passes only the new tables to [the synchronizer](models/rules/CreationTables.js#L88). The old generated value is unavailable under the new table ID. Compare against the previous source's generated text before changing or clearing it. Preserve manual edits. Include ideals, bonds and flaws in the regression cases.

### Table coverage and scope boundaries

- All **3,324** possible roll totals across **483** recognized tables matched one outcome and produced text. By distinct table ID, 448 were background tables, 20 came from campaign options, 14 came from subclasses and one came from a feat. The existing story tests also cover invalid rolls, pruning, manual biography text and reload. These checks do not establish that every narrative table in the data is recognized.
- The spell-table TODO in [AUDIT.md](AUDIT.md) spans **26 embedded tables in 21 of 936 spell printings**. The dice-table reader recognized eight. The embedded tables describe casting, effects, target modifiers, summoned statistics or outcomes such as Reincarnate. None of those 26 requires an extra permanent decision just to learn the spell. Track this separately from missing creation picks. Reincarnate could require a later character change.
- Sidekick HP uses an estimate in preview and a saved roll on creation. The tested Wolf Warrior showed an estimate of 17, saved at 14 and reopened with the original roll of 2. That difference is expected.
- The separate rules coverage audit reports 9,147 unsupported entries across 13,875 named records, including nested text, items and combat effects. Those numbers cannot be used as a count of missing creator choices.

## Verification and reproduction

Run from the project root. The first new script reads the catalog. The second sets a unique temporary `CHARACTER_DIR` before importing the controller and removes only that directory at exit.

```sh
npm test
node scripts/audit.js --sweep
node scripts/audit_coverage.js
node scripts/audit_runtime.js
node scripts/audit_revised.js
node scripts/audit_creator.js --levels --all
node scripts/audit_creator_roundtrip.js --render --transitions --multiclass --sidekicks --recovery
```

| Check | Result and limits |
|---|---|
| Existing checks | 53/53 root scripts passed. The existing spell sweep reported 6,900 contexts without exceptions or empty unlocked lists. The revised audit matched 312 builds and 749 origin drafts. |
| [Creator preview](scripts/audit_creator.js) | **10,610** cases. 540 base-class levels, 5,776 unlocked subclass levels, 132 variant-enabled cases, 312 ordered multiclass pairs, 2,739 eligible level 1 sidekick and role cases, 259 species, 196 heritage, 294 background, 88 campaign-option and 274 mixed-feat cases. Counts include repeated sources across modes. All returned previews. A preview may still contain prerequisites or manual warnings. |
| Skill dependencies | Of 367 initially undersupplied Expertise groups, 366 populated after first available skill picks. The remaining Fighter/Wizard case is described above. The script also prints the independent numeric and training discrepancies. |
| [Save and resume](scripts/audit_creator_roundtrip.js) | **630/630** completed builds across 315 subclass records at unlock and level 20. Each used a deterministic set of choices, standard Human or revised Dwarf, Soldier and the first gear packages. Checked creation, disk reload, EJS rendering, Markdown generation, restored preview and same-level update. Rendering checks identity and successful output. It does not validate every displayed rule. |
| Transition diagnostics | **5 of 50** tested overlapping spell transitions failed both preview alternatives. Legacy loss and missing Assassin gear are separate probes. Read the diagnostic lines even when the 630 ordinary builds pass. The scripts report rule discrepancies separately from execution failures. |
| Level-by-level advancement | A one-off pass created each of 315 subclass paths at level 1, saved and reloaded each level, selected the target subclass when unlocked and preferred previous class spells. 303 reached level 20 on the first pass. The other 12 reached 20 on retry with nonoverlapping feature spells. These runs refill empty choices and recalculate Wizard preparation. The separate 945-preview comparison above checked for lost feature picks **before** refilling. |
| Multiclass | Alternating levels in each of 312 ordered class pairs with the first listed subclasses once unlocked, six base 14s and History preferred for an incoming Wizard. All 312 passed at 2+2. At 10+10, 311 passed initially. Ranger/Rogue needed the extra training described above. Compared level order and spellbooks across the unchanged update. |
| Sidekicks | All **2,739** eligible creature, class and role combinations completed the form-equivalent flow. Created at level 1, loaded from disk, advanced directly to 20, rendered and exported, then saved again at level 20. Checked retention of the first roll, 20 total rolls, any random spell, and stability of the final sidekick record. Direct replay of unmodified origin fields is a separate diagnostic in section 5. |
| Starting equipment | A one-off pass through 268 groups tested 412 package alternatives with the first items. 411 passed, with Carouser A blocked. A second pass varied one slot at a time across 97 slots. 1,035 of 1,040 item cases saved and retained their inventory and currency. The five failures are the gaming sets above. All 14 class wealth rolls stayed within range and survived an unchanged update. The preview script repeats the gaming-set cases. |
| Additional probes | A one-off scan tried 6,218 option rotations across 569 distinct groups with up to 60 options, excluding ASI groups. It found no controller exception, missing-spell warning or newly undersupplied group by that check. It did not establish that every pick was legal or every resulting grant correct. |
| Level 20 origins and feats | A separate one-off pass filled step 5 for 1,111 cases across species, heritages, backgrounds, campaign options and feats. 1,022 saved and reopened with matching selections and remaining counts on the initial setup. All 89 warnings cleared and passed the same check on eligible setups, including 14 Eberron backgrounds, two IDRotF options on a Human and 73 feats with matching prerequisites or class slots. These were draft checks. They did not require every spell, package or heritage to be filled. |
| Chromium | Temporary loopback Express app with the project's routes, a synthetic signed-in user, isolated saves and external resources blocked. Saved and resumed a Fighter draft, Ranger, Wizard, revised Fighter and Wolf Warrior. Checked one visible step at a time and page width at 500 px. Authentication, other browsers, visual fidelity and screen-reader behavior were outside this run. |

The creator has far more possible combinations than these tests cover. The most useful regression tests pair each required decision in the source with an independent expected outcome. Preview and save both use the same builder and can agree on the same omission.
