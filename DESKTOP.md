# Character Vault desktop

The desktop app runs offline. Each profile opens in the Player character hall. Use the arrow beside your name to switch between Player and DM or log out to the picker. Use **Vault → Profiles** (Ctrl+Shift+P, or Cmd+Shift+P on macOS) to open another profile alongside it. Selecting an open profile focuses its window. Close all windows to quit. For LAN play, use the browser server.

Profiles separate rosters, character access and browser storage. They have no passwords. Anyone with access to this OS account can open any local profile. Use separate OS accounts for private play. Browser accounts and characters stay in the web app. A matching profile name does not import them.

## Run the Linux build

From the repository root after building, run the following commands.

```sh
chmod +x "dist/Character Vault-1.0.0.AppImage"
"./dist/Character Vault-1.0.0.AppImage"
```

On systems without FUSE, use `APPIMAGE_EXTRACT_AND_RUN=1 "./dist/Character Vault-1.0.0.AppImage"` or run `./dist/linux-unpacked/character-vault` alongside its resource files. The end user does not need Node, npm, a separate server or an internet connection.

## Develop and build

Use Node 22.12 or newer and npm. Node 26 was used for the Linux build. Run these commands in the repository root. The first install and packaging run need network access to download tools.

```sh
npm ci
npm run desktop:install
npm run desktop
```

The development launcher uses the shared application source and root dependencies. The desktop shell has its own locked dependency tree under `desktop/`. Browser-only SQLite sessions and bcrypt login are excluded from desktop packaging. Use `npm start` for the web app.

Quit the development app before packaging. Use `npm run desktop:pack` for a quick unpacked build or `npm run desktop:build` for the host's default package. Outputs are in `dist/`, which is ignored by Git.

| Build host | Explicit build command | Output |
| --- | --- | --- |
| Linux x64 | `npm run desktop:build -- --linux --x64` | AppImage |
| Windows x64 | `npm run desktop:build -- --win --x64` | NSIS installer |
| macOS Apple silicon | `npm run desktop:build -- --mac --arm64` | DMG |

Only Linux x64 has been tested. For Intel Macs replace `--arm64` with `--x64`. Version, icons, packaged file list and targets live in `desktop/package.json`. The local build is unsigned. Before public distribution, configure platform signing and notarization as applicable and verify redistribution permissions for the bundled rules data and artwork.

## Storage and backups

Close all windows and copy both `profiles.json` and the `characters/` folder together. Profiles have stable IDs referenced by their character files. Restore the pair together with the app closed. Keep backups outside the install and build folders.

The default data directory is Electron's userData folder for Character Vault.

| OS | Typical location |
| --- | --- |
| Linux | `~/.config/Character Vault/` or `$XDG_CONFIG_HOME/Character Vault/` |
| Windows | `%APPDATA%\Character Vault\` |
| macOS | `~/Library/Application Support/Character Vault/` |

The desktop app starts its own Express listener on a random loopback port. Each window uses a separate in-memory partition and a temporary window credential. The profile picker can create and open players. Player windows use the same character ownership checks as the web app. The desktop app does not read the web server's session database or browser account file.

## Check a release

1. Run `npm test` for the project suite. Run `node test-desktop-profiles.js` for profile routing and persistence alone.
2. Start a packaged build. Create two profiles and leave both open.
3. In one window save a draft. Reload the other Hall and verify it stays empty.
4. Reopen the first player from the picker and verify it focuses their existing window.
5. Close all windows. Relaunch, open the first player and resume the draft.
6. Check that the packaged archive excludes `data/users.json`, generated characters, environment files and the local profile store.
