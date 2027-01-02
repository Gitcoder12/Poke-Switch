"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "assets", "js", "app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "assets", "css", "styles.css"), "utf8");
const catalogue = fs.readFileSync(path.join(root, "data", "catalogue.js"), "utf8");
const regionData = fs.readFileSync(path.join(root, "data", "regions.js"), "utf8");

test("the Windows launcher starts the documented local server", () => {
  const launcher = fs.readFileSync(path.join(root, "run-local.bat"), "utf8");
  assert.match(launcher, /python -m http.server 8000/);
  assert.match(launcher, /http:\/\/localhost:8000/);
});

test("the page loads local styles, catalogue data and application code", () => {
  assert.match(html, /href="assets\/css\/styles\.css"/);
  assert.match(html, /src="data\/catalogue\.js"/);
  assert.match(html, /src="data\/regions\.js"/);
  assert.match(html, /src="assets\/js\/app\.js"/);
  assert.ok(fs.existsSync(path.join(root, "assets", "css", "styles.css")));
  assert.ok(fs.existsSync(path.join(root, "assets", "js", "app.js")));
  assert.ok(fs.existsSync(path.join(root, "data", "catalogue.js")));
});

test("every in-page navigation link has a matching target", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, "HTML IDs must be unique");
  const known = new Set(ids);
  const fragments = [...html.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  for (const fragment of fragments) {
    assert.ok(known.has(fragment), "Missing in-page target: #" + fragment);
  }
});

test("all requested product areas and application hooks are present", () => {
  for (const id of ["games", "fan-games", "pokedex", "mobile", "collections", "requests"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing section: " + id);
  }
  for (const feature of [
    "pokemon-species", "pokemon-species/", "type/",
    "localStorage", "poke-switch:requests", "poke-switch:voted",
    "data-theme-choice", "PokeSwitchData", "poke-switch:theme:v2"
  ]) {
    assert.ok(app.includes(feature), "Missing application feature hook: " + feature);
  }
  assert.match(html, /id="game-generation"/);
});

test("catalogue data is separate from the application logic", () => {
  assert.match(catalogue, /games:\s*\[/);
  assert.match(catalogue, /fanProjects:\s*\[/);
  assert.match(catalogue, /mobileApps:\s*\[/);
  assert.match(catalogue, /movies:\s*\[/);
  assert.match(catalogue, /comics:\s*\[/);
  assert.match(catalogue, /toys:\s*\[/);
  assert.match(catalogue, /cards:\s*\[/);
  assert.match(app, /window\.PokeSwitchData/);
});

test("PokéAPI responses are cached in browser storage", () => {
  assert.match(app, /CACHE_PREFIX/);
  assert.match(app, /savedAt/);
  assert.match(app, /safeStorage\.set\(key/);
});

test("PC requests are explicitly local-only and do not POST to Nintendo", () => {
  assert.match(html, /LOCAL TO THIS BROWSER/);
  assert.match(html, /not sent to Nintendo automatically/);
  assert.match(app, /poke-switch:requests/);
  assert.doesNotMatch(app, /method\s*:\s*["']POST["']/i);
});

test("fan directory links to project pages, not hosted ROM or installer files", () => {
  const block = catalogue.split("fanProjects: [")[1].split("mobileApps: [")[0];
  const urls = [...block.matchAll(/url:"(https:[^"]+)"/g)].map(match => match[1]);
  assert.ok(urls.length >= 10, "Expected a useful curated fan-project directory");
  for (const url of urls) {
    assert.match(url, /^https:/);
    assert.doesNotMatch(url, /\.(?:zip|gba|gbc|gb|iso|rom|exe)(?:$|\?)/i);
  }
});

test("region themes are defined in JavaScript and CSS", () => {
  const themeNames = ["league","kanto","johto","hoenn","sinnoh","unova","kalos","alola","galar","paldea"];
  for (const name of themeNames) {
    assert.ok(app.includes('"' + name + '"'), "Missing JS theme: " + name);
    if (name === "league") {
      assert.match(css, /:root\s*\{/);
    } else {
      assert.ok(css.includes('data-theme="' + name + '"'), "Missing CSS theme: " + name);
    }
  }
});

test("the default theme is light with a red accent and rounded card styling", () => {
  assert.match(css, /color-scheme:light/);
  assert.match(css, /--accent:#df2938/);
  assert.match(css, /\.dex-card\{[^}]*border-radius:25px/s);
  assert.match(css, /\.dex-art img\{[^}]*width:174px/s);
});

test("Pokédex cards use named official artwork and accessible image loading", () => {
  assert.match(app, /official-artwork/);
  assert.match(app, /Official artwork of /);
  assert.match(app, /decoding="async"/);
  assert.match(app, /POKÉMON CARD/);
});

test("README explains the Windows launcher and manual local URL without AI notes", () => {
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  assert.match(readme, /double-click `run-local\.bat`/);
  assert.match(readme, /http:\/\/localhost:8000/);
  assert.match(readme, /No npm install or build step is (needed|required)/);
  assert.doesNotMatch(readme, /AI-maintained project notes|AI-generated/);
});


test("the app has seven independent route views and a persistent navigation shell", () => {
  const routes = ["discover", "games", "regions", "pokedex", "fan-games", "mobile", "collections", "requests"];
  for (const route of routes) {
    assert.ok(html.includes('data-view="' + route + '"'), "Missing view: " + route);
    assert.ok(html.includes('data-view-target="' + route + '"'), "Missing navigation item: " + route);
    const metaKey = route === "fan-games" ? '"fan-games":{title:' : route + ":{title:";
    assert.ok(app.includes(metaKey), "Missing route metadata: " + route);
  }
  assert.ok(html.includes('class="app-sidebar"'));
  assert.ok(html.includes('class="app-topbar"'));
  assert.ok(html.includes('class="app-main"'));
  assert.ok(css.includes("body{margin:0;min-width:320px;height:100vh;overflow:hidden"));
  assert.ok(css.includes(".app-view[hidden]{display:none!important}"));
});

test("navigation changes views rather than scrolling to page anchors", () => {
  // showView iterates over NodeLists; a single querySelector result is not iterable.
  assert.ok(app.includes(String.fromCharCode(36).repeat(2)+'(".app-view").forEach(view=>'));
  assert.ok(app.includes(String.fromCharCode(36).repeat(2)+'(".side-link[data-view-target]").forEach(link=>'));
  assert.ok(app.includes("const initial=location.hash.slice(1);"));
  assert.ok(app.includes('showView(initial||"discover",false);'));
  assert.ok(app.includes("function showView("));
  assert.ok(app.includes("history.pushState"));
  assert.ok(app.includes('closest("[data-view-target]")'));
  assert.ok(css.includes(".app-view{height:100%;min-height:0;overflow-y:auto"));
});

test("the region atlas has nine sourced maps and opens a dedicated detail dialog", () => {
  const ids = [...regionData.matchAll(/id:"([a-z]+)",name:/g)].map(match => match[1]);
  assert.deepEqual(ids, ["kanto","johto","hoenn","sinnoh","unova","kalos","alola","galar","paldea"]);
  assert.equal((regionData.match(/image:"https:\/\//g) || []).length, 9);
  assert.equal((regionData.match(/source:"https:\/\//g) || []).length, 9);
  assert.match(html, /id="region-grid"/);
  assert.match(html, /id="region-dialog"/);
  assert.match(app, /function renderRegions\(/);
  assert.match(app, /function openRegion\(/);
  assert.match(app, /function initRegionDialog\(/);
});

test("Pokémon detail viewer exposes available official, shiny and sprite variants", () => {
  assert.match(app, /pokemon\.sprites\.other/);
  assert.match(app, /official-artwork/);
  assert.match(app, /front_shiny/);
  assert.match(app, /front_default/);
  assert.match(app, /data-gallery-index/);
  assert.match(html, /id="pokemon-dialog-content"/);
});

test("game cards show only the platform directories supported by catalogue metadata", () => {
  assert.match(app, /function renderStoreBadges\(game\)/);
  assert.match(app, /APP_STORE_DEVELOPER_URL/);
  assert.match(app, /GOOGLE_PLAY_DEVELOPER_URL/);
  assert.doesNotMatch(app, /NINTENDO_GAME_HUB/);
  assert.doesNotMatch(app, /store-eshop|NINTENDO_GAME_HUB/);
  assert.match(app, /Mobile\|Android\|iOS/);
});

test("the interface does not include decorative emoji glyphs", () => {
  for (const [label, source] of [["HTML", html], ["application", app], ["catalogue", catalogue]]) {
    assert.doesNotMatch(source, /[⚡✳✉⚔☕☺]/u, label + " should use type and CSS accents instead");
  }
});


test("all app screens remain inside one shared main landmark", () => {
  const mainOpen = html.split("<main").length - 1;
  const mainClose = html.split("</main>").length - 1;
  assert.equal(mainOpen, 1, "The document must have one main landmark");
  assert.equal(mainClose, 1, "The main landmark must close exactly once");
  const mainStart = html.indexOf("<main");
  const mainEnd = html.indexOf("</main>");
  const viewStarts = [...html.matchAll(/<section class="app-view/g)].map(match => match.index);
  assert.equal(viewStarts.length, 8, "All eight app views must exist");
  for (const start of viewStarts) {
    assert.ok(start > mainStart && start < mainEnd, "Every app view must stay inside the shared main landmark");
  }
});


test("game cards and the PC wishboard render PokéAPI artwork with a sprite fallback", () => {
  assert.match(app, /function resolveGameArtwork\(title, region\)/);
  assert.match(app, /function renderGameArtwork\(game\)/);
  assert.match(app, /function renderWishArtwork\(request\)/);
  assert.match(app, /function bindPokemonArtworkFallbacks\(root\)/);
  assert.ok(app.includes("other/official-artwork/"));
  assert.ok(app.includes("data-pokemon-art"));
  assert.ok(app.includes("data-fallback"));
  assert.ok(app.includes("Koraidon + Miraidon"));
  assert.ok(app.includes("Zacian + Zamazenta"));
  assert.ok(app.includes("renderGameArtwork(game)"));
  assert.ok(app.includes("renderWishArtwork(request)"));
  assert.ok(app.includes("bindPokemonArtworkFallbacks(grid)"));
  assert.ok(app.includes("bindPokemonArtworkFallbacks(list)"));
  assert.match(html, /id="request-list"[^>]*aria-live="polite"/);
  assert.match(css, /\.game-card-art\{/);
  assert.match(css, /\.wish-artwork\{/);
});

test("wishboard input is bounded, duplicate titles are rejected, and votes remain local", () => {
  assert.match(app, /title\.length<3 \|\| title\.length>90/);
  assert.match(app, /requests\.find\(item=>item\.title\.toLowerCase\(\)===title\.toLowerCase\(\)\)/);
  assert.match(app, /function toggleVote\(id\)/);
  assert.ok(app.includes("poke-switch:voted"));
  assert.ok(app.includes("poke-switch:requests"));
});


test("browser data bundles parse and the game catalogue loads real records", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(catalogue, sandbox, { filename: "data/catalogue.js" });
  vm.runInNewContext(regionData, sandbox, { filename: "data/regions.js" });

  const data = sandbox.window.PokeSwitchData;
  assert.ok(data, "The catalogue must populate window.PokeSwitchData");
  assert.ok(Array.isArray(data.games), "The game list must be an array");
  assert.ok(data.games.length >= 50, "The game library must not silently become empty");
  const mysteryDungeon = data.games.filter(game => game.title.includes("Mystery Dungeon"));
  assert.equal(mysteryDungeon.length, 11, "The catalogue should include all eleven main Mystery Dungeon game releases/versions");
  assert.ok(mysteryDungeon.some(game => game.title.includes("Blazing Adventure Squad")));
  assert.ok(mysteryDungeon.some(game => game.title.includes("Stormy Adventure Squad")));
  assert.ok(mysteryDungeon.some(game => game.title.includes("Light Adventure Squad")));
  assert.ok(data.games.every(game => game.title && game.kind && game.platform),
    "Every game record needs a title, kind and platform");
  assert.ok(Array.isArray(data.fanProjects) && data.fanProjects.length >= 10);
  assert.ok(Array.isArray(data.mobileApps) && data.mobileApps.length >= 8);
  assert.ok(data.movies.length >= 4 && data.comics.length >= 4);
  assert.ok(data.toys.length >= 4 && data.cards.length >= 3);
  assert.ok(Array.isArray(sandbox.window.PokeSwitchRegions) &&
    sandbox.window.PokeSwitchRegions.length === 9);
});

test("media and collectibles are discovery-only directories with outbound publisher links", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(catalogue, sandbox, { filename: "data/catalogue.js" });
  const data = sandbox.window.PokeSwitchData;
  for (const key of ["movies","comics","toys","cards"]) {
    assert.ok(Array.isArray(data[key]) && data[key].length > 0, "Missing collection: " + key);
    for (const item of data[key]) {
      assert.ok(item.title && item.kind && item.summary && item.url);
      assert.match(item.url, /^https:\/\//);
    }
  }
  for (const id of ["movie-grid","comic-grid","toy-grid","card-grid"]) assert.ok(html.includes('id="'+id+'"'));
  assert.match(html, /does not stream films, host episodes, provide manga scans/);
});


function loadAppHelpers() {
  const escapeStart = app.indexOf("const escapeHTML =");
  const escapeEnd = app.indexOf("\nconst safeStorage", escapeStart);
  const start = app.indexOf("function safeHttpUrl(value)");
  const end = app.indexOf("\nlet currentGameKind", start);
  assert.ok(escapeStart >= 0 && escapeEnd > escapeStart && end > start, "safe storage and URL helpers must exist");
  const sandbox = { URL };
  vm.runInNewContext(
    app.slice(escapeStart, escapeEnd) + String.fromCharCode(10) +
      "const MAX_LOCAL_REQUESTS = 200; const MAX_LOCAL_REQUEST_TITLE = 90; const MAX_LOCAL_REQUEST_ID = 80; const MAX_LOCAL_VOTES = 1000000;" +
      app.slice(start, end) + String.fromCharCode(10) +
      "this.helpers = { safeHttpUrl, normalizeWishboard, normalizeVotedRequests, externalLink };",
    sandbox,
  );
  return sandbox.helpers;
}

test("wishboard normalizer safely recovers malformed browser storage", () => {
  const { normalizeWishboard } = loadAppHelpers();
  const fallback = [{ id: "default-1", title: "Default request", votes: 0 }];
  assert.deepEqual(JSON.parse(JSON.stringify(normalizeWishboard({ corrupted: true }, fallback))), fallback);
  assert.deepEqual(JSON.parse(JSON.stringify(normalizeWishboard(null, null))), []);
});
test("wishboard normalizer removes invalid records and duplicate IDs/titles", () => {
  const { normalizeWishboard } = loadAppHelpers();
  const result = normalizeWishboard([
    null, 17, { id: {}, title: "Invalid ID", votes: 2 },
    { id: "a", title: "Valid title", votes: 2 },
    { id: "a", title: "Second title", votes: 3 },
    { id: "b", title: "valid TITLE", votes: 4 },
    { id: "c", title: "Bad" + String.fromCharCode(0) + "Title", votes: 5 },
    { id: "d", title: "Another valid title", votes: "999" }
  ], []);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), [
    { id: "a", title: "Valid title", votes: 2 },
    { id: "d", title: "Another valid title", votes: 0 }
  ]);
});
test("wishboard vote count is bounded and oversized storage is capped", () => {
  const { normalizeWishboard } = loadAppHelpers();
  assert.equal(normalizeWishboard([{ id: "x", title: "A valid wish", votes: Number.MAX_SAFE_INTEGER }], [])[0].votes, 1_000_000);
  const oversized = Array.from({ length: 220 }, (_, i) => ({ id: "id-" + i, title: "Request " + i, votes: i }));
  assert.equal(normalizeWishboard(oversized, []).length, 200);
});
test("saved votes must be valid request IDs and an array", () => {
  const { normalizeVotedRequests } = loadAppHelpers();
  const valid = new Set(["a", "b"]);
  assert.deepEqual(Array.from(normalizeVotedRequests({ a: true }, valid)), []);
  assert.deepEqual(Array.from(normalizeVotedRequests(["a", "b", "unknown", {}, "a"], valid)).sort(), ["a", "b"]);
});
test("catalogue URLs accept only absolute HTTP(S) locations", () => {
  const { safeHttpUrl } = loadAppHelpers();
  assert.equal(safeHttpUrl("https://example.com/item"), "https://example.com/item");
  assert.equal(safeHttpUrl("http://example.com/path"), "http://example.com/path");
  for (const value of ["javascript:alert(1)","data:text/html,hello","file:///etc/passwd","//example.com/item","/relative/item","https://user:password@example.com/item","https://example.com:bad/item","",null]) {
    assert.equal(safeHttpUrl(value), "", String(value));
  }
});
test("externalLink renders unsafe URLs as inert text", () => {
  const { externalLink } = loadAppHelpers();
  const output = externalLink("javascript:alert(1)", "Unsafe source");
  assert.doesNotMatch(output, /<a\b/i);
  assert.match(output, /Unsafe source/);
});
test("wishboard prevents additions beyond the browser-local cap", () => {
  assert.match(app, /requests\.length>=MAX_LOCAL_REQUESTS/);
});


function loadDexTypeHarness() {
  const start = app.indexOf("async function loadDexType(type)");
  const end = app.indexOf("\nasync function initDex", start);
  assert.ok(start >= 0 && end > start, "loadDexType must exist");
  const source = app.slice(start, end);
  const sandbox = {
    pending: {},
    pokemonList: [{ name: "charmander", id: 4 }, { name: "squirtle", id: 7 }],
    dexFiltered: [],
    dexQuery: "",
    dexType: "fire",
    renderCount: 0,
    errorMessage: "",
    getJSON(path) {
      return new Promise(resolve => { sandbox.pending[path] = resolve; });
    },
    pokemonIdFromUrl(url) {
      return Number(String(url).split("/").filter(Boolean).pop()) || 0;
    },
    renderDex() { sandbox.renderCount += 1; },
    $(selector) {
      return { set innerHTML(value) { sandbox.errorMessage = value; } };
    },
    escapeHTML(value) { return String(value); }
  };
  vm.runInNewContext(
    "let dexTypeRequestId=0;\n" + source +
      "\nthis.loadDexType=loadDexType;" +
      "\nthis.getState=()=>({dexFiltered,renderCount,errorMessage:this.errorMessage});",
    sandbox
  );
  return sandbox;
}

test("Pokédex type filters ignore out-of-order responses", async () => {
  const harness = loadDexTypeHarness();
  const older = harness.loadDexType("fire");
  harness.dexType = "water";
  const newer = harness.loadDexType("water");

  harness.pending["/type/water"]({
    pokemon: [{ pokemon: { url: "https://pokeapi.co/api/v2/pokemon/7/" } }]
  });
  await newer;
  harness.pending["/type/fire"]({
    pokemon: [{ pokemon: { url: "https://pokeapi.co/api/v2/pokemon/4/" } }]
  });
  await older;

  const state = harness.getState();
  assert.deepEqual(Array.from(state.dexFiltered, item => item.name), ["squirtle"]);
  assert.equal(state.renderCount, 1, "Only the newest filter response should render");
});

test("daily field note populates cleanly without crashing on missing DOM nodes", async () => {
  assert.doesNotMatch(app, /#hero-daily-name/);
  const start = app.indexOf("let currentDailyPokemonId=");
  const end = app.indexOf("\nfunction initDaily()", start);
  assert.ok(start >= 0 && end > start, "loadDailyFact block must exist");
  const elements = {
    "#daily-art": { classList: { remove() {} }, innerHTML: "" },
    "#daily-name": { textContent: "" },
    "#daily-text": { textContent: "" },
    "#daily-source": { textContent: "" }
  };
  const sandbox = {
    Date,
    Number,
    Math,
    $(sel) { return elements[sel] || null; },
    async getJSON(path) {
      if (path.startsWith("/pokemon/")) return { name: "mr-mime" };
      return { flavor_text_entries: [{ language: { name: "en" }, version: { name: "scarlet" }, flavor_text: "A mime\fentry." }] };
    },
    shortDexNumber(id) { return "#" + String(id).padStart(4, "0"); },
    spriteUrl(id) { return "https://example.com/art/" + id + ".png"; },
    pokemonSpriteURL(id) { return "https://example.com/sprite/" + id + ".png"; },
    escapeHTML(v) { return String(v); },
    bindPokemonArtworkFallbacks() {}
  };
  vm.runInNewContext(app.slice(start, end) + "\nthis.loadDailyFact=loadDailyFact;", sandbox);
  await sandbox.loadDailyFact(122);
  assert.equal(elements["#daily-name"].textContent, "mr mime · #0122");
  assert.equal(elements["#daily-text"].textContent, "A mime entry.");
  assert.match(elements["#daily-source"].textContent, /scarlet/);
  assert.match(elements["#daily-art"].innerHTML, /data-pokemon-art/);
});

test("sidebar shortcuts are sequential 01-09 and Emulation lab routes as a dedicated section", () => {
  const sideNav = html.match(/<nav class="side-nav"[\s\S]*?<\/nav>/)[0];
  const kbds = [...sideNav.matchAll(/<kbd>([^<]+)<\/kbd>/g)].map(m => m[1]);
  assert.deepEqual(kbds, ["01","02","03","04","05","06","07","08","09"]);
  assert.match(sideNav, /href="#emulation-projects"[^>]*data-section-target="emulation-projects"/);
  assert.match(app, /SECTION_ROUTES/);
  assert.match(app, /"emulation-projects":\{view:"fan-games"/);
});

test("every fan project kind in catalogue has a matching filter pill in index.html", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(catalogue, sandbox, { filename: "data/catalogue.js" });
  const dataKinds = new Set(sandbox.window.PokeSwitchData.fanProjects.map(p => p.kind));
  const htmlKinds = new Set([...html.matchAll(/data-fan-kind="([^"]+)"/g)].map(m => m[1]));
  for (const kind of dataKinds) {
    assert.ok(htmlKinds.has(kind), "Missing fan filter button for kind: " + kind);
  }
});

test("emulator links do not render duplicate external arrows", () => {
  assert.match(app, /externalLink\(item\.url,"Project \/ history"\)/);
  assert.doesNotMatch(app, /externalLink\(item\.url,"Project \/ history ↗"\)/);
});

test("region themes define distinct visual accent colors and wire hero/nav to CSS variables", () => {
  const tail = css.slice(css.indexOf("/* Region theme palettes"));
  const accents = [...tail.matchAll(/body\[data-theme="[a-z]+"\]\{[^}]*--accent:(#[0-9a-f]{6})/gi)].map(m => m[1].toLowerCase());
  assert.equal(accents.length, 10, "All 10 themes must define an accent color");
  assert.ok(new Set(accents).size >= 9, "Region themes should use distinct accent colors");
  assert.match(tail, /\.dashboard-hero\{background:var\(--accent\)\}/);
  assert.match(css, /--mono:"DM Mono",monospace/);
  assert.match(css, /\.app-sidebar\{overflow-y:auto/);
});

test("resolveGameArtwork prioritizes Mystery Dungeon and Let's Go partners accurately", () => {
  const start = app.indexOf("const GAME_ARTWORK_RULES =");
  const end = app.indexOf("\nfunction pokemonArtworkURL", start);
  const sandbox = {};
  vm.runInNewContext(app.slice(start, end) + "\nthis.resolveGameArtwork=resolveGameArtwork;", sandbox);
  assert.equal(sandbox.resolveGameArtwork("Pokémon Mystery Dungeon: Red Rescue Team", "Pokémon world").label, "Lucario");
  assert.equal(sandbox.resolveGameArtwork("Pokémon Mystery Dungeon: Blue Rescue Team", "Pokémon world").label, "Lucario");
  assert.equal(sandbox.resolveGameArtwork("Pokémon Mystery Dungeon: Let's Go! Stormy Adventure Squad", "Pokémon world").label, "Lucario");
  assert.equal(sandbox.resolveGameArtwork("Pokémon: Let's Go, Eevee!", "Kanto").label, "Eevee");
  assert.equal(sandbox.resolveGameArtwork("Pokémon: Let's Go, Pikachu!", "Kanto").label, "Pikachu");
  assert.equal(sandbox.resolveGameArtwork("Pokémon Red & Blue", "Kanto").label, "Mewtwo");
  assert.equal(sandbox.resolveGameArtwork("Pokémon Scarlet & Violet", "Paldea").label, "Koraidon + Miraidon");
});

test("Pokédex search matches hyphenated names with spaces and zero-padded Dex numbers", async () => {
  const harness = loadDexTypeHarness();
  harness.pokemonList = [
    { name: "pikachu", id: 25 },
    { name: "mr-mime", id: 122 },
    { name: "ho-oh", id: 250 },
    { name: "tapu-koko", id: 785 }
  ];
  harness.dexType = "fire";
  harness.dexQuery = "ho oh";
  const req1 = harness.loadDexType("fire");
  harness.pending["/type/fire"]({
    pokemon: [
      { pokemon: { url: "https://pokeapi.co/api/v2/pokemon/25/" } },
      { pokemon: { url: "https://pokeapi.co/api/v2/pokemon/250/" } }
    ]
  });
  await req1;
  assert.deepEqual(Array.from(harness.getState().dexFiltered, item => item.name), ["ho-oh"]);

  harness.dexQuery = "#0025";
  const req2 = harness.loadDexType("fire");
  harness.pending["/type/fire"]({
    pokemon: [
      { pokemon: { url: "https://pokeapi.co/api/v2/pokemon/25/" } },
      { pokemon: { url: "https://pokeapi.co/api/v2/pokemon/250/" } }
    ]
  });
  await req2;
  assert.deepEqual(Array.from(harness.getState().dexFiltered, item => item.name), ["pikachu"]);
});

test("Pokédex controls bind once, dialogs guard races, and region maps validate image URLs safely", () => {
  assert.match(app, /let dexControlsBound=false;/);
  assert.match(app, /let pokemonDialogRequestId=0;/);
  assert.match(app, /if \(!dialog\.open\) dialog\.showModal\(\);/);
  assert.match(app, /const imageUrl=safeHttpUrl\(region\.image\);/);
  assert.match(app, /if\(image\) \{/);
  assert.doesNotMatch(app, /onerror="this\.onerror=null/);
});

test("wishboard supports local removal, unique IDs, and links to official Nintendo Support", () => {
  assert.match(app, /function removeRequest\(id\)/);
  assert.match(app, /function createWishId\(\)/);
  assert.match(html, /href="https:\/\/en-americas-support\.nintendo\.com\/"/);
});

test("README has clean headings without literal escaped newlines and documents regions.js", () => {
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  assert.doesNotMatch(readme, /\\n\\n/);
  assert.match(readme, /^## Official links$/m);
  assert.match(readme, /regions\.js/);
});

test("wishboard exposes local-only JSON export and clear local data controls", () => {
  assert.match(html, /id="export-wishboard"/);
  assert.match(html, /id="reset-wishboard"/);
  assert.match(app, /poke-switch-wishboard-local\.json/);
  assert.match(app, /scope:"browser-local-only"/);
  assert.match(app, /Cleared all local wishboard entries\./);
});

