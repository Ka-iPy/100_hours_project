# 100 Hours Project — D&D 5e Character Creator

A full-featured **D&D 5e character creator** built on top of the [5etools](https://5e.tools/) dataset, with a **traceable attribute system**: every number on your character sheet knows exactly where it came from.

See the [rules and resources guide](RULES.md) for edition choices, encounter controls, coverage limits and audit commands.
See the [full automation backlog](AUTOMATION_BACKLOG.md) for remaining work and the per-record inventory.

## Features

- **8-step character creation wizard**
  1. Name & identity
  2. Race (with subrace support)
  3. Class, subclass & starting level
  4. Background
  5. Ability scores & racial ASIs
  6. Starting equipment — pick between options (rapier *or* shortsword…) with weight/value breakdowns
  7. Spellcasting selection — cantrips + per-level spell pickers for known, prepared, and half-caster classes
  8. Review with **Cerberus** integrity inspection (auto-granted spells, missing prerequisites, etc.)

- **Traceable attributes** — every attribute is a `TracedValue`/`TracedModifier` carrying its origin (RACE, SUBRACE, BACKGROUND, CLASS, SUBCLASS, FEAT, ASI, MAGIC_ITEM, …). Query where any number came from via `GET /api/character/:id/sources/:attr`.

- **Full character sheet** — tabs for attributes & skills, inventory & equipment, features & biography, spells (with slot tracking), and custom notes. Every spell/feature name is a tooltip with full 5etools-formatted text (via a ported `Parser`/`Tags`).

- **Markdown export** — download a printable Markdown character sheet.

- **Auth** — signup / login with bcrypt password hashing and SQLite-backed sessions.

- **All D&D content** — races, subclasses, backgrounds, feats, spells, items, and character creation options straight from the 5etools JSON data, with source-tagged versions (PHB, XPHB, TCE, …).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express 5 (ES Modules) |
| Views | EJS templating |
| Storage | JSON files in `data/users.json` and `data/generated/characters/` |
| Sessions | `express-session` + `better-sqlite3` (session DB lives in `~/.dndvault-sessions.db`) |
| Auth | `bcrypt` |
| Extras | `morgan` (logging) |

## Getting Started

For offline play, see the [desktop build and profile guide](DESKTOP.md) or the [Android project and build guide](ANDROID.md).

### Prerequisites

- Node.js **≥ 20** (project developed on Node 26)
- npm

### Installation

```bash
npm install
```

### Configuration

Copy the environment file if it does not exist:

```bash
# config/.env
PORT=3000
```

Set `SESSION_SECRET` in the process environment to keep sessions valid across restarts. Without it, the server generates a new random key at startup. Keep secrets outside tracked files. The wizard, character sheets, exports and source queries require login. Only the owner can access a character.

The app uses a single writer process. Hall summaries are indexed in memory on the first request and updated on saves and deletes. Restart after editing files externally. The wizard page is cached until restart.

For legacy data, `node migrate-data.js` prints a dry run. Back up accounts and characters before running `node migrate-data.js --apply` with the app stopped. Unmatched or ambiguous owners remain unresolved.

### Run

```bash
# Development (auto-reload via nodemon)
npm run dev

# Production
npm start          # node server.js
```

Then open http://localhost:3000. Every login starts in the Player character hall. Open the arrow beside your name to **Switch to DM**, **Switch to Player**, or **Log out**. Characters and campaigns stay on the same account.

### Host a campaign on your LAN

1. Run `npm start` on one computer and keep it running during play. Sign in, open the menu beside your name, and choose **Switch to DM**. Create a campaign on your dashboard.
2. Share the address shown under **Invite players** that matches your Wi-Fi or Ethernet network, plus the invite code. If needed, allow the server port (default TCP 3000) through the host firewall for your private network.
3. Players open that address in a browser on the same LAN, sign in or register on the host, then select **Join campaign** in their character hall. New players create a character on the host first. Refresh the campaign page to see changes.

The host stores accounts, characters, campaigns and notes locally. Standalone desktop and Android saves are separate. Replacing a code prevents new joins with the old code and keeps existing members.

Use a trusted network: the browser server uses plain HTTP and listens on all IPv4 interfaces by default. Avoid port forwarding and use unique local passwords. Set `HOST` in `config/.env` to a specific private IPv4 address to restrict the listener, or `127.0.0.1` for this computer only.

> **Note on first boot:** the data loader parses the full 5etools dataset at startup. Startup takes a few seconds.

### Run a session from the DM screen

Choose **Switch to DM** and select a campaign name to open its DM screen. **Party & invites** opens the roster, invite code, server addresses and private campaign notes. Use **New campaign** above the list to start another game.

On phones, the tabs switch between the party or turn order, the scene or battle map, and the last tool you opened. **Tools** lists all tools. On a larger screen, drag the panel dividers to resize them or close the drawer for more space.

1. In **Prep**, add scenes, write read-aloud text separately from secrets, and attach NPCs, maps or encounters. Type `@` and part of a name to link a reference.
2. In **Explore**, use **Show to players** to share read-aloud text. Open **Player display** to preview what players can see. The table starts blank. Press `B` to toggle blanking. Anyone with an enabled projector link can view the table until you revoke or replace the link.
3. In **Combat**, launch an encounter or start a quick fight. Enter initiative or roll for the party, then use **Begin** and **Next turn**. Select **−** or **+** beside a character’s HP to preview damage or healing. The preview includes defenses and temporary HP. End the fight to record XP, treasure and a recap. Table HP and awards stay with the campaign copy.
4. Check **Saved** before leaving. Open the save status to review versions or resolve simultaneous edits. **Settings** offers a private campaign export that includes notes, history and media.

To share a map, select **Show map** or **Player display → Show live map**. New maps start fully covered. Choose **Reveal all and share** to show the whole map, or **Keep fog and share** and paint visible squares with **Reveal fog**. DM-only tokens stay hidden. Players open **View table** in their campaign. If the preview is black, check whether the table is blank. If the map is a solid dark color, check the fog.

Maps open fitted to the session panel. Drag in **Pan map** mode and use the wheel, pinch, or **−** and **+** to zoom. **Fit** or `0` recenters the whole map. Press `F` to expand the map and `Esc` to return. During combat, the map header shows the round and whose turn it is. Select the name to return to the fight.

While editing, pan with two fingers, Space and drag, or the middle mouse button. A focused map also supports the arrow keys. Press `Esc` before releasing a stroke to cancel it. Select **Pan** to finish using a tool. **Measure** keeps the distance visible while you zoom. Measurements, zoom and pan stay local to the DM screen.

- **+ Token** adds a single marker or lets you place the party or enemies as a group. Pick an edge and review the preview. Existing tokens stay in place. New tokens default to **DM layer only**. Clear that option for tokens you want players to see in revealed cells.
- **Place token** lets you pick a cell. **Move tokens** lets you drag markers. In **Pan map**, tap a token to see its AC and HP, apply damage or healing, or add a condition. Tap an empty cell to deselect.
- During combat, press `L` or use the target button beside **Fit** to find the active participant. The same button in the map tools list finds individual tokens.
- **Edit shapes** lets you drag a template to move it or select it to change its shape, endpoints or size. Use the list in map tools to choose among overlapping templates.

Press `/` or `Ctrl/⌘ K` to search. Campaign results are available while the books load. Use the arrow keys and Enter to open a result, then Escape to go back. Press `J` to jot a note, `R` to select the dice formula and `N` to advance combat. Rolls are private until you select public rolls.

Players can open **Inventory** on a character sheet and select a weapon to see its damage, properties and any mastery from that printing. **Back** returns to the same place after following a linked rule.

## Project Structure

```
├── server.js              # Express entry point
├── config/.env            # Environment variables
├── routes/                # Express routers (main, auth, api)
├── controllers/           # Request handlers
├── models/                # Domain models & business logic
│   ├── Character.js       # Character + Spellbook models
│   ├── CharacterBuilder.js# Builds characters from wizard input
│   ├── Cerberus.js        # Integrity inspector (source tracking checks)
│   ├── SpellListResolver.js # Class spell lists, slots, prepared counts
│   ├── TracedModifier.js  # Traceable attribute/value system
│   └── User.js            # User auth model
├── utils/
│   ├── parser.js          # 5etools Parser + Tags (rendering helpers)
│   └── featureSelectability.js
├── data/                  # Read-only 5etools data (races, classes, spells…)
│   ├── loader.js          # Singleton data loader + relationship maps
│   └── generated/         # Generated characters (do not edit)
├── views/                 # EJS templates (+ partials)
└── public/                # Static assets (CSS/JS)
```

## API

### Web routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | Landing page |
| GET | `/login`, `/signup` | Auth pages |
| GET | `/hall` | Character gallery (auth required) |
| GET | `/createCharacter` | Character creator wizard |
| POST | `/createCharacter` | Create character (auth required) |
| GET | `/character/:id` | Character sheet |
| GET | `/character/:id/markdown` | Markdown export |
| PUT | `/character/:id` | Update character |
| DELETE | `/character/:id` | Delete character |
| POST | `/signup`, `/login`, `/logout` | Auth actions |

### JSON API

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/spells/context/:className/:level` | Spell selection context (lists, slots, prepared counts) |
| GET | `/api/spellbook` | Spellbook rendering data (Parser-formatted) |
| GET | `/api/equipment/class/:className` | Starting equipment choices |
| GET | `/api/lookup?type=&name=&source=` | Entity lookup with source links |
| GET | `/api/character/:id/sources/:attr` | Trace which sources contributed to an attribute |
| GET | `/api/:collection?q=term` | Query any loaded data collection |

## Data Architecture

- **`data/loader.js`** is a singleton that loads the 5etools JSON files at startup and exposes typed lookups:

  ```js
  loader.getRace(name, source);
  loader.getClass(name, source);
  loader.getBackground(name, source);
  loader.getFeat(name, source);
  loader.getSubclass(className, subclassName, source);
  ```

- It also builds **relationship maps** used by the inspector: `featOrigins`, `subraceParents`, `classFeatureParents`, `subclassFeatureParents`.

- **Catalog files are read-only.** Accounts use `data/users.json`. Character records use `data/generated/characters/`.

- The base-item data lives in `data/items-base.json` (`baseitem` array) and is merged into the item catalog at load time — basic gear (rapier, leather armor, …) and magic items are addressable through the same lookups.

## Building Characters Programmatically

```js
import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";

await loader.loadAll();

const builder = new CharacterBuilder(loader);
const character = builder.build({
  name: "My Character",
  race: "Goliath",
  raceSource: "XPHB",
  classes: [{ name: "Fighter", source: "PHB", level: 1 }],
  backgrounds: [{ name: "Soldier", source: "PHB" }],
  selectedCantrips: [{ name: "Guidance", source: "PHB" }],
  selectedSpells: [{ name: "Aid", source: "PHB", level: 2 }],
  equipmentChoices: [{ groupIndex: 0, choiceKey: "b" }],
});
await character.save();
```

## Tests

Run `npm test` for the regression, loader, feature and Cerberus scripts. Regression tests set `CHARACTER_DIR` to an isolated temporary directory before importing the character model.

```bash
node test-loader.js
node test-feature-select.js
```

`test-loader.js` verifies the whole dataset loads with zero unresolved references.

With Chromium and a matching ChromeDriver on your path, run `node scripts/audit_dm.js` to test campaigns, the DM screen, map gestures, token placement, conditions, player HP and inventory. The audit uses temporary saves and a loopback server. It checks the pixels of the player map before and after token reveals and fog edits, then verifies that blanking revokes access to the image.

Add `--screens` to keep screenshots in a temporary folder. Add `--stress` to populate 300 extra scenes and time event handling and layout for searches, typing, dice, grid changes and combat turns with and without the map. These local timings exclude network requests and paint.

I should get back to this.

Run `node scripts/audit.js --sweep` for diagnostic timings, catalog checks and all class and subclass spell contexts at levels 1–20. [AUDIT.md](AUDIT.md) records the pre-fix baseline and remaining work.

## Credits & License

- Game data and the `Parser`/`Tags` rendering code are ported from [5etools](https://5e.tools/) (content © Wizards of the Coast; 5etools data licensed under CC-BY; see 5etools licenses).
- This project is a learning project — not affiliated with Wizards of the Coast.
