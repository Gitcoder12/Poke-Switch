"use strict";

const POKEAPI = "https://pokeapi.co/api/v2";
const MAX_LOCAL_REQUESTS = 200;
const MAX_LOCAL_REQUEST_TITLE = 90;
const MAX_LOCAL_REQUEST_ID = 80;
const MAX_LOCAL_VOTES = 1_000_000;
const DEX_LIMIT = 2000;
const themes = ["league","kanto","johto","hoenn","sinnoh","unova","kalos","alola","galar","paldea"];
const themeLabels = {
  league:"Pokémon League",kanto:"Kanto",johto:"Johto",hoenn:"Hoenn",sinnoh:"Sinnoh",
  unova:"Unova",kalos:"Kalos",alola:"Alola",galar:"Galar",paldea:"Paldea"
};

const { games, fanProjects, emulators, mobileApps, movies, comics, toys, cards } = window.PokeSwitchData || {
  games: [], fanProjects: [], emulators: [], mobileApps: [], movies: [], comics: [], toys: [], cards: []
};
const regions = Array.isArray(window.PokeSwitchRegions) ? window.PokeSwitchRegions : [];
const APP_STORE_DEVELOPER_URL = "https://apps.apple.com/in/developer/the-pokemon-company/id446737235";
const GOOGLE_PLAY_DEVELOPER_URL = "https://play.google.com/store/apps/developer?hl=en_IN&id=The+Pok%C3%A9mon+Company";

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const escapeHTML = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));
const safeStorage = {
  get(key, fallback) {
    try { const value = localStorage.getItem(key); return value !== null ? JSON.parse(value) : fallback; }
    catch (_) { return fallback; }
  },
  set(key, value, options) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) {
      if (!options || !options.silent) showToast("Browser storage is unavailable. Your change may not be saved.");
      return false;
    }
  }
};
function showToast(message) {
  const toast=$("#toast");
  if (!toast) return;
  toast.textContent=message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer=window.setTimeout(()=>toast.classList.remove("show"),2400);
}
function safeHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const parsed = new URL(value.trim());
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname) return "";
    if (parsed.username || parsed.password) return "";
    return parsed.href;
  } catch (_) {
    return "";
  }
}
function externalLink(url,label) {
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) return '<span class="external-link-unavailable">'+escapeHTML(label)+'</span>';
  return '<a href="'+escapeHTML(safeUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(label)+' ↗</a>';
}

function normalizeWishboard(value, fallback) {
  const candidates = Array.isArray(value) ? value : fallback;
  if (!Array.isArray(candidates)) return [];
  const normalized = [];
  const seenIds = new Set();
  const seenTitles = new Set();
  for (const item of candidates) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    if (typeof item.id !== "string" || typeof item.title !== "string") continue;
    const id = item.id.trim();
    const title = item.title.trim();
    if (!id || id.length > MAX_LOCAL_REQUEST_ID) continue;
    if (title.length < 3 || title.length > MAX_LOCAL_REQUEST_TITLE) continue;
    if (/[\x00-\x1f\x7f]/.test(id) || /[\x00-\x1f\x7f]/.test(title)) continue;
    const titleKey = title.toLocaleLowerCase();
    if (seenIds.has(id) || seenTitles.has(titleKey)) continue;
    const rawVotes = item.votes;
    const votes = Number.isSafeInteger(rawVotes) ? Math.min(MAX_LOCAL_VOTES, Math.max(0, rawVotes)) : 0;
    normalized.push({ id, title, votes });
    seenIds.add(id);
    seenTitles.add(titleKey);
    if (normalized.length >= MAX_LOCAL_REQUESTS) break;
  }
  return normalized;
}
function normalizeVotedRequests(value, validRequestIds) {
  if (!Array.isArray(value)) return new Set();
  const normalized = [];
  for (const id of value) {
    if (typeof id === "string" && id.length > 0 && id.length <= MAX_LOCAL_REQUEST_ID && validRequestIds.has(id)) normalized.push(id);
  }
  return new Set(normalized);
}

let currentGameKind="all";
let currentGameView="grid";
let currentFanKind="all";
let gameSearchTerm="";
let selectedGameGeneration="all";

function renderStoreBadges(game) {
  const platform = String(game.platform || "");
  const badges = [];
  if (/Mobile|Android|iOS/i.test(platform)) {
    badges.push('<a class="store-badge store-app-store" href="'+APP_STORE_DEVELOPER_URL+'" target="_blank" rel="noopener noreferrer" aria-label="Browse The Pokémon Company apps in the App Store"><span class="store-mark">A</span><span>App Store</span></a>');
    badges.push('<a class="store-badge store-google-play" href="'+GOOGLE_PLAY_DEVELOPER_URL+'" target="_blank" rel="noopener noreferrer" aria-label="Browse The Pokémon Company apps on Google Play"><span class="store-mark">▶</span><span>Google Play</span></a>');
  }
  return badges.length ? '<div class="game-store-links" aria-label="Mobile app directories">'+badges.join("")+'</div>' : "";
}


const GAME_ARTWORK_RULES = [
  { pattern:/mystery dungeon/i, ids:[448], label:"Lucario" },
  { pattern:/let'?s go,?\s*eevee/i, ids:[133], label:"Eevee" },
  { pattern:/let'?s go,?\s*pikachu/i, ids:[25], label:"Pikachu" },
  { pattern:/scarlet|violet/i, ids:[1007,1008], label:"Koraidon + Miraidon" },
  { pattern:/legends\s*[:–-]?\s*z.?a|z.?a\b/i, ids:[718], label:"Zygarde" },
  { pattern:/legends\s*[:–-]?\s*arceus|arceus|hisui/i, ids:[493], label:"Arceus" },
  { pattern:/sword|shield|galar/i, ids:[888,889], label:"Zacian + Zamazenta" },
  { pattern:/black|white|unova/i, ids:[643,644], label:"Reshiram + Zekrom" },
  { pattern:/diamond|pearl|platinum|sinnoh/i, ids:[483,484], label:"Dialga + Palkia" },
  { pattern:/ruby|sapphire|emerald|hoenn/i, ids:[383,382], label:"Groudon + Kyogre" },
  { pattern:/gold|silver|crystal|johto/i, ids:[250,249], label:"Ho-Oh + Lugia" },
  { pattern:/\bx\s*&\s*y\b|kalos/i, ids:[716,717], label:"Xerneas + Yveltal" },
  { pattern:/sun|moon|alola/i, ids:[791,792], label:"Solgaleo + Lunala" },
  { pattern:/red|blue|yellow|firered|leafgreen|let'?s go|kanto/i, ids:[150], label:"Mewtwo" },
  { pattern:/classic|collection/i, ids:[25,6], label:"Classic favorites" },
  { pattern:/pokopia/i, ids:[132], label:"Ditto" }
];
const REGION_ARTWORK = {
  kanto:{ids:[150],label:"Mewtwo · Kanto"},
  johto:{ids:[250,249],label:"Ho-Oh + Lugia · Johto"},
  hoenn:{ids:[384],label:"Rayquaza · Hoenn"},
  sinnoh:{ids:[483,484],label:"Dialga + Palkia · Sinnoh"},
  unova:{ids:[643,644],label:"Reshiram + Zekrom · Unova"},
  kalos:{ids:[716,717],label:"Xerneas + Yveltal · Kalos"},
  alola:{ids:[791,792],label:"Solgaleo + Lunala · Alola"},
  galar:{ids:[888,889],label:"Zacian + Zamazenta · Galar"},
  paldea:{ids:[1007,1008],label:"Koraidon + Miraidon · Paldea"},
  hisui:{ids:[493],label:"Arceus · Hisui"}
};

function resolveGameArtwork(title, region) {
  const normalizedTitle=String(title||"");
  const matched=GAME_ARTWORK_RULES.find(rule=>rule.pattern.test(normalizedTitle));
  if(matched) return {ids:matched.ids,label:matched.label,source:"game"};
  const regionKey=String(region||"").toLowerCase();
  if(REGION_ARTWORK[regionKey]) return {...REGION_ARTWORK[regionKey],source:"region"};
  return {ids:[25],label:"Pokémon mascot artwork",source:"mascot"};
}
function pokemonArtworkURL(id) {
  return "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"+id+".png";
}
function pokemonSpriteURL(id) {
  return "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"+id+".png";
}
function renderPokemonArtwork(ids, label, imageClass) {
  return ids.slice(0,2).map((id,index)=>
    '<img class="'+imageClass+'" src="'+pokemonArtworkURL(id)+'" data-pokemon-art data-fallback="'+pokemonSpriteURL(id)+'" alt="'+escapeHTML(label)+' artwork '+(index+1)+'" loading="lazy" decoding="async">'
  ).join("");
}
function bindPokemonArtworkFallbacks(root) {
  if(!root) return;
  root.querySelectorAll("[data-pokemon-art]").forEach(image=>{
    if(!image || image.dataset.fallbackBound==="true") return;
    image.dataset.fallbackBound="true";
    image.addEventListener("error",()=>{
      if(image.dataset.fallback && image.dataset.fallbackUsed!=="true") {
        image.dataset.fallbackUsed="true";
        image.src=image.dataset.fallback;
        return;
      }
      const frame=image.closest("[data-artwork-frame]");
      if(frame) frame.classList.add("artwork-unavailable");
      image.remove();
    });
  });
}
function renderGameArtwork(game) {
  const artwork=resolveGameArtwork(game.title,game.region);
  return '<div class="game-card-art" data-artwork-frame aria-label="Featured Pokémon artwork">'+
    '<div class="game-art-stack">'+renderPokemonArtwork(artwork.ids,artwork.label,"game-art-image")+'</div>'+
    '<span class="game-art-label">'+escapeHTML(artwork.label)+'</span>'+
    '<span class="game-art-source">POKÉAPI SPRITE ARCHIVE</span>'+
  '</div>';
}
function renderWishArtwork(request) {
  const artwork=resolveGameArtwork(request.title,"");
  return '<div class="wish-artwork" data-artwork-frame aria-label="Representative Pokémon artwork">'+
    '<div class="wish-art-stack">'+renderPokemonArtwork(artwork.ids,artwork.label,"wish-art-image")+'</div>'+
    '<span class="wish-art-caption">'+escapeHTML(artwork.label)+'</span>'+
  '</div>';
}

const GAME_RELEASE_YEARS = {
  "Pokémon Red & Blue":1996,"Pokémon Yellow":1998,"Pokémon Gold & Silver":1999,"Pokémon Crystal":2000,
  "Pokémon Ruby & Sapphire":2002,"Pokémon FireRed & LeafGreen":2004,"Pokémon Emerald":2004,
  "Pokémon Diamond & Pearl":2006,"Pokémon Platinum":2008,"Pokémon HeartGold & SoulSilver":2009,
  "Pokémon Black & White":2010,"Pokémon Black 2 & White 2":2012,"Pokémon X & Y":2013,
  "Pokémon Omega Ruby & Alpha Sapphire":2014,"Pokémon Sun & Moon":2016,"Pokémon: Let's Go, Pikachu!":2018,
  "Pokémon: Let's Go, Eevee!":2018,"Pokémon Ultra Sun & Ultra Moon":2017,"Pokémon Sword & Shield":2019,
  "Pokémon Brilliant Diamond & Shining Pearl":2021,"Pokémon Legends: Arceus":2022,"Pokémon Scarlet & Violet":2022,
  "Pokémon Legends: Z-A":2025,"Pokémon FireRed & LeafGreen (Switch)":2026,"Pokémon Winds & Waves":2027,
  "Pokémon Pokopia":2026,"Pokémon Stadium":1998,"Pokémon Snap":1999,"Pokémon Stadium 2":2000,
  "Pokémon Colosseum":2003,"Pokémon XD: Gale of Darkness":2005,"Pokémon Battle Revolution":2006,
  "Pokémon Mystery Dungeon: Red Rescue Team":2005,"Pokémon Mystery Dungeon: Blue Rescue Team":2005,
  "Pokémon Mystery Dungeon: Explorers of Time":2007,"Pokémon Mystery Dungeon: Explorers of Darkness":2007,
  "Pokémon Mystery Dungeon: Explorers of Sky":2009,"Pokémon Mystery Dungeon: Keep Going! Blazing Adventure Squad":2009,
  "Pokémon Mystery Dungeon: Let's Go! Stormy Adventure Squad":2009,"Pokémon Mystery Dungeon: Go For It! Light Adventure Squad":2009,
  "Pokémon Mystery Dungeon: Gates to Infinity":2012,"Pokémon Super Mystery Dungeon":2015,
  "Pokémon Mystery Dungeon: Rescue Team DX":2020,"Pokémon Ranger":2006,"Pokémon Ranger: Shadows of Almia":2008,
  "Pokémon Ranger: Guardian Signs":2010,"Pokémon Conquest":2012,"Pokkén Tournament DX":2017,
  "Detective Pikachu Returns":2023,"Pokémon Quest":2018,"Pokémon Café ReMix":2020,"Pokémon UNITE":2021,
  "Pokémon Trading Card Game":1998,"Pokémon Trading Card Game Pocket":2024,"New Pokémon Snap":2021,
  "Pokémon Champions":2026,"Pokémon Friends":2025
};
function gameReleaseYear(game) {
  if (GAME_RELEASE_YEARS[game.title]) return GAME_RELEASE_YEARS[game.title];
  const generationYears={1:1996,2:1999,3:2002,4:2006,5:2010,6:2013,7:2016,8:2019,9:2022};
  return generationYears[game.gen] || (game.kind==="upcoming"?2027:9999);
}
function resetGameFilters() {
  gameSearchTerm="";
  selectedGameGeneration="all";
  currentGameKind="all";
  const search=$("#game-search");
  if (search) search.value="";
  const gen=$("#game-generation");
  if (gen) gen.value="all";
  $$("[data-kind]").forEach(item=>item.classList.toggle("active",item.dataset.kind==="all"));
  renderGames();
}
function renderGames() {
  const query=gameSearchTerm.trim().toLowerCase();
  const chronologicalGames=[...games].sort((left,right)=>gameReleaseYear(left)-gameReleaseYear(right));
  const items=chronologicalGames.filter(game=>{
    const matchesKind=currentGameKind==="all" || game.kind===currentGameKind;
    const matchesGeneration=selectedGameGeneration==="all" ||
      (selectedGameGeneration==="spin-off" && game.kind==="spin-off") ||
      (selectedGameGeneration==="upcoming" && game.kind==="upcoming") ||
      String(game.gen)===selectedGameGeneration;
    const matchesQuery=!query || [game.title,game.region,game.platform,game.summary,String(gameReleaseYear(game))].join(" ").toLowerCase().includes(query);
    return matchesKind && matchesGeneration && matchesQuery;
  });
  const grid=$("#game-grid");
  grid.classList.toggle("list-view",currentGameView==="list");
  $("#game-result-count").textContent=items.length+" curated "+(items.length===1?"entry":"entries");
  if (!items.length) {
    grid.innerHTML='<div class="empty-state">No games match those filters. Try another title or generation.<br><button class="button button-ghost" id="game-reset-filters" type="button">Reset filters</button></div>';
    const resetBtn=$("#game-reset-filters");
    if (resetBtn) resetBtn.addEventListener("click",resetGameFilters);
    return;
  }
  grid.innerHTML=items.map(game=>{
    const era=game.kind==="upcoming" ? "UPCOMING" : game.kind==="spin-off" ? "SPIN-OFF" : "GEN "+game.gen;
    const status=game.kind==="upcoming" ? "Announced" : "Official series";
    return '<article class="game-card">'+
      renderGameArtwork(game)+
      '<div class="game-card-inner">'+
        '<div class="game-card-top"><span class="game-chip">'+escapeHTML(era)+'</span><span class="status-chip">'+escapeHTML(status)+'</span></div>'+
        '<div class="game-card-heading"><h3>'+escapeHTML(game.title)+'</h3>'+renderStoreBadges(game)+'</div>'+
        '<p class="game-meta">'+escapeHTML(gameReleaseYear(game))+' · '+escapeHTML(game.region)+' · '+escapeHTML(game.platform)+'</p>'+
        '<div class="game-card-bottom"><span>'+escapeHTML(game.summary)+'</span></div>'+
      '</div>'+
    '</article>';
  }).join("");
  bindPokemonArtworkFallbacks(grid);
}

function initGames() {
  $("#game-search").addEventListener("input",event=>{gameSearchTerm=event.target.value;renderGames();});
  $("#game-generation").addEventListener("change",event=>{selectedGameGeneration=event.target.value;renderGames();});
  $("#game-kind-filters").addEventListener("click",event=>{
    const button=event.target.closest("[data-kind]");
    if (!button) return;
    currentGameKind=button.dataset.kind;
    $$("[data-kind]").forEach(item=>item.classList.toggle("active",item===button));
    renderGames();
  });
  $$("[data-game-view]").forEach(button=>button.addEventListener("click",()=>{
    currentGameView=button.dataset.gameView;
    $$("[data-game-view]").forEach(item=>item.classList.toggle("active",item===button));
    renderGames();
  }));
  renderGames();
}

function renderFanGames() {
  const entries=fanProjects.filter(project=>currentFanKind==="all" || project.kind===currentFanKind);
  const countEl=$("#fan-result-count");
  if (countEl) countEl.textContent=entries.length+" "+(entries.length===1?"project":"projects");
  const grid=$("#fan-grid");
  if (!entries.length) {
    grid.innerHTML='<div class="empty-state">No fan projects match that category.</div>';
    return;
  }
  grid.innerHTML=entries.map(project=>
    '<article class="fan-card">'+
      '<div class="fan-card-head"><span class="fan-type">'+escapeHTML(project.type)+'</span><span class="fan-symbol">F</span></div>'+
      '<h3>'+escapeHTML(project.name)+'</h3>'+
      '<p>'+escapeHTML(project.desc)+'</p>'+
      '<div class="fan-card-foot"><span class="platform-label">'+escapeHTML(project.platform)+'</span>'+externalLink(project.url,project.label)+'</div>'+
    '</article>'
  ).join("");
}
function renderEmulators() {
  const grid=$("#emulator-grid");
  if(!grid) return;
  grid.innerHTML=emulators.map(item=>
    '<article class="fan-card">'+
      '<div class="fan-card-head"><span class="fan-type">EMULATION PROJECT</span><span class="fan-symbol">E</span></div>'+
      '<h3>'+escapeHTML(item.name)+'</h3>'+
      '<p>'+escapeHTML(item.desc)+'</p>'+
      '<div class="fan-card-foot"><span class="platform-label">'+escapeHTML(item.status)+'</span>'+externalLink(item.url,"Project / history")+'</div>'+
    '</article>'
  ).join("");
}
function initFanGames() {
  $("#fan-filters").addEventListener("click",event=>{
    const button=event.target.closest("[data-fan-kind]");
    if (!button) return;
    currentFanKind=button.dataset.fanKind;
    $$("[data-fan-kind]").forEach(item=>item.classList.toggle("active",item===button));
    renderFanGames();
  });
  renderFanGames();
  renderEmulators();
}

function renderMobileApps() {
  $("#mobile-grid").innerHTML=mobileApps.map((app,index)=>
    '<article class="mobile-card">'+
      '<div class="mobile-app-icon">'+escapeHTML(app.symbol)+'</div>'+
      '<h3>'+escapeHTML(app.name)+'</h3>'+
      '<p>'+escapeHTML(app.category)+'<br>'+escapeHTML(app.platform)+'</p>'+
      externalLink(app.url,app.note)+
    '</article>'
  ).join("");
}

function renderCollections() {
  const render = (items, target, label) => {
    const grid=$(target);
    if(!grid) return;
    grid.innerHTML=items.map(item=>
      '<article class="collection-card">'+
        '<span class="collection-kind">'+escapeHTML(item.kind)+'</span>'+
        '<h3>'+escapeHTML(item.title)+'</h3>'+
        '<p>'+escapeHTML(item.summary)+'</p>'+
        '<div class="collection-card-foot"><span>'+escapeHTML(item.note)+'</span>'+externalLink(item.url,label)+'</div>'+
      '</article>'
    ).join("");
  };
  render(movies,"#movie-grid","Explore source");
  render(comics,"#comic-grid","Publisher catalogue");
  render(toys,"#toy-grid","Official shop");
  render(cards,"#card-grid","Official card site");
}

function openThemeDialog() {
  const dialog=$("#theme-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}
function applyTheme(theme) {
  if (!themes.includes(theme)) theme="league";
  document.body.dataset.theme=theme;
  safeStorage.set("poke-switch:theme:v2",theme);
  $$("[data-theme-choice]").forEach(button=>button.classList.toggle("active",button.dataset.themeChoice===theme));
  $$(".theme-choice").forEach(button=>button.classList.toggle("active",button.dataset.themeChoice===theme));
}
function initThemes() {
  const themeGrid=$("#theme-dialog-options");
  const dialog=$("#theme-dialog");
  themeGrid.innerHTML=themes.map(theme=>
    '<button class="theme-choice" data-theme-choice="'+theme+'" type="button"><i class="theme-dot dot-'+theme+'"></i>'+escapeHTML(themeLabels[theme])+'</button>'
  ).join("");
  const stored=safeStorage.get("poke-switch:theme:v2","league");
  applyTheme(stored);
  $("#theme-options").addEventListener("click",event=>{
    const button=event.target.closest("[data-theme-choice]");
    if (button) applyTheme(button.dataset.themeChoice);
  });
  themeGrid.addEventListener("click",event=>{
    const button=event.target.closest("[data-theme-choice]");
    if (!button) return;
    applyTheme(button.dataset.themeChoice);
    dialog.close();
  });
  $("#theme-open").addEventListener("click",openThemeDialog);
  const topbarTheme=$("#topbar-theme-open");
  if (topbarTheme) topbarTheme.addEventListener("click",openThemeDialog);
  $("#theme-dialog-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",event=>{
    if (event.target===dialog) dialog.close();
  });
}

const CACHE_PREFIX="poke-switch:api:";
const MEMORY_CACHE=new Map();
async function getJSON(path,ttl=7*24*60*60*1000) {
  const key=CACHE_PREFIX+path;
  const now=Date.now();
  const mem=MEMORY_CACHE.get(key);
  if (mem && Number.isFinite(mem.savedAt) && mem.savedAt<=now && now-mem.savedAt<ttl) {
    return mem.value;
  }
  const cached=safeStorage.get(key,null);
  if (
    cached &&
    typeof cached === "object" &&
    Number.isFinite(cached.savedAt) &&
    cached.savedAt <= now &&
    now - cached.savedAt < ttl &&
    Object.prototype.hasOwnProperty.call(cached,"value")
  ) {
    MEMORY_CACHE.set(key,{savedAt:cached.savedAt,value:cached.value});
    return cached.value;
  }
  const response=await fetch(POKEAPI+path,{headers:{Accept:"application/json"}});
  if (!response.ok) throw new Error("PokéAPI returned HTTP "+response.status);
  const data=await response.json();
  const savedAt=Date.now();
  MEMORY_CACHE.set(key,{savedAt,value:data});
  safeStorage.set(key,{savedAt,value:data},{silent:true});
  return data;
}

let pokemonList=[];
let dexVisible=30;
let dexFiltered=[];
let dexType="all";
let dexQuery="";
let dexLoading=false;
let dexControlsBound=false;
let dexTypeRequestId=0;
let pokemonDialogRequestId=0;
function pokemonIdFromUrl(url) {
  const parts=String(url).split("/").filter(Boolean);
  return Number(parts[parts.length-1]) || 0;
}
function spriteUrl(id) {
  return "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"+id+".png";
}
function shortDexNumber(id) {return "#"+String(id).padStart(4,"0");}
function typePills(types) {
  return (types||[]).map(item=>{
    const name=typeof item==="string"?item:item.type.name;
    return '<span class="type-badge type-'+escapeHTML(name)+'">'+escapeHTML(name)+'</span>';
  }).join("");
}
function resetDexFilters() {
  dexQuery="";
  dexType="all";
  const search=$("#dex-search");
  if (search) search.value="";
  const typeSelect=$("#dex-type");
  if (typeSelect) typeSelect.value="all";
  applyDexFilters();
}
function renderDex() {
  const grid=$("#dex-grid");
  const items=dexFiltered.slice(0,dexVisible);
  $("#dex-count").textContent=dexFiltered.length.toLocaleString()+" Pokémon in this result";
  $("#dex-load-more").hidden=dexVisible>=dexFiltered.length;
  if (!items.length) {
    const resetMarkup=pokemonList.length ? '<br><button class="button button-ghost" id="dex-reset-filters" type="button">Reset filters</button>' : "";
    grid.innerHTML='<div class="empty-state">No Pokémon found. Try a different name, number or type.'+resetMarkup+'</div>';
    const resetBtn=$("#dex-reset-filters");
    if (resetBtn) resetBtn.addEventListener("click",resetDexFilters);
    return;
  }
  grid.innerHTML=items.map(item=>
    '<button class="dex-card" type="button" data-pokemon-id="'+item.id+'" aria-label="Open '+escapeHTML(item.name.replace(/-/g," "))+' details">'+
      '<div class="dex-card-top"><span class="dex-number">'+shortDexNumber(item.id)+'</span><span class="dex-card-label">POKÉMON CARD</span></div>'+
      '<div class="dex-art" data-artwork-frame><img src="'+spriteUrl(item.id)+'" data-pokemon-art data-fallback="'+pokemonSpriteURL(item.id)+'" alt="Official artwork of '+escapeHTML(item.name.replace(/-/g," "))+'" loading="lazy" decoding="async"></div>'+
      '<div class="dex-card-info"><span class="dex-name">'+escapeHTML(item.name.replace(/-/g," "))+'</span>'+
      '<span class="dex-card-footer">NATIONAL POKÉDEX <span>↗</span></span></div>'+
    '</button>'
  ).join("");
  bindPokemonArtworkFallbacks(grid);
  grid.querySelectorAll("[data-pokemon-id]").forEach(button=>button.addEventListener("click",()=>openPokemon(Number(button.dataset.pokemonId))));
}
function applyDexFilters() {
  if (dexType === "all") dexTypeRequestId += 1;
  const rawQuery=dexQuery.trim().toLowerCase();
  const textQuery=rawQuery.replace(/-/g," ");
  const strippedHash=rawQuery.replace(/^#/,"");
  const numQuery=strippedHash.replace(/^0+(?=\d)/,"");
  const isNumericQuery=/^\d+$/.test(strippedHash);
  dexFiltered=pokemonList.filter(item=>{
    if (!rawQuery) return true;
    const normalizedName=item.name.toLowerCase();
    const nameMatch=normalizedName.includes(rawQuery) || normalizedName.replace(/-/g," ").includes(textQuery);
    const idMatch=isNumericQuery && (
      strippedHash.startsWith("0")
        ? (String(item.id)===numQuery || String(item.id).padStart(4,"0").startsWith(strippedHash))
        : String(item.id).includes(strippedHash)
    );
    return nameMatch || idMatch;
  });
  dexVisible=30;
  if (dexType!=="all") loadDexType(dexType);
  else renderDex();
}
async function loadDexType(type) {
  const requestId=++dexTypeRequestId;
  try {
    const response=await getJSON("/type/"+encodeURIComponent(type));
    if (requestId!==dexTypeRequestId || type!==dexType) return;
    const entries=Array.isArray(response && response.pokemon) ? response.pokemon : [];
    const ids=new Set(entries.map(entry=>pokemonIdFromUrl(entry && entry.pokemon && entry.pokemon.url)));
    const rawQuery=dexQuery.trim().toLowerCase();
    const textQuery=rawQuery.replace(/-/g," ");
    const strippedHash=rawQuery.replace(/^#/,"");
    const numQuery=strippedHash.replace(/^0+(?=\d)/,"");
    const isNumericQuery=/^\d+$/.test(strippedHash);
    dexFiltered=pokemonList.filter(item=>{
      if (!ids.has(item.id)) return false;
      if (!rawQuery) return true;
      const normalizedName=item.name.toLowerCase();
      const nameMatch=normalizedName.includes(rawQuery) || normalizedName.replace(/-/g," ").includes(textQuery);
      const idMatch=isNumericQuery && (
        strippedHash.startsWith("0")
          ? (String(item.id)===numQuery || String(item.id).padStart(4,"0").startsWith(strippedHash))
          : String(item.id).includes(strippedHash)
      );
      return nameMatch || idMatch;
    });
    renderDex();
  } catch(error) {
    if (requestId!==dexTypeRequestId || type!==dexType) return;
    $("#dex-grid").innerHTML='<div class="empty-state">Type filter is unavailable right now. '+escapeHTML(error.message)+'</div>';
    const countEl=$("#dex-count");
    if (countEl) countEl.textContent="Type filter unavailable";
    const moreBtn=$("#dex-load-more");
    if (moreBtn) moreBtn.hidden=true;
  }
}
async function initDex() {
  if (!dexControlsBound) {
    dexControlsBound=true;
    $("#dex-search").addEventListener("input",event=>{
      dexQuery=event.target.value;
      applyDexFilters();
    });
    $("#dex-type").addEventListener("change",event=>{
      dexType=event.target.value;
      applyDexFilters();
    });
    $("#dex-load-more").addEventListener("click",()=>{
      dexVisible+=30;
      renderDex();
    });
    $("#random-pokemon").addEventListener("click",async()=>{
      if (!pokemonList.length) {showToast("The Pokédex is still loading.");return;}
      const item=pokemonList[Math.floor(Math.random()*pokemonList.length)];
      await openPokemon(item.id);
    });
  }
  if (dexLoading) return;
  dexLoading=true;
  $("#dex-grid").innerHTML='<div class="empty-state">Loading the National Pokédex…</div>';
  try {
    const data=await getJSON("/pokemon-species?limit="+DEX_LIMIT+"&offset=0");
    const results=Array.isArray(data && data.results) ? data.results : [];
    pokemonList=results.map(item=>({name:item.name,id:pokemonIdFromUrl(item.url)})).filter(item=>item.id>0);
    pokemonList.sort((a,b)=>a.id-b.id);
    if (dexQuery.trim() || dexType!=="all") {
      applyDexFilters();
    } else {
      dexFiltered=pokemonList;
      $("#dex-count").textContent=pokemonList.length.toLocaleString()+" Pokémon indexed";
      renderDex();
    }
  } catch(error) {
    $("#dex-count").textContent="Pokédex offline";
    $("#dex-load-more").hidden=true;
    $("#dex-grid").innerHTML='<div class="empty-state">The live Pokédex could not connect. Check your connection and retry.<br><button class="button button-ghost" id="dex-retry" type="button">Retry</button></div>';
    const retry=$("#dex-retry");
    if (retry) retry.addEventListener("click",()=>{dexLoading=false;initDex();});
  } finally {
    dexLoading=false;
  }
}
async function openPokemon(id) {
  const dialog=$("#pokemon-dialog");
  const content=$("#pokemon-dialog-content");
  const requestId=++pokemonDialogRequestId;
  content.innerHTML='<h2 id="pokemon-dialog-title" class="sr-only">Loading Pokémon '+shortDexNumber(id)+'</h2><div class="empty-state">Loading Pokémon '+shortDexNumber(id)+'…</div>';
  if (!dialog.open) dialog.showModal();
  try {
    const results=await Promise.all([
      getJSON("/pokemon/"+id,24*60*60*1000),
      getJSON("/pokemon-species/"+id,7*24*60*60*1000)
    ]);
    if (requestId!==pokemonDialogRequestId || !dialog.open) return;
    const pokemon=results[0],species=results[1];
    const entry=(species.flavor_text_entries||[]).find(item=>item.language.name==="en" && item.version.name==="scarlet") ||
      (species.flavor_text_entries||[]).find(item=>item.language.name==="en") || null;
    const flavor=entry?entry.flavor_text.replace(/[\f\n\r]/g," "):"No English Pokédex entry is available for this Pokémon.";
    const artwork=pokemon.sprites && pokemon.sprites.other && pokemon.sprites.other["official-artwork"];
    const home=pokemon.sprites && pokemon.sprites.other && pokemon.sprites.other.home;
    const gallery=[
      {label:"Official artwork",kind:"OFFICIAL ART",src:artwork && artwork.front_default},
      {label:"Shiny artwork",kind:"SHINY ART",src:artwork && artwork.front_shiny},
      {label:"HOME render",kind:"HOME RENDER",src:home && home.front_default},
      {label:"Shiny HOME render",kind:"SHINY HOME",src:home && home.front_shiny},
      {label:"Classic sprite",kind:"SPRITE",src:pokemon.sprites && pokemon.sprites.front_default},
      {label:"Shiny sprite",kind:"SHINY SPRITE",src:pokemon.sprites && pokemon.sprites.front_shiny}
    ].map(item=>({...item,src:safeHttpUrl(item.src)}))
      .filter((item,index,list)=>item.src && list.findIndex(other=>other.src===item.src)===index);
    if(!gallery.length) gallery.push({label:"Official artwork",kind:"OFFICIAL ART",src:spriteUrl(id)});
    const stats=(pokemon.stats||[]).map(stat=>{
      const name=stat.stat.name.replace("special-","sp. ");
      const value=stat.base_stat;
      return '<div class="stat-row"><span>'+escapeHTML(name)+'</span><span class="stat-track"><span class="stat-fill" style="display:block;width:'+Math.min(100,value/2)+'%"></span></span><b>'+escapeHTML(value)+'</b></div>';
    }).join("");
    const thumbnails=gallery.map((image,index)=>
      '<button class="gallery-thumb '+(index===0?"active":"")+'" type="button" data-gallery-index="'+index+'" aria-label="Show '+escapeHTML(image.label)+'" aria-pressed="'+(index===0)+'">'+
        '<img src="'+escapeHTML(image.src)+'" alt="" loading="lazy" decoding="async"><span>'+escapeHTML(image.label)+'</span></button>'
    ).join("");
    content.innerHTML=
      '<div class="pokemon-lightbox-layout">'+
        '<section class="pokemon-gallery-panel" aria-label="Pokémon artwork gallery">'+
          '<div class="pokemon-gallery-heading"><span class="gallery-kicker">SPECIMEN VISUAL ARCHIVE</span><span class="gallery-kind" id="gallery-kind">'+escapeHTML(gallery[0].kind)+'</span></div>'+
          '<div class="pokemon-gallery-stage" data-artwork-frame><div class="gallery-stage-disc"></div><img id="pokemon-gallery-main" src="'+escapeHTML(gallery[0].src)+'" data-pokemon-art data-fallback="'+pokemonSpriteURL(id)+'" alt="Official artwork of '+escapeHTML(pokemon.name.replace(/-/g," "))+'" decoding="async"></div>'+
          '<div class="pokemon-gallery-thumbs" role="group" aria-label="Available artwork and sprite views">'+thumbnails+'</div>'+
          '<p class="gallery-source-note">Available artwork and sprites served by the PokéAPI sprite collection. Some Pokémon have fewer image variants.</p>'+
        '</section>'+
        '<aside class="pokemon-detail-panel">'+
          '<div class="pokemon-detail-overline">NATIONAL POKÉDEX <span>'+shortDexNumber(id)+'</span></div>'+
          '<h2 id="pokemon-dialog-title">'+escapeHTML(pokemon.name.replace(/-/g," "))+'</h2>'+
          '<div class="dialog-types">'+typePills(pokemon.types)+'</div>'+
          '<div class="pokemon-detail-meta"><span>Height <b>'+(pokemon.height/10).toFixed(1)+' m</b></span><span>Weight <b>'+(pokemon.weight/10).toFixed(1)+' kg</b></span></div>'+
          '<p class="pokemon-detail-flavor">'+escapeHTML(flavor)+'</p>'+
          '<h3 class="stats-heading">BASE STAT PROFILE</h3><div class="stats-list">'+stats+'</div>'+
          '<p class="source-note">Species entry and base stats from PokéAPI. Descriptions can vary by game version.</p>'+
        '</aside>'+
      '</div>';
    bindPokemonArtworkFallbacks(content);
    content.querySelectorAll("[data-gallery-index]").forEach(button=>button.addEventListener("click",()=>{
      const selected=gallery[Number(button.dataset.galleryIndex)];
      if(!selected) return;
      const main=$("#pokemon-gallery-main",content);
      if (main) {
        main.dataset.fallbackUsed="false";
        main.src=selected.src;
        main.alt=selected.label+" of "+pokemon.name.replace(/-/g," ");
      }
      $("#gallery-kind",content).textContent=selected.kind;
      content.querySelectorAll("[data-gallery-index]").forEach(item=>{
        const active=item===button;
        item.classList.toggle("active",active);
        item.setAttribute("aria-pressed",String(active));
      });
    }));
  } catch(error) {
    if (requestId!==pokemonDialogRequestId || !dialog.open) return;
    content.innerHTML='<h2 id="pokemon-dialog-title" class="sr-only">Pokémon unavailable</h2><div class="empty-state">Could not load this Pokémon right now. '+escapeHTML(error.message)+'</div>';
  }
}
function initDexDialog() {
  const dialog=$("#pokemon-dialog");
  $("#pokemon-dialog-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",event=>{
    if (event.target===dialog) dialog.close();
  });
}

let currentDailyPokemonId=25;
let dailyFactLoaded=false;
let dailyFactRequestId=0;
function dailyPokemonIdForToday() {
  const day=Math.floor(Date.now()/86400000);
  return (day%1025)+1;
}
async function loadDailyFact(customId) {
  const id=Number.isInteger(customId) && customId>=1 && customId<=1025 ? customId : dailyPokemonIdForToday();
  const requestId=++dailyFactRequestId;
  const art=$("#daily-art");
  $("#daily-name").textContent="Loading today's entry…";
  $("#daily-text").textContent="Looking up a Pokédex entry for today.";
  try {
    const values=await Promise.all([getJSON("/pokemon/"+id),getJSON("/pokemon-species/"+id)]);
    if (requestId!==dailyFactRequestId) return;
    const pokemon=values[0],species=values[1];
    const entries=(species.flavor_text_entries||[]).filter(item=>item.language.name==="en");
    const chosen=entries.find(item=>item.version.name==="scarlet") || entries[0];
    const displayName=pokemon.name.replace(/-/g," ");
    currentDailyPokemonId=id;
    dailyFactLoaded=true;
    $("#daily-name").textContent=displayName+" · "+shortDexNumber(id);
    $("#daily-text").textContent=chosen?chosen.flavor_text.replace(/[\f\n\r]/g," "):"Discover this Pokémon in the Pokédex.";
    $("#daily-source").textContent=(chosen?"Pokédex entry · "+chosen.version.name:"Pokédex entry")+" · Powered by PokéAPI";
    if (art) {
      art.classList.remove("artwork-unavailable");
      art.innerHTML='<img src="'+spriteUrl(id)+'" data-pokemon-art data-fallback="'+pokemonSpriteURL(id)+'" alt="Official artwork of '+escapeHTML(displayName)+'" loading="lazy" decoding="async">';
      bindPokemonArtworkFallbacks(art);
    }
  } catch(error) {
    if (requestId!==dailyFactRequestId) return;
    dailyFactLoaded=false;
    $("#daily-name").textContent="Daily entry unavailable";
    $("#daily-text").textContent="The Pokédex service could not be reached. The rest of Poke-Switch still works.";
    $("#daily-source").textContent="Try again when the connection is available.";
  }
}
function initDaily() {
  loadDailyFact();
  $("#daily-refresh").addEventListener("click",()=>{
    if (!dailyFactLoaded) {
      loadDailyFact();
      return;
    }
    let nextId=Math.floor(Math.random()*1025)+1;
    if (nextId===currentDailyPokemonId) nextId=(nextId%1025)+1;
    loadDailyFact(nextId);
  });
  const dailyOpen=$("#daily-open");
  if (dailyOpen) dailyOpen.addEventListener("click",()=>openPokemon(currentDailyPokemonId));
}

const defaultRequests=[
  {id:"wish-scarlet-violet",title:"Pokémon Scarlet & Violet",votes:0},
  {id:"wish-legends-za",title:"Pokémon Legends: Z-A",votes:0},
  {id:"wish-legends-arceus",title:"Pokémon Legends: Arceus",votes:0},
  {id:"wish-classics",title:"A classic Pokémon collection for PC",votes:0}
];
let requests=normalizeWishboard(safeStorage.get("poke-switch:requests",null),defaultRequests);
let votedRequests=normalizeVotedRequests(safeStorage.get("poke-switch:voted",[]),new Set(requests.map(request=>request.id)));
function sortedRequests() {
  return requests.slice().sort((a,b)=>(Number(b.votes)||0)-(Number(a.votes)||0) || String(a.title||"").localeCompare(String(b.title||"")));
}
function saveRequests() {
  safeStorage.set("poke-switch:requests",requests);
  safeStorage.set("poke-switch:voted",Array.from(votedRequests));
}
function renderRequests(focusVoteId) {
  const list=$("#request-list");
  const sorted=sortedRequests();
  if (!sorted.length) {
    list.innerHTML='<div class="empty-state">No requests yet. Add the first PC release wish.</div>';
    return;
  }
  list.innerHTML=sorted.map(request=>{
    const voted=votedRequests.has(request.id);
    const votes=Math.max(0,Number(request.votes)||0);
    return '<article class="request-item">'+
      renderWishArtwork(request)+
      '<div class="wish-copy"><span class="wish-copy-kicker">PC RELEASE WISH</span>'+
      '<span class="request-title">'+escapeHTML(request.title)+'</span>'+
      '<span class="request-votes">'+votes+' local vote'+(votes===1?"":"s")+'</span></div>'+
      '<div class="wish-actions">'+
        '<button class="vote-button '+(voted?"voted":"")+'" type="button" data-vote="'+escapeHTML(request.id)+'" aria-label="'+(voted?"Remove your vote":"Vote for")+' '+escapeHTML(request.title)+'" aria-pressed="'+voted+'">'+(voted?"✓":"↑")+'</button>'+
        '<button class="remove-wish-button" type="button" data-remove="'+escapeHTML(request.id)+'" aria-label="Remove '+escapeHTML(request.title)+' from local wishboard" title="Remove from local wishboard">×</button>'+
      '</div>'+
    '</article>';
  }).join("");
  bindPokemonArtworkFallbacks(list);
  list.querySelectorAll("[data-vote]").forEach(button=>button.addEventListener("click",()=>toggleVote(button.dataset.vote)));
  list.querySelectorAll("[data-remove]").forEach(button=>button.addEventListener("click",()=>removeRequest(button.dataset.remove)));
  if (focusVoteId) {
    const btn=Array.from(list.querySelectorAll("[data-vote]")).find(el=>el.dataset.vote===focusVoteId);
    if (btn) btn.focus();
  }
}
function toggleVote(id) {
  const request=requests.find(item=>item.id===id);
  if (!request) return;
  if (votedRequests.has(id)) {
    votedRequests.delete(id);
    request.votes=Math.max(0,(Number(request.votes)||0)-1);
  } else {
    votedRequests.add(id);
    request.votes=Math.min(MAX_LOCAL_VOTES,(Number(request.votes)||0)+1);
  }
  saveRequests();
  renderRequests(id);
}
function removeRequest(id) {
  const index=requests.findIndex(item=>item.id===id);
  if (index<0) return;
  const removed=requests[index];
  requests.splice(index,1);
  votedRequests.delete(id);
  saveRequests();
  renderRequests();
  showToast('Removed "'+removed.title+'" from your local wishboard.');
}
let wishIdCounter=0;
function createWishId() {
  wishIdCounter+=1;
  return "wish-"+Date.now().toString(36)+"-"+wishIdCounter.toString(36)+"-"+Math.random().toString(36).slice(2,6);
}
function initRequests() {
  renderRequests();
  $("#request-form").addEventListener("submit",event=>{
    event.preventDefault();
    const input=$("#request-title");
    const title=input.value.trim();
    if (title.length<3 || title.length>90 || /[\u0000-\u001f\u007f]/.test(title)) {showToast("Use a game title between 3 and 90 characters.");return;}
    const existing=requests.find(item=>item.title.toLowerCase()===title.toLowerCase());
    if (existing) {showToast("That request is already on your wishboard.");input.value="";return;}
    if (requests.length>=MAX_LOCAL_REQUESTS) {showToast("This browser wishboard has reached the 200-request limit.");return;}
    requests.push({id:createWishId(),title,votes:0});
    saveRequests();
    renderRequests();
    input.value="";
    showToast("Added to your local PC wishboard.");
  });
  $("#copy-request").addEventListener("click",async()=>{
    const top=sortedRequests().slice(0,4).map((item,index)=>(index+1)+". "+item.title).join("\n");
    const message="Hello Nintendo team,\n\nI would love to see official Pokémon games become available on PC, alongside Nintendo platforms. My most-requested titles are:\n"+(top||"A Pokémon game collection for PC.")+"\n\nPlease consider PC releases or official PC versions in the future. Thank you for listening to fans.\n\n— A Pokémon player";
    try {
      await navigator.clipboard.writeText(message);
      $("#copy-feedback").textContent="Message copied. Open Nintendo Support to send your feedback.";
      showToast("Request message copied.");
    } catch(error) {
      const textarea=document.createElement("textarea");
      textarea.value=message;
      textarea.style.position="fixed";textarea.style.opacity="0";
      document.body.appendChild(textarea);textarea.select();
      const copied=document.execCommand("copy");
      textarea.remove();
      $("#copy-feedback").textContent=copied?"Message copied. Open Nintendo Support to send your feedback.":"Copy failed. Please select and copy the message manually.";
    }
  });
  const exportBtn=$("#export-wishboard");
  if (exportBtn) {
    exportBtn.addEventListener("click",()=>{
      const payload=JSON.stringify({exportedAt:new Date().toISOString(),scope:"browser-local-only",requests:sortedRequests(),votedIds:Array.from(votedRequests)},null,2);
      const blob=new Blob([payload],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url;link.download="poke-switch-wishboard-local.json";
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),500);
      showToast("Exported your local PC wishboard JSON.");
    });
  }
  const resetBtn=$("#reset-wishboard");
  if (resetBtn) {
    resetBtn.addEventListener("click",()=>{
      requests=[];
      votedRequests.clear();
      saveRequests();
      renderRequests();
      $("#copy-feedback").textContent="Local browser wishboard cleared.";
      showToast("Cleared all local wishboard entries.");
    });
  }
}

const VIEW_META = {
  discover:{title:"Discover",kicker:"FIELD GUIDE"},
  games:{title:"Game library",kicker:"CURATED GAME DIRECTORY"},
  regions:{title:"Region atlas",kicker:"NINE REGION MAPS"},
  pokedex:{title:"Pokédex",kicker:"NATIONAL DEX"},
  "fan-games":{title:"Fan universe",kicker:"COMMUNITY PROJECTS"},
  mobile:{title:"Mobile games",kicker:"POKÉMON ON THE GO"},
  collections:{title:"Movies, comics & toys",kicker:"MEDIA AND COLLECTIBLES"},
  requests:{title:"PC wishboard",kicker:"COMMUNITY REQUESTS"}
};
const SECTION_ROUTES = {
  "emulation-projects":{view:"fan-games",sectionId:"emulation-projects",title:"Emulation lab",kicker:"PRESERVATION & ENGINEERING"}
};

function showView(name, updateHistory=false) {
  const sectionRoute=Object.prototype.hasOwnProperty.call(SECTION_ROUTES,name)?SECTION_ROUTES[name]:null;
  const viewName=sectionRoute?sectionRoute.view:(Object.prototype.hasOwnProperty.call(VIEW_META,name)?name:"discover");
  const routeKey=sectionRoute?name:viewName;
  $$(".app-view").forEach(view=>{
    const active=view.dataset.view===viewName;
    view.hidden=!active;
    view.classList.toggle("is-active",active);
  });
  $$(".side-link[data-view-target]").forEach(link=>{
    const sectionTarget=link.dataset.sectionTarget || "";
    const active=sectionTarget ? routeKey===sectionTarget : (link.dataset.viewTarget===viewName && !sectionRoute);
    link.classList.toggle("active",active);
    if(active) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  });
  const meta=sectionRoute || VIEW_META[viewName];
  $("#page-heading").textContent=meta.title;
  $("#page-kicker").textContent=meta.kicker;
  document.title="Poke-Switch — "+meta.title;
  document.body.dataset.currentView=viewName;
  const activeView=$('.app-view[data-view="'+viewName+'"]');
  if(activeView) {
    if(sectionRoute) {
      const targetSection=document.getElementById(sectionRoute.sectionId);
      if(targetSection) {
        const targetTop=Math.max(0, targetSection.offsetTop - 24);
        activeView.scrollTop=targetTop;
      }
    } else {
      activeView.scrollTop=0;
    }
  }
  const main=$("#app-main");
  if(main) main.scrollTop=0;
  const targetHash="#"+routeKey;
  if(updateHistory && location.hash!==targetHash) history.pushState({view:routeKey},"",targetHash);
}

function renderRegions() {
  const grid=$("#region-grid");
  if(!grid) return;
  if(!regions.length) {
    grid.innerHTML='<div class="empty-state">The region atlas data is unavailable.</div>';
    return;
  }
  grid.innerHTML=regions.map((region,index)=>{
    const imageUrl=safeHttpUrl(region.image);
    const artMarkup=imageUrl
      ? '<span class="region-card-art"><img src="'+escapeHTML(imageUrl)+'" alt="'+escapeHTML(region.imageAlt)+'" loading="lazy" decoding="async"></span>'
      : '<span class="region-card-art map-unavailable"></span>';
    return '<button class="region-card" type="button" data-region-id="'+escapeHTML(region.id)+'" aria-label="Open the '+escapeHTML(region.name)+' region map">'+
      '<span class="region-card-number">'+String(index+1).padStart(2,"0")+'</span>'+
      '<span class="region-card-generation">GEN '+escapeHTML(region.generation)+'</span>'+
      artMarkup+
      '<span class="region-card-copy"><b>'+escapeHTML(region.name)+'</b><small>'+escapeHTML(region.games)+'</small><span class="region-card-open">EXPLORE MAP <i>↗</i></span></span>'+
    '</button>';
  }).join("");
  grid.querySelectorAll("[data-region-id]").forEach(button=>button.addEventListener("click",()=>openRegion(button.dataset.regionId)));
  grid.querySelectorAll("img").forEach(image=>image.addEventListener("error",()=>{
    const art=image.closest(".region-card-art");
    if(art) art.classList.add("map-unavailable");
    image.remove();
  },{once:true}));
}

function openRegion(id) {
  const region=regions.find(item=>item.id===id);
  if(!region) return;
  const dialog=$("#region-dialog");
  const content=$("#region-dialog-content");
  const sourceUrl=safeHttpUrl(region.source);
  const imageUrl=safeHttpUrl(region.image);
  const landmarks=(Array.isArray(region.landmarks)?region.landmarks:[])
    .filter(item=>typeof item==="string")
    .map(item=>'<span class="landmark-chip">'+escapeHTML(item)+'</span>').join("");
  const sourceLink=sourceUrl
    ? '<a href="'+escapeHTML(sourceUrl)+'" target="_blank" rel="noopener noreferrer">OPEN SOURCE ↗</a>'
    : '<span class="source-unavailable">SOURCE UNAVAILABLE</span>';
  const mapImage=imageUrl
    ? '<img src="'+escapeHTML(imageUrl)+'" alt="'+escapeHTML(region.imageAlt)+'" decoding="async">'
    : '<div class="empty-state">Map image unavailable.</div>';
  const footerLink=sourceUrl
    ? '<a class="region-source-link" href="'+escapeHTML(sourceUrl)+'" target="_blank" rel="noopener noreferrer">View map source <span>↗</span></a>'
    : '<span class="region-source-link">Map source unavailable</span>';
  content.innerHTML=
    '<div class="region-dialog-layout">'+
      '<section class="region-dialog-map">'+
        '<div class="region-dialog-map-top"><span>REGION MAP / GEN '+escapeHTML(region.generation)+'</span>'+sourceLink+'</div>'+
        '<div class="region-map-frame'+(imageUrl?"":" map-unavailable")+'">'+mapImage+'</div>'+
        '<p class="region-map-caption">'+escapeHTML(region.sourceLabel)+'</p>'+
      '</section>'+
      '<aside class="region-dialog-copy">'+
        '<span class="section-overline">REGION ATLAS / GENERATION '+escapeHTML(region.generation)+'</span>'+
        '<h2 id="region-dialog-title">'+escapeHTML(region.name)+'</h2>'+
        '<p>'+escapeHTML(region.description)+'</p>'+
        '<div class="region-dialog-section"><b>LANDMARKS TO FIND</b><div class="landmark-list">'+landmarks+'</div></div>'+
        '<div class="region-dialog-section"><b>FEATURED GAMES</b><p>'+escapeHTML(region.games)+'</p></div>'+
        footerLink+
        '<p class="region-rights-note">Map artwork is owned by its respective rights holders. Source links identify the referenced map or product collection.</p>'+
      '</aside>'+
    '</div>';
  const image=$(".region-map-frame img",content);
  if(image) {
    image.addEventListener("error",()=>{
      const frame=image.closest(".region-map-frame");
      if(frame) frame.classList.add("map-unavailable");
      image.remove();
    },{once:true});
  }
  if(!dialog.open) dialog.showModal();
}

function initRegionDialog() {
  const dialog=$("#region-dialog");
  $("#region-dialog-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",event=>{
    if(event.target===dialog) dialog.close();
  });
}

function closeMobileNavigation() {
  const sidebar=$("#app-sidebar"),toggle=$("#menu-toggle"),scrim=$("#app-mobile-scrim");
  sidebar.classList.remove("open");
  scrim.classList.remove("show");
  toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-label","Open navigation");
  toggle.textContent="☰";
}

function initNavigation() {
  const toggle=$("#menu-toggle"),sidebar=$("#app-sidebar"),scrim=$("#app-mobile-scrim");
  document.addEventListener("click",event=>{
    const link=event.target.closest("[data-view-target]");
    if(!link) return;
    if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showView(link.dataset.sectionTarget || link.dataset.viewTarget,true);
    closeMobileNavigation();
  });
  toggle.addEventListener("click",()=>{
    const open=!sidebar.classList.contains("open");
    sidebar.classList.toggle("open",open);
    scrim.classList.toggle("show",open);
    toggle.setAttribute("aria-expanded",String(open));
    toggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
    toggle.textContent=open?"×":"☰";
  });
  scrim.addEventListener("click",closeMobileNavigation);
  window.addEventListener("popstate",()=>{
    showView(location.hash.slice(1)||"discover",false);
    closeMobileNavigation();
  });
  const initial=location.hash.slice(1);
  showView(initial||"discover",false);
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape") closeMobileNavigation();
    const activeEl=document.activeElement;
    const activeTag=activeEl ? activeEl.tagName : "";
    const inEditable=Boolean(activeEl && activeEl.isContentEditable);
    if(event.key==="/" && !["INPUT","TEXTAREA","SELECT"].includes(activeTag) && !inEditable && !document.querySelector("dialog[open]")) {
      const current=document.body.dataset.currentView;
      const target=current==="pokedex"?"#dex-search":current==="games"?"#game-search":null;
      const input=target ? $(target) : null;
      if(input) {
        event.preventDefault();
        input.focus();
      }
    }
  });
}

function initApp() {
  bindPokemonArtworkFallbacks(document);
  initGames();
  renderRegions();
  initRegionDialog();
  initFanGames();
  renderMobileApps();
  renderCollections();
  initThemes();
  initDexDialog();
  initDaily();
  initRequests();
  initNavigation();
  initDex();
}
document.addEventListener("DOMContentLoaded",initApp);
