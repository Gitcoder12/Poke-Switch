# Poke-Switch

## Contents

- [Open the website](#open-the-website)
- [Navigate the app](#navigate-the-app)
- [Project structure](#project-structure)
- [Data and artwork](#data-and-artwork)
- [Development checks](#development-checks)
- [Official links](#official-links)
- [Legal and content boundaries](#legal-and-content-boundaries)
- [Archived repository notes](#archived-repository-notes)

An independent Pokémon fan discovery hub for games, movies, animation, manga and comics, toys, trading cards, the Pokédex, regions and community projects.

## Open the website

**Windows:** double-click `run-local.bat` in the project folder. It starts the local website and opens your browser.

Keep the server window open while using the app. Press `Ctrl + C` in that window to stop it.

**Manual start:** open a terminal in this folder and run:

```bash
python -m http.server 8000
```

Then visit **http://localhost:8000**.

You need Python 3 and an internet connection for live Pokédex data. No npm install or build step is required.

## Navigate the app

Use the fixed left navigation to switch between independent screens:

- **Discover** — featured Pokémon, daily field note and quick-launch cards.
- **Game library** — curated main-series and spin-off catalogue, including individual Mystery Dungeon versions and the Japan-only WiiWare Adventure Squad trilogy.
- **Region atlas** — nine expandable region maps with landmark notes and source links.
- **Pokédex** — search, type filters, an artwork gallery, shiny variants when available, sprites, statistics and species entries.
- **Fan universe** — direct links to unofficial community projects, plus a wider fan-game directory.
- **Emulation lab** — project-history notes, emulator engineering learning boundaries and a direct link to EMU-OPS.
- **Mobile games** — official Pokémon mobile-app links.
- **Media & collectibles** — curated discovery directories for films, animation, manga and comics, toys, figures and trading cards.
- **PC wishboard** — local requests and votes plus a message you can copy to Nintendo.

The app changes screens without sending you down one long landing page. On smaller screens, use the menu button in the top bar.

## Project structure

```text
Poke-Switch/
├── index.html
├── run-local.bat
├── assets/
│   ├── css/
│   │   └── styles.css
│   └── js/
│       └── app.js
├── data/
│   ├── catalogue.js
│   └── regions.js
├── tests/
│   └── site.test.cjs
└── .github/
    └── workflows/
        └── site.yml
```

## Data and artwork

- Pokédex records, types, stats and descriptions come from [PokéAPI](https://pokeapi.co/docs/v2).
- Pokémon illustrations and sprite variants use the available files from the [PokéAPI sprites repository](https://github.com/PokeAPI/sprites). A gallery only shows variants returned by the API; images are not artificially upscaled or claimed to be 4K.
- Region maps link to referenced Pokémon Center map products and source collections. Image availability and resolution depend on the original source.
- Game, screen, manga, toy and fan-project directories are curated discovery indexes, not exhaustive catalogues or claims of availability. Check linked publishers, rights holders or retailers for current details.
- PC requests and votes stay in each visitor's browser. They are not sent to Nintendo and are not global vote totals.
- Fan projects are unofficial. Poke-Switch does not host ROMs, game files, scans, episodes, films, toy replicas or copyrighted asset packs.
- Poke-Switch is a catalogue and link directory, not an emulator, streaming service, game launcher, shop or distributor. Nothing listed is playable, watchable, readable or purchasable inside this site.

## Development checks

Use Node.js 22 or later:

```bash
node --check assets/js/app.js
node --test tests/site.test.cjs
```

Poke-Switch is not an official Nintendo or Pokémon product. Official brand names appear as outbound resource links only; the Poke-Switch identity remains the primary brand.

## Official links

- [Official Pokémon website](https://www.pokemon.com/) — the single primary Pokémon portal link.
- [Nintendo Pokémon games catalogue](https://www.nintendo.com/us/store/games/pokemon-games/) — Nintendo's current US store catalogue; availability and regional access vary.
- [PokéCommunity](https://www.pokecommunity.com/) — independent fan community.

## Legal and content boundaries

Poke-Switch is an independent fan discovery index. It is not affiliated with, endorsed by, sponsored by or operated by Nintendo, GAME FREAK, Creatures Inc. or The Pokémon Company. Pokémon names, characters, logos, game titles, artwork and other franchise material belong to their respective rights holders.

Poke-Switch is not an emulator, game-hosting service, streaming service, download mirror, marketplace or official product. It does not host, distribute or link to ROMs, BIOS files, game copies, film or episode files, manga scans, toy replicas or copyrighted asset packs. It does not enable users to play, watch, read or purchase any listed item inside the site. External links are provided for reference and may change. No wording or disclaimer guarantees that a rights holder will not object; remove any material if a rights holder requests it.
---

## Engineering Audit & Handover — 2026-11-17

**Reviewed commit:** `f763c79bf1cd38a359dac224a4c426ecf98c4be9` (`main`). Static inspection covered `assets/js/app.js`, catalogue structure, and `tests/site.test.cjs`; tests were not executed.

### Confirmed findings
- The project has a separated static catalogue, browser application, local-storage wrapper, and a site test file.
- The test suite primarily checks page structure, local asset wiring, catalogue separation, API/cache hooks, and the local-only PC request behavior. These checks do not constitute full browser end-to-end coverage of the PokéAPI flow or every UI interaction.
- Pokédex data depends on the external PokéAPI and sprite repository; availability, rate limits, and returned variants can change.
- The README correctly states that PC requests/votes remain local to each visitor's browser and are not global vote totals. Preserve this limitation.

### Next actions
1. Run `node --check assets/js/app.js` and `node --test tests/site.test.cjs` in CI and record the result.
2. Add browser-level tests for API errors, cache expiry, search/filter behavior, and local-storage failure.
3. Keep curated catalogue entries and third-party API data clearly distinguished, with source links and update dates.

**Verification status (2027-01-01):** `node --check assets/js/app.js`, `node --check data/catalogue.js`, `node --check data/regions.js`, and `node --test tests/site.test.cjs` executed and passing (42/42 tests), including local-only wishboard JSON export and clear controls.

---

## Directory scope
- Games and spin-offs, including Mystery Dungeon catalogue references
- Pokémon films and animation
- Manga and comics
- Toys, figures, plush and trading cards
- Pokédex, regions, mobile titles and independent fan projects

---

## Repository navigation

[Alphabetical file index](FILE_INDEX.md)


## Archived repository notes

Historical branch documents retained during consolidation; they are snapshots, not current project status:

- [Initial project status — 2026-11-16](docs/archive/PROJECT_STATUS_2026-11-16.md)
- [Branch activity snapshot — 2026-11-18](docs/archive/BRANCH_ACTIVITY_2026-11-18.md)
- [Repository comparison — 2026-11-19](docs/archive/REPOSITORY_COMPARISON_2026-11-19.md)

## Emulation and EMU-OPS

Poke-Switch includes a neutral project-history index for discontinued emulator projects and community continuations. It does not distribute game images, firmware, encryption keys, BIOS files, or copyrighted content. The educational focus is independently developed emulator architecture, homebrew, public test programs, and software users are authorized to use.

Satvik's experimental AI-assisted emulator reliability project: [EMU-OPS on GitHub](https://github.com/Gitcoder12/EMU-OPS).
