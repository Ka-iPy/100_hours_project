![Character Vault — Dungeons & Dragons 5e character sheets, campaigns and live maps](docs/images/character-vault.png)

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> ·
  <a href="#players">Players</a> ·
  <a href="#dungeon-masters">Dungeon Masters</a> ·
  <a href="#live-maps">Live maps</a> ·
  <a href="#development">Development</a>
</p>

**Character Vault** is a D&D 5e character builder and campaign manager. Trace a saving throw back to the choices that shaped it, run an encounter from the DM screen, and reveal the next room on your players’ phones.

| How you play | Where to start | Where your saves live |
| --- | --- | --- |
| **Together on Wi-Fi** | [Host a browser game](#host-a-campaign) | On the host computer |
| **Offline on a computer** | [Desktop app and Linux AppImage](DESKTOP.md) | In a local desktop profile |
| **Offline on a phone** | [Build the Android APK](ANDROID.md) | In the app on that device |

## Quick start

From the repository root, use **Node.js 24 or newer** and npm. The browser server loads the bundled [5etools](https://5e.tools/) catalog on startup.

```sh
npm ci
npm start
```

Open **[localhost:3000](http://localhost:3000)** and create an account. You’ll start in the Player hall. Use the arrow beside your name to **Switch to DM** or return to your characters.

> [!NOTE]
> The browser server listens on all IPv4 interfaces over plain HTTP by default. Use a trusted network and keep the port off the public internet. For this computer only, run `HOST=127.0.0.1 npm start` on Linux or macOS.

## Players

**Why does Rowan have +5 on Dexterity saves?** A Dexterity score of 16 gives the ranger +3. Proficiency adds another +2. Character Vault tracks where modifiers come from, so you can check the math as your character advances.

[![Rowan Ashford’s level 3 ranger sheet showing ability scores, saving throws, skills and features](docs/images/character-sheet.png)](docs/images/character-sheet.png)

- **Build a character.** Choose 2014, 2024 or mixed rules. The eight-step creator walks through identity, ancestry, class, background, abilities, equipment and spells, then checks the build with the Cerberus inspector.
- **Look up a rule during play.** Select a weapon in **Inventory** to see its damage, properties and mastery for that printing. Follow a linked rule and use **Back** to return to the same spot.
- **Keep your sheet current.** Track spell slots, manage equipment, take notes and advance your character. Download a Markdown copy for printing.

See the [rules guide](RULES.md) for edition differences, spell selection and the limits of automation.

## Dungeon Masters

Keep the turn order, active creature and rules library open together. In the encounter below, the DM can check a goblin’s attacks and look up cover without leaving the fight.

[![The Winding Road campaign in combat with initiative on the left, goblin actions in the center and rules on the right](docs/images/dm-screen.png)](docs/images/dm-screen.png)

### Host a campaign

1. **Host** — Keep the [browser server](#quick-start) running. Choose **Switch to DM → New campaign**, then open the campaign. Under **Party & invites**, share the address for your network and the invite code.
2. **Players** — Open that address in a browser on the same network. Sign in or register on the host, create a character there and select **Join campaign** in the hall.
3. **At the table** — Players open **View table** in the campaign. The DM controls what appears from **Player display**. Replacing an invite code leaves existing members in the party.

> [!TIP]
> On a phone, use the host’s address in your browser to join a live campaign. The standalone Android and desktop apps keep separate saves.

### Run a session

| Mode | What to do |
| --- | --- |
| **Prep** | Write scenes, keep secrets separate from read-aloud text and attach NPCs, maps or encounters. Type `@` to link a reference. |
| **Explore** | Share a handout or read-aloud text, reveal the map and preview the players’ view. Rolls stay private until you make them public. |
| **Combat** | Roll initiative, start the round and preview damage or healing with defenses and temporary HP included. End the fight to record XP, treasure and a recap. |

Check **Saved** before leaving. Open the save status for version history or conflicting edits. **Settings** exports a private campaign archive with notes, history and media. Table HP and awards stay with the campaign copy.

### Live maps

Open **Maps**, upload an image or start with a grid, then select **Show map**. New maps start fully covered.

| What players should see | DM action |
| --- | --- |
| The whole map | Choose **Reveal all and share**. DM-only tokens stay hidden. |
| One room at a time | Choose **Keep fog and share**, then paint visible squares with **Reveal fog**. |
| A token in a revealed square | Open the token and clear **DM layer only**. New tokens start private. |
| A blank screen | Press **B**. Press it again to resume the display. |

**Seeing only black or dark blue?** Open **Player display**. If it says **Blank**, select **Show live map** or resume the previous display. If it says **Live** and fog covers every square, reveal part or all of the map.

<details>
<summary><strong>Map tools, table controls and keyboard shortcuts</strong></summary>

On phones, use the tabs for the roster, scene or map, and last tool. **Tools** opens the full list. On larger screens, drag the dividers to resize panels.

| Key | Action |
| --- | --- |
| `/` or `Ctrl/⌘ K` | Search the campaign and rules library. Use arrows and Enter to open a result. |
| `J` · `R` · `N` | Jot a note · Select the dice formula · Advance combat |
| `F` · `Esc` | Expand the map · Cancel a stroke or exit the expanded view |
| `+` · `−` · `0` | Zoom in · Zoom out · Fit the map |
| `L` | Find the active participant during combat |
| `B` | Blank or resume the player display |

- **Pan and measure.** Drag in Pan map mode. While editing, use two fingers, Space and drag, or the middle mouse button. A focused map also accepts arrow keys. Measurements, pan and zoom stay on the DM screen.
- **Place and move tokens.** Use **+ Token** for a single marker or place a group along an edge. Review the preview before placing. In **Pan map**, tap a token to see AC and HP, apply damage or add a condition.
- **Edit shapes.** Drag a template or select it to change its size, endpoints or shape. Use the template list to select overlapping shapes.
- **Project the table.** Anyone with an enabled projector link can view the display. Revoke or replace the link when you finish.

</details>

## Development

The browser app uses Node.js ES modules, Express 5 and EJS. The desktop and Android builds share the character builder, rules and views.

```sh
npm run dev                 # Restart on server changes
npm test                    # Run each root test script in its own process
node scripts/audit_dm.js    # Browser checks with Chromium and ChromeDriver
```

[Desktop builds](DESKTOP.md) · [Android builds](ANDROID.md) · [Rules and resources](RULES.md) · [Automation backlog](AUTOMATION_BACKLOG.md) · [Audit notes](AUDIT.md)

<details>
<summary><strong>Server configuration, storage and migrations</strong></summary>

Set these variables in the environment or in an untracked `config/.env` file.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. Allow it on your private network if players cannot connect. |
| `HOST` | `0.0.0.0` | Bind to a specific private IPv4 address or use `127.0.0.1` for local access. |
| `SESSION_SECRET` | Random on startup | Set a persistent random secret to keep sessions valid across restarts. |
| `ENABLE_COMBAT_UI` | Unset | Set to `true` to show combat controls on character sheets. |

The web app uses bcrypt for passwords and SQLite for sessions at `~/.dndvault-sessions.db`. Accounts live in `data/users.json` and character records in `data/generated/characters/`. Run a single writer process. Restart after external edits to refresh the hall index and cached creator page.

For legacy saves, run `node migrate-data.js` for a dry run. Stop the app and back up accounts and characters before running `node migrate-data.js --apply`. Unmatched or ambiguous owners remain unresolved.

</details>

<details>
<summary><strong>Codebase and character builder example</strong></summary>

| Location | Responsibility |
| --- | --- |
| [server.js](server.js) · [app.js](app.js) | Browser startup and shared Express application |
| [routes](routes/) · [controllers](controllers/) | Requests, permissions and responses |
| [models](models/) · [rules](models/rules/) | Characters, spellbooks, traced modifiers, campaigns and rules |
| [data/loader.js](data/loader.js) | Read-only catalog, base and magic item lookups, and relationships between records |
| [views](views/) · [public](public/) | EJS templates, styles, images and browser code |
| [desktop](desktop/) · [mobile](mobile/) | Electron and Capacitor apps |

Build the sample ranger in memory from the repository root using an ES module.

```js
import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";

await loader.loadAll();
const ranger = new CharacterBuilder(loader).build({
  name: "Rowan Ashford",
  race: "Human",
  raceSource: "PHB",
  classes: [{ name: "Ranger", source: "PHB", level: 3 }],
  backgrounds: [{ name: "Outlander", source: "PHB" }],
  abilityScores: {
    strength: 12, dexterity: 15, constitution: 14,
    intelligence: 10, wisdom: 13, charisma: 8,
  },
});
console.log(ranger.abilityScores.getTotal("dexterity")); // 16
```

The loader provides source-aware lookups such as `getClass(name, source)` and `getSubclass(className, subclassName, source)`. The inspector uses `featOrigins`, `subraceParents`, `classFeatureParents` and `subclassFeatureParents` to follow relationships.

</details>

<details>
<summary><strong>Web routes and JSON API</strong></summary>

Character sheets, exports and source queries require ownership. Campaign management and player displays have separate access checks.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/`, `/login`, `/signup` | Landing and account pages |
| POST | `/signup`, `/login`, `/logout` | Account actions |
| GET | `/hall`, `/createCharacter` | Character hall and creator |
| POST | `/createCharacter/preview`, `/createCharacter` | Preview or save a character |
| GET, PUT, DELETE | `/character/:id` | Read, update or delete a character |
| PUT | `/character/:id/advance` | Advance a character |
| GET | `/character/:id/markdown` | Export Markdown |
| GET | `/campaigns/:id/screen`, `/table/:id` | DM screen and player display |
| GET | `/api/character/:id/sources/:attr` | Trace an attribute to its sources |
| GET | `/api/spells/context/:className/:level`, `/api/spellbook` | Spell choices and spellbook data |
| GET | `/api/equipment/class/:className` | Starting equipment |
| GET | `/api/lookup?type=&name=&source=`, `/api/:collection?q=term` | Look up or search catalog entries |

</details>

<details>
<summary><strong>Focused tests and browser audits</strong></summary>

Run `node test-loader.js` to check catalog references or `node test-feature-select.js` for feature choices. Persistence tests should set `CHARACTER_DIR` to a temporary directory before importing the character model.

The DM audit uses temporary saves and a loopback server. It checks campaigns, map gestures, conditions, player HP and inventory. It samples the image served to players to verify fog and token visibility, then checks that blanking revokes image access.

- `node scripts/audit_dm.js --screens` saves screenshots in a temporary folder.
- `node scripts/audit_dm.js --stress` adds 300 scenes and measures event handling and layout, excluding network time and painting.
- `node scripts/audit.js --sweep` checks the catalog and class and subclass spell contexts across levels 1–20.

</details>

## Credits and licensing

Character Vault began as the **100 Hours Project**. It uses data and adapted `Parser` and `Tags` code from [5etools](https://5e.tools/). See the upstream licenses for attribution and reuse terms. Dungeons & Dragons and its game content belong to Wizards of the Coast. This independent project is unaffiliated with Wizards of the Coast.
