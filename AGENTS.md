# AGENTS.md

## Project Overview
**100 Hours Project** - D&D 5e Character Creator with Traceable Attribute System
- **Stack:** Node.js, Express 5, EJS, JSON file-based storage
- **Module System:** ES Modules (import/export)
- **Entry Point:** `server.js` on port 3000

---

## Build, Run & Test Commands

```bash
# Install dependencies
npm install

# Run development server with auto-reload
npm run dev

# Run the full test suite (all root test-*.js scripts, isolated per process)
npm test

# Run a single test file (using Node directly)
node test-loader.js
node test-feature-select.js

# Run audit scripts
node scripts/audit_coverage.js
node scripts/audit_runtime.js
node scripts/audit_revised.js
node scripts/audit.js --sweep

# Run the server in production
node server.js
```

### Key Environment Variables (in `config/.env`, untracked)
```
PORT=3000
SESSION_SECRET=<random-secret-for-persistent-sessions>
ENABLE_COMBAT_UI=true   # Optional; hides combat controls on the sheet when unset
```

---

## Code Style Guidelines

### ES Modules (Required)
- Use `import/export` syntax throughout
- Include `.js` extension in all relative imports
- Example: `import loader from "./data/loader.js";`

### Import Organization
1. External packages (express, bcrypt, etc.)
2. Internal modules (controllers, models, routes)
3. Relative utilities
4. Order with empty line between groups

```javascript
import express from "express";
import bcrypt from "bcrypt";
import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
```

### File Naming Conventions
| Type | Convention | Example |
|------|------------|---------|
| Routes | `nameRoutes.js` | `mainRoutes.js` |
| Controllers | `nameController.js` | `characterController.js` |
| Models | PascalCase | `Character.js`, `User.js` |
| Utilities | `snake_case.js` | `featureSelectability.js` |
| Data Loader | `loader.js` (singleton) | `data/loader.js` |

### Class Conventions
- Use `export class ClassName` pattern
- Static factory methods: `static fromJSON(json)`, `static race(...)`
- Instance methods follow verb-noun: `calculate()`, `getPrimarySource()`, `addSource()`
- Always implement `toJSON()` and `fromJSON()` for serialization

### Data Models
- Character attributes use traced values (see `TracedValue`, `TracedModifier`)
- Source tracking required: every attribute must know its origin
- JSON serialization for all persisted data

### Error Handling
- Controllers: try-catch with appropriate HTTP status codes
- Return `{ error: message }` for JSON APIs (keep stack traces in server logs)
- Use `console.error()` for logging server errors
- Flash messages for user-facing errors: `req.flash("error", "message")`

### Routes Pattern
```javascript
export default {
  routeName: async (req, res) => { /* ... */ },
};
```
Export controller functions as an object; import with:
```javascript
import characterController from "../controllers/characterController.js";
characterController.routeName;
```

### Response Patterns
- Render EJS views: `res.render("viewName", { data })`
- JSON APIs: `res.status(code).json(data)`
- Redirects: `res.redirect("/path")`
- Flash then redirect: `req.flash("success", "msg"); res.redirect("/path");`

---

## Directory Structure

```
100_hours_project/
├── server.js              # Express app entry point
├── package.json           # Dependencies & scripts
├── config/.env            # Environment variables
├── routes/                # Route definitions
├── controllers/           # Request handlers
├── models/                # Data models & business logic
│   └── rules/             # Rules engine, modifiers, encounters, coverage & evidence
├── scripts/               # Test runner (test.js) and audit scripts
├── tests/                 # Shared test helpers (e.g. encounter.js)
├── utils/                 # Shared helpers & 5etools parser
├── data/                  # 5etools JSON data + loader.js
│   ├── users.json         # Runtime account store (untracked)
│   └── generated/         # Generated character files (untracked)
├── views/                 # EJS templates
│   └── partials/          # Header/footer, rules, encounter & sheet partials
└── public/                # Static CSS/JS assets and images
```

---

## Key Patterns

### Source References (TracedModifier.js)
Every character attribute tracks its source using `SOURCE_CATEGORIES`:
- `RACE`, `SUBRACE`, `BACKGROUND`, `CLASS`, `SUBCLASS`
- `FEAT`, `ASI`, `MAGIC_ITEM`, `CHAR_CREATION_OPTION`, `VARIANT_RULE`

### Data Lookup Pattern
```javascript
loader.getRace(name, source);        // source defaults to 'PHB'
loader.getClass(name, source);
loader.getBackground(name, source);
loader.getFeat(name, source);
loader.getSubclass(className, subclassName, source);
loader.getCharCreationOption(name, source);
```

### Character Building
```javascript
const builder = new CharacterBuilder(loader);
const character = builder.build({
  name: "My Character",
  race: "Goliath",
  raceSource: "XPHB",
  classes: [{ name: "Fighter", source: "PHB", level: 1 }],
  backgrounds: [{ name: "Soldier", source: "PHB" }],
});
await character.save();
```

### Data Relationship Maps
- `loader.featOrigins` - Map<featName, {type, name, source}>
- `loader.subraceParents` - Subrace → parent race
- `loader.classFeatureParents` - Class feature → class
- `loader.subclassFeatureParents` - Subclass feature → subclass

---

## Testing Guidelines
- `npm test` runs `scripts/test.js`, which executes every root `test-*.js` file in its own isolated Node process (shared helpers live in `tests/`).
- Include `await loader.loadAll()` before accessing data.
- Persistence tests should isolate `CHARACTER_DIR` to a temporary directory.

---

## API Routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | Landing page |
| GET | `/login`, `/signup`, `/hall` | Auth pages |
| GET | `/createCharacter` | Character creator form (auth required) |
| POST | `/createCharacter/preview` | Non-persisting character preview (auth required) |
| POST | `/createCharacter` | Create character (auth required) |
| GET | `/character/:id` | Get character (owner only) |
| GET | `/character/:id/markdown` | Export character as Markdown (owner only) |
| PUT | `/character/:id` | Update character or apply `ruleAction` (owner only) |
| PUT | `/character/:id/advance` | Advance character (owner only) |
| DELETE | `/character/:id` | Delete character (owner only) |
| GET | `/api/sidekicks` | List eligible CR ≤ ½ sidekick stat blocks |
| GET | `/api/:collection?q=term` | Query data |
| GET | `/api/character/:id/sources/:attr` | Trace attribute sources (owner only) |

---

## Important Notes

1. **Data files are read-only** - 5etools JSON data lives in `data/` and is loaded at startup
2. **Runtime files are untracked** - `data/generated/characters/`, `data/users.json`, and `config/.env` are gitignored; session DB lives at `~/.dndvault-sessions.db`
3. **Session secret** - Uses `process.env.SESSION_SECRET` with a random fallback per restart
4. **Tests & audits** - 51 root `test-*.js` scripts run via `npm test`; coverage/evidence tracked in `AUTOMATION_BACKLOG.md`, `models/rules/ReviewedRules.js`, and `models/rules/RuleEvidence.js`
5. **Combat UI flag** - Combat controls on the character sheet require `ENABLE_COMBAT_UI=true`
