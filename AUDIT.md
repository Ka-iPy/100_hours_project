# 100 Hours Project · Bug and performance audit

Reviewed commit `beedd0c` on 2026-12-14 with Node 26.7.0. The findings and timings below describe the original revision. See the implementation update for changes since then. [Run the diagnostics](#reproduction) or [see the repair order](#delivery-order-and-regression-gates).

**Fix ownership and save integrity first.** A normal sheet save silently discarded 7 of 15 top-level features. Character routes also lack ownership checks. Back up existing saves before changing the storage format. Preserve the originals until the migrated records pass round-trip checks.

**Best measured speedup.** Two in-memory lookup indexes cut median data loading from 1.93 s to 0.55 s. For users already signed in, prioritize the Hall scan and the creator's initial render.

## Character creation tables

Cerberus now offers optional narrative rolls from active backgrounds, character creation options, feats and subclass features. The creator and Background sheet editor use the same source and roll checks.

- [ ] **TODO — Spell tables.** Inventory tables embedded in spell descriptions, distinguish permanent choices from per-cast effects, and add spell-specific selection, rolling and persistence tests.

## Implementation update

- Added owner checks, atomic JSON writes, revision checks for the sheet, safer migration defaults, account uniqueness checks in one process, and session and logout fixes. The new regression suite uses temporary saves.
- Corrected the reproduced HP, ability, proficiency, equipment, spell slot, death save and hidden-feature failures. The browser preserved 15 features through both saves. The creator now requires login, caches the shared page, negotiates gzip and renders option grids on demand.
- Indexed item and spell lookups, resolved SRD aliases, and cached catalog formatting and Hall summaries. The Hall still scans synchronously on a cold cache. In-place external edits may require a restart.
- The full sweep completed 6,900 contexts without exceptions or empty unlocked selectable lists. All 248 subclasses declaring features returned results. These tests measure coverage, not exact rule fidelity.
- Remaining work includes full inherited record handling, optional feature and ASI choice workflows, matching the review to the server inspector, spell restrictions and preparation controls, stable row IDs across migrations, comprehensive source attribution, and browser tests beyond Chromium. Existing tracked account and environment files require separate repository hygiene. No live migration was run.

## Evidence and scope

- **Browser** means a reproduced result in headless Chromium using the Express app on loopback. The copy used temporary accounts, character files and SQLite sessions. Browser requests to external sites were blocked, including the CSS CDN. Checks covered behavior and data, not visual fidelity.
- **Run** means a local model, controller, data or filesystem check. Expected numbers below come from the project's own calculations and bundled records.
- **Review** means a code path identified by inspection. The predicted impact still needs a regression test. Priorities assume a private, multi-user vault. Intentional public sharing would need an explicit read policy.
- Locations refer to the reviewed commit. `Builder` means `models/CharacterBuilder.js`, `Character` means `models/Character.js`, `Controller` means `controllers/characterController.js`, `Creator` means `views/characterCreator.ejs`, and `Sheet JS` means `public/js/character.js`.

## P0 · Prevent unauthorized changes and data loss

| ID | Evidence and impact | Repair and acceptance check |
|---|---|---|
| 01 | **Review** · `routes/mainRoutes.js:19–25`, `routes/apiRoutes.js:16`, Controller 131–157, 419–460. Only Hall and creation POST require login. Sheet, export, sources, update and delete load by ID without verifying the owner. The editable player field also participates in legacy Hall matching. | Centralize ID validation and owner lookup. Use session user ID and immutable `playerID`. Handle legacy ownership in a migration. Test anonymous, owner and second-account access on each route, including unchanged files on rejection. |
| 02 | **Browser** · Controller 369–385 and 1214–1223, Sheet JS 646–669. The view filters and flattens features. Saving sends that subset as the complete list. A level-5 Elf Wizard with Soldier dropped from 15 to 8 top-level features on the first save. Class copies can remain stale. | Give features stable IDs. Patch edited fields only, preserve hidden entries and source tags, and require explicit deletion. Compare full saved JSON before and after changing only HP. |
| 03 | **Run + review** · Sheet JS 657–675, Controller 307–347, Character 468–475. Every save sends both spell arrays. The handler rebuilds the first book by name, marks every spell prepared and loses provenance. Empty arrays create a Custom book on a Fighter. `addKnown` already overwrites the publication code with a source object. | Separate publication, grant origin, known and prepared state. Address books and entries by stable keys. Verify an unrelated edit preserves all spell metadata and leaves a noncaster without a book. |
| 04 | **Run + review** · Character 909–967, `models/User.js:17–41`. Direct writes replace entire files. A malformed JSON file in the character folder caused Hall loading to throw even for an unrelated user. Two tabs can silently overwrite each other's snapshots. | Write a temporary file in the same directory and atomically rename it. Add revisions and reject stale writes. Report unreadable records individually without overwriting them. Test interrupted writes, two tabs and one corrupt record. |
| 05 | **Review** · `migrate-data.js:5–33`. Absolute paths point at one checkout. Unowned characters are assigned to the first account. The script changes `player` while new saves use `playerID`. | Resolve paths from the project, provide a dry run, migrate only unambiguous IDs, and list unresolved records. Verify a second run changes nothing. Do not run the current migration against live data. |
| 06 | **Review** · `views/character.ejs:726–735`, Sheet JS 391–437, 731–829, 1030–1125, Creator 1336 and 1404. User text is inserted into script and HTML contexts, including notes, previews and the review name. Ordinary punctuation already breaks the Hall action in 10 below. | Use text nodes and DOM properties for text, safely encode embedded JSON, and sanitize the final markup of rich previews. Test quotes, line breaks and literal markup through save and reload. |
| 07 | **Review** · `server.js:43–51`, `controllers/authController.js:36–43`, `controllers/mainController.js:17`. Session secret is in source, login logs the full account including password hash, and Hall logs the user ID. Git tracks `data/users.json` and `config/.env`. | Remove account logging, use a runtime secret, rotate the existing secret, and separate runtime files from tracked examples. Initialize an empty user store on clean installs. Review past exposure without deleting the live account file. |

## P1 · Restore correct saves and navigation

| ID | Evidence and impact | Repair and acceptance check |
|---|---|---|
| 08 | **Browser** · `views/character.ejs:603–612`, Sheet JS 585–610, Controller 287–305. The browser sent used = "1" and max = "4". The handler only accepts numbers. HTTP 200 returned with used still 0. Slots are also processed before creating a new book. | Coerce and validate integers at the boundary. Apply to the intended book and enforce 0 ≤ used ≤ max. Verify after reload. |
| 09 | **Browser** · Sheet JS 585–613, Controller 349–360. Checking a death save persists true. Unchecking it omits the key and leaves true on disk. | Send all six booleans explicitly. Test both transitions for each checkbox. |
| 10 | **Browser** · `views/hall.ejs:13,47`, `routes/authRoutes.js:8`. Logout follows GET and returns 404 because only POST exists. A name containing an apostrophe truncated the Delete handler and caused a syntax error. | Use a POST logout form and a listener bound to escaped data attributes. Verify logout ends the session and names with apostrophes reach confirmation. |
| 11 | **Browser + review** · Sheet JS 208–230, `views/character.ejs:474–514`, Controller 362–367 and 1205–1212. Four biography fields and other proficiencies remain read-only in Edit. The latter is saved separately but rendered and exported from the original lists. | Toggle all intended textareas. Give custom proficiency notes one persisted field used in both outputs. |
| 12 | **Review** · Sheet JS 166–205, 321–389, 439–458, 500–574. Cancel restores field values without restoring added or removed spell rows or death-save bubble styles. Equipment reindexing leaves removal handlers pointing at old indices. | Restore a complete editing snapshot or re-render from saved state. Remove rows by stable ID. Test cancel followed by a save, and two consecutive removals. |
| 13 | **Review** · Controller 218–234, 270–285, 369–385. Partial currency changes clear omitted coins. Rows with identical names reuse the first matching object. Empty descriptions revert to old text. Renaming equipment discards item metadata. | Define patch semantics for omitted, cleared and deleted fields. Preserve independent row identities and quantities. Test two identically named entries with distinct origins. |
| 14 | **Run** · `controllers/authController.js:7–24`, `models/User.js:27–34`. Two concurrent signup calls with the same synthetic username both succeeded. Both passed the existence check before hashing completed. | Enforce uniqueness in the write transaction. In a single Node process with JSON storage, recheck immediately before the synchronous append. Verify only one account is created. |
| 15 | **Review** · `server.js:60–81`, `views/login.ejs:10–19`, `views/signup.ejs:10–14`. Flash messages are copied into locals and never consumed by these views. Login also ignores session-save errors. | Consume messages once on the destination page, leave asset and API requests alone, and handle session errors before redirecting. |
| 16 | **Review** · `routes/mainRoutes.js:8–21`, Creator 1574–1601. Guests can finish the wizard and then get redirected to an HTML login page. The client calls JSON parsing and reports a connection failure. Repeated clicks can create duplicates. | Preserve the draft, handle session expiry with an explicit JSON response, and disable submission until the request completes. Test a session expiring during review. |
| 17 | **Review** · Controller 68–128, 157–206, 390–415, Builder 1102–1113. Creation parses a level with no server bounds before looping. Missing fields can throw, unknown selections silently disappear, experience is read but ignored, and errors return stacks. Malformed custom section data can reach the renderer. | Validate types, finite level 1–20, ranges, source IDs and nested shapes before building or mutating. Return a field-specific 4xx and leave the record untouched. Keep internal errors in server logs. |

## P1 · Make the review, stored character and sheet agree

| ID | Evidence and impact | Repair and acceptance check |
|---|---|---|
| 18 | **Run** · Builder 155–167, 196–209, 366–373, 490–502, Character 48–84 and 263–268. The data uses short ability keys while the model expects full names. A PHB Elf with base Dexterity 14 stayed at 14 instead of 16. All 27 class records with declared save proficiencies produced no proficient saves in the model check. | Normalize keys once at ingestion and keep the contributing source. Assert the Elf bonus and Fighter Strength and Constitution saves survive serialization. |
| 19 | **Run** · Builder 61–85, 361–364, 1102–1113, Creator 1416–1421. A level-5 PHB Fighter with Constitution 16 got 34 HP. The project's formula gives 49, or 13 + 4 × 9. The wizard estimates only 13. Hit dice remain empty. | Apply final scores and modifiers before HP. Populate dice, count the first character level only once across classes, and call the same calculation for preview and save. |
| 20 | **Run + review** · Builder 137–264, 310–375, 655–685, 973–1017. Elf Perception, Common and Elvish are absent. Fighter starting proficiencies are skipped. Background choices are unused or become placeholders. AC stays at its default without a calculation. | Process structured fixed grants and actual choices, then derive the dependent stats. Test a race, class and background that grant overlapping proficiencies and retain both origins. |
| 21 | **Browser + run** · Builder 674–684, `views/character.ejs:734–735`, Sheet JS 89–149 and 827–832, Controller 159–191. A level-5 PHB Wizard with Intelligence 16 should have DC 14. Disk showed 11, the live sheet 10. The model looked up `int` instead of `intelligence`, and the page uses absent `character.pb`, defaulting to 2 even while displaying +3. The controller updates spell values outside the book where they are discarded. | Use one calculation for the ability key, proficiency, DC and bonus. Test at level boundaries, including zero and negative modifiers, and compare preview, sheet, JSON and Markdown. |
| 22 | **Review** · Controller 228–268, 1126–1145, `views/character.ejs:161–190,274–276`, Character 713–727. Ability totals are posted back as bases. Once modifiers apply they can be counted twice. Edits do not recalculate initiative or passive perception. Combat fields and export use bases and truthy defaults, masking modifiers and valid zeroes. | Store base values separately from derived totals and explicit overrides. Check repeated no-op saves, a changed Dexterity score and zero speed. |
| 23 | **Run** · Creator 1384–1389, `data/loader.js:965–985,1032–1047`, Builder 377–394. Of 315 subclass records, 248 declare nonempty feature lists. At level 20, 181 of those returned no features by display name. All 181 returned features by `shortName`. Example — Path of the Berserker. The lookup also ignores parent class source. | Resolve the selected subclass by full identity, follow its declared feature references and verify level and source. Require coverage of all declared lists. A nonempty list alone does not prove correct membership. |
| 24 | **Run** · Builder 352–360 and 430–437, Character 677–682, Controller 1214–1223. Second Wind appears twice in combined features. Champion's Improved Critical lives only on the class and is absent from the rendered top-level list. | Keep one canonical feature collection with owner references. Derive the sheet, source endpoint and export from it. Verify each grant appears exactly once. |
| 25 | **Run** · `models/Cerberus.js:214–239`, Character 116–155, Builder 472–485. Cerberus reads `source` as a string and `subclass` as a name, while ClassLevel has a source object and `subclassName`. An XPHB Fighter was inspected as PHB. Champion received no separate report. XPHB Alert also resolved as PHB. | Pass canonical class, subclass and feat identifiers into the inspector and builder. Assert the report's source equals the selected source. |
| 26 | **Run** · Character 641–660 and 893, Controller 701–709. Completing a pending feature after JSON reload causes `this.source.toJSON is not a function`. A custom feature has a null source and causes the feature sources handler to return 500. | Rehydrate nested source references and assign explicit custom origins. Test creation, reload, completion, second save and source retrieval. |
| 27 | **Review** · Character 263–268, 713–727, Controller 659–738, `models/TracedModifier.js:230–259`. Save proficiency ignores its source. Proficiency and speed often store only a base, so the API cannot explain their origin. REPLACE adds to the base just like STACK. Conditions are recorded but never evaluated. | Specify replacement and conditional semantics with tests. Preserve sources for base grants, manual overrides and derived values. Return a 4xx for unknown trace attributes. |
| 28 | **Run + review** · Creator 1393–1570, Builder 84–93 and 439–470. The review checkmark accompanies local string processing. It never calls the inspector. Pending choices have no completion flow, the allowed ASI levels are computed but unused, and non-spell grants can be detected without changing the character. A level-1 Fighter with Tough stayed at 10 HP. | Build a non-persisting preview with the server builder. Show unresolved choices and prerequisites, validate choices and apply each grant once. Make optional rules explicit. |
| 29 | **Browser + review** · Creator 188–206, 821–879 and 1354–1391. Six initial scores of 10 show 27 points left instead of 15. Values outside 8–15 cost zero. Overspending is accepted. Standard array can be edited freely. Neither scoring mode nor ruleset is submitted. | Initialize from the current inputs. Validate the chosen mode on both sides and keep manual scores separate. Make the edition selector affect data selection or remove it. |
| 30 | **Review** · Creator 451–485, 517–558, 898–935 and 1038–1081. Changing class, level or race rebuilds dropdowns without clearing or reconciling the selected objects. Equipment and spells can carry over between casters. Late responses can overwrite newer choices. | Invalidate dependent selections immediately, preserve only legal choices and ignore stale responses. Switch classes and lower a level before saving. Compare visible controls with the submitted payload. |
| 31 | **Browser** · Creator 956–1035, Builder 576–586. Wizard defaults showed four items. Only the radio change handler populates the submitted array. Leaving defaults alone submitted an empty array and saved zero items. Fallback parses only the first text option. | Submit the same selection map the summary reads. Resolve all defaults on the server when choices are omitted. Test untouched defaults, automatic groups and an explicit alternate. |
| 32 | **Run + review** · Builder 588–614 and 787–845, `controllers/apiController.js:363–452`. Background gear is an array of groups, but the builder reads it as a single object. Special items, categories, money and contents are skipped. XPHB Wizard option B contains only a value and yields no gold. Source suffixes are dropped. | Share a structured equipment resolver between preview and build. Preserve source, quantity, special entries and currency. Compare PHB Soldier and both XPHB Wizard choices. |

## P1 · Spell selection and catalog identity

| ID | Evidence and impact | Repair and acceptance check |
|---|---|---|
| 33 | **Run** · `models/SpellListResolver.js:350–380`. Of 6,900 class and subclass level combinations, 15 threw `spells is not iterable`. All were XPHB Bard, College of the Moon (FRHoF), levels 6–20. The prepared entry has nested daily uses. | Parse arrays and frequency objects. Preserve level, frequency and source. Require zero exceptions across the sweep and check the level-6 grant. |
| 34 | **Run** · `models/SpellListResolver.js:306–349,490–507,534–604`. Seven variants have a positive selection count and unlocked slots but no list. These include Eldritch Knight, Arcane Trickster and Spellcaster Sidekick. The resolver filters by base class name. Of 396 filtered spell names, 17 have no raw match, including Tiny Hut. | Resolve subclass spell lists, explicit choices and aliases. Check both editions. A PHB Eldritch Knight at level 3 requests two cantrips and three spells but currently offers zero of each. |
| 35 | **Run** · `models/Cerberus.js:384–399,449–493`, Builder 94–135, Controller 1245–1268. A level-1 Tiefling gets Hellish Rebuke and Darkness despite dataset gates at 3 and 5. A level-1 Boros Legionnaire Fighter gets nine leveled spells prepared, including a level-5 spell, from an expanded list. | Distinguish available, innate, known and always-prepared spells. Apply level and usage limits once, including when rendering. Avoid granting every spell mentioned in a block of text. |
| 36 | **Review** · Builder 690–780, Creator 1115–1140 and 1251–1326. Empty selections skip spellbook and slot initialization. Wizards prepare every selection when a formula exists, while fixed prepared progressions are skipped. Class and level restrictions are not checked on save. Zero maxima act as unlimited in the picker. | Initialize casting separately from picks. Validate eligibility and counts against the resolver. Keep preparation independent of book size. Include subclass lists and always-prepared grants in the UI. |
| 37 | **Run** · `controllers/apiController.js:82–103,189–218`, `models/SpellListResolver.js:490–507`. The spellbook collapses names before source filtering. Only 13 of 391 XPHB records survive. All 391 have entries in this checkout. Wizard lists for different editions also use the same name-only lookup. | Keep name plus source as the key through lookup, selection and storage. Filter by source before any display grouping. Check Fireball separately for PHB and XPHB. |
| 38 | **Run + review** · `data/loader.js:925–936`, Creator 461–480 and 526–545. Seven named subrace lookups returned another record. Eladrin MTF resolved to DMG. Parent identity is omitted. Five unnamed records can display as undefined, and Amonkhet has its parent only under `_copy`. | Resolve inherited fields, match both parent and child IDs, and display a meaningful default label. Filter subclasses by parent source as well. |
| 39 | **Run + review** · `data/loader.js:106–264,273–348`, Controller 20–23. Zero unresolved entry references does not mean inheritance is resolved. For example, 26 backgrounds carry `_copy` without entries. The creator excludes 47 lineage-tagged race records. Feat origins keep the first source only even when several backgrounds grant Alert. | Test inherited data separately from embedded references. Define eligibility for lineage records and support multiple origins or label the API as returning a single example. |
| 40 | **Run** · `controllers/apiController.js:25–47`. Supplying a search query replaces the already-filtered collection. Searching war within Fighter subclasses returned 15 non-Fighter results out of 18. Searching magic within EI returned 26 unrelated rows out of 42. | Apply all predicates to the same collection. Test each filter alone and in combination. |

## P2 · UI and maintenance

| ID | Evidence and impact | Repair and acceptance check |
|---|---|---|
| 41 | **Run + review** · Sheet JS 840–960, `utils/parser.js:867,1042`. The tooltip passes individual numbers to helpers that expect an item object. A backpack's weight formatted as an empty string instead of 5 lb. Late hover responses can replace the current tooltip. | Pass the full item and update only the active hover target. Test rapid movement between items. |
| 42 | **Review** · `views/character.ejs:737–742`, Sheet JS 731–745 and 1090–1098. The sheet checks for the Markdown renderer but never loads `public/js/main.js`. Custom Markdown therefore falls back to tag parsing. Export tables do not escape embedded pipes or multiline cells. | Share a safe renderer and escape Markdown according to context. Check headings, rich notes and table cells in both views. |
| 43 | **Review** · Creator 337–351, 414–458 and 745–793. Moving back leaves steps marked complete. Selecting a race or feat rebuilds the grid and drops the visible filter while the search text remains. Cards are click-only divs. | Derive progress from valid state, keep filtered rows stable, and use native buttons with keyboard focus and selection state. |
| 44 | **Review** · `package.json:7–31`, Controller 6–13 and 754–1080, `server.js:5`. PDF helpers are unreachable from registered routes. Two tracked PDF templates have identical hashes. Unused dependencies include the npm CLI and the replaced flash middleware. | Decide whether PDF export is supported. Remove unused runtime imports and duplicate assets in a separate change after a clean-install check. Keep the two current spell slot tables in sync until replaced with one implementation. |

## Performance results and next steps

### 1. Index repeated lookups during startup

Five alternating pairs of fresh Node processes loaded the same local dataset. Times below are medians. The experiment built first-match maps for exact name and source plus a name fallback in `getItem` and `getSpell`. Map construction is included in the indexed timings.

| Measurement | Existing implementation | In-memory experiment |
|---|---:|---:|
| Entire loader | 1,931 ms | 550 ms |
| Link inspection within loader | 1,597 ms | 221 ms |
| Level-20 PHB Wizard context, typical time within a process | 5.26 ms | 0.56 ms |

The loader reduction was **71.5%**. Both modes produced 6,994 linked targets and matching SHA-256 digests of the ordered target lists and sampled Wizard results. This checks output parity on that workload. It cannot establish correctness for untested inputs. The context benchmark used 30 calls per process and the upper middle sample, then the median across processes.

- `data/loader.js:698–835,1050–1077` repeatedly scans catalogs during link inspection. Reuse the existing cache where its keys and duplicate handling agree with the tested order. Add an index for `getItemByName` too. Test exact and fallback behavior separately before tightening source selection.
- Index class and subclass features by parent and source, sorted by level. Avoid duplicate feature scans in Cerberus. Measure retained heap as well as CPU before adding more indexes.
- Repeated `loadAll()` calls already return immediately after startup. Removing them alone will not deliver this gain.

### 2. Avoid scanning other players' files

Measured `Character.loadAllForPlayer` using synthetic copies of a roughly 42 KB Wizard save in a temporary directory. The same 10 records matched each time. Each median excludes one warm-up and includes 11 calls.

| Total JSON files | 10 | 100 | 500 | 1,000 |
|---|---:|---:|---:|---:|
| Hall model time | 2.81 ms | 19.00 ms | 73.44 ms | 146.45 ms |

The method is declared async but loops over synchronous file reads and JSON parsing. This blocks other requests. Keep small per-player summaries containing ID, name, level, class and race. Update them on create, rename and delete, and support rebuilding from authoritative saves. Load the full character only on demand. An indexed SQLite summary table is another option if changing storage is acceptable. Test that unrelated files no longer affect the number of reads. Switching to unbounded parallel reads would still parse every file.

### 3. Reduce network and browser work

Local GET requests against the isolated app, no session cookie, one warm-up then 11 sequential samples per path. Timings include reading the response body. The gzip column is a local size estimate using Node zlib. These are development measurements, not production latency targets.

| Route | Median | Body bytes | Gzip estimate |
|---|---:|---:|---:|
| `/` | 7.70 ms | 1,301 | 661 |
| `/createCharacter` | 30.55 ms | 1,527,269 | 319,142 |
| `/api/spellbook` | 17.77 ms | 665,482 | 149,925 |
| `/api/spellbook?name=fireball` | 10.63 ms | 2,793 | 1,050 |
| `/api/items` | 39.65 ms | 2,414,811 | 538,480 |
| `/api/items?q=bag` | 11.71 ms | 78,342 | 19,458 |
| `/api/spells/context/Wizard/20` | 13.30 ms | 78,515 | 7,891 |
| `/api/equipment/class/Fighter` | 7.20 ms | 1,868 | 556 |

1. **Creator** · Controller 16–65 and Creator 296–304, 1604–1610. Step 1 built 573 option cards and 11,432 DOM elements before any selection. Send short labels, sources and IDs. Render only the active step, fetch descriptions on demand and update selection classes in place. Move static JS out of EJS. Serve compressed, versioned catalog assets. Compare initial bytes, element count and interaction latency.
2. **Catalog** · `controllers/apiController.js:82–224,504–539`, `data/loader.js:1085–1093`. Every spellbook query formats the entire catalog. Search serializes entries for each row and several tooltip types synchronously reread JSON. Build normalized search text and formatted records once per dataset version. Filter and paginate before serialization. Cache tooltip requests by type, name and source. Keep user-specific responses out of shared caches.
3. **Spellbook UI** · `public/js/spellbook.js:135–265,298–311`. Every filter rebuilds every matching page and listener. Render the active spread and neighboring pages, delegate clicks and load full descriptions when a card opens. Retain the existing debounce.
4. **Portraits and saves** · Controller 122–123, 412–413 and 463–470, Sheet JS 28–38 and 678–691. A character without a portrait produced a 3,530,305-byte Markdown file because each export rereads and embeds a 2.6 MB default PNG. Use a small cached default or make embedding optional. Resize uploads, store them separately from JSON, and send only changed fields. Return an ID or revision when the UI immediately navigates or reloads.
5. **Request processing** · `server.js:30–51`, `models/User.js:17–41`. Both body parsers allow 50 MB globally. Scope limits to route needs. Separate public static catalog requests from session work where appropriate. Replace full synchronous account scans with indexed lookups and a uniqueness constraint as user count grows. Profile with logged-in traffic before changing session storage.

## Delivery order and regression gates

| Stage | Scope | Ready when |
|---|---|---|
| 1. Protect existing records | 01–07, 14–17 | Fixtures for owner, guest, second account and legacy records pass. Failed writes preserve the previous file. A one-field edit changes only that field and its revision. |
| 2. Restore usable editing | 08–13, 21–22, 26 | Browser tests cover edit, cancel, save, reload, export, sign-out and a second save. Check the response and the file, including false, zero and empty values. |
| 3. Resolve identity and rules | 18–20, 23–25, 27–40 | Test PHB and XPHB separately. Validate declared feature identities and sources, spell levels and options, HP and all starting gear. Preview and persisted totals agree. Run the full sweep. |
| 4. Improve performance | Lookup indexes, Hall summaries, smaller responses, then 41–44 | Compare each change independently. Require matching expected outputs, measure heap and event-loop delay, and repeat the same workload with concurrent signed-in clients and representative storage. |

The lookup experiment can proceed independently once source-selection fixtures exist. Preserve a copy of the current results before changing game rules, since intentional data fixes will change the digest.

## Reproduction

Run from the repository root with installed dependencies. The diagnostic reads the bundled catalogs and builds synthetic characters in memory. It does not start a server, modify accounts, or read saved player characters. The current script measures the integrated indexes. For a baseline, use the original revision in a separate checkout.

```bash
node scripts/audit.js
node scripts/audit.js --sweep
node test-loader.js
node test-feature-select.js
node test-cerberus.js
```

- The diagnostic prints observations, including known failures. Its exit code indicates whether the diagnostic ran. The sweep checks 30 class records and 315 subclass records at levels 1 through 20. A returned context can still contain incorrect data.
- All three standalone scripts exited zero. Cerberus reported 28 assertions passed. The other two mainly print examples and catch errors without setting a failure exit code. At the original revision, `npm test` exited 1 by design. Wire assertions into the package test command and add isolated HTTP and browser fixtures.
- To repeat the browser check, use a disposable data directory and session store. Sign up and log in, choose PHB Elf, Wizard 5, Soldier, Intelligence 16, leave equipment defaults untouched, select Acid Splash and Absorb Elements, and create. Compare the wizard summary with the saved record. Set one used level-1 slot and one death save, save, reload, clear the death save and save again. Compare both files and the sheet. Use a name with an apostrophe to check the Hall action.
- HTTP and Hall timings used separate temporary fixtures. The diagnostic measures loader performance and model checks. Timings vary with hardware, filesystem cache and load. The audit did not cover every legal character combination, every browser, live migrations or production concurrency.
