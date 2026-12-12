// Before adding to this game, read AGENTS.md at the top of the repository: how to build trains, cities,
// terrain and people at this quality, and how to test them.
// main.js — TCNM Railway: init, game loop, modes (walk / ride / drive),
// double-track main + branches + spurs + yards, spawnable trains & cars,
// autopilot, junctions, teleport, minimap, river/roads/attractions/subway.
import { createWorkMode } from './workmode.js';
import { initRealism } from './gfx/realism.js';
import { facadeBox, facadeMaterial, batchCityStatics } from './gfx/city.js';
import { GFX, setQuality } from './gfx/settings.js';
import { trackDiag, mapDump, blockerDiag, overlapDiag } from './gfx/diag.js';
import * as THREE from 'three';
import {
  ROUTE_POINTS, SHORT_POINTS, HIGH_POINTS, JUNCTIONS, STATIONS, SPURS,
  TRESTLES, TUNNELS, ROADS, AUSTIN_GRID, SITES, COTA_ROAD,
  WOODS_POINTS, SUMMIT_POINTS, COAST_POINTS, SOUTH_POINTS,
  TELLURIDE_POINTS, HERITAGE_POINTS, NORTHSTAR_POINTS, PECOS_POINTS,
  GULF2_POINTS, TROLLEY_POINTS, ASPEN_POINTS, ASPEN_SPUR_POINTS, HOUSTON2_POINTS, ARIZONA_POINTS, ARENA_POINTS, SPACEPORT_POINTS, AIRPORTS,
  WIMBERLEY_POINTS, UTAH_MAIN_POINTS, PACIFIC_POINTS, WYOMING_POINTS, MONTANA_POINTS, EAGLE_BYPASS_POINTS,
  PUBLIC_AIRPORTS, RIVER_POINTS, ZONES, WORLD, clampPlayableXZ, JACKS_AIRPORT_AT } from './route.js';
import {
  buildHudson, buildHudsonTender, buildHudsonCoach, buildHEBLoco, buildHEBReefer, buildProduceCar,
  buildYellowLoco, buildYellowCoach,
  buildDaylightLoco, buildDaylightTender, buildDaylightCoach, buildDaylightObs,
} from './stock5.js';
import { buildRedFreightLoco, buildRedHopper, buildTNLoco, buildTNCoalHopper, buildTNGrainHopper, buildTNBoxcar } from './stock6.js';
import { buildGreenLoco, buildGreenHopper } from './stock7.js';
import { NEW_TRAIN_ROSTER, NY_SPECIAL_ROSTER, buildNySubwayCar } from './stock8.js';
import { MISSION_ROSTER } from './missiontrains.js';
import { buildMissions } from './missions.js';
import { LUXURY_ROSTER } from './luxury.js';
import { buildSnackCar, buildOldSnackCar, buildDSSnackCar, buildWoodCoach } from './woodcoach.js';
import { buildSteamer, buildSteamTender } from './steamer.js';
import { ASPEN_LINE_POINTS, ASPEN_LINE, buildAspenLine } from './aspenline.js';
import { xmasDasherConsist, xmasSantaConsist, xmasGingerConsist, xmasPoleConsist, xmasHudsonConsist, xmasShunterConsist } from './christmas.js';
import { buildXmasPlaces } from './xmasplaces.js';
import { nyFreightConsist, nySparklerConsist, nyChiefConsist, nyBulletConsist, nyHudsonConsist } from './newyear.js';
import { buildingRewards, rewardById } from './buildrewards.js';
import { TELLURIDE_LINE_POINTS, TELLURIDE_LINE, buildTellurideLine } from './tellurideline.js';
import { buildJetFlat, buildF1Loco, buildF1Carrier, buildCandyLoco, buildCandyCar, buildCrusherLoco, buildMonsterFlat } from './stock4.js';
import { buildCandyFactory } from './candyfactory.js';
import { buildCookieFactory } from './cookiefactory.js';
import { buildCrayolaFactory } from './crayolafactory.js';
import { buildLegoFactory } from './legofactory.js';
import {
  buildLegoLoco, buildLegoBrickCar, buildLegoCoach, buildLegoCaboose, buildLegoConsist,
} from './legostock.js';
import { buildAirports } from './airports.js';
import { buildPublicAirports, setShopLabels } from './bigairports.js';
import { installShopItems, createShopping, SHOP_ITEMS, COTA_TEES } from './shop.js';
import { layerOf, layerDecals, clearLayerDecals } from './teamwear.js';
import { createApplePay } from './applepay.js';
import { ferrariPrice, hasFerrariCard, FERRARI_OFF } from './ferraricard.js';
import { createInflight } from './inflight.js';
import { initBackpack, addToBackpack, backpackHas, backpackItems, reloadBackpack, takeFromBackpack } from './backpack.js';
import { createDisplayRooms } from './displayroom.js';
import { shirtPrintTex } from './terminal.js';
import { buildBigMine } from './mine2.js';
import { buildTelluride } from './telluride.js';
import { buildMansion } from './mansion.js';
import { buildJacksRailway } from './jacksrail.js';
import { buildGlassMansions } from './glassmansions.js';
import { buildRealCrossings } from './crossings.js';
import { buildMilitaryBase, buildArmyLoco, buildTankFlat, buildMissileCar } from './military.js';
import { buildScuderia } from './racing team.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail } from './gfx/speedtrain.js';
import { PADDOCK_EXPRESS } from './cotapaddock.js';
const AGENT_MIDNIGHT = { body: 0x101218, stripe: 0xd8b24a, skirt: 0x08090b, roof: 0x22252b };   // the Secret Agent job's level-4 train
import { buildDriveIn } from './drivein.js';
import { buildMovieSet } from './movieset.js';
import { buildVegas, buildVegasLoco, buildVegasCoach } from './vegas.js';
import { buildFarm } from './farm.js';
import { buildFarmLoco, buildGrainHopper, buildHayFlat, buildMilkTank } from './farmstock.js';
import { initTouchUI } from './touchui.js';
import { initInstruments, configInstruments, setInstrumentsVisible, updateInstruments } from './instruments.js';
import { TrackTable, OpenTrack, OffsetTrack, offsetLoopPoints, buildTrackMeshes, buildAlignment, fitProfile, updateTrackLod, trackLodStats, warmTrack } from './track.js';
import { createConnectors } from './connectors.js';
import { initWorld, addTerrainTrack, addWalkable, addBlocker, addRoomWalls, addInterior, buildTerrain, buildScenery, buildSky, buildClouds, updateClouds, updateTerrainStream, warmTerrain, groundHeightAt, heightAt, heightRaw, autoBores, beginTrainDecks, addTrainDeck, trainCarUnder, dsBand } from './world.js';
import { updateTreeLod, treeLodStats } from './gfx/trees.js';
import { startGroundFx, updateGroundFx } from './gfx/groundcover.js';
import { updateCulling, cullStats, guardVisibilityPass } from './gfx/cull.js';
import { createAutoSpawner } from './spawner.js';
import { createTraffic, followCap, tailOnTable } from './traffic.js';
import { layoutAustinYard, layoutHoustonYard, buildYardScenery } from './yards.js';
import { buildStations, buildYardAndIndustries, buildSpawnPads, buildSwitchStand, buildTrestles, buildTunnels, buildBores } from './structures.js';
import {
  buildDiesel, buildSteamLoco, buildTender, buildCoach,
  buildSuperliner, buildEagleSleeper, buildGenesis, buildCharger, buildAiroCar, buildBoxcar, buildGondola,
  buildTankCar, buildLogCar, buildCaboose,
  buildWarbonnet, buildStreamliner, buildChiefObservation, buildJupiter, buildJupiterTender,
  buildOldCoach, buildPumpkin, buildWellCar, buildGoose, buildClass33, buildHeavyDiesel, buildDsDiesel, buildScuderiaSwitcher, buildDurangoSwitcher, buildSpeeder, buildFlatCar,
} from './stock.js';
import {
  buildK36, buildK36Tender, buildK28, buildK28Tender, buildK37, buildK37Tender, buildDSCoach, buildDSOpenAir, buildTexasSpecialLoco, buildTexasSpecialCoach,
  buildBigBoy, buildBigBoyTender, buildBumblebee, buildRPOCar, buildOreLoco, buildOreHopper,
  buildElectricLoco, buildAutorack, buildCarnivalLoco, buildCarnivalCar, buildSubwayCar, buildPlow,
  buildMineSubwayConsist, buildShadowMetroConsist, buildCookieLoco, buildCookieTender, buildCookieCar,
} from './stock2.js';
import {
  buildShay, buildLogDisconnect, buildSnowExpress, buildSkiCoach,
  buildGulfBreeze, buildCanopyCar, buildBluebonnet, buildBluebonnetTender,
  buildRDC, buildReefer, buildStockCar, buildChipHopper, buildObservation,
  buildBullet, buildBulletCar, buildBulletTail, buildHiTechLoco, buildHiTechCar, buildHiTechTail,
} from './stock3.js';
import { buildRiverAndBay, buildHarbor } from './river.js';
import { buildPassengerShips } from './ships.js';
import { buildSpyHq } from './spyhq.js';
import { buildAgentJob } from './agentjob.js';
import { buildFUnitIn, buildCoachIn } from './superchief.js';
import { buildRoads, planRoadClear } from './roads.js';
import { buildAttractions } from './attractions.js';
import { buildCota } from './cota.js';
import { createRaceTv } from './cotatv.js';
import { createRaceFeed } from './racefeed.js';
import { createRaceScreens } from './racescreen.js';
import { registerPhoneApp } from './phone.js';
import { setLiveShow } from './inflightshows.js';
import { createBadges } from './badges.js';
import { planMtnRoad, buildMtnRoad } from './mtnroad.js';
import { buildHadleyPark } from './hadleypark.js';
import { buildSignals } from './signals.js';
import { buildTurntable, buildRoundhouse } from './turntable.js';
import { buildMuseum } from './museum.js';
import { buildTowns } from './towns.js';
import { buildPeople } from './people.js';
import { buildJobs } from './jobs.js';
import { buildWeather, CYCLE as DAY_CYCLE } from './weather.js';
import { createTimeWarp } from './timewarp.js';
import { buildNightLife } from './nightlife.js';
import { updateAviationLights } from './aviationlights.js';
import { buildTrailheads } from './trailheads.js';
import { buildNorthwoods } from './northwoods.js';
import { buildWildlife } from './wildlife.js';
import { buildSkiResort } from './skiresort.js';
import { buildBeachTown } from './beachtown.js';
import { buildHillCountry } from './hillcountry.js';
import { buildSanAntonio } from './sanantonio.js';
import { createNeighborhoods } from './neighborhoods.js';
import { createApartments } from './apartments.js';
import { buildHouston } from './houston.js';
import { buildLegoland } from './legoland.js';
import { buildFourSeasons } from './fourseasons.js';
import { buildFerrariLounge } from './ferrarilounge.js';
import { buildMcLarenLounge } from './mclarenlounge.js';
import { buildAmazonSites } from './amazonsites.js';
import { createAmazonApp } from './amazon.js';
import { createCarDealers } from './cardealers.js';
import { createAcelaHall } from './acelahall.js';
import { buildAcelaSet } from './acela.js';
import { buildChurch } from './church.js';
import { buildBigBoxStores } from './bigbox.js';
import { createHomeDepot } from './homedepot.js';
import { createCargoDock } from './cargodock.js';
import { createCargoAirports } from './cargoairports.js';
import { createDeliveryCenters } from './deliverycenters.js';
import { stockRule } from './stockrule.js';
import { createStockTags } from './stocktags.js';
import { createNightVans } from './nightvans.js';
import { createHomeDelivery, deliveryHomes } from './homedelivery.js';
import { LIFT as F1_LIFT } from './f1lift.js';
import { createFreightYards } from './freightyards.js';
import { createFreightTrains } from './freighttrains.js';
import { createSupplyWorks } from './supplyworks.js';
import { WAREHOUSE_PASS } from './supplychain.js';
import { buildMonsterStand } from './monsterstand.js';
import { createGingerbread } from './gingerbread.js';
import { ONLINE_DIECASTS } from './bigboxgoods.js';
import { buildAustinShops } from './austinshops.js';
import { buildGalveston } from './galveston.js';
import { buildAirIsland } from './airisland.js';
import { buildLowerLevel } from './lowerlevel.js';
import { createGateOps } from './gateops.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { buildUnderAirport, UNDER_HUBS } from './underairport.js';
import { createTickets } from './tickets.js';
import { createPlaneCabin } from './planecabin.js';
import { buildAspen } from './aspen.js';
import { buildAspenMansion } from './aspenmansion.js';
import { buildJackMansion, buildJackSubway } from './jackmansion.js';
import { buildCollectionMansion } from './collectionmansion.js';
import { buildJackRailway } from './jackrail.js';
import { buildJackRoad } from './jackroad.js';
import { planF1Delivery, buildF1Delivery } from './f1delivery.js';
import { buildF1Showroom } from './f1showroom.js';
import { at as cotaAtF1, STRAIGHT as COTA_STRAIGHT_F1 } from './cotalayout.js';
import { createCollection as createF1Collection } from './f1collection.js';
import { railsNear as railsNearW } from './world.js';
import { FLAT_PADS as FLAT_PADS_F1 } from './route.js';
import { buildJackWorkroom } from './jackwork.js';
import { buildGameHideout } from './gamehideout.js';
import { buildGolf } from './golf.js';
import { buildKarting } from './karting.js';
import { buildCars, buildCarModel } from './cars.js';
import { buildConstruction } from './construction.js';
import { buildConstructionTrain } from './constructiontrain.js';
import { buildArizona } from './arizona.js';
import { buildArkansas } from './arkansas.js';
import { buildWyoming } from './wyoming.js';
import { buildMontana } from './montana.js';
import { buildWimberley } from './wimberley.js';
import { buildMonsterArena } from './monsterarena.js';
import { buildSpaceCenter } from './spacecenter.js';
import { buildSubway } from './subway.js';
import { buildRobotaxiGarage } from './robotaxigarage.js';
import { buildMetroCar } from './gfx/metrocar.js';
import { buildSecretMetro } from './secretmetro.js';
import { buildNewYork } from './newyork.js';
import { buildAmtrak } from './amtrak.js';
import { buildAmtrakLounge } from './amtraklounge.js';
import { buildSleeperBerth } from './sleeperberth.js';
import { attachCabInterior, CAB_EYE } from './cabinterior.js';
import { buildTaxi, inTaxiArea } from './taxi.js';
import { createTaxiMap } from './taximap.js';
import { buildDriverRides } from './driverrides.js';
import { hasRidePass, ridePassRefusal, passRefusal as paddockRefusal } from './paddockpass.js';
import { buildPaddockBus } from './paddockbus.js';
import { buildCotaDropoff } from './cotadropoff.js';
import { createTagGame } from './tag.js';
import { buildLamy } from './lamy.js';
import { startAlaskaRegion, tickAlaskaRegion, alaskaTeleportItems, alaskaTeleport, alaskaLocation, shouldBlockNonARR, alaskaTimetable, loadAlaskaRegion } from './alaska-boot.js';
import { createIconCruise } from './iconcruise.js';
import { buildFanZone } from './fanzone.js';
import { TEAMS as COTA_TEAMS } from './cotarace.js';
import { buildBulletLounge } from './bulletlounge.js';
import { buildMining } from './mining.js';
import { ITEM_CATALOG, makeHeldItem, initItemBar, setItemBar } from './items.js';
import { Train, emitSmoke } from './train.js';
import { PHYS, curveSpeeds } from './trainphysics.js';
import { SmokePool } from './gfx/smoke.js';
import { NpcController } from './npc.js';
import { startDurango } from './durango.js';
import { buildDsRail, layDsTracks } from './dsrail.js';
import { buildDsRiver } from './dsriver.js';
import { setStoreHooks } from './storeextras.js';
import { trainModel, jetModel } from './collectmodels.js';
import { initSnapshot, pumpPictures, itemPicture, createInspector, WEAR, shirtPrintCanvas, capLogoCanvas, makePosterFlat } from './storeplay.js';
import { chestDecalGeometry } from './gfx/human.js';
import { Player, DEFAULT_LOOK, MIN_SCALE, MAX_SCALE, FREE_HAT_STYLES, EVENT_HAT_STYLES, PLAYER_SCALE } from './player.js';
import { CameraRig } from './camera.js';
import {
  initHud, setHelp, setPrompt, setTrainPanel, setLocation, setClock, formatGameTime, toggleSchedule, scheduleOpen, scheduleQuery, hideSchedule, setSchedule, setStationLookup, toast,
  toggleDsSchedule, dsScheduleOpen, hideDsSchedule, setDsSchedule,
  showCouplePrompt, hideCouplePrompt, couplePromptOpen, showUncoupleButton,
  showHowTo, hideHowTo, howToOpen,
  initMap, updateMap, setMapVisible, mapVisible, setMapEnlarged, mapEnlarged,
  initSpawnMenu, setMenuLists, showSpawnMenu, hideSpawnMenu, spawnMenuOpen,
  initTeleportMenu, showTeleportMenu, hideTeleportMenu, teleportMenuOpen,
  initResetButton, initSkyButton, initHangarButton, initStoreButton, initPhotoMode, initHideUi,
  setCoins, setKeys, setJob, showStoreMenu, hideStoreMenu, storeMenuOpen, initPromoBox,
  showKeypad, hideKeypad, keypadOpen, keypadKey,
  initAirMap, setAirMapVisible, airMapVisible, updateAirMap,
  initDamagePanel, showDamage, hideDamage, updateDamage,
  initCharacterMenu, initCharacterButton, showCharacterMenu, setCharacterLayers, hideCharacterMenu, characterMenuOpen,
  setCharacterUnlocks, setCharacterShirts,
  initTrainPaintMenu, initTrainPaintButton, showTrainPaintMenu, hideTrainPaintMenu, trainPaintMenuOpen,
  setTrainBuilderCatalog, DEFAULT_TRAIN_PAINT,
  initEventBanner, setEventBanner,
  initGolfHud, setGolfHud, showGolfCard,
  trackerArrow,
} from './hud.js';
import { buildBrassShop, BRASS_CATALOG, buildGoldCastleConsist, buildBakeryBigBoy, buildFlourLocal, buildOvenExpress, buildBunLocal } from './brassshop.js';
import { ensureAudio, dieselHorn, steamWhistle, birthdayHorn, patrioticHorn, couplerClank, railClack } from './audio.js';
import { buildBirthdayConsist, buildBirthdayFx, setBirthdayText, getBirthdayText } from './birthday.js';
import { buildAmerica250Consist, buildAmerica250Fx, isAmerica250Season } from './america250.js';
import { buildUsgpConsist, isUsgpSeason, updateUsgpLights } from './usgp.js';
import {
  EVENTS as SEASONAL_EVENTS, EVENT_GROUNDS,
  getActiveEvent, getNextEvent, getEventTiming, formatDuration,
  formatEventCountdown, formatEventRange,
  getEventMissions, getEventTrainIds, missionProgressLabel, missionRewardLabel,
} from './events.js';
import { buildEventGrounds } from './eventgrounds.js';
import { buildSideFun } from './sidefun.js';
import { wrap, clamp, mergeParts, PART_MAT, recolorGroup } from './util.js';
import {
  attachSessionFromBoot, watchPlayers, publishPose, leaveRoom, isMultiplayerActive,
  mountRoomChatUI, isChatFocused,
  publishNetTrain, removeNetTrain, watchNetTrains, clearMyNetTrains, getNetStats,
} from './multiplayer.js';
import { encodeLook, decodeLook, vehicleFor, tagText, GHOSTS } from './mplook.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildKartModel } from './gfx/funcars.js';

// --- multiplayer session (set by boot.js) — keeps Private Game saves pure -----
const MP_SESSION = attachSessionFromBoot(window.__TCNM_SESSION__) || { mode: 'solo' };
const IS_MP = MP_SESSION.mode === 'multiplayer' && !!MP_SESSION.code;
// In multiplayer, never read/write solo progress (coins, unlocks, discoveries…).
// Cosmetic prefs (look/scale) stay allowed. Profile lives under tcnm_mp_*.
if (IS_MP) {
  // Also block tcnm_save_v1 so multiplayer never overwrites your Private Game railway.
  const SOLO_KEYS = /^(tcnm_coins|tcnm_keys|tcnm_unlocks|tcnm_scale2|tcnm_planes|tcnm_discovered|tcnm_birthday|tcnm_kart|tcnm_sky|tcnm_save|tcnm_events_done|tcnm_event_progress|tcnm_event_missions|tcnm_event_stations|tcnm_accessories|tcnm_items|tcnm_held|tcnm_sidefun|tcnm_montana|tcnm_agent|tcnm_missionboard|tcnm_building_rewards)/;
  const _get = localStorage.getItem.bind(localStorage);
  const _set = localStorage.setItem.bind(localStorage);
  localStorage.getItem = (k) => (SOLO_KEYS.test(String(k)) ? null : _get(k));
  localStorage.setItem = (k, v) => {
    if (SOLO_KEYS.test(String(k))) return;
    return _set(k, v);
  };
}

// --- loading progress ---------------------------------------------------------
const status = (msg, isError) => { if (window.__loadStatus) window.__loadStatus(msg, isError); };
// Yield to the browser so input and the loading screen stay alive during the
// big world build. MessageChannel tasks are never throttled (hidden-tab
// setTimeout can be slowed to once a MINUTE, and long unyielding stretches
// make Chrome pop "Page Unresponsive") — rAF doesn't fire in hidden tabs.
const _yieldQ = [];
const _yieldChan = new MessageChannel();
_yieldChan.port1.onmessage = () => { const r = _yieldQ.shift(); if (r) r(); };
const breathe = () => new Promise(r => { _yieldQ.push(r); _yieldChan.port2.postMessage(0); });

// --- renderer & scene --------------------------------------------------------
const canvas = document.getElementById('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
} catch (err) {
  status('⚠ Your browser blocked 3D graphics (WebGL). Try Chrome or Edge.', true);
  throw err;
}
// The GPU can drop the WebGL context: iPads do it under memory pressure, PCs
// when the graphics driver resets. The canvas goes blank and the game LOOKS
// frozen. The OLD code force-reloaded the whole page here — a 1–2 minute rebuild
// on a tablet, which is the "froze and had to reload" pain. Instead we now
// recover IN PLACE: pause rendering, let the browser hand the context back, and
// three.js re-uploads its buffers/textures on the next frame. Every bit of game
// state (trains, your position, what you've unlocked) lives in plain JS, so
// nothing is lost — the screen just shows a little "reconnecting" note for a
// moment and then keeps going.
let contextLost = false;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();          // REQUIRED — without this the browser NEVER restores the context
  contextLost = true;
  try { BB('ctxlost'); } catch (err) {}
  showGpuOverlay(true);
});
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  showGpuOverlay(false);
  try { BB('ctxback'); } catch (err) {}
});
function showGpuOverlay(show) {
  let el = document.getElementById('gpu-recover');
  if (show) {
    if (!el) {
      el = document.createElement('div');
      el.id = 'gpu-recover';
      el.textContent = '🎮 Reconnecting graphics…';
      el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);' +
        'padding:14px 22px;background:rgba(0,0,0,.78);color:#fff;border-radius:12px;z-index:9999;' +
        'pointer-events:none;font:600 18px system-ui,-apple-system,sans-serif';
      document.body.appendChild(el);
    }
    el.style.display = 'block';
  } else if (el) {
    el.style.display = 'none';
  }
}
const isTouchDevice = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1
  || window.location.search.includes('touch');
// lets the HUD swap in finger-sized buttons and hide keyboard-only help (see hud.js)
if (isTouchDevice) document.body.classList.add('tcnm-touch');
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouchDevice ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // richer, filmic color
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // softer shadows cost a lot; these stay sharp enough

const scene = new THREE.Scene();
// Fog already hides anything past about 4200, so drawing out to 12000 was
// invisible work. New York still shows up, because the camera moves with you.
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 4800);

const _v1 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

// --- tracks: mains, branches, spurs, yards ---------------------------------------
status('Surveying the route…'); await breathe();
// Real railway rules (align.js): tell the track builder about every route up
// front so it knows where lines split and join, pin down the places that must
// not shift (stations, tunnel bores, declared trestles), then build each line
// with a minimum curve radius. Curves that the plain points would make too
// tight are widened automatically.
const MAIN_RADIUS = 100;     // tightest curve on the main line and its branches
TrackTable.declareRoutes([
  ROUTE_POINTS, SHORT_POINTS, HIGH_POINTS, WOODS_POINTS, SUMMIT_POINTS, COAST_POINTS, SOUTH_POINTS,
  TELLURIDE_POINTS, NORTHSTAR_POINTS, HOUSTON2_POINTS, WIMBERLEY_POINTS, EAGLE_BYPASS_POINTS,
  HERITAGE_POINTS, PECOS_POINTS, GULF2_POINTS, TROLLEY_POINTS, ASPEN_POINTS, ARIZONA_POINTS,
  ARENA_POINTS, SPACEPORT_POINTS, UTAH_MAIN_POINTS, PACIFIC_POINTS, WYOMING_POINTS, MONTANA_POINTS,
]);
for (const st of STATIONS) TrackTable.addPin(st.anchor[0], st.anchor[1], 40);
for (const t of TUNNELS) TrackTable.addPinZone(t.x1, t.z1, t.x2, t.z2, 10);
for (const t of TRESTLES) TrackTable.addPin(t.x, t.z, Math.min(40, t.r));
const rail = (pts, minRadius = MAIN_RADIUS, samples = 8192) => new TrackTable(pts, samples, { minRadius });
const tableWB = rail(ROUTE_POINTS);                                    // Track 1 — westbound
const tableEB = TrackTable.parallel(tableWB, -4.0, true);              // Track 2 — eastbound: exactly parallel, other way round
const tableShort = rail(SHORT_POINTS);                                 // Mesa Wells Cutoff loop
const tableHigh = rail(HIGH_POINTS);                                   // Silverpeak High Line loop
const tableWoods = rail(WOODS_POINTS);                                 // Northwoods Line loop
const tableSummit = rail(SUMMIT_POINTS);                               // Snowridge Summit loop
const tableCoast = rail(COAST_POINTS);                                 // Gulf Coast balloon loop
const tableSouth = rail(SOUTH_POINTS);                                 // Hill Country grand loop
const tableTelluride = rail(TELLURIDE_POINTS);                         // Telluride Extension loop
const dsRail = buildDsRail();                                         // every rail of the Durango & Silverton, as points
const dsLay = layDsTracks(dsRail);                                    // …and as tracks to draw
const tableSilverton = dsLay.main;                                 // Durango & Silverton, one way up
const tableHeritage = rail(HERITAGE_POINTS, 30, 2048);                 // Telluride Heritage Railroad
const tableNorthstar = rail(NORTHSTAR_POINTS);                         // North Star Loop
const tablePecos = rail(PECOS_POINTS, 90);                             // Pecos Valley Railway (standalone)
const tableAspenLine = rail(ASPEN_LINE_POINTS, 24, 4096);               // the Snowmass Railway: Aspen's airport up to Aspen (aspenline.js)
const tableTellurideLine = rail(TELLURIDE_LINE_POINTS, 24, 8192);      // the Telluride Airport Railway (tellurideline.js)
const tableGulf2 = rail(GULF2_POINTS, 90);                             // Houston–Galveston Railway (standalone)
const tableTrolley = rail(TROLLEY_POINTS, 16, 2048);                   // Galveston Island Trolley
const tableAspen = rail(ASPEN_POINTS, 80);                             // Aspen Snow Line (standalone)
const tableHouston2 = rail(HOUSTON2_POINTS);                           // Houston Line balloon branch
const tableArizona = rail(ARIZONA_POINTS, 90);                         // Grand Canyon Railway (standalone)
const tableArena = rail(ARENA_POINTS, 60);                             // Monster Truck Arena ring (standalone)
const tableSpaceport = rail(SPACEPORT_POINTS, 90);                     // Cape Texas Spaceport (standalone)
const tableWimberley = rail(WIMBERLEY_POINTS);                         // Wimberley Hills balloon (off the Hill Country Loop)
const tableUtahMain = rail(UTAH_MAIN_POINTS);                          // Ozark & Utah Main
const tablePacific = rail(PACIFIC_POINTS);                             // California & Nevada loop
const tableWyoming = rail(WYOMING_POINTS);                             // Devils Tower loop
const tableMontana = rail(MONTANA_POINTS);                             // Billings loop
const tableEagleBypass = rail(EAGLE_BYPASS_POINTS);                    // around Eagle Pass Summit
const tablesByRoute = {
  main: tableWB, short: tableShort, high: tableHigh,
  woods: tableWoods, summit: tableSummit, coast: tableCoast, south: tableSouth,
  telluride: tableTelluride, silverton: tableSilverton, northstar: tableNorthstar, pecos: tablePecos,
  gulf2: tableGulf2, trolley: tableTrolley, aspen: tableAspen, houston2: tableHouston2,
  arizona: tableArizona, arena: tableArena, spaceport: tableSpaceport, wimberley: tableWimberley,
  utahmain: tableUtahMain, pacific: tablePacific, wyoming: tableWyoming, montana: tableMontana,
  eaglebypass: tableEagleBypass,
};

// spur tables: a sampled prefix along the main line, then off into the wild
function leftOffset(table, s, lat, out) {
  table.posAt(s, out);
  table.tanAt(s, _v2);
  const lx = _v2.z, lz = -_v2.x;
  const ll = Math.hypot(lx, lz) || 1;
  out.x += (lx / ll) * lat;
  out.z += (lz / ll) * lat;
  return out;
}

// the turntable lead: a short stub off the main west of Bandera that dead-ends
// on the turntable bridge — the turntable IS this spur's turnaround
const TT_LEAD = {
  id: 'ttlead', name: 'Turntable Lead', junction: [1400, -185],
  points: [
    [1352, 2.0, -158], [1300, 2.0, -134], [1245, 2.0, -120],
    [1198, 2.05, -116], [1163, 2.1, -116],
  ],
};

// A branch shares its first and last stretch with the line it leaves and
// rejoins: those points are sampled ON that line (every 10 m) and marked
// `fixed`, so a train changing tables there does not move sideways. Everything
// in between is laid out with wide curves (see align.js).
function sharedRun(parent, sEnd, len, pts) {
  const first = pts.length;
  for (let d = len; d >= 0; d -= 10) {
    parent.posAt(parent.open ? Math.max(0, sEnd - d) : wrap(sEnd - d, parent.L), _v1);
    pts.push([_v1.x, _v1.y, _v1.z]);
  }
  return [first, pts.length - 1];
}
const SPUR_RADIUS = 70;      // tightest curve on spurs and branches
const YARD_RADIUS = 55;      // yard ladders, sidings and crossovers

const spurs = [...SPURS, TT_LEAD].map(def => {
  const sJ = tableWB.closestS(def.junction[0], def.junction[1]);
  const pts = [];
  const fixed = [sharedRun(tableWB, sJ, 160, pts)];
  for (const q of def.points) pts.push(q);
  if (def.returnPoints) for (const q of def.returnPoints) pts.push(q);
  // merge suffix: sampled ON the main line so the rejoin is seamless
  let sJoinMain = null;
  if (def.joinPoint) {
    sJoinMain = tableWB.closestS(def.joinPoint[0], def.joinPoint[1]);
    fixed.push(sharedRun(tableWB, sJoinMain, 120, pts));
  }
  const table = new OpenTrack(pts, 1024, false, { minRadius: def.minRadius || SPUR_RADIUS, fixed });
  const sp = {
    ...def, table, sJMain: sJ,
    // the switch is on the lead-in, in the first half. (The Harbor loop comes back past its own switch on
    // the way out, and the plain nearest-point search picked that second pass: 16 m of rail, no way in.)
    sJSpur: table.closestSIn(def.junction[0], def.junction[1], 0, table.L / 2),
    joinAt: null, viewEnd: table.L,
  };
  if (sJoinMain != null) {
    // transfer back to the main 40m before the join point; stop rendering the
    // spur a little past where it merges (the main's own rails take over)
    tableWB.posAt(sJoinMain - 40, _v1);
    sp.joinAt = { s: table.closestS(_v1.x, _v1.z), mainS: wrap(sJoinMain - 40, tableWB.L) };
    tableWB.posAt(sJoinMain - 120, _v1);
    let endS = table.closestS(_v1.x, _v1.z);
    if (endS < table.L / 2) endS = table.closestSAfter(table.L / 2, _v1.x, _v1.z);   // the merge is in the second half
    sp.viewEnd = Math.min(table.L, Math.max(sp.sJSpur + 8, endS + 15));
  }
  return sp;
});
const spurById = Object.fromEntries(spurs.map(s => [s.id, s]));
// the lead's rails stop at the pit edge — the turntable bridge takes over
spurById.ttlead.viewEnd = spurById.ttlead.table.L - 27;
for (const sp of spurs) {
  if (!(sp.viewEnd > sp.sJSpur)) sp.viewEnd = sp.table.L;
}

// Nevada special spurs: little cities off the Pacific loop. Either direction
// can take the switch, run the spur, and come back onto the loop.
const NEVADA_SPURS = [
  {
    id: 'carson', name: 'Carson City Spur',
    junction: [-10650, -2100],
    points: [[-10540, 12, -2280], [-10420, 12, -2460], [-10310, 12, -2580]],
    returnPoints: [[-10220, 12, -2420], [-10340, 12, -2240], [-10480, 12, -2080]],
    joinPoint: [-9900, -1900],
    city: { name: 'Carson City', state: 'NV', anchor: [-10310, -2580], depotColor: 0xc4a46a },
  },
  {
    id: 'elko', name: 'Elko Spur',
    junction: [-9900, -1900],
    points: [[-9780, 11, -2080], [-9660, 11, -2260], [-9540, 11, -2380]],
    returnPoints: [[-9460, 11, -2200], [-9580, 11, -2000], [-9720, 11, -1840]],
    joinPoint: [-10650, -2100],
    city: { name: 'Elko', state: 'NV', anchor: [-9540, -2380], depotColor: 0x8a3a2a },
  },
  {
    id: 'ely', name: 'Ely Spur',
    junction: [-11350, -1600],
    points: [[-11240, 15, -1780], [-11120, 16, -1960], [-11000, 16, -2080]],
    returnPoints: [[-10920, 15, -1900], [-11040, 15, -1720], [-11180, 15, -1560]],
    joinPoint: [-11850, -900],
    city: { name: 'Ely', state: 'NV', anchor: [-11000, -2080], depotColor: 0x6a8dc9 },
  },
];
const nevadaSpurs = NEVADA_SPURS.map(def => {
  const sJ = tablePacific.closestS(def.junction[0], def.junction[1]);
  const pts = [];
  const fixed = [sharedRun(tablePacific, sJ, 120, pts)];
  for (const q of def.points) pts.push(q);
  if (def.returnPoints) for (const q of def.returnPoints) pts.push(q);
  const sJoinMain = tablePacific.closestS(def.joinPoint[0], def.joinPoint[1]);
  fixed.push(sharedRun(tablePacific, sJoinMain, 90, pts));
  const table = new OpenTrack(pts, 1024, false, { minRadius: SPUR_RADIUS, fixed });
  const sJSpur = table.closestS(def.junction[0], def.junction[1]);
  tablePacific.posAt(sJoinMain - 30, _v1);
  const joinS = table.closestS(_v1.x, _v1.z);
  return {
    ...def, table, sJMain: sJ, sJSpur,
    home: tablePacific,
    joinAt: { s: joinS, mainS: wrap(sJoinMain - 30, tablePacific.L) },
    viewEnd: table.L,
  };
});
for (const sp of nevadaSpurs) spurs.push(sp);
spurById.carson = nevadaSpurs[0];
spurById.elko = nevadaSpurs[1];
spurById.ely = nevadaSpurs[2];

// the Aspen Branch — climbs off the Hill Country Loop, sweeps around Aspen
// on a wide curve, and comes back down to rejoin the loop. No reverse.
const aspenBranch = (() => {
  const sJ = tableSouth.closestS(-820, 720);
  const pts = [];
  const fixed = [sharedRun(tableSouth, sJ, 160, pts)];
  for (const q of ASPEN_SPUR_POINTS) pts.push(q);
  const sJoinMain = tableSouth.closestS(-380, 1330);
  fixed.push(sharedRun(tableSouth, sJoinMain, 90, pts));
  const table = new OpenTrack(pts, 2048, false, { minRadius: SPUR_RADIUS, fixed });
  tableSouth.posAt(sJoinMain - 30, _v1);
  const joinS = table.closestS(_v1.x, _v1.z);
  return {
    table, sJMain: sJ, sJSpur: table.closestS(-820, 720), viewEnd: table.L,
    joinAt: { s: joinS, mainS: wrap(sJoinMain - 30, tableSouth.L) },
  };
})();
tablesByRoute.aspenbranch = aspenBranch.table;

// above-ground links between the standalone railroads, and the rare-train tunnels
const connectors = createConnectors(scene, tablesByRoute);

// stations: the 6 towns plus the two spur-end terminals
const stationDefs = STATIONS.map(def => ({ ...def, table: tablesByRoute[def.route] || tableWB }));
stationDefs.push(
  { name: 'Harbor', state: 'TX', anchor: [1862, -425], depotColor: 0x4a7d8c, table: spurById.dock.table },
  { name: 'Aspen Village', state: 'CO', anchor: [-1010, 1425], depotColor: 0xdfe7ef, table: aspenBranch.table },
  { name: 'Lone Star Farm', state: 'TX', anchor: [1215, -390], depotColor: 0x8a3a2a, table: spurById.farm.table },
  { name: 'Cedar Draw', state: 'NM', anchor: [-180, -510], depotColor: 0xc4a46a, table: spurById.cedardraw.table },
  { name: 'Carson City', state: 'NV', anchor: [-10310, -2580], depotColor: 0xc4a46a, table: spurById.carson.table },
  { name: 'Elko', state: 'NV', anchor: [-9540, -2380], depotColor: 0x8a3a2a, table: spurById.elko.table },
  { name: 'Ely', state: 'NV', anchor: [-11000, -2080], depotColor: 0x6a8dc9, table: spurById.ely.table },
);

// spawn yards: a little ladder track beside each town station
const yards = [];
for (const def of stationDefs) {
  if (def.table.open) continue; // spur terminals: the spur itself is the yard
  const home = def.table;
  const s0 = home.closestS(def.anchor[0], def.anchor[1]) + 50;
  // The yard track swings out from the main on a gentle S-curve (about 60 m
  // radius), runs level alongside it 12 m away, and swings back in the same way.
  const OFF = 12, EASE = 66, OUT = 200, joinAt = OUT + EASE, END = joinAt + 34;
  const ss = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  leftOffset(home, s0 + 150, OFF, _v1);
  const flatY = _v1.y;
  const pts = [];
  for (let ds = 0; ds <= END; ds += 6) {
    const k = ds < EASE ? ss(ds / EASE) : ds <= OUT ? 1 : 1 - ss((ds - OUT) / EASE);
    leftOffset(home, s0 + ds, OFF * k, _v1);
    pts.push([_v1.x, _v1.y + (flatY - _v1.y) * k, _v1.z]);      // level in the yard, on the main's grade at each end
  }
  const table = new OpenTrack(pts, 1024);
  table.minRadius = YARD_RADIUS;
  table.__yardFlat = true;
  home.posAt(wrap(s0 + joinAt, home.L), _v1);
  const joinS = table.closestS(_v1.x, _v1.z);
  table.__yardBody = { lo: 90, hi: Math.max(150, joinS - 76) };
  yards.push({ stationName: def.name, table, joinS, home, homeJoinS: wrap(s0 + joinAt, home.L) });
}
const yardByStation = Object.fromEntries(yards.map(y => [y.stationName, y]));

// --- passing sidings ----------------------------------------------------------------
// Short side tracks where a slower autopilot train can pull off the westbound main
// and wait for a faster train to overtake on the main, then pull back out. They're
// auto-placed on straight, flat, structure-free stretches (on the side away from the
// eastbound track), then wired up as ordinary switch + rejoin pairs in the junction
// section below. A train diverts onto a siding when its entry switch is thrown to
// "branch" and always transfers back to the main at the far end.
const SIDING_LEN = 240, SIDING_OFFSET = 6, SIDING_EASE = 46, SIDING_COUNT = 4, SIDING_SPACING = 480;
function pickSidingSites() {
  const L = tableWB.L;
  const avoid = [];
  // keep clear of station yards (which sit on this same side of the main), turnouts, bridges
  for (const d of stationDefs) if (d.anchor && (!d.table || d.table === tableWB)) avoid.push({ x: d.anchor[0], z: d.anchor[1], r: 140 });
  for (const j of JUNCTIONS) avoid.push({ x: j.point[0], z: j.point[1], r: 70 }, { x: j.joinPoint[0], z: j.joinPoint[1], r: 70 });
  for (const sp of SPURS) avoid.push({ x: sp.junction[0], z: sp.junction[1], r: 70 }, { x: sp.joinPoint[0], z: sp.joinPoint[1], r: 70 });
  avoid.push({ x: TT_LEAD.junction[0], z: TT_LEAD.junction[1], r: 70 });
  for (const t of TRESTLES) avoid.push({ x: t.x, z: t.z, r: t.r + 12 });
  avoid.push({ x: 450, z: -257, r: 260 });                              // Lamy has its own siding (below)
  for (const t of TUNNELS) avoid.push({ x: t.x1, z: t.z1, r: t.r * 2 + 20 }, { x: t.x2, z: t.z2, r: t.r * 2 + 20 });
  // downtown Austin: buildings stand right beside the rails there — no room for a siding
  for (const [lo, hi] of AUSTIN_GRID.rail) {
    for (let z = SITES.austin.z0; z <= SITES.ladybird.z1 + 40; z += 50) avoid.push({ x: (lo + hi) / 2, z, r: 60 });
  }
  const t0 = new THREE.Vector3(), t1 = new THREE.Vector3(), p = new THREE.Vector3();
  const cand = [];
  for (let s = 0; s < L; s += 12) {
    tableWB.tanAt(s, t0);
    let ok = true, maxTurn = 0, maxGrade = 0;
    for (let d = 0; d <= SIDING_LEN; d += 15) {
      tableWB.posAt(s + d, p);
      for (const a of avoid) { if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 < a.r * a.r) { ok = false; break; } }
      if (!ok) break;
      tableWB.tanAt(s + d, t1);
      maxTurn = Math.max(maxTurn, Math.acos(clamp(t0.x * t1.x + t0.z * t1.z, -1, 1)));
      maxGrade = Math.max(maxGrade, Math.abs(t1.y));
    }
    if (!ok || maxTurn > 0.22 || maxGrade > 0.05) continue;
    cand.push({ s, score: maxTurn + maxGrade * 3 });
  }
  cand.sort((a, b) => a.score - b.score);
  const sites = [];
  for (const c of cand) {
    if (sites.length >= SIDING_COUNT) break;
    if (sites.some(s2 => { const d = Math.abs(s2 - c.s); return Math.min(d, L - d) < SIDING_SPACING; })) continue;
    sites.push(c.s);
  }
  return sites;
}
function nearestStationName(x, z) {
  let best = 'Midline', bd = Infinity;
  for (const d of stationDefs) {
    if (!d.anchor) continue;
    const dd = Math.hypot(d.anchor[0] - x, d.anchor[1] - z);
    if (dd < bd) { bd = dd; best = d.name; }
  }
  return best;
}
// Lamy, New Mexico (lamy.js): a longer siding past the depot platform, for the National Passenger-type trains only.
// It leaves the main east of the depot and rejoins west of it; the platform stands beside it.
const LAMY_AT = [450, -257];
const lamySite = (() => {
  const a = tableWB.closestS(660, -244), b = tableWB.closestS(300, -267);
  const s0 = wrap(b - a, tableWB.L) < 600 ? a : b;                     // whichever end the westbound train meets first
  return { s: s0, len: 360, name: 'Lamy Siding', lamy: true };
})();
const sidings = [...pickSidingSites(), lamySite].map((site, i) => {
  const sEntry = site.s ?? site;
  const off = SIDING_OFFSET, len = site.len ?? SIDING_LEN;
  const pts = [];
  // lead-in sampled on the main so the turnout leaves it dead straight
  const fixed = [sharedRun(tableWB, sEntry, 60, pts)];
  // swing out on an S-curve (about 55 m radius), run parallel, swing back to the main
  const ss = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  for (let ds = 6; ds < len; ds += 6) {
    const k = ds < SIDING_EASE ? ss(ds / SIDING_EASE) : ds <= len - SIDING_EASE ? 1 : 1 - ss((ds - (len - SIDING_EASE)) / SIDING_EASE);
    leftOffset(tableWB, sEntry + ds, off * k, _v1); pts.push([_v1.x, _v1.y, _v1.z]);
  }
  // merge suffix on the main so the rejoin is seamless
  const tail0 = pts.length;
  for (let d = 0; d <= 90; d += 10) { tableWB.posAt(sEntry + len + d, _v1); pts.push([_v1.x, _v1.y, _v1.z]); }
  fixed.push([tail0, pts.length - 1]);
  const table = new OpenTrack(pts, 1024, false, { minRadius: YARD_RADIUS, fixed });
  tableWB.posAt(sEntry, _v1);            const sEntrySiding = table.closestS(_v1.x, _v1.z);
  tableWB.posAt(sEntry + len, _v1);
  let sExitSiding = table.closestS(_v1.x, _v1.z);
  if (sExitSiding <= sEntrySiding) sExitSiding = table.closestSAfter(sEntrySiding + 1, _v1.x, _v1.z);
  tableWB.posAt(sEntry + len - SIDING_EASE - 14, _v1);
  let parkS = table.closestS(_v1.x, _v1.z);
  if (parkS <= sEntrySiding || parkS >= sExitSiding) {
    parkS = table.closestSAfter(sEntrySiding + 1, _v1.x, _v1.z);
  }
  // marker position: middle of the parallel run. Use a private vector — leftOffset
  // borrows _v2 internally, so it must not also be the output target.
  const mid = new THREE.Vector3();
  leftOffset(tableWB, sEntry + len * 0.5, off, mid);
  const sd = {
    id: 'siding' + i, name: site.name || nearestStationName(mid.x, mid.z) + ' Siding', lamy: !!site.lamy,
    table, sEntryMain: sEntry, sEntrySiding, sExitSiding, parkS,
    joinSiding: sExitSiding, joinMainS: wrap(sEntry + len, tableWB.L),
    fit: len - 2 * SIDING_EASE - 12,   // longest train (m) that parks clear of the main here
    x: mid.x, z: mid.z,
  };
  table.__siding = sd;
  return sd;
});
// make duplicate siding names unique (two sidings can share a nearest town)
{
  const seen = {};
  for (const sd of sidings) {
    seen[sd.name] = (seen[sd.name] || 0) + 1;
    if (seen[sd.name] > 1) sd.name = sd.name.replace(/ Siding$/, ' Siding ' + seen[sd.name]);
  }
}

// Eagle Pass Yard — canyon south of the summit.
// East tracks face east. West tracks face west. Both leads are wide curves,
// not a hairpin, and they bore through the ridge instead of climbing it.
const eagleYard = [];
{
  const floor = 18.4;
  TUNNELS.push({ x1: -1400, z1: 470, x2: -1400, z2: 700, r: 16 });
  TUNNELS.push({ x1: -1220, z1: 470, x2: -1220, z2: 700, r: 16 });
  const addLead = (pin, pout, dir, side, zBody, tunnelX) => {
    tableWB.tanAt(tableWB.closestS(pin.x, pin.z), _v2);
    const tlen = Math.hypot(_v2.x, _v2.z) || 1;
    const tx = _v2.x / tlen, tz = _v2.z / tlen;
    let rx = -tz, rz = tx;
    if (rz < 0) { rx = -rx; rz = -rz; }
    const fx = tx * dir, fz = tz * dir;
    const yIn = pin.y;
    const x0 = -1560 + side;
    const x1 = -1180 + side;
    const pts = dir > 0
      ? [
        [pin.x, yIn, pin.z],
        [pin.x + fx * 100 + rx * 30, yIn - 1, pin.z + fz * 100 + rz * 30],
        [pin.x + fx * 180 + rx * 110, yIn - 3, pin.z + fz * 180 + rz * 110],
        [tunnelX, (yIn + floor) * 0.5, 560],
        [tunnelX - 40, floor, 740],
        [x0, floor, zBody],
        [(x0 + x1) / 2, floor, zBody],
        [x1, floor, zBody],
        [x1 + 60, floor, zBody],
        [pout.x + fx * -80 + rx * 40, (pout.y + floor) * 0.5, pout.z + 90],
        [pout.x, pout.y, pout.z],
      ]
      : [
        [pin.x, yIn, pin.z],
        [pin.x + fx * 100 + rx * 30, yIn - 1, pin.z + fz * 100 + rz * 30],
        [pin.x + fx * 180 + rx * 110, yIn - 3, pin.z + fz * 180 + rz * 110],
        [tunnelX, (yIn + floor) * 0.5, 560],
        [tunnelX + 20, floor, 740],
        [x1, floor, zBody],
        [(x0 + x1) / 2, floor, zBody],
        [x0, floor, zBody],
        [x0 - 60, floor, zBody],
        [pout.x + 70, (pout.y + floor) * 0.5, pout.z + 80],
        [pout.x, pout.y, pout.z],
      ];
    return pts;
  };
  const specs = [
    { name: 'East 1', way: 'east', pin: [-1660, 185], pout: [-1140, 378], z: 800, tunnel: -1400 },
    { name: 'East 2', way: 'east', pin: [-1580, 230], pout: [-1080, 385], z: 824, tunnel: -1400 },
    { name: 'West 1', way: 'west', pin: [-1120, 380], pout: [-1700, 170], z: 860, tunnel: -1220 },
    { name: 'West 2', way: 'west', pin: [-1060, 370], pout: [-1760, 155], z: 884, tunnel: -1220 },
  ];
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const sIn = tableWB.closestS(spec.pin[0], spec.pin[1]);
    const sOut = tableWB.closestS(spec.pout[0], spec.pout[1]);
    tableWB.posAt(sIn, _v1);
    const pout = new THREE.Vector3();
    tableWB.posAt(sOut, pout);
    const dir = spec.way === 'east' ? 1 : -1;
    const pts = addLead(_v1, pout, dir, (i % 2) * 16, spec.z, spec.tunnel);
    const table = new OpenTrack(pts, 1024, true, { minRadius: YARD_RADIUS });
    table.__yardFlat = true;
    scene.add(buildTrackMeshes(table, { closed: false }));
    const bodyS = table.closestS(spec.way === 'east' ? -1380 : -1300, spec.z);
    table.__yardBody = { lo: table.L * 0.30, hi: table.L * 0.70 };
    eagleYard.push({
      name: spec.name, way: spec.way, table, bodyS, joinS: table.L - 8,
      sWest: sIn, sEast: sOut,
    });
  }
}

// Heart Line: the grand tour west. It leaves the main line at Telluride —
// carrying on west where the main turns south for Durango — runs out through
// Reno, Sacramento, San Francisco, Los Angeles and Las Vegas, and comes back
// in from the south-west to rejoin the main before Snowridge Junction.
// (It used to start with a hairpin at the summit and then run INSIDE the
// mountains for most of its length.) Now it is laid on the land: its heights
// follow the real ground, never steeper than 2.2%, and where a mountain is in
// the way it goes through in a proper tunnel you can walk into.
const HEART_LEAVE = [-3850, -1280], HEART_JOIN = [-3200, -200];
const HEART_STOPS = [
  [-10650, -2360, 'Reno'], [-12780, -980, 'Sacramento'], [-14420, -1750, 'San Francisco'],
  [-12850, 3000, 'Los Angeles'], [-10420, 1480, 'Las Vegas'],
];
const HEART_TOWNS = [
  { name: 'Donner Summit', state: 'CA', anchor: [-7800, -2000], depotColor: 0x8d6b4a },
  { name: 'Stockton', state: 'CA', anchor: [-13420, -1300], depotColor: 0xc4a46a },
  { name: 'Santa Barbara', state: 'CA', anchor: [-14040, 500], depotColor: 0xdfe7ef },
  { name: 'Barstow', state: 'CA', anchor: [-11240, 2100], depotColor: 0xc47a3a },
  { name: 'St. George', state: 'UT', anchor: [-6000, 220], depotColor: 0xb85c38 },
];
const tableHeart = (() => {
  const sLeave = tableWB.closestS(HEART_LEAVE[0], HEART_LEAVE[1]);
  const sJoin = tableWB.closestS(HEART_JOIN[0], HEART_JOIN[1]);
  const pts = [];
  const fixed = [sharedRun(tableWB, sLeave, 120, pts)];
  pts.push(
    [-4300, 50, -1390],
    [-4750, 40, -1510],
    [-5600, 16, -1700],
    [-7800, 13, -2000],
    [-9600, 12, -2200],
    [-10650, 11, -2360],
    [-11600, 13, -1600],
    [-12420, 9, -1100],
    [-12780, 8, -980],
    [-13420, 7, -1300],
    [-14040, 6, -1600],
    [-14420, 6, -1750],
    [-14460, 6, -700],
    [-14040, 6, 500],
    [-13440, 7, 1700],
    [-12850, 8, 3000],
    [-12040, 9, 2680],
    [-11240, 10, 2100],
    [-10420, 10, 1480],
    [-9600, 14, 800],
    [-8000, 20, 360],
    [-6000, 28, 220],
    [-4200, 34, 180],
    [-3800, 32, 100],
    [-3500, 30, -60],
    [-3330, 28.5, -165],
  );
  fixed.push(sharedRun(tableWB, sJoin, 120, pts));
  const line = buildAlignment(pts, { closed: false, minRadius: 180, fixed });
  // every stop sits on the surface, at the height of the land around it
  const anchors = [...HEART_STOPS.map(([x, z]) => [x, z]), ...HEART_TOWNS.map((t) => t.anchor)]
    .map(([x, z]) => ({ x, z, y: heightRaw(x, z) + 0.6, r: 170 }));
  fitProfile(line, heightRaw, { maxGrade: 0.022, lockStart: 132, lockEnd: 132, anchors });
  const table = new OpenTrack(pts, 8192, false, { polyline: line });
  table.minRadius = 180;
  table.name = 'heart';
  table.__heartLeave = sLeave;
  table.__heartJoin = sJoin;
  tableWB.posAt(sLeave, _v1);
  table.__heartOn = table.closestS(_v1.x, _v1.z);
  scene.add(buildTrackMeshes(table, { closed: false }));
  const at = (x, z, name) => ({ name, s: table.closestS(x, z) });
  table.__stops = HEART_STOPS.map(([x, z, name]) => at(x, z, name));
  // tunnels wherever the mountains are in the way — but never at a stop
  const keepOpen = [...table.__stops, ...HEART_TOWNS.map((t) => at(t.anchor[0], t.anchor[1], t.name))].map((st) => ({ s: st.s, half: 90 }));
  table.__bores = autoBores(table, { sMin: 160, sMax: table.L - 160, keepOpen });
  return table;
})();

// The Ozark & Utah Main passes 27 m beneath Telluride: that stretch is a tunnel.
{
  const sMid = tableUtahMain.closestS(-3659, -1215);
  autoBores(tableUtahMain, { cover: 12, sMin: sMid - 420, sMax: sMid + 420 });
}

// --- the world --------------------------------------------------------------------
const riverTable = new OpenTrack(RIVER_POINTS);
// the Durango & Silverton's river: from the great waterfall above Cascade down to the lake above Durango
const dsRiver = buildDsRiver(dsRail);
dsRiver.table = new OpenTrack(dsRiver.pts.filter((_, i) => i % 6 === 0 || i === dsRiver.pts.length - 1), Math.round(dsRiver.pts.length * 6 / 4), false,
  { polyline: { x: dsRiver.pts.map((q) => q[0]), y: dsRiver.pts.map((q) => q[1]), z: dsRiver.pts.map((q) => q[2]) } });
TrackTable.allOpen.pop();                                           // (a river is not a railway)
// the High Line: a line along the track where the ledge is, so the ground can be cut into a cliff beside it
const dsCliff = (() => {
  const H = dsRail.highLine, pts = [];
  for (let s = H.s0; s <= H.s1; s += 6) pts.push(dsRail.at(s));
  const table = new OpenTrack(pts, Math.round((H.s1 - H.s0) / 2), false, { polyline: { x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), z: pts.map((q) => q[2]) } });
  TrackTable.allOpen.pop();
  return { table, k: (s) => H.k(H.s0 + s) };
})();
// names for the diagnostics (TCNM.diag) and the dispatcher's boards
for (const [k, t] of Object.entries(tablesByRoute)) t.name = k;
tableEB.name = 'main-eb'; tableHeritage.name = 'heritage';
aspenBranch.table.name = 'aspen-branch';
// the two special yards (yards.js): passenger trains near Austin, freight near Houston
const specialYards = [layoutAustinYard(tableWB), layoutHoustonYard(tableHouston2)];
connectors.tables.forEach((t, i) => { t.name = 'connector-' + (i + 1); });
spurs.forEach((sp, i) => { sp.table.name = 'spur-' + (sp.id || sp.name || i + 1); });
yards.forEach((y, i) => { y.table.name = 'yard-' + (y.name || i + 1); });
eagleYard.forEach((y) => { y.table.name = 'eagle-yard-' + y.name; });
sidings.forEach((sd, i) => { sd.table.name = 'siding-' + (i + 1); });
// the mountain road from Eagle Pass Summit to Durango: beside the main line, then round below the D&S loop to the depot
const mtnRoadPlan = planMtnRoad(tableWB, [tableEB, tableShort, tableHigh, tableSummit, tableTelluride, tableUtahMain, ...Object.values(dsLay)], {
  from: [-1880, 140], leave: [-4343, -862],
  // (the last three points carry it on beside the longer yard to the foot of Main Avenue, where the depot now stands)
  via: [[-4400, -960, 43.2], [-4447, -1064, 46.4], [-4560, -1124, 47.0], [-4690, -1190, 47.0], [-4790, -1240, 47.1], [-4850, -1278, 47.3], [-4897.7, -1312.7, 47.6]],
});
initWorld([mtnRoadPlan.table, tableWB, tableEB, tableShort, tableHigh,
  tableWoods, tableSummit, tableCoast, tableSouth, tableTelluride, tableSilverton,
  ...Object.values(dsLay).filter((t) => t !== tableSilverton), tableHeritage,
  tableNorthstar, tablePecos, tableAspenLine, tableTellurideLine, tableGulf2, tableTrolley, tableAspen, tableHouston2, tableArizona, tableArena, tableSpaceport,
  tableWimberley, tableUtahMain, tablePacific, tableWyoming, tableMontana, tableEagleBypass, aspenBranch.table,
  ...connectors.tables,
  ...spurs.map(s => s.table), ...yards.map(y => y.table), ...eagleYard.map(y => y.table),
  ...specialYards.flatMap(y => y.tables),
  ...sidings.map(s => s.table), tableHeart], riverTable, { dsRiver, dsCliff, dsMine: (() => { const q = dsRail.place.silverton.town(-80, 200); return { x: q[0], z: q[1], top: dsRail.place.silverton.y + 44, slope: 0.78, r: 60 }; })() });
const jacksRail = buildJacksRailway(scene);
addTerrainTrack(jacksRail.table);
// the Grand Prix Collection's roads (f1delivery.js): planned now so the land is cut and filled to them
const f1Plan = planF1Delivery({ heightAt, railsNear: railsNearW, FLAT_PADS: FLAT_PADS_F1, tables: { houston2: tableHouston2, south: tableSouth }, mtnRoad: mtnRoadPlan.table });
for (const r of Object.values(f1Plan.roads)) addTerrainTrack(r.table);

status('Shaping the land, out to California…'); await breathe();
scene.add(await buildTerrain(async (f) => {
  status(`Shaping the land, out to California… ${Math.round(f * 100)}%`);
  await breathe();
}));
status('Planting forests along the river…'); await breathe();
planRoadClear();                                  // no trees or rocks on the roads (roads.js)
scene.add(await buildScenery(breathe));
const arkansasFx = buildArkansas(scene);
const sun = buildSky(scene);
// photoreal sky, image-based lighting, haze, soft shadows and post-processing (gfx/realism.js)
const gfx = initRealism({ renderer, scene, camera, sun });
// the occlusion pass saves and restores every object's `visible`: it must not write the far-culler's
// "too far" back as a permanent "hidden" (things a long way off at any moment vanished for the whole visit)
guardVisibilityPass(gfx.gtao);
startGroundFx({ scene, renderer });               // grass and stones near the camera; the ground maps the water reads
const clouds = buildClouds();
scene.add(clouds);

// the locomotive headlight: a single warm spotlight that throws a cone down the
// rails after dark. decay:0 keeps its brightness predictable; it parents to
// whichever loco you're driving (see enterDrive/exitDrive) and fades in at dusk.
const headlight = new THREE.SpotLight(0xfff2cc, 0, 150, 0.52, 0.5, 0);
headlight.castShadow = false;
headlight.visible = false;
// peak intensity at full dark. decay:0 = no distance falloff, and the beam
// grazes the rails (low N·L), so it has to be strong to pool on the track —
// ACES tone-mapping tames the near objects it catches. (Measured: a ~90 beam
// pools nicely on the rails without clipping to white.) Tunable via TCNM.
let headlightMax = 90;
function attachHeadlight(loco) {
  loco.group.add(headlight);
  loco.group.add(headlight.target);
  headlight.position.set(0, 2.6, 4.6);        // up at the headlight, on the nose (+z)
  headlight.target.position.set(0, -2.6, 52); // aim ahead and gently down onto the track
  headlight.visible = true;
}
function detachHeadlight() {
  headlight.visible = false;
  headlight.intensity = 0;
  if (headlight.parent) headlight.parent.remove(headlight);
  if (headlight.target.parent) headlight.target.parent.remove(headlight.target);
}

status('Laying double track…'); await breathe();
scene.add(buildTrackMeshes(tableWB, { closed: true }));
scene.add(buildTrackMeshes(tableEB, { closed: true }));

// branch lines: render only their unique stretch
const branchViews = [];
// A branch table is the main line with the branch spliced in, so it can pass
// its own junction twice (out on the main, and again after it has come back).
// `via` is a spot on the branch itself that tells the two passes apart, and
// `mergeAt` is where its own rails end (it may then ride the main to joinPoint).
function branchSpan(j) {
  const bt = tablesByRoute[j.branchRoute];
  if (!j.via) {
    const s0 = bt.closestS(j.point[0], j.point[1]);
    const s1 = bt.closestS(j.joinPoint[0], j.joinPoint[1]);
    // a branch that comes home along another branch's rails only owns (and draws) as far as mergeAt
    const sEnd = j.mergeAt ? bt.closestSIn(j.mergeAt[0], j.mergeAt[1], s0, s1 > s0 ? s1 : s1 + bt.L) : s1;
    return { bt, s0, sEnd, sJoin: s1 };
  }
  const sVia = bt.closestS(j.via[0], j.via[1]);
  const s0 = bt.closestSIn(j.point[0], j.point[1], sVia - 700, sVia);
  const m = j.mergeAt || j.joinPoint;
  const sEnd = bt.closestSIn(m[0], m[1], sVia, sVia + bt.L * 0.5);
  const sJoin = bt.closestSIn(j.joinPoint[0], j.joinPoint[1], sEnd, sEnd + bt.L * 0.4);
  return { bt, s0, sEnd, sJoin };
}
for (const j of JUNCTIONS) {
  const { bt, s0, sEnd: s1 } = branchSpan(j);
  const view = new OffsetTrack(bt, s0, s1 > s0 ? s1 : s1 + bt.L, 0);
  scene.add(buildTrackMeshes(view, { closed: false }));
  branchViews.push(view);
}
// spurs + yards: render from the junction to where they merge back
status('Spiking down the spur lines…'); await breathe();
for (const sp of spurs) {
  scene.add(buildTrackMeshes(new OffsetTrack(sp.table, sp.sJSpur, sp.viewEnd, 0), { closed: false }));
}
for (const y of yards) {
  scene.add(buildTrackMeshes(new OffsetTrack(y.table, 0, y.joinS, 0), { closed: false }));
}
// special yards: each track drawn only where it is its own rails
for (const y of specialYards) {
  for (const t of y.tracks) scene.add(buildTrackMeshes(new OffsetTrack(t.table, t.drawFrom, t.drawTo, 0), { closed: false }));
}
const yardSceneryFx = specialYards.map((y) => buildYardScenery(scene, y));
// passing sidings: render only the unique turnout-to-turnout stretch
for (const sd of sidings) {
  scene.add(buildTrackMeshes(new OffsetTrack(sd.table, sd.sEntrySiding, sd.sExitSiding, 0), { closed: false }));
}

// --- water, roads, attractions, subway ---------------------------------------------
status('Filling the river and the bay…'); await breathe();
const riverFx = buildRiverAndBay(scene, riverTable);
const harborFx = buildHarbor(scene);
status('Launching the cruise ship and yacht…'); await breathe();
const shipsFx = buildPassengerShips(scene);
status('Hiding Shadow Key…'); await breathe();
const spyFx = buildSpyHq(scene);
// 🕵 the Secret Agent job: Gadget Lab + mission board on Shadow Key, five levels against the Glitch Gang (agentjob.js)
const agentFx = buildAgentJob(scene, {
  Player, PLAYER_SCALE, getPlayer: () => player, heightAt, groundHeightAt, addBlocker, addWalkable, addRoomWalls,
  toast, setJob, trackerArrow, showMenu: showTeleportMenu, hideMenu: hideTeleportMenu,
  addCoins: (n) => addCoins(n),
  giveItem: (id) => { if (!inventory.includes(id)) giveItem(id, false); },
  unlockTrain: (id) => { if (unlocked.has(id)) return false; unlocked.add(id); try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* this visit only */ } refreshMenus(); return true; },
  camYaw: () => spyFacingYaw(), playerXZ: () => spyPlayerXZ(), getMode: () => mode,
  busy: () => !!activeSpy, hq: spyFx.center,
});
status('Scattering ore blocks…'); await breathe();
const miningFx = buildMining(scene);
status('Paving roads and crossings…'); await breathe();
const roadsFx = buildRoads(scene);
status('Building the city, the mines and Six Flags…'); await breathe();
const attractionsFx = buildAttractions(scene);
status('Paving Texas Speedway…'); await breathe();
const cotaFx = buildCota(scene);
// 📺 Race TV: from a grandstand seat during the Grand Prix, C follows the battles (cotatv.js)
const raceTv = createRaceTv(() => cotaFx.race);
const inGrandstand = () => mode === 'fairride' && fairRide && fairRide.ride.emoji === '🏟';
// 📺 the live race picture for screens anywhere (the TX Speedway Express monorail's cars; racefeed.js): the F1 race, or a support
// race (F2, F3, GT3, Le Mans) when that is the one on track
const raceFeed = createRaceFeed({ renderer, scene,
  getRace: () => { const l = cotaFx.live ? cotaFx.live() : null; return l && l.race && l.race.state !== 'idle' ? l.race : cotaFx.race; },
  offAir: () => 'Le Mans Sat 7:15 PM · Grand Prix Sun 9 AM · GT3 Sun night',
  before: (cam) => { if (cotaFx.support) cotaFx.support.update(0, cam.position, cotaFx.weekend); },
  after: () => { if (cotaFx.support) cotaFx.support.update(0, camera.position, cotaFx.weekend); } });
// 📺 the race on flat screens (racescreen.js): the phone's Race TV app, the aeroplane seat-back show, the hotel and
// restaurant TVs. The TV pictures near TX Speedway, live timing farther away: the land is only loaded within 2800 m of the
// player (world.js LOAD_R2), and the cameras can be 800 m from the middle of the circuit.
const RACE_VIDEO_R = 2000;
const raceScreens = createRaceScreens({ feed: raceFeed, renderer, getRace: () => { const l = cotaFx.live ? cotaFx.live() : null; return l && l.race && l.race.state !== 'idle' ? l.race : cotaFx.race; },
  near: () => nearSpot(cotaFx.center.x, cotaFx.center.z, RACE_VIDEO_R * RACE_VIDEO_R) && mode !== 'cabin' });
registerPhoneApp(raceScreens.phoneApp);
setLiveShow((g, W, H) => raceScreens.paint(g, W, H, { title: 'IN-FLIGHT · TX Speedway RACE TV' }));
cotaFx.paddock3.setFeed(raceFeed);                        // (the Turn 15 Paddock's lounge TV)
cotaFx.alpineSuite.setFeed(raceFeed);                     // (the Blue Pink Racing suite's View Bar TV)
buildCotaDropoff(scene);                                  // where the TX Speedway road ends, by the fan zone's gate (cotadropoff.js)
// 🏁 near the circuit: a timing board on the screen, and the big moments as messages
const cotaBoardEl = (() => {
  const st = document.createElement('style');
  st.textContent = `#cota-board { position: fixed; right: 12px; top: 110px; z-index: 30; width: 250px; font-family: "Segoe UI", Verdana, sans-serif; color: #fff; background: rgba(11,15,23,0.86); border: 1px solid #2c3a55; border-radius: 10px; overflow: hidden; display: none; font-size: 12.5px; pointer-events: none; }
    #cota-board .h { background: #c8102e; padding: 6px 10px; font-weight: 800; display: flex; justify-content: space-between; }
    #cota-board .r { display: flex; align-items: center; gap: 6px; padding: 2px 8px; }
    #cota-board .r:nth-child(odd) { background: rgba(255,255,255,0.04); }
    #cota-board .p { width: 18px; text-align: right; color: #9fb0cc; }
    #cota-board .c { width: 4px; height: 13px; border-radius: 2px; }
    #cota-board .n { width: 38px; font-weight: 800; }
    #cota-board .g { flex: 1; text-align: right; }
    #cota-board .t { width: 15px; height: 15px; border-radius: 50%; color: #111; font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
    #cota-board .e { padding: 6px 10px; background: #1b2a6b; font-size: 12px; line-height: 1.35; }
    #cota-board .lights { display: flex; gap: 6px; justify-content: center; padding: 6px; background: #000; }
    #cota-board .lights i { width: 16px; height: 16px; border-radius: 50%; background: #2a0606; }
    #cota-board .lights i.on { background: #ff2a1a; box-shadow: 0 0 8px #ff2a1a; }`;
  document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'cota-board'; document.body.appendChild(el);
  return el;
})();
let cotaBoardT = 0;
function cotaBoard(show) {
  if (!show) { if (cotaBoardEl.style.display !== 'none') cotaBoardEl.style.display = 'none'; return; }
  cotaBoardEl.style.display = 'block';
  if ((cotaBoardT -= 1 / 60) > 0) return;
  cotaBoardT = 0.25;
  const live = cotaFx.live ? cotaFx.live() : { race: cotaFx.race, headline: cotaFx.headline() };
  const R = live.race, hexc = (c) => '#' + (c === 0x161616 ? 0xffd400 : c).toString(16).padStart(6, '0');
  const q = R.isTimed() || R.state === 'togrid' || R.state === 'idle';
  const hl = live.headline, W = cotaFx.weekend;
  const tyre = { S: '#e8322b', M: '#f2c12e', H: '#e9e9e9' };
  let html = `<div class="h"><span>🏁 ${hl.title.replace(/^TX Speedway /, '')}</span><span>${hl.status}</span></div>`;
  if (W && R.state === 'idle') html += `<div class="e">${W.dayName} ${W.fmtHour(W.hour)}. ${W.drivers === 'circuit' ? 'The drivers are in the paddock.' : W.drivers === 'hotel' ? 'The drivers are at the Four Seasons in Austin.' : 'The drivers are on the road with their police escort.'}</div>`;
  if (R.state === 'lights' || R.state === 'grid') html += `<div class="lights">${[0, 1, 2, 3, 4].map((k) => `<i class="${R.state === 'lights' && R.lights > k ? 'on' : ''}"></i>`).join('')}</div>`;
  html += R.order().slice(0, 22).map((c, k) => `<div class="r"><span class="p">${k + 1}</span><span class="c" style="background:${hexc(c.colors[0] === 0x17181b ? c.colors[1] : c.colors[0])}"></span><span class="n">${c.code}</span><span class="g" style="color:${c.out ? '#ff6b5e' : c.inPit || (q && c.qbest == null) ? '#f2c12e' : '#fff'}">${q ? (c.qbest != null && c.gap != null || (c.qbest != null && k === 0) ? (k === 0 ? R.fmt(c.qbest) : '+' + c.gap.toFixed(3)) : cotaFx.carWhere(c)) : c.out ? 'OUT' : c.inPit ? 'PIT' : c.finished ? (c.gar ? 'GARAGE' : 'FINISHED') : k === 0 ? (R.state === 'race' ? 'LEADER' : '') : c.gap != null ? '+' + c.gap.toFixed(1) : ''}</span><span class="t" style="background:${tyre[c.tyre]}">${c.tyre}</span></div>`).join('');
  const ev = R.events.slice(-2).map((e) => e.text).join('<br>');
  if (ev) html += `<div class="e">${ev}</div>`;
  cotaBoardEl.innerHTML = html;
}
cotaFx.onEvent((text, kind) => {
  player.worldPos(_v1);
  if (Math.hypot(_v1.x - cotaFx.center.x, _v1.z - cotaFx.center.z) > 1900) return;
  if (kind === 'start') toast("🚦 IT'S LIGHTS OUT AND AWAY WE GO!", 5000);
  else if (kind === 'quali' || kind === 'pole' || kind === 'togrid') toast((kind === 'pole' ? '🏁 ' : '⏱ ') + text, 5000);
  else if (kind === 'crash' || kind === 'win' || kind === 'spin') toast((kind === 'win' ? '🏆 ' : kind === 'crash' ? '💥 ' : '🌀 ') + text, 4500);
  // the overtakes and battles worth knowing about (near the front, or a big move), one at a time; the radio when you watch
  else if ((kind === 'pass' && !/lap down/.test(text) && (/lead|Up to P[1-6]\b|dives|switches back|round the outside|dummy/.test(text))) || kind === 'battle' || (kind === 'boxbox' && raceTv.on)) {
    const now = performance.now();
    if (now - cotaNewsAt > 3500) { cotaNewsAt = now; toast((kind === 'battle' ? '⚔️ ' : kind === 'boxbox' ? '' : '🏎 ') + text, 4000); }
  }
});
let cotaNewsAt = 0;
let cotaRail = null;
const COTA_JUNCTION = [3147, -1529];      // on the westbound Utah main, north of Austin
{
  // TX Speedway now stands just north of Austin (cotalayout.js SHIFT): the line leaves the westbound Utah main north of the
  // city and curves up to the circuit's station, about 600 m
  const sJ = tableUtahMain.closestS(COTA_JUNCTION[0], COTA_JUNCTION[1]);
  const hold = new THREE.Vector3();
  const pts = [];
  for (let d = 80; d >= 0; d -= 16) {
    tableUtahMain.posAt((sJ - d + tableUtahMain.L) % tableUtahMain.L, hold);
    pts.push([hold.x, hold.y + 0.05, hold.z]);
  }
  const st = cotaFx.station;
  pts.push([2975, 13.8, -1594], [2815, 15.6, -1745], [2700, 17.2, -1905], [st.x, st.y, st.z]);
  cotaRail = new OpenTrack(pts);
  scene.add(buildTrackMeshes(cotaRail, { closed: false }));
}
status('Opening Hadley Ella Victory Park…'); await breathe();
const hadleyFx = buildHadleyPark(scene);
status('Digging the Austin subway…'); await breathe();
const subwayFx = buildSubway(scene);
// 🚕 the Robotaxi Garage by the Capitol (robotaxigarage.js): the Cybercabs' home, five floors down and three up, a
// walkway from B4 to its own Metro platform. taxi.js sends cabs with no fare there to charge.
const garageFx = buildRobotaxiGarage(scene, {
  toast: (m, t) => toast(m, t),
  callCab: (x, z) => { const r = taxiFx.call(x, z); toast(cabCallWords(r, 'to the garage door'), 4500); },
  fleetState: () => (taxiFx ? taxiFx.fleet : null),
});
status('Sealing the ULTRA secret metro…'); await breathe();
const secretMetroFx = buildSecretMetro(scene);
status('Raising New York City…'); await breathe();
const newYorkFx = buildNewYork(scene);
status('Opening Austin National Passenger…'); await breathe();
const amtrakFx = buildAmtrak(scene);

// --- towns & stations ----------------------------------------------------------------
status('Building towns and stations…'); await breathe();
const stations = buildStations(scene, stationDefs);
buildYardAndIndustries(scene, tableWB, stations.slice(0, 6));
const banderaSt = stations.find((s) => s.name === 'Bandera Junction') || stations[0];
const brassShop = buildBrassShop(scene, banderaSt.table || tableWB, banderaSt);
buildTrestles(scene, [tableWB, tableEB, tableWoods, tableSummit, tableCoast, tableSouth,
  tableTelluride, tableSilverton, tableNorthstar, tableGulf2, tableHouston2, tableArizona, tableWimberley, ...spurs.map(sp => sp.table)]);
buildTunnels(scene, [tableWB, tableHigh, tableSummit, tableUtahMain, aspenBranch.table, tableTelluride, tableSilverton, ...connectors.tables, ...eagleYard.map(y => y.table)]);
buildBores(scene);   // lined walk-in tunnels that follow their track (world.js autoBores)
// the standalone railways: the Heritage loop, Pecos Valley & the Grand Canyon Railway
scene.add(buildTrackMeshes(tableHeritage, { closed: true }));
scene.add(buildTrackMeshes(tablePecos, { closed: true }));
scene.add(buildTrackMeshes(tableAspenLine, { closed: true }));
const aspenLineFx = buildAspenLine(scene);
const xmasFx = buildXmasPlaces(scene);                                  // Santa's Workshop (Austin) and the Gingerbread House (Houston), in December
scene.add(buildTrackMeshes(tableTellurideLine, { closed: true }));
const tellurideLineFx = buildTellurideLine(scene);
// the Houston–Galveston Railway and the Galveston Island Trolley
scene.add(buildTrackMeshes(tableGulf2, { closed: true }));
scene.add(buildTrackMeshes(tableTrolley, { closed: true }));
// the Aspen Snow Line, on its new snowy range in the SW badlands, + the Aspen
// Branch climbing spur up to it (render only the unique stretch past the turnout)
scene.add(buildTrackMeshes(tableAspen, { closed: true }));
scene.add(buildTrackMeshes(new OffsetTrack(aspenBranch.table, aspenBranch.sJSpur, aspenBranch.viewEnd, 0), { closed: false }));
// the Grand Canyon Railway, out in the far-southwest Arizona desert
scene.add(buildTrackMeshes(tableArizona, { closed: true }));
scene.add(buildTrackMeshes(tableUtahMain, { closed: true }));
scene.add(buildTrackMeshes(tablePacific, { closed: true }));
scene.add(buildTrackMeshes(tableWyoming, { closed: true }));
scene.add(buildTrackMeshes(tableMontana, { closed: true }));
const vegasFx = buildVegas(scene);
// the Monster Truck Arena ring, on the coastal plain NE of Houston
scene.add(buildTrackMeshes(tableArena, { closed: true }));
// the Cape Texas Spaceport oval, out on the southern launch plain
scene.add(buildTrackMeshes(tableSpaceport, { closed: true }));
// the Wimberley Hills Line — a balloon off the Hill Country Loop; render only
// its unique up-and-over stretch (the shared loop rails already draw the rest)
{
  const s0 = tableWimberley.closestS(-380, 1330);
  let s1 = tableWimberley.closestS(-180, 1390); if (s1 <= s0) s1 += tableWimberley.L;
  scene.add(buildTrackMeshes(new OffsetTrack(tableWimberley, s0, s1, 0), { closed: false }));
}

status('Raising signal masts…'); await breathe();
const signalsFx = buildSignals(scene, tableWB, tableEB);

status('Pouring the turntable pit…'); await breathe();
const ttTable = spurById.ttlead.table;
ttTable.posAt(ttTable.L - 16, _v1);
ttTable.tanAt(ttTable.L - 16, _v2);
const turntableFx = buildTurntable(scene, { x: _v1.x, z: _v1.z, deckY: _v1.y + 0.05 });
turntableFx.setAngle(Math.atan2(-_v2.z, _v2.x)); // line the bridge rails up with the lead
// (5 Dec 2026) the roundhouse fans out from the turntable's centre, on the far side from the lead, doors toward the pit.
// It used to sit 33 m west and face the other way, which put its back wall and roof across the pit and the lead.
const roundhouseFx = buildRoundhouse(scene, { x: _v1.x, z: _v1.z, yaw: Math.atan2(_v2.x, _v2.z) });
// the roundhouse, dressed as the TCNM Railway Museum (exhibits parked below)
const museumFx = buildMuseum(scene, { roundhouse: roundhouseFx, turntable: turntableFx });

status('Raising the event fairgrounds…'); await breathe();
// seasonal festival pad just east of Bandera Junction (theme swaps with the calendar)
const eventGroundsFx = buildEventGrounds(scene);

status('Founding new towns…'); await breathe();
const townsFx = buildTowns(scene);
const trailheadsFx = buildTrailheads(scene, SPURS);

status('Logging the northwoods…'); await breathe();
const northwoodsFx = buildNorthwoods(scene);
const wildlifeFx = buildWildlife(scene, tableWoods);   // deer that graze & cross the Northwoods Line
status('Grooming the ski slopes…'); await breathe();
const skiFx = buildSkiResort(scene);
status('Raking the beach…'); await breathe();
const beachFx = buildBeachTown(scene);
status('Stringing lights at Gruene Hall…'); await breathe();
const hillFx = buildHillCountry(scene);
const saFx = buildSanAntonio(scene);        // downtown San Antonio: the Alamo, the River Walk, Tower of the Americas (sanantonio.js)
const apartmentsFx = createApartments(scene); // apartment homes in Austin, Houston and San Antonio, a walk-in tower in each (apartments.js)
const neighborhoodsFx = createNeighborhoods(scene); // house neighbourhoods in New Braunfels, Aspen and Las Vegas (neighborhoods.js)
status('Raising the Chapel at Wimberley…'); await breathe();
const wimberleyFx = buildWimberley(scene);
status('Building Houston and Galveston…'); await breathe();
const houstonFx = buildHouston(scene);
const legolandFx = buildLegoland(scene);          // LEGOLAND Houston: the park, the Brick Blocks Express, the build tables (legoland.js)
const bigBoxFx = buildBigBoxStores(scene);       // the Big Mart Supercenter in Houston and the Red Store in Austin (bigbox.js)
const monsterStandFx = buildMonsterStand(scene);  // the monster truck merch stand at the Houston Monster Arena (monsterstand.js)
const fourSeasonsFx = buildFourSeasons(scene);
const churchFx = buildChurch(scene);             // Hill Country Fellowship, Austin: walk in, the 9:00 AM sermon you can hear, the ⛪ Church phone app (church.js, sermons.js)
const austinShopsFx = buildAustinShops(scene);      // downtown Austin's walk-in shops: glass fronts, shelves, tills, Phone Pay (austinshops.js, austinstores.js)    // the Four Seasons Hotel, Austin: your home (Level 16, Apt 44), the drivers' hotel, mail room, F1 lounge, breakfast (fourseasons.js)
houstonFx.city.env.toast = (m, t) => toast(m, t);
const galvestonFx = buildGalveston(scene);
const aspenFx = buildAspen(scene);
status('Stringing the cable to Jack\'s Aspen Lodge…'); await breathe();
const aspenMansionFx = buildAspenMansion(scene);
const jackMansionFx = buildJackMansion(scene, dsRail);                 // Jack's Mansion and Jack's Station, above the D&S
const collectionMansionFx = buildCollectionMansion(scene);             // Jack's Collection Mansion: rooms for everything you buy (collectionmansion.js)
const jackSubwayFx = buildJackSubway(scene);                           // the Jack Line: the private subway from the mansion to Jack's airfield
const jackRailFx = buildJackRailway(scene, { stationY: jackMansionFx.station.y, rail: dsRail });   // the little ride-on railway at Jack's Mansion
const jackRoadFx = buildJackRoad(scene, dsRail, { addWalkable });             // Jack's road up the D&S valley and the red driverless minivan
let jackWorkFx = null;   // the work room in Jack's Mansion (made at the end of the file)
status('Powering up the secret game hideout…'); await breathe();
const gameHideoutFx = buildGameHideout(scene);
status('Mowing the fairways at Maroon Creek…'); await breathe();
const golfFx = buildGolf(scene);
status('Waxing the karts at New Braunfels Speedway…'); await breathe();
const kartFx = buildKarting(scene);
status('Parking the supercars at racing team Rosso Racing…'); await breathe();
const mtnRoadFx = buildMtnRoad(scene, mtnRoadPlan, { heightAt, addBlocker: null, addWalkable });
let escortFx = null;
const taxiFx = buildTaxi(scene, { heightAt, roadY: roadsFx.overY, crossingSpots: roadsFx.crossingSpots, toast: (m, t) => toast(m, t), others: () => (escortFx ? escortFx.obstacles : []), addBlocker, garage: garageFx,
  pay: (merchant, fare, label) => { if (applePayFx) applePayFx.charge(merchant, fare, () => toast(`🚕 Paid ${fare} coins with Phone Pay. Thanks for riding!`, 3500), label); if (missionBoard) missionBoard.note('cab', 1); } });
// 🚓 the F1 drivers' rides between the Four Seasons and TX Speedway (driverrides.js): the police escort and a car or bus for each
// team, the drivers walking out to them from the hotel or the paddock, and the 🎫 Driver Ride Pass to ride along
const driverRidesFx = buildDriverRides(scene, { heightAt, roadY: roadsFx.overY, path: taxiFx.path, dropEnd: { x: COTA_ROAD[COTA_ROAD.length - 1][0], z: COTA_ROAD[COTA_ROAD.length - 1][1] },
  env: { addBlocker, dayCycle: DAY_CYCLE, weekend: () => cotaFx.weekend, clockT: () => weatherFx.state.clockT ?? weatherFx.state.timeOfDay,
    toast: (m, t) => toast(m, t), hasPass: () => hasRidePass(ownsItem), passRefusal: () => ridePassRefusal(ownsItem),
    boardRide: (r) => boardRide(r), isRiding: (r) => !!(fairRide && fairRide.ride === r), note: (k) => { if (missionBoard) missionBoard.note(k, 1); } } });
escortFx = driverRidesFx;                      // (the Cybercabs keep back from the convoy: escortFx.obstacles)
// (kept for the test hooks: which trip the convoy is on and how far through it)
// 🚌 the Paddock Shuttle: main paddock ⇄ the Turn 15 Paddock, through the drivers' tunnel and round the marshals' road (paddockbus.js)
const paddockBusFx = buildPaddockBus(scene, { cota: cotaFx, heightAt, addBlocker,
  access: (owns) => !!cotaFx.paddock3.access(owns), refuse: (owns) => paddockRefusal(owns).replace('the paddock', 'the Paddock Shuttle') });
function escortWhen() { const st = driverRidesFx.state; return st && (st.leg === 'B' || st.leg === 'C') ? { which: st.leg === 'B' ? 'toCircuit' : 'toHotel', k: st.k } : null; }
// 🏎️ the Rosso Racing Lounge, downtown Austin: boutique, three-course dinners, Driver One and Driver Two driving over every night (ferrarilounge.js)
const ferrariFx = buildFerrariLounge(scene, { heightAt, roadY: roadsFx.overY, path: taxiFx.path, cycle: DAY_CYCLE });
// 🧡 the Papaya Racing Papaya Lounge, Houston: members' lounge, cinema, quick bites, Papaya Store, the Papaya Grill and its kitchen (mclarenlounge.js)
const mclarenFx = buildMcLarenLounge(scene, { heightAt, roadY: roadsFx.overY, cycle: DAY_CYCLE, feed: raceFeed });
// 📦 River Shop: the SAT1 (New Braunfels) and LAS1 (Las Vegas) fulfillment centers and the DAU1 (Austin) and DSA1 (San Antonio)
// delivery stations where the vans live (amazonsites.js); the app itself is made with the supply chain below (amazon.js)
const amazonSitesFx = buildAmazonSites(scene, { now: () => supplyFx.now() });
const lamyFx = buildLamy(scene, tableWB, { heightAt, addBlocker, addWalkable });   // Lamy, New Mexico: depot and the rail car you can stay in
// the racing team fan zone on Republic Square, downtown Austin (the red and white team)
const austinFanFx = buildFanZone(scene, { x0: 1687, z0: 619, x1: 1733, z1: 657, name: 'racing team', city: 'AUSTIN', team: COTA_TEAMS.find((t) => t.name === 'Rosso Racing') || COTA_TEAMS[0], number: 16, suit: 0xb8121c, helmet: 0xf2f2f2, lift: 0.22 });
roadsFx.tables.push(mtnRoadFx.table);          // you can drive it like any other road
const carsFx = buildCars(scene, roadsFx.tables);
// Phase 4: New York street grid + yellow cabs join the driveable car system
carsFx.registerRoads(newYorkFx.roadTables || []);
carsFx.parkCars(newYorkFx.parkedCars || []);
status('Pouring the footings at Rio Verde Depot…'); await breathe();
const constructionFx = buildConstruction(scene);
status('Carving the Grand Canyon…'); await breathe();
const arizonaFx = buildArizona(scene);
status('Raising Devils Tower…'); await breathe();
const wyomingFx = buildWyoming(scene);
status('Raising Billings…'); await breathe();
const montanaFx = buildMontana(scene);
status('Revving the monster trucks…'); await breathe();
const arenaFx = buildMonsterArena(scene);
status('Rolling out the rocket…'); await breathe();
const spaceFx = buildSpaceCenter(scene);
status('Pouring the chocolate…'); await breathe();
const candyFx = buildCandyFactory(scene);
status('Baking the cookies…'); await breathe();
const cookieFx = buildCookieFactory(scene);
status('Sharpening the crayons…'); await breathe();
const crayolaFx = buildCrayolaFactory(scene);
status('Clicking the Brick Blocks bricks together…'); await breathe();
const legoFx = buildLegoFactory(scene);
status('Paving the runways…'); await breathe();
const airportsFx = buildAirports(scene, AIRPORTS);
const bigAirportsFx = buildPublicAirports(scene, PUBLIC_AIRPORTS);
const airIslandFx = buildAirIsland(scene);                           // Galveston Island International's ferry, subway and plaza (airisland.js)
bigAirportsFx.amenities.push(...airIslandFx.amenities);
// the Lower Level under the terminal: shops, the F1 Sim Centre, Volt Motors and its test track (lowerlevel.js). Built when you come near.
const lowerFx = [
  buildLowerLevel({ scene, hub: PUBLIC_AIRPORTS.find((h) => h.id === 'hub_houston') }),
  buildLowerLevel({ scene, hub: PUBLIC_AIRPORTS.find((h) => h.id === 'hub_austin') }),
];
// the Hangar Below, under the gate hall at the three big airports with no Lower Level (underairport.js): a lift from the gates,
// model-plane workbenches, a model airport, a full-size biplane. Same shape as a Lower Level, so it shares lowerFx's loops.
lowerFx.push(...UNDER_HUBS.map((id) => buildUnderAirport({ scene, hub: PUBLIC_AIRPORTS.find((h) => h.id === id) })));
status('Digging the big mine…'); await breathe();
const mineFx = buildBigMine(scene);
status('Hanging the Telluride sign…'); await breathe();
const tellurideFx = buildTelluride(scene);
status('Lifting Jack\'s Sky Mansion onto its peak…'); await breathe();
const mansionFx = buildMansion(scene);
status('Building glass mansions by the airports…'); await breathe();
const glassMansionsFx = buildGlassMansions(scene);
const heli = mansionFx.heli;
let heliRide = false;

// --- the private helicopter: super-forgiving arcade chopper (easy for kids) ---
// Space/↑ climb · Shift/↓ descend · W/S or arrows forward/back · A/D turn
// Auto-hover holds altitude; soft landing near the ground; E auto-lands if high.
function boardHeli() {
  const g = heli.group;
  g.rotation.x = 0; g.rotation.z = 0;
  g.add(player.group);
  player.group.position.set(0, 1.3, 0.4);
  player.group.visible = false;
  player.vel.set(0, 0, 0);
  heli.fwd = 0; heli.vy = 0;
  heli.spinSpeed = heli.FLY;
  heli.autoLand = false;
  heliRide = true;
  setMode('heli');
  // gentle pop into the air so you don't grind the skids on takeoff
  const floor = groundHeightAt(g.position.x, g.position.z);
  if (g.position.y < floor + 4) g.position.y = floor + 5;
  toast('🚁 Easy mode! SPACE/↑ = up · SHIFT/↓ = down · W/S = fly · A/D = turn · E = land & hop out', 9000);
}

function updateHeli(dt) {
  const g = heli.group;
  const floor = groundHeightAt(g.position.x, g.position.z);
  const alt = g.position.y - floor;
  // iPad / touch: a bit more power so thumbs feel snappy
  // (don't read touchUI here — it is declared later; use the same device test)
  const pad = typeof window !== 'undefined' && (
    'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1
    || (typeof location !== 'undefined' && location.search.includes('touch'))
  );
  const climb = pad ? 18 : 14;
  const sink = pad ? -14 : -11;
  const maxFwd = pad ? 38 : 32;
  const turnRate = pad ? 2.2 : 1.85;
  const vertSnap = pad ? 7 : 5.5;
  const fwdSnap = pad ? 3.4 : 2.8;

  // E while high starts a soft auto-land (also set from tryExitHeli)
  if (heli.autoLand) {
    heli.fwd *= Math.exp(-dt * 2.2);           // bleed off speed
    heli.vy = Math.min(heli.vy, -6);           // steady sink
    if (alt < 0.6) {
      heli.autoLand = false;
      finishHeliExit();
      return;
    }
  } else {
    // vertical: strong climb, easy descend, auto-hover holds height
    let tvy = 0;
    const up = keys.has('Space') || keys.has('ArrowUp');
    const down = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ArrowDown');
    if (up) tvy = climb;
    else if (down) tvy = sink;
    else tvy = 0; // hover — no drift
    // near ground, soft cushion when descending
    if (down && alt < 8) tvy = -4 - alt * 0.4;
    // snappy vertical response
    heli.vy += (tvy - heli.vy) * Math.min(1, dt * vertSnap);

    // forward / back — faster accel, arrow keys work too
    let tfwd = 0;
    if (keys.has('KeyW')) tfwd = maxFwd;
    else if (keys.has('KeyS')) tfwd = -14;
    heli.fwd += (tfwd - heli.fwd) * Math.min(1, dt * fwdSnap);
    // coast gently to a stop when you let go (easier than floating forever)
    if (tfwd === 0) heli.fwd *= Math.exp(-dt * 1.1);

    // turn — A/D or left/right arrows
    if (keys.has('KeyA') || keys.has('ArrowLeft')) g.rotation.y += dt * turnRate;
    if (keys.has('KeyD') || keys.has('ArrowRight')) g.rotation.y -= dt * turnRate;
  }

  // fly along the nose
  const s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y);
  const hx0 = g.position.x, hz0 = g.position.z, hy0 = g.position.y;
  {
    const play = clampPlayableXZ(
      g.position.x + s * heli.fwd * dt,
      g.position.z + c * heli.fwd * dt,
      12,
    );
    g.position.x = play.x;
    g.position.z = play.z;
  }
  g.position.y += heli.vy * dt;
  // festival heli missions count flight distance
  if (heliRide) {
    const step = Math.hypot(g.position.x - hx0, g.position.z - hz0, g.position.y - hy0);
    if (step > 0.02 && step < 80) bumpMission('heli', step);
  }

  // never sink through the ground; gentle ceiling
  if (g.position.y < floor) { g.position.y = floor; if (heli.vy < 0) heli.vy = 0; }
  g.position.y = Math.min(g.position.y, floor + 380);

  // lighter cosmetic bank & nose tilt (less disorienting)
  const bank = ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0)
    - ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0);
  g.rotation.z += (bank * 0.12 - g.rotation.z) * Math.min(1, dt * 4);
  g.rotation.x += ((-heli.fwd / 40) * 0.1 - g.rotation.x) * Math.min(1, dt * 4);
}

function finishHeliExit() {
  const g = heli.group;
  const floor = groundHeightAt(g.position.x, g.position.z);
  g.position.y = floor; heli.vy = 0; heli.fwd = 0;
  g.rotation.x = 0; g.rotation.z = 0;
  heli.spinSpeed = heli.IDLE;
  heli.autoLand = false;
  g.remove(player.group);
  scene.add(player.group);
  player.group.visible = true;
  player.spawn(g.position.x + Math.cos(g.rotation.y) * 4, g.position.z - Math.sin(g.rotation.y) * 4);
  heliRide = false;
  setMode('walk');
  toast('🚁 Touchdown! Nice flying.');
}

function tryExitHeli() {
  const g = heli.group;
  const floor = groundHeightAt(g.position.x, g.position.z);
  const alt = g.position.y - floor;
  // already low enough — hop out
  if (alt <= 3.5) { finishHeliExit(); return; }
  // high up — start a soft auto-land, no need to hold Shift
  heli.autoLand = true;
  toast('🚁 Auto-landing… hang on, then you\'ll hop out.', 3500);
}

// --- passenger ships: cruise liner + yacht you can walk on and drive --------
let boatRide = null; // ship object while you're at the helm

function boardShip(ship) {
  if (!ship) return;
  const g = ship.group;
  g.rotation.x = 0; g.rotation.z = 0;
  g.add(player.group);
  player.group.position.set(ship.helm.x, ship.helm.y, ship.helm.z);
  player.group.rotation.set(0, 0, 0);
  player.group.visible = false;
  player.vel.set(0, 0, 0);
  player.onTrainCar = null;
  ship.speed = 0;
  boatRide = ship;
  setMode('boat');
  toast(`${ship.emoji} You're at the helm of ${ship.name}! W/S throttle · A/D steer · E hop onto the deck`, 9000);
}

function tryExitShip() {
  if (!boatRide) return;
  const ship = boatRide;
  if (Math.abs(ship.speed) > 2.5) {
    toast(`${ship.emoji} Slow down first (let go of W), then press E to hop onto the deck.`, 4000);
    return;
  }
  ship.speed = 0;
  ship.group.rotation.x = 0;
  ship.group.rotation.z = 0;
  ship.group.remove(player.group);
  scene.add(player.group);
  player.group.visible = true;
  player.group.rotation.set(0, 0, 0);
  // step out onto the deck near the gangway / helm so you can walk the ship
  const board = shipsFx.worldPoint(ship, ship.boardLocal);
  player.spawn(board.x, board.z);
  // spawn() samples groundHeightAt — with ship decks registered, that should be the deck
  const deckY = ship.group.position.y + (ship.mainDeckY || 2);
  if (player.group.position.y < deckY - 0.5) player.group.position.y = deckY;
  player.facing = ship.group.rotation.y;
  player.body.rotation.y = player.facing;
  boatRide = null;
  setMode('walk');
  toast(`${ship.emoji} Nice sailing! Walk the decks — press E near the wheel to take the helm again.`, 5500);
}

// --- Cape Texas rocket ride to the orbital lab --------------------------------
function boardRocket(from = 'pad') {
  if (!spaceFx.board(player, scene, from)) {
    toast('🚀 The rocket is busy right now — wait for it on the pad!', 4000);
    return;
  }
  setMode('rocket');
  if (from === 'station') {
    toast('🚀 Leaving orbit! Hold on — re-entry to Cape Texas…', 6000);
  } else {
    toast('🚀 Strapped in! Countdown… next stop: the TCNM Orbital Lab!', 6500);
  }
}

function tryExitRocket() {
  if (!spaceFx.canExitRocket()) {
    const ph = spaceFx.getPhase();
    if (ph === 'countdown' || ph === 'climb' || ph === 'coast' || ph === 'return' || ph === 'land') {
      toast('🚀 Stay strapped in — you can hop out when we dock or land!', 4000);
    } else {
      toast('🚀 Wait for the rocket to park, then press E.', 3500);
    }
    return;
  }
  const where = spaceFx.tryExit(player, scene);
  setMode('walk');
  if (where === 'station') {
    toast('🛰 Welcome to the TCNM Orbital Lab! Walk around — press E near the rocket to ride home.', 7500);
  } else {
    toast('🚀 Splashdown at Cape Texas! Welcome home, astronaut.', 5500);
  }
}
status('Saluting at Fort Sentinel…'); await breathe();
const militaryFx = buildMilitaryBase(scene);
status('Polishing the supercars…'); await breathe();
const scuderiaFx = buildScuderia(scene);
const driveInFx = buildDriveIn(scene);
const movieSetFx = buildMovieSet(scene);
status('Feeding the chickens…'); await breathe();
const farmFx = buildFarm(scene);
status('Lowering the crossing gates…'); await breathe();
// the Grand Prix Collection: factory, docks, delivery train and flatbed, the garages and the plaza (f1delivery.js)
const f1Cars = createF1Collection({ get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* this visit only */ } } });
f1Cars.deliverAll();               // a delivery cut short by closing the game arrives anyway
const f1Fx = buildF1Delivery(scene, f1Plan, {
  heightAt, addBlocker, addWalkable, tables: { houston2: tableHouston2, south: tableSouth }, collection: f1Cars,
  toast: (m, t) => toast(m, t), crossingSpots: roadsFx.crossingSpots, roadY: roadsFx.overY,
  mtnRoad: mtnRoadPlan.table, jackRoad: jackRoadFx,
  spawnTrain: (name, table, cars, s, opts) => {
    const train = new Train(name, table, cars, s, opts); train.place(); train.addToScene(scene);
    trains.push({ train, controller: null, permanent: true, dsAi: true, f1: true, def: { id: 'f1express', name, desc: 'Grand Prix Collection deliveries', color: '#b3121b', cruise: 40 } });
    return train;
  },
  removeTrain: (train) => { for (const c of train.cars) scene.remove(c.group); const i = trains.findIndex((e) => e.train === train); if (i >= 0) trains.splice(i, 1); },
  followCap: (train) => followCap(traffic.lookAhead(train), 14),
  isRiding: (ride) => !!(fairRide && fairRide.ride === ride), boardRide: (r) => boardRide(r), exitRide: () => exitRide(),
});
// the Grand Prix Collection showroom and the life-size F2004 in the TX Speedway paddock (f1showroom.js)
const f1ShowFx = buildF1Showroom(scene, {
  at: cotaAtF1, yawN: Math.atan2(-COTA_STRAIGHT_F1.uz, COTA_STRAIGHT_F1.ux), heightAt, addBlocker, addWalkable, addInterior,
  collection: f1Cars, delivery: f1Fx, toast: (m, t) => toast(m, t), promoOn: () => promoFree,
  applePay: { charge: (...a) => (applePayFx ? applePayFx.charge(...a) : a[2]()) },
});
// THE HOME DEPOT house builder: the Design Center in the Houston store, 50 lots, deliveries, crews (homedepot.js)
const homeDepotFx = createHomeDepot({
  scene, store: bigBoxFx.byId.homedepot, toast: (m, t) => toast(m, t), promoOn: () => promoFree,
  applePay: { charge: (...a) => (applePayFx ? applePayFx.charge(...a) : a[2]()) },
  tableByName: (n) => { for (const e of trains) if (e.train.table && e.train.table.name === n) return e.train.table; for (const t of serviceTables) if (t.name === n) return t; return null; },
  spawnTrain: (name, table, cars, s, opts) => {
    const train = new Train(name, table, cars, s, opts); train.place(); train.addToScene(scene);
    trains.push({ train, controller: null, permanent: true, dsAi: true, hd: true, def: { id: 'hdsupply', name, desc: 'The Tool and Lumber supply train', color: '#f96302', cruise: 30 } });
    return train;
  },
  removeTrain: (train) => { for (const c of train.cars) scene.remove(c.group); const i = trains.findIndex((e) => e.train === train); if (i >= 0) trains.splice(i, 1); },
  followCap: (train) => followCap(traffic.lookAhead(train), 14),
  goTo: (name) => teleportPick(name),
  rewards: buildingRewards,                       // building prizes from events: their exclusive houses are built free
  clockHour: () => weatherFx.state.timeOfDay,     // (the Sky House's midnight fireworks finale; weatherFx is made below, read later)
});
const crossingsFx = buildRealCrossings(scene, roadsFx.crossingSpots);
// Level crossings: the gates come down for a train that is on the crossing, or moving and coming toward it
// within r metres. A train standing still a little way off (at a station by the road) or running away from
// the crossing does not hold them down.
const _xdir = new THREE.Vector3();
const crossingTrainFn = (x, z, r) => {
  for (const e of trains) {
    const tr = e.train, cars = tr.cars;
    if (!cars.length) continue;
    let near = false;
    for (const car of cars) {
      const p = car.group.position, dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz;
      if (d2 < 15 * 15) return true;                                  // on the crossing (or right at it)
      if (d2 < r * r) near = true;
    }
    if (!near || Math.abs(tr.v) < 0.6) continue;                      // not close, or standing
    const lead = tr.v > 0 ? cars[0] : cars[cars.length - 1];
    lead.group.getWorldDirection(_xdir);
    if (tr.v < 0) _xdir.negate();
    const p = lead.group.position;
    if ((x - p.x) * _xdir.x + (z - p.z) * _xdir.z > 0) return true;   // the crossing is ahead of the leading car
  }
  return false;
};
const isTrainNearFn = (x, z, r) => {
  for (const e of trains) {
    for (const car of e.train.cars) {
      const p = car.group.position;
      const dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < r * r) return true;
    }
  }
  return false;
};

status('Inviting the townsfolk…'); await breathe();
const peopleFx = buildPeople(scene, stations);
const jobsFx = buildJobs(scene, stations);
const sideFun = buildSideFun(scene);
// spy missions can target stations + a few known landmarks
spyFx.setTargets([
  ...stations.map((s) => ({ name: s.name, x: s.x, z: s.z, kind: 'station' })),
  { name: 'Six Flags', x: 650, z: 480, kind: 'place' },
  { name: 'Hadley Ella Victory Park', x: 500, z: 880, kind: 'place' },
  { name: 'Cape Texas Spaceport', x: 650, z: 1820, kind: 'place' },
  { name: 'TCNM Aircraft Carrier', x: 3720, z: 2750, kind: 'place' },
  { name: 'Event Fairgrounds', x: 1780, z: -220, kind: 'place' },
  { name: 'Lone Star Farm', x: 1190, z: -310, kind: 'place' },
]);
const weatherFx = buildWeather(scene, { sun });
cotaFx.setClock(() => weatherFx.state.clockT, DAY_CYCLE);   // the TX Speedway race weekend runs on the game's days (cotaweekend.js)
weatherFx.setSummer(dsBand);
weatherFx.setRoads(roadsFx.roads);                 // dust behind road traffic in the desert
gfx.attachWeather(weatherFx);

// discoverable places: trailheads are always on the teleport list (so the
// secret lines are easy to reach); towns & secret sites unlock when you visit
const discovered = new Set(JSON.parse(localStorage.getItem('tcnm_discovered') || '[]'));
const discoverSpots = [
  ...townsFx.places, ...northwoodsFx.places, ...skiFx.places,
  ...beachFx.places, ...hillFx.places, ...saFx.places, ...arizonaFx.places, ...wyomingFx.places, ...montanaFx.places, ...candyFx.places, ...cookieFx.places, ...crayolaFx.places, ...legoFx.places,
  ...glassMansionsFx.places,
  ...mineFx.places, ...tellurideFx.places, ...militaryFx.places,
  ...scuderiaFx.places, ...driveInFx.places, ...movieSetFx.places, ...farmFx.places,
  ...amazonSitesFx.places, ...houstonFx.places, ...apartmentsFx.places, ...neighborhoodsFx.places, ...legolandFx.places, ...bigBoxFx.places, ...monsterStandFx.places, ...fourSeasonsFx.places.map((p) => ({ ...p, always: true })), ...garageFx.places, ...ferrariFx.places.map((p) => ({ ...p, always: true })), ...mclarenFx.places,   // your home: always on the G list, visited or not
  ...lamyFx.places, austinFanFx.place, ...galvestonFx.places, ...aspenFx.places, ...golfFx.places, ...kartFx.places,
  ...constructionFx.places,
  ...arenaFx.places, ...spaceFx.places, ...wimberleyFx.places,
  ...museumFx.places,
  ...gameHideoutFx.places,
  ...shipsFx.places,
  ...hadleyFx.places,
  ...spyFx.places,
  ...agentFx.places.map((p) => ({ ...p, always: true })),
  ...secretMetroFx.places,
  ...carsFx.places,
  { name: 'Event Fairgrounds', x: EVENT_GROUNDS.x, z: EVENT_GROUNDS.z },
].map(p => ({ ...p, key: p.key || 'place:' + p.name }));   // (a renamed place keeps its old key, so it stays discovered)
const trailheadSpots = trailheadsFx.trailheads.map(th => ({
  name: th.name + ' Trailhead', x: th.x, z: th.z, key: 'trail:' + th.id,
}));
const pads = buildSpawnPads(scene, stations);
// New York train-spawn pads — one per subway line (yellow disc + line-color gem)
{
  const padSpecs = [
    { st: newYorkFx.spawnStation, x: newYorkFx.spawn.x + 18, z: newYorkFx.spawn.z - 8, gem: 0x0039a6 },
  ];
  // extra pads near each additional line's first station
  for (const ls of newYorkFx.lineSpawnStations || []) {
    if (ls.lineId === 'broadway') continue; // main pad already covers Broadway
    padSpecs.push({
      st: ls,
      x: ls.x + 10,
      z: ls.z + 8,
      gem: parseInt((ls.color || '#0039a6').replace('#', ''), 16) || 0x0039a6,
    });
  }
  for (const ps of padSpecs) {
    const group = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.2, 0.3, 24),
      new THREE.MeshLambertMaterial({ color: 0xf2c12e, emissive: 0x8a6a10, flatShading: true }),
    );
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.34, 20),
      new THREE.MeshLambertMaterial({ color: 0x11203a, emissive: 0x0a1322, flatShading: true }),
    );
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshLambertMaterial({ color: ps.gem, emissive: ps.gem, emissiveIntensity: 0.35, flatShading: true }),
    );
    gem.position.y = 2.6;
    gem.castShadow = true;
    group.add(disc, inner, gem);
    group.position.set(ps.x, 2.15, ps.z);
    scene.add(group);
    pads.push({
      station: ps.st, x: ps.x, z: ps.z, group, disc, gem,
      clickables: [disc, inner, gem], inside: false,
    });
  }
}

// pads on the new Eagle Pass Yard — one per build track
{
  const gems = [0xf2c12e, 0xff8a3d, 0x3ddc97];
  eagleYard.forEach((y, i) => {
    y.table.posAt(y.bodyS, _v1);
    y.table.tanAt(y.bodyS, _v2);
    const side = 8 / (Math.hypot(_v2.x, _v2.z) || 1);
    const x = _v1.x + _v2.z * side;
    const z = _v1.z - _v2.x * side;
    const yGround = _v1.y;
    const group = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.2, 0.3, 24),
      new THREE.MeshLambertMaterial({ color: 0xf2c12e, emissive: 0x8a6a10, flatShading: true }),
    );
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.34, 20),
      new THREE.MeshLambertMaterial({ color: 0x11203a, emissive: 0x0a1322, flatShading: true }),
    );
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshLambertMaterial({ color: gems[i % gems.length], emissive: gems[i % gems.length], emissiveIntensity: 0.4, flatShading: true }),
    );
    gem.position.y = 2.6;
    group.add(disc, inner, gem);
    group.position.set(x, yGround, z);
    scene.add(group);
    pads.push({
      station: { name: 'Eagle Pass Yard', state: 'CO', table: y.table, x, z, s: y.bodyS },
      eagleYard: y,
      x, z, group, disc, gem,
      clickables: [disc, inner, gem], inside: false,
    });
    y.padX = x;
    y.padZ = z;
  });
  const mid = eagleYard[1];
  mid.table.posAt(mid.bodyS, _v1);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#1a2436';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#f2c12e';
  g.font = '700 54px sans-serif';
  g.textAlign = 'center';
  g.fillText('EAGLE PASS YARD', 256, 82);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(9, 2.2, 0.25),
    new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(canvas) }),
  );
  board.position.set(_v1.x, _v1.y + 4.2, _v1.z - 16);
  scene.add(board);
}

// night life: window/lamp glows registered by the builders above are baked into
// one mesh here; fireworks bloom over real towns & stations after dark
const nightFx = buildNightLife(scene, {
  snowX: -750,
  heightAt,
  towns: [
    ...townsFx.places.filter(p => p.kind === 'town'),
    ...stations.map(s => ({ x: s.x, z: s.z })),
  ],
});

const smoke = new SmokePool(scene);
const birthdayFx = buildBirthdayFx(scene);
const america250Fx = buildAmerica250Fx(scene);

// HUD must exist before menus and the map wire into it
initHud();
initInstruments();   // the manual-flight instrument panel (six-pack)
initDamagePanel();
initResetButton();
initSkyButton(() => weatherFx.state.skyMode, () => {
  const m = weatherFx.cycleSky();
  toast(m === 'auto' ? '🕐 The sky follows the clock again'
    : m === 'day' ? '☀️ Daytime!'
    : m === 'sunset' ? '🌅 Golden hour…' : '🌙 Night ride! Watch for stars');
  return m;
});
initHangarButton(() => openHangarMenu());
initStoreButton(() => openStore());
initPromoBox(applyPromo);
// Photo Mode: hide the HUD and grab a clean PNG of the 3D view for a postcard
const photoMode = initPhotoMode(() => {
  gfx.render(0);
  return renderer.domElement.toDataURL('image/png');
});
// an automatic photo from a camera of its own (the TX Speedway letters at Turn 15): drawn plainly, then made a postcard
photoMode.shootFrom = (cam, caption) => photoMode.snap(() => { renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png'); }, caption);
// Clean walk: strip the sidebar + HUD chrome so you can just wander the world
const hideUi = initHideUi();

{
  const heartTowns = HEART_TOWNS;
  const built = buildStations(scene, heartTowns.map((t) => ({ ...t, table: tableHeart })));
  stations.push(...built);
  for (const t of heartTowns) {
    tableHeart.__stops.push({ name: t.name, s: tableHeart.closestS(t.anchor[0], t.anchor[1]) });
  }
  tableHeart.__stops.sort((a, b) => a.s - b.s);
  const colors = [0xc9b89a, 0x8a3a2a, 0x6a8dc9];
  for (const st of built) {
    if (st.name === 'Santa Barbara') continue;
    for (let i = 0; i < 3; i++) {
      const ang = 0.9 + i * 0.8;
      const r = 20 + i * 7;
      const x = st.x + Math.cos(ang) * r;
      const z = st.z + Math.sin(ang) * r;
      const h = 4 + i * 1.5;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, h, 5.2),
        new THREE.MeshLambertMaterial({ color: colors[i], flatShading: true }),
      );
      mesh.position.set(x, heightAt(x, z) + h / 2, z);
      scene.add(mesh);
    }
  }
  pads.push(...buildSpawnPads(scene, built));

  // Santa Barbara: the track runs through town. Roads and buildings stay off the rails.
  const sb = built.find((st) => st.name === 'Santa Barbara');
  if (sb) {
    const tan = new THREE.Vector3();
    tableHeart.tanAt(sb.s, tan);
    const sideX = -tan.z;
    const sideZ = tan.x;
    const alongX = tan.x;
    const alongZ = tan.z;
    const block = 18;
    const roadW = 4;
    const clear = 22;
    const bld = 7.2;
    const walls = [0xe8dcc8, 0xc97f6a, 0x9db6c9, 0xd8c9a8, 0xb6c9a0, 0xf2efe6, 0xc4a46a, 0x8a3a2a, 0x6a8dc9];
    const cars = [0xc8281e, 0xf2f2f2, 0x1d3f8f, 0x232326, 0xc9cdd4, 0xf2c12e, 0x2e9e4f];
    const cols = 8;
    const rows = 4;
    const at = (along, side) => {
      const x = sb.x + alongX * along + sideX * side;
      const z = sb.z + alongZ * along + sideZ * side;
      return { x, z, y: heightAt(x, z) };
    };
    const road = (x0, z0, x1, z1, y) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(roadW, 0.1, len),
        new THREE.MeshLambertMaterial({ color: 0x3a3d44, flatShading: true }),
      );
      mesh.position.set((x0 + x1) / 2, y + 0.05, (z0 + z1) / 2);
      mesh.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      scene.add(mesh);
    };
    for (const sign of [-1, 1]) {
      for (let r = 0; r <= rows; r++) {
        const side0 = sign * (clear + r * block);
        const p0 = at(-cols * block / 2, side0);
        const p1 = at(cols * block / 2, side0);
        road(p0.x, p0.z, p1.x, p1.z, (p0.y + p1.y) / 2);
      }
      for (let c = 0; c <= cols; c++) {
        const along = -cols * block / 2 + c * block;
        const p0 = at(along, sign * clear);
        const p1 = at(along, sign * (clear + rows * block));
        road(p0.x, p0.z, p1.x, p1.z, (p0.y + p1.y) / 2);
      }
      let n = 0;
      const winMat = new THREE.MeshLambertMaterial({ color: 0x9fd8f0, emissive: 0x223344 });
      const doorMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1c });
      const roofMat = new THREE.MeshLambertMaterial({ color: 0x5a4636, flatShading: true });
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const along = -cols * block / 2 + c * block + block / 2;
          const side = sign * (clear + r * block + block / 2);
          const p = at(along, side);
          const h = 5 + (n % 6) * 2.2;
          const d = bld * 0.7;
          const yaw = Math.atan2(alongX, alongZ);
          const group = new THREE.Group();
          group.position.set(p.x, p.y, p.z);
          group.rotation.y = yaw;
          const body = facadeBox(bld, h, d, facadeMaterial(n % 3 === 0 ? 'brick' : 'office', walls[n % walls.length], n % 3));
          body.position.y = h / 2;
          group.add(body);
          const roof = new THREE.Mesh(new THREE.BoxGeometry(bld + 0.4, 0.35, d + 0.4), roofMat);
          roof.position.y = h + 0.15;
          group.add(roof);
          if (n % 3 !== 0) {
            const slope = new THREE.Mesh(new THREE.BoxGeometry(bld * 0.55, 0.2, d + 0.5), roofMat);
            slope.position.set(-bld * 0.18, h + 0.45, 0);
            slope.rotation.z = 0.45;
            group.add(slope);
          }
          const floors = 0;   // windows now come from the facade material
          for (let f = 0; f < floors; f++) {
            const wy = 2.1 + f * 2.2;
            for (const wx of [-bld * 0.28, bld * 0.28]) {
              const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.06), winMat);
              win.position.set(wx, wy, d / 2 + 0.02);
              group.add(win);
            }
          }
          const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.08), doorMat);
          door.position.set(0, 1.05, d / 2 + 0.03);
          group.add(door);
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.08, 0.8),
            new THREE.MeshLambertMaterial({ color: 0xc8281e, flatShading: true }),
          );
          awning.position.set(0, 2.2, d / 2 + 0.35);
          group.add(awning);
          scene.add(group);
          n++;
        }
      }
      for (let i = 0; i < 16; i++) {
        const along = -cols * block / 2 + 8 + (i % 8) * 16;
        const side = sign * (clear + 1.4);
        const p = at(along, side);
        const car = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 1.0, 3.6),
          new THREE.MeshLambertMaterial({ color: cars[i % cars.length], flatShading: true }),
        );
        car.position.set(p.x, p.y + 0.6, p.z);
        car.rotation.y = Math.atan2(alongX, alongZ) + (i % 2 ? Math.PI : 0);
        scene.add(car);
      }
    }
  }
}

{
  const sample = (trackLike, s0, s1, step) => {
    const pts = [];
    const p = new THREE.Vector3();
    const n = Math.max(2, Math.ceil((s1 - s0) / step));
    for (let i = 0; i <= n; i++) {
      trackLike.posAt(s0 + (i / n) * (s1 - s0), p);
      pts.push([p.x, p.z]);
    }
    return pts;
  };
  initMap([
    // the main loop — bright
    { pts: sample(tableWB, 0, tableWB.L, 25), color: 'rgba(255,255,255,0.9)', width: 3, role: 'main' },
    { pts: sample(tableSilverton, 0, tableSilverton.L, 40), color: 'rgba(255,140,40,0.95)', width: 2.2 },
    ...Object.values(dsLay).filter((t) => t !== tableSilverton).map((t) => ({ pts: sample(t, 0, t.L, 10), color: 'rgba(255,140,40,0.95)', width: 1.6 })),
    { pts: sample(tableUtahMain, 0, tableUtahMain.L, 40), color: 'rgba(255,214,120,0.8)', width: 2 },
    { pts: sample(tablePacific, 0, tablePacific.L, 80), color: 'rgba(255,79,216,0.85)', width: 2 },
    { pts: sample(tableHeart, 0, tableHeart.L, 60), color: 'rgba(255,196,70,0.95)', width: 2.4, role: 'main' },
    // the branch routes — solid but dimmer
    ...branchViews.map(v => ({ pts: sample(v, 0, v.L, 25), color: 'rgba(255,255,255,0.38)', width: 2 })),
    ...connectors.tables.map(t => ({
      pts: sample(t, 0, t.L, 40), color: 'rgba(125,210,255,0.75)', width: 1.6,
    })),
    ...newYorkFx.lines.map(ln => ({
      pts: sample(ln.table, 0, ln.table.L, 18), color: 'rgba(90,170,255,0.85)', width: 1.5,
    })),
    { pts: cotaFx.mapPts, color: 'rgba(208,2,27,0.9)', width: 2 },
    { pts: sample(cotaRail, 0, cotaRail.L, 40), color: 'rgba(208,2,27,0.55)', width: 1.5, dash: [6, 4] },
    // the secret spurs — faint dashed loops so you can go hunting
    ...spurs.map(sp => ({
      pts: sample(sp.table, sp.sJSpur, sp.viewEnd, 20),
      color: 'rgba(255,224,130,0.45)', width: 1.5, dash: [3, 3],
    })),
    ...eagleYard.map(y => ({
      pts: sample(y.table, 0, y.table.L, 24),
      color: 'rgba(242,193,46,0.9)', width: 1.6,
    })),
    // the two special yards (passenger near Austin, freight near Houston)
    ...specialYards.flatMap((y) => y.tracks.map((t) => ({
      pts: sample(t.table, t.drawFrom, t.drawTo, 14),
      color: y.kind === 'passenger' ? 'rgba(125,190,255,0.95)' : 'rgba(255,170,90,0.95)', width: 1.3,
    }))),
    // the Austin subway — dashed blue, deep underground
    { pts: sample(subwayFx.table, 0, subwayFx.table.L, 20), color: 'rgba(110,200,255,0.55)', width: 1.5, dash: [2, 3] },
    ...arkansasFx.lines.map((ln) => ({
      pts: sample(ln.table, 0, ln.table.L, 50),
      color: ln.color, width: 1.5, dash: [4, 3],
    })),
    // ultra secret metro — faint cyan dashes (only visible if you look closely)
    { pts: sample(secretMetroFx.table, 0, secretMetroFx.table.L, 12), color: 'rgba(61,224,255,0.35)', width: 1.2, dash: [1, 4] },
    // the standalone short lines
    { pts: sample(tableHeritage, 0, tableHeritage.L, 15), color: 'rgba(255,200,120,0.5)', width: 1.5 },
    { pts: sample(tablePecos, 0, tablePecos.L, 20), color: 'rgba(255,170,110,0.5)', width: 1.5 },
    { pts: sample(tableAspenLine, 0, tableAspenLine.L, 12), color: 'rgba(120,220,140,0.7)', width: 1.5 },
    { pts: sample(tableTellurideLine, 0, tableTellurideLine.L, 14), color: 'rgba(242,190,90,0.75)', width: 1.5 },
    { pts: sample(tableArizona, 0, tableArizona.L, 20), color: 'rgba(214,120,70,0.6)', width: 1.5 },
    { pts: sample(tableWyoming, 0, tableWyoming.L, 18), color: 'rgba(180,150,90,0.7)', width: 1.5 },
    { pts: sample(tableMontana, 0, tableMontana.L, 16), color: 'rgba(196,164,106,0.8)', width: 1.5 },
    { pts: sample(tableSpaceport, 0, tableSpaceport.L, 16), color: 'rgba(150,205,255,0.6)', width: 1.5 },
    // 4th arg: tapping a switch square on the Big Map throws that junction.
    // `idx` indexes the same `junctions` array passed to updateMap() each frame.
  ], [...stations, museumFx.marker, arkansasFx.marker, newYorkFx.marker, cotaFx.marker,
    ...tableHeart.__stops
      .filter((st) => !stations.some((s) => s.name === st.name))
      .map((st) => {
        const p = new THREE.Vector3();
        tableHeart.posAt(st.s, p);
        return { name: st.name, x: p.x, z: p.z };
      }),
  ], (() => {
    let minX = WORLD.minX, maxX = WORLD.maxX, minZ = WORLD.minZ, maxZ = WORLD.maxZ;
    const grow = (x, z) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    };
    grow(newYorkFx.marker.x, newYorkFx.marker.z);
    const padX = 400, padZ = 400;
    return {
      minX: minX - padX, maxX: maxX + padX, minZ: minZ - padZ, maxZ: maxZ + padZ,
      sizeX: (maxX - minX) + padX * 2, sizeZ: (maxZ - minZ) + padZ * 2,
    };
  })(), (idx) => {
    const j = junctions[idx];
    if (j) setJunction(j, j.state === 'main' ? 'branch' : 'main');
  });
  initAirMap(AIRPORTS, { x: 2880, z: 700 }, WORLD, PUBLIC_AIRPORTS);
}

// --- junctions & transfers -------------------------------------------------------------
status('Wiring up the junction switches…'); await breathe();
const branchJoinS = new Map();
const alwaysJoins = [];   // forward: branch rejoins + yard exits
const reverseExits = [];  // backward: backing a spur out onto the main

const junctions = [];
for (const j of JUNCTIONS) {
  const span = branchSpan(j);
  const branchTable = span.bt;
  const sBranch = span.s0;
  const entries = j.appliesRoutes.map(r => {
    const t = tablesByRoute[r];
    return { table: t, s: t.closestS(j.point[0], j.point[1]), branch: { table: branchTable, s: sBranch }, straight: null };
  });
  const joinS = span.sJoin;
  alwaysJoins.push({ table: branchTable, s: joinS, target: { table: tableWB, s: tableWB.closestS(j.joinPoint[0], j.joinPoint[1]) }, label: 'Back on the main line!' });
  branchJoinS.set(branchTable, joinS);
  const stand = buildSwitchStand(scene, tableWB, tableWB.closestS(j.point[0], j.point[1]));
  junctions.push({ name: j.name, branchLabel: j.branchLabel, x: j.point[0], z: j.point[1], state: 'main', entries, stand, kind: 'branch' });
}
for (const sp of spurs) {
  const home = sp.home || tableWB;
  const entries = [{ table: home, s: sp.sJMain, branch: { table: sp.table, s: sp.sJSpur }, straight: null }];
  reverseExits.push({ table: sp.table, s: sp.sJSpur, target: { table: home, s: sp.sJMain } });
  if (sp.joinAt) {
    // every spur loops back onto its line
    alwaysJoins.push({ table: sp.table, s: sp.joinAt.s, target: { table: home, s: sp.joinAt.mainS }, label: 'Back on the line!' });
  }
  const stand = buildSwitchStand(scene, home, sp.sJMain);
  junctions.push({ name: sp.name, branchLabel: sp.name, x: sp.junction[0], z: sp.junction[1], state: 'main', entries, stand, kind: 'spur' });
}
// TX Speedway line: throw the switch on the Utah main north of Austin
{
  const sFrom = tableUtahMain.closestS(COTA_JUNCTION[0], COTA_JUNCTION[1]);
  const sGo = Math.min(cotaRail.L - 40, 36);
  const stand = buildSwitchStand(scene, tableUtahMain, sFrom);
  junctions.push({
    name: 'TX Speedway Line', branchLabel: 'Texas Speedway',
    x: COTA_JUNCTION[0], z: COTA_JUNCTION[1], state: 'main', stand,
    entries: [{ table: tableUtahMain, s: sFrom, branch: { table: cotaRail, s: sGo }, straight: null }],
  });
  reverseExits.push({
    table: cotaRail, s: Math.max(8, sGo - 2),
    target: { table: tableUtahMain, s: sFrom },
  });
}
for (const sd of sidings) {
  const entries = [{ table: tableWB, s: sd.sEntryMain, branch: { table: sd.table, s: sd.sEntrySiding }, straight: null }];
  reverseExits.push({ table: sd.table, s: sd.sEntrySiding, target: { table: tableWB, s: sd.sEntryMain } });
  alwaysJoins.push({ table: sd.table, s: sd.joinSiding, target: { table: tableWB, s: sd.joinMainS }, label: 'Back on the main line!' });
  const stand = buildSwitchStand(scene, tableWB, sd.sEntryMain);
  junctions.push({ name: sd.name, branchLabel: sd.name, x: sd.x, z: sd.z, state: 'main', entries, stand, kind: 'siding', siding: sd });
}
for (const y of yards) {
  alwaysJoins.push({ table: y.table, s: y.joinS, target: { table: y.home, s: y.homeJoinS }, label: 'Out of the yard — onto the line!' });
}
// special yards: every track comes back onto its home line at the far end. (Trains
// are sent IN one at a time by their own orders — see e.yardRoute — so there is no
// switch here for a passing train to take by accident.)
for (const y of specialYards) {
  for (const t of y.tracks) {
    alwaysJoins.push({ table: t.table, s: t.joinS, target: { table: y.home, s: y.homeOut }, label: `Out of the ${y.name}!` });
    reverseExits.push({ table: t.table, s: t.sEntry, target: { table: y.home, s: y.homeIn } });
  }
}
for (const y of eagleYard) {
  const stand = buildSwitchStand(scene, tableWB, y.sWest);
  tableWB.posAt(y.sWest, _v1);
  junctions.push({
    name: 'Eagle Pass Yard', branchLabel: y.name,
    x: _v1.x, z: _v1.z, state: 'main', stand, kind: 'yard',
    entries: [{ table: tableWB, s: y.sWest, branch: { table: y.table, s: 14 }, straight: null }],
  });
  reverseExits.push({ table: y.table, s: 12, target: { table: tableWB, s: y.sWest } });
  alwaysJoins.push({
    table: y.table, s: y.joinS, target: { table: tableWB, s: y.sEast },
    label: 'Out of the yard — onto the main!',
  });
}

// --- Colorado link: the Telluride Extension ⇄ the Heritage Railroad loop -------
// a switch at Telluride town lets you cross between the mountain branch and the
// vintage town loop — ride between them instead of teleporting. Both tables pass
// through (-3550,-1210), so the transfer is seamless. Default = stay on your line.
{
  const sExt = tableTelluride.closestS(-3550, -1210);
  const sHer = tableHeritage.closestS(-3550, -1210);
  const stand = buildSwitchStand(scene, tableTelluride, sExt);
  junctions.push({
    name: 'Telluride Town', branchLabel: 'Heritage Railroad', x: -3550, z: -1210, state: 'main', stand,
    entries: [
      { table: tableTelluride, s: sExt, branch: { table: tableHeritage, s: sHer }, straight: null },
      { table: tableHeritage, s: sHer, branch: { table: tableTelluride, s: sExt }, straight: null },
    ],
  });
}

// --- Wimberley Branch: a no-reverse BALLOON off the Hill Country Loop --------
// A switch on the loop (between the gorge and San Antonio) sends you UP the
// Wimberley Hills Line — over the Cypress Creek viaduct, around the spiral, to
// the summit town — and the line loops back down to the loop on its own. The
// branch table embeds the loop's prefix/suffix, so both transfers are seamless.
// (Built manually rather than via JUNCTIONS because that path rejoins tableWB;
// this branch hangs off tableSouth, so it must rejoin tableSouth.)
{
  const sLoop = tableSouth.closestS(-380, 1330);          // the switch, on the loop
  const sWim = tableWimberley.closestS(-380, 1330);       // the same point on the branch
  const sJoinWim = tableWimberley.closestS(-180, 1390);   // where the branch glides back…
  const sJoinLoop = tableSouth.closestS(-180, 1390);      // …onto the Hill Country Loop
  const stand = buildSwitchStand(scene, tableSouth, sLoop);
  junctions.push({
    name: 'Wimberley Junction', branchLabel: 'Wimberley Hills Line', x: -380, z: 1330, state: 'main', stand,
    entries: [{ table: tableSouth, s: sLoop, branch: { table: tableWimberley, s: sWim }, straight: null }],
  });
  alwaysJoins.push({ table: tableWimberley, s: sJoinWim, target: { table: tableSouth, s: sJoinLoop }, label: 'Back on the Hill Country Loop!' });
  branchJoinS.set(tableWimberley, sJoinWim);
}

// Heart Line: default switch at the Colorado summit. Thrown to the branch, so
// a train on the primary line goes out through the western cities and Vegas,
// then the end of the line sets it back down on the main.
{
  const sLeave = tableHeart.__heartLeave;
  const sJoin = tableHeart.__heartJoin;
  const sOn = Math.min(tableHeart.L - 40, tableHeart.__heartOn);
  const stand = buildSwitchStand(scene, tableWB, sLeave);
  const heartJ = {
    name: 'Heart Junction', branchLabel: 'Heart Line', x: HEART_LEAVE[0], z: HEART_LEAVE[1], state: 'branch', stand,
    entries: [{ table: tableWB, s: sLeave, branch: { table: tableHeart, s: sOn }, straight: null }],
  };
  junctions.push(heartJ);
  setJunction(heartJ, 'branch', true);
  alwaysJoins.push({
    table: tableHeart, s: tableHeart.L - 18,
    target: { table: tableWB, s: wrap(sJoin - 18, tableWB.L) },
    label: 'Back on the main line!',
  });
  reverseExits.push({ table: tableHeart, s: Math.max(8, sOn - 4), target: { table: tableWB, s: sLeave } });
}

// --- Aspen Branch: a balloon off the Hill Country Loop ---------------------------
// A switch on the loop at [-820,720] sends you UP the branch — over the badlands,
// around Aspen on a wide curve — and back down onto the loop. No reverse.
{
  const stand = buildSwitchStand(scene, tableSouth, aspenBranch.sJMain);
  junctions.push({
    name: 'Aspen Junction', branchLabel: 'Aspen Branch', x: -820, z: 720, state: 'main', stand, kind: 'spur',
    entries: [{ table: tableSouth, s: aspenBranch.sJMain, branch: { table: aspenBranch.table, s: aspenBranch.sJSpur }, straight: null }],
  });
  reverseExits.push({ table: aspenBranch.table, s: aspenBranch.sJSpur, target: { table: tableSouth, s: aspenBranch.sJMain } });
  alwaysJoins.push({
    table: aspenBranch.table, s: aspenBranch.joinAt.s,
    target: { table: tableSouth, s: aspenBranch.joinAt.mainS },
    label: 'Back on the line!',
  });
}

// The Durango & Silverton is its own railway now: no switch from the main line. Its trains
// turn on the loop round the Durango depot (durango.js).
connectors.wire(junctions, alwaysJoins, reverseExits, buildSwitchStand);
connectors.wireHeart(
  arkansasFx.lines.find((ln) => ln.id === 'colorado').table,
  junctions, alwaysJoins, reverseExits, buildSwitchStand,
);

function setJunction(j, state, quiet) {
  j.state = state;
  j.stand.target.material.color.set(state === 'branch' ? 0xf2a31a : 0x37c46a);
  j.stand.target.material.emissive.set(state === 'branch' ? 0x5e3a06 : 0x0c3a1c);
  j.stand.target.rotation.z = state === 'branch' ? Math.PI / 4 : 0;
  if (!quiet) toast(`${j.name}: ${state === 'branch' ? '➜ ' + j.branchLabel : 'MAIN LINE'}`);
}

function junctionAhead(train, maxDist = 420) {
  let best = null, bd = maxDist;
  for (const j of junctions) {
    for (const en of j.entries) {
      if (en.table !== train.table) continue;
      const d = train.table.open ? en.s - train.sFront : wrap(en.s - train.sFront, train.table.L);
      if (d >= 0 && d < bd) { bd = d; best = { junction: j, dist: d }; }
    }
  }
  return best;
}

// fromS (when given) = where the switch is along the track the train is leaving.
// The nose goes onto the new track; the cars behind it stay on the old one until
// they have rolled through the switch (Train.link), so nothing snaps sideways.
function doTransfer(e, target, overshoot, label, fromS) {
  const train = e.train;
  const fromYard = !!(train.track && (train.track.__yardFlat || train.track.__yardBody));
  const oldTrack = train.track, oldLink = train.link;
  train.track = target.table;
  train.sFront = target.table.open
    ? Math.min(target.table.L - 6, target.s + overshoot)
    : wrap(target.s + overshoot, target.table.L);
  if (fromS != null && oldTrack && oldTrack !== target.table) {
    train.link = { table: oldTrack, sHere: target.s, sThere: fromS, side: -1, prev: oldLink || null };
  }
  train.place();
  const driving = mode === 'drive' && e === activeEntry;
  const ontoMain = !(target.table.__yardFlat || target.table.__yardBody);
  const hasEngine = train.cars.some((c) => c.isLoco);
  if (!hasEngine) {
    e.controller = null;
    train.v = 0;
    train.throttleNotch = 0;
  } else if (e.controller || (fromYard && ontoMain && !driving)) {
    const sd = target.table.__siding;
    e.controller = sd ? new SidingController(train, sd) : autopilotFor(e, train, target.table);
  }
  const involved = (mode === 'drive' && e === activeEntry) ||
    (player.riding && train.cars.includes(player.riding));
  if (involved && label) toast(label);
}

// A train that straddles a switch keeps a note of the track its other end is
// still on (Train.link). Drop the note once the whole train is through — or, if
// it has backed all the way out again, put it back on the track it came from.
function settleLink(e) {
  const train = e.train, ln = train.link, tb = train.track;
  const rel = (s) => {
    let d = s - ln.sHere;
    if (!tb.open) { const L = tb.L; d = ((d % L) + L * 1.5) % L - L / 2; }
    return d;
  };
  const dF = rel(train.sFront), dR = rel(train.sFront - train.length);
  const allHere = ln.side < 0 ? dR > 0.5 : dF < -0.5;
  const allThere = ln.side < 0 ? dF < -0.5 : dR > 0.5;
  if (allHere) { train.link = null; return; }
  if (!allThere) return;
  const older = ln.prev || null;
  train.track = ln.table;
  train.sFront = ln.table.open ? clamp(ln.sThere + dF, 0.1, ln.table.L - 0.1) : wrap(ln.sThere + dF, ln.table.L);
  train.link = older;
  e._prevS = train.sFront;
  if (e.controller) e.controller = autopilotFor(e, train, train.table);
}

function checkTransfers() {
  for (const e of trains) {
    const train = e.train;
    // The Durango & Silverton runs its own trains over its own routes (dsops.js). The bumper rule below stopped
    // them 5 m short of the end of a yard track, 2 m before where the yardmaster was sending them, so a set of
    // coaches being put away never "arrived" and the whole yard waited behind it.
    if (e.dsAi) continue;
    if (train.link) settleLink(e);
    const L = train.table.L;
    const open = !!train.table.open;
    const prev = e._prevS ?? train.sFront;

    // dead-end bumpers on open track. The low end yields to a reverse exit,
    // so backing out of a link or a spur actually puts you back on the line.
    if (open) {
      if (train.v > 0 && train.sFront > L - 5) {
        // A line that rejoins (Heart Line after Vegas, a tunnel) must not
        // stop dead if the train reaches the bumper before the handoff.
        const exit = alwaysJoins.find((jn) => jn.table === train.table && jn.s > L - 60);
        if (exit) {
          doTransfer(e, exit.target, 4, exit.label, train.sFront - 4);
          e._prevS = train.sFront;
          continue;
        } else {
          train.sFront = L - 5; train.v = 0; train.throttleNotch = 0; train.place();
          if (mode === 'drive' && e === activeEntry) toast('End of track! (R to reverse out)');
        }
      }
      if (train.v < 0 && train.sFront - train.length < 3) {
        const ex = reverseExits.find((x) => x.table === train.table && x.s < prev + 1);
        if (ex && train.sFront > ex.s) {
          // The tail has reached the start of this track with the nose still on it
          // (a train longer than the lead-in). Hand the train to the line it is
          // backing onto now; its nose stays on these rails until it clears the switch.
          const ahead = train.sFront - ex.s;
          const tgt = ex.target.table;
          train.track = tgt;
          train.sFront = tgt.open ? ex.target.s + ahead : wrap(ex.target.s + ahead, tgt.L);
          train.link = { table: ex.table, sHere: ex.target.s, sThere: ex.s, side: 1, prev: null };
          train.place();
          if (e.controller) {
            e.controller = new NpcController(train, stopsFor(train.table, train.length),
              { cruise: e.def.cruise, dwell: 20 });
          }
          if (mode === 'drive' && e === activeEntry) toast('Backing out onto the line!');
          e._prevS = train.sFront;
          continue;
        } else if (!ex) { train.sFront = train.length + 3; train.v = 0; train.place(); }
      }
    }

    if (train.v > 0) {
      const moved = open ? train.sFront - prev : wrap(train.sFront - prev, L);
      if (moved > 0 && moved < 80) {
        let done = false;
        // a train ordered into a special yard takes its own switch (nobody else does)
        const yr = e.yardRoute;
        if (yr && yr.table === train.table) {
          const dCross = open ? yr.s - prev : wrap(yr.s - prev, L);
          if (dCross >= -0.001 && dCross <= moved + 0.001) {
            doTransfer(e, yr.target, moved - dCross, `Into the ${yr.yard.name}`, yr.s);
            enterYard(e);
            done = true;
          }
        }
        if (!done) for (const j of junctions) {
          for (const en of j.entries) {
            if (en.table !== train.table) continue;
            // (a train with an order may have its own idea about this switch)
            const state = (e.routeJ && e.routeJ.get(j)) || e.routeDefault || j.state;
            const target = state === 'branch' ? en.branch : en.straight;
            if (!target || target.table === train.table) continue;
            const dCross = open ? en.s - prev : wrap(en.s - prev, L);
            if (dCross >= -0.001 && dCross <= moved + 0.001) {
              doTransfer(e, target, moved - dCross, `Taking the ${j.branchLabel}!`, en.s);
              done = true;
              break;
            }
          }
          if (done) break;
        }
        if (!done) {
          for (const jn of alwaysJoins) {
            if (jn.table !== train.table) continue;
            const dCross = open ? jn.s - prev : wrap(jn.s - prev, L);
            if (dCross >= -0.001 && dCross <= moved + 0.001) {
              doTransfer(e, jn.target, moved - dCross, jn.label, jn.s);
              break;
            }
          }
        }
      }
    } else if (train.v < 0) {
      let backed = false;
      if (open) {
        for (const ex of reverseExits) {
          if (ex.table !== train.table) continue;
          if (prev >= ex.s - 0.001 && train.sFront < ex.s) {
            const back = ex.s - train.sFront;
            train.track = ex.target.table;
            train.sFront = wrap(ex.target.s - back, ex.target.table.L);
            train.place();
            if (e.controller) {
              e.controller = new NpcController(train, stopsFor(train.table, train.length),
                { cruise: e.def.cruise, dwell: 20 });
            }
            if (mode === 'drive' && e === activeEntry) toast('Backed out onto the line!');
            backed = true;
            break;
          }
        }
      }
      // a thrown switch works from either direction, so you can enter a loop and leave it
      // (not while the nose is still in the spur the train is backing out of)
      if (!backed && !(train.link && train.link.side > 0)) {
        const moved = open ? prev - train.sFront : wrap(prev - train.sFront, L);
        if (moved > 0 && moved < 80) {
          for (const j of junctions) {
            if (j.state !== 'branch') continue;
            for (const en of j.entries) {
              if (en.table !== train.table || !en.branch) continue;
              const dCross = open ? prev - en.s : wrap(prev - en.s, L);
              if (dCross >= -0.001 && dCross <= moved + 0.001) {
                doTransfer(e, en.branch, Math.max(4, moved - dCross), `Taking the ${j.branchLabel}!`);
                train.v = Math.max(2, Math.abs(train.v));
                backed = true;
                break;
              }
            }
            if (backed) break;
          }
        }
      }
    }
    e._prevS = train.sFront;
  }
}

// A stopped train must not sit on a yard lead. The middle is for parking.
// Both ends stay empty so a train can always leave.
function clearYardExits() {
  for (const e of trains) {
    const train = e.train;
    const body = train.track && train.track.__yardBody;
    if (!body) continue;
    if (Math.abs(train.v) > 0.4) continue;
    if (e.controller instanceof YardShuttle || e.controller instanceof YardDeparture
      || e.controller instanceof YardArrival || e.controller instanceof YardLeave) continue;   // moving in or out by itself
    if (mode === 'drive' && e === activeEntry && train.throttleNotch > 0) continue;
    const rear = train.sFront - train.length;
    if (rear >= body.lo - 1 && train.sFront <= body.hi + 1) continue;
    let sFront = Math.min(train.sFront, body.hi - 2);
    if (sFront - train.length < body.lo) sFront = body.lo + train.length + 2;
    const fits = sFront - train.length >= body.lo - 1 && sFront <= body.hi - 1;
    let blocked = false;
    if (fits) {
      for (const o of trains) {
        if (o.train === train || o.train.table !== train.table) continue;
        if (sFront > o.train.sRear - 8 && sFront - train.length < o.train.sFront + 8) {
          blocked = true;
          break;
        }
      }
    }
    if (fits && !blocked) {
      train.sFront = sFront;
      train.v = 0;
      train.place();
      e._prevS = sFront;
      continue;
    }
    const exit = alwaysJoins.find((jn) => jn.table === train.table);
    if (exit) {
      doTransfer(e, exit.target, 8, null);
      e._prevS = train.sFront;
    }
  }
}

// --- autopilot yielding: the SLOWER train pulls over to let a faster one pass ----------
// When a faster train closes in from behind on the westbound main, the slower (leading)
// autopilot train throws the nearest switch ahead and ducks onto a passing siding (or, if
// none fits, a branch line), dropping the switch back to main behind it so the chaser
// stays on the main. It then waits on the siding until the faster train has gone by AND
// the block signal protecting its re-entry shows green — and since signals hold their
// non-green aspect for 45s (see signals.js), that means a good ~45s wait — then pulls out.
const YIELD = {
  detectRange: 320,        // a faster train this far (m) back or closer triggers a yield
  minGap: 22,              // ignore one that's basically on our coupler
  maxJunctionAhead: 320,   // take a siding/branch within this far (m) ahead
  speedMargin: 1.5,        // the chaser must want to go at least this much faster (m/s)
  cooldown: 40,            // seconds before the same train will yield again
};

// the nearest block-signal mast ahead of position `fromS` on `table` (or null).
// aspect: 0 = green, 1 = yellow, 2 = red.
function nextSignalAhead(table, fromS, maxDist) {
  let best = null, bd = maxDist;
  const masts = signalsFx.masts;
  for (let i = 0; i < masts.length; i++) {
    const m = masts[i];
    if (m.table !== table) continue;
    const d = wrap(m.s - fromS, table.L);
    if (d >= 0 && d < bd) { bd = d; best = m; }
  }
  return best;
}

function entryByTrain(t) { return trains.find(en => en.train === t) || null; }

// how fast a train WANTS to go — its autopilot cruise, or (for a hand-driven or runaway
// train) how fast it's actually rolling. Judging by capability, not the momentary speed,
// means we still spot an express even after it has braked to tuck in behind us.
function cruiseSpeedOf(t) {
  const en = entryByTrain(t);
  if (en && en.controller && typeof en.controller.cruise === 'number') return en.controller.cruise;
  return Math.abs(t.v);
}

// the closest genuinely-faster train approaching from behind on the same track
function fasterChaserBehind(train, sameTrains) {
  const L = train.track.L;
  const mySpeed = cruiseSpeedOf(train);
  let best = null, bestGap = Infinity;
  for (const o of sameTrains) {
    if (o === train || o.v <= 0.5) continue;            // must be moving forward
    const gap = wrap(train.sRear - o.sFront, L);        // how far its nose trails our tail
    if (gap < YIELD.minGap || gap > YIELD.detectRange) continue;
    if (cruiseSpeedOf(o) < mySpeed + YIELD.speedMargin) continue;
    if (gap < bestGap) { bestGap = gap; best = o; }
  }
  return best;
}

// A controller for a train sitting on a passing siding: pull in, stop, wait for the
// faster train to pass and the signal to clear, then roll forward (checkTransfers rejoins).
class YardShuttle {
  constructor(train) {
    this.train = train;
    this.cruise = 7;
  }
  update(dt) {
    const train = this.train;
    const target = Math.min(this.cruise, followCap(traffic.lookAhead(train), 14));
    const a = clamp((target - train.v) * 0.6, -1.2, 0.45);
    train.v = clamp(train.v + a * dt, 0, this.cruise);
    train.update(dt);
  }
  get nextStop() { return { name: 'the main line' }; }
  get isBoardable() { return Math.abs(this.train.v) < 0.5; }
}

// A train the automatic spawner (N) puts in a station yard drives itself out with
// this. traffic.js keeps it off the tail of anything ahead in the yard and holds it
// short of the yard switch until the main line is clear there. Once its nose is on
// the main, doTransfer swaps this for an NpcController that calls at every station.
class YardDeparture {
  constructor(train, yard) {
    this.train = train;
    this.yard = yard;
    this.cruise = 9;
  }
  update(dt) {
    const train = this.train;
    const target = Math.min(this.cruise, followCap(traffic.lookAhead(train), 12));
    const a = clamp((target - train.v) * 0.8, -1.4, 0.9);
    train.v = clamp(train.v + a * dt, 0, this.cruise);
    train.update(dt);
  }
  get nextStop() { return { name: 'the main line' }; }
  get isBoardable() { return Math.abs(this.train.v) < 0.5; }
}

class SidingController {
  constructor(train, siding) {
    this.train = train;
    this.siding = siding;
    this.cruise = Math.min(8, train.maxSpeed || 8);
    this.ACCEL = 0.5;
    this.phase = 'pullin';
    this.waitT = 0;
    this.stopS = clamp(siding.parkS, 6, train.track.L - 4);
    if (siding.lamy) {                                 // a station call: stop with the middle of the train at the middle of the platform
      const p = lamyFx.places[0], mid = train.track.closestS(p.x, p.z);
      this.stopS = clamp(mid + train.length / 2, 6, this.stopS);
      this.dwell = 22;
    }
  }
  clearToGo() {
    const L = tableWB.L;
    // 1) wait for any train approaching the merge from behind to pass first (let the faster one by)
    const clear = this.waitT > 80 ? 28 : 120;
    for (const en of trains) {
      const t = en.train;
      if (t === this.train || t.track !== tableWB) continue;
      if (t.v > 0.3 && wrap(this.siding.joinMainS - t.sFront, L) < clear) return false;
    }
    if (this.dwell && this.waitT < this.dwell) return false;            // station time
    if (this.waitT > 90) return true; // hard cap — never stuck forever even if signals stay red
    // 2) and hold until the block signal protecting our re-entry shows green (respects the 45s hold)
    const m = nextSignalAhead(tableWB, this.siding.joinMainS, 460);
    if (m && m.aspect !== 0) return false;
    return this.waitT > 3.5;
  }
  update(dt) {
    const train = this.train, Lt = train.track.L;
    if (this.phase === 'pullin') {
      const dist = this.stopS - train.sFront;
      if (dist <= 0.6) {
        train.sFront = Math.min(this.stopS, Lt - 0.3); train.v = 0;
        this.phase = 'wait'; this.waitT = 0; train.update(0.0001); return;
      }
      let target = Math.min(this.cruise, Math.sqrt(2 * this.ACCEL * Math.max(0, dist - 1.0)));
      // another train already in this siding: stop behind it, do not drive into it
      const near = traffic.nearestAhead(train.track, train.sFront, train, true);
      if (near.gap < 60) target = Math.min(target, near.gap < 9 ? 0 : Math.sqrt(1.4 * (near.gap - 8)));
      const a = clamp((target - train.v) * 0.7, -1.6, this.ACCEL);
      train.v = clamp(train.v + a * dt, 0, this.cruise);
      train.update(dt);
    } else if (this.phase === 'wait') {
      train.v = 0; this.waitT += dt;
      if (this.waitT > 3.5 && this.clearToGo()) this.phase = 'pullout';
      train.update(0.0001);
    } else { // pullout — roll forward; checkTransfers rejoins us to the main
      // (traffic.js stops us short of the switch while a train is on, or coming up to, the merge)
      const target = Math.min(this.cruise, followCap(traffic.lookAhead(train), 12));
      const a = clamp((target - train.v) * 0.6, -1.4, this.ACCEL);
      train.v = clamp(train.v + a * dt, 0, this.cruise);
      train.update(dt);
      if (train.track.open && train.sFront > Lt - 4) train.v = 0; // safety: never run off the end
    }
  }
  get nextStop() { return { name: this.siding.name }; }
  get isBoardable() { return this.phase === 'wait' || Math.abs(this.train.v) < 0.5; }
}

// distance to this autopilot's next station stop (so we don't aim past it)
function nextStopDistance(e) {
  const c = e.controller;
  if (!(c instanceof NpcController) || !c.stops || !c.stops.length) return Infinity;
  const stop = c.stops[c.stopIdx];
  return stop ? wrap(stop.s - e.train.sFront, e.train.track.L) : Infinity;
}

// nearest switch ahead worth ducking onto — prefer a siding the train actually fits
// on, otherwise fall back to a branch line (a longer scenic detour, but no length limit)
function yieldJunctionAhead(train, maxDist) {
  let bestSiding = null, bestBranch = null;
  for (const j of junctions) {
    if (j.kind !== 'siding' && j.kind !== 'branch') continue;
    if (j.kind === 'siding' && train.length > j.siding.fit) continue; // too long to clear the main here
    if (j.kind === 'siding' && j.siding.lamy) continue;                // the Lamy siding is for the passenger trains that call there
    for (const en of j.entries) {
      if (en.table !== train.track) continue;
      const d = wrap(en.s - train.sFront, train.track.L);
      if (d < 18 || d > maxDist) continue;
      if (j.kind === 'siding') { if (!bestSiding || d < bestSiding.dist) bestSiding = { j, dist: d, kind: 'siding' }; }
      else if (!bestBranch || d < bestBranch.dist) bestBranch = { j, dist: d, kind: 'branch' };
    }
  }
  return bestSiding || bestBranch || null;
}

function nearPlayer(x, z, r = 180) { const p = player.group.position; return Math.hypot(p.x - x, p.z - z) < r; }

function announceYield(e, chaser, pick) {
  const localName = e.def?.name || 'The local';
  const chaserName = entryByTrain(chaser)?.def?.name || 'a faster train';
  const where = pick.kind === 'siding' ? `the ${pick.j.name}` : `the ${pick.j.branchLabel}`;
  const ridingLocal = player.riding && e.train.cars.includes(player.riding);
  const ridingChaser = (player.riding && chaser.cars.includes(player.riding)) ||
    (mode === 'drive' && activeEntry && activeEntry.train === chaser);
  if (ridingLocal) toast(`🚦 Pulling onto ${where} to let the ${chaserName} pass!`);
  else if (ridingChaser) toast(`🟢 ${localName} is taking ${where} — clear track ahead!`);
  else if (nearPlayer(pick.j.x, pick.j.z)) toast(`🚦 ${localName} pulls aside for the ${chaserName}.`);
}

let lamyJ = null;
function updateYielding(dt) {
  if (!lamyJ) lamyJ = junctions.find((j) => j.kind === 'siding' && j.siding.lamy) || null;
  for (const e of trains) {
    const train = e.train;
    // finish or abandon a throw already in progress
    if (e._yieldJ) {
      if (train.track !== tableWB) {
        setJunction(e._yieldJ, 'main', true); // we've diverted — drop the switch back to main behind us
        e._yieldJ = null; e._yieldT = 0;
      } else {
        e._yieldT = (e._yieldT || 0) + dt;
        if (e._yieldT > 12) { // never made it across (chaser gone, we stopped, …) — undo
          if (e._yieldJ.state === 'branch') setJunction(e._yieldJ, 'main', true);
          e._yieldJ = null; e._yieldT = 0;
        }
      }
    }
    if (e._yieldCooldown > 0) e._yieldCooldown -= dt;

    // Lamy: a train that calls there takes the siding to the platform (if it fits and the siding is empty)
    if (lamyJ && !e._yieldJ && !e.yardOrder && train.track === tableWB && e.controller instanceof NpcController && stopsAtLamy(e.def) && train.length <= lamyJ.siding.fit) {
      const en = lamyJ.entries.find((q) => q.table === tableWB), d = en ? wrap(en.s - train.sFront, tableWB.L) : Infinity;
      const busy = byTable.get(lamyJ.siding.table);
      if (d > 18 && d < 150 && !(busy && busy.length) && !trains.some((o) => o !== e && o._yieldJ === lamyJ)) {
        setJunction(lamyJ, 'branch', true); e._yieldJ = lamyJ; e._yieldT = 0;
        if (nearPlayer(lamyJ.x, lamyJ.z, 260)) toast(`🚉 ${e.def.name} is pulling into Lamy.`);
        continue;
      }
    }
    // only a cruising autopilot train on the main may decide to yield
    if (!(e.controller instanceof NpcController) || e.yardOrder) continue;
    if (train.track !== tableWB || e._yieldJ || e._yieldCooldown > 0) continue;
    if (e.controller.state === 'dwell' || train.v < 3) continue;

    // yield when a genuinely-faster train is closing in from behind
    const sameTrains = byTable.get(tableWB);
    if (!sameTrains || sameTrains.length < 2) continue;
    const chaser = fasterChaserBehind(train, sameTrains);
    if (!chaser) continue;

    const pick = yieldJunctionAhead(train, YIELD.maxJunctionAhead);
    if (!pick) continue;
    if (pick.dist > nextStopDistance(e) - 25) continue;     // don't aim past our next station stop
    // Pulling over only helps if the road ahead of us is open: in a queue the train
    // behind could not get past anyway. (Without this, a busy line threw every switch
    // it met and stuffed five trains into one siding.)
    if (traffic.nearestAhead(tableWB, train.sFront, train, true).gap < pick.dist + 260) continue;
    // one train per siding, and nobody else already heading for this switch
    if (pick.kind === 'siding') {
      const inSiding = byTable.get(pick.j.siding.table);
      if (inSiding && inSiding.length) continue;
    }
    if (trains.some((o) => o !== e && o._yieldJ === pick.j)) continue;

    setJunction(pick.j, 'branch', true);
    e._yieldJ = pick.j; e._yieldT = 0; e._yieldCooldown = YIELD.cooldown;
    announceYield(e, chaser, pick);
  }
}

// --- the roster -----------------------------------------------------------------------
let carVariant = 0;
const ROSTER = [
  {
    id: 'tcnm', name: 'TCNM Freight', desc: 'Your blue & yellow workhorse', color: '#f2c12e',
    make: () => [buildDiesel(), buildBoxcar(), buildGondola(), buildTankCar(), buildLogCar(), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 20 }, cruise: 15,
  },
  {
    id: 'vegasneon', name: 'Las Vegas Neon Limited', desc: 'The special Vegas train', color: '#ff4fd8',
    make: () => [buildVegasLoco(), buildVegasCoach(), buildVegasCoach(), buildVegasCoach()],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 26 }, cruise: 20,
  },
  {
    id: 'logtrain', name: 'Northwoods Logger', desc: 'Shay & loaded log cars', color: '#6e5236',
    make: () => [buildShay(), buildLogDisconnect(0), buildLogDisconnect(1), buildLogDisconnect(2), buildCaboose()],
    opts: { maxAccel: 0.4, maxBrake: 1.3, maxSpeed: 11 }, cruise: 9,
  },
  {
    id: 'snowflake', name: 'Snowflake Express', desc: 'Blue Pink Racing flyer to Snowridge', color: '#9fd8f0',
    make: () => [buildSnowExpress(), buildSkiCoach(), buildSkiCoach(), buildSkiCoach()],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 17,
  },
  {
    id: 'gulfbreeze', name: 'Gulf Breeze', desc: 'Open-air beach excursion', color: '#36b3a8',
    make: () => [buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1), buildCanopyCar(2)],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 15 }, cruise: 12,
  },
  {
    id: 'bluebonnet', name: 'Bluebonnet Limited', desc: 'Hill Country pride', color: '#3a5dae',
    make: () => [buildBluebonnet(), buildBluebonnetTender(), buildCoach(), buildSnackCar(), buildCoach(), buildObservation()],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 19 }, cruise: 16,
  },
  {
    id: 'rdc', name: 'RDC Railbus', desc: 'Drives AND carries you', color: '#c9cdd4',
    make: () => [buildRDC()],
    opts: { maxAccel: 0.8, maxBrake: 1.9, maxSpeed: 21 }, cruise: 18,
  },
  {
    id: 'heb', name: 'H-E-B Grocery Express', desc: 'Fresh groceries from the home store', color: '#d6261e',
    make: () => [buildHEBLoco(), buildHEBReefer(0), buildHEBReefer(1), buildHEBReefer(2), buildProduceCar(), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 19 }, cruise: 16,
  },
  {
    id: 'redfreight', name: 'Big Red Freight', desc: 'A rolling wall of red', color: '#c8281e',
    make: () => [buildRedFreightLoco(), buildBoxcar(0xb5261e), buildRedHopper(), buildGondola(), buildBoxcar(0x8f1d16), buildTankCar(), buildCaboose()],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 19 }, cruise: 15,
  },
  {
    id: 'texasnorthern', name: 'Texas Northern', desc: 'The black thoroughbred of Texas', color: '#26262b',
    make: () => [buildTNLoco(), buildTNCoalHopper(0), buildTNCoalHopper(1), buildTNGrainHopper(), buildTNBoxcar(), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 21 }, cruise: 18,
  },
  {
    id: 'bullet', name: 'Lone Star Bullet', desc: '🚄 Express service — board for a station-to-station ride!', color: '#1f5fd6',
    make: () => [buildBullet(), buildBulletCar(), buildBulletCar(), buildBulletTail()],
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 38 }, cruise: 32, mainOnly: true, bulletExpress: true,
  },
  {
    id: 'nbbullet', name: 'NB Bullet', desc: 'The streamlined Hudson — pure 1938 class', color: '#4e545c',
    make: () => [buildHudson(), buildHudsonTender(), buildHudsonCoach(), buildHudsonCoach(), buildHudsonCoach()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'grandprix', name: 'Grand Prix Express', desc: 'Race cars to the track!', color: '#d42a2a',
    make: () => [buildF1Loco(), buildF1Carrier(0), buildF1Carrier(1), buildF1Carrier(2)],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'racing team', name: 'racing team Switcher', desc: 'The red and white team engine — earn it at the TX Speedway fan zone', color: '#b8121c', locked: true,
    make: () => [buildScuderiaSwitcher(), buildF1Carrier(0), buildF1Carrier(1), buildBoxcar(0xb8121c), buildCaboose(0xb8121c)],
    opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'paddockexpress', name: 'Paddock Express', desc: 'The TCNM demonstration train in its racing black and red — earn it in the TX Speedway paddock', color: '#e10600', locked: true,
    make: () => [buildSpeedLead(PADDOCK_EXPRESS), buildSpeedCar(PADDOCK_EXPRESS), buildSpeedCar(PADDOCK_EXPRESS), buildSpeedTail(PADDOCK_EXPRESS)],
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 38 }, cruise: 32,
  },
  // 🕵 the Secret Agent job's special trains (agentjob.js): earned by finishing levels 2, 4 and 5
  {
    id: 'agent_shadowrunner', name: 'Shadow Runner', desc: 'The Shadow Key agency\'s night streamliner — earn it on Secret Agent level 2', color: '#16a6d8', locked: true,
    make: () => [buildFUnitIn({ body: 0x17191e, accent: 0x16a6d8, number: '42' }), buildCoachIn({ body: 0x1e2128, stripe: 0x16a6d8, roof: 0x111317 }), buildCoachIn({ body: 0x1e2128, stripe: 0x16a6d8, roof: 0x111317 }), buildCoachIn({ body: 0x1e2128, stripe: 0x16a6d8, roof: 0x111317, dome: true })],
    opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'agent_midnight', name: 'Midnight Express', desc: 'Black and gold high-speed set for top agents — earn it on Secret Agent level 4', color: '#d8b24a', locked: true,
    make: () => [buildSpeedLead(AGENT_MIDNIGHT), buildSpeedCar(AGENT_MIDNIGHT), buildSpeedCar(AGENT_MIDNIGHT), buildSpeedTail(AGENT_MIDNIGHT)],
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 38 }, cruise: 32,
  },
  {
    id: 'agent_shadowkey', name: 'Shadow Key Special', desc: 'The agency\'s own silver streamliner — earn it by beating Count Glitch on Secret Agent level 5', color: '#c9ced6', locked: true,
    make: () => [buildFUnitIn({ body: 0xc9ced6, accent: 0x15171c, number: '5' }), buildFUnitIn({ body: 0xc9ced6, accent: 0x15171c, number: '6' }), buildCoachIn({ body: 0xc9ced6, stripe: 0x15171c, roof: 0x8e949c }), buildCoachIn({ body: 0xc9ced6, stripe: 0x15171c, roof: 0x8e949c, dome: true }), buildCoachIn({ body: 0xc9ced6, stripe: 0x16a6d8, roof: 0x8e949c })],
    opts: { maxAccel: 0.8, maxBrake: 1.9, maxSpeed: 28 }, cruise: 24,
  },
  {
    id: 'crusher', name: 'Texas Crusher', desc: 'Monster trucks to the arena!', color: '#e8431f',
    make: () => [buildCrusherLoco(), buildMonsterFlat(0), buildMonsterFlat(1)],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'yellowjacket', name: 'The Yellowjacket', desc: 'Sunshine-yellow streamliner', color: '#f2b211',
    make: () => [buildYellowLoco(), buildYellowCoach(), buildYellowCoach(), buildYellowCoach()],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 23 }, cruise: 20,
  },
  {
    id: 'candy', name: 'Candy Express', desc: 'Sweetest train on the line', color: '#e03c31',
    make: () => [buildCandyLoco(), buildCandyCar(0), buildCandyCar(1), buildCandyCar(2), buildCandyCar(3)],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'army', name: 'Army Special', desc: 'Fort Sentinel convoy — tanks & missiles', color: '#5a6b3a',
    make: () => [buildArmyLoco(), buildTankFlat(0), buildTankFlat(1), buildMissileCar(), buildJetFlat(0), buildCaboose()],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 17 }, cruise: 14,
  },
  {
    id: 'cannonball', name: 'Cactus Cannonball', desc: 'Tourist steam train', color: '#37c46a',
    make: () => [buildSteamLoco(), buildTender(), buildCoach(), buildSnackCar(), buildCoach(), buildCoach()],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 14 }, cruise: 12.5,
  },
  {
    id: 'durango', name: 'Durango & Silverton', desc: 'Famous Colorado narrow gauge', color: '#f59f1b',
    make: () => [buildK36(), buildK36Tender(), buildDSCoach(), buildDSCoach(), buildDSSnackCar(), buildDSCoach(), buildDSOpenAir()],
    opts: { maxAccel: 0.5, maxBrake: 1.4, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'texasspecial', name: 'Texas Special', desc: 'Red & silver streamliner', color: '#d42a2a',
    make: () => [buildTexasSpecialLoco(), buildTexasSpecialCoach(), buildTexasSpecialCoach(), buildTexasSpecialCoach()],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 23 }, cruise: 21,
  },
  {
    id: 'daylight', name: 'Daylight Special', desc: 'SP orange & red streamliner — the famous Coast Daylight', color: '#f37021',
    make: () => [
      buildDaylightLoco(), buildDaylightTender(),
      buildDaylightCoach(), buildDaylightCoach(), buildDaylightCoach(), buildDaylightObs(),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 22 }, cruise: 18,
  },
  {
    id: 'runner', name: 'Desert Runner', desc: 'National Passenger-style Superliner', color: '#9fd8f0',
    make: () => [buildGenesis(), buildSuperliner('sleeper'), buildSuperliner('lounge'), buildSuperliner('coach')],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 23 }, cruise: 21,
  },
  {
    id: 'longsuper', name: 'Extra Long Superliner', desc: '2 engines and 10 Superliner cars', color: '#0a3161',
    make: () => [
      // made up the way the real long-distance trains are: sleepers at the front,
      // then the diner and the lounge, then the coaches
      buildGenesis(), buildGenesis(),
      buildSuperliner('sleeper'), buildSuperliner('sleeper'), buildSuperliner('sleeper'),
      buildSuperliner('diner'), buildSuperliner('lounge'),
      buildSuperliner('coach'), buildSuperliner('coach'), buildSuperliner('coach'), buildSuperliner('coach'), buildSuperliner('coach'),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.5, maxSpeed: 23 }, cruise: 20,
  },
  {
    id: 'charger', name: 'National Passenger Charger', desc: 'Siemens Charger and the new cars', color: '#041e42',
    make: () => [buildCharger(), buildAiroCar(), buildAiroCar(), buildAiroCar(), buildAiroCar()],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'eagle', name: 'Texas Eagle', desc: 'National Passenger sleeper — climb into a berth & nap!', color: '#12326b',
    make: () => [buildGenesis(), buildEagleSleeper(), buildSuperliner('diner'), buildSuperliner('lounge'), buildSuperliner('coach')],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 23 }, cruise: 20,
  },
  {
    id: 'chief', name: 'Santa Fe Super Chief', desc: 'The famous red Warbonnet', color: '#e23b3b',
    make: () => [buildWarbonnet(), buildStreamliner(), buildStreamliner(), buildChiefObservation()],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 23 }, cruise: 21,
  },
  {
    id: 'bigboy', name: 'Big Boy', desc: 'The biggest steam engine ever built', color: '#5a5a60',
    make: () => [buildBigBoy(), buildBigBoyTender(), buildBoxcar(), buildGondola(), buildBoxcar(0x5e6b4a), buildTankCar(), buildCaboose()],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 19 }, cruise: 15,
  },
  {
    id: 'bumblebee', name: 'Rio Grande Bumblebee', desc: 'Yellow & silver mountain diesel', color: '#f5c518',
    make: () => [buildBumblebee(), buildRPOCar(), buildStreamliner(), buildStreamliner()],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 21 }, cruise: 18,
  },
  {
    id: 'jupiter', name: 'Jupiter', desc: 'Golden Spike engine from 1869', color: '#d4af37',
    make: () => [buildJupiter(), buildJupiterTender(), buildOldCoach(), buildOldSnackCar(), buildOldCoach()],
    opts: { maxAccel: 0.4, maxBrake: 1.1, maxSpeed: 12 }, cruise: 10,
  },
  {
    id: 'sar33', name: 'South African Class 33-400', desc: 'Two Gulf Red diesels with yellow whiskers on a goods train', color: '#8e1b20',
    make: () => [buildClass33('33-401'), buildClass33('33-487'), buildBoxcar(0x6b3a2a), buildGondola(0x5a4636), buildTankCar(0x2a2c30), buildGondola(0x5a4636), buildBoxcar(0x7a4a32), buildCaboose(0x8e1b20)],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'longstack', name: 'Long Haul Stack Train', desc: 'Two new 12-wheel engines and twenty double-stack container cars', color: '#f2b417',
    make: () => [buildHeavyDiesel('2620'), buildHeavyDiesel('2707'), ...Array.from({ length: 20 }, (_, i) => buildWellCar((i * 3 + 1) % 10))],
    opts: { maxAccel: 0.45, maxBrake: 1.4, maxSpeed: 21 }, cruise: 17,
  },
  {
    id: 'pumpkin', name: 'Orange Stack Train', desc: 'Modern freight hauling containers', color: '#f07818',
    make: () => [buildPumpkin(), buildWellCar(0), buildWellCar(1), buildWellCar(2), buildWellCar(3)],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 21 }, cruise: 18,
  },
  {
    id: 'goldrush', name: 'Gold Rush Ore Train', desc: 'Little mine train full of gold', color: '#ffd700',
    make: () => [buildOreLoco(), buildOreHopper(0), buildOreHopper(1), buildOreHopper(2), buildOreHopper(3), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.4, maxSpeed: 13 }, cruise: 11,
  },
  {
    id: 'snowplow', name: 'Rotary Snowplow Special', desc: 'Clears the High Line in winter', color: '#c9d4dd',
    make: () => [buildPlow(), buildSteamLoco(), buildTender(), buildCaboose()],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 13 }, cruise: 11,
  },
  {
    id: 'goose', name: 'Galloping Goose', desc: 'Funny little Colorado railbus', color: '#c9cdd4',
    make: () => [buildGoose()],
    opts: { maxAccel: 0.9, maxBrake: 1.8, maxSpeed: 14 }, cruise: 13,
  },
  {
    id: 'tesla', name: 'Volt Motors Car Train', desc: 'Brand new cars from the factory', color: '#e82127',
    make: () => [buildElectricLoco(), buildAutorack(0), buildAutorack(1), buildAutorack(2), buildAutorack(3)],
    opts: { maxAccel: 0.9, maxBrake: 1.9, maxSpeed: 24 }, cruise: 21,
  },
  {
    id: 'carnival', name: 'Carnival Train', desc: 'The circus is coming to town!', color: '#ff6fb5',
    make: () => [buildCarnivalLoco(), buildCarnivalCar(0), buildCarnivalCar(1), buildCarnivalCar(2), buildCaboose()],
    opts: { maxAccel: 0.5, maxBrake: 1.3, maxSpeed: 14 }, cruise: 12,
  },
  {
    id: 'hadley', name: 'Victory Express', desc: '🎉 Hadley Ella Victory Park special — pink, gold & purple!', color: '#a855f7',
    locked: true,
    make: () => [
      buildCarnivalLoco(), buildCarnivalCar(0), buildCoach(0xff6fb5),
      buildCarnivalCar(1), buildCoach(0xa855f7), buildCaboose(),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.4, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'lego', name: 'Brick Blocks Train', desc: 'Studded brick diesel from the Brick Blocks Factory', color: '#c8102e', locked: true,
    make: () => buildLegoConsist(),
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'skitrain', name: 'Aspen Ski Express', desc: 'Vintage snow excursion to the slopes', color: '#dfe7ef',
    make: () => [buildSteamLoco(), buildTender(), buildOldCoach(), buildOldSnackCar(), buildOldCoach(), buildOldCoach()],
    opts: { maxAccel: 0.6, maxBrake: 1.7, maxSpeed: 16 }, cruise: 13,
  },
  {
    // 🚄 the NextGen Acela: bought in the 🚆 Train Store app (acelahall.js) and spawned at the Acela Display Hall near Austin,
    // never from a station pad (it stays locked in those menus)
    id: 'nextgenacela', name: 'NextGen Acela', desc: 'National Passenger\'s new high-speed set — spawn it at the Acela Display Hall', color: '#1f4f93', locked: true,
    make: () => buildAcelaSet(),
    opts: { maxAccel: 0.95, maxBrake: 2.2, maxSpeed: 44 }, cruise: 36,
  },
  {
    id: 'evergreen', name: 'Green Line Express', desc: 'Bright green freight — bought at the 🛒 Store', color: '#2e9e4f', locked: true,
    make: () => [buildGreenLoco(), buildBoxcar(0x2e9e4f), buildGreenHopper(), buildGondola(), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'farm', name: 'Lone Star Farm Train', desc: 'Cattle, grain, hay & milk from the farm', color: '#2f7d34',
    make: () => [buildFarmLoco(), buildStockCar(), buildStockCar(), buildGrainHopper(), buildHayFlat(0), buildMilkTank(), buildCaboose()],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'pink', name: 'Pink Princess Express', desc: 'Sparkly pink diesel + matching coaches — girl mode!', color: '#ff6fb5',
    make: () => [
      buildDiesel({ color: 0xff6fb5, accent: 0xffe0f0 }),
      buildCoach(0xff6fb5), buildCoach(0xff8fc8), buildCoach(0xff6fb5),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 21 }, cruise: 18,
  },
  {
    id: 'custom', name: 'My Custom Train', desc: 'Build it! Engine + cars + paint — 🎨 Build Train', color: '#3de0ff',
    make: () => makeCustomConsist(),
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 21 }, cruise: 17,
  },
  {
    id: 'hitech', name: 'Nova Maglev Express', desc: 'High-tech silver & cyan — the future of rail!', color: '#3de0ff',
    make: () => [
      buildHiTechLoco(), buildHiTechCar(), buildHiTechCar(), buildHiTechCar(),
    ],
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 28 }, cruise: 24,
  },
  // seasonal event trains — free to try during the festival; permanent after each mission
  // --- Christmas on the Rails (6): christmas.js. Four from the event's missions, two collected in the Christmas places ---
  { id: 'dasher', name: 'Dasher Express', desc: '🎄 The big one: a reindeer engine, presents, a tree and a sleigh', color: '#8a5a32', locked: true, eventId: 'christmas',
    make: () => xmasDasherConsist(), opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 26 }, cruise: 20 },
  { id: 'santacharger', name: 'Santa Charger', desc: '🎅 The Charger in Santa\'s suit, with a hat', color: '#c8102e', locked: true, eventId: 'christmas',
    make: () => xmasSantaConsist(), opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 26 }, cruise: 22 },
  { id: 'gingerbread', name: 'Gingerbread Limited', desc: '🍪 Collect it in the Gingerbread House, Houston', color: '#b5743c', locked: true, eventId: 'christmas',
    make: () => xmasGingerConsist(), opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 20 }, cruise: 15 },
  { id: 'northpole', name: 'North Pole Freight', desc: '🎁 Collect it in Santa\'s Workshop, Austin', color: '#14532d', locked: true, eventId: 'christmas',
    make: () => xmasPoleConsist(), opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 22 }, cruise: 16 },
  { id: 'yulehudson', name: 'Yuletide Hudson', desc: '🎄 A New York Central Hudson dressed for Christmas', color: '#14532d', locked: true, eventId: 'christmas',
    make: () => xmasHudsonConsist(), opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 26 }, cruise: 20 },
  // --- New Year's Rail (5): newyear.js. Red, silver and gold, from the easy freight up to the Golden Hudson ---
  { id: 'nyfreight', name: 'Countdown Freight', desc: '🎆 Red, silver and gold freight: the first New Year prize', color: '#c8102e', locked: true, eventId: 'newyear',
    make: () => nyFreightConsist(), opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 22 }, cruise: 16 },
  { id: 'nysparkler', name: 'Sparkler Charger', desc: '🎆 A silver Charger with a red nose and gold sparklers', color: '#c3c8cf', locked: true, eventId: 'newyear',
    make: () => nySparklerConsist(), opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 26 }, cruise: 22 },
  { id: 'nychief', name: 'Confetti Chief', desc: '🎆 A red and gold streamliner with silver coaches and a dome car', color: '#c8102e', locked: true, eventId: 'newyear',
    make: () => nyChiefConsist(), opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 26 }, cruise: 22 },
  { id: 'nybullet', name: 'Midnight Bullet', desc: '🎆 A silver high-speed set carrying the midnight ball', color: '#c3c8cf', locked: true, eventId: 'newyear',
    make: () => nyBulletConsist(), opts: { maxAccel: 1.0, maxBrake: 2.0, maxSpeed: 34 }, cruise: 28 },
  { id: 'nyhudson', name: 'Golden Hudson', desc: '🎆 The hardest prize: a New York Central Hudson in gold, red and silver', color: '#c9962b', locked: true, eventId: 'newyear',
    make: () => nyHudsonConsist(), opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 27 }, cruise: 21 },
  { id: 'jingleshunter', name: 'Jingle Shunter', desc: '🔔 The little red shunter and its presents', color: '#c8102e', locked: true, eventId: 'christmas',
    make: () => xmasShunterConsist(), opts: { maxAccel: 0.7, maxBrake: 1.8, maxSpeed: 14 }, cruise: 10 },
  // --- Nova Futures Festival (10) ---
  {
    id: 'quantum', name: 'Quantum Express', desc: '🚀 Futures #1 — neon high-tech set', color: '#a855f7',
    locked: true, eventId: 'future',
    make: () => [buildHiTechLoco(), buildHiTechCar(), buildHiTechCar(), buildHiTechCar(), buildHiTechTail()],
    opts: { maxAccel: 1.15, maxBrake: 2.3, maxSpeed: 30 }, cruise: 26,
  },
  {
    id: 'photon', name: 'Photon Flyer', desc: '🚀 Futures #2 — electric light beam', color: '#60a5fa',
    locked: true, eventId: 'future',
    make: () => [buildElectricLoco(), buildHiTechCar(), buildHiTechCar(), buildHiTechCar()],
    opts: { maxAccel: 1.2, maxBrake: 2.2, maxSpeed: 28 }, cruise: 24,
  },
  {
    id: 'neonrail', name: 'Neon Nightliner', desc: '🚀 Futures #3 — purple night run', color: '#c084fc',
    locked: true, eventId: 'future',
    make: () => [buildHiTechLoco(), buildHiTechCar(), buildStreamliner(), buildHiTechCar()],
    opts: { maxAccel: 1.1, maxBrake: 2.1, maxSpeed: 27 }, cruise: 23,
  },
  {
    id: 'creditx', name: 'Credit Express', desc: '🚀 Futures #4 — gold-stripe money train', color: '#f2c12e',
    locked: true, eventId: 'future',
    make: () => [buildElectricLoco(), buildCoach(0xf2c12e), buildCoach(0x1a2230), buildCaboose()],
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'capsule', name: 'Cargo Capsule', desc: '🚀 Futures #5 — freight from tomorrow', color: '#64748b',
    locked: true, eventId: 'future',
    make: () => [buildPumpkin(), buildWellCar(0), buildWellCar(1), buildTankCar(), buildCaboose()],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'warprail', name: 'Warp Rail', desc: '🚀 Futures #6 — Lone Star bullet set', color: '#1f5fd6',
    locked: true, eventId: 'future',
    make: () => [buildBullet(), buildBulletCar(), buildBulletCar(), buildBulletCar()],
    opts: { maxAccel: 1.3, maxBrake: 2.4, maxSpeed: 32 }, cruise: 28,
  },
  {
    id: 'junctionh', name: 'Junction Hopper', desc: '🚀 Futures #7 — short yard switcher set', color: '#94a3b8',
    locked: true, eventId: 'future',
    make: () => [buildOreLoco(), buildHiTechCar(), buildCaboose()],
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 16 }, cruise: 12,
  },
  {
    id: 'summitstar', name: 'Summit Star', desc: '🚀 Futures #8 — mountain maglev', color: '#38bdf8',
    locked: true, eventId: 'future',
    make: () => [buildHiTechLoco(), buildHiTechCar(), buildObservation(), buildHiTechCar()],
    opts: { maxAccel: 1.05, maxBrake: 2.2, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'orbital', name: 'Orbital Limited', desc: '🚀 Futures #9 — long silver flyer', color: '#a5b4fc',
    locked: true, eventId: 'future',
    make: () => [
      buildHiTechLoco(), buildHiTechCar(), buildHiTechCar(),
      buildHiTechCar(), buildHiTechCar(), buildHiTechCar(),
    ],
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 29 }, cruise: 25,
  },
  {
    id: 'apexmag', name: 'Apex Maglev', desc: '🚀 Futures #10 — grand prize double power', color: '#e879f9',
    locked: true, eventId: 'future',
    make: () => [
      buildHiTechLoco(), buildHiTechLoco(),
      buildHiTechCar(), buildHiTechCar(), buildHiTechCar(), buildHiTechCar(),
    ],
    opts: { maxAccel: 1.35, maxBrake: 2.5, maxSpeed: 34 }, cruise: 30,
  },
  {
    id: 'pulsar', name: 'Pulsar Local', desc: '🚀 Futures #11 — short neon hop', color: '#818cf8',
    locked: true, eventId: 'future',
    make: () => [buildElectricLoco(), buildHiTechCar(), buildCaboose()],
    opts: { maxAccel: 1.0, maxBrake: 2.0, maxSpeed: 22 }, cruise: 18,
  },
  {
    id: 'cometracer', name: 'Comet Racer', desc: '🚀 Futures #12 — hyper bullet pair', color: '#22d3ee',
    locked: true, eventId: 'future',
    make: () => [buildBullet(), buildBullet(), buildBulletCar(), buildBulletCar()],
    opts: { maxAccel: 1.4, maxBrake: 2.5, maxSpeed: 36 }, cruise: 30,
  },
  {
    id: 'novaflag', name: 'Nova Flagship', desc: '🚀 Futures #15 — ultimate mega set', color: '#c026d3',
    locked: true, eventId: 'future',
    make: () => [
      buildHiTechLoco(), buildHiTechLoco(),
      buildHiTechCar(), buildHiTechCar(), buildHiTechCar(),
      buildHiTechCar(), buildHiTechCar(), buildHiTechCar(),
    ],
    opts: { maxAccel: 1.4, maxBrake: 2.6, maxSpeed: 36 }, cruise: 32,
  },
  // --- Summer Splash (10+) ---
  {
    id: 'splash', name: 'Splash Express', desc: '☀️ Splash #1 — beachy center-cab fun', color: '#36b3a8',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1), buildCoach(0x36b3a8), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 18 }, cruise: 15,
  },
  {
    id: 'suntide', name: 'Sun Tide Local', desc: '☀️ Splash #2 — sunny short haul', color: '#f2b211',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildCoach(0xf2b211), buildCanopyCar(2), buildCaboose()],
    opts: { maxAccel: 0.75, maxBrake: 1.6, maxSpeed: 17 }, cruise: 14,
  },
  {
    id: 'canopyrun', name: 'Canopy Runner', desc: '☀️ Splash #3 — open-air all the way', color: '#5ee0d0',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1), buildCanopyCar(2), buildCanopyCar(3)],
    opts: { maxAccel: 0.7, maxBrake: 1.5, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'boardwalk', name: 'Boardwalk Flyer', desc: '☀️ Splash #4 — pier-side colors', color: '#ff8c42',
    locked: true, eventId: 'summer',
    make: () => [buildYellowLoco(), buildCanopyCar(0), buildYellowCoach(), buildCaboose()],
    opts: { maxAccel: 0.8, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'icecream', name: 'Ice Cream Special', desc: '☀️ Splash #5 — sweet reefers', color: '#f9a8d4',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildReefer(0), buildReefer(1), buildReefer(2), buildCaboose()],
    opts: { maxAccel: 0.65, maxBrake: 1.5, maxSpeed: 15 }, cruise: 12,
  },
  {
    id: 'wavefront', name: 'Wavefront Express', desc: '☀️ Splash #6 — long beach liner', color: '#2dd4bf',
    locked: true, eventId: 'summer',
    make: () => [
      buildGulfBreeze(), buildCanopyCar(0), buildCoach(0x36b3a8),
      buildCoach(0x2dd4bf), buildCanopyCar(1), buildCaboose(),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 19 }, cruise: 15,
  },
  {
    id: 'harborhop', name: 'Harbor Hopper', desc: '☀️ Splash #7 — tiny dock switcher', color: '#0d9488',
    locked: true, eventId: 'summer',
    make: () => [buildOreLoco(), buildCanopyCar(0), buildCaboose()],
    opts: { maxAccel: 0.85, maxBrake: 1.8, maxSpeed: 14 }, cruise: 11,
  },
  {
    id: 'gulfglider', name: 'Gulf Glider', desc: '☀️ Splash #8 — coast observation', color: '#67e8f9',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildObservation(), buildCanopyCar(0), buildCoach(0x36b3a8)],
    opts: { maxAccel: 0.8, maxBrake: 1.7, maxSpeed: 18 }, cruise: 15,
  },
  {
    id: 'palmliner', name: 'Palm Liner', desc: '☀️ Splash #9 — luxury beach set', color: '#14b8a6',
    locked: true, eventId: 'summer',
    make: () => [
      buildGulfBreeze(), buildSuperliner(), buildCanopyCar(0),
      buildSuperliner(), buildCaboose(),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 17 }, cruise: 14,
  },
  {
    id: 'solstice', name: 'Solstice Limited', desc: '☀️ Splash #10 — grand prize sun set', color: '#facc15',
    locked: true, eventId: 'summer',
    make: () => [
      buildGulfBreeze(), buildGulfBreeze(),
      buildCanopyCar(0), buildCanopyCar(1), buildCoach(0xf2c12e), buildCaboose(),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.8, maxSpeed: 20 }, cruise: 17,
  },
  {
    id: 'tiki', name: 'Tiki Shuttle', desc: '☀️ Splash #11 — short beach hop', color: '#fb923c',
    locked: true, eventId: 'summer',
    make: () => [buildGulfBreeze(), buildCanopyCar(0), buildCaboose()],
    opts: { maxAccel: 0.75, maxBrake: 1.6, maxSpeed: 15 }, cruise: 12,
  },
  {
    id: 'surfline', name: 'Surf Line Express', desc: '☀️ Splash #12 — long coastal run', color: '#06b6d4',
    locked: true, eventId: 'summer',
    make: () => [
      buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1),
      buildCoach(0x36b3a8), buildObservation(), buildCaboose(),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.7, maxSpeed: 19 }, cruise: 16,
  },
  {
    id: 'sunsetlim', name: 'Sunset Limited', desc: '☀️ Splash #15 — grand sunset set', color: '#f97316',
    locked: true, eventId: 'summer',
    make: () => [
      buildGulfBreeze(), buildGulfBreeze(),
      buildCanopyCar(0), buildCoach(0xff8c42), buildCoach(0xf2c12e),
      buildCanopyCar(1), buildCaboose(),
    ],
    opts: { maxAccel: 0.9, maxBrake: 1.8, maxSpeed: 21 }, cruise: 18,
  },
  // --- Stars & Stripes Week (10+) ---
  {
    id: 'liberty', name: 'Liberty Special', desc: '🇺🇸 Stripes #1 — America 250 parade', color: '#b22234',
    locked: true, eventId: 'july4',
    make: () => buildAmerica250Consist(),
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'eagleflag', name: 'Eagle Flag Express', desc: '🇺🇸 Stripes #2 — warbonnet red', color: '#c8102e',
    locked: true, eventId: 'july4',
    make: () => [buildWarbonnet(), buildStreamliner(), buildStreamliner(), buildChiefObservation()],
    opts: { maxAccel: 0.85, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  {
    id: 'parade', name: 'Parade Local', desc: '🇺🇸 Stripes #3 — short town hop', color: '#3c3b6e',
    locked: true, eventId: 'july4',
    make: () => [buildTexasSpecialLoco(), buildTexasSpecialCoach(), buildCaboose()],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'firework', name: 'Fireworks Flyer', desc: '🇺🇸 Stripes #4 — carnival sparkle', color: '#ff6fb5',
    locked: true, eventId: 'july4',
    make: () => [buildCarnivalLoco(), buildCarnivalCar(0), buildCarnivalCar(1), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'mailrun', name: 'Freedom Mail Run', desc: '🇺🇸 Stripes #5 — RPO + varnish', color: '#2e5d3e',
    locked: true, eventId: 'july4',
    make: () => [buildGenesis(), buildRPOCar(), buildSuperliner(), buildCaboose()],
    opts: { maxAccel: 0.8, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'patrail', name: 'Patriot Rail', desc: '🇺🇸 Stripes #6 — long parade consist', color: '#b22234',
    locked: true, eventId: 'july4',
    make: () => [
      buildWarbonnet(), buildStreamliner(), buildTexasSpecialCoach(),
      buildStreamliner(), buildChiefObservation(),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  {
    id: 'banderaflag', name: 'Bandera Banner', desc: '🇺🇸 Stripes #7 — home-yard flag set', color: '#d4af37',
    locked: true, eventId: 'july4',
    make: () => [buildJupiter(), buildJupiterTender(), buildOldCoach(), buildCaboose()],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 14 }, cruise: 11,
  },
  {
    id: 'summitred', name: 'Summit Red-White-Blue', desc: '🇺🇸 Stripes #8 — mountain parade', color: '#3c3b6e',
    locked: true, eventId: 'july4',
    make: () => [buildBluebonnet(), buildBluebonnetTender(), buildCoach(0xb22234), buildObservation()],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 18 }, cruise: 15,
  },
  {
    id: 'starliner', name: 'Star Liner', desc: '🇺🇸 Stripes #9 — daylight stars', color: '#f37021',
    locked: true, eventId: 'july4',
    make: () => [
      buildDaylightLoco(), buildDaylightTender(),
      buildDaylightCoach(), buildDaylightCoach(), buildDaylightObs(),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  {
    id: 'grandold', name: 'Grand Old Limited', desc: '🇺🇸 Stripes #10 — grand prize double F', color: '#b22234',
    locked: true, eventId: 'july4',
    make: () => [
      buildWarbonnet(), buildWarbonnet(),
      buildStreamliner(), buildStreamliner(), buildChiefObservation(),
    ],
    opts: { maxAccel: 0.9, maxBrake: 1.9, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'sparklocal', name: 'Sparkler Local', desc: '🇺🇸 Stripes #11 — short parade hop', color: '#fbbf24',
    locked: true, eventId: 'july4',
    make: () => [buildTexasSpecialLoco(), buildTexasSpecialCoach(), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 16 }, cruise: 13,
  },
  {
    id: 'rocketrail', name: 'Rocket Rail', desc: '🇺🇸 Stripes #12 — fireworks freight', color: '#ef4444',
    locked: true, eventId: 'july4',
    make: () => [buildCarnivalLoco(), buildCarnivalCar(0), buildCarnivalCar(1), buildBoxcar(0xb22234), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 17 }, cruise: 14,
  },
  {
    id: 'freedomx', name: 'Freedom Express', desc: '🇺🇸 Stripes #15 — ultimate parade set', color: '#1d4ed8',
    locked: true, eventId: 'july4',
    make: () => [
      buildWarbonnet(), buildWarbonnet(),
      buildStreamliner(), buildTexasSpecialCoach(), buildStreamliner(),
      buildChiefObservation(),
    ],
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 25 }, cruise: 21,
  },
  // --- Crafter's Festival / Block World (15) ---
  {
    id: 'dirtlocal', name: 'Dirt Local', desc: '⛏ Crafter #1 — blocky brown hop', color: '#8b5a2b',
    locked: true, eventId: 'minecraft',
    make: () => [buildOreLoco(), buildBoxcar(0x8b5a2b), buildCaboose()],
    opts: { maxAccel: 0.6, maxBrake: 1.5, maxSpeed: 14 }, cruise: 11,
  },
  {
    id: 'cobblehop', name: 'Cobble Hopper', desc: '⛏ Crafter #2 — stone hoppers', color: '#7a8088',
    locked: true, eventId: 'minecraft',
    make: () => [buildOreLoco(), buildOreHopper(0), buildOreHopper(1), buildCaboose()],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 14 }, cruise: 11,
  },
  {
    id: 'woodcart', name: 'Woodcart Express', desc: '⛏ Crafter #3 — log cars', color: '#6e5236',
    locked: true, eventId: 'minecraft',
    make: () => [buildShay(), buildLogDisconnect(0), buildLogDisconnect(1), buildCaboose()],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 12 }, cruise: 10,
  },
  {
    id: 'railcraft', name: 'Railcraft Special', desc: '⛏ Crafter #5 — crafty freight', color: '#5a6b3a',
    locked: true, eventId: 'minecraft',
    make: () => [buildPumpkin(), buildBoxcar(0x2ecc71), buildGondola(), buildCaboose()],
    opts: { maxAccel: 0.65, maxBrake: 1.6, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'redstone', name: 'Redstone Runner', desc: '⛏ Crafter #6 — redstone red set', color: '#c0392b',
    locked: true, eventId: 'minecraft',
    make: () => [buildRedFreightLoco(), buildBoxcar(0xc0392b), buildRedHopper(), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 19 }, cruise: 15,
  },
  {
    id: 'creeper', name: 'Creeper Freight', desc: '⛏ Crafter #7 — green & black sneaky set', color: '#2ecc71',
    locked: true, eventId: 'minecraft',
    make: () => [buildGreenLoco(), buildBoxcar(0x1a1a1c), buildGreenHopper(), buildCaboose()],
    opts: { maxAccel: 0.65, maxBrake: 1.6, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'nether', name: 'Nether Express', desc: '⛏ Crafter #9 — dark red nether run', color: '#6b1a1a',
    locked: true, eventId: 'minecraft',
    make: () => [buildCrusherLoco(), buildBoxcar(0x4a1010), buildGondola(), buildCaboose()],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 18 }, cruise: 14,
  },
  {
    id: 'enderman', name: 'Enderman Limited', desc: '⛏ Crafter #10 — tall purple mystery', color: '#4a0080',
    locked: true, eventId: 'minecraft',
    make: () => [buildElectricLoco(), buildCoach(0x2a1040), buildCoach(0x1a0a28), buildCaboose()],
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'diamondrail', name: 'Diamond Rail', desc: '⛏ Crafter #12 — cyan diamond set', color: '#3de0ff',
    locked: true, eventId: 'minecraft',
    make: () => [buildHiTechLoco(), buildHiTechCar(), buildHiTechCar(), buildCaboose()],
    opts: { maxAccel: 1.15, maxBrake: 2.2, maxSpeed: 28 }, cruise: 24,
  },
  {
    id: 'minesubway', name: 'Mining Subway', desc: '⛏ Crafter #15 — GREEN ultimate mining subway!', color: '#2ecc71',
    locked: true, eventId: 'minecraft',
    make: () => buildMineSubwayConsist(),
    opts: { maxAccel: 1.0, maxBrake: 2.2, maxSpeed: 26 }, cruise: 22,
  },
  // --- brand-new train kinds (stock8.js) ---
  // --- the great named expresses (luxury.js) ---
  ...LUXURY_ROSTER,
  ...NEW_TRAIN_ROSTER,
  // --- New York specials (only on the NY spawn pad) ---
  ...NY_SPECIAL_ROSTER,
  // --- the mission board's special trains (missiontrains.js), won from goals in the 🎯 Missions app ---
  ...MISSION_ROSTER,
];

// Festival trains that aren't already hand-built get a real consist so the
// new events can actually be driven.
{
  const have = new Set(ROSTER.map((d) => d.id));
  const styles = {
    cota: () => [buildF1Loco(), buildF1Carrier(0), buildF1Carrier(1), buildF1Carrier(2)],
    thanksgiving: () => [buildSteamLoco(), buildTender(), buildCoach(0xc4682a), buildCoach(0x8a3a1a), buildCaboose()],
    christmas: () => [buildCandyLoco(), buildCandyCar(0), buildCandyCar(1), buildCoach(0xb22234), buildCaboose()],
    rodeo: () => [buildSteamLoco(), buildTender(), buildOldCoach(), buildStockCar(), buildCaboose()],
    fiesta: () => [buildCarnivalLoco(), buildCarnivalCar(0), buildCarnivalCar(1), buildCaboose()],
    bluebonnet: () => [buildBluebonnet(), buildBluebonnetTender(), buildCoach(0x3a5dae), buildCoach(0x6a4ea0)],
    valentine: () => [buildDiesel({ color: 0xff6fb5, accent: 0xffe0f0 }), buildCoach(0xff6fb5), buildCoach(0xff8ac4), buildCaboose()],
    statefair: () => [buildDiesel(), buildBoxcar(0xc9a23f), buildGondola(), buildReefer(), buildCaboose()],
    easter: () => [buildDiesel({ color: 0xf2e08a, accent: 0xffb7d5 }), buildCoach(0xf7d0e4), buildCoach(0xc9e8a8), buildCaboose()],
    newyear: () => [buildElectricLoco(), buildHiTechCar(), buildHiTechCar(), buildCaboose()],
    bake: buildGoldCastleConsist,
  };
  const trainMakes = {
    castleline: buildGoldCastleConsist,
    bakebigboy: buildBakeryBigBoy,
    flourlocal: buildFlourLocal,
    ovenx: buildOvenExpress,
    bunlocal: buildBunLocal,
  };
  const fallback = [
    () => [buildDiesel(), buildCoach(0x1d3f8f), buildCoach(0x2a4a7a), buildCaboose()],
    () => [buildGenesis(), buildSuperliner(), buildSuperliner()],
    () => [buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1), buildCaboose()],
    () => [buildWarbonnet(), buildStreamliner(), buildChiefObservation()],
    () => [buildOreLoco(), buildOreHopper(0), buildOreHopper(1), buildCaboose()],
  ];
  const swatches = ['#dc0000', '#c4682a', '#1d3f8f', '#c9a23f', '#ff6fb5', '#3a5dae', '#2ecc71', '#f2c12e'];
  let n = 0;
  for (const ev of SEASONAL_EVENTS) {
    const make = styles[ev.id] || fallback[n % fallback.length];
    for (const m of ev.missions) {
      if (!m.trainId || have.has(m.trainId)) continue;
      have.add(m.trainId);
      ROSTER.push({
        id: m.trainId,
        name: m.trainName || m.trainId,
        desc: `${ev.emoji} ${ev.name}`,
        color: m.trainId === 'castleline' ? '#e8b923'
          : m.trainId === 'bakebigboy' ? '#5a5a60'
          : m.trainId === 'flourlocal' ? '#f3e2c4'
          : m.trainId === 'ovenx' ? '#c45a32'
          : m.trainId === 'bunlocal' ? '#e8b45a'
          : swatches[n % swatches.length],
        locked: true,
        eventId: ev.id,
        make: trainMakes[m.trainId] || make,
        opts: {
          maxAccel: m.trainId === 'bakebigboy' ? 0.5 : 0.7,
          maxBrake: m.trainId === 'bakebigboy' ? 1.5 : 1.8,
          maxSpeed: m.trainId === 'bakebigboy' ? 19 : (ev.id === 'cota' ? 28 : ev.id === 'bake' ? 24 : 22),
        },
        cruise: m.trainId === 'bakebigboy' ? 15 : (ev.id === 'cota' ? 24 : ev.id === 'bake' ? 20 : 16),
      });
    }
    n++;
  }
}

for (const t of BRASS_CATALOG) {
  if (ROSTER.some((d) => d.id === t.id)) continue;
  ROSTER.push({
    id: t.id,
    name: t.name,
    desc: `🍞 ${t.desc}`,
    color: t.color,
    locked: true,
    make: t.make,
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: t.cruise + 4 },
    cruise: t.cruise,
  });
}

const ENGINES = [
  { id: 'e-tcnm', name: 'TCNM Diesel', desc: 'Blue & yellow GP', color: '#1d3f8f', make: () => [buildDiesel()] },
  { id: 'e-pink', name: 'Pink Diesel', desc: 'Girl-mode pink road switcher', color: '#ff6fb5', make: () => [buildDiesel({ color: 0xff6fb5, accent: 0xffe0f0 })] },
  { id: 'e-custom', name: 'My Custom Engine', desc: 'Engine from your Build Train setup', color: '#3de0ff',
    make: () => {
      const p = loadTrainPaint();
      return buildPaintedEngine(p.engineId, paintNum(p.body, 0x1d3f8f), paintNum(p.accent, 0xf2c12e));
    } },
  { id: 'e-hitech', name: 'Nova Maglev Engine', desc: 'High-tech power car', color: '#3de0ff', make: () => [buildHiTechLoco()] },
  { id: 'e-steam', name: 'Steam 2-8-2', desc: 'With its tender', color: '#1e5631', make: () => [buildSteamLoco(), buildTender()] },
  { id: 'e-k36', name: 'D&S K-36', desc: 'With its tender', color: '#2b2b2e', make: () => [buildK36(), buildK36Tender()] },
  { id: 'e-cookie', name: 'Cookie Steamer', desc: 'Chocolate-chip 2-8-2 + tender', color: '#d8a15a', make: () => [buildCookieLoco(), buildCookieTender()] },
  { id: 'e-bigboy', name: 'Big Boy', desc: 'The monster + tender', color: '#5a5a60', make: () => [buildBigBoy(), buildBigBoyTender()] },
  { id: 'e-genesis', name: 'Genesis', desc: 'National Passenger-style', color: '#9fd8f0', make: () => [buildGenesis()] },
  { id: 'e-charger', name: 'Siemens Charger', desc: 'New National Passenger engine', color: '#041e42', make: () => [buildCharger()] },
  { id: 'e-warbonnet', name: 'Warbonnet F-unit', desc: 'Santa Fe red', color: '#c8102e', make: () => [buildWarbonnet()] },
  { id: 'e-texasf', name: 'Texas Special F-unit', desc: 'Red & silver', color: '#d42a2a', make: () => [buildTexasSpecialLoco()] },
  { id: 'e-daylight', name: 'Daylight GS-4', desc: 'Orange streamliner steam + tender', color: '#f37021', make: () => [buildDaylightLoco(), buildDaylightTender()] },
  { id: 'e-bumblebee', name: 'Bumblebee F-unit', desc: 'Rio Grande yellow', color: '#f5c518', make: () => [buildBumblebee()] },
  { id: 'e-pumpkin', name: 'Orange Wide-Cab', desc: 'Modern freight power', color: '#f07818', make: () => [buildPumpkin()] },
  { id: 'e-sar33', name: 'SA Class 33-400', desc: 'South African Gulf Red diesel', color: '#8e1b20', make: () => [buildClass33()] },
  { id: 'e-heavy', name: 'New 12-Wheel Diesel', desc: 'Yellow and grey heavy hauler', color: '#f2b417', make: () => [buildHeavyDiesel()] },
  { id: 'e-electric', name: 'Electric Loco', desc: 'Sleek & futuristic', color: '#e82127', make: () => [buildElectricLoco()] },
  { id: 'e-ore', name: 'Mine Switcher', desc: 'Tiny but mighty', color: '#7a5c3a', make: () => [buildOreLoco()] },
  { id: 'e-carnival', name: 'Carnival Engine', desc: 'Cherry red showman', color: '#ff6fb5', make: () => [buildCarnivalLoco()] },
  { id: 'e-lego', name: 'Brick Blocks Diesel', desc: 'Brick red road switcher', color: '#c8102e', make: () => [buildLegoLoco()] },
  { id: 'e-goose', name: 'Galloping Goose', desc: 'Drives itself around', color: '#c9cdd4', make: () => [buildGoose()] },
  { id: 'e-jupiter', name: 'Jupiter 4-4-0', desc: 'With its wood tender', color: '#d4af37', make: () => [buildJupiter(), buildJupiterTender()] },
  { id: 'e-shay', name: 'Shay Logger', desc: 'Geared mountain goat', color: '#6e5236', make: () => [buildShay()] },
  { id: 'e-snow', name: 'Snowflake Express', desc: 'Blue Pink Racing plow nose', color: '#9fd8f0', make: () => [buildSnowExpress()] },
  { id: 'e-gulf', name: 'Gulf Breeze', desc: 'Beachy center-cab', color: '#36b3a8', make: () => [buildGulfBreeze()] },
  { id: 'e-bluebonnet', name: 'Bluebonnet 4-6-2', desc: 'With its tender', color: '#3a5dae', make: () => [buildBluebonnet(), buildBluebonnetTender()] },
  { id: 'e-rdc', name: 'RDC Railbus', desc: 'One-car wonder', color: '#c9cdd4', make: () => [buildRDC()] },
  { id: 'e-bullet', name: 'Lone Star Bullet', desc: 'Main line only!', color: '#1f5fd6', make: () => [buildBullet()] },
  { id: 'e-hudson', name: 'NB Bullet Hudson', desc: 'With its tender', color: '#4e545c', make: () => [buildHudson(), buildHudsonTender()] },
  { id: 'e-heb', name: 'H-E-B Diesel', desc: 'Hometown grocery red', color: '#d6261e', make: () => [buildHEBLoco()] },
  { id: 'e-redfreight', name: 'Red Freight SD', desc: 'Big red road power', color: '#c8281e', make: () => [buildRedFreightLoco()] },
  { id: 'e-tn', name: 'Texas Northern SD70', desc: 'The black thoroughbred', color: '#26262b', make: () => [buildTNLoco()] },
  { id: 'e-f1', name: 'Grand Prix Loco', desc: 'Racing livery + spoiler', color: '#d42a2a', make: () => [buildF1Loco()] },
  { id: 'e-crusher', name: 'Texas Crusher Loco', desc: 'Flames + monster nudge bar', color: '#e8431f', make: () => [buildCrusherLoco()] },
  { id: 'e-yellow', name: 'Yellowjacket E-unit', desc: 'Armour yellow classic', color: '#f2b211', make: () => [buildYellowLoco()] },
  { id: 'e-candy', name: 'Candy Loco', desc: 'Giant candy on the nose', color: '#e03c31', make: () => [buildCandyLoco()] },
  { id: 'e-army', name: 'Army Switcher', desc: 'Olive drab + camo', color: '#5a6b3a', make: () => [buildArmyLoco()] },
];

const CARS = [
  { id: 'c-boxcar', name: 'Boxcar', color: '#7a3b2e', make: () => buildBoxcar() },
  { id: 'c-gondola', name: 'Coal Gondola', color: '#3f3f44', make: () => buildGondola() },
  { id: 'c-tank', name: 'Tank Car', color: '#26262a', make: () => buildTankCar() },
  { id: 'c-logs', name: 'Log Car', color: '#6b4a2c', make: () => buildLogCar() },
  { id: 'c-caboose', name: 'Caboose', color: '#a3322a', make: () => buildCaboose() },
  { id: 'c-coach', name: 'Green Coach', color: '#1e5631', make: () => buildCoach() },
  { id: 'c-pinkcoach', name: 'Pink Coach', color: '#ff6fb5', make: () => buildCoach(0xff6fb5) },
  { id: 'c-customcoach', name: 'My Custom Coach', color: '#3de0ff',
    make: () => buildCoach(paintNum(loadTrainPaint().coach, 0x1e5631)) },
  { id: 'c-hitech', name: 'Nova Maglev Car', color: '#3de0ff', make: () => buildHiTechCar() },
  { id: 'c-superliner', name: 'Superliner Coach', color: '#c9cdd4', make: () => buildSuperliner('coach') },
  { id: 'c-superliner-sleeper', name: 'Superliner Sleeper', color: '#12336b', make: () => buildSuperliner('sleeper') },
  { id: 'c-superliner-diner', name: 'Superliner Diner', color: '#c8102e', make: () => buildSuperliner('diner') },
  { id: 'c-superliner-lounge', name: 'Sightseer Lounge', color: '#8fd3f4', make: () => buildSuperliner('lounge') },
  { id: 'c-airo', name: 'Airo Car', color: '#041e42', make: () => buildAiroCar() },
  { id: 'c-streamliner', name: 'Streamliner Coach', color: '#b8bcc4', make: () => buildStreamliner() },
  { id: 'c-obs', name: 'Super Chief Tail Car', color: '#c9cdd4', make: () => buildChiefObservation() },
  { id: 'c-oldcoach', name: 'Old West Coach', color: '#c9a23f', make: () => buildOldCoach() },
  { id: 'c-dscoach', name: 'D&S Orange Coach', color: '#f59f1b', make: () => buildDSCoach() },
  { id: 'c-tscoach', name: 'Texas Special Coach', color: '#d42a2a', make: () => buildTexasSpecialCoach() },
  { id: 'c-dlcoach', name: 'Daylight Coach', color: '#f37021', make: () => buildDaylightCoach() },
  { id: 'c-dlobs', name: 'Daylight Observation', color: '#f37021', make: () => buildDaylightObs() },
  { id: 'c-rpo', name: 'Mail Car', color: '#2e5d3e', make: () => buildRPOCar() },
  { id: 'c-well', name: 'Container Stack', color: '#2d6dbb', make: () => buildWellCar(carVariant++) },
  { id: 'c-orehopper', name: 'Gold Ore Hopper', color: '#ffd700', make: () => buildOreHopper(carVariant++) },
  { id: 'c-autorack', name: 'Volt Motors Auto Carrier', color: '#e82127', make: () => buildAutorack(carVariant++) },
  { id: 'c-carnival', name: 'Carnival Car', color: '#ff6fb5', make: () => buildCarnivalCar(carVariant++) },
  { id: 'c-legobrick', name: 'Brick Blocks Brick Car', color: '#c8102e', make: () => buildLegoBrickCar(carVariant++) },
  { id: 'c-legocoach', name: 'Brick Blocks Coach', color: '#f2c12e', make: () => buildLegoCoach(carVariant++) },
  { id: 'c-legocaboose', name: 'Brick Blocks Caboose', color: '#c8102e', make: () => buildLegoCaboose() },
  { id: 'c-plow', name: 'Rotary Snowplow', color: '#c9d4dd', make: () => buildPlow() },
  { id: 'c-logload', name: 'Loaded Log Car', color: '#6e5236', make: () => buildLogDisconnect(carVariant++) },
  { id: 'c-skicoach', name: 'Ski Coach', color: '#9fd8f0', make: () => buildSkiCoach() },
  { id: 'c-canopy', name: 'Open-Air Canopy Car', color: '#36b3a8', make: () => buildCanopyCar(carVariant++) },
  { id: 'c-reefer', name: 'Billboard Reefer', color: '#f08c1a', make: () => buildReefer(carVariant++) },
  { id: 'c-stock', name: 'Cattle Car (moo)', color: '#8a5a3a', make: () => buildStockCar() },
  { id: 'c-grain', name: 'Grain Hopper', color: '#e4d6a8', make: () => buildGrainHopper() },
  { id: 'c-hay', name: 'Hay Flatcar', color: '#d9b34a', make: () => buildHayFlat(carVariant++) },
  { id: 'c-milk', name: 'Milk Tank Car', color: '#f4f1e8', make: () => buildMilkTank() },
  { id: 'c-chips', name: 'Woodchip Hopper', color: '#9e5a30', make: () => buildChipHopper() },
  { id: 'c-observation', name: 'Observation Car', color: '#c9cdd4', make: () => buildObservation() },
  { id: 'c-bulletcar', name: 'Bullet Coach', color: '#1f5fd6', make: () => buildBulletCar() },
  { id: 'c-hudsoncoach', name: 'NB Bullet Coach', color: '#4e545c', make: () => buildHudsonCoach() },
  { id: 'c-yellowcoach', name: 'Yellowjacket Coach', color: '#f2b211', make: () => buildYellowCoach() },
  { id: 'c-hebreefer', name: 'H-E-B Reefer', color: '#d6261e', make: () => buildHEBReefer(carVariant++) },
  { id: 'c-produce', name: 'Produce Gondola', color: '#3f7d3a', make: () => buildProduceCar() },
  { id: 'c-redboxcar', name: 'Red Boxcar', color: '#b5261e', make: () => buildBoxcar(0xb5261e) },
  { id: 'c-redhopper', name: 'Red Covered Hopper', color: '#c8281e', make: () => buildRedHopper() },
  { id: 'c-tncoal', name: 'TN Coal Hopper', color: '#26262b', make: () => buildTNCoalHopper(carVariant++) },
  { id: 'c-tngrain', name: 'TN Grain Hopper', color: '#9a9aa2', make: () => buildTNGrainHopper() },
  { id: 'c-tnboxcar', name: 'TN Boxcar', color: '#26262b', make: () => buildTNBoxcar() },
  { id: 'c-jetflat', name: 'Jet Carrier Flat', color: '#7a828a', make: () => buildJetFlat(carVariant++) },
  { id: 'c-f1carrier', name: 'F1 Car Carrier', color: '#d42a2a', make: () => buildF1Carrier(carVariant++) },
  { id: 'c-monsterflat', name: 'Monster Truck Flat', color: '#e8431f', make: () => buildMonsterFlat(carVariant++) },
  { id: 'c-candy', name: 'Candy Fuel Station Car', color: '#f2c12e', make: () => buildCandyCar(carVariant++) },
  { id: 'c-cookie', name: 'Cookie Boxcar', color: '#d8a15a', make: () => buildCookieCar() },
  { id: 'c-tankflat', name: 'Tank Flatcar', color: '#5a6b3a', make: () => buildTankFlat(carVariant++) },
  { id: 'c-missile', name: 'Missile Launcher Car', color: '#4a5a30', make: () => buildMissileCar() },
];

// --- unlockable specials ------------------------------------------------------------
const unlocked = new Set(JSON.parse(localStorage.getItem('tcnm_unlocks') || '[]'));
// event cosmetics (hat styles) earned from festival missions
const accessoriesUnlocked = new Set(JSON.parse(localStorage.getItem('tcnm_accessories') || '[]'));
// free hats are always available
for (const h of FREE_HAT_STYLES) accessoriesUnlocked.add(h);
installShopItems(ITEM_CATALOG);   // everything the airport stores sell can be held and kept in the backpack
reloadBackpack();
// holdable inventory items (pickaxe, ores, …)
// Drop unknown ids (e.g. removed catalog entries) so the bar never shows blanks.
const inventory = (() => {
  let raw = [];
  try { raw = JSON.parse(localStorage.getItem('tcnm_items') || '[]'); } catch (e) { raw = []; }
  if (!Array.isArray(raw)) return [];
  return raw.filter((id) => id && ITEM_CATALOG[id]);
})();
let heldItemId = localStorage.getItem('tcnm_held') || null;
if (heldItemId && (!inventory.includes(heldItemId) || !ITEM_CATALOG[heldItemId])) heldItemId = null;

function saveInventory() {
  try {
    localStorage.setItem('tcnm_items', JSON.stringify(inventory));
    if (heldItemId) localStorage.setItem('tcnm_held', heldItemId);
    else localStorage.removeItem('tcnm_held');
  } catch (e) { /* ignore */ }
}
function refreshItemBar() {
  setItemBar(inventory, heldItemId);
}
function equipItem(id) {
  heldItemId = id || null;
  player.setHeldItem(heldItemId, makeHeldItem);
  saveInventory();
  refreshItemBar();
  if (heldItemId) {
    const spec = ITEM_CATALOG[heldItemId];
    toast(`${spec ? spec.emoji : '📦'} Holding ${spec ? spec.name : heldItemId} · press X to hold it up and look at it${SHOP_ITEMS[heldItemId] && WEAR[SHOP_ITEMS[heldItemId].look] ? ', E there to put it on' : ''}`, 3500);
  } else {
    toast('Hands empty.', 2000);
  }
}
function giveItem(itemId, autoEquip = false) {
  if (!itemId || !ITEM_CATALOG[itemId]) return;
  if (!inventory.includes(itemId)) {
    inventory.push(itemId);
    saveInventory();
  }
  if (autoEquip || !heldItemId) equipItem(itemId);
  else refreshItemBar();
}
// which seasonal events the player has finished ALL missions for (plane kept forever)
const eventsDone = new Set(JSON.parse(localStorage.getItem('tcnm_events_done') || '[]'));
// completed mission ids (each mission unlocks one train and/or accessory)
const missionsDone = new Set(JSON.parse(localStorage.getItem('tcnm_event_missions') || '[]'));
// partial mission progress { [missionId]: number }
let eventProgress = {};
try { eventProgress = JSON.parse(localStorage.getItem('tcnm_event_progress') || '{}') || {}; } catch (e) { eventProgress = {}; }
// stations visited this festival session (persisted so progress survives reloads)
let eventStations = {};
try { eventStations = JSON.parse(localStorage.getItem('tcnm_event_stations') || '{}') || {}; } catch (e) { eventStations = {}; }

let activeEvent = getActiveEvent();

// migrate old single-goal saves: if an event was fully done, mark every mission complete
for (const ev of SEASONAL_EVENTS) {
  if (!eventsDone.has(ev.id)) continue;
  for (const m of getEventMissions(ev)) {
    if (!missionsDone.has(m.id)) {
      missionsDone.add(m.id);
      if (m.trainId) unlocked.add(m.trainId);
    }
  }
}
// also: if the player already had the legacy train unlock, count mission 1 done
for (const ev of SEASONAL_EVENTS) {
  const first = getEventMissions(ev)[0];
  if (first && unlocked.has(first.trainId) && !missionsDone.has(first.id)) {
    missionsDone.add(first.id);
  }
}
try { localStorage.setItem('tcnm_event_missions', JSON.stringify([...missionsDone])); } catch (e) { /* ignore */ }
brassShop.show(brassShop.currentId, unlocked.has(brassShop.currentId));

function isNySpawnPad(pad) {
  return !!(pad && pad.station && (
    pad.station.name === 'New York Subway'
    || pad.station.state === 'NY'
    || pad.station.table === newYorkFx.table
  ));
}

// Declared early: refreshMenus() runs during boot (train-paint setup) before the
// input block further down — a late `let` would throw TDZ
// "Cannot access 'currentPad' before initialization" and kill the load.
let currentPad = null;

function visibleRoster(forPad = currentPad) {
  const atNy = isNySpawnPad(forPad);
  return ROSTER.filter((d) => {
    // NY specials only at the New York yellow spawn pad
    if (d.nyOnly && !atNy) return false;
    if (!d.locked) return true;
    if (unlocked.has(d.id)) return true;
    // event trains appear in the menu while their festival is live (try before unlock)
    if (d.eventId && activeEvent && activeEvent.id === d.eventId) return true;
    return false;
  });
}
function refreshMenus() {
  setMenuLists(visibleRoster(currentPad), ENGINES, CARS);
}

function saveEventProgress() {
  try { localStorage.setItem('tcnm_event_progress', JSON.stringify(eventProgress)); } catch (e) { /* ignore */ }
}
function saveEventStations() {
  try { localStorage.setItem('tcnm_event_stations', JSON.stringify(eventStations)); } catch (e) { /* ignore */ }
}
function saveMissionsDone() {
  try { localStorage.setItem('tcnm_event_missions', JSON.stringify([...missionsDone])); } catch (e) { /* ignore */ }
}
function saveEventsDone() {
  try { localStorage.setItem('tcnm_events_done', JSON.stringify([...eventsDone])); } catch (e) { /* ignore */ }
}
function saveUnlocks() {
  try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* ignore */ }
}
function saveAccessories() {
  // only persist event hats (free ones are always re-added on load)
  const onlyEvent = [...accessoriesUnlocked].filter((h) => EVENT_HAT_STYLES.includes(h));
  try { localStorage.setItem('tcnm_accessories', JSON.stringify(onlyEvent)); } catch (e) { /* ignore */ }
}

function countMissionsDone(ev) {
  return getEventMissions(ev).filter((m) => missionsDone.has(m.id)).length;
}

function nextOpenMission(ev) {
  return getEventMissions(ev).find((m) => !missionsDone.has(m.id)) || null;
}

function grantMissionRewards(mission) {
  if (!mission) return;
  if (mission.trainId) {
    unlocked.add(mission.trainId);
    saveUnlocks();
  }
  if (mission.accessoryId) {
    accessoriesUnlocked.add(mission.accessoryId);
    saveAccessories();
    // auto-equip the new look so kids see it right away
    if (EVENT_HAT_STYLES.includes(mission.accessoryId) || mission.accessoryId === 'hardhat') {
      look.hatStyle = mission.accessoryId;
      if (mission.accessoryId === 'neonvisor' || mission.accessoryId === 'cyberheadset') look.hatColor = 0x3de0ff;
      if (mission.accessoryId === 'sunhat') look.hatColor = 0xf2c12e;
      if (mission.accessoryId === 'shades') look.hatColor = 0x2a2e38;
      if (mission.accessoryId === 'flowercrown') look.hatColor = 0x6b3a1e;
      if (mission.accessoryId === 'libertyhat' || mission.accessoryId === 'starcap') look.hatColor = 0x3c3b6e;
      if (mission.accessoryId === 'partyhat') look.hatColor = 0xff6fb5;
      if (mission.accessoryId === 'hardhat') look.hatColor = 0xf2c12e;
      player.applyLook(look);
      try { saveLook(); } catch (e) { /* ignore */ }
    }
  }
  if (mission.itemId) {
    giveItem(mission.itemId, true);
  }
  if (mission.keys) addKeys(mission.keys);
  // a building prize (buildrewards.js): The Tool and Lumber builds it for free on a lot you pick
  if (mission.buildingId && buildingRewards.grant(mission.buildingId)) {
    const bz = rewardById(mission.buildingId);
    setTimeout(() => toast(`${bz.emoji} You won the ${bz.name}! Go to the Design Center in The Tool and Lumber, Houston, pick a lot, and the crew builds it for free.`, 10000), 7500);
  }
}

function completeMission(ev, mission) {
  if (!ev || !mission || missionsDone.has(mission.id)) return;
  missionsDone.add(mission.id);
  saveMissionsDone();
  grantMissionRewards(mission);
  setCharacterUnlocks([...accessoriesUnlocked]);
  refreshMenus();
  const n = countMissionsDone(ev);
  const total = getEventMissions(ev).length;
  toast(
    `${ev.emoji} Mission complete! Unlocked ${missionRewardLabel(mission)}  (${n}/${total} rewards)`,
    7000,
  );
  if (n >= total) completeEvent(ev);
  else updateEventBanner();
}

function completeEvent(ev) {
  if (!ev) return;
  // ensure every mission/reward is marked (in case we jumped here)
  for (const m of getEventMissions(ev)) {
    if (!missionsDone.has(m.id)) {
      missionsDone.add(m.id);
      grantMissionRewards(m);
    }
  }
  saveMissionsDone();
  saveUnlocks();
  saveAccessories();
  if (!eventsDone.has(ev.id)) {
    eventsDone.add(ev.id);
    saveEventsDone();
  }
  // permanent plane unlock at the Air Depot
  if (ev.planeId && !boughtPlanes.has(ev.planeId)) {
    boughtPlanes.add(ev.planeId);
    try { localStorage.setItem('tcnm_planes', JSON.stringify([...boughtPlanes])); } catch (e) { /* ignore */ }
    airportsFx.buyPlane(ev.planeId);
  }
  refreshMenus();
  updateEventBanner();
  toast(
    `${ev.emoji} ${ev.name} complete! All ${getEventMissions(ev).length} rewards` +
    `${ev.planeName ? ` + ${ev.planeName}` : ''} unlocked forever!`,
    9000,
  );
}

function buildEventSchedule() {
  return SEASONAL_EVENTS.map((ev) => {
    const t = getEventTiming(ev);
    return {
      emoji: ev.emoji,
      name: ev.name,
      live: t.kind === 'live',
      sort: t.kind === 'live' ? 0 : t.ms,
      when: t.kind === 'live'
        ? `LIVE · ${formatDuration(t.ms)} left`
        : `${formatEventRange(ev, t.start)} · in ${formatDuration(t.ms)}`,
    };
  }).sort((a, b) => a.sort - b.sort);
}

function updateEventBanner() {
  activeEvent = getActiveEvent();
  // eventGroundsFx is built early in boot; guard so a mid-load call never throws
  try {
    if (eventGroundsFx) eventGroundsFx.setTheme(activeEvent ? (activeEvent.theme || activeEvent.id) : 'idle');
  } catch (e) { /* not ready yet */ }
  const schedule = buildEventSchedule();
  if (activeEvent) {
    const total = getEventMissions(activeEvent).length || 1;
    const n = countMissionsDone(activeEvent);
    const timing = getEventTiming(activeEvent);
    const span = Math.max(1, timing.end.getTime() - timing.start.getTime());
    const leftFrac = Math.max(0, Math.min(1, timing.ms / span));
    const dates = formatEventRange(activeEvent, timing.start);
    if (n >= total || eventsDone.has(activeEvent.id)) {
      setEventBanner({
        title: activeEvent.name,
        emoji: activeEvent.emoji,
        badge: 'DONE',
        countdown: formatEventCountdown(timing.ms, { live: true }),
        dates,
        meta: `All ${total} rewards unlocked`,
        line: 'Keep enjoying the festival — everything stays unlocked forever!',
        accent: '#7fe39a',
        progress: leftFrac,
        schedule,
      });
    } else {
      const m = nextOpenMission(activeEvent);
      const prog = m ? (eventProgress[m.id] || 0) : 0;
      const hint = m
        ? `${m.goalText} (${missionProgressLabel(m, prog)}) → ${missionRewardLabel(m)}`
        : 'Keep playing!';
      setEventBanner({
        title: activeEvent.name,
        emoji: activeEvent.emoji,
        badge: 'LIVE',
        countdown: formatEventCountdown(timing.ms, { live: true }),
        dates,
        meta: `${n}/${total} rewards`,
        line: hint,
        accent: '#3de0ff',
        progress: leftFrac,
        schedule,
      });
    }
  } else {
    const next = getNextEvent();
    if (next) {
      const ms = Math.max(0, next.starts.getTime() - Date.now());
      setEventBanner({
        title: next.event.name,
        emoji: next.event.emoji,
        badge: 'SOON',
        countdown: formatEventCountdown(ms),
        dates: formatEventRange(next.event, next.starts),
        line: 'Fairgrounds near Bandera',
        accent: '#f2c12e',
        schedule,
      });
    } else {
      setEventBanner(null);
    }
  }
}

let missionBoard = null;                 // 🎯 the mission board (missions.js), made after the cars and karts below
function bumpMission(type, amount, opts = {}) {
  if (missionBoard && (type === 'jobs' || type === 'spy')) missionBoard.note(type, amount);
  if (!activeEvent || eventsDone.has(activeEvent.id)) return;
  const trainIds = getEventTrainIds(activeEvent);
  let dirty = false;
  for (const m of getEventMissions(activeEvent)) {
    if (missionsDone.has(m.id)) continue;
    if (m.type !== type) continue;
    if (type === 'drive') {
      // Drive the previous mission's train (the one you just unlocked), unless overridden
      const driveId = m.driveTrainId || prevMissionTrain(activeEvent, m) || m.trainId;
      if (opts.trainId !== driveId) continue;
    }
    if (type === 'drive_event') {
      if (!opts.trainId || !trainIds.includes(opts.trainId)) continue;
    }
    if (type === 'drive_any') {
      if (!opts.trainId) continue;
    }
    if (type === 'heli') {
      // amount is heli distance; no train filter
    }
    if (type === 'spy') {
      // amount is spy completions
    }
    if (type === 'mine') {
      // amount is ores mined
    }
    if (type === 'station') {
      if (!opts.stationName || opts.stationName !== m.stationName) continue;
    }
    if (type === 'stations') {
      if (!opts.stationName) continue;
      const key = activeEvent.id;
      if (!eventStations[key]) eventStations[key] = [];
      const list = eventStations[key];
      if (!list.includes(opts.stationName)) {
        list.push(opts.stationName);
        saveEventStations();
      }
      const before = eventProgress[m.id] || 0;
      const after = list.length;
      if (after === before) continue;
      eventProgress[m.id] = after;
      dirty = true;
      if (after >= m.goal) completeMission(activeEvent, m);
      continue;
    }
    if (type === 'grounds' || type === 'station') {
      if ((eventProgress[m.id] || 0) >= m.goal) continue;
      eventProgress[m.id] = m.goal;
      dirty = true;
      completeMission(activeEvent, m);
      continue;
    }
    // numeric progress (drive, drive_event, coins, jobs)
    const before = eventProgress[m.id] || 0;
    const after = before + amount;
    eventProgress[m.id] = after;
    dirty = true;
    if (after >= m.goal) {
      eventProgress[m.id] = m.goal;
      completeMission(activeEvent, m);
    }
  }
  if (dirty) {
    saveEventProgress();
    updateEventBanner();
  }
}

function prevMissionTrain(ev, mission) {
  const list = getEventMissions(ev);
  const i = list.indexOf(mission);
  if (i <= 0) return null;
  return list[i - 1].trainId || null;
}

// while driving, count distance toward drive / drive_event missions; visit grounds / stations
let _evLastX = null, _evLastZ = null;
function tickEventProgress(dt) {
  if (!activeEvent || eventsDone.has(activeEvent.id)) return;

  // fairgrounds visit (walk or any mode near the pad)
  player.worldPos(_pw);
  {
    const g = EVENT_GROUNDS;
    if (Math.hypot(_pw.x - g.x, _pw.z - g.z) < g.r) {
      bumpMission('grounds', 1);
    }
  }

  // station visits while riding / driving / inside a train
  let train = null;
  if (mode === 'drive' && activeEntry) train = activeEntry.train;
  else if ((mode === 'ride' || mode === 'inside') && player.riding) {
    const e = entryOfCar(player.riding);
    if (e) train = e.train;
  }
  if (train) {
    const locoCar = train.loco || train.cars[0];
    if (locoCar) {
      const lp = locoCar.group.position;
      for (const st of stations) {
        if (Math.hypot(lp.x - st.x, lp.z - st.z) < 40) {
          bumpMission('stations', 0, { stationName: st.name });
          bumpMission('station', 1, { stationName: st.name });
        }
      }
    }
  }

  // drive distance
  if (mode !== 'drive' || !activeEntry || !activeEntry.def) {
    _evLastX = _evLastZ = null;
    return;
  }
  const tid = activeEntry.def.id;
  const eventTrains = getEventTrainIds(activeEvent);
  const onEventTrain = eventTrains.includes(tid);
  const p = activeEntry.train.loco.group.position;
  if (_evLastX == null) { _evLastX = p.x; _evLastZ = p.z; return; }
  const dx = p.x - _evLastX, dz = p.z - _evLastZ;
  const step = Math.hypot(dx, dz);
  _evLastX = p.x; _evLastZ = p.z;
  if (step < 0.01 || step > 80) return; // ignore teleports / first frame spikes
  // specific-train drive missions
  bumpMission('drive', step, { trainId: tid });
  if (onEventTrain) bumpMission('drive_event', step, { trainId: tid });
  bumpMission('drive_any', step, { trainId: tid });
}

// --- coins, the Store, and freight jobs --------------------------------------
let coins = +(localStorage.getItem('tcnm_coins') || 0);
let applePayFx = null;                       // (applepay.js, made with the shops below: a kiosk's spend is paid by tapping the phone)
function addCoins(n) {
  if (n < 0 && applePayFx) applePayFx.noteSpend(Math.min(coins, -n));
  if (n < 0 && coins > 0) { try { localStorage.setItem('tcnm_total_spent', String(+(localStorage.getItem('tcnm_total_spent') || 0) + Math.min(coins, -n))); } catch (e) { /* this visit only */ } }   // (the Green Card and Junior Bull zones: 500 spent to get in)
  coins = Math.max(0, coins + n);
  try { localStorage.setItem('tcnm_coins', coins); } catch (e) {}
  setCoins(coins);
  // festival coin missions only count earnings (not spending)
  if (n > 0) bumpMission('coins', n);
}
let bakerKeys = +(localStorage.getItem('tcnm_keys') || 0);
function addKeys(n) {
  bakerKeys = Math.max(0, bakerKeys + n);
  try { localStorage.setItem('tcnm_keys', String(bakerKeys)); } catch (e) {}
  setKeys(bakerKeys);
}

// planes bought from the Store (or won from events) live at the Air Depot — re-add them on load
const boughtPlanes = new Set(JSON.parse(localStorage.getItem('tcnm_planes') || '[]'));
// re-sync planes + trains from finished events / completed missions
for (const ev of SEASONAL_EVENTS) {
  if (eventsDone.has(ev.id) && ev.planeId && !boughtPlanes.has(ev.planeId)) {
    boughtPlanes.add(ev.planeId);
  }
  for (const m of getEventMissions(ev)) {
    if (missionsDone.has(m.id) && m.trainId && !unlocked.has(m.trainId)) {
      unlocked.add(m.trainId);
    }
    if (missionsDone.has(m.id) && m.accessoryId) {
      accessoriesUnlocked.add(m.accessoryId);
    }
    if (missionsDone.has(m.id) && m.itemId && !inventory.includes(m.itemId)) {
      inventory.push(m.itemId);
    }
    if ((missionsDone.has(m.id) || eventsDone.has(ev.id)) && m.buildingId) buildingRewards.grant(m.buildingId);
  }
  // legacy: whole-event done → every train + accessory + item
  if (eventsDone.has(ev.id)) {
    for (const m of getEventMissions(ev)) {
      if (m.trainId) unlocked.add(m.trainId);
      if (m.accessoryId) accessoriesUnlocked.add(m.accessoryId);
      if (m.itemId && !inventory.includes(m.itemId)) inventory.push(m.itemId);
    }
  }
}
saveAccessories();
saveInventory();
try { localStorage.setItem('tcnm_planes', JSON.stringify([...boughtPlanes])); } catch (e) { /* ignore */ }
try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* ignore */ }
airportsFx.addBoughtPlanes([...boughtPlanes]);

// what the Store sells: trains unlock the spawn menu; planes go to the Air Depot
const SHOP = [
  { kind: 'train', id: 'evergreen', name: 'Green Line Express', desc: 'Bright green freight diesel', color: '#2e9e4f', cost: 60 },
  { kind: 'train', id: 'tesla', name: 'Volt Motors Car Train', desc: 'Brand-new cars from the factory', color: '#e82127', cost: 180 },
  { kind: 'train', id: 'carnival', name: 'Carnival Train', desc: 'The circus is coming to town!', color: '#ff6fb5', cost: 240 },
  { kind: 'plane', id: 'goldjet', name: 'Gold Star Jet', desc: 'A golden jet, parked at the Air Depot', color: '#f2c12e', cost: 300 },
  { kind: 'plane', id: 'bluejet', name: 'Blue Sky Jet', desc: 'A shiny blue private jet for the Air Depot', color: '#1f78d1', cost: 220 },
];
function isOwned(it) {
  return it.kind === 'train' ? unlocked.has(it.id) : boughtPlanes.has(it.id);
}
let promoFree = false;
try {
  const savedPromo = localStorage.getItem('tcnm_promo');
  promoFree = savedPromo === 'bono' || savedPromo === 'bono12121';
} catch (e) { /* keep charging */ }
if (promoFree) {
  try {
    const a = JSON.parse(localStorage.getItem('tcnm_used_promos') || '[]');
    const list = Array.isArray(a) ? a : [];
    if (!list.includes('bono 12121')) {
      list.push('bono 12121');
      localStorage.setItem('tcnm_used_promos', JSON.stringify(list));
    }
  } catch (e) { /* this visit only */ }
  setTimeout(() => unlockEventTrains(), 0);          // (a code entered on an earlier visit also covers event trains added since)
}
function shopPrice(n) { return promoFree ? 0 : n; }
// the promo code also gives every event train, for good (the owner, 1 Dec 2026): each one in the roster that belongs
// to an event, and each event's mission and extra trains
function unlockEventTrains() {
  let n = 0; const give = (id) => { if (id && !unlocked.has(id)) { unlocked.add(id); n++; } };
  for (const r of ROSTER) if (r.eventId) give(r.id);
  for (const ev of SEASONAL_EVENTS) { for (const m of ev.missions || []) give(m.trainId); for (const x of ev.extraTrains || []) give(x[0]); }
  if (n) { try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* this visit only */ } refreshMenus(); }
  return n;
}
function applyPromo(code) {
  const c = String(code || '').trim().toLowerCase().replace(/\s+/g, '');
  const used = () => { try { const a = JSON.parse(localStorage.getItem('tcnm_used_promos') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const remember = (label) => {
    const list = used();
    if (!list.includes(label)) list.push(label);
    try { localStorage.setItem('tcnm_used_promos', JSON.stringify(list)); } catch (e) { /* this visit only */ }
  };
  if (c === 'bono12121') {
    if (promoFree) { toast('That promo is already on.', 3000); return; }
    promoFree = true;
    try { localStorage.setItem('tcnm_promo', 'bono12121'); } catch (e) { /* this visit only */ }
    remember('bono 12121');
    const n = unlockEventTrains();
    toast(`🎟 Promo is on. Everything in the shops is free${n ? `, and all ${n} event trains are yours to keep` : ', and every event train is yours'}.`, 6500);
    if (storeMenuOpen()) openStore();
    return;
  }
  if (c === 'toto1212') {
    if (used().includes('toto 1212')) { toast('That promo code was already used.', 3500); return; }
    remember('toto 1212');
    addCoins(1000);
    toast('🎟 1000 coins added.', 4500);
    if (storeMenuOpen()) openStore();
    return;
  }
  toast('That promo code does not work.', 3500);
}
function openStore() {
  showStoreMenu(SHOP.map(it => ({ ...it, cost: shopPrice(it.cost), owned: isOwned(it) })), coins, buyItem, { promoOn: promoFree });
}
function buyItem(id) {
  const it = SHOP.find(s => s.id === id);
  if (!it || isOwned(it)) return;
  const price = shopPrice(it.cost);
  if (coins < price) { toast(`🪙 You need ${price - coins} more coins for the ${it.name}!`, 4000); return; }
  addCoins(-price);
  if (it.kind === 'train') {
    unlocked.add(it.id);
    try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) {}
    refreshMenus();
    toast(price ? `🎉 You bought the ${it.name}! Spawn it from any station's yellow circle.` : `🎉 The ${it.name} is yours, free with the promo! Spawn it from any yellow circle.`, 6000);
  } else {
    boughtPlanes.add(it.id);
    try { localStorage.setItem('tcnm_planes', JSON.stringify([...boughtPlanes])); } catch (e) {}
    airportsFx.buyPlane(it.id);
    toast(price ? `🎉 You bought the ${it.name}! It's at the Air Depot — tap 🛫 Hangar to send it.` : `🎉 The ${it.name} is yours, free with the promo! It's at the Air Depot.`, 6500);
  }
  openStore();   // re-render with the new owned/coin state
}

// ---- the airport stores (shop.js): the cart, the checkout, the backpack ----
function dropItem(id) {                                    // out of your hand and off the item bar (it has gone into the backpack)
  const i = inventory.indexOf(id);
  if (i >= 0) inventory.splice(i, 1);
  if (heldItemId === id) { heldItemId = null; player.setHeldItem(null, makeHeldItem); }
  saveInventory(); refreshItemBar();
}
initBackpack({ held: () => heldItemId, give: (id) => giveItem(id, true), drop: dropItem, toast, picture: (id) => itemPicture(id, () => makeHeldItem(id)), wearable: (id) => isWearable(id), wear: (id) => wearItem(id) });
const ownsItem = (id) => inventory.includes(id) || backpackHas(id);
const shopping = createShopping({
  toast, getCoins: () => coins, addCoins, promoOn: () => promoFree, applyPromo,
  give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); wearBought(id); },
  owns: ownsItem,
  trainOwned: (id) => unlocked.has(id) && ROSTER.some((r) => r.id === id && r.locked),   // (a train anyone may already spawn can still be bought: you get its model)
  buyTrain: (id) => { if (unlocked.has(id)) return false; unlocked.add(id); try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* this visit only */ } refreshMenus(); return true; },
});
applePayFx = createApplePay({ toast, getCoins: () => coins, addCoins, cards: () => ownedCards(), promoOn: () => promoFree });
cotaFx.ferrariRoom.env.charge = (...a) => applePayFx.charge(...a);   // the Rosso Racing Cool-Down Room's 30-coin pass (cota-ferrari-cooldown.js)
setStoreHooks({ owns: ownsItem, toast, trainMake: (id) => { const d = ROSTER.find((r) => r.id === id); return d ? d.make() : null; } });   // (trainMake: the model layouts run the real trains, modelhall.js)
initSnapshot(renderer, scene, { trainMake: (id) => { const d = ROSTER.find((r) => r.id === id); try { return d ? d.make() : null; } catch (e) { return null; } } });
// 🔍 X with something in your hand: hold it up in front of you and turn it round (storeplay.js); E puts on a shirt or hat
const isWearable = (id) => !!(SHOP_ITEMS[id] && (WEAR[SHOP_ITEMS[id].look] || (SHOP_ITEMS[id].wear && SHIRTS[SHOP_ITEMS[id].wear])));   // (a TX Speedway tee wears as its own print)
// a bought model train or model jet is the real thing small on a shelf and when you look at it (collectmodels.js)
const collectorModel = (x) => {
  if (!x) return null;
  try {
    if (x.train) { const d = ROSTER.find((r) => r.id === x.train); return d ? trainModel(d.make()) : null; }
    if (x.look === 'plane') return jetModel(x);
  } catch (e) { return null; }
  return null;
};
const inspector = createInspector({
  camera, scene, toast,
  make: (id) => { const x = SHOP_ITEMS[id]; return x && x.look === 'poster' ? makePosterFlat(x.name, x.scale || 1) : collectorModel(x) || makeHeldItem(id); },
  name: (id) => { const sp = ITEM_CATALOG[id]; return sp ? `${sp.emoji || ''} ${sp.name}` : id; },
  wearable: isWearable, wear: (id) => wearItem(id),
  onOpen: () => { if (player.heldMesh) player.heldMesh.visible = false; },
  onClose: () => { if (player.heldMesh) player.heldMesh.visible = true; },
});
// 🗄️ display rooms at the player's homes (displayroom.js): E at the stand puts everything bought on the shelves
const NOT_ON_SHOW = new Set(['pickaxe', 'diamond_pick', 'torch', 'coal', 'iron', 'gold', 'diamond', 'emerald', 'craft_table', 'spy_badge', 'fs_paddock_pass', 'fs_f1_lounge_card', WAREHOUSE_PASS, 'fs_driver_ride_pass']);   // (passes stay with you: the gates ask for them)
const showable = (id) => !!ITEM_CATALOG[id] && !NOT_ON_SHOW.has(id) && !id.startsWith('snack_') && !(SHOP_ITEMS[id] && SHOP_ITEMS[id].card);   // (cards stay: you pay with them)
const displayFx = createDisplayRooms({
  scene, camera, toast,
  make: (id) => { const x = SHOP_ITEMS[id], sp = ITEM_CATALOG[id]; return x && x.look === 'poster' ? makePosterFlat(x.name, x.scale || 1) : collectorModel(x) || (sp && sp.make ? sp.make() : null); },
  name: (id) => { const sp = ITEM_CATALOG[id]; return sp ? `${sp.emoji || ''} ${sp.name}` : id; },
  collect: (max) => {
    const out = takeFromBackpack(showable, max);
    for (const id of inventory.filter(showable)) { if (out.length >= max) break; out.push(id); dropItem(id); }   // and what is on the item bar
    return out;
  },
  putBack: (id) => addToBackpack(id) >= 0,
  hangs: (id) => { const x = SHOP_ITEMS[id]; return !!x && (x.look === 'poster' || x.look === 'painting' || !!x.hang); },   // posters and paintings go on the walls
});
// 🍪 gingerbread kits from Red Store, built at home by the display shelves (gingerbread.js)
const gingerFx = createGingerbread({
  toast: (m, t) => toast(m, t), owns: (id) => inventory.includes(id) || backpackItems().includes(id),
  take: (id) => { if (!takeFromBackpack((x) => x === id, 1).length) dropItem(id); },
  give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  rooms: () => displayFx.rooms,
});
let shopWhere = null, shopLook = null, shopLookT = 0;      // the store you are shopping in; the product in front of you
const ownedCards = () => [...new Set([...inventory, ...backpackItems()])].map((id) => SHOP_ITEMS[id]).filter((x) => x && x.card);
const shopItemLabel =   (item, st) => { shopLook = { item, st }; shopLookT = performance.now(); if (stockTagsFx.out(item)) return `✖ OUT OF STOCK: ${item.emoji || ''} ${item.name}. Press E to hear when it is back.`; return `🛒 Press E — put ${item.emoji} ${item.name} in your cart (${shopping.tag(item)})`; };
const shopTillLabel = (def) => (shopping.cart.length ? `🧾 Press E — pay for ${shopping.cart.length} thing${shopping.cart.length > 1 ? 's' : ''} at ${def.name}` : `🛍️ ${def.name} — press E`);
setShopLabels(shopItemLabel, shopTillLabel);
cotaFx.setShopLabels(shopItemLabel, shopTillLabel);      // the circuit's fan-zone stalls sell the same way
legolandFx.setShopLabels(shopItemLabel, shopTillLabel);
bigBoxFx.setShopLabels(shopItemLabel, shopTillLabel);       // Big Mart and Red Store (bigbox.js)
monsterStandFx.setShopLabels(shopItemLabel, shopTillLabel);
if (fourSeasonsFx.addOnlineItems) fourSeasonsFx.addOnlineItems('Big Mart.com & Red Store.com · die-casts', ONLINE_DIECASTS);   // ships, GT3 and monster trucks to order on the phone
austinShopsFx.setShopLabels(shopItemLabel, shopTillLabel);
ferrariFx.setShopLabels(shopItemLabel, shopTillLabel);
mclarenFx.setShopLabels(shopItemLabel, shopTillLabel);
saFx.setShopLabels(shopItemLabel, shopTillLabel);          // Alamo City Die-Cast (sanantonio.js)
// the Four Seasons: the clock, the race weekend, Phone Pay, the backpack (fourseasons.js)
// the church: the clock, the toast, the G menu (church.js)
// THE SUPPLY CHAIN (supplyworks.js, supplychain.js): the works where everything in the shops is made, the Warehouse Pass,
// which shop is out of what while a ship is late, and where an online order is made and who brings it
const supplyFx = createSupplyWorks({
  scene, toast: (m, t) => toast(m, t), clockT: () => weatherFx.state.clockT, owns: ownsItem, promoOn: () => promoFree,
  give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
});
const cargoDockFx = createCargoDock({ scene, chain: supplyFx.chain, now: () => supplyFx.now(), toast: (m, t) => toast(m, t) });
// the three cargo airports (Austin, Houston, Las Vegas): Express Shipping, Fast Express and GOFO freighters bring things from other countries
const cargoAirFx = createCargoAirports({ scene, now: () => supplyFx.now(), toast: (m, t) => toast(m, t) });
// and the delivery centers outside Austin, Houston, San Antonio and Las Vegas, where their trucks go and the vans leave from
const deliveryCentersFx = createDeliveryCenters({ scene, now: () => supplyFx.now(), toast: (m, t) => toast(m, t) });
const freightYardsFx = createFreightYards({ scene, chain: supplyFx.chain, now: () => supplyFx.now(), toast: (m, t) => toast(m, t) });
shopping.setSupply({ stock: (item, cart) => supplyFx.itemRefusal(item, cart), onBought: (cart) => supplyFx.bought(cart) });
stockRule.supply = supplyFx;                                   // the pay buttons outside the shop cart ask the same rule (stockrule.js)
const stockTagsFx = createStockTags({ scene, inStock: (item) => supplyFx.inStock(item) });
const nightVansFx = createNightVans({ scene, chain: supplyFx.chain, now: () => supplyFx.now(), toast: (m, t) => toast(m, t) });
fourSeasonsFx.env.supply = supplyFx;
// 📦 the River Shop app (amazon.js): stock in the fulfillment centers, the cart paid in one go with Phone Pay, River Shop vans to
// the Four Seasons Mail Room or (homedelivery.js, when it is there) to the porch of the home picked in "Deliver to"
const amazonFx = createAmazonApp({ scene, chain: supplyFx.chain, now: () => supplyFx.now(), toast: (m, t) => toast(m, t),
  chargeLines: (m, lines, onPaid) => applePayFx.chargeLines(m, lines.map((l) => ({ ...l, amount: shopPrice(l.amount) })), onPaid),
  fourSeasons: fourSeasonsFx, homeDelivery: () => (window.TCNM && window.TCNM.homeDeliveryFx) || null });
if (amazonFx.vans) amazonSitesFx.vansOut = (id) => amazonFx.vans.out(id);   // a station's parked fleet is short the vans out on the roads (amazonvans.js)
Object.assign(churchFx.env, { toast: (m, t) => toast(m, t), clockT: () => weatherFx.state.clockT, dayCycle: DAY_CYCLE, goTo: (name) => teleportPick(name) });
Object.assign(fourSeasonsFx.env, {
  toast: (m, t) => toast(m, t), owns: ownsItem, give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  clockHour: () => weatherFx.state.timeOfDay, weekend: () => cotaFx.weekend || null, race: () => cotaFx.race,
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
  sleep: (hours) => weatherFx.advance(hours * DAY_CYCLE / 24),
  openOrders: () => window.__tcnm_openApp && window.__tcnm_openApp('orders'),
  take: (id) => { takeFromBackpack((x) => x === id); dropItem(id); },   // hand an old pass back
});
// the Rosso Racing Lounge: the same clock, Phone Pay and backpack; sitting at a table holds you in your chair
Object.assign(ferrariFx.env, {
  toast: (m, t) => toast(m, t), owns: ownsItem, clockHour: () => weatherFx.state.timeOfDay, weekend: () => cotaFx.weekend || null,
  // (the Rosso Racing UniCredit Card, ferraricard.js: 10% off the dinner and the reservation too; the boutique till is the shared cart)
  charge: (m, n, onPaid, label) => { const d = ferrariPrice(n); applePayFx.charge(m, shopPrice(d), onPaid, d < n ? `${label || m} · 10% off, Rosso Racing UniCredit Card` : label); },
  discount: () => (hasFerrariCard() ? FERRARI_OFF : 0),   // the Rosso Racing app's shop
  openApp: (id) => window.__tcnm_openApp && window.__tcnm_openApp(id), goTo: (name) => teleportPick(name),
  moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); },
  hold: (x, y, z, face) => {
    player.group.position.set(x, y - 1.385 * (player.scale || 0.66) + 0.02, z); player.vel.set(0, 0, 0);
    player.facing = face; player.body.rotation.y = face;
    player.legL.rotation.x = player.legR.rotation.x = -1.5; player.armL.rotation.x = player.armR.rotation.x = -0.35;
  },
});
Object.assign(saFx.env, {
  toast: (m, t) => toast(m, t), owns: ownsItem, give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  clockHour: () => weatherFx.state.timeOfDay,
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
  sleep: (hours) => weatherFx.advance(hours * DAY_CYCLE / 24),
  moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); },
  gameHours: () => supplyFx.now(),                 // the Hyatt's check-out clock (hours since day 0)
  openApp: (id) => window.__tcnm_openApp && window.__tcnm_openApp(id),
});
// deliveries to the mansions (homedelivery.js): the Orders app's "Deliver to" picks the address for every online shop
const homeDeliveryFx = (() => {
  // Jack's Mansion: the van parks beside the end of Jack's road; the courier walks behind the platform to the long stair
  // (straight up from the station, 56 m of it) and along the front walk to the door
  const st = jackMansionFx.station, dr = jackMansionFx.door, zs = Math.sign(dr.z - st.z) || 1;
  const topZ = st.z + zs * Math.sqrt(Math.max(1, 56 * 56 - (dr.x - st.x) ** 2)), nL = Math.hypot(dr.x - st.x, topZ - st.z), nx = (dr.x - st.x) / nL, nz = (topZ - st.z) / nL;
  const end = jackRoadFx.frameAt(jackRoadFx.length - 14), side = -1.6;              // (in the lane by the turning circle, across from the minivan's shelter)
  const vx = end.x + end.rx * side, vz = end.z + end.rz * side, vyaw = Math.atan2(end.tx, end.tz);
  const us = Math.sign((vx - st.x) * nz - (vz - st.z) * nx) || 1, ux = nz * us, uz = -nx * us;     // along the line, toward the van
  const S = (u, v) => [st.x + ux * u + nx * (v - 4.75), st.z + uz * u + nz * (v - 4.75)];        // (the station point is 4.75 m out from the track)
  const jack = { ...jackMansionFx, van: { x: vx, z: vz, yaw: vyaw },
    way: [[vx - end.tx * 3.6 + end.rx * 1.6, vz - end.tz * 3.6 + end.rz * 1.6], S(31, 12.6), S(4.6, 12.6), S(4.6, 9.9), S(0, 9.9), S(0, 60.9), [dr.x, dr.z - zs * 1.2], [dr.x + 2.2, dr.z + zs * 0.2]] };
  // Jack's Collection Mansion: the van stops on Jack's road at the car lift, the lift takes the courier up to the bridge
  const L = F1_LIFT, c = Math.cos(L.yaw), sn = Math.sin(L.yaw), T = (t) => [L.x + t * sn, L.z + t * c];
  const lyaw = Math.atan2(c, -sn), lift = { van: { x: L.road.x - Math.sin(lyaw) * 2.5, z: L.road.z - Math.cos(lyaw) * 2.5, yaw: lyaw },
    way: [[L.road.x - Math.sin(lyaw) * 6.1 - sn * 1.3, L.road.z - Math.cos(lyaw) * 6.1 - c * 1.3], T(3.2), [...T(-1.5), 'ride'], [...T(-13.5), 'ride'], T(-50.5), [-6318, -2098], [-6346, -2066], [-6346, -2031]] };
  const homes = deliveryHomes({ jack, collection: collectionMansionFx, lift, glass: glassMansionsFx.sites || [] });
  return createHomeDelivery({ scene, homes, toast: (m, t) => toast(m, t), give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); } });
})();
fourSeasonsFx.env.homes = homeDeliveryFx;
ferrariFx.env.homes = homeDeliveryFx;
Object.assign(apartmentsFx.env, {                 // the apartments' lifts, front desks and the show apartments' beds
  toast: (m, t) => toast(m, t), clockHour: () => weatherFx.state.timeOfDay,
  sleep: (hours) => weatherFx.advance(hours * DAY_CYCLE / 24),
  moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); },
});
fourSeasonsFx.env.away = (name) => ferrariFx.away(name);
fourSeasonsFx.env.raceScreen = ferrariFx.env.raceScreen = raceScreens;   // 📺 the race live on the hotel room TV, the F1 Lounge screen and the Rosso Racing Lounge's dining room screens
ferrariFx.env.order = (id, opt) => fourSeasonsFx.order(id, opt);   // the Rosso Racing app's shop delivers to the Four Seasons Mail Room     // Driver One and Driver Two are out to dinner, not in the hotel's F1 Lounge
// the Blue Pink Racing Hospitality Suite at TX Speedway Turns 19-20 (cota-alpinesuite.js): the 300-coin suite pass, the Blue Pink Racing app and its 10%-off shop
Object.assign(cotaFx.alpineSuite.env, {
  toast: (m, t) => toast(m, t), owns: ownsItem, give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
  openApp: (id) => window.__tcnm_openApp && window.__tcnm_openApp(id), goTo: (name) => teleportPick(name),
  order: (id, opt) => fourSeasonsFx.order(id, opt), homes: homeDeliveryFx,
});
// the Papaya Racing Papaya Lounge: the supply chain's clock and its food shortages, Phone Pay, the backpack, the race feed
Object.assign(mclarenFx.env, {
  toast: (m, t) => toast(m, t), owns: ownsItem, give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); },
  now: () => supplyFx.now(), chain: supplyFx.chain, clockHour: () => weatherFx.state.timeOfDay, weekend: () => cotaFx.weekend || null,
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
  note: (k) => { if (missionBoard) missionBoard.note(k, 1); },
  openApp: (id) => window.__tcnm_openApp && window.__tcnm_openApp(id), goTo: (name) => teleportPick(name),
  moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); },
  hold: (x, y, z, face) => ferrariFx.env.hold(x, y, z, face),
});
Object.assign(legolandFx.env, { toast: (m, t) => toast(m, t), exitRide: () => exitRide(), getRide: () => (fairRide ? fairRide.ride : null) });
// 🏁 Porsche, 🐂 Lamborghini and 🟠 Papaya Racing (cardealers.js): buy one in that make's phone app, a flatbed brings it to the home
// you pick, then the model is in the 🚗 Drive menu for good. A home's anchor is where parcel vans already stop (homedelivery.js); on the two mountain tops (Aspen
// Lodge, the Sky Mansion) it is the apron of the F1 garage, where the Grand Prix flatbed already turns.
const dealersFx = (() => {
  const H = [], hd = homeDeliveryFx;
  const garageAnchor = (g) => { const s = g.site, c = Math.cos(s.yaw), sn = Math.sin(s.yaw), W = (g.width || 30) / 2;
    return { anchor: { x: s.x + sn * 22, z: s.z + c * 22, yaw: s.yaw + Math.PI / 2 }, avoid: [[[s.x - c * (W + 6) + sn * 9, s.z + sn * (W + 6) + c * 9], [s.x + c * (W + 6) + sn * 9, s.z - sn * (W + 6) + c * 9], 11]] }; };
  // (no car is parked on the aprons where the Grand Prix flatbed backs up to the F1 garages)
  const f1Aprons = Object.values(f1Fx.homes || {}).filter((g) => g && g.site && g.width).map((g) => garageAnchor(g).avoid[0]);
  for (const h0 of hd.homes) {
    const h = hd.home(h0.id);
    if (!h || h.mailRoom) continue;
    let a = null;
    if ((h.id === 'aspen' || h.id === 'sky') && f1Fx.homes) { const g = f1Fx.homes[h.id === 'aspen' ? 'aspen' : 'telluride']; if (g && g.site) a = garageAnchor(g); }
    if (!a && h.van) { const fx = Math.sin(h.van.yaw), fz = Math.cos(h.van.yaw);       // (keep clear of where the parcel van comes in and stops)
      a = { anchor: { x: h.van.x, z: h.van.z, yaw: h.van.yaw }, avoid: [[[h.van.x - fx * 17, h.van.z - fz * 17], [h.van.x + fx * 4, h.van.z + fz * 4], 3.9]] }; }
    if (a) H.push({ id: h.id, name: h.name, short: h.short, emoji: h.emoji, ...a, avoid: [...a.avoid, ...f1Aprons] });
  }
  return createCarDealers({ scene, cars: carsFx, buildCar: buildCarModel, homes: H, toast: (m, t) => toast(m, t),
    charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
    isDriving: (car) => !!(typeof carGame !== 'undefined' && carGame.parked === car),
    defaultHome: () => homeDeliveryFx.address() });
})();
// 🚆 the Train Store app and the 🚄 Acela Display Hall north of downtown Austin (acelahall.js): buy the NextGen Acela for
// 600 coins, it is delivered to track 1, and the hall's consoles spawn as many as you like and send them out on the line
const acelaHallFx = createAcelaHall({ scene, toast: (m, t) => toast(m, t),
  charge: (m, n, onPaid, label) => applePayFx.charge(m, shopPrice(n), onPaid, label),
  goTo: (name) => teleportPick(name),
  // a set taken out of the hall goes into the Austin station yard (or on its track), and you are put beside it
  spawnOut: () => {
    const def = ROSTER.find((d) => d.id === 'nextgenacela'), st = stations.find((q) => q.name === 'Austin');
    if (!def || !st) return false;
    const n0 = trains.length;
    spawnConsist(def, 1, st);
    if (trains.length === n0) return false;
    const e = trains[trains.length - 1], c = e.train.cars[0].group.position;
    warmTerrain(c.x, c.z);
    player.spawn(c.x + 4, c.z + 4);
    return true;
  } });
// the train shop shows the very train you are looking at on its stand, built from the real train at small scale
let shopTrain = null;
function updateShops() {
  if (shopping.cart.length && shopWhere && !shopping.open) {
    player.worldPos(_v1);
    if (Math.hypot(_v1.x - shopWhere.x, _v1.z - shopWhere.z) > shopWhere.r) shopping.leftStore();
  }
  const look = shopLook && performance.now() - shopLookT < 400 ? shopLook : null;
  const want = look && look.item.train && look.st.standWorld ? look.item.train : null;
  if (!want) { if (shopTrain && performance.now() - shopLookT > 20000) { scene.remove(shopTrain.g); shopTrain = null; } return; }
  if (shopTrain && shopTrain.id === want) return;
  if (shopTrain) scene.remove(shopTrain.g);
  const def = ROSTER.find((r) => r.id === want), sw = look.st.standWorld;
  const g = new THREE.Group();
  if (def) {
    let cars = []; try { cars = def.make(); } catch (e) { cars = []; }
    let len = 0; for (const c of cars) len += c.length + 0.6;
    let z = len / 2;
    for (const c of cars) { c.group.position.set(0, 0, z - c.length / 2); z -= c.length + 0.6; g.add(c.group); }
    const k = Math.min(sw.len / Math.max(len, 1), 1 / 16);
    g.scale.setScalar(k); g.position.set(sw.x, sw.y, sw.z); g.rotation.y = sw.yaw;
    g.traverse((o) => { o.userData.noCull = true; });
  }
  scene.add(g);
  shopTrain = { id: want, g };
}

function previewBrass(id) {
  brassShop.show(id, unlocked.has(id));
}
function buyBrass(id) {
  const it = BRASS_CATALOG.find((s) => s.id === id);
  if (!it || unlocked.has(it.id)) {
    if (it) toast(`${it.name} is already yours. Spawn it from a yellow circle.`, 4000);
    return;
  }
  if (it.eventOnly && !unlocked.has(it.id)) {
    toast(`🍞 ${it.name} is a Bakery Week prize. Check the banner for the goal.`, 5500);
    return;
  }
  if (bakerKeys < it.keys) {
    toast(`🔑 You need ${it.keys - bakerKeys} more keys. Finish freight jobs to earn them.`, 4500);
    return;
  }
  addKeys(-it.keys);
  unlocked.add(it.id);
  saveUnlocks();
  refreshMenus();
  brassShop.show(it.id, true);
  toast(`🎉 The ${it.name} is yours! Spawn it from a yellow circle.`, 6000);
  openKeyShop(it.id);
}
function openKeyShop(focusId) {
  const id = focusId || brassShop.currentId;
  brassShop.show(id, unlocked.has(id));
  showStoreMenu(BRASS_CATALOG.map((t) => ({
    id: t.id,
    name: t.name,
    desc: t.desc,
    color: t.color,
    cost: t.keys,
    owned: unlocked.has(t.id),
    tag: t.eventOnly && !unlocked.has(t.id) ? 'Bakery Week prize' : undefined,
  })), bakerKeys, buyBrass, {
    title: '🍞 Bakery Train Shop',
    unit: '🔑',
    focus: id,
    onPreview: previewBrass,
    promoOn: promoFree,
  });
}

// one freight job at a time: a dispatcher gives you a town to haul to
let activeJob = null;
function setActiveJob(job) { activeJob = job; setJob(job); }
function checkJobDelivery() {
  if (!activeJob) return;
  // the train you're with: driving, riding, or walking inside
  let train = null;
  if (mode === 'drive' && activeEntry) train = activeEntry.train;
  else if ((mode === 'ride' || mode === 'inside') && player.riding) {
    const e = entryOfCar(player.riding);
    if (e) train = e.train;
  }
  if (!train) return;
  const locoCar = train.loco || train.cars[0];
  if (!locoCar) return;
  const lp = locoCar.group.position;
  if (Math.hypot(lp.x - activeJob.toX, lp.z - activeJob.toZ) < 45) {
    const job = activeJob;
    setActiveJob(null);
    addCoins(job.reward);
    bumpMission('jobs', 1);
    const keyGain = (activeEvent && activeEvent.id === 'bake') ? 3 : 2;
    addKeys(keyGain);
    toast(`📦✅ Delivered ${job.cargo} to ${job.toName}!  +${job.reward}🪙  +${keyGain}🔑`, 7000);
  }
}

// spy missions (Shadow Key): a FIVE-PART operation — recover the package,
// break into a guarded relay compound, crack the cipher, beat the clock to a
// dead drop, then extract home to HQ. Alarms are strikes; burn them all and
// the whole op is blown.
let activeSpy = null;
let spyEvents = null;      // what spyFx.update() reported this frame
let spyBannerT = 0;        // banner refresh throttle
// your spy RANK = completed operations. It drives the difficulty tier, so the
// ops get meaner the better you get at them.
let spyRank = +(localStorage.getItem('tcnm_spy_rank') || 0);
const SPY_BRIEF_ITEM = '📄 Re-read the briefing';
const SPY_ABORT_ITEM = '🚫 Abort the operation';
function spyTier() { return Math.min(3, Math.floor(spyRank / 2)); }
function spyStage() { return activeSpy ? activeSpy.stages[activeSpy.stageIdx] : null; }
function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function spyPlayerXZ() {
  player.worldPos(_pw);
  let px = _pw.x, pz = _pw.z;
  if (mode === 'drive' && activeEntry) {
    const p = activeEntry.train.loco.group.position;
    px = p.x; pz = p.z;
  } else if (mode === 'boat' && boatRide) {
    px = boatRide.group.position.x;
    pz = boatRide.group.position.z;
  } else if (mode === 'fly' && typeof flight !== 'undefined' && flight && flight.plane) {
    px = flight.plane.position.x;
    pz = flight.plane.position.z;
  }
  return { x: px, z: pz };
}
function spyFacingYaw() {
  // Always use camera yaw so the tracker arrow matches what you see
  return rig.yaw != null ? rig.yaw : player.facing;
}
function refreshSpyBanner() {
  if (!activeSpy) {
    if (!activeJob) setJob(null);
    else setJob(activeJob);
    return;
  }
  const st = spyStage();
  if (!st) return;
  const p = spyPlayerXZ();
  const dist = Math.hypot(p.x - st.x, p.z - st.z);
  const distText = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  const danger = st.type === 'infiltrate' && activeSpy.alert > 0.45;
  setJob({
    spy: true,
    code: activeSpy.code,
    partLabel: st.part,
    part: activeSpy.stageIdx + 1,
    parts: activeSpy.stages.length,
    title: st.title,
    hint: st.hint,
    toName: st.place,
    reward: activeSpy.reward,
    arrow: trackerArrow(p.x, p.z, spyFacingYaw(), st.x, st.z),
    distText,
    timeText: st.timeLeft != null ? fmtClock(st.timeLeft) : null,
    timeLow: st.timeLeft != null && st.timeLeft < 60,
    alarms: activeSpy.alarms,
    maxAlarms: activeSpy.maxAlarms,
    showAlert: st.type === 'infiltrate',
    alert: activeSpy.alert,
    showHack: st.type === 'infiltrate',
    hack: activeSpy.hack,
    danger,
  });
}
function setActiveSpy(m) {
  // clearing a mission wipes whatever props the live stage spawned
  if (!m && activeSpy) {
    try { spyFx.clearStage(); } catch (e) { /* ignore */ }
  }
  activeSpy = m;
  refreshSpyBanner();
}

/** Move to the next part of the op (or finish it). */
function advanceSpyStage(note) {
  if (!activeSpy) return;
  activeSpy.stageIdx++;
  if (activeSpy.stageIdx >= activeSpy.stages.length) { finishSpyMission(); return; }
  const st = spyFx.beginStage(activeSpy);
  refreshSpyBanner();
  toast(
    `${note ? note + '  ' : ''}➡ ${st.part}: ${st.title} — ${st.hint}`,
    11000,
  );
}

/** An alarm strike. Three (or two, higher up) and the op is blown. */
function spyAlarm(why, tip = '') {
  if (!activeSpy) return;
  activeSpy.alarms++;
  activeSpy.clean = false;
  if (activeSpy.alarms >= activeSpy.maxAlarms) {
    failSpyMission(why);
    return;
  }
  const left = activeSpy.maxAlarms - activeSpy.alarms;
  toast(`🚨 ALARM! ${why} ${tip}  ${left} strike${left === 1 ? '' : 's'} left before the op is blown.`, 7000);
  refreshSpyBanner();
}

function failSpyMission(why) {
  if (!activeSpy) return;
  const code = activeSpy.code;
  setActiveSpy(null);
  toast(
    `🚨❌ ${code} BLOWN — ${why}  The package is lost. Head back to a Shadow Key agent to take the op again.`,
    12000,
  );
}

function finishSpyMission() {
  const m = activeSpy;
  if (!m) return;
  const extract = m.stages[m.stages.length - 1];
  const fast = extract && extract.timeLeft > 0;
  let total = m.reward;
  const extras = [];
  if (m.clean) { total += m.noAlarmBonus; extras.push(`ghost bonus +${m.noAlarmBonus}🪙 (never seen!)`); }
  if (fast) { total += m.speedBonus; extras.push(`fast extraction +${m.speedBonus}🪙`); }
  setActiveSpy(null);
  addCoins(total);
  bumpMission('spy', 1);
  spyRank++;
  try { localStorage.setItem('tcnm_spy_rank', spyRank); } catch (e) { /* ignore */ }
  // first completed operation earns the Official Spy Badge (secret subway door)
  let badgeNote = '';
  if (!inventory.includes('spy_badge')) {
    giveItem('spy_badge', true);
    badgeNote = '  🕵 You earned the OFFICIAL SPY BADGE! Hold it and find the secret door at the East End station of the Austin Metro.';
  }
  const rankNote = spyRank % 2 === 0 && spyRank <= 6
    ? `  ⬆ PROMOTED — the next op is harder: more guards, tighter clocks.`
    : '';
  toast(
    `🕵✅ ${m.code} COMPLETE — all ${m.stages.length} parts!  +${total}🪙` +
    (extras.length ? `  (${extras.join(', ')})` : '') + rankNote + badgeNote,
    badgeNote ? 14000 : 11000,
  );
}

/** PART 1 — grab the glowing package. */
function tryPickupSpyObject() {
  const st = spyStage();
  if (!st || st.type !== 'intel') return false;
  const p = spyPlayerXZ();
  const d = spyFx.objectiveDist(p.x, p.z);
  if (d == null || d > spyFx.focusRadius()) return false;
  // the package carries the first half of the cipher
  activeSpy.known = activeSpy.pin.slice(0, 2);
  advanceSpyStage(
    `🕵 Got the ${activeSpy.obj.emoji} ${activeSpy.obj.name}! Cipher fragment: ${activeSpy.known[0]} ${activeSpy.known[1]} _ _`,
  );
  return true;
}

/** PART 3 — punch the cipher into the van's keypad. */
function openCipherKeypad() {
  const st = spyStage();
  if (!st || st.type !== 'decode' || keypadOpen()) return;
  const frag = activeSpy.pin.split('').map((d, i) => (i < activeSpy.known.length ? d : '_')).join(' ');
  showKeypad({
    title: `🔐 ${activeSpy.code} — cipher van`,
    hint: 'Recovered code:',
    fragments: frag,
    rule: st.ruleText,
    tries: st.tries,
    len: 4,
  }, (entry) => {
    if (entry === spyFx.expectedPin(activeSpy)) {
      hideKeypad();
      advanceSpyStage('🔓 Cipher accepted — the drop coordinates just decrypted.');
      return;
    }
    st.tries--;
    hideKeypad();
    spyAlarm('Wrong cipher — the van screamed.', 'Check the rule on the screen.');
    if (activeSpy && st.tries <= 0) failSpyMission('The keypad locked itself down.');
  }, () => { /* aborted — the van stays put, come back any time */ });
}

/** PART 4 — plant the package on the dead-drop pad. */
function tryPlantDeadDrop() {
  const st = spyStage();
  if (!st || st.type !== 'courier') return false;
  const p = spyPlayerXZ();
  const d = spyFx.objectiveDist(p.x, p.z);
  if (d == null || d > spyFx.focusRadius()) return false;
  advanceSpyStage(`📦 Dead drop planted at ${st.place} with ${fmtClock(st.timeLeft || 0)} to spare!`);
  return true;
}

/** PART 5 — hand the whole file to an agent back on Shadow Key. */
function tryDeliverSpyObject() {
  const st = spyStage();
  if (!st || st.type !== 'extract') return false;
  finishSpyMission();
  return true;
}

function hasSpyBadge() {
  return inventory.includes('spy_badge');
}

function enterSecretMetro() {
  const res = secretMetroFx.tryOpen(hasSpyBadge());
  if (!res.ok) {
    toast('🔒 ACCESS DENIED — Official Spy Badge required! Complete a Shadow Key spy mission first.', 7000);
    return;
  }
  const p = secretMetroFx.enterPos();
  player.spawn(p.x, p.z);
  // force deep platform height (spawn uses groundHeightAt which should hit walkable)
  player.group.position.y = p.y;
  toast('🕵 ACCESS GRANTED — Welcome to SHADOW VAULT. The ultra secret train runs automatically.', 9000);
}

function exitSecretMetro() {
  const p = secretMetroFx.exitPos();
  player.spawn(p.x, p.z);
  player.group.position.y = p.y;
  toast('🚪 Back at the East End subway secret door.', 5000);
}
function checkSpyMission(dt) {
  if (!activeSpy) return;
  const st = spyStage();
  if (!st) return;
  // spyFx.update() ran earlier this frame and reported what happened
  const ev = spyEvents;
  spyEvents = null;
  if (ev) {
    if (ev.spotted) {
      spyAlarm('A guard spotted you!', 'Get out of sight — the upload has to restart.');
      if (!activeSpy) return;
    }
    if (ev.hackDone && spyStage() === st && st.type === 'infiltrate') {
      // the server coughs up the back half of the cipher
      activeSpy.known = activeSpy.pin;
      advanceSpyStage(`📡 Upload complete! Full cipher recovered: ${activeSpy.pin.split('').join(' ')}`);
      return;
    }
    if (ev.timeUp) {
      failSpyMission('The clock ran out.');
      return;
    }
  }
  // the countdown is worth shouting about
  if (st.timeLeft != null && !st.soft) {
    const marks = [120, 60, 30, 10];
    for (const m of marks) {
      if (st.timeLeft <= m && (st.warned || 999) > m) {
        st.warned = m;
        toast(`⏱ ${fmtClock(st.timeLeft)} left to reach ${st.place}!`, 3500);
        break;
      }
    }
  }
  // the banner is a chunk of innerHTML — 10 Hz is plenty for the meters
  spyBannerT += dt;
  if (spyBannerT >= 0.1) { spyBannerT = 0; refreshSpyBanner(); }
}

// --- train management ------------------------------------------------------------------
const MAX_TRAINS = 150;
const trains = [];        // { train, def, controller, permanent? }
let dsFx = null;
let activeEntry = null;

const _stopProbe = new THREE.Vector3();
function stopsFor(table, len) {
  const stops = [];
  for (const st of stations) {
    const s = table.closestS(st.x, st.z);
    table.posAt(s, _stopProbe);
    if (Math.hypot(_stopProbe.x - st.x, _stopProbe.z - st.z) < 26) {
      stops.push({ name: st.name, s: s + len / 2 });
    }
  }
  return stops;
}

// The station stops an autopilot gets on `table`. A train from the automatic spawner
// may carry a plan (e.autoPlan) that keeps only some stations: when trains leave a
// few seconds apart, a line where every train stops everywhere cannot carry them.
// Lamy, New Mexico is a stop for the long-distance passenger trains only (the National Passenger-type ones):
// the Charger and Genesis trains, the Superliners, the Texas Eagle. Everything else runs through.
const LAMY_TRAINS = /amtrak|texas eagle|superliner|charger|genesis|airo/i;
const stopsAtLamy = (def) => !!def && (LAMY_TRAINS.test(def.name || '') || ['charger', 'eagle', 'longsuper', 'e-genesis', 'e-charger'].includes(def.id));
function withLamy(stops, table, len, def) {
  if (!stopsAtLamy(def) || stops.some((st) => st.name === 'Lamy')) return stops;
  const p = lamyFx.places[0], s = table.closestS(p.x, p.z);
  table.posAt(s, _stopProbe);
  if (Math.hypot(_stopProbe.x - p.x, _stopProbe.z - p.z) > 26) return stops;
  return [...stops, { name: 'Lamy', s: s + len / 2 }].sort((a, b) => a.s - b.s);
}
function stopsForEntry(e, table, len) {
  let stops = (table.__stops && table.__stops.length >= 2)
    ? table.__stops.map((st) => ({ name: st.name, s: st.s + len / 2 }))
    : stopsFor(table, len);
  stops = withLamy(stops, table, len, e && e.def);
  if (e && e.yardOrder && e.yardOrder.type === 'rest') return [];          // going to rest: straight to the yard
  const plan = e && e.autoPlan;
  if (plan && plan.keep < 1) {
    stops = stops.filter((st) => {
      let h = plan.seed | 0;
      for (let i = 0; i < st.name.length; i++) h = (Math.imul(h, 31) + st.name.charCodeAt(i)) | 0;
      return ((h >>> 0) % 1000) / 1000 < plan.keep;
    });
  }
  return stops;
}
function autopilotFor(e, train, table) {
  const plan = e && e.autoPlan;
  let cruise = (e.def && e.def.cruise) || 13.41;
  if (e.yardOrder && e.yardOrder.type === 'rest') cruise = Math.max(cruise, Math.min(train.maxSpeed || 18, 22));
  return new NpcController(train, stopsForEntry(e, table, train.length), { cruise, dwell: plan ? plan.dwell : 20 });
}

function clearanceOk(table, sFront, len) {
  const margin = 10;
  const rear = sFront - len;
  for (const e of trains) {
    if (e.train.table !== table) continue;
    if (table.open) {
      if (sFront > e.train.sRear - margin && rear < e.train.sFront + margin) return false;
    } else {
      const d1 = wrap(e.train.sRear - sFront, table.L);
      const d2 = wrap(rear - e.train.sFront, table.L);
      if (d1 < margin || d2 < margin || d1 + d2 > table.L - 1) return false;
    }
  }
  return true;
}

function consistLength(cars) {
  let len = 0;
  for (const c of cars) len += c.length + 1.0;
  return len - 1.0;
}

let mpTrainSeq = 0;
const remoteTrainEntries = new Map(); // netId -> entry (friend trains)
let lastMpTrainSync = 0;

function placeConsist(name, cars, def, table, sFront) {
  const train = new Train(name, table, cars, sFront, def.opts || { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 18 });
  train.cruise = def.cruise || null;          // (the physics sets the engine's power from it)
  train.addToScene(scene);
  const entry = { train, def, controller: null };
  trains.push(entry);
  if (IS_MP) mpShareLocalTrain(entry, true);
  if (badgesFx) badgesFx.count('spawned');
  return entry;
}

// build a consist and tag every car with a rebuild recipe so the save system can restore it
function makeTaggedCars(def) {
  const cars = def.make();
  const recipeGroup = ROSTER.find(r => r.id === def.id) ? 'roster'
    : (ENGINES.find(en => en.id === def.id) ? 'engine' : null);
  cars.forEach((c, i) => {
    if (def.id && def.id.startsWith('car:')) c.recipe = { kind: 'car', id: def.id.slice(4) };
    else if (recipeGroup) c.recipe = { kind: 'consist', group: recipeGroup, id: def.id, i };
  });
  return cars;
}

function spawnConsist(def, dir, station, pad) {
  if (shouldBlockNonARR(station.x, station.z, def.name)) { toast('Only Frontier Railroad trains run in Alaska.'); return; }
  if (trains.filter(e => !e.permanent).length >= MAX_TRAINS) {
    toast('Too many trains! Remove one first.');
    return;
  }
  if (def.mainOnly && station.table !== tableWB && !(pad && pad.eagleYard)) {
    toast('🚄 Bullet trains only depart from main-line stations!');
    return;
  }
  const cars = makeTaggedCars(def);
  const len = consistLength(cars);

  if (pad && pad.eagleYard) {
    const y = pad.eagleYard;
    const body = y.table.__yardBody;
    for (let rear = body.lo + 4; rear + len < body.hi - 4; rear += Math.max(22, len + 8)) {
      const sFront = rear + len;
      if (!clearanceOk(y.table, sFront, len)) continue;
      placeConsist(def.name, cars, def, y.table, sFront);
      toast(`${def.name} is on ${y.name}, facing ${y.way}. Press T to let it run the siding.`);
      return;
    }
    toast('That yard track is full. Use another pad, or drive a train out.');
    return;
  }
  const home = station.table;

  // into the station yard, starting next to the pad. Later pieces line up
  // behind on the same track. They do not jump over to the far main line.
  const yard = yardByStation[station.name];
  if (dir === 1 && yard) {
    const body = yard.table.__yardBody;
    const limit = body ? body.hi - 4 : Math.min(yard.joinS - 40, 200);
    const rear0 = body ? body.lo + 4 : 105;
    for (let rear = rear0; rear + len < limit; rear += Math.max(20, len + 6)) {
      const sFront = rear + len;
      if (!clearanceOk(yard.table, sFront, len)) continue;
      placeConsist(def.name, cars, def, yard.table, sFront);
      toast(`${def.name} is ready in the ${station.name} yard!`);
      return;
    }
  }
  // 2) on the station's own track (spur terminals, eastbound, or yard full).
  // Eastbound Track ② only exists alongside the main line stations.
  const table = home.open ? home : (dir === -1 && home === tableWB ? tableEB : home);
  const baseS = table.closestS(station.x, station.z);
  for (const off of [45, 130, 215, -90]) {
    let sFront = baseS + off + (off > 0 ? len : 0);
    if (table.open) {
      if (sFront > table.L - 10 || sFront - len < 8) continue;
    } else {
      sFront = wrap(sFront, table.L);
      if (branchJoinS.has(table) &&
          wrap(sFront - baseS, table.L) + 25 > wrap(branchJoinS.get(table) - baseS, table.L)) continue;
    }
    if (clearanceOk(table, sFront, len)) {
      placeConsist(def.name, cars, def, table, sFront);
      toast(`${def.name} is ready! Walk over and press E.`);
      return;
    }
  }
  toast('The track is busy here — move a train first!');
}

// --- special yards: trains going in to rest and coming out again ----------------------
// (yards.js lays the tracks out.) A train gets an order:
//   rest  it carries on running until it next comes to its yard, takes its own switch
//         in, rolls to the far end of a free track and shuts down
//   wake  when nothing is parked in front of it, it rolls out and takes up its run
// Passenger trains use the Austin yard, everything else the Houston yard.
const yardMoves = new Set();          // entries on their way in or out
let yardExitSeq = 0;
const PASSENGER_YARD = specialYards[0], FREIGHT_YARD = specialYards[1];
// the Houston yard is on the Houston Line: a train on the main has to take that line first
FREIGHT_YARD.via = { table: tableWB, junction: junctions.find((j) => j.name === 'Houston Junction') || null };
function yardTrackOf(table) {
  for (const y of specialYards) for (const t of y.tracks) if (t.table === table) return t;
  return null;
}
// passenger: most of the cars behind the engine are for people to ride in (they have
// a seat or a walk-in inside). One caboose does not make a freight train a passenger train.
function carsKind(cars) {
  const pax = (c) => !!(c.seat || c.interior);
  const behind = cars.filter((c) => !c.isLoco);
  if (!behind.length) return cars.some(pax) ? 'passenger' : 'freight';      // a railcar on its own
  return behind.filter(pax).length * 2 > behind.length ? 'passenger' : 'freight';
}
const consistKind = (train) => carsKind(train.cars);
const yardForTrain = (train) => (consistKind(train) === 'passenger' ? PASSENGER_YARD : FREIGHT_YARD);
// where the next train on this track would stop: the far end, or behind whatever is there
function yardStopS(t) {
  let stop = t.hi - 1;
  for (const e of trains) {
    if (e.train.track !== t.table) continue;
    const c = e.controller;
    if (c instanceof YardLeave) continue;                       // on its way out: its place is free
    const front = c instanceof YardArrival ? c.stopS : e.train.sFront;
    stop = Math.min(stop, front - e.train.length - 8);
  }
  return stop - (t.reserved || 0);
}
function yardTrackBlocked(t) {       // something parked on it that is not leaving
  for (const e of trains) if (e.train.track === t.table && !(e.controller instanceof YardLeave)) return true;
  return (t.reserved || 0) > 0;
}
// the snuggest track the train fits on, so the long tracks stay free for long trains
function pickYardTrack(yard, len, needClearExit) {
  let best = null, bestRoom = Infinity;
  for (const t of yard.tracks) {
    if (needClearExit && yardTrackBlocked(t)) continue;
    const room = yardStopS(t) - t.lo;
    if (room >= len + 1 && room < bestRoom) { bestRoom = room; best = t; }
  }
  return best;
}
function yardRoomFor(yard, len) { return !!pickYardTrack(yard, len, false); }

// the nose has just gone through the yard switch (checkTransfers)
function enterYard(e) {
  const yr = e.yardRoute;
  yr.track.reserved = Math.max(0, (yr.track.reserved || 0) - yr.hold);
  e.yardRoute = null;
  e.train._hop = null;
  e.controller = new YardArrival(e, yr.yard, yr.track, yr.stopS);
  yardMoves.add(e);
}
function dropYardRoute(e) {
  const yr = e.yardRoute;
  if (!yr) return;
  yr.track.reserved = Math.max(0, (yr.track.reserved || 0) - yr.hold);
  e.yardRoute = null;
  e.train._hop = null;
}
function clearYardOrder(e) {
  dropYardRoute(e);
  e.yardOrder = null;
  if (e.routeJ) { e.routeJ = null; e.train._routeJ = null; }
  e.routeDefault = null; e.train._routeDefault = null;
}
function parkInYard(e, yard) {
  e.train.v = 0;
  e.train.throttleNotch = 0;
  e.controller = null;
  e.resting = yard.key;
  yardMoves.delete(e);
  const wake = e.yardOrder && e.yardOrder.wakeAfter;
  clearYardOrder(e);
  if (wake) e.yardOrder = { type: 'wake' };
  const involved = player.riding && e.train.cars.includes(player.riding);
  if (involved) toast(`💤 ${e.def.name} is resting in the ${yard.name}.`);
}

// Rolls a train from the yard switch to its place on its track.
class YardArrival {
  constructor(entry, yard, track, stopS) {
    this.entry = entry; this.train = entry.train; this.yard = yard; this.track = track;
    this.stopS = stopS; this.cruise = 7;
  }
  update(dt) {
    const tr = this.train, t = this.track;
    const toStop = this.stopS - tr.sFront;
    let target = Math.min(this.cruise, toStop <= 0.3 ? 0 : Math.sqrt(Math.max(0, toStop - 0.2)) + 0.25);
    // a train ahead on my own track
    const a = traffic.nearestAhead(tr.track, tr.sFront, tr, true);
    if (a.gap < 90) target = Math.min(target, a.gap <= 7 ? 0 : Math.sqrt(1.4 * (a.gap - 7)));
    // a train bound for another track whose tail is still on rails we share
    for (const o of yardMoves) {
      const c = o.controller;
      if (o === this.entry || !(c instanceof YardArrival) || c.yard !== this.yard || c.track === t) continue;
      const tail = o.train.sFront - o.train.length;
      if (o.train.sFront > tr.sFront && tail < t.partIn[c.track.i] + 4) {
        const gap = tail - tr.sFront;
        target = Math.min(target, gap <= 8 ? 0 : Math.sqrt(1.4 * (gap - 8)));
      }
    }
    const acc = clamp((target - tr.v) * 0.8, -1.4, 0.6);
    tr.v = clamp(tr.v + acc * dt, 0, this.cruise);
    tr.update(dt);
    if (toStop <= 0.45 && tr.v < 0.08) parkInYard(this.entry, this.yard);
  }
  get nextStop() { return { name: this.yard.name }; }
  get isBoardable() { return Math.abs(this.train.v) < 0.5; }
}

// Rolls a train from its place in the yard out onto the home line. The far throat
// is shared by every track, so trains go through it in the order they were woken.
class YardLeave {
  constructor(entry, yard, track) {
    this.entry = entry; this.train = entry.train; this.yard = yard; this.track = track;
    this.cruise = 9;
    entry.yardExit = { yard, track, order: ++yardExitSeq };
  }
  update(dt) {
    const tr = this.train, t = this.track, me = this.entry.yardExit;
    let target = Math.min(this.cruise, followCap(traffic.lookAhead(tr), 10));
    if (tr.track === t.table) {
      const dEnd = t.table.L - tr.sFront;                        // the tracks share this measure past the fan
      for (const o of yardMoves) {
        const x = o.yardExit;
        if (o === this.entry || !x || x.yard !== this.yard || x.order > me.order || x.track === t) continue;
        let tailEnd;                                             // its tail, measured from the end of its own track
        if (o.train.track === x.track.table) tailEnd = x.track.table.L - (o.train.sFront - o.train.length);
        else {
          const ts = tailOnTable(o.train, x.track.table);
          if (ts === Infinity) continue;                         // right out of the yard
          tailEnd = ts === -Infinity ? 0 : x.track.table.L - ts;
        }
        const share = t.partOut[x.track.i];                      // this close to the end, its rails are my rails
        if (tailEnd > share + 2) {
          // it was woken first and is not through yet: wait where the two tracks meet
          const room = dEnd - (share + 6);
          target = Math.min(target, room <= 0.4 ? 0 : Math.sqrt(1.4 * room));
        } else {
          const gap = dEnd - tailEnd;                            // it is ahead of me on the shared rails
          if (gap > 0) target = Math.min(target, gap <= 9 ? 0 : Math.sqrt(1.4 * (gap - 9)));
        }
      }
    }
    const acc = clamp((target - tr.v) * 0.8, -1.4, 0.8);
    tr.v = clamp(tr.v + acc * dt, 0, this.cruise);
    tr.update(dt);
  }
  get nextStop() { return { name: 'the main line' }; }
  get isBoardable() { return Math.abs(this.train.v) < 0.5; }
}

// --- orders --------------------------------------------------------------------------
// f = { kind: 'any' | 'passenger' | 'freight' | 'id:<roster id>', minCars }
function yardMatches(e, f) {
  if (e.permanent || e.mpRemote || e.dsAi || !e.def) return false;
  const tr = e.train;
  if (tr.cars.filter((c) => !c.isLoco).length < (f.minCars || 0)) return false;
  if (!f.kind || f.kind === 'any') return true;
  if (f.kind === 'passenger' || f.kind === 'freight') return consistKind(tr) === f.kind;
  if (f.kind.startsWith('id:')) return e.def.id === f.kind.slice(3);
  return false;
}
function yardCounts(f) {
  const c = { running: 0, heading: 0, resting: 0 };
  for (const e of trains) {
    if (!yardMatches(e, f)) continue;
    if (e.resting) c.resting++;
    else if ((e.yardOrder && e.yardOrder.type === 'rest') || e.controller instanceof YardArrival) c.heading++;
    else if (e.controller) c.running++;
  }
  return c;
}
function yardRest(f) {
  let n = 0;
  for (const e of trains) {
    if (!yardMatches(e, f) || e.resting || !e.controller) continue;
    if (e.controller instanceof YardArrival) { if (e.yardOrder) e.yardOrder.wakeAfter = false; continue; }
    if (e.yardOrder && e.yardOrder.type === 'rest') continue;
    e.yardOrder = { type: 'rest', yard: yardForTrain(e.train) };
    // Straight home: at every switch it keeps to the line it is on (the Heart Line switch
    // is thrown for the long way west by default, which would add 27 km to the trip),
    // except the switch for the line its yard is on (set in updateYards).
    e.routeDefault = 'main'; e.train._routeDefault = 'main';
    if (e.controller instanceof NpcController) e.controller = autopilotFor(e, e.train, e.train.track);   // non-stop from here
    n++;
  }
  return n;
}
function yardWake(f) {
  let n = 0;
  for (const e of trains) {
    if (!yardMatches(e, f)) continue;
    if (e.resting) { if (!e.yardOrder) { e.yardOrder = { type: 'wake' }; n++; } }
    else if (e.controller instanceof YardArrival) { e.yardOrder = { type: 'rest', wakeAfter: true }; n++; }   // let it park, then come straight out
    else if (e.yardOrder && e.yardOrder.type === 'rest') {                                               // never mind: keep running
      clearYardOrder(e);
      if (e.controller instanceof NpcController) e.controller = autopilotFor(e, e.train, e.train.track);
      n++;
    }
  }
  return n;
}
function yardKindsPresent() {
  const seen = new Map();
  for (const e of trains) {
    if (e.permanent || e.mpRemote || e.dsAi || !e.def || !e.def.id) continue;
    if (!seen.has(e.def.id)) seen.set(e.def.id, e.def.name);
  }
  return [...seen.entries()].map(([id, name]) => ({ id: 'id:' + id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
function yardSummary() {
  return specialYards.map((y) => {
    let resting = 0;
    for (const e of trains) if (e.resting === y.key) resting++;
    let free = 0;
    for (const t of y.tracks) free += Math.max(0, yardStopS(t) - t.lo);
    return { key: y.key, name: y.name, kind: y.kind, resting, free: Math.round(free), tracks: y.tracks.length };
  });
}

// --- no train blocks the line ------------------------------------------------------------
// A train that has stood still for two minutes is given a fresh driver and told to go.
// A train you spawned is never deleted. It stays where you put it.
// One of the railroad's own trains that is still standing is set down again on a clear stretch.
// Left alone: the train you are on or standing beside, trains kept in a yard, a train that has a
// siding or spur to itself, friends' trains, and the Durango & Silverton's own trains.
const STALL_AFTER = 120, STALL_GRACE = 25, STALL_NEAR = 70;
const _stallP = new THREE.Vector3();
const serviceTables = new Set();          // lines that trains run on; any other track is a siding, a spur or a yard
let stalledGone = 0, stalledMoved = 0;
function stallParkedOk(e) {
  const t = e.train.table;
  if (!t) return false;
  if (t.__yardFlat || t.__yardBody || yardTrackOf(t)) return true;
  if (t.__siding || !serviceTables.has(t)) { const arr = byTable.get(t); return !arr || arr.length <= 1; }
  return false;
}
// set a train down again on a clear stretch of the line it is on
function stallRelocate(e) {
  const tr = e.train, t = tr.table, len = tr.length + 12;
  for (let k = 1; k < 16; k++) {
    let sNew = tr.sFront + (t.L * k) / 16;
    if (t.open) { sNew = len + ((sNew - len) % Math.max(1, t.L - len - 20)); if (!(sNew > len && sNew < t.L - 10)) continue; }
    else sNew = wrap(sNew, t.L);
    if (!clearanceOk(t, sNew, len + 60)) continue;
    tr.sFront = sNew; tr.v = 0; tr.link = null; tr.place();
    return true;
  }
  return false;
}
function updateStalled(dt) {
  player.worldPos(_stallP);
  for (let i = trains.length - 1; i >= 0; i--) {
    const e = trains[i], tr = e.train;
    if (e.controller && Math.abs(tr.v) > 2 && tr.table) serviceTables.add(tr.table);
    if (e === activeEntry || e.mpRemote || e.dsAi) { e.stillFor = 0; e.nudged = false; continue; }
    if (Math.abs(tr.v) > 0.25) { e.stillFor = 0; e.nudged = false; continue; }
    const c0 = tr.cars[0] && tr.cars[0].group.position;
    if (c0 && Math.hypot(c0.x - _stallP.x, c0.z - _stallP.z) < STALL_NEAR + tr.length) continue;   // you are right there: the clock waits
    e.stillFor = (e.stillFor || 0) + dt;
    if (e.stillFor < STALL_AFTER) continue;
    if (stallParkedOk(e)) { e.stillFor = STALL_AFTER; e.nudged = false; continue; }
    if (e.permanent && !e.controller) { e.stillFor = STALL_AFTER; continue; }      // a display train: it has no driver and is not ours to move
    if (!e.nudged) {                                   // first: get going again
      e.nudged = true; e.stillFor = STALL_AFTER - STALL_GRACE;
      if (!e.permanent) {
        if (e.resting) e.resting = null;
        if (!(e.yardOrder && e.yardOrder.type === 'rest')) clearYardOrder(e);
        e.controller = autopilotFor(e, tr, tr.track);
      }
      continue;
    }
    if (!e.permanent) { e.stillFor = STALL_AFTER; continue; }   // a train you spawned stays
    e.stillFor = 0; e.nudged = false;
    if (stallRelocate(e)) stalledMoved++;
  }
}

let yardClock = 0, yardWakeGap = 0;
function updateYards(dt) {
  yardWakeGap -= dt;
  yardClock -= dt;
  if (yardClock > 0) return;
  yardClock = 0.25;
  // trains that are out of the yard completely drop off the list
  for (const e of yardMoves) {
    if (!trains.includes(e)) { yardMoves.delete(e); continue; }
    const x = e.yardExit;
    if (x && e.train.track !== x.track.table && tailOnTable(e.train, x.track.table) === Infinity) {
      e.yardExit = null;
      yardMoves.delete(e);
    }
  }
  for (const e of trains) {
    const o = e.yardOrder;
    if (!o) continue;
    const train = e.train;
    if (o.type === 'rest' && !e.yardRoute && e.controller instanceof NpcController) {
      const y = o.yard;
      if (!y) continue;
      if (train.track === y.home) {
        const d = y.home.open ? y.homeIn - train.sFront : wrap(y.homeIn - train.sFront, y.home.L);
        if (d > 45 && d < 420) {
          const t = pickYardTrack(y, train.length, false);
          if (t) {
            const stopS = yardStopS(t), hold = train.length + 8;
            t.reserved = (t.reserved || 0) + hold;
            e.yardRoute = { table: y.home, s: y.homeIn, target: { table: t.table, s: t.sEntry }, yard: y, track: t, stopS, hold };
            train._hop = e.yardRoute;
          } else if (!o.told) {
            o.told = true;
            toast(`The ${y.name} has no track long enough free for ${e.def.name}. It keeps running.`, 5000);
          }
        }
      } else if (y.via && y.via.junction && train.track === y.via.table) {
        if (!e.routeJ) e.routeJ = new Map();
        e.routeJ.set(y.via.junction, 'branch');                 // take the line the yard is on
        train._routeJ = e.routeJ;
      }
    } else if (o.type === 'wake' && e.resting && yardWakeGap <= 0) {
      const t = yardTrackOf(train.track);
      if (!t) { e.resting = null; e.yardOrder = null; continue; }
      // only when nothing ahead of it on its track is staying put
      let blocked = false;
      for (const q of trains) {
        if (q === e || q.train.track !== t.table) continue;
        if (q.train.sFront > train.sFront && !(q.controller instanceof YardLeave)) { blocked = true; break; }
      }
      if (blocked) continue;
      e.resting = null;
      e.yardOrder = null;
      e.controller = new YardLeave(e, t.yard, t);
      yardMoves.add(e);
      yardWakeGap = 4;                                         // a few seconds between departures
    }
  }
}

// --- the automatic train spawner (N) ------------------------------------------------
// spawner.js owns the panel and the timer; this is the part that puts a train on
// the yard track. A train is built once and then waits (autoPending) until the
// track where it will stand is empty, so a busy yard never stacks trains up.
const AUTO_YARDS = [
  { key: 'auto', label: 'Passenger: Austin yard · Freight: Houston yard' },
  { key: 'austin-passenger', label: 'Passenger yard' },
  { key: 'houston-freight', label: 'Freight yard' },
  { key: 'Austin', label: 'Austin station' },
  { key: 'Bandera Junction', label: 'Bandera station' },
  { key: 'Bonneville', label: 'Bonneville station' },
];
let autoPending = null;            // { def, cars, len, yard } built, waiting for room
function autoStandingRoom(yard, len) {
  const body = yard.table.__yardBody;
  const frontMax = yard.joinS - 28;                 // stay clear of the main at the far switch
  let rear = body.lo + 4;
  if (rear + len > frontMax) rear = frontMax - len; // a long train reaches back toward the near switch
  if (rear < 26) return null;                       // too long to stand clear of both switches
  return { rear, front: rear + len };
}
function autoYardClear(yard, rear, front) {
  for (const e of trains) {
    const t = e.train;
    if (t.track === yard.table) {
      if (t.sFront > rear - 10 && t.sRear < front + 10) return false;
    } else if (t.link && tailOnTable(t, yard.table) < front + 10) return false;
  }
  return true;
}
function autoSpawnPool() {
  return visibleRoster(null).filter((d) => !d.__autoTooLong);
}
// How much of the timetable a spawned train keeps, from the gap between trains.
// A stop costs the trains behind about 45 s, so: under ~10 s apart nobody stops,
// at 30 s about every second station, from about a minute up every station.
function autoPlanFor(gap) {
  const keep = clamp((gap - 9) / 44, 0, 1);
  return { keep: keep > 0.97 ? 1 : keep, seed: (Math.random() * 0x7fffffff) | 0, dwell: Math.round(clamp(gap * 0.5, 8, 20)) };
}
// A spawned train for a special yard appears at the far end of an empty track and is
// woken at once, so it leaves through the yard's throat like any other train there.
function autoSpawnSpecial(yardKey, wanted, opts) {
  if (trains.filter((e) => !e.permanent).length >= MAX_TRAINS) { autoPending = null; return { ok: false, why: 'full' }; }
  if (autoPending && (autoPending.yardKey !== yardKey || (wanted && autoPending.def !== wanted))) autoPending = null;
  const longest = (y) => Math.max(...y.tracks.map((t) => t.length));
  for (let tries = 0; !autoPending && tries < 8; tries++) {
    const pool = autoSpawnPool();
    const def = wanted || pool[Math.floor(Math.random() * pool.length)];
    if (!def) return { ok: false, why: 'none' };
    const cars = makeTaggedCars(def);
    const len = consistLength(cars);
    const kind = carsKind(cars);
    const yard = yardKey === 'auto' ? (kind === 'passenger' ? PASSENGER_YARD : FREIGHT_YARD) : specialYards.find((y) => y.key === yardKey);
    if (!yard) return { ok: false, why: 'none' };
    if (len + 2 > longest(yard)) {                  // no track in that yard is long enough
      if (wanted) return { ok: false, why: 'none' };
      continue;
    }
    autoPending = { def, cars, len, yard, yardKey };
  }
  if (!autoPending) return { ok: false, why: 'none' };
  const { def, cars, len, yard } = autoPending;
  const t = pickYardTrack(yard, len, true);
  if (!t) return { ok: false, why: 'busy' };
  const front = yardStopS(t);
  for (const e of trains) {                          // nothing may be rolling through the spot either
    if (e.train.track === t.table && e.train.sFront > front - len - 10 && e.train.sFront - e.train.length < front + 10) return { ok: false, why: 'busy' };
  }
  autoPending = null;
  const entry = placeConsist(def.name, cars, def, t.table, front);
  entry.auto = true;
  entry.distant = true;
  if (opts.gap != null) entry.autoPlan = autoPlanFor(opts.gap);
  entry.resting = yard.key;
  entry.yardOrder = { type: 'wake' };
  return { ok: true, name: def.name };
}
function autoSpawnTrain(yardKey, wanted, opts = {}) {
  if (yardKey === 'auto' || specialYards.some((y) => y.key === yardKey)) return autoSpawnSpecial(yardKey, wanted, opts);
  const yard = yardByStation[yardKey];
  if (!yard) return { ok: false, why: 'none' };
  if (trains.filter((e) => !e.permanent).length >= MAX_TRAINS) { autoPending = null; return { ok: false, why: 'full' }; }
  if (autoPending && (autoPending.yardKey || autoPending.yard !== yard || (wanted && autoPending.def !== wanted))) autoPending = null;
  for (let tries = 0; !autoPending && tries < 8; tries++) {
    const pool = autoSpawnPool();
    const def = wanted || pool[Math.floor(Math.random() * pool.length)];
    if (!def || def.__autoTooLong) return { ok: false, why: 'none' };
    const cars = makeTaggedCars(def);
    const len = consistLength(cars);
    if (!autoStandingRoom(yard, len)) {
      def.__autoTooLong = true;                     // never fits a station yard: leave it out of the mix
      if (wanted) return { ok: false, why: 'none' };
      continue;
    }
    autoPending = { def, cars, len, yard };
  }
  if (!autoPending) return { ok: false, why: 'none' };
  const { def, cars, len } = autoPending;
  const spot = autoStandingRoom(yard, len);
  if (!autoYardClear(yard, spot.rear, spot.front)) return { ok: false, why: 'busy' };
  autoPending = null;
  const entry = placeConsist(def.name, cars, def, yard.table, spot.front);
  entry.controller = new YardDeparture(entry.train, yard);
  entry.auto = true;                                // so "Remove spawned trains" can find it
  if (opts.gap != null) entry.autoPlan = autoPlanFor(opts.gap);
  entry.distant = true;                             // far away: hidden and stepped a few times a second
  return { ok: true, name: def.name };
}
function autoSpawnedCount() {
  let n = 0;
  for (const e of trains) if (e.auto) n++;
  return n;
}
function removeAutoSpawned() {
  autoPending = null;
  let n = 0;
  for (const e of trains.slice()) {
    if (!e.auto) continue;
    if (e === activeEntry || (player.riding && e.train.cars.includes(player.riding))) continue;   // not the one you are on
    removeTrain(e, { silent: true });
    n++;
  }
  return n;
}

// 🎂 the Birthday Train — summoned with a keypress, driven by you. Same shape as
// a ROSTER def; isBirthday tags it for the party horn & confetti.
const BIRTHDAY_DEF = {
  id: 'birthday', name: 'Birthday Train', desc: 'Your very own party on rails', color: '#ff5fb0',
  isBirthday: true, make: () => buildBirthdayConsist(),
  opts: { maxAccel: 0.6, maxBrake: 1.55, maxSpeed: 18 }, cruise: 13,
};
// the big drivable loops the Birthday Train can appear on (nearest to you wins)
const BIRTHDAY_SUMMON_TABLES = [
  tableWB, tableEB, tableShort, tableHigh, tableWoods, tableSummit, tableCoast,
  tableSouth, tableTelluride, tableNorthstar, tableHouston2, tableWimberley,
  tableGulf2, tablePecos, tableArizona, tableAspen,
  newYorkFx.table,
  ...(newYorkFx.lines || []).map((ln) => ln.table),
];
const _bSpawn = new THREE.Vector3();

function summonBirthdayTrain() {
  if (mode !== 'walk') { toast('🎂 Hop off first, then press K for the Birthday Train!'); return; }
  // always bring a fresh one right to you — clear any existing birthday train
  const existing = trains.find(e => e.def && e.def.isBirthday);
  if (existing) removeTrain(existing);
  if (trains.filter(e => !e.permanent).length >= MAX_TRAINS) {
    toast('Too many trains! Remove one, then press K.');
    return;
  }
  player.worldPos(_pw);
  // pick the closest summonable loop to where you're standing
  let table = null, baseS = 0, bestD = Infinity;
  for (const t of BIRTHDAY_SUMMON_TABLES) {
    const s = t.closestS(_pw.x, _pw.z);
    t.posAt(s, _bSpawn);
    const d = Math.hypot(_bSpawn.x - _pw.x, _bSpawn.z - _pw.z);
    if (d < bestD) { bestD = d; table = t; baseS = s; }
  }
  if (!table) { toast('No track nearby for the Birthday Train!'); return; }
  const cars = buildBirthdayConsist();
  const len = consistLength(cars);
  // place it just ahead of the nearest point, nudging along until it fits
  let placed = null;
  for (const off of [len + 10, len + 70, len + 140, len + 220]) {
    const sFront = wrap(baseS + off, table.L);
    if (clearanceOk(table, sFront, len)) {
      placed = placeConsist(BIRTHDAY_DEF.name, cars, BIRTHDAY_DEF, table, sFront);
      break;
    }
  }
  if (!placed) { toast('🎈 The track here is busy — move a train and try again!'); return; }
  enterDrive(placed);
  // a pop of confetti and the jingle right where the loco appears
  const loco = placed.train.loco.group;
  birthdayFx.burst(loco.position.x, loco.position.y + 4, loco.position.z, 80);
  birthdayHorn();
  toast('🎂🎈 Happy Birthday! You\'re driving the Birthday Train — W to go, H for the party horn!', 6000);
}

// 🇺🇸 warp aboard the America-250 Liberty Bullet wherever it is on the loop —
// you ride along in the open parade car (E to hop off, C for the roof).
function boardAmerica250() {
  if (mode !== 'walk') { toast('🇺🇸 Hop off first, then press Y for the Liberty Bullet!'); return; }
  const entry = trains.find(e => e.def && e.def.isAmerica250);
  if (!entry) {
    toast(isAmerica250Season()
      ? "🇺🇸 The Liberty Bullet isn't on the rails right now — try again in a moment."
      : '🇺🇸 The Liberty Bullet only runs June 18 – July 7!');
    return;
  }
  // prefer the open parade car (great fireworks view); fall back to any seat
  const ridable = entry.train.cars.filter(c => c.seat);
  const car = ridable.find(c => c === entry.train.cars[3]) || ridable[0] || entry.train.cars[0];
  player.group.visible = true;
  player.board(car);
  activeEntry = null;
  setMode('ride');
  america250Fx.burst(car.group.position.x, car.group.position.y + 8, car.group.position.z, 1);
  try { patrioticHorn(); } catch (e) { /* audio not ready */ }
  toast('🇺🇸🎆 Aboard the Liberty Bullet! Enjoy the parade — E to hop off, C for the roof.', 6000);
}

function boardUsgp() {
  if (mode !== 'walk' && mode !== 'ride') { toast('Hop off first, then press G and pick the USGP Special.'); return; }
  const entry = trains.find((e) => e.def && e.def.isUsgp);
  if (!entry) {
    toast(isUsgpSeason()
      ? 'The USGP Special is not on the rails right now.'
      : 'The USGP Special left on October 26.');
    return;
  }
  const ridable = entry.train.cars.filter((c) => c.seat);
  const car = ridable[0] || entry.train.cars[0];
  player.group.visible = true;
  player.board(car);
  activeEntry = null;
  setMode('ride');
  toast('🏎 Aboard the USGP Special! It glows at night and leaves October 26. E to hop off.', 6000);
}

function attachCar(carDef) {
  const yardTrack = currentPad && currentPad.eagleYard ? currentPad.eagleYard.table : null;
  const yard = yardTrack ? null : (currentPad ? yardByStation[currentPad.station.name] : null);
  let e = null;
  const onTable = yardTrack || (yard && yard.table);
  if (onTable) {
    player.worldPos(_pw);
    let bd = 160;
    for (const en of trains) {
      if (en.permanent || en.train.table !== onTable || Math.abs(en.train.v) > 0.5) continue;
      const p = en.train.loco.group.position;
      const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
      if (d < bd) { bd = d; e = en; }
    }
  }
  if (!e) e = nearestEntry(95, false);
  if (e && !e.permanent && Math.abs(e.train.v) <= 0.5 && e.train.cars.length < 14) {
    // a stopped train is here — couple straight onto it like always
    const car = carDef.make();
    car.recipe = { kind: 'car', id: carDef.id };
    if (e.train.table.open && e.train.sFront - (e.train.length + car.length + 1) < 3) {
      toast('No room behind the train for another car!');
      return;
    }
    e.train.addCar(car);
    scene.add(car.group);
    if (IS_MP) mpShareLocalTrain(e, true);
    toast(`${carDef.name} coupled to ${e.def.name}!`);
    return;
  }
  if (e && e.permanent) { toast("You can't add cars to that train!"); return; }
  // no train around? park the car on the rails by itself — back a train
  // into it later to couple it up!
  if (currentPad) {
    spawnConsist({
      id: 'car:' + carDef.id, name: carDef.name, desc: 'standing car', color: carDef.color || '#c9cdd4',
      make: () => [carDef.make()], opts: { maxAccel: 0.3, maxBrake: 1.2, maxSpeed: 18 },
    }, 1, currentPad.station, currentPad);
    toast(`${carDef.name} parked on the track — back a train into it to couple!`);
  } else {
    toast('No stopped train nearby to couple to!');
  }
}

function uncoupleLast() {
  const e = nearestEntry(95, false);
  if (!e || e.permanent) { toast('No train nearby.'); return; }
  const train = e.train;
  if (train.cars.length <= 1) { toast("Can't uncouple the locomotive!"); return; }
  // where the last car sits right now — it stays exactly there
  const lastCar = train.cars[train.cars.length - 1];
  const carFrontS = train.sFront - (train.length - lastCar.length);
  const car = train.removeLastCar();
  train.place();
  const cutS = train.track.open
    ? Math.max(car.length + 3.2, carFrontS)
    : wrap(carFrontS, train.track.L);
  const cut = new Train('Standing car', train.track, [car], cutS, {});
  cut.place();
  const cutEntry = {
    train: cut, controller: null,
    def: { id: 'cut', name: 'Standing car', desc: 'set out on the track', color: '#c9cdd4' },
  };
  trains.push(cutEntry);
  if (IS_MP) {
    mpShareLocalTrain(e, true);
    mpShareLocalTrain(cutEntry, true);
  }
  toast('🔗 Car set out on the track — back into it to pick it up again!');
}

function removeTrain(entry, { silent = false } = {}) {
  if (!entry || entry.permanent) return;
  dropYardRoute(entry);
  yardMoves.delete(entry);
  if (IS_MP && entry.mpLocalId && !entry.mpRemote) {
    try { removeNetTrain(entry.mpLocalId); } catch (e) { /* ignore */ }
  }
  for (const car of entry.train.cars) scene.remove(car.group);
  const i = trains.indexOf(entry);
  if (i >= 0) trains.splice(i, 1);
  if (entry.delBtn && entry.delBtn.parent) entry.delBtn.parent.remove(entry.delBtn);
  if (!silent) toast(`${entry.def.name} sent back to the roundhouse.`);
}

// --- multiplayer: share trains you spawn / ride so friends can see them ----------
function mpRecipeGroup(def) {
  if (!def || !def.id) return null;
  if (ROSTER.some(r => r.id === def.id)) return 'roster';
  if (typeof ENGINES !== 'undefined' && ENGINES.some(en => en.id === def.id)) return 'engine';
  return null;
}

function mpShareLocalTrain(entry, force) {
  if (!IS_MP || !entry || entry.mpRemote || entry.permanent) return;
  if (!entry.mpLocalId) entry.mpLocalId = 't' + (++mpTrainSeq);
  // tableKeyOf is defined later in this file (function decl — available at runtime)
  const tk = tableKeyOf(entry.train.track);
  if (!tk) return;
  const group = mpRecipeGroup(entry.def);
  const cars = entry.train.cars.map((c, i) => {
    if (c.recipe) return c.recipe;
    if (group && entry.def.id) return { kind: 'consist', group, id: entry.def.id, i };
    return null;
  });
  publishNetTrain(entry.mpLocalId, {
    _force: !!force,
    tk,
    s: +entry.train.sFront || 0,
    v: +entry.train.v || 0,
    rev: !!entry.train.reverse,
    flip: !!entry.train.flipped,
    thr: entry.train.throttleNotch | 0,
    der: entry.train.derailed ? entry.train.derailed.side : 0,      // off the rails (and which way it went over)
    opts: {
      maxAccel: entry.train.maxAccel,
      maxBrake: entry.train.maxBrake,
      maxSpeed: entry.train.maxSpeed,
    },
    def: {
      id: (entry.def && entry.def.id) || 'train',
      name: (entry.def && entry.def.name) || entry.train.name || 'Train',
      color: (entry.def && entry.def.color) || '#f2c12e',
      mainOnly: !!(entry.def && entry.def.mainOnly),
      isBirthday: !!(entry.def && entry.def.isBirthday),
    },
    cars,
    driving: mode === 'drive' && activeEntry === entry,
    riding: !!(player.riding && entry.train.cars.includes(player.riding)),
  });
}

function mpCarsFromNet(data) {
  if (data.def && (data.def.isBirthday || data.def.id === 'birthday')) {
    try { return buildBirthdayConsist(); } catch (e) { /* fall through */ }
  }
  let cars = (data.cars || []).map(buildCarFromRecipe).filter(Boolean);
  if (!cars.length && data.def && data.def.id) {
    const def = ROSTER.find(d => d.id === data.def.id)
      || ENGINES.find(d => d.id === data.def.id)
      || null;
    if (def && def.make) {
      cars = def.make();
      const group = mpRecipeGroup(def);
      if (group) {
        cars.forEach((c, i) => { c.recipe = { kind: 'consist', group, id: def.id, i }; });
      }
    }
  }
  return cars;
}

function mpSpawnRemoteTrain(data) {
  const table = tableFromKey(data.tk);
  if (!table) return null;
  const cars = mpCarsFromNet(data);
  if (!cars.length) return null;
  const len = consistLength(cars);
  const sFront = table.open
    ? clamp(data.s, len + 3, table.L - 1)
    : wrap(data.s, table.L);
  const opts = data.opts || { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 18 };
  const name = (data.def && data.def.name) || 'Friend train';
  const train = new Train(name, table, cars, sFront, opts);
  train.reverse = !!data.rev;
  train.flipped = !!data.flip;
  train.v = +data.v || 0;
  train.throttleNotch = data.thr | 0;
  train.addToScene(scene);
  train.place();
  const defMatch = ROSTER.find(d => d.id === (data.def && data.def.id))
    || ENGINES.find(d => d.id === (data.def && data.def.id));
  const entry = {
    train,
    controller: null,
    permanent: true,   // friends can't delete your train with the ✕
    mpRemote: true,
    mpNetId: data.netId,
    mpOwnerId: data.ownerId,
    def: defMatch || {
      id: (data.def && data.def.id) || 'remote',
      name,
      desc: data.ownerName ? `Driven by ${data.ownerName}` : 'Friend train',
      color: (data.def && data.def.color) || '#c9cdd4',
      mainOnly: !!(data.def && data.def.mainOnly),
      isBirthday: !!(data.def && data.def.isBirthday),
    },
  };
  trains.push(entry);
  return entry;
}

function mpApplyRemotePose(entry, data) {
  const table = tableFromKey(data.tk);
  if (!table) return;
  // Track change (switched to a branch) — re-home the consist
  if (entry.train.track !== table) entry.train.track = table;
  entry.train.sFront = table.open
    ? clamp(data.s, 0.1, table.L - 0.1)
    : wrap(data.s, table.L);
  entry.train.v = +data.v || 0;
  entry.train.reverse = !!data.rev;
  entry.train.flipped = !!data.flip;
  entry.train.throttleNotch = data.thr | 0;
  // a friend's train that has come off the rails lies on its side here too, and stands up again when they re-rail it
  if ((data.der | 0) && !entry.train.derailed) entry.train.derailed = { t: 0, side: data.der | 0 };
  else if (!(data.der | 0) && entry.train.derailed) entry.train.rerail();
  // Rebuild if car count / recipes changed (coupled or uncoupled)
  const want = (data.cars || []).map(c => c && (c.id || c.kind + (c.i ?? ''))).join('|');
  const have = entry.train.cars.map(c => c.recipe && (c.recipe.id || c.recipe.kind + (c.recipe.i ?? ''))).join('|');
  if (want && want !== have && (data.cars || []).length) {
    const newCars = mpCarsFromNet(data);
    if (newCars.length) {
      for (const c of entry.train.cars) scene.remove(c.group);
      entry.train.cars = newCars;
      entry.train.carOffsets = [];
      let off = 0, total = 0;
      for (const c of newCars) {
        entry.train.carOffsets.push(off + c.length / 2);
        off += c.length + 1.0;
        total += c.length + 1.0;
      }
      entry.train.length = total - 1.0;
      for (const c of newCars) scene.add(c.group);
    }
  }
  entry.train.place();
}

function mpSyncRemoteTrains(list) {
  const myId = MP_SESSION.playerId;
  const seen = new Set();
  for (const data of list) {
    if (!data || !data.netId) continue;
    if (data.ownerId === myId) continue; // we already simulate our own
    seen.add(data.netId);
    let entry = remoteTrainEntries.get(data.netId);
    if (!entry || trains.indexOf(entry) < 0) {
      entry = mpSpawnRemoteTrain(data);
      if (entry) remoteTrainEntries.set(data.netId, entry);
    } else {
      mpApplyRemotePose(entry, data);
    }
  }
  for (const [netId, entry] of [...remoteTrainEntries.entries()]) {
    if (seen.has(netId)) continue;
    // Friend removed the train or left
    for (const car of entry.train.cars) scene.remove(car.group);
    const i = trains.indexOf(entry);
    if (i >= 0) trains.splice(i, 1);
    remoteTrainEntries.delete(netId);
  }
}

function mpPublishAllLocalTrains(force) {
  if (!IS_MP || !isMultiplayerActive()) return;
  for (const e of trains) {
    if (e.permanent || e.mpRemote) continue;
    mpShareLocalTrain(e, force);
  }
}

// a tiny red ✕ button on the back of every train — click it to delete the train.
// It rides on the rear of the LAST car, so it follows coupling/uncoupling.
const delBtnGeo = mergeParts([
  { geo: new THREE.BoxGeometry(0.42, 0.42, 0.07), color: 0xc92a2a },                            // red plate
  { geo: new THREE.BoxGeometry(0.3, 0.07, 0.05), color: 0xffffff, z: -0.04, rz: Math.PI / 4 },  // the ✕
  { geo: new THREE.BoxGeometry(0.3, 0.07, 0.05), color: 0xffffff, z: -0.04, rz: -Math.PI / 4 },
]);
function refreshDeleteButtons() {
  for (const e of trains) {
    if (e.permanent) continue;
    const last = e.train.cars[e.train.cars.length - 1];
    if (!e.delBtn) {
      e.delBtn = new THREE.Mesh(delBtnGeo, PART_MAT);
      e.delBtn.userData.entry = e;
    }
    if (e._delCar !== last) {
      e._delCar = last;
      last.group.add(e.delBtn);
      e.delBtn.position.set(0, 1.75, -(last.length / 2 + 0.2));
    }
  }
}

function nearestEntry(maxD = 70, excludeActive = true) {
  player.worldPos(_pw);
  let best = null, bd = maxD;
  for (const e of trains) {
    if (excludeActive && mode === 'drive' && e === activeEntry) continue;
    const p = e.train.loco.group.position;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// --- the Railway Museum exhibits ----------------------------------------------------
// Each is a real Train parked forever on its own isolated display track: no
// controller and v=0, so the frame loop never drives, couples or transfers it,
// yet the normal boarding code lets visitors climb into the cabs and step inside
// the coach. buildMuseum() handed us the track point-lists + car lists.
for (const ex of museumFx.exhibits) {
  const table = new OpenTrack(ex.points);
  scene.add(buildTrackMeshes(table, { closed: false }));
  const train = new Train(ex.name, table, ex.cars, ex.sFront, { maxSpeed: 0 });
  train.addToScene(scene);
  trains.push({ train, def: ex.def, permanent: true });
}

// rare trains parked in the underground bores — drive one out with R to reverse
for (const vault of connectors.vaults) {
  const cars = vault.train === 'gold'
    ? buildGoldCastleConsist()
    : vault.train === 'daylight'
      ? [buildDaylightLoco(), buildDaylightTender(), buildDaylightCoach(), buildDaylightCoach(), buildDaylightObs()]
      : [buildBigBoy(), buildBigBoyTender(), buildBoxcar(0x5a5a60), buildCaboose()];
  const train = new Train(vault.name, vault.siding.table, cars, vault.siding.parkS, { maxSpeed: 24 });
  train.addToScene(scene);
  trains.push({
    train,
    def: { id: 'rare-' + vault.train, name: vault.name, desc: 'Hidden underground', color: '#f2c12e' },
  });
}

// --- the autonomous subway -----------------------------------------------------------
const subwayDef = { id: 'subway', name: 'Austin Metro', desc: 'Fully autonomous', color: '#7fd4ff', cruise: 15 };
{
  const metro = (n, ends) => buildMetroCar({ name: 'AUSTIN METRO', number: 'AM ' + n, body: 0xf4f5f3, band: 0x2a5bd7, stripe: 0xf2b211, text: 0x14284a, dest: ['AUSTIN METRO', 'AUSTIN METRO'], note: 'Union Stn · Capitol · Garage · East End · Four Seasons · Congress · West End', ends });
  const cars = [metro('101', ['nose', 'flat']), metro('102', ['flat', 'flat']), metro('103', ['flat', 'nose'])];   // gfx/metrocar.js: a driverless metro
  const train = new Train('Austin Metro', subwayFx.table, cars, 120, { maxSpeed: 17 });
  train.addToScene(scene);
  const controller = new NpcController(train,
    subwayFx.stops.map(st => ({ name: st.name, s: st.s + train.length / 2 })),
    { cruise: 15, dwell: 10 });
  trains.push({ train, def: subwayDef, controller, permanent: true });
}
// --- New York subway lines (4 loops: Broadway + Lexington + 7 + A) -------------
{
  const nyLines = newYorkFx.lines || [];
  const lineTrains = [
    // Broadway (2 consists)
    { lineId: 'broadway', name: 'Broadway Local', color: '#ee352e', stripe: 0xee352e, nCars: 3, cruise: 14, maxSpeed: 16, startFrac: 0.1, dwell: 12 },
    { lineId: 'broadway', name: 'Broadway Express', color: '#ff6319', stripe: 0xff6319, nCars: 3, cruise: 15, maxSpeed: 17, startFrac: 0.55, dwell: 9 },
    // Lexington Ave (green)
    { lineId: 'lexington', name: 'Lexington Local', color: '#00933c', stripe: 0x00933c, nCars: 3, cruise: 13, maxSpeed: 16, startFrac: 0.2, dwell: 11 },
    // 7 Flushing (purple)
    { lineId: 'seven', name: '7 Flushing', color: '#b933ad', stripe: 0xb933ad, nCars: 3, cruise: 12, maxSpeed: 15, startFrac: 0.15, dwell: 10 },
    // A Train (blue) — airport connector
    { lineId: 'atrain', name: 'A Train', color: '#0039a6', stripe: 0x0039a6, nCars: 3, cruise: 14, maxSpeed: 17, startFrac: 0.25, dwell: 11 },
  ];
  for (const spec of lineTrains) {
    const line = nyLines.find((ln) => ln.id === spec.lineId) || nyLines[0];
    if (!line) continue;
    const cars = [buildNySubwayCar({ isFront: true, stripe: spec.stripe })];
    for (let i = 0; i < spec.nCars - 1; i++) cars.push(buildNySubwayCar({ stripe: spec.stripe }));
    // fallback if stock8 export missing shape
    if (!cars[0]) {
      cars.length = 0;
      cars.push(buildSubwayCar(true), buildSubwayCar(false), buildSubwayCar(false));
    }
    const startS = (spec.startFrac || 0.1) * line.table.L;
    const train = new Train(spec.name, line.table, cars, startS, { maxSpeed: spec.maxSpeed });
    train.addToScene(scene);
    const controller = new NpcController(train,
      line.stops.map((st) => ({ name: st.name, s: st.s + train.length / 2 })),
      { cruise: spec.cruise, dwell: spec.dwell });
    trains.push({
      train,
      def: {
        id: 'ny-' + spec.lineId + '-' + spec.name.replace(/\s+/g, '').toLowerCase(),
        name: spec.name,
        desc: `NYC subway · ${line.name}`,
        color: spec.color,
        cruise: spec.cruise,
      },
      controller,
      permanent: true,
    });
  }
}
// --- ULTRA TOP SECRET Shadow Metro (auto-runs from Shadow Vault) ---------------------
const shadowMetroDef = {
  id: 'shadowmetro', name: 'Shadow Metro',
  desc: 'Ultra top secret · Spy Badge only', color: '#3de0ff', cruise: 16,
};
{
  const cars = buildShadowMetroConsist();
  const L = secretMetroFx.table.L;
  // temporary start; we re-seat ~55 m before the Vault stop once length is known
  const train = new Train('Shadow Metro', secretMetroFx.table, cars, secretMetroFx.stops[0].s, { maxSpeed: 18 });
  const npcStops = secretMetroFx.stops.map(st => ({ name: st.name, s: st.s + train.length / 2 }));
  train.sFront = ((npcStops[0].s - 55) % L + L) % L;
  train.place();
  train.addToScene(scene);
  const controller = new NpcController(train, npcStops, { cruise: 16, dwell: 14 });
  trains.push({ train, def: shadowMetroDef, controller, permanent: true, secret: true });
}
// the Pecos Valley ore train: a little freight forever working the badlands
{
  const cars = [buildOreLoco(), buildOreHopper(0), buildOreHopper(1), buildOreHopper(2), buildCaboose()];
  const train = new Train('Pecos Valley Ore', tablePecos, cars, 60, { maxSpeed: 11 });
  train.addToScene(scene);
  const stops = [
    { name: 'Pecos Junction', s: tablePecos.closestS(-1950, 1050) + train.length / 2 },
    { name: 'Rattlesnake Flats', s: tablePecos.closestS(-2400, 1650) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 9, dwell: 12 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'pecosore', name: 'Pecos Valley Ore', desc: 'Badlands short line', color: '#b05c38', cruise: 9 },
  });
}
// the Snowmass Railway: two little bright trains going round between Aspen's airport and Aspen (aspenline.js). A
// small steam engine and three short wooden coaches with open end platforms: you can walk the whole train.
for (const [k, look] of [{ boiler: 0x1f9a4a, cab: 0xc8102e, tender: 0xc8102e, number: '1' }, { boiler: 0x0055bf, cab: 0xf2c12e, tender: 0xf2c12e, number: '2' }].entries()) {
  const engine = buildSteamer({
    length: 8.2, bogieSpacing: 4.6, rB: 0.72, yB: 2.1, zSmoke: 3.1, zCab: -2.2, cabLen: 1.8, fireLen: 1.3,
    drivers: { r: 0.6, zs: [-1.2, 0.25], main: 1 }, lead: { r: 0.32, zs: [2.45] },
    stack: 'capped', domes: [{ z: 1.5, r: 0.3, h: 0.4, brass: true }, { z: 0.1, r: 0.34, h: 0.46, brass: true }],
    headlight: 'round', pilot: 'cow', gear: false, colors: { boiler: look.boiler, cab: look.cab, wheels: 'red' }, number: look.number,
  });
  const tender = buildSteamTender({ length: 4.6, bogieSpacing: 2.6, color: look.tender, stripe: [0xf2c12e, 1.7, 1.78], load: 'coal', number: look.number, height: 2.4 });
  const coach = (color, number, kind) => buildWoodCoach({ length: 8.6, bogieSpacing: 5.6, color, roof: 0x2a2c30, number, ...(kind ? { kind } : {}) });
  const cars = [engine, tender, coach(0xc8102e, look.number + '1'), coach(0x0055bf, look.number + '2', 'snack'), coach(0xf2c12e, look.number + '3')];
  const train = new Train('Snowmass Railway No. ' + look.number, tableAspenLine, cars, 20, { maxSpeed: 10, maxAccel: 0.5, maxBrake: 1.4 });
  const off = (st, sd) => tableAspenLine.closestS(st.x - st.uz * 4 * sd, st.z + st.ux * 4 * sd);
  const stops = [
    { name: 'Aspen', s: off(ASPEN_LINE.top, 1) + train.length / 2 },                  // on the track going down
    { name: 'Aspen Airport', s: off(ASPEN_LINE.bottom, -1) + train.length / 2 },      // on the track going up, after the loop
  ];
  train.sFront = ((stops[k].s - 30) % tableAspenLine.L + tableAspenLine.L) % tableAspenLine.L;      // one starts at each end
  train.place();
  train.addToScene(scene);
  trains.push({
    train, controller: new NpcController(train, stops, { cruise: 8, dwell: 30 }), permanent: true,
    def: { id: 'snowmass' + look.number, name: 'Snowmass Railway No. ' + look.number, desc: 'The little train from Aspen\'s airport up to Aspen', color: '#1f9a4a', cruise: 8 },
  });
}
// the Telluride Airport Railway: two trains in Durango & Silverton colours behind a diesel, round and round between
// the airport and Telluride (tellurideline.js). Airport, Telluride, Durango Halt on the way back, Airport.
for (const k of [0, 1]) {
  const cars = [buildDsDiesel(k ? '103' : '102'), buildDSCoach(), buildDSSnackCar(), buildDSOpenAir(), buildDSCoach()];
  const name = 'Telluride Airport Railway No. ' + (k + 1);
  const train = new Train(name, tableTellurideLine, cars, 20, { maxSpeed: 13, maxAccel: 0.5, maxBrake: 1.4 });
  const L = tableTellurideLine.L, off = (st, sd) => tableTellurideLine.closestS(st.x - st.uz * 4 * sd, st.z + st.ux * 4 * sd);
  const stops = [
    { name: 'Telluride Airport', s: off(TELLURIDE_LINE.airport, 1) + train.length / 2 },      // on the track going up
    { name: 'Telluride', s: off(TELLURIDE_LINE.telluride, 1) + train.length / 2 },
    { name: 'Durango Halt', s: off(TELLURIDE_LINE.durango, -1) + train.length / 2 },          // on the track coming back
  ];
  train.sFront = ((stops[k].s - 30) % L + L) % L;
  train.place();
  train.addToScene(scene);
  trains.push({
    train, controller: new NpcController(train, stops, { cruise: 11, dwell: 30 }), permanent: true,
    def: { id: 'tellairport' + (k + 1), name, desc: 'Diesel and wooden coaches from Telluride\'s airport up to Telluride', color: '#d9911e', cruise: 11 },
  });
}
// one mine train on each tunnel: Colorado, the woods, the south, and the Ozarks
for (const ln of arkansasFx.lines) {
  const cars = [buildOreLoco(), buildOreHopper(0), buildOreHopper(1)];
  const train = new Train(ln.train, ln.table, cars, 24, { maxSpeed: 22 });
  train.addToScene(scene);
  const controller = new NpcController(train, [
    { name: 'Crystal Mine', s: ln.table.closestS(ln.junction[0], ln.junction[1]) + train.length / 2 },
    { name: ln.where, s: ln.table.closestS(ln.portal[0], ln.portal[1]) + train.length / 2 },
  ], { cruise: 18, dwell: 16 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'mine-' + ln.id, name: ln.train, desc: 'Old mine shunter · comes out in ' + ln.where, color: '#8a5a32', cruise: 18 },
  });
}
// the Ozark Limited: the new main line, Arkansas across to Utah
{
  const cars = [buildGenesis(), buildSuperliner(), buildSuperliner(), buildSuperliner()];
  const train = new Train('Ozark Limited', tableUtahMain, cars, 40, { maxSpeed: 26 });
  train.addToScene(scene);
  const stops = [
    { name: 'Ozark Junction', s: tableUtahMain.closestS(7200, -800) + train.length / 2 },
    { name: 'Bonneville', s: tableUtahMain.closestS(-7050, -850) + train.length / 2 },
    { name: 'Redrock', s: tableUtahMain.closestS(-6400, 380) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 22, dwell: 16 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'ozarkltd', name: 'Ozark Limited', desc: 'Arkansas to Utah', color: '#d4a24a', cruise: 22 },
  });
}
// California & Nevada: about 20 trains on the Pacific loop. Far ones sleep.
{
  const PSTA = {
    Reno: [-10650, -2100],
    Sacramento: [-12750, -700],
    'San Francisco': [-14100, -1750],
    'Los Angeles': [-12850, 2700],
    'Las Vegas': [-10550, 1720],
  };
  const pacificRoster = [
    { id: 'vegasneon', name: 'Las Vegas Neon Limited', color: '#ff4fd8', cruise: 20, dwell: 18, maxSpeed: 26,
      make: () => [buildVegasLoco(), buildVegasCoach(), buildVegasCoach(), buildVegasCoach()],
      stops: ['Las Vegas', 'Los Angeles', 'San Francisco', 'Sacramento', 'Reno'] },
    { id: 'daylight', name: 'California Daylight', color: '#f2a03a', cruise: 22, dwell: 12, maxSpeed: 26,
      make: () => [buildDaylightLoco(), buildDaylightTender(), buildDaylightCoach(), buildDaylightCoach()],
      stops: ['San Francisco', 'Los Angeles', 'Sacramento'] },
    { id: 'surfliner', name: 'Pacific Surfliner', color: '#1a6bba', cruise: 21, dwell: 12, maxSpeed: 26,
      make: () => [buildGenesis(), buildSuperliner(), buildSuperliner()],
      stops: ['Los Angeles', 'San Francisco'] },
    { id: 'capitol', name: 'Capitol Corridor', color: '#2a6a4a', cruise: 20, dwell: 12, maxSpeed: 24,
      make: () => [buildGenesis(), buildSuperliner()],
      stops: ['Sacramento', 'San Francisco'] },
    { id: 'starlight', name: 'Coast Starlight', color: '#c4a46a', cruise: 19, dwell: 12, maxSpeed: 24,
      make: () => [buildGenesis(), buildSuperliner(), buildSuperliner()],
      stops: ['San Francisco', 'Sacramento', 'Los Angeles'] },
    { id: 'sanjoaquin', name: 'San Joaquin', color: '#d4a24a', cruise: 18, dwell: 12, maxSpeed: 24,
      make: () => [buildGenesis(), buildSuperliner()],
      stops: ['Sacramento', 'Los Angeles'] },
    { id: 'sierrazephyr', name: 'Sierra Zephyr', color: '#6a6a72', cruise: 14, dwell: 14, maxSpeed: 18,
      make: () => [buildSteamLoco(), buildTender(), buildOldCoach(), buildOldCoach()],
      stops: ['Reno', 'Sacramento'] },
    { id: 'hollywood', name: 'Hollywood Starlight', color: '#e8c84a', cruise: 20, dwell: 12, maxSpeed: 24,
      make: () => [buildGenesis(), buildSuperliner()],
      stops: ['Los Angeles', 'Las Vegas'] },
    { id: 'desertwind', name: 'Desert Wind', color: '#c47a3a', cruise: 19, dwell: 12, maxSpeed: 24,
      make: () => [buildGenesis(), buildSuperliner()],
      stops: ['Las Vegas', 'Reno'] },
    { id: 'renosilver', name: 'Reno Silver Local', color: '#c9cdd4', cruise: 16, dwell: 14, maxSpeed: 20,
      make: () => [buildRDC()],
      stops: ['Reno'] },
    { id: 'cacommet', name: 'California Comet', color: '#d23b2a', cruise: 22, dwell: 12, maxSpeed: 26,
      make: () => [buildGenesis(), buildSuperliner(), buildSuperliner()],
      stops: ['San Francisco', 'Sacramento', 'Los Angeles'] },
    { id: 'hoover', name: 'Hoover Dam Local', color: '#3a6a8a', cruise: 15, dwell: 14, maxSpeed: 18,
      make: () => [buildRDC()],
      stops: ['Las Vegas'] },
    { id: 'vegasparty', name: 'Vegas Party Train', color: '#ff4fd8', cruise: 12, dwell: 16, maxSpeed: 16,
      make: () => [buildCarnivalLoco(), buildCarnivalCar(0), buildCarnivalCar(1)],
      stops: ['Las Vegas'] },
    { id: 'goldenstate', name: 'Golden State Freight', color: '#e0b040', cruise: 16, dwell: 0, maxSpeed: 20,
      make: () => [buildDiesel(), buildBoxcar(), buildGondola(), buildCaboose()], stops: [] },
    { id: 'nvore', name: 'Nevada Ore', color: '#b05c38', cruise: 12, dwell: 0, maxSpeed: 16,
      make: () => [buildOreLoco(), buildOreHopper(0), buildOreHopper(1), buildCaboose()], stops: [] },
    { id: 'redwood', name: 'Redwood Logger', color: '#6e5236', cruise: 10, dwell: 0, maxSpeed: 14,
      make: () => [buildShay(), buildLogDisconnect(0), buildLogDisconnect(1), buildCaboose()], stops: [] },
    { id: 'valleyfreight', name: 'Central Valley Freight', color: '#3d6b4f', cruise: 17, dwell: 0, maxSpeed: 20,
      make: () => [buildDiesel({ color: 0x2f6b3a }), buildBoxcar(0x3d6b4f), buildTankCar(), buildCaboose()], stops: [] },
    { id: 'pacificmail', name: 'Pacific Mail', color: '#1a3f6e', cruise: 18, dwell: 0, maxSpeed: 22,
      make: () => [buildDiesel({ color: 0x1a3f6e, accent: 0xf2c12e }), buildBoxcar(0x1a3f6e), buildBoxcar(), buildCaboose()], stops: [] },
    { id: 'sunsetltd', name: 'Sunset Limited', color: '#c8102e', cruise: 18, dwell: 0, maxSpeed: 22,
      make: () => [buildWarbonnet(), buildOldCoach(), buildOldCoach()], stops: [] },
    { id: 'baybridge', name: 'Bay Bridge Local', color: '#f27a1a', cruise: 15, dwell: 14, maxSpeed: 18,
      make: () => [buildRDC()], stops: ['San Francisco'] },
  ];
  pacificRoster.forEach((def, i) => {
    const cars = def.make();
    const start = ((i + 0.5) / pacificRoster.length) * tablePacific.L;
    const train = new Train(def.name, tablePacific, cars, start, { maxSpeed: def.maxSpeed });
    train.addToScene(scene);
    const stops = def.stops.map((name) => {
      const a = PSTA[name];
      return { name, s: tablePacific.closestS(a[0], a[1]) + train.length / 2 };
    });
    const controller = new NpcController(train, stops, { cruise: def.cruise, dwell: def.dwell || 12 });
    trains.push({
      train, controller, permanent: true, distant: true,
      def: { id: def.id, name: def.name, desc: 'California & Nevada', color: def.color, cruise: def.cruise },
    });
  });
}
// the Grand Canyon Railway: a K-36 steam excursion forever working the rim,
// Blue Team ↔ Grand Canyon Village, thundering across the high bridge each lap
{
  const cars = [buildK36(), buildK36Tender(), buildDSCoach(), buildDSCoach(), buildDSCoach()];
  const train = new Train('Grand Canyon Railway', tableArizona, cars, 40, { maxSpeed: 12 });
  train.addToScene(scene);
  const stops = [
    { name: 'Blue Team', s: tableArizona.closestS(-2880, 925) + train.length / 2 },
    { name: 'Grand Canyon Village', s: tableArizona.closestS(-3700, 1430) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 10, dwell: 14 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'grandcanyon', name: 'Grand Canyon Railway', desc: 'Arizona rim excursion', color: '#b4502a', cruise: 10 },
  });
}
// Wyoming steam loop: Cheyenne ↔ Devils Tower
{
  const cars = [buildK36(), buildK36Tender(), buildDSCoach(), buildDSCoach()];
  const train = new Train('Devils Tower Railway', tableWyoming, cars, 10, { maxSpeed: 14 });
  train.addToScene(scene);
  const stops = [
    { name: 'Cheyenne', s: tableWyoming.closestS(5200, 3400) + train.length / 2 },
    { name: 'Devils Tower', s: tableWyoming.closestS(6480, 3680) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 11, dwell: 12 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'devilstower', name: 'Devils Tower Railway', desc: 'Wyoming steam loop', color: '#8d8478', cruise: 11 },
  });
}
// Montana steam loop: one stop at Billings, then out around the prairie
{
  const cars = [buildK36(), buildK36Tender(), buildDSCoach(), buildDSCoach()];
  const train = new Train('Yellowstone Local', tableMontana, cars, 20, { maxSpeed: 14 });
  train.addToScene(scene);
  const stops = [
    { name: 'Billings', s: tableMontana.closestS(7600, 4000) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 11, dwell: 16 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'yellowstone', name: 'Yellowstone Local', desc: 'Billings steam loop', color: '#8d4034', cruise: 11 },
  });
}
// the Shuttle Express: a sleek diesel set forever circling the launch plain,
// Cape Texas Spaceport ↔ Mission Control
{
  const cars = [buildGenesis(), buildSuperliner(), buildSuperliner()];
  const train = new Train('Shuttle Express', tableSpaceport, cars, 0, { maxSpeed: 16 });
  train.addToScene(scene);
  const stops = [
    { name: 'Cape Texas Spaceport', s: tableSpaceport.closestS(650, 1615) + train.length / 2 },
    { name: 'Mission Control', s: tableSpaceport.closestS(845, 1717) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 13, dwell: 12 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'shuttle', name: 'Shuttle Express', desc: 'Spaceport loop', color: '#e8eef5', cruise: 13 },
  });
}
// the Telluride Heritage Flyer: a vintage steamer forever circling its loop
{
  const cars = [buildSteamLoco(), buildTender(), buildOldCoach(), buildOldCoach()];
  const train = new Train('Heritage Flyer', tableHeritage, cars, 80, { maxSpeed: 9 });
  train.addToScene(scene);
  const stops = [
    { name: 'Telluride Depot', s: tableHeritage.closestS(-3480, -1140) + train.length / 2 },
    { name: 'Bridal Veil Halt', s: tableHeritage.closestS(-3580, -1290) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 7, dwell: 14 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'heritage', name: 'Heritage Flyer', desc: 'Telluride vintage steam', color: '#c98a3f', cruise: 7 },
  });
}
// the Gulf Coast Flyer: a tourist train shuttling Houston ⇄ Galveston over the causeways
{
  const cars = [buildSteamLoco(), buildTender(), buildOldCoach(), buildOldCoach()];
  const train = new Train('Gulf Coast Flyer', tableGulf2, cars, 40, { maxSpeed: 16 });
  train.addToScene(scene);
  const stops = [
    { name: 'Houston Union Station', s: tableGulf2.closestS(2300, 1300) + train.length / 2 },
    { name: 'Galveston', s: tableGulf2.closestS(2760, 1948) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 14, dwell: 14 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'gulfflyer', name: 'Gulf Coast Flyer', desc: 'Houston ⇄ Galveston tourist train', color: '#3a8c9e', cruise: 14 },
  });
}
// the freight trains that carry the ships' steel, zinc and candy ingredients to the works (freighttrains.js): you can watch them
const freightTrainsFx = createFreightTrains({ scene, tables: { gulf2: tableGulf2, pacific: tablePacific }, chain: supplyFx.chain, now: () => supplyFx.now(), trains, toast: (m, t) => toast(m, t) });
// the Galveston Island Trolley: a little streetcar forever looping the beach town
{
  const cars = [buildSubwayCar(true), buildSubwayCar(false)];
  const train = new Train('Island Trolley', tableTrolley, cars, 20, { maxSpeed: 9 });
  train.addToScene(scene);
  const stops = [
    { name: 'The Strand', s: tableTrolley.closestS(2820, 1898) + train.length / 2 },
    { name: 'Beachfront', s: tableTrolley.closestS(2680, 2008) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 7, dwell: 10 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'trolley', name: 'Island Trolley', desc: 'Galveston beach-town streetcar', color: '#e0a32e', cruise: 7 },
  });
}
// the Aspen Ski Train: a vintage steamer forever circling the snowy Aspen loop
{
  const cars = [buildSteamLoco(), buildTender(), buildOldCoach(), buildOldCoach()];
  const train = new Train('Aspen Ski Train', tableAspen, cars, 30, { maxSpeed: 12 });
  train.addToScene(scene);
  const stops = [
    { name: 'Aspen', s: tableAspen.closestS(-1255, 1520) + train.length / 2 },
    { name: 'Powder Bowl', s: tableAspen.closestS(-1335, 1270) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 9, dwell: 14 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'aspenski', name: 'Aspen Ski Train', desc: 'Snowy alpine excursion', color: '#dfe7ef', cruise: 9 },
  });
}
// the Monster Truck Express: a flashy excursion forever ringing the Houston
// arena, so you can ride right up to the show and watch from an open car
{
  const cars = [buildDiesel(), buildObservation(), buildCoach(), buildOldCoach()];
  const train = new Train('Monster Truck Express', tableArena, cars, 24, { maxSpeed: 14 });
  train.addToScene(scene);
  const stops = [
    { name: 'Monster Truck Arena', s: tableArena.closestS(2900, 1165) + train.length / 2 },
    { name: 'Pit Row', s: tableArena.closestS(2900, 935) + train.length / 2 },
  ];
  const controller = new NpcController(train, stops, { cruise: 11, dwell: 12 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'mtexpress', name: 'Monster Truck Express', desc: 'Houston arena show excursion', color: '#d23b2a', cruise: 11 },
  });
}

// --- more ambient NPC trains: self-driving services all over the network -------
// stops for a loop: real stations on this table, or two generic loop points
function npcStops(table, len, def) {
  const ss = withLamy(stopsFor(table, len), table, len, def);
  if (ss.length >= 2) return ss;
  return [{ name: 'Loop A', s: len / 2 + 5 }, { name: 'Loop B', s: table.L * 0.5 }];
}
const NPC_TRAINS = [
  { table: tableWB, name: 'Santa Fe Super Chief', color: '#e23b3b', startFrac: 0.0,  maxSpeed: 24, cruise: 22,
    make: () => [buildWarbonnet(), buildStreamliner(), buildStreamliner(), buildChiefObservation()] },
  { table: tableWB, name: 'Daylight Special', color: '#f37021', startFrac: 0.25, maxSpeed: 22, cruise: 18,
    make: () => [
      buildDaylightLoco(), buildDaylightTender(),
      buildDaylightCoach(), buildDaylightCoach(), buildDaylightCoach(), buildDaylightObs(),
    ] },
  { table: tableWB, name: 'Orange Stack Freight', color: '#f07818', startFrac: 0.5,  maxSpeed: 22, cruise: 18,
    make: () => [buildPumpkin(), buildWellCar(0), buildWellCar(1), buildWellCar(2)] },
  { table: tableEB, name: 'Big Red Freight',      color: '#c8281e', startFrac: 0.33, maxSpeed: 20, cruise: 16,
    make: () => [buildRedFreightLoco(), buildBoxcar(0xb5261e), buildRedHopper(), buildGondola(), buildCaboose()] },
  { table: tableEB, name: 'Texas Eagle',          color: '#12326b', startFrac: 0.66, maxSpeed: 22, cruise: 19,
    make: () => [buildGenesis(), buildEagleSleeper(), buildEagleSleeper(), buildSuperliner()] },
  { table: tableWoods, name: 'Northwoods Logger', color: '#6e5236', startFrac: 0.2,  maxSpeed: 11, cruise: 9,
    make: () => [buildShay(), buildLogDisconnect(0), buildLogDisconnect(1), buildLogDisconnect(2), buildCaboose()] },
  { table: tableCoast, name: 'Gulf Breeze',       color: '#36b3a8', startFrac: 0.3,  maxSpeed: 15, cruise: 12,
    make: () => [buildGulfBreeze(), buildCanopyCar(0), buildCanopyCar(1), buildCanopyCar(2)] },
  { table: tableSouth, name: 'Texas Northern',    color: '#26262b', startFrac: 0.4,  maxSpeed: 20, cruise: 16,
    make: () => [buildTNLoco(), buildTNCoalHopper(0), buildTNCoalHopper(1), buildTNGrainHopper(), buildCaboose()] },
  { table: tableNorthstar, name: 'Rio Grande Bumblebee', color: '#f5c518', startFrac: 0.1, maxSpeed: 20, cruise: 16,
    make: () => [buildBumblebee(), buildRPOCar(), buildStreamliner(), buildStreamliner()] },
  { table: tableSpaceport, name: 'Shuttle Express', color: '#e8eef5', startFrac: 0.0, maxSpeed: 16, cruise: 13,
    make: () => [buildGenesis(), buildSuperliner(), buildSuperliner()] },
];
NPC_TRAINS.forEach((spec, i) => {
  const cars = spec.make();
  const sFront = wrap(spec.table.L * spec.startFrac, spec.table.L);
  const train = new Train(spec.name, spec.table, cars, sFront, { maxSpeed: spec.maxSpeed });
  train.addToScene(scene);
  const controller = new NpcController(train, npcStops(spec.table, train.length, spec), { cruise: spec.cruise, dwell: 10 + (i % 3) * 5 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'npc-' + i, name: spec.name, desc: 'Scheduled service', color: spec.color, cruise: spec.cruise },
  });
});

// the TCNM Work Extra: a maintenance-of-way work train forever shuttling the main
// line, pulling up beside the Rio Verde Depot Expansion to work (beacons flash, the
// crane slews & luffs) — register it and tick its animator in frame() below.
const workExtraFx = buildConstructionTrain(scene, tableEB, trains);

// 🇺🇸 the America-250 Liberty Bullet — only runs the main line June 18 → July 7.
// A streamlined patriotic excursion with fireworks trailing from its tail car.
if (isAmerica250Season()) {
  const cars = buildAmerica250Consist();
  const train = new Train('Liberty Bullet', tableWB, cars, wrap(tableWB.L * 0.78, tableWB.L), { maxSpeed: 21 });
  train.addToScene(scene);
  const controller = new NpcController(train, npcStops(tableWB, train.length), { cruise: 17, dwell: 16 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'america250', name: 'Liberty Bullet', desc: "America's 250th — June 18–July 7", color: '#b22234', cruise: 17, isAmerica250: true },
  });
}

// USGP Special — on the main line through October 26, then it leaves.
if (isUsgpSeason()) {
  const cars = buildUsgpConsist();
  const train = new Train('USGP Special', tableWB, cars, wrap(tableWB.L * 0.41, tableWB.L), { maxSpeed: 22 });
  train.addToScene(scene);
  const controller = new NpcController(train, npcStops(tableWB, train.length), { cruise: 18, dwell: 14 });
  trains.push({
    train, controller, permanent: true,
    def: { id: 'usgp', name: 'USGP Special', desc: 'United States Grand Prix — leaves October 26', color: '#e10600', cruise: 18, isUsgp: true },
  });
}

// --- ambient air traffic: NPC planes that fly airport to airport forever -------
const airTraffic = [];
// more NPC traffic so the new public fleet shows up in the sky
{
  const ids = AIRPORTS.filter(a => !a.noTraffic).map(a => a.id);
  const COUNT = Math.min(8, Math.max(4, ids.length * 2));
  for (let i = 0; i < COUNT; i++) {
    const fromId = ids[i % ids.length];
    let toId = ids[(i + 2) % ids.length];
    if (toId === fromId) toId = ids[(i + 1) % ids.length];
    const plane = airportsFx.makeTrafficPlane(i);
    const info = airportsFx.byId[fromId];
    plane.position.set(info.gate.x, info.y + 0.25, info.gate.z);
    plane.rotation.set(0, info.yaw, 0);
    const { path, marks } = buildFlightPath(plane, fromId, toId);
    airTraffic.push({ plane, path, marks, s: 0, v: 0, fromId, toId, waitT: i * 5 });
  }
}
function updateAirTraffic(dt) {
  for (const f of airTraffic) {
    if (f.waitT > 0) { f.waitT -= dt; continue; }
    const tv = airSpeed(f.s, f.marks, f.plane.userData.cruise || 56, SMALL_SP);
    if (advanceFlight(f, dt, tv)) {
      // arrived — wait a beat, then pick a new destination and fly on
      const opts = AIRPORTS.filter(a => !a.noTraffic).map(a => a.id).filter(id => id !== f.toId);
      f.fromId = f.toId;
      f.toId = opts[Math.floor(Math.random() * opts.length)];
      const np = buildFlightPath(f.plane, f.fromId, f.toId);
      f.path = np.path; f.marks = np.marks; f.s = 0; f.v = 0; f.waitT = 2 + Math.random() * 4;
      f._depDone = false; f._arrDone = false; f._hdg = undefined;   // fresh leg: re-arm ATC + smoothing
      releaseAllRunways(f);
      continue;
    }
    poseFlightPlaneSmooth(f, dt);
  }
}

// =============================================================================
// THE BIG PUBLIC AIRPORTS: NPC airliners that fly high between the four hubs,
// busy skies with contrails. You can't pilot them — but you can RIDE along as a
// passenger: walk up to the ready jet at a gate, board, and it flies you to its
// scheduled city, then deadheads home. Gate jets always wait at each hub so a
// ride is always available; the sky fleet keeps the skies busy.
// =============================================================================
const HUB_IDS = PUBLIC_AIRPORTS.map(h => h.id);
const airliners = [];           // every airliner (gate + sky)
bigAirportsFx.setPlanes(airliners);   // (the baggage tugs load the parked ones, baggage.js)
bigAirportsFx.setClock(() => weatherFx.state.timeOfDay);   // (the terminals' crowds follow the time of day, terminalcrowd.js)
let riddenAirliner = null;      // the airliner the player is currently aboard
let screened = false;           // have you cleared airport security? (needed to board)
let lastNearSecurity = false;   // edge-detect so the "CLEARED" toast fires once per visit
const _contrailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });

function otherHub(notId) {
  let id = notId;
  while (id === notId) id = HUB_IDS[Math.floor(Math.random() * HUB_IDS.length)];
  return id;
}
function nextHub(afterId, notId) {
  let i = HUB_IDS.indexOf(afterId);
  for (let k = 0; k < HUB_IDS.length; k++) {
    i = (i + 1) % HUB_IDS.length;
    if (HUB_IDS[i] !== notId) return HUB_IDS[i];
  }
  return otherHub(notId);
}
// first gate at hubId not already taken by a parked airliner
// first gate at hubId taken by neither a parked jet NOR one inbound to it (a
// departing jet RESERVES its arrival gate, so it never taxis to a stolen gate
// and two jets never stack). Returns -1 when the hub is full.
function freeGate(hubId, self) {
  const gates = bigAirportsFx.byId[hubId].gates;
  for (let g = 0; g < gates.length; g++) {
    const taken = airliners.some(a => a !== self && (
      (a.phase === 'park' && a.atId === hubId && a.gateIdx === g) ||
      (a.phase === 'fly' && a.toId === hubId && a.destGateIdx === g) ||
      (a.role === 'ny_to' && a.homeId === hubId && a.homeGate === g)));   // the New York jet's own gate is kept for it
    if (taken) continue;
    const info = bigAirportsFx.byId[hubId];
    if (self && self.plane && info.gateFits && !info.gateFits(g, self.plane)) continue;   // too wide for this gate
    return g;
  }
  return -1;
}
// drop an airliner onto a gate at hubId, parked and tidy (prefers the gate it
// reserved at takeoff so the taxi-in never ends with a teleport to another gate)
function parkAirliner(f, hubId) {
  const info = bigAirportsFx.byId[hubId];
  // NY International is not in bigAirportsFx — use parkNyAirliner for that base
  if (!info || !info.gates || !info.gates.length) {
    if (hubId === 'ny') { parkNyAirliner(f); return; }
    f.phase = 'park';
    f.atId = hubId;
    f.destGateIdx = null;
    f._hdg = undefined;
    f.held = false;
    return;
  }
  let g = (f.destGateIdx != null && f.toId === hubId) ? f.destGateIdx : (f.role === 'ny_to' && f.homeGate != null) ? f.homeGate : freeGate(hubId, f);
  if (g < 0) g = 0;                       // hub full (shouldn't happen — see launchAirliner)
  const gate = info.gateSpot(g, f.plane);
  f.plane.position.set(gate.x, info.y + 0.26, gate.z);          // wheels on the apron slab
  f.plane.rotation.set(0, gate.yaw, 0);
  f.atId = hubId; f.fromId = hubId; f.gateIdx = g; f.phase = 'park';
  f.destGateIdx = null; f._hdg = undefined; f.held = false;   // reservation consumed; reset pose smoothing
  if (f.ops) { gateOps.onPark(f); if (!f.ticket && !f.pax) f.toId = gateOps.postDest(f); }   // (how long it stays, and the city on the gate's sign)
}

// airliner ops path: gate → runway → climb → high cruise → approach → gate
// idx (optional) = { from: the gate it leaves, to: the gate it is going to }: where an airport gives a taxi route
// for a gate (taxiOut / taxiIn in bigairports.js), the aeroplane follows it and does not cut across the apron.
function buildAirlinerPath(plane, fromId, toId, gate, idx = {}) {
  const a = bigAirportsFx.byId[fromId], b = bigAirportsFx.byId[toId];
  const aL = Math.hypot(a.runEnd.x - a.runStart.x, a.runEnd.z - a.runStart.z);
  const adx = (a.runEnd.x - a.runStart.x) / aL, adz = (a.runEnd.z - a.runStart.z) / aL;
  const bL = Math.hypot(b.runEnd.x - b.runStart.x, b.runEnd.z - b.runStart.z);
  const bdx = (b.runEnd.x - b.runStart.x) / bL, bdz = (b.runEnd.z - b.runStart.z) / bL;
  const top = Math.max(a.y, b.y);
  const cox = a.runEnd.x + adx * 420, coz = a.runEnd.z + adz * 420;
  const ffx = b.runStart.x - bdx * 640, ffz = b.runStart.z - bdz * 640;
  // keep airliners above the tallest peak between the two hubs (+ a safety lift)
  const peakLine = maxTerrainAlong(a.x, a.z, b.x, b.z, 80);
  const cruiseY = Math.max(top + 300, peakLine + 150);
  const mountainous = cruiseY > top + 301;
  const baseClimb = Math.max(a.y + 70, heightAt(cox, coz) + 50, mountainous ? cruiseY - 110 : 0);
  const baseFinal = Math.max(b.y + 95, heightAt(ffx, ffz) + 50, mountainous ? cruiseY - 110 : 0);
  const taxiOut = (a.taxiOut && idx.from != null) ? a.taxiOut(idx.from) : [];
  const taxiIn = (b.taxiIn && idx.to != null) ? b.taxiIn(idx.to) : [];
  // (gateops.js) idx.start: the aeroplane is already lined up on the runway there; idx.exit: the path ends on the
  // runway at the end of a long landing roll, and gateops.js taxis it in from that point.
  const ops = !!(idx.start && idx.exit);
  const THRESH = ops ? [idx.start.x + adx * 12, a.y + 0.28, idx.start.z + adz * 12] : [a.runStart.x + adx * 6, a.y + 0.28, a.runStart.z + adz * 6];
  const TOUCH = [b.runStart.x + bdx * 8, b.y + 0.28, b.runStart.z + bdz * 8], ROLL = [b.runStart.x + bdx * 92, b.y + 0.28, b.runStart.z + bdz * 92];
  const makePts = (lift) => {
    const cy = cruiseY + lift, cly = baseClimb + lift, fy = baseFinal + lift;
    if (ops) return [
      [idx.start.x, a.y + 0.28, idx.start.z],
      THRESH,
      [a.runEnd.x, a.y + 1.4, a.runEnd.z],                          // rotate!
      [cox, cly, coz],
      [cox * 0.6 + ffx * 0.4, cy, coz * 0.6 + ffz * 0.4],
      [cox * 0.3 + ffx * 0.7, cy, coz * 0.3 + ffz * 0.7],
      [ffx, fy, ffz],
      [b.runStart.x - bdx * 150, b.y + 12, b.runStart.z - bdz * 150],
      TOUCH,                                                         // touchdown
      [(TOUCH[0] + idx.exit.x) / 2, b.y + 0.28, (TOUCH[2] + idx.exit.z) / 2],
      [idx.exit.x, b.y + 0.28, idx.exit.z],                          // the end of the landing roll
    ];
    return [
      [plane.position.x, a.y + 0.28, plane.position.z],
      ...taxiOut.map((q) => [q.x, a.y + 0.28, q.z]),
      THRESH,                                                       // line up at the threshold
      [a.runEnd.x, a.y + 1.4, a.runEnd.z],                          // rotate!
      [cox, cly, coz],
      [cox * 0.6 + ffx * 0.4, cy, coz * 0.6 + ffz * 0.4],
      [cox * 0.3 + ffx * 0.7, cy, coz * 0.3 + ffz * 0.7],
      [ffx, fy, ffz],
      [b.runStart.x - bdx * 150, b.y + 12, b.runStart.z - bdz * 150],
      TOUCH,                                                         // touchdown
      ROLL,                                                          // roll out
      ...taxiIn.map((q) => [q.x, b.y + 0.28, q.z]),
      [gate.x, b.y + 0.28, gate.z],                                  // taxi to the gate
    ];
  };
  const zones = [{ x: a.x, z: a.z, r: 330 }, { x: b.x, z: b.z, r: 330 }];
  const path = mountainous ? liftAbovePeaks(makePts, 65, zones) : new OpenTrack(makePts(0));
  const pts = makePts(0);
  return {
    path,
    marks: {
      thresh: path.closestS(THRESH[0], THRESH[2]),
      rotate: path.closestS(a.runEnd.x, a.runEnd.z),
      final: path.closestS(ffx, ffz),
      touch: path.closestS(TOUCH[0], TOUCH[2]),
      roll: ops ? path.L + 1 : path.closestS(ROLL[0], ROLL[2]),      // (ops: the runway is given back by gateops.js, once the tail is clear of it)
      long: ops,
    },
  };
}

// Send a parked airliner off (gateops.js). It is pushed back from its gate, taxis out by the lane and lines up; from
// there main.js flies it to the end of the landing roll at f.toId, and gateops.js taxis it in to a gate chosen as it
// lands. With you aboard it goes where your ticket says; otherwise to the airport that needs an aeroplane most.
function launchAirliner(f) {
  if (!gateOps.depart(f)) { f.waitT = 0.5; return; }           // something is in the way of the pushback: try again shortly
  if (!f.pax) { const d = gateOps.pickDest(f); if (d) f.toId = d; }
  f.fromId = f.atId;
  f.held = false; f._gateWaitSaid = false;
  f.destGateIdx = null;                                        // (its gate is chosen on the approach)
  const { path, marks } = buildAirlinerPath(f.plane, f.fromId, f.toId, null, { start: gateOps.lineupPoint(f.fromId), exit: gateOps.exitPoint(f.toId) });
  f.path = path; f.marks = marks; f.s = 0; f.v = 0; f.phase = 'fly';
  f._depDone = false; f._arrDone = false; f._hdg = undefined;  // re-arm ATC + pose smoothing
  const durationSec = path.L / 70 + 120;
  f.etaMs = Date.now() + durationSec * 1000;
  f.flightDurationSec = durationSec;
}

// (gateops.js) the gates and the ground traffic of the five big airports
const gateOps = createGateOps({
  airliners, hubs: bigAirportsFx.byId, hubIds: HUB_IDS, seed: 5161,
  isDay: () => weatherFx.state.dayness > 0.3,
  // an aeroplane that must not be sent away to make room: yours, a ticket's, the New York jets
  locked: (f) => !!(f.ticket || f.pax || f === riddenAirliner || planeCabin.plane === f || f.role === 'ny_to' || f.role === 'ny_from'),
  runway: { owner: (id) => runwayOwner.get(id), claim: (id, f) => claimRunway(id, f), release: (id, f) => releaseRunway(id, f) },
});
const skyStart = [];
// is this aeroplane on a leg that ends at one of the five big airports, where gateops.js lands it and taxis it in?
// (the New York jets are ops aeroplanes too, but New York's own airport is not one of the five)
const opsHub = (f) => !!(f.ops && bigAirportsFx.byId[f.toId] && f.toId !== 'ny');            // the aeroplanes that begin in the air (put on their paths on the first frame)

// build the fleet: several ready gate jets per hub + a busy high-flying sky fleet
// (the four mainland airports have 10 gates since Dec 2026, Galveston 20, and many body types — fill the ramps!)
{
  let n = 0;
  const SKY = 12, NY_N = HUB_IDS.length * 2 + SKY;      // (the New York jets keep the numbers, so the liveries, they had)
  // --- New York shuttles (Phase 2): Austin ↔ New York International ---
  // (Built first, so the Austin jet gets a gate of its own. It used to be parked last, when all six Austin gates
  // were full, and so stood inside gate 1's jet; a ticket for gate 1 then met the wrong aeroplane.)
  // Dedicated gate jet at Austin–Bergstrom always posted to NEW YORK.
  {
    const plane = bigAirportsFx.makeAirliner(NY_N, 0);            // the New York jets are the 37.6 m airliner: it fits New York's gate
    plane.userData.planeName = (plane.userData.planeName || 'TCNM Airways') + ' · NYC';
    const f = {
      plane, role: 'ny_to', ops: true, homeId: 'hub_austin', toId: 'ny',     // (ops: at Austin gateops.js pushes it back and taxis it, like the rest)
      contrail: makeContrail(), rotT: 9999,
    };
    parkAirliner(f, 'hub_austin');
    f.homeGate = f.gateIdx;                                      // its own gate at Austin, kept free for it (freeGate)
    f.waitT = Infinity;
    airliners.push(f);
  }
  // Return jet parked at New York International → Austin
  {
    const ny = newYorkFx.airport;
    const plane = bigAirportsFx.makeAirliner(NY_N + 1, 0);
    plane.userData.planeName = (plane.userData.planeName || 'TCNM Airways') + ' · AUS';
    plane.position.set(ny.gate.x, ny.y + 0.28, ny.gate.z);
    plane.rotation.set(0, ny.gate.yaw, 0);
    const f = {
      plane, role: 'ny_from', ops: true, homeId: 'ny', toId: 'hub_austin',
      atId: 'ny', fromId: 'ny', phase: 'park', waitT: Infinity,
      contrail: makeContrail(), gateIdx: 0, destGateIdx: null, held: false,
    };
    airliners.push(f);
  }
  // 2 gate jets per hub: the ones the airlines' timetable is written round (tickets.js)
  HUB_IDS.forEach((hubId, hi) => {
    for (let g = 0; g < 2; g++) {
      const plane = bigAirportsFx.makeAirliner(n++);
      const f = {
        plane, role: 'gate', ops: true, homeId: hubId, toId: nextHub(hubId, hubId),
        contrail: makeContrail(), rotT: 1e9,
      };
      parkAirliner(f, hubId);
      airliners.push(f);
    }
  });
  // (gateops.js) Then an aeroplane for every other gate, so the airports start full. A gate's aeroplane leaves when
  // the one that will take its place is about to roll in, so by day no gate is empty for long. Each type flies for
  // three airlines, and aeroplanes of one airline and type share a model.
  const NARROW = [0, 2, 5, 6], ALL = [0, 1, 2, 3, 6, 4, 5];       // (JET_TYPES: the narrow gates at Galveston take up to 45 m of wing)
  let k = 0;
  const another = (typeIdx) => { const j = k++; return bigAirportsFx.makeAirliner((typeIdx * 5 + (j % 3) * 7) % 18, typeIdx); };
  HUB_IDS.forEach((hubId) => {
    const A = bigAirportsFx.byId[hubId];
    for (let g = 0; g < A.gates.length; g++) {
      if (airliners.some((a) => (a.phase === 'park' && a.atId === hubId && a.gateIdx === g) || (a.role === 'ny_to' && a.homeId === hubId && a.homeGate === g))) continue;
      const narrow = A.plan.gates[g].maxSpan < 50;
      const plane = another(narrow ? NARROW[(g + k) % NARROW.length] : ALL[(g * 3 + k) % ALL.length]);
      const f = { plane, role: 'sky', ops: true, homeId: null, toId: hubId, destGateIdx: g, contrail: makeContrail() };
      parkAirliner(f, hubId);
      airliners.push(f);
    }
  });
  // and twenty in the air between the airports, spread along their ways (updateAirliners puts them there). (Fourteen
  // when the four mainland airports had six gates each; they have ten since Dec 2026, so more come and go.)
  [0, 2, 6, 5, 1, 0, 2, 3, 6, 5, 0, 4, 2, 6, 5, 0, 2, 6, 1, 3].forEach((typeIdx, i) => {
    const plane = another(typeIdx);
    plane.visible = false;
    const f = { plane, role: 'sky', ops: true, homeId: null, phase: 'fly', held: false, gateIdx: null, destGateIdx: null, contrail: makeContrail() };
    airliners.push(f); skyStart.push(f);
  });
}

// 🎫 tickets: the airlines' timetable, boarding passes and connecting flights (tickets.js). No ticket, no boarding.
const ticketsFx = createTickets({
  airliners, hubs: bigAirportsFx.byId, hubIds: HUB_IDS, toast,
  // an aeroplane "fits" an airport when it can use at least four of its gates (so one is sure to be free)
  fits: (f, hubId) => { const A = bigAirportsFx.byId[hubId]; if (!A || !A.gateFits) return true; let n = 0; for (let g = 0; g < A.gates.length; g++) if (A.gateFits(g, f.plane)) n++; return n >= Math.min(4, A.gates.length); },
  nyPos: () => ({ x: newYorkFx.airport.gate.x, z: newYorkFx.airport.gate.z }),
  clock: () => weatherFx.state.clockT,                    // (the clock that always runs: the sky's hour stands still while the Sky button holds it)
  held: () => weatherFx.state.skyMode !== 'auto',
});
const _tkFwd = new THREE.Vector3();
// which way to the gate of ticket k, from where you stand and look ("to your left, about 120 m")
function ticketWay(k) {
  const g = ticketsFx.gatePos(k);
  if (!g) return '';
  camera.getWorldDirection(_tkFwd);
  return ticketsFx.direction(_pw.x, _pw.z, _tkFwd.x, _tkFwd.z, g.x, g.z);
}
// the big airport (or New York's) you are in, if any
// How far from its checkpoint an airport reaches (its prompts work, and you stay "through security"). It was 330 m
// for all of them, but Galveston's far Concourse B gates (B1, B10) stand 329 m from the checkpoint and their
// aeroplanes 354 m: standing at the door of B1 you were "out of the airport", security was forgotten and the gate
// had no prompt, so a ticket for B1 could not be used.
function hubReach(A) { return A.gates.length > 6 ? 480 : 330; }
function nearestHubId() {
  let best = null, bd = 400;
  for (const id of HUB_IDS) { const A = bigAirportsFx.byId[id]; const d = Math.hypot(A.security.x - _pw.x, A.security.z - _pw.z); if (d < bd) { bd = d; best = id; } }
  const ny = newYorkFx.airport.security; if (Math.hypot(ny.x - _pw.x, ny.z - _pw.z) < Math.min(bd, 150)) best = 'ny';
  return best;
}
// the prompt at a gate you cannot board yet: your own flight (boarding not open) or somebody else's
function gateWaitLabel(f, label, destCity) {
  const r = ticketsFx.forPlane(f), k = r.ticket;
  if (r.why === 'early' && k && String(k.gate) === String(label)) return `🎫 Gate ${label}: your ${k.no} to ${k.to} starts boarding ${ticketsFx.at(ticketsFx.boardsAbs(k))}`;
  return `🎫 Gate ${label}: ${f.plane.userData.planeName} to ${destCity} — ticket holders only`;
}
// ✈ walk-in aeroplanes (planecabin.js, gfx/cabin.js): down the jet bridge, through the door, find your seat. The aeroplane
// leaves once you sit down; after landing you stand up and walk out of the front door onto the bridge. The toilet at the
// front opens while it is parked. Business Class is the reward for flying: from your third flight on, you sit up front.
const planeCabin = createPlaneCabin({ toast });
// 🥨 the snack-and-show round on flights over two minutes (inflight.js); it goes when the cabin does
const inflightFx = createInflight({ toast, applePay: applePayFx, cabin: planeCabin });
{ const leave = planeCabin.leave; planeCabin.leave = () => { inflightFx.reset(); leave(); }; }
// real seconds from pushback to the gate for f's trip (the same sum tickets.js times flights with)
function tripSecOf(f) {
  const at = (id) => (id === 'ny' ? { x: newYorkFx.airport.gate.x, z: newYorkFx.airport.gate.z } : bigAirportsFx.byId[id]);
  const a = at(f.fromId), b = at(f.toId);
  return a && b ? 300 + Math.hypot(a.x - b.x, a.z - b.z) / 120 : 0;
}
let cabinArrived = false;                    // landed, parked, waiting for you to walk off
const _cabV = new THREE.Vector3();
function flightsFlown() { return +(localStorage.getItem('tcnm_flightsFlown') || 0); }
// The free front seats after three flights (a reward from before the paid Upgrade). Michael chose (9 Dec 2026) to keep it
// beside the Upgrade button: before that you pay 30 coins for First Class, after it the front seats are free.
const FREQUENT_FLYER_FRONT = true;
function businessEarned() { return FREQUENT_FLYER_FRONT && flightsFlown() >= 3; }
// the sill of f's front left door, in the world (where the jet bridge's floor has to be)
function doorSillWorld(f) {
  const d = f.plane.userData.door; if (!d) return null;
  f.plane.updateMatrixWorld(true);
  return f.plane.localToWorld(_cabV.set(d.side, d.y, d.z)).y;
}
// step aboard f at its front door (or, landing straight in, at your seat)
function enterCabin(f, how = 'door') {
  if (!f.plane.userData.cabin) { boardAirliner(f); return; }          // (an aeroplane with no walk-in cabin: the old way)
  const r = ticketsFx.forPlane(f), first = !!(r.ticket && r.ticket.cls === 'first');
  const biz = (first || businessEarned()) && !!f.plane.userData.cabin && f.plane.userData.cabin.R > 1.6;
  const seed = (r.ticket && r.ticket.no ? [...r.ticket.no].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) : 11) >>> 0;
  // First Class: your seat is the one on your boarding pass, at the front (a small aeroplane with no front cabin: row 1)
  if (!planeCabin.enter(f, { business: biz, first, mySeat: first ? r.ticket.seat : undefined, seed })) { boardAirliner(f); return; }
  if (player.group.parent) player.group.parent.remove(player.group);
  f.plane.add(player.group);
  player.group.position.set(0, 0, 0);
  player.group.visible = false;
  player.vel.set(0, 0, 0);
  riddenAirliner = f;                        // (tickets.js holds the aeroplane for you while you are aboard)
  f.cabinGo = false; cabinArrived = false;
  setMode('cabin');
  const s = planeCabin.mySeat, dest = f.toId === 'ny' ? 'NEW YORK' : (bigAirportsFx.byId[f.toId] && bigAirportsFx.byId[f.toId].city) || '?';
  toast(s ? `🧑‍✈️ "Welcome aboard ${f.plane.userData.planeName} to ${dest}! You are in ${s.label}${planeCabin.first ? ', First Class' : planeCabin.cls === 'business' ? ', Business Class' : ''}: ${s.z0 > planeCabin.plan.door0 - 6 ? 'just down here' : 'down the aisle'}, on the ${s.x > 0 ? 'left' : 'right'}. Take your seat (C) and we will close the doors."` : `🧑‍✈️ "Welcome aboard! Take any seat (C)."`, 8000);
  if (first) setTimeout(() => toast(planeCabin.cls === 'business' ? '🥂 First Class: a wide seat at the front, a warm towel and a cold lemonade before take-off. Enjoy!' : '🥂 This little aeroplane has no First Class cabin, so you sit in the front rows, right behind the pilots.', 7000), 8500);
  else if (planeCabin.cls === 'business' && businessEarned() && !localStorage.getItem('tcnm_bizToldDone')) { localStorage.setItem('tcnm_bizToldDone', '1'); setTimeout(() => toast('🥂 You have flown three times with us, so from now on you fly Business Class: the wide seats at the front.', 7000), 8500); }
}
// you sat down in a parked aeroplane you have not flown yet: doors closing, off we go
function departCabin(f) {
  if (f.cabinGo || cabinArrived || f.phase !== 'park') return;
  f.cabinGo = true;
  f.fromId = f.atId;
  f.pax = true;
  const usedTicket = ticketsFx.onBoard(f);
  if (usedTicket) f.toId = usedTicket.toId;
  if (suitcase.state === 'checked' && suitcase.hub === f.atId) suitcase.flying = true;
  screened = false;
  f.waitT = 7;                               // "boarding complete": the doors shut, the bridge pulls back, pushback
  toast('🔔 "Cabin crew, doors to automatic and cross-check." The doors close.', 5000);
}
// walk off the aeroplane: onto its jet bridge if it has one docked, else into the terminal as before
function exitCabin(f) {
  const info = bigAirportsFx.byId[f.atId], bz = info && f.gateIdx != null && info.bridgeAt ? info.bridgeAt(f.gateIdx) : null;
  planeCabin.leave();
  f.plane.remove(player.group);
  scene.add(player.group);
  player.group.visible = true;
  if (bz && bz.docked) { player.spawn(bz.stepIn.x, bz.stepIn.z); player.group.position.y = bz.floor; }
  else if (info) { const asp = info.arrivalSpot(f.gateIdx || 0); player.spawn(asp.x, asp.z); }
  player.vel.set(0, 0, 0);
  if (riddenAirliner === f) riddenAirliner = null;
  f.pax = false; f.cabinGo = false;
  if (cabinArrived) { cabinArrived = false; f.waitT = Math.min(f.waitT, 4); localStorage.setItem('tcnm_flightsFlown', String(flightsFlown() + 1)); if (FREQUENT_FLYER_FRONT && flightsFlown() === 3) setTimeout(() => toast('🥂 That was your third flight! From your next one, you fly Business Class.', 7000), 2500); }
  setMode('walk');
}
// walking down a jet bridge into the aeroplane's open door is how you board
let _bridgeWarnT = 0;
function bridgeBoardCheck() {
  const p = player.group.position;
  for (const f of airliners) {
    if (f.phase !== 'park' || f.gateIdx == null || !f.plane.userData.cabin || f.cabinGo) continue;
    const info = bigAirportsFx.byId[f.atId]; if (!info || !info.bridgeAt) continue;
    if (Math.hypot(info.x - p.x, info.z - p.z) > 900) continue;
    const bz = info.bridgeAt(f.gateIdx); if (!bz || !bz.docked) continue;
    if (Math.hypot(bz.door.x - p.x, bz.door.z - p.z) > 1.15 || Math.abs(p.y - bz.floor) > 0.9) continue;
    const no = noBoardingMsg(f);
    const why = suitcase.state === 'carry' ? '🧳 Hand in your suitcase at BAG DROP before you board.' : !screened ? '🛂 You have to go through SECURITY before you can board.' : no;
    if (why) {
      if (performance.now() - _bridgeWarnT > 4000) { _bridgeWarnT = performance.now(); toast(`🧑‍✈️ "Boarding pass, please." ${why}`, 6000); }
      p.x += (bz.stepIn.x - bz.door.x) * 0.25; p.z += (bz.stepIn.z - bz.door.z) * 0.25;     // (the crew keep you on the bridge)
      return;
    }
    enterCabin(f);
    return;
  }
}
// what a gate agent says when the aeroplane in front of you is not one you can board
function noBoardingMsg(f) {
  const r = ticketsFx.forPlane(f);
  if (r.ok) return null;
  const k = r.ticket;
  if (r.why === 'none') return '🎫 No ticket, no boarding. Buy one at the check-in desks or on your phone (📱 Phone), then come back.';
  if (r.why === 'early') return `🎫 ${k.no} to ${k.to} starts boarding ${ticketsFx.at(ticketsFx.boardsAbs(k))}. Gate ${k.gate}. Have a look round the shops!`;
  return `🎫 This is not your aeroplane. Your ${k.no} to ${k.to} leaves from gate ${k.gate}: ${ticketWay(k)}.`;
}

// flight path for Texas hub ↔ New York International (far pocket city)
function buildNyShuttlePath(plane, fromKind) {
  // fromKind: 'to_ny' (from Austin hub) or 'from_ny' (back to Austin)
  const austin = bigAirportsFx.byId.hub_austin;
  const ny = newYorkFx.airport;
  const cruiseY = 320;
  let pts;
  if (fromKind === 'to_ny') {
    const a = austin;
    const adx = (a.runEnd.x - a.runStart.x), adz = (a.runEnd.z - a.runStart.z);
    const aL = Math.hypot(adx, adz) || 1;
    const ux = adx / aL, uz = adz / aL;
    const st = gateOps.lineupPoint('hub_austin');            // (gateops.js has taxied it out and lined it up here)
    pts = [
      [st.x, a.y + 0.28, st.z],
      [st.x + ux * 12, a.y + 0.28, st.z + uz * 12],
      [a.runEnd.x, a.y + 2, a.runEnd.z],
      [a.runEnd.x + ux * 400, a.y + 90, a.runEnd.z + uz * 400],
      [(a.x + ny.x) * 0.5, cruiseY, (a.z + ny.z) * 0.5],
      [ny.x - 180, cruiseY, ny.z + 80],
      [ny.runStart.x, ny.y + 40, ny.runStart.z],
      [ny.runStart.x + 40, ny.y + 8, ny.runStart.z],
      [ny.gate.x, ny.y + 0.28, ny.gate.z],
    ];
  } else {
    const a = austin;
    const bdx = (a.runEnd.x - a.runStart.x), bdz = (a.runEnd.z - a.runStart.z);
    const bL = Math.hypot(bdx, bdz) || 1;
    const ux = bdx / bL, uz = bdz / bL;
    // it lands, rolls the length of the runway and stops at gateops.js's exit point; gateops.js then taxis it in
    const ex = gateOps.exitPoint('hub_austin');
    const TOUCH = [a.runStart.x + ux * 8, a.y + 0.28, a.runStart.z + uz * 8];
    pts = [
      [plane.position.x, ny.y + 0.28, plane.position.z],
      [ny.runStart.x, ny.y + 0.28, ny.runStart.z],
      [ny.runEnd.x, ny.y + 2, ny.runEnd.z],
      [ny.runEnd.x + 200, ny.y + 80, ny.runEnd.z],
      [(a.x + ny.x) * 0.5, cruiseY, (a.z + ny.z) * 0.5],
      [a.runStart.x - ux * 2400, a.y + 220, a.runStart.z - uz * 2400],
      [a.runStart.x - ux * 150, a.y + 12, a.runStart.z - uz * 150],
      TOUCH,
      [(TOUCH[0] + ex.x) / 2, a.y + 0.28, (TOUCH[2] + ex.z) / 2],
      [ex.x, a.y + 0.28, ex.z],
    ];
    const path = new OpenTrack(pts);
    return {
      path,
      marks: {
        thresh: path.L * 0.05,
        rotate: path.L * 0.12,
        final: path.closestS(a.runStart.x - ux * 2400, a.runStart.z - uz * 2400),
        touch: path.closestS(TOUCH[0], TOUCH[2]),
        roll: path.L + 1,                                       // (the runway is given back by gateops.js, once the tail is clear of it)
        long: true,
      },
      destGate: null,
    };
  }
  const path = new OpenTrack(pts);
  return {
    path,
    marks: {
      thresh: path.closestS(pts[1][0], pts[1][2]),
      rotate: path.closestS(austin.runEnd.x, austin.runEnd.z),       // (Austin's runway is given back here)
      final: path.L * 0.78,
      touch: path.L * 0.9,
      roll: path.L * 0.94,
    },
    destGate: 0,
  };
}

function parkNyAirliner(f) {
  const ny = newYorkFx.airport;
  f.plane.position.set(ny.gate.x, ny.y + 0.28, ny.gate.z);
  f.plane.rotation.set(0, ny.gate.yaw, 0);
  f.atId = 'ny'; f.fromId = 'ny'; f.phase = 'park';
  f.destGateIdx = null; f._hdg = undefined; f.held = false;
}

function launchNyShuttle(f) {
  f.held = false;
  if (f.role === 'ny_to') {
    // pushed back and taxied out at Austin by gateops.js, like every other airliner there; it flies from the line-up
    if (!gateOps.depart(f)) { f.waitT = 0.5; return; }        // something is in the way of the pushback: try again shortly
    const { path, marks } = buildNyShuttlePath(f.plane, 'to_ny');
    f.path = path; f.marks = marks; f.s = 0; f.v = 0; f.phase = 'fly';
    f.toId = 'ny'; f.fromId = f.atId || 'hub_austin';
  } else if (f.role === 'ny_from') {
    const built = buildNyShuttlePath(f.plane, 'from_ny');
    f.path = built.path; f.marks = built.marks; f.s = 0; f.v = 0; f.phase = 'fly';
    f.toId = 'hub_austin'; f.fromId = 'ny';
    f.destGateIdx = null;                                     // (gateops.js chooses its Austin gate on the approach)
  }
  f._depDone = false; f._arrDone = false; f._hdg = undefined;
}

function makeContrail() {
  const N = 40;
  const positions = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(geo, _contrailMat);
  line.frustumCulled = false;
  line.visible = false;
  scene.add(line);
  return { line, positions, lastX: 0, lastY: 0, lastZ: 0, primed: false };
}

function updateContrail(f) {
  const c = f.contrail, p = f.plane.position, pos = c.positions;
  const high = f.phase === 'fly' && (p.y - heightAt(p.x, p.z)) > 70;
  if (!high) {
    if (c.line.visible) { c.line.visible = false; c.primed = false; }
    return;
  }
  if (!c.primed) {
    for (let i = 0; i < pos.length; i += 3) { pos[i] = p.x; pos[i + 1] = p.y - 0.5; pos[i + 2] = p.z; }
    c.primed = true; c.lastX = p.x; c.lastY = p.y; c.lastZ = p.z;
    c.line.visible = true;
  }
  const dx = p.x - c.lastX, dy = p.y - c.lastY, dz = p.z - c.lastZ;
  if (dx * dx + dy * dy + dz * dz > 64) {        // moved >8m → drop a new puff
    for (let i = pos.length - 1; i >= 3; i--) pos[i] = pos[i - 3];
    pos[0] = p.x; pos[1] = p.y - 0.5; pos[2] = p.z;
    c.lastX = p.x; c.lastY = p.y; c.lastZ = p.z;
  }
  c.line.geometry.attributes.position.needsUpdate = true;
}


let _dockT = 0;
function updateAirliners(dt) {
  if (skyStart.length) {
    // the aeroplanes that begin the day in the air: each on a flight between two airports, at a different place along it
    const N = skyStart.length;
    skyStart.forEach((f, i) => {
      const wide = f.plane.userData.size.span > 45;
      let from = HUB_IDS[i % HUB_IDS.length], to = HUB_IDS[(i * 2 + 1) % HUB_IDS.length];
      if (to === from || (wide && to === 'hub_houston')) to = HUB_IDS[(HUB_IDS.indexOf(to) + 1) % HUB_IDS.length];
      if (to === from) to = HUB_IDS[(HUB_IDS.indexOf(to) + 1) % HUB_IDS.length];
      const { path, marks } = buildAirlinerPath(f.plane, from, to, null, { start: gateOps.lineupPoint(from), exit: gateOps.exitPoint(to) });
      f.fromId = from; f.toId = to; f.atId = from; f.path = path; f.marks = marks; f._depDone = true; f._arrDone = false;
      const a = marks.rotate + 300, b = marks.final - 2700;
      f.s = a + Math.max(0, b - a) * ((i * 5 % N) + 0.5) / N; f.v = f.plane.userData.cruise || 95;
      f.plane.visible = true;
      poseFlightPlaneSmooth(f, 0.016);
    });
    skyStart.length = 0;
  }
  gateOps.update(dt, _pw);
  ticketsFx.update(dt, riddenAirliner);
  // the jet bridges meet whichever aeroplane is parked at their gate, at its own door height (bigairports.js)
  if ((_dockT -= dt) <= 0) {
    _dockT = 0.5;
    for (const id of HUB_IDS) {
      const A = bigAirportsFx.byId[id]; if (!A || !A.dockBridge) continue;
      const at = new Map();
      for (const f of airliners) if (f.phase === 'park' && f.atId === id && f.gateIdx != null && !(f.cabinGo && f.waitT < 5 && planeCabin.plane !== f)) at.set(f.gateIdx, f);
      for (let g = 0; g < A.gates.length; g++) { const f = at.get(g); A.dockBridge(g, f && !(f.cabinGo && f.waitT < 5) ? doorSillWorld(f) : null); }
    }
  }
  for (const f of airliners) {
    if (f.phase === 'park') {
      // a gate jet rotates its posted destination every so often (departures board)
      if (!f.ops && f.role === 'gate' && f !== riddenAirliner && f.atId === f.homeId && !f.ticket) {
        f.rotT -= dt;
        if (f.rotT <= 0) { f.toId = nextHub(f.toId, f.homeId); f.rotT = 22 + Math.random() * 12; }
      }
      // NY shuttles keep a fixed destination while parked
      if ((f.role === 'ny_to' || f.role === 'ny_from') && f !== riddenAirliner) {
        f.toId = f.role === 'ny_to' ? 'ny' : 'hub_austin';
      }
      if (planeCabin.plane === f && !f.cabinGo) f.waitT = Math.max(f.waitT, 3);     // you are aboard and not sat down yet (or walking off): it waits for you
      if (f.waitT !== Infinity) {
        f.waitT -= dt;
        if (f.waitT <= 0 && (f.bagHold || f.fuelHold || f.laneHold || (f.paxHold && !f.pax))) f.waitT = 0.3;      // the bags are still going on and the loader is beside the hold: wait for them (baggage.js)
        if (f.waitT <= 0) {
          if (f.role === 'ny_to' || f.role === 'ny_from') launchNyShuttle(f);
          else if (gateOps.cleared(f)) launchAirliner(f);      // (gateops.js: you are aboard, or the aeroplane that will take this gate is nearly here)
          else f.waitT = 0;                                    // its time is up: it stays until it is relieved
        }
      }
      continue;
    }
    // on the ground between gate and runway (gateops.js): pushback, taxi out, taxi in
    let atGate = false;
    if (f.g) {
      const r = gateOps.step(f, dt);
      if (r === 'gate') atGate = true;
      else {
        if (r === 'lined') { f.s = 0; f.v = 0; f._hdg = undefined; f._lift = 0; }   // lined up, the runway is its own: main.js flies it from here
        updateContrail(f);
        continue;
      }
    }
    // flying
    const tv = atGate ? 0 : airSpeed(f.s, f.marks, f.plane.userData.cruise || 95, BIG_SP);
    const toHub = opsHub(f);                                 // (bound for one of the five big airports: gateops.js taxis it in)
    if (!atGate && toHub && advanceFlight(f, dt, tv)) {
      gateOps.startIn(f);                                    // the landing roll is over: taxi in
      updateContrail(f);
      continue;
    }
    if (atGate || (!toHub && advanceFlight(f, dt, tv))) {
      const arr = f.toId;
      releaseAllRunways(f);
      // --- NY shuttle arrivals (two fixed bases — no role swap / gate stack) ---
      if (f.role === 'ny_to' && arr === 'ny') {
        if (f === riddenAirliner) {
          const ny = newYorkFx.airport;
          if (planeCabin.plane === f) { planeCabin.leave(); localStorage.setItem('tcnm_flightsFlown', String(flightsFlown() + 1)); }   // (New York has no jet bridges: you come out at the terminal)
          scene.add(player.group);
          player.group.visible = true;
          player.spawn(ny.terminalFront.x, ny.terminalFront.z);
          player.vel.set(0, 0, 0);
          setMode('walk');
          riddenAirliner = null;
          f.pax = false;
          screened = true;
          toast('✈ Welcome to New York! Thanks for flying — subway M · National Passenger Penn · airport home!', 7500);
          if (missionBoard) missionBoard.note('flight', 1);
          ticketsFx.onLand('ny');
          if (suitcase.flying) unpackSuitcase();
        }
        // plane deadheads home empty so Austin always has an NYC jet ready
        parkAirliner(f, 'hub_austin');
        f.toId = 'ny'; f.waitT = Infinity;
        updateContrail(f);
        continue;
      }
      if (f.role === 'ny_from' && arr === 'hub_austin') {
        if (f === riddenAirliner) {
          const info = bigAirportsFx.byId.hub_austin;
          if (planeCabin.plane === f) { planeCabin.leave(); localStorage.setItem('tcnm_flightsFlown', String(flightsFlown() + 1)); }
          scene.add(player.group);
          player.group.visible = true;
          { const asp = info.arrivalSpot(f.g ? f.g.gate : f.destGateIdx ?? 0); player.spawn(asp.x, asp.z); }
          player.vel.set(0, 0, 0);
          setMode('walk');
          riddenAirliner = null;
          f.pax = false;
          screened = true;
          const cx = ticketsFx.onLand('hub_austin');
          const bagMsg = landSuitcase('hub_austin', f, cx);
          toast(`✈ Welcome back to ${info.city}!${bagMsg || ' Thanks for flying from New York.'}`, bagMsg ? 9000 : 6500);
          if (cx) setTimeout(() => toast(`🎫 Connecting? Your ${cx.no} to ${cx.to} leaves ${ticketsFx.at(cx.depAbs)} from gate ${cx.gate}: ${ticketWay(cx)}.`, 10000), bagMsg ? 9500 : 6600);
        }
        // return jet deadheads back to NY so a Texas flight is always waiting there
        gateOps.onPark(f);                                       // (gateops.js: forget its Austin gate, which is free again)
        parkNyAirliner(f);
        f.toId = 'hub_austin'; f.waitT = Infinity;
        updateContrail(f);
        continue;
      }
      parkAirliner(f, arr);
      const mine = f === riddenAirliner;
      if (f === riddenAirliner && planeCabin.plane === f) {     // you've landed in the cabin: it waits at the gate while you get up and walk off
        cabinArrived = true; f.cabinGo = false;
      } else if (f === riddenAirliner) {                 // you've landed — step off into the terminal
        const info = bigAirportsFx.byId[arr];
        scene.add(player.group);
        player.group.visible = true;
        const asp = info.arrivalSpot(f.gateIdx);
        player.spawn(asp.x, asp.z);
        player.vel.set(0, 0, 0);
        setMode('walk');
        riddenAirliner = null;
        f.pax = false;
      }
      if (mine) {
        const info = bigAirportsFx.byId[arr];
        screened = true;   // you stepped off airside — already past security
        const cx = ticketsFx.onLand(arr);
        const bagMsg = landSuitcase(arr, f, cx);
        toast(bagMsg ? `✈ Welcome to ${info.city}!${bagMsg}` : `✈ Welcome to ${info.city}! Thanks for flying ${f.plane.userData.planeName}.`, bagMsg ? 9000 : 6000);
        if (cx) setTimeout(() => toast(`🎫 Connecting? Your ${cx.no} to ${cx.to} leaves ${ticketsFx.at(cx.depAbs)} from gate ${cx.gate}: ${ticketWay(cx)}. You stay airside, no security again.`, 10000), bagMsg ? 9500 : 6500);
      }
      // decide what this jet does next
      if (f.ops) { /* gateops.js: parkAirliner has set its stay and the city on its sign */ }
      else if (f.role === 'gate') {
        if (arr === f.homeId) { f.waitT = 600; f.toId = nextHub(f.homeId, f.homeId); f.rotT = 20; }   // home again — wait for a rider (and post a real destination: it read "to AUSTIN" at Austin)
        else { f.toId = f.homeId; f.waitT = 4; }            // deadhead back home empty
      } else if (f.role !== 'ny_to' && f.role !== 'ny_from') {
        f.toId = otherHub(arr); f.waitT = 4 + Math.random() * 5;  // sky fleet keeps moving
      }
      updateContrail(f);
      continue;
    }
    poseFlightPlaneSmooth(f, dt);
    updateContrail(f);
  }
}

// Your checked suitcase at the end of a flight (returns what to add to the welcome). On a connection it goes through
// to the next aeroplane: it used to be put on the claim belt of the airport where you only change, landside, while
// you stayed airside and flew on without it.
function landSuitcase(arr, f, cx) {
  if (!suitcase.flying) return '';
  suitcase.flying = false;
  if (cx) { suitcase.state = 'checked'; suitcase.hub = arr; saveSuitcase(); return ` 🧳 Your suitcase is checked through to ${cx.to}: you do not collect it here.`; }
  const info = bigAirportsFx.byId[arr];
  suitcase.state = 'belt'; suitcase.hub = arr; suitcase.belt = (f.gateIdx || 0) % 2; saveSuitcase();
  info.terminal.putMyBag(suitcase.belt);
  return ` 🧳 Your suitcase is on BAGGAGE CLAIM ${suitcase.belt + 1}: follow the signs out past the food court.`;
}

// board the ready gate jet at a hub — ride it to its posted city
function boardAirliner(f) {
  if (!f || f.phase !== 'park') return;
  f.fromId = f.atId;
  f.pax = true;
  f.plane.add(player.group);
  { const st = f.plane.userData.seat || { x: 0, y: 2.0, z: -3.0 }; player.group.position.set(st.x, st.y, st.z); }   // a seat by the window
  player.group.visible = false;
  player.vel.set(0, 0, 0);
  riddenAirliner = f;
  const usedTicket = ticketsFx.onBoard(f);
  if (usedTicket) f.toId = usedTicket.toId;
  if (suitcase.state === 'checked' && suitcase.hub === f.atId) { suitcase.flying = true; }
  screened = false;                          // ticket used up — re-screen for the next flight
  f.waitT = 2.6;                             // doors closing, pushing back…
  setMode('fly');
  if (f.plane.userData.size) rig.wantDist = Math.max(19, f.plane.userData.size.L * 0.95);   // far enough back to see the whole aeroplane
  let destLabel = '?';
  if (f.toId === 'ny') destLabel = 'NEW YORK';
  else if (bigAirportsFx.byId[f.toId]) destLabel = bigAirportsFx.byId[f.toId].city;
  toast(`✈ Boarding ${f.plane.userData.planeName} to ${destLabel} — sit back and enjoy!`, 6500);
}

// Every hub's DEPARTURES board shows the airlines' timetable (tickets.js): the next flights you can buy a ticket
// for, with the flight number and gate that the ticket and the phone show. (It used to list whatever jets stood on
// the ramp under made-up TC numbers, so nothing on the board matched a boarding pass.) Your own flight is first, in
// yellow. Looked at about once a second; the canvas is only redrawn when a row changes.
let _boardT = 0;
const _boardSig = {};
function updateDepartureBoards(dt) {
  _boardT -= dt;
  if (_boardT > 0) return;
  _boardT = 0.9;
  for (const hubId of HUB_IDS) {
    const mine = ticketsFx.from(hubId);
    const rows = [];
    for (const k of mine) rows.push({ flight: k.no, dest: k.to, gate: k.gate, status: ticketsFx.status(k), color: '#ffd23b' });
    for (const r of ticketsFx.timetable({ fromId: hubId, horizon: 90 })) {
      if (rows.length >= 5) break;
      if (mine.some((k) => k.id === r.id)) continue;
      const m = r.depAbs - ticketsFx.nowAbs();
      rows.push({ flight: r.no, dest: r.to, gate: r.gate, status: m <= 5 ? 'FINAL CALL' : m <= ticketsFx.BOARD_OPEN ? 'BOARDING' : ticketsFx.fmt(r.depAbs).toUpperCase(), color: m <= ticketsFx.BOARD_OPEN ? '#ffd23b' : '#7fe39a' });
    }
    const sig = rows.map((r) => r.flight + r.gate + r.status).join('|');
    if (_boardSig[hubId] === sig) continue;
    _boardSig[hubId] = sig;
    bigAirportsFx.byId[hubId].board.render(rows);
  }
}
updateDepartureBoards(0);   // seed the boards before the first frame paints

// --- player --------------------------------------------------------------------
const player = new Player();
const alaskaFx = startAlaskaRegion({ scene, trains, player, toast, nightness: () => weatherFx.state.nightness });      // remembers the game; Alaska itself is built on the first visit
// Icon of the Seas: Galveston ⇄ Seward on a timetable, with its terminal, the Seward pier and the Gulf's oil rigs (iconcruise.js)
const cruiseFx = createIconCruise({ scene, player, toast: (m, ms) => toast(m, ms), applePay: () => applePayFx, clock: () => weatherFx.state.clockT, loadAlaska: () => loadAlaskaRegion(), warm: (x, z) => warmTerrain(x, z) });
player.spawn(stations[0].x, stations[0].z);
scene.add(player.group);

dsFx = startDurango({
  scene,
  boardRide: (ride) => boardRide(ride),
  rail: dsRail,
  lay: dsLay,
  trains,
  make: {
    steam: (n) => (n === '473' ? [buildK28(n), buildK28Tender(n)] : n === '493' ? [buildK37(n), buildK37Tender(n)] : [buildK36(n), buildK36Tender(n)]),
    diesel: (n) => [buildDsDiesel(n)],
    switcher: (n) => [buildDurangoSwitcher(n)],
    // a set of coaches: the concession car in the middle, the open-air car (if it has one) on the back
    coaches: (n, open) => Array.from({ length: n }, (_, i) => (open && i === n - 1 ? buildDSOpenAir() : n >= 3 && i === (n >> 1) ? buildDSSnackCar() : buildDSCoach())),
    // the night freight's cars: a boxcar of supplies for a halt, or three mixed cars for Silverton
    freightCars: (kind, n, seed = 0) => (kind === 'supplies'
      ? Array.from({ length: n }, (_, i) => buildBoxcar([0x7a3b2e, 0x6b3526, 0x84402f, 0x70382a][(seed + i) % 4]))
      : seed % 2 === 0
        ? [buildGondola(0x4a3328), buildTankCar(0x1b1d21), buildFlatCar({ load: 'crates' })]
        : [buildBoxcar(0x7d3f30), buildFlatCar({ load: 'dome', loadColor: 0x8e9499 }), buildGondola(0x2b2d31)]),
    // the one-man track cars: a yellow patrol car, or a red fire-patrol car towing a water trailer
    speeder: (kind, i) => buildSpeeder({ kind, number: String(i + 1) }),
    // kept on Silverton's extra siding: a spare engine with a coach, a boxcar, a gondola and a caboose
    spare: () => [buildK36('486'), buildK36Tender('486'), buildDSCoach(), buildBoxcar(0x6b3526), buildGondola(0x4a3328), buildCaboose(0xa8322a)],
  },
  toast,
  nightness: () => weatherFx.state.nightness,
  skyMode: () => weatherFx.state.skyMode,
  toDawn: () => weatherFx.state.toDawn,
  dayCycle: DAY_CYCLE,
  river: dsRiver,
  setMode,
  player,
  // the Durango and Silverton stores (dsshops.js) sell through the same cart and checkout as the airports
  shop: { add: (item, def, where) => { shopWhere = where; shopping.add(item, def); }, checkout: (def, where) => { shopWhere = where; shopping.openCheckout(def, ownedCards()); } },
  shopLabels: { item: (item, st) => shopItemLabel(item, st), till: (def) => shopTillLabel(def) },
});
// The time of day is remembered from one visit to the next, and the Durango & Silverton is run forward to
// it before you arrive: at midday its trains are out on the line, not still waiting to leave. A first visit
// (nothing remembered) starts early in the morning, five minutes before the steam train goes.
{
  let saved = NaN;
  try { saved = parseFloat(localStorage.getItem('tcnm_tod')); } catch (e) { /* no storage */ }
  if (dsFx && saved >= 0 && saved < 1 && !/[?&]fresh\b/.test(location.search)) {
    const sec = ((saved - weatherFx.state.clockT + 1) % 1) * DAY_CYCLE;
    if (sec > 20) dsFx.skip(sec, (s) => weatherFx.advance(s));
  }
  const keep = () => { try { localStorage.setItem('tcnm_tod', weatherFx.state.clockT.toFixed(5)); } catch (e) { /* no storage */ } };
  setInterval(keep, 5000);
  window.addEventListener('pagehide', keep);
}

// handheld flashlight. F while walking or riding. The beam follows where you look.
const flash = new THREE.SpotLight(0xfff1c8, 0, 42, 0.62, 0.42, 0.55);
flash.castShadow = false;
flash.visible = false;
scene.add(flash);
scene.add(flash.target);
const flashFill = new THREE.PointLight(0xffe6b0, 0, 9, 1.4);
flashFill.visible = false;
scene.add(flashFill);
const flashBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.1, 0.1, 0.32),
  new THREE.MeshLambertMaterial({ color: 0x1c1c1c, emissive: 0x000000 }),
);
flashBody.position.set(0.42, 1.2, 0.34);
player.body.add(flashBody);
const flashLens = new THREE.Mesh(
  new THREE.BoxGeometry(0.08, 0.08, 0.04),
  new THREE.MeshLambertMaterial({ color: 0xfff3c4, emissive: 0x000000 }),
);
flashLens.position.set(0.42, 1.2, 0.5);
player.body.add(flashLens);
let flashWant = false;
const _flashDir = new THREE.Vector3();
function setFlashlight(on) {
  flashWant = on;
  toast(on ? '🔦 Flashlight on. Press F again to turn it off.' : '🔦 Flashlight off.');
}
function toggleFlashlight() { setFlashlight(!flashWant); }

// --- multiplayer: other players as remote avatars + name tags ----------------
const remoteAvatars = new Map(); // id -> { player, target, label }
const mpTagLayer = document.getElementById('mp-nametags');
const _mpProj = new THREE.Vector3();
let mpChip = null;
if (IS_MP) {
  if (mpTagLayer) mpTagLayer.hidden = false;
  mpChip = document.createElement('div');
  mpChip.id = 'mp-hud-chip';
  mpChip.textContent = `👥 Multiplayer  ·  Room ${MP_SESSION.code}  ·  ${MP_SESSION.profileName || 'You'}`;
  document.body.appendChild(mpChip);
  status(`Multiplayer room ${MP_SESSION.code} — building shared world…`);
}

function ensureRemoteAvatar(id, data) {
  let entry = remoteAvatars.get(id);
  if (!entry) {
    const rp = new Player();
    // Distinct-ish shirt color from name so friends are easy to spot (until their own outfit arrives)
    let h = 0;
    for (let i = 0; i < (data.name || id).length; i++) h = (h * 31 + (data.name || id).charCodeAt(i)) >>> 0;
    const shirt = (h & 0xffffff) | 0x202020;
    rp.applyLook({ ...DEFAULT_LOOK, shirt: shirt & 0xffffff, hatColor: 0xf2c12e });
    scene.add(rp.group);
    const label = document.createElement('div');
    label.className = 'mp-tag';
    if (mpTagLayer) mpTagLayer.appendChild(label);
    entry = {
      id,
      player: rp,
      label,
      labelKey: '',
      name: data.name || 'Friend',
      lookKey: '',
      decals: [],
      bagMesh: null,
      ghost: null,         // a copy of the car / Cybercab / kart they are in
      ghostKey: '',
      vh: null,
      mode: data.mode || 'walk',
      target: { x: data.x || 0, y: data.y || 0, z: data.z || 0, yaw: data.yaw || 0 },
      fresh: true,
    };
    remoteAvatars.set(id, entry);
  }
  entry.name = data.name || entry.name || 'Friend';
  entry.mode = data.mode || 'walk';
  // 👕 their outfit: shirt and print, cap and its badge, team jacket or hoodie, size, what is in their hand, the suitcase
  const lookKey = data.lk ? JSON.stringify(data.lk) : '';
  if (lookKey && lookKey !== entry.lookKey) {
    entry.lookKey = lookKey;
    try { mpDressRemote(entry, data.lk); } catch (err) { console.warn('[TCNM multiplayer] could not dress a friend:', err); }
  }
  // 🚗 what they are in. (An older copy of the game sends only `car`.)
  const vh = data.vh || (entry.mode === 'car' && data.car && data.car.model
    ? { k: 'car', m: data.car.model, c: data.car.color, e: '🚗', n: 'driving' } : null);
  entry.vh = vh;
  mpSetGhost(entry, vh);
  const t = tagText(entry.name, vh);
  const key = t.main + '|' + t.sub;
  if (entry.labelKey !== key) {
    entry.labelKey = key;
    entry.label.textContent = t.main;
    if (t.sub) { const sm = document.createElement('small'); sm.textContent = t.sub; entry.label.appendChild(sm); }
  }
  entry.target.x = data.x || 0;
  entry.target.y = data.y || 0;
  entry.target.z = data.z || 0;
  entry.target.yaw = data.yaw || 0;
  return entry;
}

// Put a friend's outfit on their avatar: the same look, prints and badges as on their own screen.
function mpDressRemote(entry, lk) {
  const rp = entry.player;
  const { look: L, extra: X } = decodeLook(lk, DEFAULT_LOOK, {
    shirt: (k) => !!SHIRTS[k],
    shopItem: (k) => !!SHOP_ITEMS[k],
    layerItem: (k) => !!(SHOP_ITEMS[k] && SHOP_ITEMS[k].layer),
    heldItem: (k) => !!ITEM_CATALOG[k],
  });
  const lay = X.layerItem ? SHOP_ITEMS[X.layerItem] : null;
  L.layer = lay ? layerOf(lay) : null;
  rp.hatLogo = X.hatLogo && L.hatStyle === 'cap' ? capLogoTex(SHOP_ITEMS[X.hatLogo]) : null;
  rp.applyLook(L);
  if (X.scale != null) rp.setScale(X.scale);
  const chest = rp.rig && rp.rig.chest;
  for (const m of entry.decals) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); }
  entry.decals = [];
  if (chest) {
    clearLayerDecals(chest);
    if (lay) layerDecals(chest, lay);                                     // (a jacket or hoodie hides the shirt's print)
    else if (X.lightsOut) entry.decals.push(chestPrintMesh(chest, lightsOutTex()));
    else if (X.print && SHIRTS[X.print]) entry.decals.push(chestPrintMesh(chest, SHIRTS[X.print].tex()));
  }
  rp.setHeldItem(X.held, makeHeldItem);
  const elbow = rp.armL && rp.armL.userData.elbow;
  if (X.bag && !entry.bagMesh && elbow) { entry.bagMesh = suitcaseMesh(); elbow.add(entry.bagMesh); }
  if (entry.bagMesh) entry.bagMesh.visible = X.bag;
}

// Build (or drop) the copy of the vehicle a friend is in. Their avatar sits in it at their seat.
function mpSetGhost(entry, vh) {
  const kind = vh && GHOSTS.has(vh.k) ? vh.k : '';
  const key = kind ? `${kind}|${vh.m || ''}|${vh.c | 0}` : '';
  if (key === entry.ghostKey) return;
  const g = entry.player.group;
  if (entry.ghost) {
    if (g.parent === entry.ghost) { entry.ghost.remove(g); scene.add(g); }
    g.position.copy(entry.ghost.position);
    g.visible = true;
    scene.remove(entry.ghost);
    entry.ghost = null;
  }
  entry.ghostKey = key;
  if (!kind) return;
  let mesh = null;
  try {
    if (kind === 'car') mesh = buildCarModel(vh.m, vh.c | 0);
    else if (kind === 'cybercab') mesh = buildRoadCar({ type: 'cybercab', color: vh.c != null ? vh.c : 0xcbb994, hollow: true, cabin: true });
    else if (kind === 'kart') mesh = buildKartModel(vh.c != null ? vh.c : 0xd11f24, null);
  } catch (err) { mesh = null; }
  if (!mesh) { entry.ghostKey = ''; return; }
  mesh.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
  mesh.position.set(entry.target.x, entry.target.y, entry.target.z);
  mesh.rotation.y = entry.target.yaw;
  scene.add(mesh);
  entry.ghost = mesh;
  entry.fresh = true;
  if (kind !== 'car' && Array.isArray(vh.st)) {                          // sit them in it (a street car's body is closed, so they are not drawn)
    scene.remove(g);
    mesh.add(g);
    g.position.set(vh.st[0], vh.st[1] + (kind === 'cybercab' ? -0.4 : 0), vh.st[2]);   // (the cab's seat height puts a grown-up's head through the roof)
    g.rotation.set(0, 0, 0);
    entry.player.body.rotation.y = 0;
  }
}

/** Menu label → remote player id (rebuilt each time G opens the list). */
let mpTeleportNameToId = new Map();

/** Build G-menu rows for every other player currently in the room. */
function mpFriendTeleportItems() {
  mpTeleportNameToId = new Map();
  if (!IS_MP) return [];
  const items = [];
  const nameCount = new Map();
  for (const [id, entry] of remoteAvatars) {
    const n = entry.name || 'Friend';
    const count = (nameCount.get(n) || 0) + 1;
    nameCount.set(n, count);
    let label = `👥 Go to ${n}`;
    if (count > 1) label = `👥 Go to ${n} (${count})`;
    items.push({ name: label, state: 'friend in this room' });
    mpTeleportNameToId.set(label, id);
  }
  return items;
}

function teleportToMpFriend(friendId) {
  const entry = remoteAvatars.get(friendId);
  if (!entry) {
    toast('That friend left the room.');
    return;
  }
  // Must be on foot so we don't leave a runaway train mid-drive without meaning to
  if (mode !== 'walk') {
    toast('Hop off first (E), then press G and pick your friend!', 4500);
    return;
  }
  const t = entry.target;
  const yaw = t.yaw || 0;
  // Stand a few meters beside them, not inside their avatar
  const x = (t.x || 0) + Math.sin(yaw) * 4;
  const z = (t.z || 0) + Math.cos(yaw) * 4;
  player.spawn(x, z);
  player.facing = yaw;
  player.body.rotation.y = yaw;
  player.vel.set(0, 0, 0);
  toast(`👥 Teleported to ${entry.name || 'friend'}!`);
}

/** Resolve a "👥 Go to …" menu pick to a remote avatar id. */
function mpFriendIdFromMenuName(name) {
  if (!name || !name.startsWith('👥 Go to ')) return null;
  if (mpTeleportNameToId.has(name)) return mpTeleportNameToId.get(name);
  // Fallback if the map was cleared: match by profile name
  const who = name.slice('👥 Go to '.length).replace(/\s*\(\d+\)\s*$/, '');
  for (const [id, entry] of remoteAvatars) {
    if ((entry.name || '') === who) return id;
  }
  if (remoteAvatars.size === 1) return remoteAvatars.keys().next().value;
  return null;
}

function removeRemoteAvatar(id) {
  const entry = remoteAvatars.get(id);
  if (!entry) return;
  const g = entry.player.group;
  if (g.parent) g.parent.remove(g);
  if (entry.ghost) scene.remove(entry.ghost);
  if (entry.label && entry.label.parentNode) entry.label.parentNode.removeChild(entry.label);
  remoteAvatars.delete(id);
}

function syncRemotePlayers(list) {
  const seen = new Set();
  for (const p of list) {
    if (!p || !p.id) continue;
    if (p.id === MP_SESSION.playerId) continue; // don't draw ourselves twice
    seen.add(p.id);
    ensureRemoteAvatar(p.id, p);
  }
  for (const id of [...remoteAvatars.keys()]) {
    if (!seen.has(id)) removeRemoteAvatar(id);
  }
  if (mpChip) {
    const n = 1 + remoteAvatars.size;
    mpChip.textContent = `👥 Multiplayer  ·  Room ${MP_SESSION.code}  ·  ${n}/4  ·  ${MP_SESSION.profileName || 'You'}`;
  }
}

// What friends need to draw you this frame: where you are (in the world, even when you sit in something),
// your outfit (packed, sent only when it changes) and what you are in.
const _mpW = new THREE.Vector3(), _mpQ = new THREE.Quaternion(), _mpF = new THREE.Vector3();
function mpWorldYaw(obj) { obj.getWorldQuaternion(_mpQ); _mpF.set(0, 0, 1).applyQuaternion(_mpQ); return Math.atan2(_mpF.x, _mpF.z); }
function mpMyPose() {
  const lk = encodeLook(look, {
    scale: player.scale, held: heldItemId, bag: suitcase.state === 'carry' && mode === 'walk', hatLogo: shownCapLogo(),
  });
  const out = { mode, look: lk };
  // in a street car: the car's own position (the parked car in a friend's world stays put; they get a copy)
  if (mode === 'car' && carGame.active) {
    const st = carGame.state();
    out.x = st.x; out.y = st.y; out.z = st.z; out.yaw = st.yaw || 0;
    out.car = { model: st.model, color: st.color, name: st.name };
    out.veh = vehicleFor({ mode, kind: 'car', model: st.model, color: st.color, name: st.name });
    return out;
  }
  // in a Cybercab or a go-kart: the vehicle's position and your seat in it, so friends see you sitting in a copy
  const cab = mode === 'fairride' && fairRide && taxiFx && fairRide.ride === taxiFx.ride ? taxiFx.cabs.find((c) => c.car === fairRide.mount) : null;
  if (cab || mode === 'kart') {
    const veh = cab ? cab.car : player.group.parent;
    if (veh && veh !== scene) {
      veh.getWorldPosition(_mpW);
      out.x = _mpW.x; out.y = _mpW.y; out.z = _mpW.z; out.yaw = mpWorldYaw(veh);
      out.veh = vehicleFor(cab
        ? { mode, kind: 'cybercab', name: 'riding a Cybercab', emoji: '🚕', color: cab.red ? 0xc8102e : undefined, seat: fairRide.ride.seat }
        : { mode, kind: 'kart', seat: player.group.position });
      return out;
    }
  }
  // driving a train: the engine (you are hidden in its cab); a train you spawned is on their screen too
  if (mode === 'drive' && activeEntry && activeEntry.train) {
    const loco = activeEntry.train.loco.group.position;
    out.x = loco.x; out.y = loco.y + 2.2; out.z = loco.z;
    out.yaw = activeEntry.train.loco.group.rotation.y || 0;
    const nm = (activeEntry.def && activeEntry.def.name) || activeEntry.train.name;
    out.veh = vehicleFor({ mode, name: nm ? `driving the ${nm}` : '', hidden: true, train: !activeEntry.permanent && !activeEntry.mpRemote ? activeEntry.mpLocalId : null });
    return out;
  }
  // anything else (walking, a ride, a plane, a boat, a seat on a train): where your body really is
  player.group.updateWorldMatrix(true, false);
  player.group.getWorldPosition(_mpW);
  out.x = _mpW.x; out.y = _mpW.y; out.z = _mpW.z;
  out.yaw = mpWorldYaw(player.body);
  if (mode === 'walk') { out.veh = null; return out; }
  let name = '', emoji = '';
  if (mode === 'fairride' && fairRide) { name = `riding the ${fairRide.ride.name}`; emoji = fairRide.ride.emoji || ''; }
  else if ((mode === 'ride' || mode === 'inside') && activeEntry && activeEntry.def && activeEntry.def.name) name = `aboard the ${activeEntry.def.name}`;
  out.veh = vehicleFor({ mode, name, emoji, hidden: !player.group.visible, lie: mode === 'fairride' && fairRide && fairRide.ride.pose === 'lie' });
  return out;
}

function updateRemoteAvatars(dt) {
  const k = Math.min(1, dt * 10);
  for (const entry of remoteAvatars.values()) {
    const t = entry.target, vh = entry.vh;
    const rp = entry.player, g = rp.group;
    const ghost = entry.ghost;
    // a friend driving one of their own trains: their train is already on your screen, so the tag rides its cab
    let train = null;
    if (vh && vh.k === 'train' && vh.t) {
      const te = remoteTrainEntries.get(`${entry.id}/${vh.t}`);
      if (te && te.train && te.train.loco) train = te.train.loco.group;
    }
    const mover = ghost || g;
    const tx = train ? train.position.x : t.x, ty = train ? train.position.y + 1.2 : t.y, tz = train ? train.position.z : t.z;
    const far = Math.hypot(tx - mover.position.x, tz - mover.position.z) > 60;   // a teleport: jump there, do not glide across the map
    const kk = entry.fresh || far ? 1 : k;
    entry.fresh = false;
    const px = mover.position.x, pz = mover.position.z;
    mover.position.x += (tx - mover.position.x) * kk;
    mover.position.y += (ty - mover.position.y) * kk;
    mover.position.z += (tz - mover.position.z) * kk;
    if (ghost) {
      let d = (t.yaw || 0) - ghost.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      ghost.rotation.y += d * kk;
      const sp = dt > 0 ? Math.hypot(ghost.position.x - px, ghost.position.z - pz) / dt : 0;
      const ws = ghost.userData && ghost.userData.wheels;                   // roll the wheels at the speed it is going
      if (ws) for (const w of ws) w.rotation.x += sp * dt / 0.34;
      g.visible = entry.ghostKey.startsWith('car') ? false : true;
    } else {
      rp.facing = t.yaw;
      rp.body.rotation.y = t.yaw;
      g.visible = !(vh && vh.hid) && !train;
    }
    // friends walk and run with the same body animation as you do
    const walking = !vh || entry.mode === 'walk' || entry.mode === 'inside';
    if (walking && !ghost && dt > 0) {
      rp.animate(dt, Math.hypot(g.position.x - px, g.position.z - pz) / dt, { onGround: Math.abs(t.y - g.position.y) < 0.6 });
    }
    rp.finishPose(dt);
    if (vh && (vh.sit || ghost) && rp.legL) {                              // sitting down (in a seat, a kart, a ride)
      rp.legL.rotation.x = rp.legR.rotation.x = -1.5;
      rp.armL.rotation.x = rp.armR.rotation.x = vh.k === 'kart' ? -1.0 : -0.3;
    }
    // name tag screen position (above the vehicle, the train or the person)
    if (entry.label) {
      const tagY = ghost ? 2.6 : train ? 4.4 : 2.8 * rp.scale;
      _mpProj.set(mover.position.x, mover.position.y + tagY, mover.position.z);
      _mpProj.project(camera);
      if (_mpProj.z < 1 && _mpProj.z > -1) {
        entry.label.style.display = '';
        entry.label.style.left = ((_mpProj.x + 1) / 2 * window.innerWidth) + 'px';
        entry.label.style.top = ((-_mpProj.y + 1) / 2 * window.innerHeight) + 'px';
      } else {
        entry.label.style.display = 'none';
      }
    }
  }
}

let mpChatUI = null;
if (IS_MP) {
  watchPlayers(syncRemotePlayers);
  watchNetTrains(mpSyncRemoteTrains);
  mpChatUI = mountRoomChatUI();
  window.addEventListener('beforeunload', () => {
    try { clearMyNetTrains(); } catch (e) { /* ignore */ }
    leaveRoom();
  });
}

// --- character look: load the saved outfit and let you change it any time -----
let look = loadLook();
player.applyLook(look);
let charPosing = false;   // true while the Character Creator is open (you spin in place)

// --- your size: restore the size you last chose ([ / ] keys change it live) ----
const savedScale = parseFloat(localStorage.getItem('tcnm_scale2'));
if (savedScale > 0) player.setScale(savedScale);
function resizePlayer(factor) {
  const s = player.setScale(player.scale * factor);
  try { localStorage.setItem('tcnm_scale2', s); } catch (e) { /* full / blocked */ }
  const tag = s >= MAX_SCALE - 1e-3 ? ' (biggest!)' : s <= MIN_SCALE + 1e-3 ? ' (tiniest!)' : '';
  toast(`${factor > 1 ? '🔼 Bigger' : '🔽 Smaller'} — you're now ${Math.round(s * 100)}% size${tag}`);
}

function loadLook() {
  try {
    const s = JSON.parse(localStorage.getItem('tcnm_look'));
    if (s && typeof s.shirt === 'number') return { ...DEFAULT_LOOK, ...s };
  } catch (e) { /* corrupt save — ignore */ }
  return { ...DEFAULT_LOOK };
}
function saveLook() {
  try { localStorage.setItem('tcnm_look', JSON.stringify(look)); } catch (e) { /* full / blocked */ }
}
function openCharacterMenu() {
  if (mode !== 'walk') { toast('🧍 Step off first, then change your look!', 4000); return; }
  charPosing = true;
  rig.wantDist = 6;
  setCharacterUnlocks([...accessoriesUnlocked]);
  setCharacterShirts(shirtList());
  setCharacterLayers(layerList());
  showCharacterMenu(look,
    (newLook) => { Object.assign(look, newLook); syncHatLogo(); player.applyLook(look); applyShirtPrint(); saveLook(); },
    () => { charPosing = false; rig.wantDist = 8; });
}
initCharacterMenu();
// 👕 the shirt from the Lights Out Shop at TX Speedway: black, with the words printed on the front
let _shirtDecal = null;
let _lightsOutTex = null;
function lightsOutTex() {
  if (_lightsOutTex) return _lightsOutTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#15161a'; g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#e8322b'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(96 + k * 80, 52, 26, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = 'bold 58px "Segoe UI", Verdana, sans-serif';
  g.fillText("IT'S LIGHTS OUT", 256, 158); g.fillText('AND AWAY WE GO', 256, 232);
  g.fillStyle = '#e8322b'; g.fillRect(96, 262, 320, 10);
  _lightsOutTex = new THREE.CanvasTexture(c); _lightsOutTex.colorSpace = THREE.SRGBColorSpace;
  return _lightsOutTex;
}
// a print on the front of a chest, curved round it, just proud of the shirt (yours, or a friend's in multiplayer)
function chestPrintMesh(chest, tex) {
  const m = new THREE.Mesh(chestDecalGeometry(0.42, 0.26), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
  chest.add(m);
  return m;
}
function setLightsOutShirt(on) {
  const chest = player.rig && player.rig.chest;
  if (!chest) return;
  if (_shirtDecal) { chest.remove(_shirtDecal); _shirtDecal.geometry.dispose(); _shirtDecal = null; }
  if (on) {
    _shirtDecal = chestPrintMesh(chest, lightsOutTex());
    _shirtDecal.visible = !look.layer;                       // (under a team jacket or hoodie it does not show)
  }
}
if (look.lightsOut) setLightsOutShirt(true);

// 👕 souvenir shirts from the airport shops: a print on the chest, kept in your wardrobe (Character menu)
const SHIRTS = {
  sc16: { label: '🏁 racing team 16', color: 0xb8121c, tex: () => shirtPrintTex('team', '16') },
  sc44: { label: '🏁 racing team 44', color: 0xb8121c, tex: () => shirtPrintTex('team', '44') },
};
for (const h of PUBLIC_AIRPORTS) SHIRTS['city:' + h.city] = { label: '✈ ' + h.city, color: 0xf4f2ec, tex: () => shirtPrintTex('city', h.city) };
SHIRTS['city:HOUSTON'] = SHIRTS['city:HOUSTON'] || { label: '✈ HOUSTON', color: 0xf4f2ec, tex: () => shirtPrintTex('city', 'HOUSTON') };   // (the airport's old name: a shirt bought there is kept)
// shirts bought in the shops: worn from your hand (X, then E), the backpack, or the Character menu once you own one
for (const x of Object.values(SHOP_ITEMS)) if (x.look === 'shirt') SHIRTS['shop:' + x.id] = { label: `${x.emoji} ${x.name.replace(/ (Team Shirt|Tee)$/, '')}`, color: x.c, shop: x.id, tex: () => { if (!x._tex) { x._tex = new THREE.CanvasTexture(shirtPrintCanvas(x)); x._tex.colorSpace = THREE.SRGBColorSpace; } return x._tex; } };
// the TX Speedway store's tees (shop.js COTA_TEES): bought at the circuit, so they go straight into the wardrobe and on
for (const t of COTA_TEES) SHIRTS[t.wear] = { label: '🏁 TX Speedway ' + t.name.replace('TX Speedway × ', '').replace(' Car Tee', ''), color: t.shirt, tex: t.o.print };
function wearBought(id) {
  if (SHOP_ITEMS[id] && WEAR[SHOP_ITEMS[id].look] === 'layer') { if (mode === 'walk' && !look.layerItem) wearItem(id); return; }   // a team jacket or hoodie: on, unless you already wear one
  const x = SHOP_ITEMS[id]; if (!x || !x.wear || !SHIRTS[x.wear]) return;
  ownedShirts.add(x.wear); saveSuitcase();
  if (!look.lightsOut && !look.tKit) { if (!look.print) look.shirtBeforePrint = look.shirt; look.print = x.wear; look.shirt = SHIRTS[x.wear].color; player.applyLook(look); applyShirtPrint(); saveLook(); }
  setTimeout(() => toast(`👕 You are wearing your new ${x.name}. Change shirts any time in 🧍 Character.`, 6000), 2500);
}
const ownedShirts = new Set((() => { try { return JSON.parse(localStorage.getItem('tcnm_shirts') || '[]').filter((id) => SHIRTS[id]); } catch (e) { return []; } })());
let _printDecal = null;
function applyShirtPrint() {
  const chest = player.rig && player.rig.chest;
  if (!chest) return;
  if (_printDecal) { chest.remove(_printDecal); _printDecal.geometry.dispose(); _printDecal = null; }
  const sh = look.print && SHIRTS[look.print];
  applyLayerPrint();
  if (!sh || look.lightsOut || look.layer) return;            // (under a jacket or hoodie the shirt's print does not show)
  _printDecal = chestPrintMesh(chest, sh.tex());
}
// 🧥 a team jacket or hoodie over the shirt (teamwear.js): the shell is the player's own (look.layer), the prints are added here
function applyLayerPrint() {
  const chest = player.rig && player.rig.chest;
  if (!chest) return;
  clearLayerDecals(chest);
  if (_shirtDecal) _shirtDecal.visible = !look.layer;
  const x = look.layer && look.layerItem && SHOP_ITEMS[look.layerItem];
  if (x) layerDecals(chest, x);
}
function takeOffLayer() { look.layer = null; look.layerItem = null; player.applyLook(look); applyShirtPrint(); saveLook(); }
function layerList() { return Object.values(SHOP_ITEMS).filter((x) => x.layer && ownsItem(x.id)).map((x) => ({ id: x.id, label: `${x.emoji} ${x.name.replace(' 2026 Team', '')}`, layer: layerOf(x) })); }
function shirtList() { return [...ownedShirts, ...Object.keys(SHIRTS).filter((k) => SHIRTS[k].shop && ownsItem(SHIRTS[k].shop))].map((id) => ({ id, label: SHIRTS[id].label, color: SHIRTS[id].color })); }
if (look.print && !ownedShirts.has(look.print) && !(SHIRTS[look.print] && SHIRTS[look.print].shop)) look.print = null;
if (look.layer && !(look.layerItem && SHOP_ITEMS[look.layerItem] && SHOP_ITEMS[look.layerItem].layer)) { look.layer = null; look.layerItem = null; player.applyLook(look); }
applyShirtPrint();
// 👕🧢 put on a shirt or a hat you bought: its colour, and for a shirt its print, curved round your chest
function wearItem(id) {
  const x = SHOP_ITEMS[id], as = x && (x.wear && SHIRTS[x.wear] ? 'cota' : WEAR[x.look]);
  if (!as) return;
  if (mode !== 'walk') { toast('🧍 Step off first, then change.', 3000); return; }
  if (as === 'layer') {                                    // a team jacket or hoodie (teamwear.js): over whatever shirt you have on
    if (look.layerItem === id) { takeOffLayer(); toast(`${x.emoji} You took off the ${x.name}.`, 3500); return; }
    look.layer = layerOf(x); look.layerItem = id;
    toast(`${x.emoji} You put on the ${x.name}. Take it off or swap it any time in 🧍 Character.`, 4500);
    player.applyLook(look); applyShirtPrint(); saveLook();
    return;
  }
  if (look.tKit || look.lightsOut) { setLightsOutShirt(false); look.lightsOut = false; look.tKit = false; }
  if (as === 'cota') {                                     // a TX Speedway store tee (shop.js COTA_TEES): its own print, kept in the wardrobe
    ownedShirts.add(x.wear); saveSuitcase();
    if (!look.print) look.shirtBeforePrint = look.shirt;
    look.print = x.wear; look.shirt = SHIRTS[x.wear].color;
    toast(`👕 You are wearing the ${x.name}. Change back any time in 🧍 Character.`, 4500);
  } else if (as === 'shirt') {
    if (!look.print) look.shirtBeforePrint = look.shirt;
    look.print = 'shop:' + id; look.shirt = x.c;
    toast(`👕 You are wearing the ${x.name}. Change back any time in 🧍 Character.`, 4500);
  } else {
    look.hatStyle = as; look.hatColor = x.c; look.hatItem = id;
    toast(`${x.emoji} You put on the ${x.name}.`, 4000);
  }
  syncHatLogo(); player.applyLook(look); applyShirtPrint(); saveLook();
}
// the badge on a bought cap stays while you wear that cap in its own colour (the Character menu can change both)
const _capLogos = new Map();
function syncHatLogo() {
  const x = look.hatItem && SHOP_ITEMS[look.hatItem];
  const on = x && x.c === look.hatColor && look.hatStyle === 'cap' && ownsItem(x.id);
  player.hatLogo = on ? capLogoTex(x) : null;
}
function capLogoTex(x) {
  if (!x) return null;
  if (!_capLogos.has(x.id)) { const t = new THREE.CanvasTexture(capLogoCanvas(x)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _capLogos.set(x.id, t); }
  return _capLogos.get(x.id);
}
// the cap badge you show, for friends in multiplayer (the same test as syncHatLogo)
function shownCapLogo() {
  const x = look.hatItem && SHOP_ITEMS[look.hatItem];
  return x && x.c === look.hatColor && look.hatStyle === 'cap' && ownsItem(x.id) ? x.id : null;
}
syncHatLogo(); player.applyLook(look);
// 🧳 your suitcase: new shirts are packed in it; hand it over at bag drop before you fly, then
// pick it up off the baggage claim belt where you land. Only then do the shirts go in your wardrobe.
const suitcase = (() => { try { const v = JSON.parse(localStorage.getItem('tcnm_suitcase') || 'null'); if (v && Array.isArray(v.items)) return v; } catch (e) {} return { state: 'none', items: [], hub: null, belt: 0, flying: false }; })();
suitcase.items = suitcase.items.filter((id) => SHIRTS[id]);
if (suitcase.flying) { suitcase.flying = false; }                       // the game was closed mid-flight: the bag is back at bag drop
if (suitcase.state !== 'none' && !suitcase.items.length) suitcase.state = 'none';
function saveSuitcase() { try { localStorage.setItem('tcnm_suitcase', JSON.stringify(suitcase)); localStorage.setItem('tcnm_shirts', JSON.stringify([...ownedShirts])); } catch (e) {} }
let _suitcaseMesh = null;
// the suitcase in a left hand (yours, or a friend's in multiplayer)
function suitcaseMesh() {
  const k = 1 / 0.66;                                                  // the rig is drawn at 0.66, so build it bigger
  const parts = [
    { geo: new THREE.BoxGeometry(0.42 * k, 0.6 * k, 0.24 * k), color: 0x1f4d7a, y: -0.62 * k },
    { geo: new THREE.BoxGeometry(0.44 * k, 0.05 * k, 0.26 * k), color: 0xf2c12e, y: -0.5 * k },
    { geo: new THREE.BoxGeometry(0.2 * k, 0.03 * k, 0.03 * k), color: 0x17181b, y: -0.2 * k },
    { geo: new THREE.BoxGeometry(0.02 * k, 0.14 * k, 0.02 * k), color: 0x8a8f96, x: 0.09 * k, y: -0.26 * k },
    { geo: new THREE.BoxGeometry(0.02 * k, 0.14 * k, 0.02 * k), color: 0x8a8f96, x: -0.09 * k, y: -0.26 * k },
  ];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.position.set(0, -0.28, 0.02); m.rotation.y = Math.PI / 2;
  return m;
}
function showSuitcase() {
  const want = suitcase.state === 'carry';
  const elbow = player.armL && player.armL.userData.elbow;
  if (!elbow) return;
  if (want && !_suitcaseMesh) {
    _suitcaseMesh = suitcaseMesh();
    elbow.add(_suitcaseMesh);
  }
  if (_suitcaseMesh) _suitcaseMesh.visible = want;
}
function packShirt(id, where) {
  if (ownedShirts.has(id) || suitcase.items.includes(id)) return false;
  if (suitcase.state === 'checked' || suitcase.state === 'belt') { toast('🧳 Your suitcase is not with you. Pick it up first, then come back for this shirt.', 5500); return null; }
  suitcase.items.push(id); suitcase.state = 'carry'; saveSuitcase(); showSuitcase();
  toast(`👕 ${SHIRTS[id].label} shirt, free! It is packed in your suitcase 🧳. To wear it: hand the suitcase in at BAG DROP, fly, then pick it up at BAGGAGE CLAIM.`, 9000);
  return true;
}
function unpackSuitcase() {
  const got = suitcase.items.map((id) => SHIRTS[id].label).join(', ');
  for (const id of suitcase.items) ownedShirts.add(id);
  const first = suitcase.items[0];
  suitcase.items = []; suitcase.state = 'none'; suitcase.hub = null; suitcase.flying = false;
  saveSuitcase(); showSuitcase();
  if (first && !look.lightsOut && !look.tKit) { if (!look.print) look.shirtBeforePrint = look.shirt; look.print = first; look.shirt = SHIRTS[first].color; player.applyLook(look); applyShirtPrint(); saveLook(); }
  toast(`🧳 You got your suitcase! Unpacked: ${got}. Change shirts any time in 🧍 Character.`, 8000);
}
showSuitcase();
if (suitcase.state === 'belt' && bigAirportsFx.byId[suitcase.hub]) bigAirportsFx.byId[suitcase.hub].terminal.putMyBag(suitcase.belt || 0);
setCharacterUnlocks([...accessoriesUnlocked]);
initCharacterButton(openCharacterMenu);
// holdable items bar (pickaxe, ores, …)
initItemBar({ onEquip: (id) => equipItem(id) });
player.setHeldItem(heldItemId, makeHeldItem);
refreshItemBar();

// --- custom train builder: engine model + car models + paint for "My Custom Train" ----
function paintNum(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
  if (typeof v === 'string' && v.trim()) {
    const n = v.startsWith('#') ? parseInt(v.slice(1), 16) : Number(v);
    if (Number.isFinite(n)) return n >>> 0;
  }
  return fallback >>> 0;
}
function loadTrainPaint() {
  try {
    const s = JSON.parse(localStorage.getItem('tcnm_train_paint'));
    if (s && (s.body != null || s.engineId || s.carIds)) {
      return {
        ...DEFAULT_TRAIN_PAINT,
        ...s,
        body: paintNum(s.body, DEFAULT_TRAIN_PAINT.body),
        accent: paintNum(s.accent, DEFAULT_TRAIN_PAINT.accent),
        coach: paintNum(s.coach, DEFAULT_TRAIN_PAINT.coach),
        carIds: Array.isArray(s.carIds) && s.carIds.length
          ? s.carIds.slice(0, 8)
          : [...DEFAULT_TRAIN_PAINT.carIds],
        engineId: s.engineId || DEFAULT_TRAIN_PAINT.engineId,
      };
    }
  } catch (e) { /* corrupt — ignore */ }
  return { ...DEFAULT_TRAIN_PAINT, carIds: [...DEFAULT_TRAIN_PAINT.carIds] };
}
function saveTrainPaint(p) {
  try {
    localStorage.setItem('tcnm_train_paint', JSON.stringify({
      body: paintNum(p.body, DEFAULT_TRAIN_PAINT.body),
      accent: paintNum(p.accent, DEFAULT_TRAIN_PAINT.accent),
      coach: paintNum(p.coach, DEFAULT_TRAIN_PAINT.coach),
      engineId: p.engineId || DEFAULT_TRAIN_PAINT.engineId,
      carIds: Array.isArray(p.carIds) ? p.carIds.slice(0, 8) : [...DEFAULT_TRAIN_PAINT.carIds],
    }));
  } catch (e) { /* full / blocked */ }
}
let trainPaint = loadTrainPaint();

/** Build one engine unit list with paint applied. */
function buildPaintedEngine(engineId, body, accent) {
  // diesel family supports native color opts (best quality)
  if (engineId === 'e-tcnm' || engineId === 'e-pink' || engineId === 'e-custom' || !engineId) {
    return [buildDiesel({ color: body, accent })];
  }
  const engDef = ENGINES.find((e) => e.id === engineId && e.id !== 'e-custom');
  let cars = [];
  try { cars = (engDef && engDef.make()) || []; } catch (e) { cars = []; }
  if (!cars.length) cars = [buildDiesel({ color: body, accent })];
  for (const c of cars) {
    if (c && c.group) recolorGroup(c.group, body, accent);
  }
  return cars;
}

/** Build one car with paint applied. */
function buildPaintedCar(carId, coach, accent) {
  // native color args where the builder supports them
  if (carId === 'c-coach' || carId === 'c-pinkcoach' || carId === 'c-customcoach') {
    return buildCoach(coach);
  }
  if (carId === 'c-boxcar' || carId === 'c-redboxcar') {
    return buildBoxcar(coach);
  }
  const def = CARS.find((c) => c.id === carId);
  if (!def) return null;
  let car = null;
  try { car = def.make(); } catch (e) { return null; }
  if (car && car.group) recolorGroup(car.group, coach, accent);
  return car;
}

/** Build the saved custom consist: chosen engine + cars, then paint. */
function makeCustomConsist() {
  const p = loadTrainPaint();
  const body = paintNum(p.body, DEFAULT_TRAIN_PAINT.body);
  const accent = paintNum(p.accent, DEFAULT_TRAIN_PAINT.accent);
  const coach = paintNum(p.coach, DEFAULT_TRAIN_PAINT.coach);
  const out = buildPaintedEngine(p.engineId, body, accent);
  const ids = Array.isArray(p.carIds) ? p.carIds : [];
  for (const id of ids) {
    const car = buildPaintedCar(id, coach, accent);
    if (car) out.push(car);
  }
  if (!out.length) {
    return [
      buildDiesel({ color: body, accent }),
      buildCoach(coach), buildCoach(coach),
    ];
  }
  return out;
}

function openTrainPaintMenu() {
  // real models only (skip the "custom" meta entries that point back at this builder)
  setTrainBuilderCatalog(
    ENGINES.filter((e) => e.id !== 'e-custom'),
    CARS.filter((c) => c.id !== 'c-customcoach'),
  );
  showTrainPaintMenu(trainPaint,
    (p) => {
      trainPaint = {
        ...DEFAULT_TRAIN_PAINT,
        ...p,
        carIds: Array.isArray(p.carIds) ? p.carIds.slice(0, 8) : [...DEFAULT_TRAIN_PAINT.carIds],
      };
      saveTrainPaint(trainPaint);
      const custom = ROSTER.find(d => d.id === 'custom');
      if (custom) {
        custom.color = '#' + ((trainPaint.body >>> 0) & 0xffffff).toString(16).padStart(6, '0');
        const eng = ENGINES.find((e) => e.id === trainPaint.engineId);
        const n = (trainPaint.carIds || []).length;
        custom.desc = `Your ${eng ? eng.name : 'engine'} + ${n} car${n === 1 ? '' : 's'} · 🎨 Build Train`;
      }
      // keep e-custom / c-customcoach in sync for single-spawn tabs
      const eCustom = ENGINES.find((e) => e.id === 'e-custom');
      if (eCustom) eCustom.color = custom ? custom.color : '#3de0ff';
      const cCustom = CARS.find((c) => c.id === 'c-customcoach');
      if (cCustom) cCustom.color = '#' + ((trainPaint.coach >>> 0) & 0xffffff).toString(16).padStart(6, '0');
      refreshMenus();
    },
    () => {});
}
initTrainPaintMenu();
setTrainBuilderCatalog(
  ENGINES.filter((e) => e.id !== 'e-custom'),
  CARS.filter((c) => c.id !== 'c-customcoach'),
);
initTrainPaintButton(openTrainPaintMenu);
// apply saved paint color to the menu swatch on boot
{
  const custom = ROSTER.find(d => d.id === 'custom');
  if (custom) {
    custom.color = '#' + ((trainPaint.body >>> 0) & 0xffffff).toString(16).padStart(6, '0');
    const eng = ENGINES.find((e) => e.id === trainPaint.engineId);
    const n = (trainPaint.carIds || []).length;
    custom.desc = `Your ${eng ? eng.name : 'engine'} + ${n} car${n === 1 ? '' : 's'} · 🎨 Build Train`;
  }
  refreshMenus();
}

const rig = new CameraRig(camera, canvas);
rig.yaw = 2.6;
const touchUI = initTouchUI();

// --- input ---------------------------------------------------------------------
const keys = new Set();
let mode = 'walk';            // walk | ride | drive | car | cabin (inside an airliner)
let cabinBase = null, cabinWasSeated = false;         // the airliner's heading last frame (the first-person view turns with it)
let driveCam = 'chase';       // chase | cab
// currentPad declared earlier (near refreshMenus) so boot-time menu refresh is safe

function setMode(m) {
  mode = m;
  setHelp(m);
  touchUI.setMode(m);
  if (m === 'walk') { rig.mode = 'walk'; rig.wantDist = 8; }
  if (m === 'ride') { rig.mode = 'chase'; rig.wantDist = 13; }
  if (m === 'inside') { rig.mode = 'chase'; rig.wantDist = 3.4; }
  if (m === 'fly') { rig.mode = 'chase'; rig.wantDist = 19; }
  if (m === 'heli') { rig.mode = 'chase'; rig.wantDist = 16; }
  if (m === 'boat') { rig.mode = 'chase'; rig.wantDist = 28; }
  if (m === 'rocket') { rig.mode = 'chase'; rig.wantDist = 42; }
  if (m === 'drive') { rig.mode = driveCam = 'chase'; rig.wantDist = 17; }
  if (m === 'fairride') { rig.mode = 'chase'; rig.wantDist = fairRide ? fairRide.ride.camDist : 16; }
  if (m === 'berth') { rig.mode = 'cab'; }    // first-person from the pillow, free mouse-look
  if (m === 'bullet') { rig.mode = 'cab'; }   // first-person inside the Bullet Express lounge
  if (m === 'amtrak') { rig.mode = 'cab'; }   // first-person inside the National Passenger lounge
  if (m === 'cabin') { rig.mode = 'cab'; rig.pitch = 0.05; }   // first-person inside an airliner (planecabin.js)
  { const near = m === 'cabin' ? 0.06 : 0.3; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } }   // (close to the seats in a cabin)
  if (m === 'golf') { rig.mode = 'chase'; }   // golf drives the camera itself
  if (m === 'kart') { rig.mode = 'chase'; }   // karting drives the camera itself
  if (m === 'f1watch') { rig.mode = 'chase'; } // the Vegas race drives the camera
  if (m === 'car') { rig.mode = 'chase'; }    // street cars drive the camera itself
  if (m === 'operate') { rig.mode = 'chase'; } // the construction operator drives the camera itself
  if (m === 'atv') { rig.mode = 'chase'; rig.wantDist = 9; }
  if (m === 'bus') { rig.mode = 'chase'; rig.wantDist = 14; }
}

function startVegasWatch() {
  vegasFx.startWatch();
  setMode('f1watch');
  toast('🏎 Las Vegas Grand Prix! Press C to switch camera. Press E to leave.', 5000);
}
function exitVegasWatch() {
  vegasFx.stopWatch();
  const g = vegasFx.gate;
  player.spawn(g.x, g.z);
  setMode('walk');
}

// --- Six Flags rides: hop onto a moving gondola / horse / coaster car ---------
let fairRide = null;   // { ride, mount } while you're aboard a ride
// 💼 work a shift at a big airport (baggage handler or security officer), from the phone's Work tab (workmode.js)
const workFx = createWorkMode({
  scene, player, toast, addCoins: (n) => { addCoins(n); if (n > 0 && missionBoard) missionBoard.note('work', n); }, airports: bigAirportsFx, hubIds: HUB_IDS,
  clock: () => weatherFx.state.timeOfDay, getMode: () => mode, getRide: () => (fairRide ? fairRide.ride : null),
  boardRide: (r) => boardRide(r), exitRide: () => exitRide(), closePhone: () => { if (window.__tcnm_closePhone) window.__tcnm_closePhone(); },
});
let badgesFx = null;   // badges.js, made on the first frame
jacksRail.spawn(placeConsist);
const _bw = new THREE.Vector3();

function boardRide(ride) {
  // climb onto whichever seat is nearest you right now (so the Ferris wheel
  // boards at the bottom, the coaster at the car passing the station, etc.)
  player.worldPos(_v1);
  let mount = ride.mounts[0], bestD = Infinity;
  for (const m of ride.mounts) {
    m.getWorldPosition(_v2);
    const d = (_v2.x - _v1.x) ** 2 + (_v2.y - _v1.y) ** 2 + (_v2.z - _v1.z) ** 2;
    if (d < bestD) { bestD = d; mount = m; }
  }
  mount.add(player.group);
  player.group.position.set(ride.seat.x, ride.seat.y, ride.seat.z);
  player.group.rotation.set(0, 0, 0);
  player.group.visible = !ride.eye;                                 // (a ride you look out of from your seat: you are the camera)
  if (ride.pose === 'tpose') {
    // standing tall with both arms straight out (the TX Speedway letters at Turn 15: you are the T)
    player.legL.rotation.x = 0; player.legR.rotation.x = 0;
    player.armL.rotation.set(0, 0, -1.5); player.armR.rotation.set(0, 0, 1.5); player.rig.tpose = true;   // (settleHuman holds it)
  } else if (ride.pose === 'lie') {
    player.group.rotation.x = -Math.PI / 2;                        // lying down (in bed)
    player.legL.rotation.x = 0; player.legR.rotation.x = 0;
    player.armL.rotation.x = 0; player.armR.rotation.x = 0;
  } else {
    player.legL.rotation.x = -1.5; player.legR.rotation.x = -1.5;   // sitting
    player.armL.rotation.x = player.armR.rotation.x = ride.armX != null ? ride.armX : -0.3;   // holding on (or, armX, hands on a wheel)
  }
  player.vel.set(0, 0, 0);
  ride.justArrived = false;
  fairRide = { ride, mount };
  setMode('fairride');
  if (!ride.quiet) toast(`${ride.emoji} Riding the ${ride.name}! Hold on tight — press E to hop off.`, 6000);
}

function exitRide() {
  if (!fairRide) return;
  const ride = fairRide.ride;
  if (paddockBusFx) paddockBusFx.left(ride);
  fairRide.mount.remove(player.group);
  scene.add(player.group);
  player.group.visible = true;
  player.group.rotation.set(0, 0, 0);
  player.legL.rotation.x = 0; player.legR.rotation.x = 0;
  player.armL.rotation.set(0, 0, 0); player.armR.rotation.set(0, 0, 0); player.rig.tpose = false;
  player.spawn(ride.board.x, ride.board.z + 2);
  if (ride.board.y != null) player.group.position.y = ride.board.y;      // (a platform that is not on the ground: the Skyway's)
  player.vel.set(0, 0, 0);
  fairRide = null;
  setMode('walk');
  if (!ride.quiet) toast(`${ride.emoji} Hope you had fun on the ${ride.name}!`, 3500);
}

// 🚕 Z: the taxi's pin map. On foot downtown: drop the pin where it should pick you up. In the taxi:
// drop the pin where you want to go.
const taxiMap = createTaxiMap({
  snap: (x, z) => taxiFx.snap(x, z),
  getPlayer: () => { player.worldPos(_v2); return { x: _v2.x, z: _v2.z }; },
  getTaxi: () => taxiFx.pos,
  getCabs: () => taxiFx.all,
});
function taxiDropoff() {
  taxiMap.show('dropoff', null, (p) => { if (taxiFx.goTo(p.x, p.z)) toast('🚕 On our way. Press Z to change the pin, E to get out.', 4500); });
}
function taxiKey() {
  if (taxiMap.isOpen()) { taxiMap.close(); return; }
  if (fairRide && fairRide.ride === taxiFx.ride) { taxiDropoff(); return; }
  if (mode !== 'walk') { toast('🚕 Hop off first, then press Z downtown in Austin for a driverless taxi.'); return; }
  player.worldPos(_v1);
  if (!inTaxiArea(_v1.x, _v1.z)) { toast('🚕 The Cybercabs run in downtown Austin, on the Airport Boulevard and on the TX Speedway road. Go there and press Z.', 5000); return; }
  if (taxiFx.state === 'coming' || taxiFx.state === 'waiting') { toast('🚕 Your Cybercab is already on its way. Watch the map (Z) for it.', 4500); return; }
  taxiMap.show('pickup', { x: _v1.x, z: _v1.z }, (p) => {
    const r = taxiFx.call(p.x, p.z);
    toast(cabCallWords(r, 'to your pin'), 4500);
  });
}
function cabCallWords(r, where) {
  return r === 'ok' ? `🚕 A Volt Motors Cybercab is on its way ${where}.`
    : r === 'garage' ? `🚕 Every Cybercab on the streets has a rider, so one is leaving the Robotaxi Garage for you. It is coming up in the car lift, then on its way ${where}.`
      : r === 'busy' ? '🚕 All the Cybercabs have riders. The first one to drop off is coming for you.'
        : r === 'already' ? '🚕 Your Cybercab is already on its way.'
          : r === 'aboard' ? '🚕 You are in a Cybercab now.'
            : r === 'outside' ? '🚕 The Cybercabs run in downtown Austin, on the Airport Boulevard and on the TX Speedway road.'
              : '🚕 The Cybercab could not come just now. Try again in a moment.';
}

// --- 🛏 Texas Eagle sleeper berth: climb in aboard the train and you teleport
//     to a cozy private cabin (sleeperberth.js) that watches the REAL train you
//     left running — scenery rolls by the window, the display calls the stops ---
const berthFx = buildSleeperBerth(scene, {
  announce: (name) => toast(`🛏 Now arriving: ${name} — we won't stop long.`, 4000),
});
let inBerth = null;   // { entry, car, autopilot } while you're asleep
let driveInRoom = false; // first person inside the engine
let cabRoom = null;
let cabBase = null;
// Inside a real-size car (interior.eye is set) the view is first person: the camera
// rides at eye height where you stand and your own body is not drawn.
let insideFP = false, insideBase = null, insideCar = null;

// --- 🚄 Lone Star Bullet Express: board → lounge → pick station → ~20s trip ---
const bulletLoungeFx = buildBulletLounge(scene);
let bulletTrip = null; // { entry } while you're in the express lounge
let bulletMenuWait = 0; // seconds before re-showing the dest menu if closed

function isBulletExpressEntry(e) {
  return !!(e && e.def && (e.def.bulletExpress || e.def.id === 'bullet'));
}

function boardBulletExpress(entry) {
  if (!entry || bulletTrip) return;
  // stop the consist if it was rolling
  entry.train.v = 0;
  entry.train.throttleNotch = 0;
  if (entry.controller) entry.controller = null;
  if (activeEntry === entry) activeEntry = null;

  bulletTrip = { entry };
  // tuck the player into the hidden lounge (first-person)
  scene.add(player.group);
  player.group.visible = false;
  player.riding = null;
  player.vel.set(0, 0, 0);
  bulletLoungeFx.openForChoose();
  rig.yaw = bulletLoungeFx.defaultYaw;
  rig.pitch = bulletLoungeFx.defaultPitch;
  setMode('bullet');
  toast('🚄 Welcome aboard the Lone Star Bullet Express! Pick your destination.', 6500);
  // destination list = all stations (not the one you're already at, if we can tell)
  const lp = entry.train.loco.group.position;
  const items = stations
    .filter((st) => Math.hypot(st.x - lp.x, st.z - lp.z) > 80)
    .map((st) => ({ name: `🚄 ${st.name}`, state: st.state || '', _st: st }));
  // keep raw station refs for the pick handler
  bulletTrip.destOptions = items;
  showTeleportMenu(items.map((it) => ({ name: it.name, state: it.state })), {
    title: '🚄 Bullet Express — where to?',
  });
}

function cancelBulletExpress() {
  if (!bulletTrip) return;
  hideTeleportMenu();
  const entry = bulletTrip.entry;
  bulletLoungeFx.cancel();
  bulletTrip = null;
  player.group.visible = true;
  // put player beside the train if it still exists
  if (entry && trains.includes(entry)) {
    const p = entry.train.loco.group.position;
    player.spawn(p.x + 4, p.z + 4);
  }
  setMode('walk');
  toast('🚄 You stepped off the Bullet Express before departure.', 4000);
}

function startBulletTripTo(station) {
  if (!bulletTrip || !station) return;
  hideTeleportMenu();
  bulletLoungeFx.startTrip(station);
  toast(`🚄 Doors closed — next stop ${station.name}! Sit back (~20 seconds).`, 5000);
}

function finishBulletTrip() {
  if (!bulletTrip) return;
  const dest = bulletLoungeFx.getDest();
  const entry = bulletTrip.entry;
  bulletLoungeFx.cancel();
  bulletTrip = null;
  // train vanishes from the rails
  if (entry && trains.includes(entry)) {
    if (activeEntry === entry) activeEntry = null;
    removeTrain(entry, { silent: true });
  }
  player.group.visible = true;
  if (dest) {
    player.spawn(dest.x + 4, dest.z + 6);
    setMode('walk');
    toast(`🚄 Arrived at ${dest.name}${dest.state ? ', ' + dest.state : ''}! The Bullet Express has departed.`, 7000);
  } else {
    setMode('walk');
    toast('🚄 Trip cancelled.', 3000);
  }
}

// --- 🚂 National Passenger Northeast Express: waiting lounge → ~28s trip Texas ↔ New York ---
const amtrakLoungeFx = buildAmtrakLounge(scene);
let amtrakTrip = null; // { origin: 'texas'|'ny', boardX, boardZ }
let amtrakMenuWait = 0;

function boardAmtrakExpress(origin) {
  if (amtrakTrip || bulletTrip) return;
  amtrakTrip = { origin };
  scene.add(player.group);
  player.group.visible = false;
  player.riding = null;
  player.vel.set(0, 0, 0);
  amtrakLoungeFx.openForChoose();
  rig.yaw = amtrakLoungeFx.defaultYaw;
  rig.pitch = amtrakLoungeFx.defaultPitch;
  setMode('amtrak');
  toast('🚂 Welcome aboard National Passenger! Pick your destination on the board.', 6500);
  let items;
  if (origin === 'texas') {
    const penn = newYorkFx.penn;
    items = [{
      name: '🚂 New York City (Penn Station)',
      state: 'Northeast Express',
      _st: { name: 'New York Penn', state: 'NY', x: penn.spawn.x, z: penn.spawn.z },
    }];
  } else {
    items = [{
      name: '🚂 Austin National Passenger',
      state: 'Texas Express',
      _st: { name: 'Austin National Passenger', state: 'TX', x: amtrakFx.spawn.x, z: amtrakFx.spawn.z },
    }];
  }
  amtrakTrip.destOptions = items;
  showTeleportMenu(items.map((it) => ({ name: it.name, state: it.state })), {
    title: '🚂 National Passenger — where to?',
  });
}

function cancelAmtrakExpress() {
  if (!amtrakTrip) return;
  hideTeleportMenu();
  const origin = amtrakTrip.origin;
  amtrakLoungeFx.cancel();
  amtrakTrip = null;
  player.group.visible = true;
  if (origin === 'ny') {
    const p = newYorkFx.penn.spawn;
    player.spawn(p.x, p.z);
  } else {
    player.spawn(amtrakFx.spawn.x, amtrakFx.spawn.z);
  }
  setMode('walk');
  toast('🚂 You left the waiting room before departure.', 4000);
}

function startAmtrakTripTo(station) {
  if (!amtrakTrip || !station) return;
  hideTeleportMenu();
  amtrakLoungeFx.startTrip(station);
  toast(`🚂 Doors closed — next stop ${station.name}! Sit back (~28 seconds).`, 5000);
}

function finishAmtrakTrip() {
  if (!amtrakTrip) return;
  const dest = amtrakLoungeFx.getDest();
  amtrakLoungeFx.cancel();
  amtrakTrip = null;
  player.group.visible = true;
  if (dest) {
    player.spawn(dest.x, dest.z);
    setMode('walk');
    toast(`🚂 Arrived at ${dest.name}${dest.state ? ', ' + dest.state : ''}! Welcome — explore or catch a flight home.`, 7500);
  } else {
    setMode('walk');
    toast('🚂 Trip cancelled.', 3000);
  }
}

// are you standing next to the made-up berth inside a sleeper car right now?
function nearBerth(car) {
  return car && car.sleeper && Math.abs(player.group.position.z - car.berthZ) < 1.6;
}

function enterBerth(car) {
  const entry = entryOfCar(car);
  if (!entry) return;
  const train = entry.train;
  // make sure the train is actually rolling so there's a journey to watch:
  // a parked train (you spawned it but aren't driving) gets put on autopilot.
  let autopilot = false;
  if (!entry.controller) {
    entry.controller = new NpcController(train, npcStops(train.table, train.length, entry.def),
      { cruise: (entry.def && entry.def.cruise) || 18, dwell: 16 });
    autopilot = true;
  }
  berthFx.bind(train, entry.controller.stops, car);
  // tuck the player away (first-person from the pillow; body hidden)
  scene.add(player.group);
  player.group.visible = false;
  player.riding = null;
  player.insideSeated = null;
  inBerth = { entry, car, autopilot };
  rig.yaw = berthFx.defaultYaw;
  rig.pitch = berthFx.defaultPitch;
  setMode('berth');
  toast('🛏 You climb into your Texas Eagle berth. Lie back and watch Texas roll by — press E to get up.', 6500);
}

function exitBerth() {
  if (!inBerth) return;
  const { entry, car, autopilot } = inBerth;
  if (autopilot && entry.controller) {   // hand the controls back; it coasts to a stop
    entry.controller = null;
    entry.train.throttleNotch = 0;
  }
  berthFx.unbind();
  inBerth = null;
  player.group.visible = true;
  player.boardInside(car, 0);            // step back into the corridor of the moving car
  setMode('inside');
  toast('⏰ Rise and shine! Back aboard the Texas Eagle.', 4000);
}

// --- ⛳ Maroon Creek golf: the playable round controller ----------------------
const golfGame = golfFx.createGame({
  scene, player, camera, setMode, toast, keys,
  hud: { setGolfHud, showGolfCard },
});
initGolfHud(golfGame.handlers);

// --- 🏁 New Braunfels Speedway: the drivable go-kart controller ----------------
const nbKartGame = kartFx.createGame({ scene, player, camera, setMode, toast, keys });
// TX Speedway Karting (cotapark.js) is the same game on another track; kartGame is whichever one you are driving
const cotaKartGame = cotaFx.park.kart.createGame({ scene, player, camera, setMode, toast, keys });
let kartGame = nbKartGame;
cotaFx.park.kartVenue.onFinish = (pos) => {                // win a race against the house karts: the TX Speedway Karting Trophy
  if (missionBoard) missionBoard.note('kart', 1, { pos, venue: 'cota' });
  if (pos !== 1) return;
  addCoins(25);
  if (!ownsItem('cota_prize_kart')) { if (addToBackpack('cota_prize_kart', true) < 0) giveItem('cota_prize_kart', false); toast('🏆 You won at TX Speedway Karting! The TX Speedway Karting Trophy is in your backpack, and +25 🪙', 7000); }
  else toast('🏆 Another win at TX Speedway Karting! +25 🪙', 5000);
};

// --- 🚗 Drivable street cars: hop into a parked car and drive the roads --------
const carGame = carsFx.createGame({ scene, player, camera, setMode, toast, keys });

// --- 🎯 the mission board (missions.js): missions, daily challenges and goals on the phone's Missions app ------
if (kartFx.venue) kartFx.venue.onFinish = (pos) => { if (missionBoard) missionBoard.note('kart', 1, { pos, venue: 'nb' }); };
function trainYouAreWith() {             // the train you drive, ride or walk about in (as checkJobDelivery)
  if (mode === 'drive' && activeEntry) return activeEntry.train;
  if ((mode === 'ride' || mode === 'inside') && player.riding) { const e = entryOfCar(player.riding); if (e) return e.train; }
  return null;
}
function unlockMissionTrain(id) {
  if (unlocked.has(id)) return false;
  unlocked.add(id);
  try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* this visit only */ }
  refreshMenus();
  return true;
}
missionBoard = buildMissions(scene, {
  toast: (m, t) => toast(m, t), addCoins: (n) => addCoins(n), unlockTrain: unlockMissionTrain, heightAt: (x, z) => heightAt(x, z),
  stations, roadTables: roadsFx.tables,
  playerXZ: () => spyPlayerXZ(), yaw: () => spyFacingYaw(),
  trainXZ: () => { const t = trainYouAreWith(); const c = t && (t.loco || t.cars[0]); return c ? { x: c.group.position.x, z: c.group.position.z } : null; },
  carState: () => { if (mode !== 'car' || !carGame.active) return null; const st = carGame.state(); return { x: st.x, z: st.z, v: st.v, yaw: st.yaw }; },
  startCar: () => { player.worldPos(_pw); return carGame.summonAndStart(_pw.x, _pw.z); },
  offerFreight: () => { player.worldPos(_pw); let best = null, bd = Infinity; for (const d of jobsFx.dispatchers) { const k = Math.hypot(d.x - _pw.x, d.z - _pw.z); if (k < bd) { bd = k; best = d; } } const job = best ? jobsFx.offerJob(best.name) : null; if (job) setActiveJob(job); return job; },
  freightJob: () => activeJob,
  places: () => { const listed = new Set(teleportItems([]).map((i) => i.name)), all = teleportCoords(), out = new Map(); for (const [k, v] of all) if (listed.has(k)) out.set(k, v); return out; },
  teleport: (name) => teleportPick(name),
  now: () => performance.now() / 1000,
});
// train distance and station stops for the board (the festival counters above only run during an event)
let _mbLast = null, _mbStation = null, _mbStT = 0;
function tickMissionBoard(dt) {
  missionBoard.update(dt);
  const t = trainYouAreWith(), c = t && (t.loco || t.cars[0]);
  if (!c) { _mbLast = null; return; }
  const p = c.group.position;
  if (mode === 'drive' && _mbLast) { const step = Math.hypot(p.x - _mbLast.x, p.z - _mbLast.z); if (step > 0.01 && step < 80) missionBoard.note('km', step); }
  _mbLast = { x: p.x, z: p.z };
  _mbStT -= dt;
  if (_mbStT > 0) return;
  _mbStT = 0.5;
  let here = null;
  for (const st of stations) if (Math.hypot(p.x - st.x, p.z - st.z) < 40) { here = st.name; break; }
  if (here && here !== _mbStation) missionBoard.note('station', 1, { stationName: here });
  if (here) _mbStation = here;
  else if (_mbStation) { const s0 = stations.find((s) => s.name === _mbStation); if (!s0 || Math.hypot(p.x - s0.x, p.z - s0.z) > 120) _mbStation = null; }
}

function enterRoadster() {
  const car = carsFx.cars.find((c) => c.model === 'roadster');
  if (!car) { toast('The Volt Motors Roadster is not out right now.'); return; }
  carGame.start(car);
}
// HUD shortcut: always grab a car near you (or on the nearest road)
{
  const btn = document.createElement('div');
  btn.id = 'hud-drive-car';
  btn.className = 'hud-tool';
  btn.textContent = '🚗 Drive';
  btn.style.color = '#f2c12e';
  btn.style.borderColor = 'rgba(242,193,46,0.5)';
  btn.style.fontWeight = '700';
  const go = (e) => {
    e.preventDefault();
    if (mode === 'car' && carGame.active) {
      carGame.exit();
      return;
    }
    if (mode !== 'walk') {
      toast('🚗 Hop off first, then press 🚗 Drive!', 4000);
      return;
    }
    player.worldPos(_pw);
    // Build picker: nearby parked + special Rosso Racing F1 + a few others
    const options = [];
    // nearby parked cars
    for (const car of carsFx.cars) {
      const p = car.group.position;
      const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
      if (d < 25) options.push({ kind: 'parked', car, label: car.name || 'Parked car', dist: d });
    }
    // always offer Rosso Racing F1 and a couple others
    options.push({ kind: 'summon', spec: { model: 'Rosso Racing', color: 0xdc0000, name: 'Rosso Racing F1 Car' }, label: '🏎️ Rosso Racing F1 Car' });
    options.push({ kind: 'summon', spec: { model: 'super', color: 0xd0241c, name: 'a Rosso supercar' }, label: '🚗 Rosso Supercar' });
    options.push({ kind: 'summon', spec: { model: 'tesla', color: 0xe82127, name: 'a Red Volt Motors' }, label: '⚡ Red Volt Motors' });
    options.push({ kind: 'summon', spec: { model: 'roadster', color: 0xf3f4f6, name: 'the Volt Motors Roadster' }, label: '🚀 Volt Motors Roadster' });
    // your own cars (cardealers.js): every Porsche, Lamborghini and Papaya Racing model delivered to you, as many times as you like
    for (const o of dealersFx.driveOptions()) options.push({ kind: 'summon', spec: { model: o.model, color: o.color, name: o.name }, label: o.label, owned: true });

    // simple overlay picker
    let panel = document.getElementById('drive-picker');
    if (panel) panel.remove();
    panel = document.createElement('div');
    panel.id = 'drive-picker';
    panel.style.cssText = 'position:fixed;inset:0;background:rgba(8,12,20,.82);z-index:270;display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;color:#fff';
    const btns = options.map((o, i) => `<button data-i="${i}" style="display:block;width:100%;margin:7px 0;padding:14px;border-radius:12px;border:none;background:${o.kind==='parked'?'#2e7d46':o.owned?'#2a2c31':'#c8102e'};${o.owned?'box-shadow:inset 0 0 0 2px #c9a227;':''}color:#fff;font:700 16px inherit;cursor:pointer;text-align:left">${o.label}${o.dist?` <span style="opacity:.7;float:right">${Math.round(o.dist)}m</span>`:''}</button>`).join('');
    panel.innerHTML = `<div style="background:#1c1c1e;padding:26px 30px;border-radius:20px;min-width:340px;max-width:90vw;max-height:88vh;overflow-y:auto;text-align:center;border:1px solid rgba(255,255,255,.1)">
      <div style="font-size:22px;font-weight:700;margin-bottom:8px">🚗 Pick a car to drive</div>
      <div style="opacity:.65;margin-bottom:14px;font-size:14px">Rosso Racing F1, nearby cars${dealersFx.driveOptions().length ? ' and your own cars' : ''}</div>
      ${btns}
      <button data-cancel style="margin-top:12px;padding:8px 18px;border-radius:8px;border:none;background:#333;color:#fff;cursor:pointer">Cancel</button>
    </div>`;
    document.body.appendChild(panel);
    const close = () => panel.remove();
    panel.querySelector('[data-cancel]').onclick = close;
    panel.querySelectorAll('[data-i]').forEach(b => {
      b.onclick = () => {
        const o = options[+b.dataset.i];
        close();
        if (o.kind === 'parked') {
          carGame.start(o.car);
        } else {
          const spawned = carsFx.spawnCarNear(_pw.x, _pw.z, o.spec);
          if (spawned) {
            carGame.start(spawned);
            toast(`🏎️ Driving the ${o.spec.name}! W gas · S brake · A/D steer · E get out`, 5000);
          } else {
            toast('🚗 Need to be near a road to drive.', 4000);
          }
        }
      };
    });
  };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  const tools = document.getElementById('hud-tools');
  if (tools) tools.appendChild(btn);
  else document.body.appendChild(btn);
}

// --- 🏗 Rio Verde Depot Site: the climb-in excavator / crane controller ---------
const constructionGame = constructionFx.createOperator({ scene, player, camera, setMode, toast, keys });

// --- 🏔 Jack's Aspen Lodge: the pop-up Pac-Man & bowling mini-games -------------
const aspenArcade = aspenMansionFx.createArcade({ keys, toast });
const aspenBowling = aspenMansionFx.createBowling({ keys, toast });

// --- 🕹 Jack's Game Hideout: Pac-Man, Tetris & Flappy Bird cabinets ------------
const hideoutPacman = gameHideoutFx.createPacman({ keys, toast });
const hideoutTetris = gameHideoutFx.createTetris({ keys, toast });
const hideoutFlappy = gameHideoutFx.createFlappy({ keys, toast });

function enterEngineCab(entry) {
  const loco = entry.train.loco;
  if (loco.mini) {
    if (cabRoom) { cabRoom.remove(); cabRoom = null; }
    loco.group.add(player.group);
    player.riding = loco;
    player.insideSeated = null;
    player.group.visible = true;
    player.group.position.set(0, loco.topY + 0.02, 0);
    player.body.rotation.y = 0;
    player.legL.rotation.x = -1.5;
    player.legR.rotation.x = -1.5;
    player.armL.rotation.x = -0.4;
    player.armR.rotation.x = -0.4;
    player.vel.set(0, 0, 0);
    driveInRoom = false;
    driveCam = 'chase';
    rig.mode = 'chase';
    rig.wantDist = 8;
    return;
  }
  if (cabRoom) cabRoom.remove();
  cabRoom = attachCabInterior(loco);
  loco.group.add(player.group);
  player.riding = loco;
  player.insideSeated = null;
  player.group.position.copy(cabRoom.standAt);
  player.group.visible = false;
  player.vel.set(0, 0, 0);
  driveInRoom = true;
  cabBase = null;
  rig.mode = 'cab';
  rig.pitch = 0.18;
}

function leaveEngineCab() {
  if (player.group.parent) player.group.parent.remove(player.group);
  scene.add(player.group);
  player.riding = null;
  player.insideSeated = null;
  player.group.visible = false;
  if (cabRoom) { cabRoom.remove(); cabRoom = null; }
  driveInRoom = false;
  cabBase = null;
}

function enterDrive(entry) {
  activeEntry = entry;
  if (entry.controller) entry.controller = null;
  setMode('drive');
  enterEngineCab(entry);
  attachHeadlight(entry.train.loco);
  toast(entry.train.loco.mini
    ? 'You are on the little train. W or Up to go. It runs to the mansion and all the way around Jack\'s Airport.'
    : 'First person in the engine. WASD walks. Arrow keys run the throttle. C for outside.');
}

function exitDrive(jumping) {
  const entry = activeEntry;
  const train = entry.train;
  detachHeadlight();
  leaveEngineCab();
  if (!jumping) train.throttleNotch = 0;
  player.group.visible = true;
  train.table.posAt(train.sFront - 6, _v1);
  train.table.tanAt(train.sFront - 6, _v2);
  player.spawn(_v1.x - _v2.z * 5, _v1.z + _v2.x * 5);
  if (jumping && train.speedMph() > 6) {
    // jumped from a fast-moving train? the autopilot grabs the controls
    const stops = stopsFor(train.table, train.length);
    if (stops.length) {
      entry.controller = new NpcController(train, stops, { cruise: 13.41 /* 30 mph */, dwell: 20 });
      toast(`Jumped out at ${Math.round(train.speedMph())} mph — 🤖 autopilot took over!`);
    } else {
      toast(`Jumped out at ${Math.round(train.speedMph())} mph — it's still rolling!`);
    }
  } else if (jumping) {
    toast(`Jumped out at ${Math.round(train.speedMph())} mph — it's still rolling!`);
  }
  activeEntry = null;
  setMode('walk');
}

function entryOfCar(car) {
  for (const e of trains) if (e.train.cars.includes(car)) return e;
  return null;
}

// --- airports: little planes that really fly you across the map --------------------
const airportName = Object.fromEntries(AIRPORTS.map(a => [a.id, a.name]));
airportName.depot = 'the Air Depot';
for (const h of PUBLIC_AIRPORTS) airportName[h.id] = h.name;

// repark a field's planes neatly: gate first, then aprons, then the hangar line
function reparkFleet(id) {
  const ap = airportsFx.byId[id];
  const n = ap.slots.length;
  airportsFx.fleets[id].forEach((g, k) => {
    let x, z, ry;
    if (k < n) {
      const slot = ap.slots[k];
      x = slot.x; z = slot.z;
      ry = k >= 3 ? Math.atan2(ap.gate.x - slot.x, ap.gate.z - slot.z) : ap.yaw;  // hangar line: nose out the door
    } else {
      // more planes than slots: tuck the overflow in a neat row behind the last
      // slot so two planes never stack on the same spot
      const base = ap.slots[n - 1];
      x = base.x + (k - n + 1) * 21; z = base.z; ry = ap.yaw;   // (21 m apart: the planes are real size now)
    }
    g.position.set(x, ap.y + 0.25, z);
    g.rotation.set(0, ry, 0);
  });
}

// the tallest terrain along a straight line — flight paths use this to clear peaks
function maxTerrainAlong(x0, z0, x1, z1, n = 60) {
  let m = -Infinity;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const h = heightAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
    if (h > m) m = h;
  }
  return m;
}

// Safety net: build a path from makePts(lift), then keep raising its airborne
// waypoints (lift) until the WHOLE flown line clears the terrain by `clearance`.
// Near-ground samples (takeoff roll, flare, taxi — below groundY+22) are left
// alone so landings still touch down. Guarantees no plane flies through a ridge.
function liftAbovePeaks(makePts, clearance, zones) {
  const v = new THREE.Vector3();
  let lift = 0, path = new OpenTrack(makePts(0));
  for (let pass = 0; pass < 8; pass++) {
    let worst = 0;
    const N = 320;
    for (let i = 0; i <= N; i++) {
      path.posAt(path.L * i / N, v);
      // skip the airport zones — the takeoff roll, climb-out, and approach over a
      // mountain field's own (cleared) pad shouldn't drag the whole cruise up
      let near = false;
      for (const z of zones) { if ((v.x - z.x) ** 2 + (v.z - z.z) ** 2 < z.r * z.r) { near = true; break; } }
      if (near) continue;
      const need = heightAt(v.x, v.z) + clearance - v.y;
      if (need > worst) worst = need;
    }
    if (worst <= 2) break;
    lift = Math.min(lift + worst, 200);     // cap so an un-clearable spike can't balloon the cruise
    path = new OpenTrack(makePts(lift));
    if (lift >= 200) break;
  }
  return path;
}

// real airline ops: taxi to the threshold, roll the runway, climb out, cruise,
// line up with the destination runway, touch down, roll out, taxi to the gate
function buildFlightPath(plane, fromId, toId) {
  const a = airportsFx.byId[fromId], b = airportsFx.byId[toId];
  const aL = Math.hypot(a.runEnd.x - a.runStart.x, a.runEnd.z - a.runStart.z);
  const adx = (a.runEnd.x - a.runStart.x) / aL, adz = (a.runEnd.z - a.runStart.z) / aL;
  const bL = Math.hypot(b.runEnd.x - b.runStart.x, b.runEnd.z - b.runStart.z);
  const bdx = (b.runEnd.x - b.runStart.x) / bL, bdz = (b.runEnd.z - b.runStart.z) / bL;
  const top = Math.max(a.y, b.y);
  // tallest terrain on the cruise line AND in the departure / approach corridors
  // (the runway may point straight at a ridge the straight a→b line misses)
  const peakLine = Math.max(
    maxTerrainAlong(a.x, a.z, b.x, b.z, 80),
    maxTerrainAlong(a.runEnd.x, a.runEnd.z, a.runEnd.x + adx * 300, a.runEnd.z + adz * 300, 28),
    maxTerrainAlong(b.runStart.x, b.runStart.z, b.runStart.x - bdx * 300, b.runStart.z - bdz * 300, 28),
  );
  const cruiseY = Math.max(top + 145, peakLine + 90);
  const mountainous = cruiseY > top + 146;
  // over mountains, climb steeply (a short, high climb-out) so the plane is above
  // the ridges before it reaches them; on the flats, the gentle original climb
  const climbDist = mountainous ? 160 : 240;
  const cox = a.runEnd.x + adx * climbDist, coz = a.runEnd.z + adz * climbDist;
  const ffx = b.runStart.x - bdx * 430, ffz = b.runStart.z - bdz * 430;
  const baseClimb = mountainous ? cruiseY : Math.max(a.y + 32, heightAt(cox, coz) + 35);
  const baseFinal = Math.max(b.y + 44, heightAt(ffx, ffz) + 35, mountainous ? cruiseY - 60 : 0);
  const makePts = (lift) => {
    const cy = cruiseY + lift, cly = baseClimb + lift, fy = baseFinal + lift;
    return [
      [plane.position.x, a.y + 0.6, plane.position.z],
      [a.runStart.x + adx * 4, a.y + 0.6, a.runStart.z + adz * 4],   // at the threshold
      [a.runEnd.x, a.y + 1.0, a.runEnd.z],                           // rotate!
      [cox, cly, coz],                                               // climb-out
      [cox * 0.6 + ffx * 0.4, cy, coz * 0.6 + ffz * 0.4],            // cruise
      [cox * 0.3 + ffx * 0.7, cy, coz * 0.3 + ffz * 0.7],
      [ffx, fy, ffz],                                                // approach fix
      [b.runStart.x - bdx * 120, b.y + 9, b.runStart.z - bdz * 120], // short final
      [b.runStart.x + bdx * 6, b.y + 0.6, b.runStart.z + bdz * 6],   // touchdown
      [b.runStart.x + bdx * 66, b.y + 0.6, b.runStart.z + bdz * 66], // roll out
      [b.gate.x, b.y + 0.6, b.gate.z],                               // taxi to the gate
    ];
  };
  const zones = [{ x: a.x, z: a.z, r: 250 }, { x: b.x, z: b.z, r: 250 }];
  const path = mountainous ? liftAbovePeaks(makePts, 55, zones) : new OpenTrack(makePts(0));
  const pts = makePts(0);   // x,z are lift-invariant, so marks are unaffected
  return {
    path,
    marks: {
      thresh: path.closestS(pts[1][0], pts[1][2]),
      rotate: path.closestS(a.runEnd.x, a.runEnd.z),
      final: path.closestS(ffx, ffz),
      touch: path.closestS(pts[8][0], pts[8][2]),
      roll: path.closestS(pts[9][0], pts[9][2]),
    },
  };
}

let flight = null; // { plane, path, marks, s, v, phase: 'fly'|'home', fromId, toId }
let flightFrom = null;     // airport the player is standing at when the menu opens
let flightPlaneIdx = null; // which plane the pilot has been asked for (null = ask)

function startFlight(fromId, toId, planeIdx = 0) {
  const fleet = airportsFx.fleets[fromId];
  if (!fleet || !fleet.length) { toast('No planes here right now — fly one in!'); return; }
  const plane = fleet.splice(clamp(planeIdx, 0, fleet.length - 1), 1)[0];
  reparkFleet(fromId);   // the ground crew pulls the next plane up to the gate
  plane.add(player.group);
  player.group.position.set(0, 1.0, 0.2);
  player.group.visible = false;   // you're INSIDE the jet — no floating body
  player.vel.set(0, 0, 0);
  const { path, marks } = buildFlightPath(plane, fromId, toId);
  flight = { plane, path, marks, s: 0, v: 0, phase: 'fly', fromId, toId };
  setMode('fly');
  toast(`✈ Taking off for ${airportName[toId]}! Enjoy the view!`);
}

function updateFlight(dt) {
  if (!flight) return;
  if (flight.manual) { updateManualFlight(dt); return; }
  // speed by phase: taxi → takeoff roll → cruise → final → rollout → taxi
  const tv = flight.phase === 'home' ? 5.5
    : airSpeed(flight.s, flight.marks, flight.plane.userData.cruise || 56, SMALL_SP);
  if (advanceFlight(flight, dt, tv)) {
    const { plane, toId, phase } = flight;
    const dest = airportsFx.byId[toId];
    releaseAllRunways(flight);
    if (phase === 'home') {
      // parked — join the destination fleet, neat and tidy
      airportsFx.fleets[toId].push(plane);
      reparkFleet(toId);
      flight = null;
      return;
    }
    // at the gate: drop the player off (unless they parachuted!), then taxi away
    if (!flight.noPax) {
      scene.add(player.group);
      player.group.visible = true;
      player.spawn(dest.gate.x + 6, dest.gate.z + 6);
      setMode('walk');
      toast(`✈ Welcome to ${airportName[toId]}! Your plane is heading to the hangar.`);
      if (missionBoard) missionBoard.note('flight', 1);
    }
    flight = { plane, phase: 'home', toId, fromId: toId, marks: null, v: 4, path: hangarHop(plane, toId), s: 0 };
    return;
  }
  poseFlightPlaneSmooth(flight, dt);
}

// the short gate → hangar-slot taxi path at an airport
function hangarHop(plane, toId) {
  const dest = airportsFx.byId[toId];
  const slotIdx = Math.min(airportsFx.fleets[toId].length, dest.slots.length - 1);
  const slot = dest.slots[slotIdx];
  return new OpenTrack([
    [plane.position.x, dest.y + 0.6, plane.position.z],
    [(plane.position.x + slot.x) / 2 + 2, dest.y + 0.6, (plane.position.z + slot.z) / 2 + 2],
    [slot.x, dest.y + 0.6, slot.z],
  ]);
}

// Smoothly pose a plane along its path: the nose follows the tangent, pitches
// with the climb/descent, and the airframe BANKS into turns (roll ∝ turn rate).
// All three angles are damped frame-to-frame so motion never snaps, and the
// bank washes out to wings-level on the ground. Used by every autonomous flight.
// How far the wheels sit above the ground on this path (0.28 m for an airliner, 0.6 m for a light plane):
// read once from where the path starts, which is always a plane standing on its wheels.
function pathGear(path) {
  if (path._gear === undefined) { path.posAt(0, _v3); path._gear = clamp(_v3.y - heightAt(_v3.x, _v3.z), 0.2, 1.2); }
  return path._gear;
}
function poseFlightPlaneSmooth(f, dt) {
  f.path.posAt(f.s, _v1);
  f.path.tanAt(f.s, _v2);
  // HOLDING: an arrival that has to wait for the runway flies a level circle to the left from the hold point
  // and comes back through it (advanceFlight turns f._orbit). It used to stop dead in the air.
  if (f._orbit > 0) {
    const hl = Math.hypot(_v2.x, _v2.z) || 1, tx = _v2.x / hl, tz = _v2.z / hl, nx = tz, nz = -tx;
    const R = f._orbitR, c = Math.cos(f._orbit), sn = Math.sin(f._orbit);
    _v1.x += nx * R * (1 - c) + tx * R * sn;
    _v1.z += nz * R * (1 - c) + tz * R * sn;
    _v1.y += (f._orbitLift || 0) * (1 - c) / 2;                 // over high ground the far side of the circle is flown higher
    _v2.set(tx * c + nx * sn, 0, tz * c + nz * sn);
  }
  // NEVER BELOW THE GROUND. The path is a smooth curve through a few points, and a smooth curve dips just before
  // a steep rise: on the take-off run it went up to 7 m under an airliner's runway and 25 m under some light
  // planes'. In the air a path between two low airfields could also run through a hill that is off the straight
  // line between them. So: wheels never lower than the ground, and once away from the runway the plane keeps a
  // margin over the land under it and just ahead of it (growing to 30 m), eased so it climbs, not jumps.
  const over = (x, z) => Math.max(heightAt(x, z), bigAirportsFx.obstacleTop(x, z));   // the land, or the roof of an airport building standing on it
  const gnd = over(_v1.x, _v1.z), m = f.marks;
  let need = 0;
  if (m && f.s > m.rotate && f.s < m.touch) {
    const margin = clamp(Math.min((f.s - m.rotate) * 0.12, (m.touch - f.s) * 0.08), 0, 30);
    f.path.posAt(Math.min(f.path.L, f.s + Math.max(40, (f.v || 0) * 2.5)), _v3);
    need = Math.max(0, Math.max(gnd, over(_v3.x, _v3.z)) + Math.max(margin, 6) - _v1.y);
  }
  f._lift = (f._lift || 0) + (need - (f._lift || 0)) * Math.min(1, dt * (need > (f._lift || 0) ? 2.2 : 0.5));
  _v1.y = Math.max(_v1.y + f._lift, gnd + pathGear(f.path));
  f.plane.position.copy(_v1);
  const len = _v2.length() || 1;
  const hdg = Math.atan2(_v2.x, _v2.z);
  const pitch = -Math.asin(clamp(_v2.y / len, -0.5, 0.5));
  if (f._hdg === undefined) { f._hdg = hdg; f._pitch = pitch; f._roll = 0; }   // no jump on the first frame
  let dh = hdg - f._hdg;                       // shortest-arc heading change
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const k = Math.min(1, dt * 3.5);             // attitude damping
  f._hdg += dh * k;
  f._pitch += (pitch - f._pitch) * k;
  // bank: turn rate (rad/s) → roll, only while airborne; a right turn drops the
  // right wing (negative roll about the +Z nose axis)
  const aloft = (_v1.y - gnd) > 4;
  const targetRoll = aloft ? clamp(-(dt > 0 ? dh / dt : 0) * 0.8, -0.55, 0.55) : 0;
  f._roll += (targetRoll - f._roll) * Math.min(1, dt * 2.5);
  f.plane.rotation.set(f._pitch, f._hdg, f._roll);   // group rotation.order is 'YXZ'
}

// --- shared airport ATC: one plane on a runway at a time -----------------------
// Every autonomous flight claims the ORIGIN strip for its takeoff roll and the
// DESTINATION strip for landing, keyed by airport id, so two planes can never
// share a runway. Departures hold short of the threshold and arrivals hold on
// final until the strip is clear. (Small fields and the big hubs use disjoint
// id sets and physically separate runways, so one shared map is safe for all.)
const runwayOwner = new Map();   // airportId -> the flight that holds the strip
function claimRunway(id, f) {
  const cur = runwayOwner.get(id);
  if (cur && cur !== f) return false;
  runwayOwner.set(id, f);
  return true;
}
function releaseRunway(id, f) { if (runwayOwner.get(id) === f) runwayOwner.delete(id); }
function releaseAllRunways(f) { if (f) { releaseRunway(f.fromId, f); releaseRunway(f.toId, f); } }

const RWY_HOLD = 2.0;   // hold this far short of the line (path metres)
const RWY_ARM = 80;     // start asking for the landing strip this far before the fix
// Returns how far along the path this flight may advance this frame (capped when
// it must hold), and whether it is holding. Manages the strip claims as it goes.
function runwayGate(f) {
  const m = f.marks;
  if (!m || f.phase === 'home') return { limit: Infinity, holding: false };   // taxi-only legs use no strip
  // DEPARTURE — own the origin strip before rolling onto it at the threshold
  if (!f._depDone && f.s < m.rotate) {
    if (!claimRunway(f.fromId, f) && f.s >= m.thresh - RWY_HOLD) {
      return { limit: m.thresh - RWY_HOLD, holding: true };                   // hold short on the taxiway
    }
  }
  if (!f._depDone && f.s >= m.rotate) { f._depDone = true; releaseRunway(f.fromId, f); }
  // ARRIVAL — own the destination strip before the final approach fix
  if (f._depDone && !f._arrDone && f.s >= m.final - RWY_ARM && f.s < m.roll) {
    // (gateops.js: an airliner also needs a gate to go to, an empty one or one whose aeroplane is ready to leave)
    if ((!(opsHub(f) ? gateOps.arrivalOk(f) : true) || !claimRunway(f.toId, f)) && f.s >= m.final - RWY_HOLD) {
      return { limit: m.final - RWY_HOLD, holding: true };                    // hold on final, spacing the strip
    }
  }
  if (!f._arrDone && f.s >= m.roll) { f._arrDone = true; releaseRunway(f.toId, f); }
  return { limit: Infinity, holding: false };
}

// Advance a flight along its path this frame at target speed tv, respecting
// runway separation. Returns true once it reaches the end of the path.
function advanceFlight(f, dt, tv) {
  const g = runwayGate(f);
  const airHold = g.holding && f._depDone;          // waiting for the landing strip, in the air
  if (g.holding && !airHold) tv = Math.min(tv, 6);  // on the taxiway: ease down to the hold line instead of freezing at speed
  f.v += (tv - f.v) * Math.min(1, dt * 1.5);
  // An arrival told to wait does not stop: at the hold point it flies level circles until the strip is its own,
  // finishes the circle it is on, and carries on down the approach from the same point at the same speed.
  if (f._orbit > 0 || (airHold && f.s + f.v * dt >= g.limit)) {
    if (!(f._orbit > 0)) {
      f.s = g.limit;
      f._orbitR = Math.max(110, f.v * 3.4);         // about a 20 second circle
      f._orbit = 1e-6;
      // how much higher the far side must be flown to stay 40 m over the land under the circle
      f.path.posAt(f.s, _v1); f.path.tanAt(f.s, _v2);
      const hl = Math.hypot(_v2.x, _v2.z) || 1, tx = _v2.x / hl, tz = _v2.z / hl, nx = tz, nz = -tx, R = f._orbitR;
      let lift = 0;
      for (let k = 1; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const short = heightAt(_v1.x + nx * R * (1 - c) + tx * R * sn, _v1.z + nz * R * (1 - c) + tz * R * sn) + 40 - _v1.y;
        if (short > 0) lift = Math.max(lift, short / ((1 - c) / 2));
      }
      f._orbitLift = Math.min(lift, 400);
    }
    const before = f._orbit;
    f._orbit += Math.max(f.v, 20) * dt / f._orbitR;
    const lap = Math.PI * 2;
    if (!airHold && Math.floor(f._orbit / lap) > Math.floor(before / lap)) { f._orbit = 0; return false; }   // cleared, and back at the hold point
    return false;
  }
  f.s = Math.min(f.s + f.v * dt, g.limit);
  return f.s >= f.path.L - 0.4;
}

// the phase speed schedule every flight shares: taxi → takeoff roll → cruise →
// descent → touchdown → rollout → taxi. `sp` tunes the fixed speeds per class.
function airSpeed(s, m, cruise, sp) {
  if (s < m.thresh) return sp.taxi;
  if (s < m.rotate) return sp.rotV + (cruise - sp.base) * (s - m.thresh) / Math.max(1, m.rotate - m.thresh);
  if (s < m.final) return cruise;
  if (s < m.touch) return sp.touch;
  if (s < m.roll) return m.long ? sp.touch + (12 - sp.touch) * Math.min(1, (s - m.touch) / Math.max(1, m.roll - 1 - m.touch)) : sp.roll;   // (long: braking all the way down the runway)
  return sp.idle;
}
const SMALL_SP = { taxi: 7, rotV: 13, base: 15, touch: 33, roll: 11, idle: 6.5 };
const BIG_SP = { taxi: 8, rotV: 16, base: 18, touch: 42, roll: 14, idle: 7 };

// --- MANUAL FLIGHT: take the controls and fly the plane yourself ----------------
// An arcade "on-a-string" model: the plane always flies along its nose, so there
// are no stalls and no spins. Forgiving by design — it can never be wrecked.
const GEAR = 0.6;          // the wheels sit this far above the terrain
const ROTATE_SPEED = 16;   // m/s of ground roll before the nose will lift off
const MIN_AIR_SPEED = 13;  // airborne speed floor — you can't drop out of the sky

// Phase 1 aerodynamics: a real velocity vector with lift / drag / thrust / weight
// and angle of attack. Stalling is DISABLED — the wing always holds lift so
// kids never drop out of the sky. On by default; add ?classicflight to fly the
// old "on-a-string" arcade model instead.
const AERO_FLIGHT = !location.search.includes('classicflight');
const _fwd = new THREE.Vector3(), _upv = new THREE.Vector3(), _vhat = new THREE.Vector3();
const _acc = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fe = new THREE.Euler();

function startManualFlight(fromId, planeIdx = 0, difficulty = 'easy') {
  const fleet = airportsFx.fleets[fromId];
  if (!fleet || !fleet.length) { toast('No planes here right now — fly one in!'); return; }
  const plane = fleet.splice(clamp(planeIdx, 0, fleet.length - 1), 1)[0];
  reparkFleet(fromId);                       // the crew pulls up the next plane
  const info = airportsFx.byId[fromId];
  // start parked at the gate, on the ground, engine idling
  { const at = info.start || info.gate; plane.position.set(at.x, info.y + GEAR, at.z); }   // (on the taxiway: the next plane is pulled up to the gate)
  plane.rotation.set(0, info.yaw, 0);
  plane.add(player.group);
  player.group.position.set(0, 1.0, 0.2);
  player.group.visible = false;              // you're in the cockpit now
  player.vel.set(0, 0, 0);
  const hard = difficulty === 'hard';
  flight = {
    plane, manual: true, hard, fromId,
    heading: info.yaw, pitch: 0, roll: 0, speed: 0, throttle: 0,
    airborne: false, brake: false, flaps: false, antiStall: true, protecting: false,
    // Phase 1 aero state: the world-space velocity vector + readouts for the panel
    vel: new THREE.Vector3(), aoa: 0, g: 1, stall: false,
    // Hard mode only: the "map of the plane" — each part 0 ok / 1 dinged / 2 broken
    damage: hard ? { wingL: 0, wingR: 0, engine: 0, tail: 0, gear: 0 } : null,
  };
  configInstruments({ name: plane.userData.planeName, hard, cruise: plane.userData.cruise || 56 });
  setMode('fly');
  if (hard) {
    touchUI.setMode('flyManualHard');
    setHelp('pilotHard');
    showDamage(); updateDamage(flight.damage);
    toast('🔴 HARD MODE! Line up and land GENTLY on a runway. Bank too low or slam down and you damage the plane (PLANE STATUS map). Wreck both wings and you can only glide! Press N to turn anti-stall off. Press F for flaps. 🛩', 9500);
  } else {
    touchUI.setMode('flyManual');
    setHelp('pilot');
    toast(`🛩 You're flying the ${plane.userData.planeName || 'plane'}! Taxi to the runway, throttle up, then pull ↑ to fly! Anti-stall is ON (N to turn it off).`, 8000);
  }
}

function updateManualFlight(dt) {
  if (AERO_FLIGHT) updateManualFlightAero(dt);
  else updateManualFlightClassic(dt);
}

// --- Phase 1: real aerodynamics (NO STALLS) ------------------------------------
// The plane carries a velocity vector. Thrust pulls along the nose, lift acts
// along the wings (so banking turns you), drag opposes motion, gravity always
// pulls down. Angle of attack drives lift, but the wing NEVER stalls — AoA is
// clamped and the lift curve stays linear so you can't drop out of the sky.
function updateManualFlightAero(dt) {
  const f = flight, plane = f.plane;
  const hard = f.hard, dmg = f.damage;
  const G = 9.81;
  const Vc = plane.userData.cruise || 56;

  // per-plane aero coefficients, derived from its cruise speed so every plane
  // (a 36 m/s biplane vs a 105 m/s Concorde) flies with its own character
  const CL_A = 5.0;          // lift-curve slope (per radian of AoA)
  const A_REF = 0.06;        // AoA that holds level flight at cruise
  const A_MAX = 0.30;        // soft AoA cap — always below a real stall break
  const CLIFT = G / (CL_A * A_REF * Vc * Vc);   // lift scale → weight balances at cruise
  const CD0 = 0.6 * G / (Vc * Vc);              // parasitic-drag scale
  const KIND = 0.006;                            // induced-drag factor (drag of lift)
  const VMAX = Vc * 1.30;
  const TMAX = CD0 * VMAX * VMAX;                // full-throttle thrust accel (~1 G)

  // both wings gone (or a dead engine) = no climb power: you can only glide down
  const glideOnly = hard && ((dmg.wingL >= 2 && dmg.wingR >= 2) || dmg.engine >= 2);

  const up = keys.has('ArrowUp'), down = keys.has('ArrowDown');
  const left = keys.has('ArrowLeft'), right = keys.has('ArrowRight');

  // integrate in small substeps so big frames stay stable
  const steps = Math.max(1, Math.ceil(dt / 0.02));
  const h = dt / steps;
  for (let step = 0; step < steps; step++) {
    // throttle / brake / flaps
    if (keys.has('KeyW')) f.throttle = Math.min(1, f.throttle + h * 0.5);
    if (keys.has('KeyS')) f.throttle = Math.max(0, f.throttle - h * 0.5);
    f.brake = keys.has('Space');

    // ----- attitude (commanded) -----
    if (f.airborne) {
      if (glideOnly) {
        const target = up ? -0.05 : -0.2;
        f.pitch += (target - f.pitch) * Math.min(1, h * 1.0);
      } else {
        if (up) f.pitch = Math.min(0.35, f.pitch + h * 0.9);        // ~20° max climb
        else if (down) f.pitch = Math.max(-0.4, f.pitch - h * 0.9);
        else f.pitch += (0.04 - f.pitch) * Math.min(1, h * 0.9);    // trims to a gentle climb
      }
      // Anti-stall: if the wing is about to quit, drop the nose and add power.
      const stallSpeed = Math.max(MIN_AIR_SPEED + 4, Vc * 0.42);
      if (f.antiStall && f.speed < stallSpeed * 1.25 && f.pitch > -0.05) {
        f.pitch += (-0.14 - f.pitch) * Math.min(1, h * 2.6);
        if (!glideOnly && f.throttle < 0.7) f.throttle = Math.min(0.7, f.throttle + h * 1.1);
        f.protecting = true;
      } else f.protecting = false;
      if (left) f.roll = Math.min(0.8, f.roll + h * 1.4);
      else if (right) f.roll = Math.max(-0.8, f.roll - h * 1.4);
      else f.roll += (0 - f.roll) * Math.min(1, h * 1.6);
      if (hard) f.roll += (dmg.wingL - dmg.wingR) * 0.16 * h;   // a bad wing drags that side
      // banked wings yaw the nose around with the turn (coordinated turn: g·tan φ / V)
      f.heading += Math.tan(f.roll) * (G / Math.max(f.speed, 12)) * h;
    } else {
      // on the ground: steer with the nosewheel, raise the nose to rotate
      f.roll += (0 - f.roll) * Math.min(1, h * 4);
      const gv = Math.hypot(f.vel.x, f.vel.z);
      const steer = 0.8 * (0.4 + 0.6 * Math.min(1, gv / 12));
      if (left) f.heading += steer * h;
      if (right) f.heading -= steer * h;
      if (up && !glideOnly) f.pitch = Math.min(0.2, f.pitch + h * 0.5);
      else f.pitch += (0 - f.pitch) * Math.min(1, h * 2);
    }

    // ----- body axes (must match the render pose set below) -----
    _fe.set(-f.pitch, f.heading, -f.roll, 'XYZ');
    _fq.setFromEuler(_fe);
    _fwd.set(0, 0, 1).applyQuaternion(_fq);   // nose
    _upv.set(0, 1, 0).applyQuaternion(_fq);   // lift acts along the body's "up"

    // ----- airspeed, flight path & angle of attack -----
    let V = f.vel.length();
    let aoa;
    if (V > 1) {
      _vhat.copy(f.vel).multiplyScalar(1 / V);
      aoa = f.pitch - Math.asin(clamp(f.vel.y / V, -1, 1));   // nose attitude − climb angle
    } else {
      _vhat.copy(_fwd);
      aoa = f.pitch;
    }
    // Anti-stall keeps the wing below the break. Off, a steep nose at low
    // speed dumps the lift and the nose falls through.
    const stallAoa = 0.28;
    if (f.antiStall) aoa = clamp(aoa, -A_MAX, A_MAX);
    else aoa = clamp(aoa, -0.7, 0.7);
    const stalled = !f.antiStall && f.airborne && aoa > stallAoa && f.speed < Vc * 0.7;

    // ----- lift coefficient -----
    let cl = CL_A * Math.min(aoa, stallAoa);
    if (stalled) cl *= Math.max(0.2, 1 - (aoa - stallAoa) * 3.2);
    if (f.flaps) cl += 0.5;   // flaps add camber: more lift at low speed

    // ----- forces as accelerations (mass folded into the coefficients) -----
    const q = V * V;
    const liftA = CLIFT * q * cl;
    let dragA = (CD0 + KIND * cl * cl) * q;
    if (f.flaps) dragA += 0.0009 * q;          // flap drag
    if (!f.airborne) dragA += 0.4 + 0.02 * V;  // wheel rolling resistance
    if (f.brake) dragA += f.airborne ? 2 : 14; // air brake vs wheel brakes
    let thrustA = f.throttle * TMAX;
    if (hard && dmg.engine === 1) thrustA *= 0.6;
    if (glideOnly) thrustA = 0;

    _acc.set(0, -G, 0);                         // weight
    _acc.addScaledVector(_fwd, thrustA);        // thrust along the nose
    _acc.addScaledVector(_upv, liftA);          // lift along the wings
    _acc.addScaledVector(_vhat, -dragA);        // drag opposes motion

    f.vel.addScaledVector(_acc, h);
    const vl = f.vel.length();
    if (vl > VMAX * 1.6) f.vel.multiplyScalar(VMAX * 1.6 / vl);   // never silly-fast
    // airborne floor only while anti-stall is holding the wing
    if (f.airborne && f.antiStall && f.vel.length() < MIN_AIR_SPEED) {
      const fl = f.vel.length() || 1;
      f.vel.multiplyScalar(MIN_AIR_SPEED / fl);
    }
    plane.position.addScaledVector(f.vel, h);

    f.speed = f.vel.length();
    f.aoa = aoa;
    f.g = liftA / G;
    f.stall = stalled;
    if (stalled && !up) f.pitch += (-0.28 - f.pitch) * Math.min(1, h * 1.6);

    // ----- rotate for takeoff once the wing can carry the weight -----
    if (!f.airborne && up && !glideOnly && liftA > G * 0.85) f.airborne = true;

    // ----- ground contact -----
    const gy = heightAt(plane.position.x, plane.position.z) + GEAR;
    if (plane.position.y <= gy) {
      if (f.airborne) {
        const sink = Math.max(0, -f.vel.y);    // m/s of descent at touchdown
        if (hard) { handleHardTouchdown(f, sink); if (!flight) return; }
        else toast(sink > 6 || Math.abs(f.roll) > 0.3
          ? '😬 Bumpy landing — hang on!' : '🛬 Smooth landing! Nice flying!', 5000);
      }
      plane.position.y = gy;
      f.airborne = false;
      f.pitch = Math.max(0, f.pitch);
      // on the ground the wheels hold you down and steer you straight
      const gspd = Math.hypot(f.vel.x, f.vel.z);
      const fl = Math.hypot(_fwd.x, _fwd.z) || 1;
      f.vel.set(_fwd.x / fl * gspd, 0, _fwd.z / fl * gspd);
    } else if (plane.position.y > gy + 0.5) {
      f.airborne = true;
    }
  }

  // ----- pose & map trail -----
  plane.rotation.set(-f.pitch, f.heading, -f.roll);
  if (!f.trail) f.trail = [[plane.position.x, plane.position.z]];
  else {
    const last = f.trail[f.trail.length - 1];
    if ((plane.position.x - last[0]) ** 2 + (plane.position.z - last[1]) ** 2 > 144) {
      f.trail.push([plane.position.x, plane.position.z]);
      if (f.trail.length > 140) f.trail.shift();
    }
  }
}

function updateManualFlightClassic(dt) {
  const f = flight, plane = f.plane;
  const maxSpeed = plane.userData.cruise || 56;
  const hard = f.hard, dmg = f.damage;
  // both wings gone (or a dead engine) = no climb power: you can only glide down
  const glideOnly = hard && ((dmg.wingL >= 2 && dmg.wingR >= 2) || dmg.engine >= 2);

  // ----- throttle (W / S), brake (Space), flaps (F, hard mode) -----
  if (keys.has('KeyW')) f.throttle = Math.min(1, f.throttle + dt * 0.5);
  if (keys.has('KeyS')) f.throttle = Math.max(0, f.throttle - dt * 0.5);
  f.brake = keys.has('Space');
  let targetSpeed = f.throttle * maxSpeed, speedRate = 0.6;
  if (hard && dmg.engine >= 2) { targetSpeed = Math.min(targetSpeed, MIN_AIR_SPEED + 3); speedRate = 0.3; } // dead engine: glide speed only
  if (hard && f.flaps) targetSpeed = Math.min(targetSpeed, maxSpeed * 0.5);   // flaps add drag — slower for landing
  if (f.brake) { targetSpeed = 0; speedRate = 1.6; }
  f.speed += (targetSpeed - f.speed) * Math.min(1, speedRate * dt);

  const up = keys.has('ArrowUp'), down = keys.has('ArrowDown');
  const left = keys.has('ArrowLeft'), right = keys.has('ArrowRight');

  if (f.airborne) {
    if (f.speed < MIN_AIR_SPEED && f.antiStall) f.speed = MIN_AIR_SPEED;   // keep air over the wings
    if (glideOnly) {
      // crippled: ease into a descent; ↑ only flares to soften the sink, never climbs
      const target = up ? -0.05 : -0.2;
      f.pitch += (target - f.pitch) * Math.min(1, dt * 1.0);
    } else {
      // pitch: ↑ climb / ↓ dive, easing back toward level (a touch nose-down at idle)
      if (up) f.pitch = Math.min(0.6, f.pitch + dt * 0.9);
      else if (down) f.pitch = Math.max(-0.6, f.pitch - dt * 0.9);
      else { const rest = -0.12 * (1 - f.throttle); f.pitch += (rest - f.pitch) * Math.min(1, dt * 1.2); }
      // one busted wing saps the climb
      if (hard && (dmg.wingL >= 2 || dmg.wingR >= 2)) f.pitch = Math.min(f.pitch, 0.25);
      const stallSpeed = Math.max(MIN_AIR_SPEED + 4, maxSpeed * 0.42);
      if (f.antiStall && f.speed < stallSpeed * 1.25 && f.pitch > -0.05) {
        f.pitch += (-0.14 - f.pitch) * Math.min(1, dt * 2.6);
        if (!glideOnly && f.throttle < 0.7) f.throttle = Math.min(0.7, f.throttle + dt * 1.1);
        f.protecting = true;
        f.stall = false;
      } else {
        f.protecting = false;
        f.stall = !f.antiStall && f.speed < stallSpeed && f.pitch > 0.12;
        if (f.stall) f.pitch += (-0.28 - f.pitch) * Math.min(1, dt * 1.4);
      }
    }
    // bank: ← / →, auto-levelling when hands off; banked wings turn the nose
    if (left) f.roll = Math.min(0.7, f.roll + dt * 1.4);
    else if (right) f.roll = Math.max(-0.7, f.roll - dt * 1.4);
    else f.roll += (0 - f.roll) * Math.min(1, dt * 2.0);
    // hard mode: a worse wing drags that side down (left bank is +roll) — needs correcting
    if (hard) f.roll += (dmg.wingL - dmg.wingR) * 0.16 * dt;
    f.heading += Math.sin(f.roll) * 0.7 * dt;               // left bank = left turn
  } else {
    // on the ground: taxi & rotate for takeoff
    f.roll += (0 - f.roll) * Math.min(1, dt * 4);
    f.pitch += (0 - f.pitch) * Math.min(1, dt * 4);
    const steer = 0.8 * (0.4 + 0.6 * Math.min(1, f.speed / 12));   // nosewheel
    if (left) f.heading += steer * dt;
    if (right) f.heading -= steer * dt;
    const rotate = ROTATE_SPEED * (hard && f.flaps ? 0.82 : 1);    // flaps let you lift off sooner
    if (up && f.speed > rotate && !glideOnly) { f.airborne = true; f.pitch = 0.14; }   // liftoff!
  }

  // ----- fly along the nose -----
  const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
  const sh = Math.sin(f.heading), ch = Math.cos(f.heading);
  plane.position.x += f.speed * sh * cp * dt;
  plane.position.z += f.speed * ch * cp * dt;
  plane.position.y += f.speed * sp * dt;

  // ----- ground contact -----
  const gy = heightAt(plane.position.x, plane.position.z) + GEAR;
  if (plane.position.y <= gy) {
    if (f.airborne) {
      const sink = Math.max(0, -f.speed * sp);               // m/s downward at touch
      if (hard) {
        handleHardTouchdown(f, sink);
        if (!flight) return;                                 // wrecked & reset to the airport
      } else {
        toast(sink > 6 || Math.abs(f.roll) > 0.3
          ? '😬 Bumpy landing — hang on!' : '🛬 Smooth landing! Nice flying!', 5000);
      }
      f.speed *= 0.92;                                       // little skid
    }
    plane.position.y = gy;
    f.airborne = false;
    f.pitch = 0;
  } else if (plane.position.y > gy + 0.5) {
    f.airborne = true;
  }

  // ----- pose: heading (Y), pitch (−X = nose up), bank (−Z = roll into the turn) -----
  plane.rotation.set(-f.pitch, f.heading, -f.roll);

  // breadcrumb trail for the air-traffic map (hand-flying has no preset route to draw)
  if (!f.trail) f.trail = [[plane.position.x, plane.position.z]];
  else {
    const last = f.trail[f.trail.length - 1];
    if ((plane.position.x - last[0]) ** 2 + (plane.position.z - last[1]) ** 2 > 144) {
      f.trail.push([plane.position.x, plane.position.z]);
      if (f.trail.length > 140) f.trail.shift();
    }
  }
}

// --- HARD MODE: runways, damage & crashes ---------------------------------------
// Is (x,z) on any airport's runway? Returns the runway heading if so, else null.
function runwayAt(x, z) {
  for (const id in airportsFx.byId) {
    const ap = airportsFx.byId[id];
    if (!ap.runStart || !ap.runEnd) continue;
    const ex = ap.runEnd.x - ap.runStart.x, ez = ap.runEnd.z - ap.runStart.z;
    const L = Math.hypot(ex, ez) || 1;
    const ux = ex / L, uz = ez / L;
    const rx = x - ap.runStart.x, rz = z - ap.runStart.z;
    const along = rx * ux + rz * uz;                 // distance from the threshold
    const perp = Math.abs(-rx * uz + rz * ux);       // sideways off the centreline
    if (along > -4 && along < L + 4 && perp < (id === 'depot' ? 9 : 8)) {
      return { yaw: Math.atan2(ux, uz), id };        // heading aligned with the strip
    }
  }
  return null;
}

// is heading h lined up with a runway (either direction) within ~34°?
function headingLinedUp(h, ry) {
  const diff = (a) => { let d = (h - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
  return Math.min(diff(ry), diff(ry + Math.PI)) < 0.6;
}

// raise a part's damage to at least `level` (capped at 2 = broken)
function dingPart(f, part, level) {
  if (!f.damage) return;
  if (level > f.damage[part]) f.damage[part] = Math.min(2, level);
}

function nearestAirportId(x, z) {
  let best = AIRPORTS[0].id, bestD = Infinity;
  for (const a of AIRPORTS) { const d = Math.hypot(a.x - x, a.z - z); if (d < bestD) { bestD = d; best = a.id; } }
  return best;
}

// the plane touched (or hit) the ground in Hard mode — score the arrival
function handleHardTouchdown(f, sink) {
  const plane = f.plane;
  const roll = Math.abs(f.roll);
  const rw = runwayAt(plane.position.x, plane.position.z);
  const onRun = !!rw;
  const lined = onRun && headingLinedUp(f.heading, rw.yaw);
  const fast = f.speed > maxCruise(plane) * 0.6;

  // total wreck: slammed in, flipped a wing right over, or piled into a field at speed
  if (sink > 16 || roll > 0.8 || (!onRun && fast && sink > 7)) { crashPlane(f); return; }

  // how hard did the wheels hit?
  const lvl = sink < 4.5 ? 0 : sink < 9 ? 1 : 2;
  if (lvl > 0) dingPart(f, 'gear', lvl);
  if (lvl >= 2) { dingPart(f, 'wingL', 1); dingPart(f, 'wingR', 1); dingPart(f, 'engine', 1); }
  // a steep bank drags a wingtip — the low wing takes it (left bank = +roll = left wing low)
  if (roll > 0.3) dingPart(f, f.roll > 0 ? 'wingL' : 'wingR', roll > 0.5 ? 2 : 1);
  // off the asphalt is always a rough field
  if (!onRun) dingPart(f, 'gear', Math.max(1, lvl));
  updateDamage(f.damage);

  if (lvl === 0 && roll <= 0.3 && lined) toast('🛬 Perfect landing on the runway! 🌟 Ace pilot!', 5000);
  else if (lvl === 0 && roll <= 0.3 && onRun) toast('🛬 Nice — down safe on the runway!', 4500);
  else if (!onRun) toast('😬 Touched down off the runway — bumpy! Aim for the asphalt next time.', 5000);
  else if (lvl === 1 && roll <= 0.3) toast('😬 A little hard — ease it down gentler next time!', 4500);
  else toast('💥 Rough one! Check the PLANE STATUS map — keep those wings!', 5000);
}

// a real crash: no harm done — you reappear safe at the airport with a fresh plane
function crashPlane(f) {
  const plane = f.plane;
  const homeId = (f.fromId && airportsFx.byId[f.fromId]) ? f.fromId
    : nearestAirportId(plane.position.x, plane.position.z);
  scene.add(player.group);
  player.group.visible = true;
  airportsFx.fleets[homeId].push(plane);     // the crew rolls out a brand-new one (repaired)
  reparkFleet(homeId);
  const ap = airportsFx.byId[homeId];
  player.spawn(ap.crew.x + 3, ap.crew.z + 4);
  player.vel.set(0, 0, 0);
  flight = null;
  setMode('walk');
  hideDamage();
  toast('💥 You crashed! No worries — you\'re back at the airport with a fresh plane. Give it another go!', 6500);
}

function maxCruise(plane) { return plane.userData.cruise || 56; }

// land's done — hop out beside the plane; the nearest field's crew takes it from here
function endManualFlight() {
  if (!flight || !flight.manual) return;
  const wasHard = flight.hard, dmg = flight.damage;
  const plane = flight.plane;
  const name = plane.userData.planeName || 'plane';
  const field = parkManualPlane(plane);
  scene.add(player.group);
  player.group.visible = true;
  player.spawn(plane.position.x + 5, plane.position.z + 5);
  player.vel.set(0, 0, 0);
  flight = null;
  setMode('walk');
  if (wasHard) {
    hideDamage();
    const banged = dmg && (dmg.wingL || dmg.wingR || dmg.engine || dmg.tail || dmg.gear);
    toast(banged
      ? `🛩 Parked the ${name} at ${field.name}. The crew will patch her up — fly cleaner next time!`
      : `🛩 Flawless flight! Parked the ${name} at ${field.name} without a scratch. Ace pilot! 🌟`, 5000);
  } else {
    toast(`🛩 Parked the ${name} at ${field.name}. Great flying!`, 5000);
  }
}

// hand a flown plane to the nearest airport fleet (keeps it re-boardable & saveable)
function parkManualPlane(plane) {
  let best = AIRPORTS[0], bestD = Infinity;
  for (const a of AIRPORTS) {
    const d = Math.hypot(a.x - plane.position.x, a.z - plane.position.z);
    if (d < bestD) { bestD = d; best = a; }
  }
  airportsFx.fleets[best.id].push(plane);
  reparkFleet(best.id);
  return best;
}

// --- unmanned ferry flights: parked visitors fly home after 5 idle minutes ---
const ferries = [];
const planeIdle = new Map(); // plane group → seconds parked away from home

function updateFerries(dt) {
  for (const apId of Object.keys(airportsFx.fleets)) {
    const fleet = airportsFx.fleets[apId];
    for (const plane of fleet) {
      const home = plane.userData.homeId;
      if (!home || home === apId) { planeIdle.delete(plane); continue; }
      const idle = (planeIdle.get(plane) || 0) + dt;
      planeIdle.set(plane, idle);
      if (idle < 300) continue;
      // time to head home — slip out of this fleet and fly away empty
      fleet.splice(fleet.indexOf(plane), 1);
      planeIdle.delete(plane);
      const { path, marks } = buildFlightPath(plane, apId, home);
      ferries.push({ plane, path, marks, s: 0, v: 0, phase: 'fly', fromId: apId, toId: home });
      reparkFleet(apId);
      const ap = airportsFx.byId[apId];
      if (Math.hypot(player.group.position.x - ap.x, player.group.position.z - ap.z) < 260) {
        toast(`✈ The ${plane.userData.planeName || 'plane'} is flying home to ${airportName[home]}!`);
      }
      break; // one departure per airport per frame keeps slots tidy
    }
  }
  for (let i = ferries.length - 1; i >= 0; i--) {
    const f = ferries[i];
    const tv = f.phase === 'home' ? 5.5
      : airSpeed(f.s, f.marks, f.plane.userData.cruise || 56, SMALL_SP);
    if (advanceFlight(f, dt, tv)) {
      releaseAllRunways(f);
      if (f.phase === 'home') {
        airportsFx.fleets[f.toId].push(f.plane);
        reparkFleet(f.toId);
        ferries.splice(i, 1);
        const dap = airportsFx.byId[f.toId];
        if (Math.hypot(player.group.position.x - dap.x, player.group.position.z - dap.z) < 260) {
          toast(`🛬 The ${f.plane.userData.planeName || 'plane'} has arrived and parked!`);
        }
        continue;
      }
      f.phase = 'home';
      f.path = hangarHop(f.plane, f.toId);
      f.marks = null;
      f.s = 0;
      f.v = 4;
      f._hdg = undefined;   // taxi heading differs from the approach — reset smoothing
      continue;
    }
    poseFlightPlaneSmooth(f, dt);
  }
}

// sample a flight's route once for the air-traffic map (re-samples if the
// path changes, e.g. when a flight flips to its gate→hangar taxi)
function flightMapPts(f) {
  if (!f.path) return null;   // hand-flown flights have no preset route — see f.trail
  if (f._mapPtsFor !== f.path) {
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      f.path.posAt(f.path.L * i / 48, _v1);
      pts.push([_v1.x, _v1.z]);
    }
    f._mapPts = pts;
    f._mapPtsFor = f.path;
  }
  return f._mapPts;
}

// --- the Air Depot summon radio -----------------------------------------------
let summonName = null; // plane chosen in the hangar menu, awaiting a destination

function openHangarMenu() {
  const fleet = airportsFx.fleets.depot || [];
  if (!fleet.length) { toast('📻 "Depot here — every plane is out flying! Try again soon."', 5000); return; }
  const seen = new Set();
  const items = [];
  for (const p of fleet) {
    const n = p.userData.planeName || 'Plane';
    if (seen.has(n)) continue;
    seen.add(n);
    items.push({ name: '🛫 Send the ' + n, state: 'at the Air Depot' });
  }
  showTeleportMenu(items);
}

// --- parachute: bail out of a flight and float down ---------------------------
let chute = false;       // true while floating down under the canopy
let chuteCanopy = null;  // built once, reused every jump

function buildCanopy() {
  const dome = new THREE.SphereGeometry(2.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.6, 1);
  const parts = [
    { geo: dome, color: 0xf07818, y: 3.7 },                                          // orange canopy
    { geo: new THREE.CylinderGeometry(2.5, 2.56, 0.3, 12, 1, true), color: 0xf2f3ef, y: 3.62 }, // white skirt
  ];
  for (const [lx, lz] of [[1.9, 0], [-1.9, 0], [0, 1.9], [0, -1.9]]) {               // shroud lines
    parts.push({
      geo: new THREE.CylinderGeometry(0.025, 0.025, 2.7, 5), color: 0x3a3a3e,
      x: lx * 0.54, y: 2.5, z: lz * 0.54,
      rx: lz > 0 ? 0.67 : lz < 0 ? -0.67 : 0,
      rz: lx > 0 ? -0.67 : lx < 0 ? 0.67 : 0,
    });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function jumpWithParachute() {
  if (!flight || flight.noPax) return;
  const plane = flight.plane;
  const alt = plane.position.y - heightAt(plane.position.x, plane.position.z);
  if (alt < 14) {
    toast(flight.manual
      ? '🪂 Too low to bail out — find a flat spot and land it!'
      : `🧑‍✈️ "We're practically on the ground, partner — wait for the gate!"`, 5000);
    return;
  }
  scene.add(player.group);
  player.group.visible = true;
  player.group.position.copy(plane.position);
  player.group.position.y -= 1.0;
  // slipstream carries you forward — from the flight path, or the manual heading
  if (flight.manual) _v2.set(Math.sin(flight.heading), 0, Math.cos(flight.heading));
  else flight.path.tanAt(flight.s, _v2);
  const hl = Math.hypot(_v2.x, _v2.z) || 1;
  player.vel.set(_v2.x / hl * 9, 0, _v2.z / hl * 9);  // carried by the slipstream
  player.onGround = false;
  if (!chuteCanopy) chuteCanopy = buildCanopy();
  player.group.add(chuteCanopy);
  chute = true;
  if (flight.manual) { if (flight.hard) hideDamage(); parkManualPlane(plane); flight = null; }  // recover the empty plane
  else flight.noPax = true;                                      // autopilot flies it on
  setMode('walk');
  toast('🪂 GERONIMOOOO!');
}

let bumpCooldown = 0; // seconds until the next "you bumped a train" toast
let couplePending = null;
let coupleNo = null;
const samePair = (p, a, b) => p && ((p.a === a && p.b === b) || (p.a === b && p.b === a));

function askCouple(mover, other, atFront) {
  const ea = trains.find(en => en.train === mover);
  const eb = trains.find(en => en.train === other);
  if (!ea || !eb || ea.permanent || eb.permanent) return;
  if (couplePromptOpen()) return;
  if (samePair(coupleNo, ea, eb)) return;
  couplePending = { mover, other, atFront, ea, eb };
  const nameA = ea.def?.name || mover.name || 'Train';
  const nameB = eb.def?.name || other.name || 'Train';
  showCouplePrompt(nameA, nameB, () => {
    if (!couplePending) return;
    const { mover: m, other: o, atFront: front, ea: keep, eb: drop } = couplePending;
    couplePending = null;
    coupleNo = null;
    const idx = trains.indexOf(drop);
    if (idx < 0) return;
    if (drop.delBtn && drop.delBtn.parent) drop.delBtn.parent.remove(drop.delBtn);
    trains.splice(idx, 1);
    const saved = {
      front,
      otherS: o.sFront,
      otherName: drop.def?.name || 'Train',
      otherDef: drop.def,
      keepName: keep.def?.name || 'Train',
      otherCount: o.cars.length,
      before: m.cars.length,
    };
    if (front) m.prependCars(o.cars);
    else for (const c of o.cars) m.addCar(c);
    if (activeEntry === drop) activeEntry = keep;
    keep.def = { ...keep.def, name: `${saved.keepName} + ${saved.otherName}` };
    m.name = keep.def.name;
    toast(`🔗 Coupled ${keep.def.name}`);
    showUncoupleButton(() => {
      const cutCars = saved.front
        ? m.cars.splice(0, saved.otherCount)
        : m.cars.splice(saved.before);
      m.carOffsets = [];
      let off = 0, total = 0;
      for (const c of m.cars) {
        m.carOffsets.push(off + c.length / 2);
        off += c.length + 1;
        total += c.length + 1;
      }
      m.length = Math.max(0, total - 1);
      if (saved.front) {
        const add = cutCars.reduce((n, c) => n + c.length + 1, 0);
        m.sFront = m.track.open ? Math.max(0.1, m.sFront - add) : wrap(m.sFront - add, m.track.L);
      }
      m.place();
      const cut = new Train(saved.otherName, m.track, cutCars, saved.otherS, {});
      cut.place();
      drop.train = cut;
      drop.def = saved.otherDef;
      trains.push(drop);
      keep.def = { ...keep.def, name: saved.keepName };
      m.name = saved.keepName;
      toast('Uncoupled.');
    });
  }, () => {
    coupleNo = couplePending ? { a: couplePending.ea, b: couplePending.eb } : null;
    couplePending = null;
  });
}

// --- turntable: spin the consist 180° on the bridge --------------------------------
let ttSpinning = null; // { train, lastAngle }
function tryTurntableSpin() {
  if (!activeEntry) return false;
  const train = activeEntry.train;
  const lp = train.loco.group.position;
  if (Math.hypot(lp.x - turntableFx.x, lp.z - turntableFx.z) > turntableFx.radius + 2.5) return false;
  if (turntableFx.isSpinning()) return true;
  if (Math.abs(train.v) > 0.4) { toast('Stop on the turntable first!'); return true; }
  if (train.length > turntableFx.radius * 2 + 4) { toast('Too long for the turntable — bring just the engine!'); return true; }
  // scoot to dead center of the bridge, then spin
  train.v = 0; train.throttleNotch = 0;
  train.sFront = Math.min(train.track.L - 5, (train.track.L - 16) + train.length / 2);
  train.place();
  ttSpinning = { train, lastAngle: turntableFx.angle };
  turntableFx.spinBy(Math.PI, 4);
  toast('🔄 Spinning the turntable!');
  return true;
}

function updateTurntableSpin() {
  if (!ttSpinning) return;
  const train = ttSpinning.train;
  const delta = turntableFx.angle - ttSpinning.lastAngle;
  ttSpinning.lastAngle = turntableFx.angle;
  for (const car of train.cars) {
    const p = car.group.position;
    const dx = p.x - turntableFx.x, dz = p.z - turntableFx.z;
    const cos = Math.cos(delta), sin = Math.sin(delta);
    p.x = turntableFx.x + dx * cos + dz * sin;
    p.z = turntableFx.z - dx * sin + dz * cos;
    car.group.rotation.y += delta;
  }
  if (!turntableFx.isSpinning()) {
    train.flipped = !train.flipped;   // cars now face the other way down the track
    train.reverse = !train.reverse;   // so W still drives the way the nose points
    train.place();
    ttSpinning = null;
    toast('Turned around! Throttle up to head back out.');
  }
}

// posted speed limit (mph) where the player's train is right now, or null
function speedLimitFor(train) {
  let s = null;
  if (train.track === tableWB) s = train.sFront;
  else if (train.track === tableEB) {
    const lp = train.loco.group.position;
    s = tableWB.closestS(lp.x, lp.z);
  } else return null;
  for (const z of signalsFx.speedZones) {
    if (z.s0 <= z.s1 ? (s >= z.s0 && s <= z.s1) : (s >= z.s0 || s <= z.s1)) return z.limit;
  }
  return null;
}

function toggleAutopilot() {
  if (mode === 'drive' && activeEntry) {
    const entry = activeEntry;
    const yard = eagleYard.find(y => y.table === entry.train.table);
    if (yard) {
      if (!entry.train.cars.some((c) => c.isLoco)) {
        toast('That car needs an engine before it can run.');
        return;
      }
      entry.controller = new YardShuttle(entry.train);
      player.group.visible = true;
      player.board(entry.train.cars[0], 'roof');
      activeEntry = null;
      setMode('ride');
      toast('Autopilot on — it will leave the yard and run the main line.');
      return;
    }
    const stops = stopsFor(entry.train.table, entry.train.length);
    if (!stops.length) { toast('No stations on this track — drive it yourself!'); return; }
    entry.controller = new NpcController(entry.train, stops, { cruise: 13.41 /* 30 mph */, dwell: 20 });
    player.group.visible = true;
    player.board(entry.train.cars[0], 'roof');
    activeEntry = null;
    setMode('ride');
    toast(`Autopilot on — next stop: ${entry.controller.nextStop.name}!`);
  } else if ((mode === 'ride' || mode === 'inside') && player.riding) {
    const entry = entryOfCar(player.riding);
    if (!entry) return;
    if (entry.permanent) { toast('This train drives itself!'); return; }
    const car = player.riding;
    car.group.remove(player.group);
    scene.add(player.group);
    player.riding = null;
    player.group.visible = false;
    enterDrive(entry);
  }
}

const byTable = new Map();   // table -> trains on it, rebuilt every frame
// what is ahead of each train on its route, through switches and joins (traffic.js)
const traffic = createTraffic({ junctions, alwaysJoins, byTable });
NpcController.lookAhead = traffic.lookAhead;

const autoSpawner = createAutoSpawner({
  yards: AUTO_YARDS,
  roster: autoSpawnPool,
  trySpawn: autoSpawnTrain,
  removeAll: removeAutoSpawned,
  countOut: autoSpawnedCount,
  roomLeft: () => MAX_TRAINS - trains.filter((e) => !e.permanent).length,
  toast,
  yard: { kinds: yardKindsPresent, counts: yardCounts, rest: yardRest, wake: yardWake, summary: yardSummary },
});

const timeWarp = createTimeWarp({
  scene, toast, cycle: DAY_CYCLE,
  clockT: () => weatherFx.state.clockT,
  format: formatGameTime,
  setSky: (m) => weatherFx.setSky(m),
});

// 🏃 tag (src/tag.js): T on foot opens it. During a round you stay on foot inside the ring.
const tagGame = createTagGame({
  scene, camera, player, toast, getMode: () => mode, warm: warmTerrain,
  isMP: IS_MP, me: { id: MP_SESSION.playerId, name: MP_SESSION.profileName }, remotes: () => remoteAvatars,
});

let sTapAt = 0;
let dTapAt = 0;
window.addEventListener('keydown', (e) => {
  if (taxiMap.isOpen()) { if (e.code === 'Escape' || e.code === 'KeyZ') taxiMap.close(); else if (e.code === 'Enter' || e.code === 'NumpadEnter') taxiMap.confirm(); e.preventDefault(); return; }
  // Room chat / any text field: don't drive the train while typing
  const typing = isChatFocused()
    || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable));
  if (typing) {
    if (e.code === 'Escape' && isChatFocused()) e.target.blur();
    return;
  }

  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyS') sTapAt = performance.now();
  if (e.code === 'KeyD') dTapAt = performance.now();
  ensureAudio();

  // 🔐 the cipher keypad owns every key while it's up (digits / ⌫ / Enter / Esc)
  if (keypadOpen()) { keypadKey(e.code); return; }

  // Character Creator open: swallow game keys (Esc closes it)
  if (trainPaintMenuOpen()) {
    if (e.code === 'Escape') hideTrainPaintMenu();
    return;
  }
  if (characterMenuOpen()) {
    if (e.code === 'Escape') { hideCharacterMenu(); charPosing = false; rig.wantDist = 8; }
    return;
  }
  if (tagGame.onKeyDown(e)) return;   // 🏃 T opens tag; during a round it blocks teleports, rides and resizing

  // ⛳ golf owns every key while you're on the course
  if (mode === 'golf') { golfGame.onKeyDown(e.code); return; }
  // 🏁 karting owns E / R while you're driving (WASD/arrows are read live)
  if (mode === 'kart') { kartGame.onKeyDown(e.code); return; }
  // 🚗 a street car owns E while you're driving (WASD/arrows are read live)
  if (mode === 'car') { carGame.onKeyDown(e.code); return; }
  // 🏗 the construction operator owns E / Space (WASD/arrows are read live)
  if (mode === 'operate') { constructionGame.onKeyDown(e.code); return; }
  if (mode === 'f1watch' && (e.code === 'KeyE' || e.code === 'Escape')) { exitVegasWatch(); return; }
  if (mode === 'f1watch' && e.code === 'KeyC') { vegasFx.toggleCam(); return; }

  if (e.code === 'KeyM') {
    if (e.shiftKey) {                          // Shift+M → jump straight to the Big Map
      if (mapEnlarged()) setMapEnlarged(false);
      else { setMapVisible(true); setMapEnlarged(true); }
    } else if (mapEnlarged()) {
      setMapEnlarged(false);                   // M while big → back to the small map
    } else {
      setMapVisible(!mapVisible());            // M → show / hide the small map
    }
    return;
  }
  if (e.code === 'KeyP') { setAirMapVisible(!airMapVisible()); return; }
  if (e.code === 'KeyB') { photoMode.toggle(); return; }
  // 🚦 automatic train spawner. (While you fly a plane yourself, N is anti-stall.)
  if (e.code === 'KeyN' && !(mode === 'fly' && flight && flight.manual)) { autoSpawner.toggle(); return; }
  if (e.code === 'KeyQ') { timeWarp.toggle(); return; }         // ⏱ speed the clock. You stay in the bubble.
  if (e.code === 'KeyU') { hideUi.toggle(); return; }         // 👁 Hide / show UI
  if (e.code === 'KeyI' && badgesFx) { badgesFx.toggle(); return; }   // 🏅 your badges
  if (e.code === 'KeyZ') { taxiKey(); return; }                       // 🚕 driverless taxi (downtown Austin)
  if (e.code === 'KeyO') { trainCheck(); return; }
  if (e.code === 'KeyX' && mode === 'walk' && heldItemId && !inspector.open) { inspector.show(heldItemId); return; }
  if (e.code === 'KeyX' && mode === 'walk' && !inspector.open && displayFx.looking()) { inspector.show(displayFx.looking()); return; }   // 🔍 a thing on a display shelf   // 🔍 look at what you hold                    // 🔎 are the trains being drawn? (read the line out to whoever is helping)
  if (e.code === 'Escape' && badgesFx && badgesFx.isOpen()) { badgesFx.close(); return; }
  if (e.code === 'KeyK') { summonBirthdayTrain(); return; }   // 🎂 Birthday Train
  if (e.code === 'KeyL') { toggleDsRadio(); return; }         // 📻 the Durango & Silverton's radio
  if (e.code === 'KeyY') { boardAmerica250(); return; }       // 🇺🇸 Liberty Bullet (it was on L)
  // resize yourself any time: ] / = grow, [ / - shrink (saved to localStorage)
  if (e.code === 'BracketRight' || e.code === 'Equal') { resizePlayer(1.15); return; }
  if (e.code === 'BracketLeft' || e.code === 'Minus') { resizePlayer(1 / 1.15); return; }
  if (e.code === 'Escape') {
    if (hideUi.open) { hideUi.toggle(false); return; }
    if (mapEnlarged()) setMapEnlarged(false);
    if (scheduleOpen()) hideSchedule();
    if (dsScheduleOpen()) hideDsSchedule();
    if (spawnMenuOpen()) hideSpawnMenu();
    if (timeWarp.isOpen()) timeWarp.close();
    if (teleportMenuOpen()) hideTeleportMenu();
    if (storeMenuOpen()) hideStoreMenu();
    if (autoSpawner.isOpen()) autoSpawner.close();
    return;
  }
  if (e.code === 'KeyG') {
    if (mode === 'walk') {
      const friends = mpFriendTeleportItems();
      showTeleportMenu(teleportItems(friends));
      if (IS_MP && !friends.length) {
        toast('👥 No other friends in the room yet — when they join, press G to teleport to them!', 5000);
      }
    } else toast(IS_MP
      ? 'Hop off first (E), then press G to teleport to a friend!'
      : 'Hop off the train first!');
    return;
  }

  if (mode === 'drive' && activeEntry) {
    const train = activeEntry.train;
    if (!driveInRoom && e.code === 'KeyW') train.throttleNotch = Math.min(8, train.throttleNotch + 1);
    if (!driveInRoom && e.code === 'KeyS') train.throttleNotch = Math.max(0, train.throttleNotch - 1);
    if (e.code === 'ArrowUp') train.throttleNotch = Math.min(8, train.throttleNotch + 1);
    if (e.code === 'ArrowDown') train.throttleNotch = Math.max(0, train.throttleNotch - 1);
    if (e.code === 'KeyX') {
      train.emergency = true;
      train.emDecel = Math.max(Math.abs(train.v) / 5, 1.5);
      train.throttleNotch = 0;
      toast('EMERGENCY BRAKE!');
    }
    if (e.code === 'KeyR' && train.derailed) {
      train.rerail();
      toast('Back on the rails. Mind the curves!');
    } else if (e.code === 'KeyR') {
      if (Math.abs(train.v) < 0.5) {
        train.reverse = !train.reverse;
        toast(train.reverse ? 'Reverser: BACKWARD' : 'Reverser: FORWARD');
      } else toast('Slow down to change direction!');
    }
    if (e.code === 'KeyH') {
      if (activeEntry.def && activeEntry.def.isBirthday) birthdayHorn();
      else if (activeEntry.def && activeEntry.def.isAmerica250) patrioticHorn();
      else if (train.loco.isSteam) { steamWhistle(); smoke.whistle(train.loco); }
      else dieselHorn();
      if (badgesFx) badgesFx.count('horn');
    }
    if (e.code === 'KeyT') toggleAutopilot();
    if (e.code === 'KeyJ') {
      if (!tryTurntableSpin()) {
        const ahead = junctionAhead(train, 600);
        if (ahead) setJunction(ahead.junction, ahead.junction.state === 'main' ? 'branch' : 'main');
        else toast('No junction ahead right now.');
      }
    }
    if (e.code === 'KeyC') {
      if (train.loco.mini) {
        toast('You sit on top of this little train. E hops off.');
      } else if (driveInRoom) {
        leaveEngineCab();
        player.group.visible = false;
        driveCam = 'chase';
        rig.mode = 'chase';
        rig.wantDist = 17;
        toast('Outside the engine. C goes back inside.');
      } else {
        enterEngineCab(activeEntry);
        toast('Back inside the engine.');
      }
    }
    if (e.code === 'KeyE') exitDrive(Math.abs(train.v) >= 0.6);
  } else if (mode === 'ride') {
    if (e.code === 'KeyF') toggleFlashlight();
    if (e.code === 'KeyT') toggleAutopilot();
    if (e.code === 'KeyC') player.toggleSeat();
    if (e.code === 'KeyE') {
      const entry = player.riding ? entryOfCar(player.riding) : null;
      if (entry) {
        const fast = Math.abs(entry.train.v) >= 2;
        player.dismount(scene);
        setMode('walk');
        toast(fast ? `Jumped off at ${Math.round(entry.train.speedMph())} mph!` : 'Hopped off!');
      }
    }
  } else if (mode === 'cabin') {
    const f = planeCabin.plane;
    if (!f) { setMode('walk'); return; }
    if (e.code === 'KeyC') {
      if (planeCabin.seated) {
        const high = f.phase !== 'park' && (f.plane.position.y - heightAt(f.plane.position.x, f.plane.position.z)) < 150;
        if (high) toast('💺 The seat-belt sign is on while we take off and land. Stay in your seat a little longer.', 4000);
        else { planeCabin.stand(); rig.pitch = 0.05; }
      } else {
        const r = planeCabin.sit();
        if (!r) return;
        if (!r.ok) toast(r.msg, 5000);
        else {
          rig.yaw = f.plane.rotation.y + Math.PI; rig.pitch = 0.08;
          if (f.phase === 'park' && !cabinArrived) departCabin(f);
          else if (f.phase !== 'park') toast(`💺 You sit down in ${r.seat.label}.`, 2500);
        }
      }
    } else if (e.code === 'KeyF') {
      if (!planeCabin.flush()) toast(planeCabin.inLav ? '' : '🚻 The toilet is at the very front, on the right as you face the cockpit.', 3500);
    } else if (e.code === 'KeyE' && inflightFx.use()) {
      // the Snack & Show menu at the trolley
    } else if (e.code === 'KeyE') {
      const dest = f.toId === 'ny' ? 'New York' : (bigAirportsFx.byId[f.toId] && bigAirportsFx.byId[f.toId].city) || '?';
      const alt = Math.round(Math.max(0, f.plane.position.y - heightAt(f.plane.position.x, f.plane.position.z)) * 3.28);
      toast(cabinArrived ? `🧑‍✈️ "Thank you for flying with us! The way out is the front door, onto the jet bridge."`
        : f.phase === 'park' ? `🧑‍✈️ "Welcome aboard! We are going to ${dest}. Your seat is ${planeCabin.mySeat ? planeCabin.mySeat.label : 'any empty one'}: as soon as you sit down, we close the doors."`
          : `🧑‍✈️ "We are at ${alt} ft on our way to ${dest}. Can I get you a drink? Orange juice coming up!"`, 6000);
    }
  } else if (mode === 'inside') {
    if (e.code === 'KeyT') toggleAutopilot();
    if (e.code === 'KeyC') {
      player.toggleInteriorSeat();
      const st = player.insideSeated;
      if (st && st.bed && player.riding && player.riding.interior.eye) {
        // lying down: turn to look out of the window beside the bed
        rig.yaw = player.riding.group.rotation.y + (st.x > 0 ? -Math.PI / 2 : Math.PI / 2);
        rig.pitch = -0.05;
      }
    }
    if (e.code === 'KeyF') {
      const sn = player.riding && player.riding.snack, pp = player.group.position;
      if (sn && Math.abs(pp.z - sn.z) < sn.r && Math.abs(pp.x) < 0.6) { giveItem('snack_popcorn', true); toast('🍿 A box of popcorn from the concession car. It is in your backpack.', 3500); }
      else if (nearBerth(player.riding)) enterBerth(player.riding);
      else toast('🛏 Find the made-up berth at the head end of a sleeper car, then press F.', 3500);
    }
    if (e.code === 'KeyE') {
      const entry = player.riding ? entryOfCar(player.riding) : null;
      player.insideSeated = null;
      player.dismount(scene);
      setMode('walk');
      toast(entry && Math.abs(entry.train.v) >= 2
        ? `Jumped out at ${Math.round(entry.train.speedMph())} mph!` : 'Stepped off the train.');
    }
  } else if (mode === 'berth') {
    if (e.code === 'KeyE') exitBerth();
  } else if (mode === 'bullet') {
    // cancel only before the trip starts (while still choosing)
    if (e.code === 'KeyE' && bulletLoungeFx.getPhase() === 'choose') cancelBulletExpress();
  } else if (mode === 'amtrak') {
    if (e.code === 'KeyE' && amtrakLoungeFx.getPhase() === 'choose') cancelAmtrakExpress();
  } else if (mode === 'fairride') {
    if (fairRide && fairRide.ride.onKey && fairRide.ride.onKey(e.code)) return;            // (the drivers' cars: 1 to 0 ask a question)
    if (e.code === 'KeyE') { if (fairRide && fairRide.ride.canExit && !fairRide.ride.canExit()) toast('🚗 We are on the move! You can get out when the car stops.', 3000); else { raceTv.off(); exitRide(); } }
    else if (e.code === 'KeyC' && inGrandstand()) { if (raceTv.on || raceTv.live()) raceTv.next(); else toast('📺 Race TV is on when the Grand Prix is: race day, Sunday from about 9 AM.', 4000); }
  } else if (mode === 'heli') {
    if (e.code === 'KeyE') tryExitHeli();
  } else if (mode === 'boat') {
    if (e.code === 'KeyE') tryExitShip();
  } else if (mode === 'rocket') {
    if (e.code === 'KeyE') tryExitRocket();
  } else if (mode === 'atv') {
    if (e.code === 'KeyE' && dsFx) dsFx.hopOff();
  } else if (mode === 'bus') {
    if (e.code === 'KeyE' && dsFx) dsFx.hopBus();
  } else if (mode === 'walk') {
    if (e.code === 'KeyC' && agentFx.active()) agentFx.stun();                       // 🕵 ⌚ Stun Watch dart
    if (e.code === 'KeyJ' && agentFx.active()) agentFx.useGadget(e.shiftKey);        // 🕵 your gadget (Shift+J: pick another)
    if (e.code === 'KeyF') toggleFlashlight();
    if (e.code === 'KeyR') enterRoadster();
    if (e.code === 'KeyH' && dsFx) dsFx.summon();
    if (e.code === 'KeyE' && nearestAction) { applePayFx.begin(nearestAction.label); try { nearestAction.go(); } finally { applePayFx.end(); } }   // (anything it costs is paid by Phone Pay)
  } else if (mode === 'fly') {
    if (flight && flight.manual) {
      if (e.code === 'KeyE') {
        if (!flight.airborne && flight.speed < 2.5) endManualFlight();
        else if (!flight.airborne) toast('🛑 Brake to a stop (Space), then press E to hop out.', 4000);
        else toast(flight.hard
          ? '✈ Land gently on a runway to hop out — or press J to parachute!'
          : '✈ Land on the ground to hop out — or press J to parachute!', 4000);
      } else if (e.code === 'KeyJ') {
        jumpWithParachute();
      } else if (e.code === 'KeyN') {
        flight.antiStall = !flight.antiStall;
        toast(flight.antiStall
          ? '🛡 Anti-stall ON — the plane drops its nose and adds power if it gets too slow'
          : '⚠️ Anti-stall OFF — pull up too hard and the wing can stall', 4000);
      } else if (e.code === 'KeyF' && flight.hard) {
        flight.flaps = !flight.flaps;
        toast(flight.flaps ? '🛬 Flaps DOWN — slower & steeper for landing' : '🛫 Flaps UP — clean wing', 2500);
      }
    } else if (e.code === 'KeyE' && flight && !flight.noPax) {
      showTeleportMenu([
        { name: '💬 Where are we going?', state: 'ask the pilot' },
        { name: '💬 How fast are we going?', state: 'ask the pilot' },
        { name: '🪂 PARACHUTE OUT!', state: 'geronimo!' },
      ]);
    } else if (e.code === 'KeyE' && riddenAirliner) {
      const dest = bigAirportsFx.byId[riddenAirliner.toId];
      const alt = Math.round(Math.max(0, riddenAirliner.plane.position.y -
        heightAt(riddenAirliner.plane.position.x, riddenAirliner.plane.position.z)) * 3.28);
      toast(riddenAirliner.phase === 'park'
        ? `🧑‍✈️ "Welcome aboard! Next stop ${dest.city} — we'll be off shortly."`
        : `🧑‍✈️ "Cruising at ${alt} ft, on our way to ${dest.city}. Sit back and enjoy the view!"`, 5500);
    }
  }
});
// number keys 1-9 equip inventory slots while walking
window.addEventListener('keydown', (e) => {
  if (mode !== 'walk') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9 && inventory[n - 1]) {
    equipItem(inventory[n - 1]);
  }
  if (e.key === '0' || e.code === 'Digit0') equipItem(null);
}, true);

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  // a quick tap of S opens arrivals. holding S still walks backward.
  if (e.code === 'KeyS' && mode === 'walk' && sTapAt && performance.now() - sTapAt < 220
      && !spawnMenuOpen() && !teleportMenuOpen() && !storeMenuOpen()) {
    toggleSchedule();
    if (scheduleOpen()) refreshArrivals();
  }
  if (e.code === 'KeyD' && mode === 'walk' && dTapAt && performance.now() - dTapAt < 220
      && !spawnMenuOpen() && !teleportMenuOpen() && !storeMenuOpen()) {
    toggleDsSchedule();
    if (dsScheduleOpen()) refreshDsSchedule();
  }
  sTapAt = 0;
  dTapAt = 0;
});
// If you open chat mid-sprint, drop held keys so the avatar stops walking
document.addEventListener('focusin', (e) => {
  if (e.target && e.target.id === 'mp-chat-input') keys.clear();
});

// --- spawn pads & menus ------------------------------------------------------------
let dirSuggestion = 1;

function openPadMenu(pad) {
  currentPad = pad;
  if (pad.eagleYard) {
    refreshMenus();
    const way = pad.eagleYard.way === 'east' ? 'east' : 'west';
    showSpawnMenu(`Eagle Pass Yard — ${pad.eagleYard.name}`, 1, `🛤 This track faces ${way}. Forward leaves that way.`);
    toast('East tracks face east. West tracks face west. Press T and a train runs the siding by itself.');
    return;
  }
  // only main-line town stations offer the eastbound Track ② choice
  const lockDir = pad.station.table !== tableWB;
  refreshMenus();
  const title = isNySpawnPad(pad)
    ? '🗽 New York Subway — NY specials unlocked!'
    : `${pad.station.name}, ${pad.station.state}`;
  showSpawnMenu(title, lockDir ? 1 : dirSuggestion,
    lockDir ? '🛤 This station’s track' : null);
  if (isNySpawnPad(pad)) {
    toast('🗽 NY special trains are in the list — MTA, National Passenger Acela, PATH, LIRR & more!', 5500);
  }
}

initSpawnMenu({
  onSpawn: (kind, id, dir) => {
    if (!currentPad) return;
    if (kind === 'trains') {
      const def = visibleRoster().find(d => d.id === id);
      if (def) spawnConsist(def, dir, currentPad.station, currentPad);
      dirSuggestion = -dir;
      hideSpawnMenu();
    } else if (kind === 'engines') {
      const def = ENGINES.find(d => d.id === id);
      if (def) spawnConsist({ ...def, opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 14 }, dir, currentPad.station, currentPad);
      hideSpawnMenu();
    } else if (kind === 'cars') {
      const def = CARS.find(d => d.id === id);
      if (def) attachCar(def);
      // keep the menu open — kids stack lots of cars
    }
  },
  onUncouple: () => uncoupleLast(),
  onRemove: () => { removeTrain(nearestEntry(95)); hideSpawnMenu(); },
  onClose: () => hideSpawnMenu(),
});
refreshMenus();

// every place on the G teleport list (also the phone's Maps app, phonemaps.js, through TCNM.places)
function teleportItems(friends = mpFriendTeleportItems()) {
  return [
    ...friends,
    { name: '🏔 Jack\'s Sky Mansion', state: 'your private home' },
    { name: '🏡 Jack\'s Mansion', state: 'above the Durango line' },
    { name: '🗄️ Jack\'s Collection Mansion', state: 'every room for the things you buy' },
    { name: '✈ Jack\'s Airfield', state: 'his jet, north-east of the mansion' },
    { name: '✈ Jack\'s Airport', state: 'private strip, one mile north' },
    { name: 'Durango Town', state: 'ride the bus through the city' },
    ...(dsFx && dsFx.towns && dsFx.towns.silvertonSpawn ? [{ name: 'Silverton Town', state: 'end of the Durango & Silverton line · shops' }] : []),
    { name: '🚁 The Helicopter', state: 'go fly to the peak!' },
    // always listed so you can reach the secret base / navy ships (they
    // used to sit past the world edge and were impossible to find)
    { name: 'Texas Speedway', state: '🏎 real TX Speedway layout · walk the paddock' },
    { name: '💳 TX Speedway Green Card Racing Club & Junior Bull Fan Zone', state: 'behind the Turn 15 grandstand' },
    { name: '🐎 TX Speedway Rosso Racing Cool-Down Room', state: 'Turn 15 Fan Village · the fast horse' },
    { name: '🏔️ TX Speedway Blue Pink Racing Hospitality Suite', state: 'Turns 19-20 · Blue Pink Racing app + suite pass' },
    { name: '🏁 TX Speedway Turn 15 Paddock', state: 'the third paddock · shuttle from the main paddock' },
    { name: 'Shadow Key', state: '🕵 secret spy base' },
    { name: 'TCNM Aircraft Carrier', state: '✈ open-ocean carrier' },
    { name: 'New York City', state: '🗽 Broadway Local subway' },
    { name: 'Crystal Mine', state: '⛏ Texas–New Mexico outskirts' },
    { name: 'Gold Tunnel', state: '🏔 rare train under the plains' },
    { name: 'Daylight Tunnel', state: '🏔 rare train under the hill country' },
    { name: 'Big Boy Tunnel', state: '🏔 rare train under the Pecos' },
    { name: 'Volt Motors Roadster', state: '🚀 fly it · kickflip the ramp' },
    { name: 'Cybertruck', state: '🛻 stainless truck at the Volt Motors lot' },
    { name: 'Big Mine', state: '⛏ caverns, gold vault, crystals' },
    { name: 'Wyoming', state: 'WY · Devils Tower and a geyser' },
    { name: 'Montana', state: 'MT · Billings' },
    ...alaskaTeleportItems(),
    ...cruiseFx.teleports,
    ...homeDepotFx.teleports(),
    ...churchFx.teleports(),
    ...supplyFx.teleports(),
    ...cargoDockFx.teleports(),
    ...cargoAirFx.teleports(),
    ...deliveryCentersFx.teleports(),
    ...acelaHallFx.teleports(),
    ...freightYardsFx.teleports(),
    ...freightTrainsFx.teleports(),
    { name: 'Las Vegas Grand Prix', state: '🏎 grandstand — watch the race' },
    { name: 'Las Vegas', state: 'NV · Neon Limited' },
    { name: 'San Francisco', state: 'CA' },
    { name: 'Los Angeles', state: 'CA' },
    { name: 'Sacramento', state: 'CA' },
    { name: 'Reno', state: 'NV' },
    ...specialYards.map((y) => ({ name: y.name, state: y.kind === 'passenger' ? '🚆 passenger trains rest and start here' : '📦 freight trains rest and start here' })),
    { name: 'Bakery Shop', state: '🍞 Bandera siding · spend keys' },
    { name: 'Cookie Factory', state: '🍪 warm cookies, near the fairgrounds' },
    { name: 'Magic Park Magic Cruise', state: '🛳 NY harbor — board & sail!' },
    ...newYorkFx.landmarks.map((lm) => ({
      name: `${lm.emoji} ${lm.name}`,
      state: 'New York landmark',
    })),
    { name: 'Austin National Passenger', state: '🚂 train to New York' },
    { name: 'Austin–Bergstrom (NY flights)', state: '✈ fly to New York' },
    ...stations.filter((s) => !['Las Vegas', 'San Francisco', 'Los Angeles', 'Sacramento', 'Reno'].includes(s.name))
      .map(s => ({ name: s.name, state: s.state })),
    ...PUBLIC_AIRPORTS.map(h => ({ name: h.name, state: '✈ big airport' })),
    ...trailheadSpots.map(t => ({ name: t.name, state: 'secret line' })),
    ...discoverSpots.filter(p => (p.always || discovered.has(p.key)) && p.name !== 'Shadow Key' && p.name !== 'Spy Agency HQ' && p.name !== 'TCNM Aircraft Carrier')
      .map(p => ({ name: p.name, state: p.kind === 'secret' ? '🌟 secret place' : 'little town' })),
  ];
}
// picking a place by its name: the G menu's cards and the phone's Maps app (TCNM.places.go)
const teleportPick = (name) => {
  if (agentFx.pick(name)) return;            // 🕵 the Secret Agent mission board
  // 🕵 handler chat while an operation is running
  if (name === SPY_BRIEF_ITEM) {
    hideTeleportMenu();
    const st = spyStage();
    if (st) toast(`🕵 ${activeSpy.code} · ${st.part}: ${st.title} — ${st.hint}`, 10000);
    return;
  }
  if (name === SPY_ABORT_ITEM) {
    hideTeleportMenu();
    if (activeSpy) {
      const code = activeSpy.code;
      setActiveSpy(null);
      toast(`🚫 ${code} aborted. Ask an agent for a fresh operation any time.`, 6000);
    }
    return;
  }
  // Bullet Express destination pick (while sitting in the lounge)
  if (name && bulletTrip && (name.startsWith('🚄') || (bulletTrip.destOptions || []).some((it) => it.name === name))) {
    const opt = (bulletTrip.destOptions || []).find((it) => it.name === name);
    const st = opt && opt._st;
    if (st) startBulletTripTo(st);
    else toast('🚄 That stop is not on the express board.', 3500);
    return;
  }
  if (name && amtrakTrip && (name.startsWith('🚂') || (amtrakTrip.destOptions || []).some((it) => it.name === name))) {
    const opt = (amtrakTrip.destOptions || []).find((it) => it.name === name);
    const st = opt && opt._st;
    if (st) startAmtrakTripTo(st);
    else toast('🚂 That stop is not on the National Passenger board.', 3500);
    return;
  }
  // Multiplayer: jump next to anyone else in the room
  if (name && name.startsWith('👥 Go to ')) {
    hideTeleportMenu();
    const fid = mpFriendIdFromMenuName(name);
    if (fid) teleportToMpFriend(fid);
    else toast('Could not find that friend — they may have left.');
    return;
  }
  if (name === 'Durango Town' && dsFx) {
    hideTeleportMenu();
    const p = dsFx.townSpawn();
    warmTerrain(p.x, p.z);
    player.spawn(p.x, p.z);
    toast('Durango. Walk out to the bus stop and press E when the bus is there.', 7000);
    return;
  }
  if (name === 'Silverton Town' && dsFx && dsFx.towns.silvertonSpawn) {
    hideTeleportMenu();
    const p = dsFx.towns.silvertonSpawn;
    warmTerrain(p.x, p.z);
    player.spawn(p.x, p.z);
    toast('Silverton. The trains stand in the street behind you; the shops are up on the main street.', 7000);
    return;
  }
  if (name === '🏔 Jack\'s Sky Mansion') {
    hideTeleportMenu();
    player.spawn(mansionFx.mansionSpawn.x, mansionFx.mansionSpawn.z);
    toast('🏔 Welcome home to your Sky Mansion!');
    return;
  }
  if (name === '✈ Jack\'s Airport') {
    hideTeleportMenu();
    warmTerrain(JACKS_AIRPORT_AT.x, JACKS_AIRPORT_AT.z);
    player.spawn(JACKS_AIRPORT_AT.x + 30, JACKS_AIRPORT_AT.z + 40);
    toast('Jack\'s Airport. The little trains run all the way around it. Walk up and press E.');
    return;
  }
  if (name === '🗄️ Jack\'s Collection Mansion') {
    hideTeleportMenu();
    warmTerrain(collectionMansionFx.door.x, collectionMansionFx.door.z);
    player.spawn(collectionMansionFx.door.x, collectionMansionFx.door.z);
    toast('🗄️ Jack\'s Collection Mansion. Press E at the stand inside: everything you bought goes to its own room.', 6000);
    return;
  }
  if (name === '🏡 Jack\'s Mansion') {
    hideTeleportMenu();
    warmTerrain(jackMansionFx.door.x, jackMansionFx.door.z);
    player.spawn(jackMansionFx.door.x, jackMansionFx.door.z);
    toast('Jack\'s Mansion. The stair down goes to Jack\'s Station. Every passenger train stops there.');
    return;
  }
  if (name === '✈ Jack\'s Airfield' && jackSubwayFx) {
    hideTeleportMenu();
    const st = jackSubwayFx.stations[1];
    warmTerrain(st.out.x, st.out.z);
    player.spawn(st.out.x, st.out.z);
    toast('Jack\'s Airfield. His jet is on the apron. The Jack Line hall is right here.');
    return;
  }
  if (name === '🚁 The Helicopter') {
    hideTeleportMenu();
    const p = heli.group.position;
    player.spawn(p.x + 4, p.z + 4);
    toast('🚁 There\'s your helicopter — walk up and press E to fly!');
    return;
  }
  if (name === '🕹 Fly it yourself!') {
    // pick your difficulty before taking the controls
    showTeleportMenu([
      { name: '🟢 Easy Mode', state: 'relaxed flying — you can never crash' },
      { name: '🔴 Hard Mode', state: 'real landings — damage, crashes & gliding!' },
    ]);
    return;
  }
  if (name === '🟢 Easy Mode' || name === '🔴 Hard Mode') {
    hideTeleportMenu();
    startManualFlight(flightFrom, flightPlaneIdx == null ? 0 : flightPlaneIdx,
      name === '🔴 Hard Mode' ? 'hard' : 'easy');
    return;
  }
  if (name.startsWith('🛩 Take the ')) {
    // the pilot noted your choice — now, where to?
    const wanted = name.slice(12);
    const fleet = airportsFx.fleets[flightFrom] || [];
    flightPlaneIdx = Math.max(0, fleet.findIndex(g => (g.userData.planeName || 'plane') === wanted));
    toast(`"The ${wanted} it is! And where are we headed?"`, 5000);
    showTeleportMenu([
      { name: '🕹 Fly it yourself!', state: 'take the controls' },
      ...AIRPORTS.filter(a => a.id !== flightFrom).map(a => ({ name: '✈ Fly to ' + a.name, state: 'by air' })),
    ]);
    return;
  }
  if (name.startsWith('✈ Fly to ')) {
    const dest = AIRPORTS.find(a => a.name === name.slice(9));
    hideTeleportMenu();
    if (dest && flightFrom) startFlight(flightFrom, dest.id, flightPlaneIdx == null ? 0 : flightPlaneIdx);
    return;
  }
  // the Air Depot summon radio: pick a plane, then where to send it
  if (name.startsWith('🛫 Send the ')) {
    summonName = name.slice(12);
    toast(`📻 "Copy that — where should the ${summonName} fly to?"`, 5000);
    showTeleportMenu(AIRPORTS.map(a => ({ name: '📦 Deliver to ' + a.name, state: 'summon a plane' })));
    return;
  }
  if (name.startsWith('📦 Deliver to ')) {
    hideTeleportMenu();
    const dest = AIRPORTS.find(a => a.name === name.slice(14));
    const fleet = airportsFx.fleets.depot || [];
    const idx = fleet.findIndex(p => (p.userData.planeName || 'Plane') === summonName);
    if (!dest || idx < 0) { toast('📻 "That plane just left the depot — pick another!"', 5000); return; }
    const plane = fleet.splice(idx, 1)[0];
    const { path, marks } = buildFlightPath(plane, 'depot', dest.id);
    ferries.push({ plane, path, marks, s: 0, v: 0, phase: 'fly', fromId: 'depot', toId: dest.id });
    const mins = Math.max(1, Math.round(path.L / (plane.userData.cruise || 56) / 60));
    toast(`🛫 The ${summonName} is taking off from the Air Depot — landing at ${dest.name} in about ${mins} minute${mins > 1 ? 's' : ''}!`, 7500);
    return;
  }
  // mid-flight chats with the pilot
  if (name === '💬 Where are we going?') {
    hideTeleportMenu();
    if (flight) {
      const miles = Math.round((flight.path.L - flight.s) * 0.000621 * 10) / 10;
      toast(`🧑‍✈️ "We're headed to ${airportName[flight.toId]} — about ${miles} miles to go!"`, 6500);
    }
    return;
  }
  if (name === '💬 How fast are we going?') {
    hideTeleportMenu();
    if (flight) {
      const mph = Math.round(flight.v * 2.237);
      const ft = Math.round(Math.max(0, flight.plane.position.y - heightAt(flight.plane.position.x, flight.plane.position.z)) * 3.28);
      toast(ft < 45
        ? `🧑‍✈️ "${mph} mph — wheels on the pavement!"`
        : `🧑‍✈️ "${mph} mph at about ${ft} feet. Smooth air today!"`, 6500);
    }
    return;
  }
  if (name === '🪂 PARACHUTE OUT!') {
    hideTeleportMenu();
    jumpWithParachute();
    return;
  }
  const hub = PUBLIC_AIRPORTS.find(h => h.name === name);
  if (hub) {
    hideTeleportMenu();
    const tf = bigAirportsFx.byId[hub.id].terminalFront;
    player.spawn(tf.x, tf.z);
    toast(`🌀 Teleported to ${hub.name}! Walk up to a jet at the gate and press E to ride along.`, 6500);
    return;
  }
  // Aircraft carrier lives on the open Gulf — drop onto the flight deck
  if (name === 'TCNM Aircraft Carrier' && shipsFx.carrier) {
    hideTeleportMenu();
    const p = shipsFx.worldPoint(shipsFx.carrier, { x: 0, y: 4.5, z: -20 });
    player.spawn(p.x, p.z);
    player.group.position.y = p.y + 0.1;
    toast('✈ Welcome aboard the TCNM Aircraft Carrier! Walk the flight deck · press E at the island to take the helm.', 7500);
    return;
  }
  if (name === 'Magic Park Magic Cruise' && shipsFx.disney) {
    hideTeleportMenu();
    // land on the NY cruise terminal, then walk the gangway aboard
    const port = newYorkFx.liberty && newYorkFx.liberty.cruisePort;
    if (port) player.spawn(port.x, port.z);
    else {
      const p = shipsFx.worldPoint(shipsFx.disney, shipsFx.disney.boardLocal);
      player.spawn(p.x, p.z);
      player.group.position.y = p.y + 0.1;
    }
    toast('🛳 Magic Park Cruise Port! Walk the yellow gangway onto the ship · Press E on deck to take the helm!', 8000);
    return;
  }
  if (name === 'Shadow Key' || name === 'Spy Agency HQ') {
    hideTeleportMenu();
    const c = spyFx.center;
    // land on the island pad by the HQ doors (not in the water)
    player.spawn(c.x + 8, c.z + 22);
    // mark discovered so the place sticks in your list
    try {
      discovered.add('place:Shadow Key');
      localStorage.setItem('tcnm_discovered', JSON.stringify([...discovered]));
    } catch (e) { /* ignore */ }
    toast('🕵 Welcome to Shadow Key! Walk up to an agent in a dark suit and press E for a secret mission.', 8000);
    return;
  }
  if (name === 'USGP Special') {
    hideTeleportMenu();
    boardUsgp();
    return;
  }
  if (name === 'Volt Motors Roadster') {
    hideTeleportMenu();
    warmTerrain(1372, 408);
    player.spawn(1372, 408);
    toast('🚀 Volt Motors Roadster is the red convertible. Press E to drive, F to fly. Aim at the ramp and go fast for a kickflip.', 8000);
    return;
  }
  if (name === 'Cybertruck') {
    hideTeleportMenu();
    warmTerrain(1410, 378);
    player.spawn(1410, 378);
    toast('🛻 The Cybertruck is the stainless truck. Walk up and press E to drive.', 6000);
    return;
  }
  const vaultTp = connectors.vaults.find((v) => v.menu === name);
  if (vaultTp) {
    hideTeleportMenu();
    warmTerrain(vaultTp.portal.x, vaultTp.portal.z);
    player.spawn(vaultTp.portal.x + 14, vaultTp.portal.z + 14);
    toast(vaultTp.hint, 8000);
    return;
  }
  if (name === 'Crystal Mine') {
    hideTeleportMenu();
    warmTerrain(arkansasFx.spawn.x, arkansasFx.spawn.z);
    player.spawn(arkansasFx.spawn.x, arkansasFx.spawn.z);
    toast('⛏ Crystal Mine. Ride the elevator down, then walk the hall to the tracks.', 7500);
    return;
  }
  if (name === 'Big Mine') {
    hideTeleportMenu();
    warmTerrain(-1040, -588);
    player.spawn(-1038, -588);
    toast('⛏ Big Mine. Walk through the timber door. Keep going down to the Deep Vault.', 7000);
    return;
  }
  if (name === 'Wyoming') {
    hideTeleportMenu();
    warmTerrain(6460, 3720);
    player.spawn(6448, 3725);
    toast('🏔 Wyoming. Climb Devils Tower. The geyser blows every few seconds. A steam train loops the state.', 7500);
    return;
  }
  if (alaskaTeleport(name)) { hideTeleportMenu(); return; }
  if (cruiseFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (homeDepotFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (freightYardsFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (freightTrainsFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (cargoDockFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (cargoAirFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (deliveryCentersFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (acelaHallFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (supplyFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }
  if (churchFx.teleport(name, (x, z) => { warmTerrain(x, z); player.spawn(x, z); })) { hideTeleportMenu(); return; }      // Alaska is built the first time you go (alaska-boot.js)
  if (name === 'Montana') {
    hideTeleportMenu();
    warmTerrain(7608, 4124);
    player.spawn(7608, 4124);
    toast('🏔 Billings, Montana. Walk into the hotel and the mercantile. A steam train stops at the depot.', 7000);
    return;
  }
  if (name === '🏁 TX Speedway Turn 15 Paddock' && cotaFx.paddock3) {
    const sp = cotaFx.paddock3.spot;
    hideTeleportMenu(); warmTerrain(sp.x, sp.z); player.spawn(sp.x, sp.z);
    toast('🏁 The Turn 15 Paddock: the Silver Arrow, the trophy, the cinema, the play zone and the rooftop deck. Paddock pass, Bono or the All-Lounge Pass opens the doors.', 8000);
    return;
  }
  if (name === '🏔️ TX Speedway Blue Pink Racing Hospitality Suite' && cotaFx.alpineSuite) {
    const sp = cotaFx.alpineSuite.spot;
    hideTeleportMenu(); warmTerrain(sp.x, sp.z); player.spawn(sp.x, sp.z);
    toast('🏔️ The Blue Pink Racing Hospitality Suite: the display car, the Peaks livery car, the Blue Pink Racing store and the view of Turns 19 and 20. Entry: the Blue Pink Racing app and a 300-coin suite pass (Bono or the All-Lounge Pass opens it too).', 9000);
    return;
  }
  if (name === '🐎 TX Speedway Rosso Racing Cool-Down Room' && cotaFx.ferrariRoom) {
    const sp = cotaFx.ferrariRoom.spot;
    hideTeleportMenu(); warmTerrain(sp.x, sp.z); player.spawn(sp.x, sp.z);
    toast('🐎 The fast horse and the Rosso Racing Cool-Down Room. Entry: your Rosso Racing Lounge dinner reservation, or 30 coins at the door.', 8000);
    return;
  }
  if (name === '💳 TX Speedway Green Card Racing Club & Junior Bull Fan Zone' && cotaFx.sponsor) {
    hideTeleportMenu();
    warmTerrain(cotaFx.sponsor.spot.x, cotaFx.sponsor.spot.z);
    player.spawn(cotaFx.sponsor.spot.x, cotaFx.sponsor.spot.z);
    toast('💳 Behind the Turn 15 grandstand: the Green Card Racing Club and the Junior Bull Fan Zone. Entry: 500 coins spent or the promo code.', 8000);
    return;
  }
  if (name === 'Texas Speedway') {
    hideTeleportMenu();
    warmTerrain(cotaFx.spawn.x, cotaFx.spawn.z);
    player.spawn(cotaFx.spawn.x, cotaFx.spawn.z);
    toast('🏎 Texas Speedway. Walk the paddock and press E to talk to a driver. The red track on the map is the lap.', 8000);
    return;
  }
  if (name === 'Las Vegas Grand Prix') {
    hideTeleportMenu();
    warmTerrain(vegasFx.gate.x, vegasFx.gate.z);
    player.spawn(vegasFx.gate.x, vegasFx.gate.z);
    toast('🏎 Las Vegas Grand Prix. Press E to watch the cars race.', 7000);
    return;
  }
  {
    const y = specialYards.find((yy) => yy.name === name);
    if (y) {
      hideTeleportMenu();
      // beside the office, looking down the tracks
      const edge = y.tracks.reduce((a, t) => (t.off > a.off ? t : a), y.tracks[0]);
      edge.table.posAt(edge.lo + 30, _v1);
      edge.table.tanAt(edge.lo + 30, _v2);
      const lx = _v2.z, lz = -_v2.x, ll = Math.hypot(lx, lz) || 1;
      const px = _v1.x + (lx / ll) * 7, pz = _v1.z + (lz / ll) * 7;
      warmTerrain(px, pz);
      player.spawn(px, pz);
      toast(`${y.name}. Press N for train control: send trains here to rest, or wake them up.`, 7000);
      return;
    }
  }
  if (name === 'Bakery Shop') {
    hideTeleportMenu();
    warmTerrain(brassShop.x, brassShop.z);
    player.spawn(brassShop.x + 6, brassShop.z + 4);
    toast('🍞 Bakery shop. The train on the siding is the one you can unlock. Press E. Keys come from freight jobs.', 8000);
    return;
  }
  if (name === 'Cookie Factory') {
    hideTeleportMenu();
    const p = cookieFx.places[0];
    warmTerrain(p.x, p.z);
    player.spawn(p.x, p.z + 10);
    toast('🍪 Cookie Factory. Walk inside, or press E at the window for a warm cookie.', 6000);
    return;
  }
  if (name === 'New York City' || name === '🗽 New York City') {
    hideTeleportMenu();
    const sp = newYorkFx.spawn;
    player.spawn(sp.x, sp.z);
    toast('🗽 Welcome to New York! Drive yellow cabs · ride the subway · spawn trains on the yellow pad!', 8000);
    return;
  }
  // New York landmark teleports (G menu)
  {
    const lm = (newYorkFx.landmarks || []).find((L) => name === `${L.emoji} ${L.name}` || name === L.name);
    if (lm) {
      hideTeleportMenu();
      const p = lm.photo || lm;
      player.spawn(p.x, p.z);
      toast(`${lm.emoji} ${lm.name} — look around! Photo spot ready.`, 6000);
      return;
    }
  }
  if (name === 'Austin National Passenger') {
    hideTeleportMenu();
    player.spawn(amtrakFx.spawn.x, amtrakFx.spawn.z);
    toast('🚂 Austin National Passenger — walk up to the train or waiting room and press E for New York!', 7000);
    return;
  }
  if (name === 'Austin–Bergstrom (NY flights)') {
    hideTeleportMenu();
    const info = bigAirportsFx.byId.hub_austin;
    player.spawn(info.terminalFront.x, info.terminalFront.z);
    toast('✈ Austin–Bergstrom — clear SECURITY, then board the jet posted to NEW YORK!', 7000);
    return;
  }
  const st = stations.find(s => s.name === name)
    || trailheadSpots.find(t => t.name === name)
    || discoverSpots.find(p => p.name === name && (p.always || discovered.has(p.key)));
  if (!st) return;
  hideTeleportMenu();
  warmTerrain(st.x, st.z);
  player.spawn(st.x + 3, st.z + 7);
  toast(`🌀 Teleported to ${st.name}!`);
};
initTeleportMenu(teleportPick);

// 📱 for the phone's Maps app (phonemaps.js): where each G-list place is on the map, as far as main.js knows it.
// Places with no spot here (Alaska, friends, the far-off specials) are still listed in the app, just not pinned.
function teleportCoords() {
  const out = new Map();
  const put = (name, p) => { if (name && p && Number.isFinite(p.x) && Number.isFinite(p.z) && !out.has(name)) out.set(name, { x: p.x, z: p.z }); };
  const tryPut = (name, f) => { try { put(name, f()); } catch (e) { /* not built */ } };
  for (const st of stations) put(st.name, st);
  for (const t of trailheadSpots) put(t.name, t);
  for (const p of discoverSpots) put(p.name, p);
  for (const h of PUBLIC_AIRPORTS) put(h.name, h);
  for (const L of newYorkFx.landmarks || []) put(`${L.emoji} ${L.name}`, L.photo || L);
  tryPut('Durango Town', () => dsFx.townSpawn());
  tryPut('Silverton Town', () => dsFx.towns.silvertonSpawn);
  tryPut('🏔 Jack\'s Sky Mansion', () => mansionFx.mansionSpawn);
  tryPut('🏡 Jack\'s Mansion', () => jackMansionFx.door);
  tryPut('🗄️ Jack\'s Collection Mansion', () => collectionMansionFx.door);
  tryPut('✈ Jack\'s Airfield', () => jackSubwayFx.stations[1].out);
  tryPut('✈ Jack\'s Airport', () => JACKS_AIRPORT_AT);
  tryPut('🚁 The Helicopter', () => heli.group.position);
  tryPut('Bakery Shop', () => brassShop);
  tryPut('Cookie Factory', () => cookieFx.places[0]);
  tryPut('New York City', () => newYorkFx.spawn);
  tryPut('Austin National Passenger', () => amtrakFx.spawn);
  tryPut('Austin–Bergstrom (NY flights)', () => bigAirportsFx.byId.hub_austin.terminalFront);
  tryPut('Texas Speedway', () => cotaFx.spawn);
  tryPut('🏁 TX Speedway GT3 & Le Mans Paddock', () => cotaFx.support.spot);
  tryPut('🔋 TX Speedway Turn 15 Fan Village', () => cotaFx.turn15.spot);
  tryPut('🏎️ TX Speedway Hot Wheels × F1 Fan Fest', () => cotaFx.turn15.fest.spot);
  tryPut('🐎 TX Speedway Rosso Racing Cool-Down Room', () => cotaFx.ferrariRoom.spot);
  tryPut('🏔️ TX Speedway Blue Pink Racing Hospitality Suite', () => cotaFx.alpineSuite.spot);
  tryPut('🏁 TX Speedway Turn 15 Paddock', () => cotaFx.paddock3.spot);
  tryPut('🏆 TX Speedway Le Mans Fan Village', () => cotaFx.support.village.spot);
  tryPut('💳 TX Speedway Green Card Racing Club & Junior Bull Fan Zone', () => cotaFx.sponsor.spot);
  tryPut('Crystal Mine', () => arkansasFx.spawn);
  tryPut('Volt Motors Roadster', () => ({ x: 1372, z: 408 }));
  tryPut('Cybertruck', () => ({ x: 1410, z: 378 }));
  tryPut('Big Mine', () => ({ x: -1038, z: -588 }));
  tryPut('Wyoming', () => ({ x: 6448, z: 3725 }));
  tryPut('Montana', () => ({ x: 7608, z: 4124 }));
  tryPut('Las Vegas Grand Prix', () => vegasFx.gate);
  for (const v of connectors.vaults || []) tryPut(v.menu, () => v.portal);
  return out;
}
// 📱 for the phone's Train times app (phonetrains.js): the next stops of every train on the arrivals sheet, the
// Durango & Silverton dispatcher's trains, and Alaska's departures (once Alaska is built)
function trainTimes() {
  // (unlike the S board this also lists the trains that are always running, the ones with stations ahead)
  const main = [];
  for (const e of trains) {
    if (e.secret || e.mpRemote || !e.train || !e.train.track) continue;
    if (!e.permanent && !e.onSheet && Math.abs(e.train.v) > 0.8) e.onSheet = true;
    if (!e.permanent && !e.onSheet) continue;
    let stops = [];
    try { stops = arrivalStops(e); } catch (err) { stops = []; }
    if (e.permanent && !stops.length) continue;
    main.push({ name: (e.def && e.def.name) || 'Train', color: (e.def && e.def.color) || '#f2c12e', stops, mine: !e.permanent });
  }
  main.sort((a, b) => (b.mine - a.mine) || a.name.localeCompare(b.name));
  let ds = null;
  try { if (dsFx) { const r = dsFx.rows(); ds = { phase: r.phase, day: r.day, trains: r.trains.map((t) => ({ name: t.name, text: t.text })) }; } } catch (err) { ds = null; }
  let alaska = [];
  try { alaska = alaskaTimetable(3600); } catch (err) { alaska = []; }
  return { clock: formatGameTime(weatherFx.state.timeOfDay), main, ds, alaska, alaskaBuilt: !!(alaskaFx && alaskaFx.fx) };
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
canvas.addEventListener('click', (e) => {
  if (spawnMenuOpen() || teleportMenuOpen() || mode !== 'walk') return;
  if (rig.locked) ndc.set(0, 0);
  else ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const meshes = [];
  for (const p of pads) meshes.push(...p.clickables);
  for (const en of trains) if (en.delBtn && !en.permanent) meshes.push(en.delBtn);
  const hits = raycaster.intersectObjects(meshes, false);
  if (hits.length) {
    const obj = hits[0].object;
    player.worldPos(_pw);
    // standing on a yellow circle: that click spawns. It never deletes the train already there.
    const onPad = pads.find((p) => Math.hypot(p.x - _pw.x, p.z - _pw.z) < 6);
    if (onPad) { openPadMenu(onPad); return; }
    if (obj.userData.entry) {
      // the tiny ✕ on the back of a train — only if you walked up to it
      obj.getWorldPosition(_v1);
      if (Math.hypot(_v1.x - _pw.x, _v1.z - _pw.z) < 12) removeTrain(obj.userData.entry);
      return;
    }
    const pad = pads.find(p => p.clickables.includes(obj));
    if (pad && Math.hypot(pad.x - _pw.x, pad.z - _pw.z) < 90) openPadMenu(pad);
  }
});

// --- interactions ----------------------------------------------------------------
let nearestAction = null;
const _pw = new THREE.Vector3();
let miningHold = false; // set true when player taps mine action; cleared when E up

function scanInteractions() {
  nearestAction = null;
  if (mode !== 'walk' || spawnMenuOpen() || teleportMenuOpen() || storeMenuOpen() || characterMenuOpen() || trainPaintMenuOpen()) return;
  player.worldPos(_pw);
  let bestD = 6.5;
  {                                                        // 📸 a photo hunt spot (35 m round it; anything you stand right at wins)
    const shot = missionBoard.scan(_pw.x, _pw.z, 99);
    if (shot) nearestAction = { label: shot.label, go: shot.go };
  }
  {
    const g = vegasFx.gate;
    const d = Math.hypot(g.x - _pw.x, g.z - _pw.z);
    if (d < 7 && d < bestD) {
      bestD = d;
      nearestAction = { label: '🏎 Press E — watch the Las Vegas Grand Prix', go: startVegasWatch };
    }
  }
  if (Math.hypot(cotaFx.shop.x - _pw.x, cotaFx.shop.z - _pw.z) < 6 && 6 < bestD + 6) {
    bestD = Math.min(bestD, Math.hypot(cotaFx.shop.x - _pw.x, cotaFx.shop.z - _pw.z));
    nearestAction = look.lightsOut
      ? { label: '👕 Press E — take off the Lights Out shirt', go: () => { look.lightsOut = false; setLightsOutShirt(false); player.applyLook({ shirt: look.shirtBefore ?? DEFAULT_LOOK.shirt }); look.shirt = look.shirtBefore ?? DEFAULT_LOOK.shirt; saveLook(); toast('👕 Back in your own shirt.'); } }
      : { label: '👕 Press E — get the "It\'s lights out and away we go" shirt', go: () => { look.shirtBefore = look.shirt; look.shirt = 0x15161a; look.lightsOut = true; player.applyLook(look); setLightsOutShirt(true); saveLook(); toast("👕 Here's your shirt: IT'S LIGHTS OUT AND AWAY WE GO!", 5000); if (badgesFx) badgesFx.earn('shirt'); } };
  }
  { const d = mtnRoadFx.near(_pw.x, _pw.z);
    if (d != null && d < 7 && d < bestD) { bestD = d; nearestAction = { label: `🚌 Press E — take the electric bus to ${mtnRoadFx.next}`, go: () => { boardRide(mtnRoadFx.ride); mtnRoadFx.leaveSoon(5); } }; } }
  for (const sh of [{ ...houstonFx.city.shop, team: 'T Racing' }, { ...austinFanFx.shop, team: 'racing team' }]) {      // team shops: race helmet and suit
    const d = Math.hypot(sh.x - _pw.x, sh.z - _pw.z);
    if (d < 6 && d < bestD) {
      bestD = d;
      nearestAction = look.tKit === sh.team
        ? { label: `🏁 Press E — change out of the ${sh.team} helmet and suit`, go: () => { const b = look.kitBefore || {}; Object.assign(look, { shirt: b.shirt ?? DEFAULT_LOOK.shirt, pants: b.pants ?? DEFAULT_LOOK.pants, hatStyle: b.hatStyle ?? DEFAULT_LOOK.hatStyle, hatColor: b.hatColor ?? DEFAULT_LOOK.hatColor, tKit: false }); player.applyLook(look); saveLook(); toast('🏁 Back in your own clothes.'); } }
        : { label: `🏁 Press E — get the ${sh.team} helmet and race suit`, go: () => { if (!look.tKit) look.kitBefore = { shirt: look.shirt, pants: look.pants, hatStyle: look.hatStyle, hatColor: look.hatColor }; Object.assign(look, { shirt: sh.suit, pants: sh.suit, hatStyle: 'racing', hatColor: sh.trim, tKit: sh.team }); player.applyLook(look); saveLook(); toast(`🏁 You are in the ${sh.team} helmet and race suit!`, 5000); } };
    }
  }
  { const dd = Math.hypot(lamyFx.door.x - _pw.x, lamyFx.door.z - _pw.z); if (dd < 7 && dd < bestD) { bestD = dd; nearestAction = { label: '🛏 Press E — sleep in the Lamy rail car', go: () => { boardRide(lamyFx.ride); toast('🛏 Good night from Lamy, New Mexico. Press E to get up.', 5000); } }; } }
  { const w = houstonFx.city.standing; if (w) { const d = Math.hypot(w.x - _pw.x, w.z - _pw.z); if (d < 10 && d < bestD) { bestD = d; nearestAction = { label: `🚋 Press E — ride the red tram (next stop: ${w.next})`, go: () => { boardRide(houstonFx.city.ride); toast('🚋 The tram goes round downtown Houston. Press E to get off.', 5000); } }; } } }
  { const r = driverRidesFx.nearAction(_pw.x, _pw.z); if (r && r.d < bestD) { bestD = r.d; nearestAction = { label: r.label, go: r.go }; } }
  { const w = taxiFx.waitingAt; if (w) { const d = Math.hypot(w.x - _pw.x, w.z - _pw.z); if (d < 7 && d < bestD) { bestD = d; nearestAction = { label: '🚕 Press E — get in the Cybercab', go: () => { boardRide(taxiFx.ride); taxiDropoff(); } }; } } }
  for (const d of cotaFx.drivers) {
    const dist = Math.hypot(d.x - _pw.x, d.z - _pw.z);
    if (dist < 5.5 && dist < bestD) {
      bestD = dist;
      nearestAction = {
        label: `🎤 Press E — talk to ${d.name} · ${d.team}`,
        go: () => {
          toast(`${d.name}: ${d.lines[d.i % d.lines.length]}`, 6500);
          d.i = (d.i + 1) % d.lines.length;
        },
      };
    }
  }

  // airport security: walking through a checkpoint clears you to board; you stay
  // cleared until you board a flight or wander far from the terminal.
  {
    let nearSec = false, anyHubNear = false, secHub = null;
    for (const id of HUB_IDS) {
      const s = bigAirportsFx.byId[id].security;
      const d = Math.hypot(s.x - _pw.x, s.z - _pw.z);
      if (d < hubReach(bigAirportsFx.byId[id])) anyHubNear = true;
      if (d < 30) for (const l of bigAirportsFx.byId[id].lanes) if (Math.hypot(l.x - _pw.x, l.z - _pw.z) < 1.5) { nearSec = true; secHub = id; }
    }
    // New York International — simple security zone near the terminal
    {
      const s = newYorkFx.airport.security;
      const d = Math.hypot(s.x - _pw.x, s.z - _pw.z);
      if (d < 120) anyHubNear = true;
      if (d < 5) { nearSec = true; secHub = 'ny'; }
    }
    if (nearSec && !lastNearSecurity && !screened && suitcase.state === 'carry' && secHub !== 'ny') {   // (New York has no bag drop: the bag is taken at the aeroplane)
      toast('🛂 "You can\'t take that big suitcase through here. Hand it in at BAG DROP first (the check-in desks)."', 6500);
    } else if (nearSec && !lastNearSecurity && !screened) {
      const k = ticketsFx.from(secHub)[0];
      if (!k) toast('🛂 "Boarding pass, please." You have no ticket from here. Buy one at the check-in desks or on your phone (📱 Phone) first.', 6500);
      else {
        screened = true;
        toast(`🛂 You show your phone: ${k.no} to ${k.to}. *beep* CLEARED! ✓ Gate ${k.gate} is ${ticketWay(k)}.`, 7000);
      }
    }
    lastNearSecurity = nearSec;
    if (!anyHubNear) screened = false;   // left the airport — re-screen on your next visit
  }

  // your private helicopter — walk up and hop in to fly
  {
    const hp = heli.group.position;
    const d = Math.hypot(hp.x - _pw.x, hp.z - _pw.z);
    if (d < 9 && d < bestD) {
      bestD = d;
      nearestAction = { label: '🚁 Press E — fly the helicopter!', go: () => boardHeli() };
    }
  }

  // Cape Texas rocket → ride to the orbital space station
  {
    const pad = spaceFx.pad;
    const st = spaceFx.station;
    if (spaceFx.canBoardPad()) {
      const d = Math.hypot(pad.x - _pw.x, pad.z - _pw.z);
      if (d < 14 && d < bestD) {
        bestD = d;
        nearestAction = {
          label: '🚀 Press E — board the rocket to the space station!',
          go: () => boardRocket('pad'),
        };
      }
    }
    if (spaceFx.canBoardStation()) {
      // near the docking collar on the station deck
      const d = Math.hypot((st.x - 20) - _pw.x, st.z - _pw.z);
      // also require being up high (on the station, not on the ground far below)
      if (d < 16 && _pw.y > st.y - 8 && d < bestD) {
        bestD = d;
        nearestAction = {
          label: '🚀 Press E — board the rocket back to Earth!',
          go: () => boardRocket('station'),
        };
      }
    }
  }

  // ⛳ Maroon Creek Club: walk up to the starter's podium to tee off
  {
    const s = golfFx.starter;
    const d = Math.hypot(s.x - _pw.x, s.z - _pw.z);
    if (d < 8 && d < bestD) {
      bestD = d;
      nearestAction = { label: '⛳ Press E — play a round of golf at Maroon Creek!', go: () => golfGame.start() };
    }
  }

  // 🏁 TX Speedway Karting (TX Speedway Park, behind the main grandstand): the desk in front of the pit building
  {
    const s = cotaFx.park.kartDesk, d = Math.hypot(s.x - _pw.x, s.z - _pw.z);
    if (d < 3.2 && d < bestD) { bestD = d; nearestAction = { label: '🏎 Press E — drive a kart at TX Speedway Karting (R in the kart for a race)', go: () => { kartGame = cotaKartGame; kartGame.start(); } }; }
  }
  // 🏁 New Braunfels Speedway: walk up to the reception desk to grab a kart
  {
    const s = kartFx.starter;
    const d = Math.hypot(s.x - _pw.x, s.z - _pw.z);
    if (d < 8 && d < bestD) {
      bestD = d;
      nearestAction = { label: '🏁 Press E — drive a go-kart at New Braunfels Speedway!', go: () => { kartGame = nbKartGame; kartGame.start(); } };
    }
  }

  // 🚡 Jack's Aspen Lodge gondola — ride up (or back down) when it's docked
  {
    const gd = aspenMansionFx.gondola;
    if (gd.dockedBase) {
      const d = Math.hypot(gd.baseStand.x - _pw.x, gd.baseStand.z - _pw.z);
      if (d < 6 && d < bestD) { bestD = d; nearestAction = { label: "🚡 Press E — ride the gondola up to Jack's Aspen Lodge!", go: () => boardRide(gd) }; }
    }
    if (gd.dockedTop) {
      const d = Math.hypot(gd.topStand.x - _pw.x, gd.topStand.z - _pw.z);
      if (d < 6 && d < bestD) { bestD = d; nearestAction = { label: '🚡 Press E — ride the gondola down to town', go: () => boardRide(gd) }; }
    }
  }
  // 🛏 the cozy lodge bed — get in for a rest
  {
    const b = aspenMansionFx.bed;
    const d = Math.hypot(b.point.x - _pw.x, b.point.z - _pw.z);
    if (d < 4.5 && d < bestD) { bestD = d; nearestAction = { label: '🛏 Press E — get in bed', go: () => boardRide(b) }; }
  }
  // 🗄️ a display room: the unpack stand, or the thing on the shelf in front of you
  { const da = displayFx.action(_pw.x, _pw.y, _pw.z); if (da && da.d < bestD) { bestD = da.d; nearestAction = { label: da.label, go: da.go }; } }
  { const ca = cruiseFx.action(_pw.x, _pw.y, _pw.z); if (ca && ca.d < bestD) { bestD = ca.d; nearestAction = { label: ca.label, go: ca.go }; } }
  { const ga = gingerFx.action(_pw.x, _pw.y, _pw.z); if (ga && ga.d < bestD) { bestD = ga.d; nearestAction = { label: ga.label, go: ga.go }; } }
  // 🚇 the Jack Line: ride the private subway between the mansion and Jack's airfield
  if (jackSubwayFx && !jackSubwayFx.moving) {
    jackSubwayFx.stations.forEach((st, k) => {
      const d = Math.hypot(st.x - _pw.x, st.z - _pw.z);
      if (d < 7 && d < bestD) {
        bestD = d;
        nearestAction = jackSubwayFx.at === k
          ? { label: k ? "🚇 Press E — ride the Jack Line to the Mansion" : "🚇 Press E — ride the Jack Line to Jack's airfield", go: () => { boardRide(jackSubwayFx.ride); jackSubwayFx.go(k ? 0 : 1, 2); } }
          : { label: '🚇 Press E — call the subway car', go: () => { jackSubwayFx.go(k, 0.5); toast('🚇 The car is on its way.', 3000); } };
      }
    });
  }
  // 🚐 Jack's red driverless minivan: ride it from where it stands, or call it to the road beside you
  {
    const d = jackRoadFx.near(_pw.x, _pw.z);
    if (d != null && d < 8 && d < bestD) { bestD = d; nearestAction = { label: '🚐 Press E — ride the red minivan', go: () => { boardRide(jackRoadFx.ride); jackRoadFx.leaveSoon(3); } }; }
    else { const r = jackRoadFx.roadNear(_pw.x, _pw.z); if (r && !jackRoadFx.info().called && (d == null || d > 30) && r.d + 9 < bestD) { bestD = r.d + 9; nearestAction = { label: '🚐 Press E — call the red minivan to you', go: () => { jackRoadFx.call(_pw.x, _pw.z); toast('🚐 The red minivan is on its way to you.', 3500); } }; } }
  }
  // 🚂 the little railway at Jack's Mansion: step onto whichever train is beside you
  {
    const nr = jackRailFx.near(_pw.x, _pw.z);
    if (nr && nr.d < bestD) { bestD = nr.d; nearestAction = { label: `🚂 Press E — ride the ${nr.train.name}` + (nr.train.manual ? ' (you drive it)' : ''), go: () => boardRide(nr.train.ride) }; }
  }
  // 🟡 the arcade machine in Jack's Mansion game room
  {
    const p = jackMansionFx.arcadePoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 3 && d < bestD) { bestD = d; nearestAction = { label: '🟡 Press E — play PAC-MAN!', go: () => aspenArcade.open() }; }
  }
  // 🟡 the lodge Pac-Man cabinet — play a game!
  {
    const p = aspenMansionFx.arcadePoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 4 && d < bestD) { bestD = d; nearestAction = { label: '🟡 Press E — play PAC-MAN!', go: () => aspenArcade.open() }; }
  }
  // 🎳 the lodge bowling lanes — bowl a game!
  {
    const p = aspenMansionFx.bowlingPoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 5 && d < bestD) { bestD = d; nearestAction = { label: '🎳 Press E — bowl a game!', go: () => aspenBowling.open() }; }
  }

  // 🟡 Jack's Game Hideout — Pac-Man cabinet
  {
    const p = gameHideoutFx.pacmanPoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 4 && d < bestD) { bestD = d; nearestAction = { label: '🟡 Press E — play PAC-MAN!', go: () => hideoutPacman.open() }; }
  }
  // 🧱 Jack's Game Hideout — Tetris cabinet
  {
    const p = gameHideoutFx.tetrisPoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 4 && d < bestD) { bestD = d; nearestAction = { label: '🧱 Press E — play TETRIS!', go: () => hideoutTetris.open() }; }
  }
  // 🐦 Jack's Game Hideout — Flappy Bird cabinet
  {
    const p = gameHideoutFx.flappyPoint;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < 4 && d < bestD) { bestD = d; nearestAction = { label: '🐦 Press E — play FLAPPY BIRD!', go: () => hideoutFlappy.open() }; }
  }

  // ⛏ mine ore blocks (need pickaxe or diamond pick equipped)
  if (mode === 'walk' && (heldItemId === 'pickaxe' || heldItemId === 'diamond_pick')) {
    const node = miningFx.nearestNode(_pw.x, _pw.z, 4.5);
    if (node) {
      const d = Math.hypot(node.x - _pw.x, node.z - _pw.z);
      if (d < bestD) {
        bestD = d;
        const pct = Math.round(miningFx.getMineProgress(node) * 100);
        nearestAction = {
          label: pct > 0
            ? `⛏ Mining ${node.type.id}… ${pct}%`
            : `⛏ Press E — mine ${node.type.id} ore!`,
          go: () => { /* hold handled in frame via keys */ miningHold = true; },
        };
      }
    }
  }

  // 🕵 ULTRA secret subway door (Capitol platform) — needs Official Spy Badge
  {
    const door = secretMetroFx.nearestDoor(_pw.x, _pw.z, 4.5);
    if (door && door.d < bestD) {
      bestD = door.d;
      if (hasSpyBadge()) {
        nearestAction = {
          label: heldItemId === 'spy_badge'
            ? '🕵 Press E — scan badge & enter SHADOW VAULT'
            : '🕵 Press E — open secret door (badge ready)',
          go: () => enterSecretMetro(),
        };
      } else {
        nearestAction = {
          label: '🔒 Secret door — Spy Badge required',
          go: () => {
            secretMetroFx.tryOpen(false);
            toast(
              '🔒 ACCESS DENIED. Get the Official Spy Badge by finishing a mission on Shadow Key island.',
              7000,
            );
          },
        };
      }
    }
  }
  // 🕵 exit elevator from Shadow Vault back to public subway door
  {
    const ex = secretMetroFx.nearestExit(_pw.x, _pw.z, 4.5);
    if (ex && ex.d < bestD) {
      bestD = ex.d;
      nearestAction = {
        label: '🚪 Press E — return to the East End subway',
        go: () => exitSecretMetro(),
      };
    }
  }

  // 🕵 whatever the CURRENT part of the operation wants you to walk up to:
  // the package (1), the cipher van (3) or the dead-drop pad (4)
  {
    const st = spyStage();
    if (st && (st.type === 'intel' || st.type === 'decode' || st.type === 'courier')) {
      const dObj = spyFx.objectiveDist(_pw.x, _pw.z);
      const r = spyFx.focusRadius();
      if (dObj != null && dObj < r && dObj < bestD) {
        bestD = dObj;
        if (st.type === 'intel') {
          nearestAction = {
            label: `🕵 Press E — grab the ${activeSpy.obj.emoji} ${activeSpy.obj.name}!`,
            go: () => { if (!tryPickupSpyObject()) toast('Get closer to the glowing package!'); },
          };
        } else if (st.type === 'decode') {
          nearestAction = {
            label: '🔐 Press E — use the cipher keypad',
            go: () => openCipherKeypad(),
          };
        } else {
          nearestAction = {
            label: `📦 Press E — plant the dead drop (${fmtClock(st.timeLeft || 0)} left)`,
            go: () => { if (!tryPlantDeadDrop()) toast('Stand on the drop pad!'); },
          };
        }
      }
    }
  }

  // 🕵 Secret Agent job: the mission board, the gadget pedestals, stolen devices at a mission site
  {
    const a = agentFx.nearestAction(_pw.x, _pw.z);
    if (a && a.d < bestD) { bestD = a.d; nearestAction = { label: a.label, go: a.go }; }
  }
  // 🕵 Shadow Key spy agents — take an operation, get a briefing, or hand it in
  {
    const agent = spyFx.nearestAgent(_pw.x, _pw.z, 7);
    if (agent) {
      const d = Math.hypot(agent.x - _pw.x, agent.z - _pw.z);
      if (d < bestD) {
        bestD = d;
        const st = spyStage();
        if (st && st.type === 'extract') {
          nearestAction = {
            label: `🕵 Press E — hand in ${activeSpy.code} (+${activeSpy.reward}🪙 and bonuses)`,
            go: () => tryDeliverSpyObject(),
          };
        } else if (st) {
          nearestAction = {
            label: `🕵 Press E — talk to your handler (${st.part})`,
            go: () => showTeleportMenu([
              { name: SPY_BRIEF_ITEM, state: `${st.part} — ${st.title}` },
              { name: SPY_ABORT_ITEM, state: 'lose all progress on this op' },
            ], { title: `🕵 ${activeSpy.code}` }),
          };
        } else {
          nearestAction = {
            label: '🕵 Press E — request a SECRET operation',
            go: () => {
              if (agentFx.active()) { toast('🕵 You are on a Secret Agent mission. Finish it, or quit it on the Gadget Lab board, first.', 6000); return; }
              const m = spyFx.offerMission(spyTier());
              if (!m) { toast('No missions right now.'); return; }
              setActiveSpy(m);
              spyFx.beginStage(m);
              refreshSpyBanner();
              const first = m.stages[0];
              toast(
                `🕵 ${m.code} — a ${m.stages.length}-PART OPERATION (rank ${spyRank}, ` +
                `${m.maxAlarms} alarms allowed).  ${first.part}: ${first.title} — ${first.hint}  ` +
                `Full payout +${m.reward}🪙`,
                14000,
              );
            },
          };
        }
      }
    }
  }

  // 🛳 / ⛵ harbor cruise ship & yacht — walk on, then take the helm
  {
    const ship = shipsFx.nearestBoard(_pw.x, _pw.z, 10);
    if (ship) {
      const p = shipsFx.worldPoint(ship, ship.boardLocal);
      const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
      // on-deck boarding wins even if a bit farther than other prompts
      const onShip = player.onTrainCar && player.onTrainCar.ship && player.onTrainCar === ship.car;
      if ((d < 10 || onShip) && d < bestD + (onShip ? 4 : 0)) {
        bestD = Math.min(bestD, d);
        nearestAction = {
          label: `${ship.emoji} Press E — take the helm of ${ship.name}!`,
          go: () => boardShip(ship),
        };
      }
    }
  }

  // 🛗 Crystal Mine elevator — down to the old station, or back up
  {
    const elev = arkansasFx.elevatorPrompt(_pw.x, player.group.position.y, _pw.z);
    if (elev && bestD > 1.5) {
      bestD = 1.5;
      nearestAction = elev;
    }
  }

  // 🍞 bakery train shop — the engine on the Bandera siding
  if (brassShop) {
    const d = Math.hypot(brassShop.x - _pw.x, brassShop.z - _pw.z);
    const limit = nearestAction ? bestD : 9;
    if (d < limit) {
      bestD = d;
      nearestAction = {
        label: '🍞 Press E — bakery shop. Look at the train on the siding',
        go: () => openKeyShop(),
      };
    }
  }

  // 🚗 drivable street cars: walk up to a parked car and hop in to drive
  let nearCarD = 12;
  for (const car of carsFx.cars) {
    const p = car.group.position;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d < nearCarD) nearCarD = d;
    if (d < 7.5 && d < bestD) {
      bestD = d;
      nearestAction = { label: `🚗 Press E — drive ${car.name}!`, go: () => carGame.start(car) };
    }
  }
  // no car close? if you're near a road, offer to summon one so driving is always available
  if (nearCarD > 10) {
    const road = carsFx.nearestRoad(_pw.x, _pw.z, 50);
    if (road && road.d < 40 && bestD > 8) {
      bestD = 8;
      nearestAction = {
        label: '🚗 Press E — grab a car and drive!',
        go: () => {
          player.worldPos(_pw);
          if (!carGame.summonAndStart(_pw.x, _pw.z)) {
            toast('🚗 Walk closer to a street, then press E again!', 4000);
          }
        },
      };
    }
  }

  // 🏗 Rio Verde Depot Site: walk up to the excavator or crane and climb in
  for (const machine of constructionFx.machines) {
    const d = Math.hypot(machine.x - _pw.x, machine.z - _pw.z);
    if (d < 8 && d < bestD) {
      bestD = d;
      const label = machine.kind === 'excavator'
        ? '🚜 Press E — operate the excavator!'
        : '🏗 Press E — operate the crawler crane!';
      nearestAction = { label, go: () => constructionGame.start(machine) };
    }
  }

  for (const pad of pads) {
    const d = Math.hypot(pad.x - _pw.x, pad.z - _pw.z);
    if (d < 3.2 && !pad.inside) { pad.inside = true; openPadMenu(pad); }
    if (d > 4.5) pad.inside = false;
    if (d < bestD) {
      bestD = d;
      nearestAction = { label: 'Press E — spawn a train', go: () => openPadMenu(pad) };
    }
  }

  // big airports: bag drop, baggage claim, and boarding through the gate door and jet bridge
  for (const id of HUB_IDS) {
    const A = bigAirportsFx.byId[id];
    if (Math.hypot(A.security.x - _pw.x, A.security.z - _pw.z) > hubReach(A)) continue;
    for (const b of A.bagdrops) {
      const d = Math.hypot(b.x - _pw.x, b.z - _pw.z);
      const myTk = ticketsFx.from(id)[0];
      if (d < 3 && d < bestD && !myTk && !(suitcase.state === 'checked' && suitcase.hub === id)) {
        // no ticket from here: the desk sells you one (the same timetable as the phone)
        bestD = d;
        nearestAction = { label: suitcase.state === 'carry' ? '🎫 Press E — TICKET DESK: buy a ticket, then hand in your suitcase' : '🎫 Press E — TICKET DESK: buy a ticket', go: () => { if (!window.__tcnm_openFlights || !window.__tcnm_openFlights({ desk: id })) toast('🎫 "Our computer is starting up. Try again in a moment, or use your phone (📱 Phone)."', 5000); } };
      } else if (d < 3 && d < bestD && suitcase.state !== 'carry' && !(suitcase.state === 'checked' && suitcase.hub === id)) {
        // a ticket and no bag to check: the agent checks you in and points the way
        bestD = d;
        nearestAction = { label: `🎫 Press E — CHECK-IN: show ${myTk.no} to ${myTk.to}`, go: () => toast(`🎫 "You are checked in for ${myTk.no} to ${myTk.to}. No bags to check? Go through SECURITY: gate ${myTk.gate}, boarding ${ticketsFx.at(ticketsFx.boardsAbs(myTk))}."`, 8000) };
      } else if (d < 3 && d < bestD && (suitcase.state === 'carry' || (suitcase.state === 'checked' && suitcase.hub === id))) {
        bestD = d;
        nearestAction = suitcase.state === 'carry'
          ? { label: `🧳 Press E — BAG DROP: show ${myTk.no} and hand in your suitcase`, go: () => { suitcase.state = 'checked'; suitcase.hub = id; saveSuitcase(); showSuitcase(); toast('🧳 "Thank you! Your suitcase is checked in. It will be on the baggage claim belt when you land." Now go through SECURITY.', 7500); } }
          : { label: '🧳 Press E — take your suitcase back', go: () => { suitcase.state = 'carry'; suitcase.hub = null; saveSuitcase(); showSuitcase(); toast('🧳 Here is your suitcase back.', 4000); } };
      }
    }
    if (suitcase.state === 'belt' && suitcase.hub === id) {
      const L = A.terminal.myBagLocal;
      if (L) {
        const [bx, bz] = A.toWorld(L.x, L.z);
        const d = Math.hypot(bx - _pw.x, bz - _pw.z);
        if (d < 4.5 && d < bestD) { bestD = d; nearestAction = { label: '🧳 Press E — grab your suitcase off the belt', go: () => { A.terminal.putMyBag(-1); unpackSuitcase(); } }; }
      }
    }
    for (const g of A.gateDoors) {
      const d = Math.hypot(g.x - _pw.x, g.z - _pw.z);
      if (d < 3.2 && d < bestD) {
        const atGate = airliners.filter((a) => a.phase === 'park' && a.atId === id && a.gateIdx === g.gate && a !== riddenAirliner);
        const f = atGate.find((a) => a.ticket) || atGate[0];        // (your ticket's aeroplane, if it is the one here)
        bestD = d;
        if (!f) {
          // your own flight's gate with its aeroplane not in yet: say so (it said "try another gate")
          const mine = ticketsFx.from(id).find((k) => k.gateIdx === g.gate);
          nearestAction = mine
            ? { label: `🎫 Gate ${mine.gate}: your ${mine.no} to ${mine.to} — the aeroplane is not in yet`, go: () => toast(`🎫 ${mine.no} to ${mine.to} ${ticketsFx.nowAbs() < ticketsFx.boardsAbs(mine) ? 'starts boarding ' + ticketsFx.at(ticketsFx.boardsAbs(mine)) : 'boards as soon as its aeroplane is in'}. This is the right gate: wait here.`, 6000) }
            : { label: `🚪 Gate ${g.label || g.gate + 1} — no plane here right now. Look at the DEPARTURES board.`, go: () => toast('✈ No plane at this gate yet. Try another gate.', 3500) };
        } else {
          const destCity = f.toId === 'ny' ? 'NEW YORK' : (bigAirportsFx.byId[f.toId] && bigAirportsFx.byId[f.toId].city) || '???';
          nearestAction = {
            label: suitcase.state === 'carry' ? `🧳 Gate ${g.label || g.gate + 1} — hand in your suitcase at BAG DROP first` : !screened ? `🛂 Gate ${g.label || g.gate + 1} — go through SECURITY first` : ticketsFx.forPlane(f).ok ? `✈ Gate ${g.label || g.gate + 1}: ${f.plane.userData.planeName} to ${destCity} is boarding — walk down the jet bridge (E: show your boarding pass)` : gateWaitLabel(f, g.label || g.gate + 1, destCity),
            go: () => { const no = noBoardingMsg(f); if (suitcase.state === 'carry') toast('🧳 Take your suitcase to BAG DROP at the check-in desks first.', 5000); else if (!screened) toast('🛂 Walk through SECURITY before you can board!', 5000); else if (no) toast(no, 7000); else { const bz = A.bridgeAt && A.bridgeAt(g.gate); if (bz && bz.docked) toast(`🎫 "Thank you, enjoy your flight!" Walk down the jet bridge to the aeroplane door and step in.`, 6000); else enterCabin(f); } },
          };
        }
      }
    }
  }

  // round the TX Speedway lap: the Observation Tower's lifts, and sitting down in a grandstand
  if (Math.hypot(cotaFx.center.x - _pw.x, cotaFx.center.z - _pw.z) < 2400) for (const a of cotaFx.trackAmenities(_pw.x, _pw.z, _pw.y)) {
    if (a.y != null && Math.abs(a.y - _pw.y) > 2.6) continue;
    const d = Math.hypot(a.x - _pw.x, a.z - _pw.z);
    if (d < a.r && d < bestD) { bestD = d; nearestAction = { label: a.label, go: () => a.use({ toast, boardRide, player, moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); } }) }; }
  }
  stockTagsFx.begin();
  // airport terminal shops (Brick Blocks store, vending, arcade, café) — private fields + hubs
  for (const a of [...(airportsFx.amenities || []), ...supplyFx.near(_pw.x, _pw.z), ...cargoDockFx.near(_pw.x, _pw.z), ...cargoAirFx.near(_pw.x, _pw.z), ...deliveryCentersFx.near(_pw.x, _pw.z), ...freightYardsFx.near(_pw.x, _pw.z), ...nightVansFx.near(_pw.x, _pw.z), ...homeDeliveryFx.near(_pw.x, _pw.z), ...(bigAirportsFx.amenities || []), ...lowerFx.flatMap((l) => l.amenities), ...(Math.hypot(cotaFx.spawn.x - _pw.x, cotaFx.spawn.z - _pw.z) < 1000 ? cotaFx.amenities : []), ...cotaFx.farAmenities(_pw.x, _pw.z), ...xmasFx.amenities, ...legolandFx.near(_pw.x, _pw.z), ...bigBoxFx.near(_pw.x, _pw.z), ...monsterStandFx.near(_pw.x, _pw.z), ...fourSeasonsFx.near(_pw.x, _pw.z), ...saFx.near(_pw.x, _pw.z), ...apartmentsFx.near(_pw.x, _pw.z), ...garageFx.near(_pw.x, _pw.z), ...churchFx.near(_pw.x, _pw.z), ...austinShopsFx.near(_pw.x, _pw.z), ...ferrariFx.near(_pw.x, _pw.z), ...mclarenFx.near(_pw.x, _pw.z), ...f1Fx.amenities(_pw.x, _pw.z), ...f1ShowFx.amenities(_pw.x, _pw.z), ...(cotaFx.monorail ? cotaFx.monorail.near(_pw.x, _pw.z) : []), ...paddockBusFx.near(_pw.x, _pw.z), ...acelaHallFx.near(_pw.x, _pw.z)]) {
    if (a.y != null && Math.abs(a.y - _pw.y) > 2.6) continue;      // (a thing on another floor of the building)
    const d = Math.hypot(a.x - _pw.x, a.z - _pw.z);
    if (a.kind === 'shopitem' && d < 15) stockTagsFx.see(a, _pw.y, d);      // a red tag over what is out of stock
    if (d < a.r && d < bestD) {
      bestD = d;
      nearestAction = {
        label: a.label,
        go: () => {
          if (a.use) {                                              // an amenity that does its own thing (the Skyway, lifts, shops)
            a.use({ toast, boardRide, player, addCoins, applePay: { charge: (...q) => (applePayFx ? applePayFx.charge(...q) : null) }, note: (k, n, i) => missionBoard.note(k, n, i), coins: () => coins, hasBadge: (id) => !!(badgesFx && badgesFx.earned(id)), unlockTrain: (id, name) => { if (unlocked.has(id)) { toast(`🎄 You already have the ${name}. It is in your trains.`, 4000); return; } unlocked.add(id); try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) { /* this visit only */ } refreshMenus(); toast(`🎁 The ${name} is yours! Find it in your trains.`, 6500); }, give: (id) => { if (addToBackpack(id, true) < 0) giveItem(id, false); }, owns: ownsItem, moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); },
              shop: { add: (item, def, where) => { shopWhere = where; shopping.add(item, def); }, checkout: (def, where) => { shopWhere = where; if (!applePayFx.checkout(def, shopping, ownedCards())) shopping.openCheckout(def, ownedCards()); } } });
          } else if (a.kind === 'racing team') {
            const id = !ownedShirts.has('sc16') && !suitcase.items.includes('sc16') ? 'sc16' : 'sc44';
            if (packShirt(id) === false) toast('🏁 You already have both racing team shirts, the 16 and the 44!', 4500);
          } else if (a.kind === 'souvenir') {
            if (packShirt('city:' + a.city) === false) toast(`🎁 You already have the ${a.city} shirt. Every big airport has its own!`, 4500);
          } else if (a.kind === 'f1') {
            toast('🏎 A real grand prix show car. Look, but do not touch!', 4000);
          } else if (a.kind === 'lego') {
            if (!unlocked.has('lego')) {
              unlocked.add('lego');
              try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) {}
              refreshMenus();
              toast('🧱 Welcome to Brick Toys! The brick train is unlocked in the spawn menu!', 7000);
            } else if (shopPrice(5) === 0 || coins >= 5) {
              addCoins(-shopPrice(5));
              toast(promoFree ? '🧱 You got a giant brick set! Free with the promo.' : '🧱 You bought a giant brick set! (−5🪙)', 5500);
            } else {
              toast('🧱 Brick Toys: train unlocked! Sets cost 5🪙. Or put the promo code in the Store promo box.', 5000);
            }
          } else if (a.kind === 'vending') {
            if (coins >= shopPrice(1)) {
              addCoins(-shopPrice(1));
              const snacks = ['soda 🥤', 'chips 🥔', 'candy bar 🍫', 'trail mix 🥜', 'juice box 🧃'];
              toast(promoFree ? `🥤 Clunk! You got ${snacks[Math.floor(Math.random() * snacks.length)]}. Free with the promo.` : `🥤 Clunk! You got ${snacks[Math.floor(Math.random() * snacks.length)]} (−1🪙)`, 4000);
            } else toast('🥤 The machine wants 1🪙 — go deliver some freight, or put the promo code in the Store.', 3500);
          } else if (a.kind === 'carvend') {
            if (coins >= shopPrice(2)) {
              addCoins(-shopPrice(2));
              const cars = ['a red toy coupe', 'a white toy truck', 'a yellow toy van'];
              toast(`🚗 The machine drops ${cars[Math.floor(Math.random() * cars.length)]}.${promoFree ? ' Free with the promo.' : ' (−2🪙)'}`, 4500);
            } else toast('🚗 The car machine wants 2🪙.', 3500);
          } else if (a.kind === 'legovend') {
            if (!unlocked.has('lego')) {
              unlocked.add('lego');
              try { localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked])); } catch (e) {}
              refreshMenus();
              toast('🧱 The Brick Blocks machine unlocks the brick train in the spawn menu!', 6000);
            } else if (coins >= shopPrice(2)) {
              addCoins(-shopPrice(2));
              toast(promoFree ? '🧱 A bag of bricks drops out. Free with the promo.' : '🧱 A bag of bricks drops out. (−2🪙)', 4000);
            } else toast('🧱 The Brick Blocks machine wants 2🪙.', 3500);
          } else if (a.kind === 'arcade') {
            // open the Aspen lodge Pac-Man mini-game from the airport arcade
            aspenArcade.open();
            toast('🕹 Airport arcade — clear the maze!', 3000);
          } else if (a.kind === 'cafe') {
            if (coins >= shopPrice(2)) {
              addCoins(-shopPrice(2));
              toast(promoFree ? '☕ Fresh coffee and a warm cookie! Free with the promo.' : '☕ Fresh coffee and a warm cookie! (−2🪙) Ready for your next flight.', 4500);
            } else toast('☕ The café needs 2🪙 — hop a freight job, or put the promo code in the Store.', 3500);
          } else if (a.kind === 'toys' || (a.kind === 'gift' && a.hubId)) {
            const list = a.kind === 'toys' ? ['toy_steam', 'toy_diesel', 'toy_bullet'] : ['toy_jet', 'toy_prop', 'toy_jumbo'];
            const id = list.find((t) => !inventory.includes(t));
            if (!id) toast(a.kind === 'toys' ? '🚂 You have all three mini trains! They are in your backpack 🎒 (the bar at the bottom).' : '✈ You have all three mini planes! They are in your backpack 🎒 (the bar at the bottom).', 5500);
            else { giveItem(id, true); toast(`🎒 ${ITEM_CATALOG[id].emoji} ${ITEM_CATALOG[id].name}, free! It is in your backpack. Tap it on the bar at the bottom to hold it.`, 6500); }
          } else if (a.kind === 'gift') {
            if (coins >= shopPrice(3)) {
              addCoins(-shopPrice(3));
              const gifts = ['a mini plane toy 🛩', 'a TCNM keychain 🔑', 'a city mug ☕', 'a sticker pack ✨', 'a plush luggage tag 🧳'];
              toast(`🎁 You got ${gifts[Math.floor(Math.random() * gifts.length)]}!${promoFree ? ' Free with the promo.' : ' (−3🪙)'}`, 4500);
            } else toast('🎁 Gift shop souvenirs cost 3🪙 — or put the promo code in the Store.', 3500);
          } else if (a.kind === 'news') {
            if (coins >= shopPrice(1)) {
              addCoins(-shopPrice(1));
              toast(promoFree ? '📰 You grabbed a comic & a cold juice box! Free with the promo.' : '📰 You grabbed a comic & a cold juice box! (−1🪙)', 4000);
            } else toast('📰 The newsstand wants 1🪙 for a comic.', 3000);
          } else if (a.kind === 'info') {
            const hubId = nearestHubId();
            const k = hubId && ticketsFx.from(hubId)[0];
            if (k) toast(`ℹ "${k.no} to ${k.to}, leaving ${ticketsFx.at(k.depAbs)}: that's gate ${k.gate}, ${ticketWay(k)}.${screened ? '' : ' Check your bag at BAG DROP if you have one, then SECURITY first.'}"`, 8000);
            else toast('ℹ "Buy a ticket at the check-in desks (the airline counters) or on your phone (📱 Phone), and I can point you to your gate. Then BAG DROP, SECURITY, and the gates."', 8000);
          } else if (a.kind === 'play') {
            toast('🧸 Kids play corner! Soft blocks, a ball, and a little plane ride (pretend). Have fun!', 4500);
          } else if (a.kind === 'sleeppod') {
            // (the nap used to jump the clock five hours: every ticket you held "left without you")
            const nap = ticketsFx.napFor(nearestHubId(), 300);                       // game minutes; 300 = the old 1600 s
            if (nap.ticket && nap.minutes < 2) toast(`🛌 No time for a nap: your ${nap.ticket.no} to ${nap.ticket.to} is boarding at gate ${nap.ticket.gate}!`, 5500);
            else {
              weatherFx.advance(nap.minutes * DAY_CYCLE / 1440);
              toast(nap.ticket ? `🛌 You nap in the pod for ${nap.minutes} minutes. The alarm wakes you: ${nap.ticket.no} to ${nap.ticket.to} is boarding at gate ${nap.ticket.gate}.` : '🛌 You nap in the pod. The clock jumps ahead. Climb out when you are ready.', 6500);
            }
          } else if (a.kind === 'minif1') {
            const you = ['red', 'blue', 'yellow'][Math.floor(Math.random() * 3)];
            toast(`🏎️ Your ${you} mini F1 takes the last corner and wins the little race!`, 4500);
          } else if (a.kind === 'modellayout') {
            if (!inventory.includes('toy_steam')) {
              giveItem('toy_steam', true);
              toast('🚂 The shopkeeper hands you a mini steam engine. It is in your backpack.', 6000);
            } else toast('🚂 The N-scale layout is running. Your mini steam engine is already in your backpack.', 5000);
          } else if (a.kind === 'lounge10' || a.kind === 'lounge20') {
            const need = a.kind === 'lounge10' ? 10 : 20;
            const got = badgesFx ? badgesFx.list.filter((b) => badgesFx.earned(b.id)).length : 0;
            const pass = allLoungeAccess(ownsItem);                     // BONO or the All-Lounge Pass opens every lounge (loungepass.js)
            if (got >= need || pass) {
              if (a.to) { player.group.position.x = a.to.x; player.group.position.z = a.to.z; player.vel.set(0, 0, 0); }   // through the door
              toast(pass && got < need ? `🎫 *beep* The door opens for ${accessWords(pass)}. Armchairs, coffee and pastries until your flight.` : `🛋️ *beep* The door opens: you have ${got} badges. Armchairs, coffee and pastries until your flight.`, 5500);
            } else toast(`🛋️ The door stays shut. This lounge needs ${need} badges (you have ${got}; press I to see them), or an All-Lounge Pass, or the promo code.`, 6000);
          } else if (a.kind === 'loungeout' && a.to) {
            player.group.position.x = a.to.x; player.group.position.z = a.to.z; player.vel.set(0, 0, 0);
            toast('🚪 Back out in the concourse.', 2500);
          } else if (a.kind === 'security') {
            const hubId = nearestHubId();
            const k = hubId && ticketsFx.from(hubId)[0];
            if (suitcase.state === 'carry') toast('🛂 "You can\'t take that big suitcase through here. Hand it in at BAG DROP first."', 5500);
            else if (!k) toast('🛂 "Boarding pass, please." No ticket from here: buy one at the check-in desks or on your phone (📱 Phone) first.', 6000);
            else { screened = true; toast(`🛂 You show your phone: ${k.no} to ${k.to}. *beep* CLEARED! ✓ Gate ${k.gate} is ${ticketWay(k)}.`, 7000); }
          } else if (a.kind === 'controller') {
            // what the controller says comes from the timetable and your ticket (it used to be a made-up gate and city)
            const hubId = nearestHubId();
            const k = hubId && ticketsFx.from(hubId)[0];
            const nxt = hubId && !k ? ticketsFx.timetable({ fromId: hubId, horizon: 90 })[0] : null;
            const st = k && ticketsFx.status(k);
            toast(k ? `🎧 "${k.no} to ${k.to}: gate ${k.gate}, ${st === 'ON TIME' ? 'boarding starts ' + ticketsFx.at(ticketsFx.boardsAbs(k)) : st.toLowerCase()}." The gate is ${ticketWay(k)}.`
              : nxt ? `🎧 "Next out of here is ${nxt.no} to ${nxt.to}, gate ${nxt.gate}, leaving ${ticketsFx.at(nxt.depAbs)}." You need a ticket to board: the check-in desks or your phone.`
              : '🎧 "The runway is clear. Light aeroplanes can take off when ready."', 7000);
          } else if (a.kind === 'tram' && a.to) {
            player.spawn(a.to.x, a.to.z);
            player.vel.set(0, 0, 0);
            toast(`🚡 You ride the Blue Pink Racing Tram over the mountains to ${a.to.name}.`, 5000);
          } else {
            toast('Nothing happens.', 2000);
          }
        },
      };
    }
  }
  stockTagsFx.end();

  for (const ap of AIRPORTS) {
    const fleet = airportsFx.fleets[ap.id];
    if (!fleet || !fleet.length) continue;
    const info = airportsFx.byId[ap.id];
    // the pilot by the gate books your flight — and asks which plane you want
    const dCrew = Math.hypot(info.crew.x - _pw.x, info.crew.z - _pw.z);
    if (dCrew < 10 && dCrew < bestD) {
      bestD = dCrew;
      nearestAction = {
        label: '🧑‍✈️ Press E — talk to the pilot',
        go: () => {
          flightFrom = ap.id;
          flightPlaneIdx = null;
          toast('"Howdy! Which plane would you like today?"', 5000);
          showTeleportMenu(fleet.map((g, k) => ({
            name: '🛩 Take the ' + (g.userData.planeName || 'plane'),
            state: k === 0 ? 'at the gate' : (k < 3 ? 'on the apron' : 'in the hangar'),
          })));
        },
      };
    }
    // or just walk up to the gate plane and hop in
    const plane = fleet[0];
    const d = Math.hypot(plane.position.x - _pw.x, plane.position.z - _pw.z);
    if (d < 14 && d < bestD) {
      bestD = d;
      nearestAction = {
        label: '✈ Press E — hop in the plane!',
        go: () => {
          flightFrom = ap.id;
          flightPlaneIdx = 0;
          showTeleportMenu([
            { name: '🕹 Fly it yourself!', state: 'take the controls' },
            ...AIRPORTS.filter(a => a.id !== ap.id).map(a => ({ name: '✈ Fly to ' + a.name, state: 'by air' })),
          ]);
        },
      };
    }
  }

  // public hubs (+ NY shuttle): walk up to a parked airliner and ride along
  for (const f of airliners) {
    if (f.phase !== 'park' || f === riddenAirliner) continue;
    const p = f.plane.position;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    // (New York has no gate door: the aeroplane itself is the gate. Prompts reach 6.5 m, and its middle is farther than
    // that from anywhere you can stand beside it, so there it answers from 16 m when nothing nearer does.)
    if (d < 16 && (d < bestD || (f.atId === 'ny' && !nearestAction))) {
      bestD = Math.min(bestD, d);
      const destCity = f.toId === 'ny' ? 'NEW YORK'
        : (bigAirportsFx.byId[f.toId] && bigAirportsFx.byId[f.toId].city) || '???';
      nearestAction = {
        label: !screened
          ? `🛂 Press E — clear SECURITY in the terminal first (flight to ${destCity})`
          : ticketsFx.forPlane(f).ok ? `✈ Press E — show your boarding pass and board ${f.plane.userData.planeName} to ${destCity}`
            : `🎫 ${f.plane.userData.planeName} to ${destCity} — ticket holders only`,
        go: () => {
          const no = noBoardingMsg(f);
          if (suitcase.state === 'carry' && f.atId !== 'ny') toast('🧳 Take your suitcase to BAG DROP at the check-in desks first.', 5000);
          else if (!screened) toast('🛂 Walk through SECURITY inside the terminal before you can board!', 5000);
          else if (no) toast(no, 7000);
          else {
            if (suitcase.state === 'carry') { suitcase.state = 'checked'; suitcase.hub = f.atId; saveSuitcase(); showSuitcase(); }   // New York: no bag drop, the crew put it in the hold
            enterCabin(f);
          }
        },
      };
    }
  }

  // 🚂 National Passenger Northeast Express — board at Austin National Passenger or New York Penn
  if (!amtrakTrip && !bulletTrip) {
    for (const spot of amtrakFx.boardSpots) {
      const d = Math.hypot(spot.x - _pw.x, spot.z - _pw.z);
      if (d < 7 && d < bestD) {
        bestD = d;
        nearestAction = {
          label: '🚂 Press E — board National Passenger to New York!',
          go: () => boardAmtrakExpress('texas'),
        };
      }
    }
    for (const spot of newYorkFx.penn.boardSpots) {
      const d = Math.hypot(spot.x - _pw.x, spot.z - _pw.z);
      if (d < 7 && d < bestD) {
        bestD = d;
        nearestAction = {
          label: '🚂 Press E — board National Passenger to Austin / Texas!',
          go: () => boardAmtrakExpress('ny'),
        };
      }
    }
  }

  // theme-park rides (Six Flags + Hadley Ella Victory): walk up and hop on
  for (const ride of [...(attractionsFx.rides || []), ...(hadleyFx.rides || [])]) {
    const d = Math.hypot(ride.board.x - _pw.x, ride.board.z - _pw.z);
    if (d < 6 && d < bestD) {
      bestD = d;
      nearestAction = { label: `${ride.emoji} Press E — ride the ${ride.name}!`, go: () => boardRide(ride) };
    }
  }

  {
    const fun = sideFun.scan(_pw.x, _pw.z, bestD);
    if (fun) {
      bestD = fun.d;
      nearestAction = {
        label: fun.label,
        go: () => {
          const r = fun.go();
          if (r.coins) addCoins(r.coins);
          if (r.toast) toast(r.toast, r.ms || 4000);
        },
      };
    }
    const cookieAct = cookieFx.scan(_pw.x, _pw.z, bestD);
    if (cookieAct) {
      bestD = cookieAct.d;
      nearestAction = {
        label: cookieAct.label,
        go: () => {
          const r = cookieAct.go();
          if (r.coins) addCoins(r.coins);
          if (r.toast) toast(r.toast, r.ms || 4000);
        },
      };
    }
    const montanaAct = montanaFx.scan(_pw.x, _pw.z, bestD);
    if (montanaAct) {
      bestD = montanaAct.d;
      nearestAction = {
        label: montanaAct.label,
        go: () => {
          if (montanaAct.ride) { boardRide(montanaAct.ride); return; }
          const r = montanaAct.go();
          if (r && r.coins) addCoins(r.coins);
          if (r && r.toast) toast(r.toast, r.ms || 4000);
        },
      };
    }
  }

  for (const dp of jobsFx.dispatchers) {
    const dist = Math.hypot(dp.x - _pw.x, dp.z - _pw.z);
    if (dist < 6.5 && dist < bestD) {
      bestD = dist;
      if (activeJob) {
        nearestAction = {
          label: `📦 Press E — job: take ${activeJob.cargo} to ${activeJob.toName} (+${activeJob.reward}🪙)`,
          go: () => toast(`📦 Drive a train to ${activeJob.toName} to deliver the ${activeJob.cargo} — ${activeJob.reward}🪙!`, 6000),
        };
      } else {
        nearestAction = {
          label: `🧑‍🔧 Press E — get a freight job at ${dp.name}`,
          go: () => {
            const job = jobsFx.offerJob(dp.name);
            if (!job) { toast('No jobs right now — check back soon!'); return; }
            setActiveJob(job);
            toast(`📦 NEW JOB: haul ${job.cargo} to ${job.toName} — drive any train there for ${job.reward}🪙!`, 7000);
          },
        };
      }
    }
  }

  for (const j of junctions) {
    const d = Math.hypot(j.stand.x - _pw.x, j.stand.z - _pw.z);
    if (d < bestD + 1.5) {
      bestD = d;
      nearestAction = {
        label: `Press E — ${j.name}: ${j.state === 'branch' ? '➜ ' + j.branchLabel : 'MAIN LINE'}`,
        go: () => setJunction(j, j.state === 'main' ? 'branch' : 'main'),
      };
    }
  }

  for (const e of trains) {
    const train = e.train;
    // Bullet Express: board the lounge → pick a station → vanish on arrival
    if (isBulletExpressEntry(e) && !bulletTrip) {
      const lp = train.loco.group.position;
      const d = Math.hypot(lp.x - _pw.x, lp.z - _pw.z);
      if (d < 10 && d < bestD) {
        bestD = d;
        nearestAction = {
          label: '🚄 Press E — board the Bullet Express!',
          go: () => boardBulletExpress(e),
        };
      }
      continue; // don't also offer normal drive/ride on the bullet
    }
    if (!e.controller && (!e.permanent || e.garden) && train.cars.some(c => c.isLoco)) {
      // manual train: drive it (hop on even if it's rolling away!)
      const lp = train.loco.group.position;
      const d = Math.hypot(lp.x - _pw.x, lp.z - _pw.z);
      if (d < bestD) {
        bestD = d;
        const rolling = Math.abs(train.v) > 0.6;
        nearestAction = {
          label: rolling ? `Press E — jump aboard the ${e.def.name}!` : `Press E — drive the ${e.def.name}`,
          go: () => enterDrive(e),
        };
      }
    } else if (Math.abs(train.v) < 3.5) {
      // autopilot / subway stopped (or rolling slow enough to hop on): ride it
      const slow = Math.abs(train.v) >= 0.6;
      for (const car of train.cars) {
        const cp = car.group.position;
        const d = Math.hypot(cp.x - _pw.x, cp.z - _pw.z);
        if (d < bestD) {
          bestD = d;
          if (car.interior) {
            nearestAction = {
              label: `Press E — step inside the ${e.def.name}!`,
              go: () => { player.boardInside(car); setMode('inside'); toast('Welcome aboard — walk around, sit anywhere!'); },
            };
          } else {
            nearestAction = {
              label: slow ? `Press E — hop on the ${e.def.name}!` : `Press E — ride the ${e.def.name}`,
              go: () => { player.board(car); setMode('ride'); toast(`All aboard the ${e.def.name}!`); },
            };
          }
        }
      }
    }
  }

  // museum exhibit plaques: walk up and read the story
  for (const pl of museumFx.plaques) {
    const d = Math.hypot(pl.x - _pw.x, pl.z - _pw.z);
    if (d < 3.2 && d < bestD) {
      bestD = d;
      nearestAction = { label: `📖 Press E — read about ${pl.title}`, go: () => toast(pl.text, 9000) };
    }
  }

  if (dsFx) {
    const act = dsFx.scan(_pw.x, _pw.z);
    if (act && act.d < bestD) {
      bestD = act.d;
      nearestAction = act;
    }
  }
  { const wa = workFx.action(); if (wa && wa.d < bestD) { bestD = wa.d; nearestAction = wa; } }   // 💼 on shift at an airport
  setPrompt(nearestAction ? nearestAction.label :
    (!rig.locked && !rig.hasLooked ? 'Walk with WASD — click or drag the screen to look around' : ''));
}

// --- unlock zones ------------------------------------------------------------------
let unlockTimer = 0;
function checkUnlocks(dt) {
  unlockTimer -= dt;
  if (unlockTimer > 0) return;
  unlockTimer = 0.5;
  player.worldPos(_pw);
  for (const spot of discoverSpots) {
    if (discovered.has(spot.key)) continue;
    if (Math.hypot(spot.x - _pw.x, spot.z - _pw.z) < 35) {
      discovered.add(spot.key);
      localStorage.setItem('tcnm_discovered', JSON.stringify([...discovered]));
      toast(`🌟 You discovered ${spot.name}! It's in your teleport menu now (G).`);
    }
  }
  for (const zone of [...attractionsFx.unlockZones, ...(legoFx.unlockZones || []), ...(hadleyFx.unlockZones || []), ...(cotaFx.unlockZones || [])]) {
    if (unlocked.has(zone.defId)) continue;
    if (Math.hypot(zone.x - _pw.x, zone.z - _pw.z) < zone.r) {
      unlocked.add(zone.defId);
      localStorage.setItem('tcnm_unlocks', JSON.stringify([...unlocked]));
      refreshMenus();
      toast(zone.toast, 6000);
    }
  }
}

// --- zone + location HUD -----------------------------------------------------------
let lastZone = '';
function updateLocation() {
  player.worldPos(_pw);
  { const ak = alaskaLocation(_pw.x, _pw.z); if (ak) { lastZone = 'Alaska'; setLocation(ak); return; } }
  // New York pocket (far outside the main map)
  const nyC = newYorkFx.center;
  if (Math.hypot(_pw.x - nyC.x, _pw.z - nyC.z) < 320) {
    if (lastZone !== 'New York City') {
      lastZone = 'New York City';
      toast('Now entering: New York City 🗽');
    }
    let nearest = null, nd = 50;
    let label = null;
    const stopList = newYorkFx.allStops || newYorkFx.stops || [];
    for (const st of stopList) {
      const d = Math.hypot(st.x - _pw.x, st.z - _pw.z);
      if (d < nd) {
        nd = d; nearest = st;
        label = st.line ? `${st.name} (${st.line})` : `${st.name}, New York`;
      }
    }
    for (const lm of newYorkFx.landmarks || []) {
      const d = Math.hypot(lm.x - _pw.x, lm.z - _pw.z);
      if (d < nd) { nd = d; nearest = lm; label = `${lm.emoji} ${lm.name}`; }
    }
    setLocation(label || 'New York City 🗽');
    return;
  }
  for (const z of ZONES) {
    if (z.test(_pw.x, _pw.z)) {
      if (z.name !== lastZone) {
        lastZone = z.name;
        toast(`Now entering: ${z.name}`);
      }
      break;
    }
  }
  let nearest = null, nd = 90;
  for (const y of eagleYard) {
    const d = Math.hypot(y.padX - _pw.x, y.padZ - _pw.z);
    if (d < 70) { setLocation('Eagle Pass Yard'); return; }
  }
  for (const st of stations) {
    const d = Math.hypot(st.x - _pw.x, st.z - _pw.z);
    if (d < nd) { nd = d; nearest = st; }
  }
  setLocation(nearest ? `${nearest.name}, ${nearest.state}` : lastZone);
}

// --- main loop ----------------------------------------------------------------------
const clock = new THREE.Clock();
const moveDir = new THREE.Vector3();
const camFwd = new THREE.Vector3();
const focus = new THREE.Vector3();
const sunOffset = new THREE.Vector3(-180, 300, 120);

// half-width (m) used for the climb-on-a-train collision boxes — a touch generous
// so the roof feels solid underfoot and you don't slip off the edge too easily.
const CAR_HALF_W = 1.45;

// What you hear and are told on the train you are driving or riding: couplers knocking as the slack runs in and
// out, the wheels over the rail joints, wheel slip, a curve taken too fast.
let _feelJoint = 0, _feelSlip = false, _feelRoughAt = 0;
function trainFeel(train, dt) {
  if (PHYS.mode !== 'realistic' || !train.fx) return;
  if (train.knock > 0.22) couplerClank(Math.min(1, train.knock * 1.2));
  const j = Math.floor(train.odo / 12);
  if (j !== _feelJoint) { _feelJoint = j; if (Math.abs(train.v) > 1.5) railClack(Math.min(1, Math.abs(train.v) / 18)); }
  if (train.slipping && !_feelSlip) toast('⚠ Wheel slip! Ease off the power, or hold F for sand.', 3200);
  _feelSlip = train.slipping;
  if (train.rough > 0.6 && performance.now() - _feelRoughAt > 9000 && mode === 'drive') {
    _feelRoughAt = performance.now();
    toast(PHYS.derail ? '⚠ Too fast for this curve. Slow down or the train will come off!' : '⚠ Too fast for this curve: a rough ride.', 3200);
  }
}
Train.onDerail = (train) => { toast('💥 Off the rails! That curve was taken far too fast. Press R to put the train back.', 8000); couplerClank(1); };

// Keep the player planted on a rolling car: apply that car's rigid motion (this
// frame's translation + yaw) to the player's world position, so a moving train
// no longer slides out from under them. player.onTrainCar is set in the walk
// block; this runs after the cars advance.
function carryOnTrain() {
  const car = player.onTrainCar;
  if (!car) { player._carRef = null; player._carPose = null; return; }
  if (car.isVessel) { cruiseFx.carry(player); return; }          // the cruise ship turns about its middle (iconcruise.js)
  const g = car.group;
  const cx = g.position.x, cz = g.position.z, cy = g.position.y, cyaw = g.rotation.y;
  const pose = (player._carRef === car) ? player._carPose : null;
  if (pose) {
    const pos = player.group.position;
    let rx = pos.x - pose.x, rz = pos.z - pose.z;   // your spot relative to the old car center
    const dyaw = cyaw - pose.yaw;
    if (dyaw) {
      const c = Math.cos(dyaw), s = Math.sin(dyaw);
      const nx = rx * c - rz * s, nz = rx * s + rz * c;
      rx = nx; rz = nz;
      player.facing += dyaw;                          // turn with the car through curves
      player.body.rotation.y = player.facing;
    }
    pos.x = cx + rx;
    pos.z = cz + rz;
    pos.y += cy - pose.y;                             // follow the grade up and down
  }
  player._carRef = car;
  if (player._carPose) { player._carPose.x = cx; player._carPose.z = cz; player._carPose.y = cy; player._carPose.yaw = cyaw; }
  else player._carPose = { x: cx, z: cz, y: cy, yaw: cyaw };
}

// --- your account: the whole railway saves itself ------------------------------------
const SAVE_KEY = 'tcnm_save_v1';

function tableKeyOf(table) {
  if (table === tableEB) return { t: 'route', k: 'eb' };
  if (table === tableHeritage) return { t: 'route', k: 'heritage' };
  for (const [k, t] of Object.entries(tablesByRoute)) if (t === table) return { t: 'route', k };
  const sp = spurs.find(s => s.table === table);
  if (sp) return { t: 'spur', k: sp.id };
  const y = yards.find(yy => yy.table === table);
  if (y) return { t: 'yard', k: y.stationName };
  const st = yardTrackOf(table);
  if (st) return { t: 'syard', k: st.yard.key + '/' + st.i };
  return null;
}
function tableFromKey(key) {
  if (!key) return null;
  if (key.t === 'route') {
    if (key.k === 'eb') return tableEB;
    if (key.k === 'heritage') return tableHeritage;
    return tablesByRoute[key.k] || null;
  }
  if (key.t === 'spur') { const sp = spurs.find(s => s.id === key.k); return sp ? sp.table : null; }
  if (key.t === 'yard') { const y = yards.find(yy => yy.stationName === key.k); return y ? y.table : null; }
  if (key.t === 'syard') {
    const [yk, ti] = String(key.k).split('/');
    const y = specialYards.find((yy) => yy.key === yk);
    return y && y.tracks[+ti] ? y.tracks[+ti].table : null;
  }
  return null;
}

function saveGame() {
  if (IS_MP) return; // multiplayer never overwrites your Private Game railway
  if (window.__tcnmSkipSave) return;  // reset button: don't re-write the save on unload
  try {
    player.worldPos(_pw);  // WORLD position — saving mid-flight (player parented to a plane) must not write (0,0)
    const data = {
      v: 1,
      p: [_pw.x, _pw.z],
      j: junctions.map(jn => ({ n: jn.name, s: jn.kind === 'siding' ? 'main' : jn.state })),
      job: activeJob,
      fleetCounts: Object.fromEntries(Object.entries(airportsFx.fleets).map(([k, v]) => [k, v.length])),
      trains: trains.filter(e => !e.permanent).map(e => {
        const tk = tableKeyOf(e.train.track);
        if (!tk) return null;
        return {
          tk, s: e.train.sFront, rev: !!e.train.reverse, flip: !!e.train.flipped,
          opts: { maxAccel: e.train.maxAccel, maxBrake: e.train.maxBrake, maxSpeed: e.train.maxSpeed },
          def: { id: e.def.id, name: e.def.name, color: e.def.color, mainOnly: !!e.def.mainOnly },
          cars: e.train.cars.map(c => c.recipe || null),
          auto: !!e.controller,
          sp: e.auto ? (e.autoPlan ? [e.autoPlan.keep, e.autoPlan.seed, e.autoPlan.dwell] : 1) : undefined,   // made by the automatic spawner (N)
          rest: e.resting || undefined,          // parked in a special yard
        };
      }).filter(Boolean),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) { /* storage full or mid-teardown — just skip this save */ }
}

// pool (optional): consists already built for this train, so a six-car train is
// built once instead of once per car.
function buildCarFromRecipe(r, pool) {
  if (!r) return null;
  if (r.kind === 'car') {
    const def = CARS.find(c => c.id === r.id);
    if (!def) return null;
    const car = def.make();
    car.recipe = { kind: 'car', id: r.id };
    return car;
  }
  if (r.kind === 'consist') {
    const def = (r.group === 'roster' ? ROSTER : ENGINES).find(d => d.id === r.id);
    if (!def) return null;
    const key = r.group + ':' + r.id;
    let made = pool ? pool.get(key) : null;
    if (!made || !made[r.i]) {              // first car of this consist, or that car was already taken
      made = def.make();                    // unused siblings just get garbage-collected
      if (pool) pool.set(key, made);
    }
    const pick = made[r.i] || null;
    if (pick) { made[r.i] = null; pick.recipe = { kind: 'consist', group: r.group, id: r.id, i: r.i }; }
    return pick;
  }
  return null;
}

function loadGame() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (err) { return; }
  if (!data || data.v !== 1) return;
  for (const js of (data.j || [])) {
    const jn = junctions.find(x => x.name === js.n);
    if (jn && jn.state !== js.s) setJunction(jn, js.s, true);
  }
  // planes go back to wherever you left them (rebalance the fleets to match)
  if (data.fleetCounts) {
    let guard = 0;
    while (guard++ < 40) {
      // (Jack's field is left out: his jet is always at home in its hangar when the game loads)
      const shared = Object.keys(airportsFx.fleets).filter(id => !(AIRPORTS.find(a => a.id === id) || {}).only);
      const over = shared.find(id =>
        airportsFx.fleets[id].length > (data.fleetCounts[id] ?? airportsFx.fleets[id].length));
      const under = shared.find(id =>
        airportsFx.fleets[id].length < (data.fleetCounts[id] ?? airportsFx.fleets[id].length));
      if (!over || !under) break;
      airportsFx.fleets[under].push(airportsFx.fleets[over].pop());
      reparkFleet(over); reparkFleet(under);
    }
  }
  let restored = 0;
  for (const ts of (data.trains || [])) {
    if (trains.filter(e => !e.permanent).length >= MAX_TRAINS) break;
    const table = tableFromKey(ts.tk);
    if (!table) continue;
    const pool = new Map();
    const cars = (ts.cars || []).map((r) => buildCarFromRecipe(r, pool)).filter(Boolean);
    if (!cars.length) continue;
    const len = consistLength(cars);
    const sFront = table.open
      ? clamp(ts.s, len + 3, table.L - 1)
      : wrap(ts.s, table.L);
    const train = new Train((ts.def && ts.def.name) || 'Your train', table, cars, sFront, ts.opts || {});
    train.reverse = !!ts.rev;
    train.flipped = !!ts.flip;
    train.addToScene(scene);
    train.place();
    const defMatch = ROSTER.find(d => d.id === (ts.def && ts.def.id))
      || ENGINES.find(d => d.id === (ts.def && ts.def.id));
    const entry = {
      train, controller: null,
      def: defMatch || {
        id: (ts.def && ts.def.id) || 'saved', name: (ts.def && ts.def.name) || 'Your train',
        desc: 'restored from your save', color: (ts.def && ts.def.color) || '#c9cdd4',
        mainOnly: !!(ts.def && ts.def.mainOnly),
      },
    };
    if (ts.sp) {                             // one of the automatic spawner's trains
      entry.auto = true;
      entry.distant = true;
      if (Array.isArray(ts.sp)) entry.autoPlan = { keep: +ts.sp[0] || 0, seed: ts.sp[1] | 0, dwell: +ts.sp[2] || 12 };
      const y = yards.find((yy) => yy.table === table);
      if (ts.auto) entry.controller = y ? new YardDeparture(train, y) : autopilotFor(entry, train, table);
    } else if (ts.auto) {
      const stops = stopsFor(table, train.length);
      if (stops.length) entry.controller = new NpcController(train, stops, { cruise: 13.41 /* 30 mph */, dwell: 20 });
    }
    if (ts.rest && yardTrackOf(table)) { entry.resting = ts.rest; entry.controller = null; }
    trains.push(entry);
    restored++;
  }
  if (data.job) setActiveJob(data.job);
  if (data.p && Number.isFinite(data.p[0])) player.spawn(data.p[0], data.p[1]);
  if (restored) toast(`💾 Welcome back! Restored ${restored} train${restored === 1 ? '' : 's'} right where you left ${restored === 1 ? 'it' : 'them'}.`, 6000);
}

setHelp('walk');
if (!IS_MP) loadGame(); // multiplayer starts with a clean shared world (no private fleet dump)
setCoins(coins);
setKeys(bakerKeys);
setJob(activeJob);
// seasonal special events (banner + toast on boot)
initEventBanner();
updateEventBanner();
setInterval(updateEventBanner, 10000); // keep the countdown honest (days → hours → minutes)
refreshMenus(); // so active event trains show up in the spawn list
if (activeEvent && !eventsDone.has(activeEvent.id)) {
  setTimeout(() => {
    const n = countMissionsDone(activeEvent);
    const total = getEventMissions(activeEvent).length;
    toast(
      `${activeEvent.emoji} ${activeEvent.name} is ON! ${n}/${total} trains unlocked. ` +
      `Fairgrounds are near Bandera — finish missions to unlock more!`,
      9000,
    );
  }, 7500);
}
setInterval(saveGame, 20000);
window.addEventListener('beforeunload', saveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
toast(isTouchDevice
  ? '👋 Welcome! Drag the screen to look around · left stick to walk · tap E to hop on. Step on a glowing circle to spawn a train.'
  : 'Welcome to the TCNM! Step on the glowing circle to spawn your first train.', 7000);

// --- black box -------------------------------------------------------------------
// A breadcrumb is written before each part of the frame. If the game ever
// freezes hard, the last breadcrumb survives in localStorage and the next
// boot reports exactly which system it died in. Each write costs ~µs.
let bbFrame = 0;
// (dev) set window.__tcnmProf = {} and each part's time in ms is added up there, keyed by breadcrumb name
let bbLast = null, bbT = 0;
const BB = (m) => {
  const P = window.__tcnmProf;
  if (P) { const n = performance.now(); if (bbLast) P[bbLast] = (P[bbLast] || 0) + n - bbT; bbLast = m === 'end' ? null : m; bbT = n; }
  try { localStorage.tcnm_bb = m + '|' + bbFrame; } catch (err) {}
};
{
  try {
    const last = localStorage.tcnm_bb;
    if (last && !/^(end|boot)\|/.test(last)) {
      const log = JSON.parse(localStorage.tcnm_bb_log || '[]');
      log.push({ at: last, when: new Date().toISOString() });
      while (log.length > 8) log.shift();
      localStorage.tcnm_bb_log = JSON.stringify(log);
      console.warn(`TCNM black box: last session ended mid-frame at "${last}" — history in localStorage.tcnm_bb_log`);
    }
  } catch (err) {}
  BB('boot');
}

// If any one subsystem throws in the middle of a frame we must NOT let the whole
// game freeze (the screen would lock because renderer.render at the bottom of
// frame() gets skipped). frame() wraps its work in try/catch and reports here.
// We log each DISTINCT error only ONCE so a per-frame throw can't flood the
// console, and stash a short history in localStorage for a post-mortem.
let _frameErrCount = 0;
const _seenFrameErr = new Set();
// 🔎 O: a plain-words check of whether the trains near you are really being drawn, and if not, why.
function trainCheck() {
  player.worldPos(_pw);
  let trainsNear = 0, cars = 0, parts = 0, drawn = 0, far = 0, loose = 0, nearest = Infinity, ds = 0, dsDrawn = 0;
  for (const e of trains) {
    const isDs = !!(e.def && String(e.def.id).startsWith('ds-'));
    const p = e.train.cars[0] && e.train.cars[0].group.position;
    if (!p) continue;
    const d = Math.hypot(p.x - _pw.x, p.z - _pw.z);
    if (d > 1200) continue;
    trainsNear++; nearest = Math.min(nearest, d);
    for (const c of e.train.cars) {
      cars++;
      let root = c.group; while (root.parent) root = root.parent;
      if (root !== scene) loose++;
      c.group.traverse((o) => {
        if (!o.isMesh) return;
        parts++; if (isDs) ds++;
        if (o.visible) { drawn++; if (isDs) dsDrawn++; } else if (o.__far) far++;
      });
    }
  }
  const miss = parts - drawn;
  let why = 'everything near you is being drawn';
  if (!trainsNear) why = 'there are no trains within 1200 m of you';
  else if (miss) why = `${miss} part${miss === 1 ? '' : 's'} not drawn` + (far ? ` (${far} switched off for distance)` : '') + (loose ? ` (${loose} car(s) not in the world)` : '');
  const line = `🔎 ${trainsNear} train(s) near (closest ${Math.round(nearest)} m) · ${cars} cars · ${drawn}/${parts} parts drawn · Durango & Silverton ${dsDrawn}/${ds} · ${why}`;
  toast(line, 12000);
  console.log('TCNM train check:', line, { gfx: GFX.quality, dsClock: dsFx ? Math.round(dsFx.ops.now) : null, totalTrains: trains.length });
}

function reportFrameError(err) {
  _frameErrCount++;
  let where = '?';
  try { where = localStorage.tcnm_bb || '?'; } catch (e) {}
  const key = ((err && err.message) || String(err)) + ' @' + where.split('|')[0];
  if (_seenFrameErr.has(key)) return;   // already reported this one
  _seenFrameErr.add(key);
  console.error(`TCNM frame error near "${where}":`, err);
  try {
    const log = JSON.parse(localStorage.tcnm_err_log || '[]');
    log.push({ at: where, msg: (err && err.message) || String(err),
               stack: err && err.stack, when: new Date().toISOString() });
    while (log.length > 12) log.shift();
    localStorage.tcnm_err_log = JSON.stringify(log);
  } catch (e) {}
}

let stepping = false; // TCNM.step() drives frames by hand without queueing rAF


// Far-away towns, airports, and critters don't need to keep moving.
// 1600 is past where the fog starts, so you don't see them freeze.
const LIVE_R2 = 1600 * 1600;
function here() { player.worldPos(_pw); }
function nearSpot(x, z, r2 = LIVE_R2) {
  const dx = x - _pw.x, dz = z - _pw.z;
  return dx * dx + dz * dz <= r2;
}
function nearPlaces(fx, r2 = LIVE_R2) {
  const list = fx && fx.places;
  if (list && list.length) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p && p.x != null && nearSpot(p.x, p.z, r2)) return true;
    }
    return false;
  }
  if (fx && fx.center && fx.center.x != null) return nearSpot(fx.center.x, fx.center.z, r2);
  if (fx && fx.marker && fx.marker.x != null) return nearSpot(fx.marker.x, fx.marker.z, r2);
  return true;
}
function nearAny(list, r2 = LIVE_R2) {
  if (!list) return false;
  for (let i = 0; i < list.length; i++) {
    const spot = list[i];
    if (spot && spot.x != null && nearSpot(spot.x, spot.z, r2)) return true;
  }
  return false;
}

function nextStopLine(train) {
  if (!train || !train.track) return '';
  const L = train.track.L;
  const open = !!train.track.open;
  const forward = train.v >= -0.05;
  let best = null;
  let bd = Infinity;
  const consider = (name, s) => {
    const d = open
      ? (forward ? s - train.sFront : train.sFront - s)
      : (forward ? wrap(s - train.sFront, L) : wrap(train.sFront - s, L));
    if (d < 12 || d >= bd) return;
    bd = d;
    best = name;
  };
  for (const st of stations) {
    if (st.table !== train.track) continue;
    consider(st.name, st.s);
  }
  if (train.track.__stops) {
    for (const st of train.track.__stops) consider(st.name, st.s);
  }
  if (!best) return '';
  const dist = bd >= 1609 ? `${(bd / 1609).toFixed(1)} mi` : `${Math.round(bd)} m`;
  const spd = Math.max(2, Math.abs(train.v) || 12);
  const mins = Math.max(1, Math.round(bd / spd / 60));
  const when = formatGameTime(weatherFx.state.timeOfDay + (bd / spd) / DAY_CYCLE);
  return `Next: ${best} · ${dist} · ${when} · in ${mins} min`;
}

function arrivalStops(entry) {
  const train = entry.train;
  if (!train.track) return [];
  const ctrl = entry.controller;
  let list = (ctrl && ctrl.stops && ctrl.stops.length) ? ctrl.stops : stopsFor(train.track, train.length);
  if (!list.length) return [];
  const spd = Math.abs(train.v) > 2 ? Math.abs(train.v) : ((ctrl && ctrl.cruise) || (entry.def && entry.def.cruise) || 12);
  const dwell = (ctrl && ctrl.dwellTime) || 20;
  const dwellLeft = (ctrl && ctrl.state === 'dwell') ? Math.max(0, ctrl.dwellT) : 0;
  const ranked = list.map(st => ({ name: st.name, d: aheadDist(train, st.s) }))
    .filter(st => st.d > 8)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  const now = weatherFx.state.timeOfDay;
  return ranked.map((st, i) => {
    const tSec = st.d / spd + dwellLeft + i * dwell;
    const when = formatGameTime(now + tSec / DAY_CYCLE);
    const eta = tSec < 45 ? 'now' : (tSec < 90 ? 'in 1 min' : `in ${Math.round(tSec / 60)} min`);
    return { name: st.name, when, eta };
  });
}

function aheadDist(train, s) {
  const L = train.track.L || 1;
  const open = !!train.track.open;
  const back = !!train.reverse || train.v < -0.05;
  if (open) return back ? train.sFront - s : s - train.sFront;
  return back ? wrap(train.sFront - s, L) : wrap(s - train.sFront, L);
}

function lookupStations(query) {
  const q = query.toLowerCase();
  const hits = stations.filter(st => st.name && st.name.toLowerCase().includes(q));
  hits.sort((a, b) => {
    const as = a.name.toLowerCase().startsWith(q) ? 0 : 1;
    const bs = b.name.toLowerCase().startsWith(q) ? 0 : 1;
    return as - bs || a.name.length - b.name.length;
  });
  const now = weatherFx.state.timeOfDay;
  return hits.slice(0, 8).map(st => {
    const trainsHere = [];
    for (const e of trains) {
      if (e.permanent || e.secret || e.mpRemote || !e.onSheet) continue;
      const train = e.train;
      if (!train.track) continue;
      let s = null;
      if (st.table && train.track === st.table) s = st.s;
      else if (typeof train.track.closestS === 'function') {
        const cs = train.track.closestS(st.x, st.z);
        train.track.posAt(cs, _stopProbe);
        if (Math.hypot(_stopProbe.x - st.x, _stopProbe.z - st.z) < 30) s = cs;
      }
      if (s == null) continue;
      const d = aheadDist(train, s);
      if (d < -4) continue;
      const ctrl = e.controller;
      const spd = Math.abs(train.v) > 2 ? Math.abs(train.v) : ((ctrl && ctrl.cruise) || 12);
      const tSec = Math.max(0, d) / spd;
      trainsHere.push({
        name: (e.def && e.def.name) || 'Train',
        when: d <= 12 ? 'here' : formatGameTime(now + tSec / DAY_CYCLE),
        eta: d <= 12 ? 'now' : (tSec < 90 ? 'in 1 min' : `in ${Math.round(tSec / 60)} min`),
        t: tSec,
      });
    }
    trainsHere.sort((a, b) => a.t - b.t);
    return { name: st.name, state: st.state || '', trains: trainsHere.slice(0, 8) };
  });
}

function refreshArrivals() {
  const q = scheduleQuery();
  if (q) {
    setStationLookup(lookupStations(q));
    return;
  }
  const rows = [];
  for (const e of trains) {
    if (e.permanent || e.secret || e.mpRemote) continue;
    if (!e.onSheet && Math.abs(e.train.v) > 0.8) e.onSheet = true;
    if (!e.onSheet) continue;
    rows.push({
      name: (e.def && e.def.name) || 'Train',
      color: (e.def && e.def.color) || '#f2c12e',
      stops: arrivalStops(e),
    });
  }
  setSchedule(rows);
}

function refreshDsSchedule() {
  if (!dsFx) return;
  const r = dsFx.rows();
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const head = (t) => `<div class="sched-name" style="border-color:#f2c12e;margin-top:9px">${t}</div>`;
  const line = (a, b2) => `<div class="sched-stop" style="align-items:flex-start"><span style="flex:0 0 42%">${esc(a)}</span><em style="flex:1;text-align:left;min-width:0">${esc(b2)}</em></div>`;
  const when = { morning: 'Morning', day: 'Daytime', evening: 'Evening', night: 'Night' }[r.phase] || '';
  const btn = (what, label, on) => `<button data-ds-ask="${what}" style="font:600 12px 'Segoe UI',Verdana,sans-serif;margin:4px 6px 0 0;padding:5px 9px;border-radius:6px;border:1px solid #f2c12e;background:${on ? '#f2c12e' : 'transparent'};color:${on ? '#1b1f27' : '#f2c12e'};cursor:pointer">${label}</button>`;
  setDsSchedule(
    `<div class="sched-name" style="border-color:#f2c12e">Durango & Silverton: yard office</div>` +
    `<div class="sched-empty">${when}, day ${r.day}. Nobody drives these trains. The dispatcher and the yardmaster run them.</div>` +
    head('Trains') + r.trains.map((t) => line(t.name, t.text)).join('') +
    head('Yardmaster') +
    `<div class="sched-empty">${r.yardNow ? 'Now: ' + esc(r.yardNow) : 'The Durango yard is quiet.'}${r.yardNext.length ? '<br>Next: ' + r.yardNext.map(esc).join(' ') : ''}</div>` +
    `<div>${btn('special', r.asked.special ? 'Night special asked for' : 'Ask for a night special tonight', r.asked.special)}${btn('third', r.asked.third ? 'Second steam train asked for' : 'Ask for the second steam train tomorrow', r.asked.third)}</div>` +
    head('Durango yard') + r.durango.map((t) => line(t.name, t.has || 'empty')).join('') +
    head('Sidings up the line') + r.halts.map((t) => line(t.name, t.has || 'empty')).join('') +
    head('Silverton') + r.silverton.map((t) => line(t.name, t.has || 'empty')).join('') +
    head('Radio') + (r.radio.length ? r.radio.map((l) => line(l.who + ', ' + l.when, l.text)).join('') : '<div class="sched-empty">Quiet.</div>') +
    `<div class="sched-empty" style="margin-top:8px">Tap D to close. Press L for the radio.</div>`
  );
}
document.addEventListener('pointerdown', (e) => {      // (the board is redrawn twice a second, so act on the press, not the click)
  const b = e.target && e.target.closest ? e.target.closest('[data-ds-ask]') : null;
  if (!b || !dsFx) return;
  dsFx.ask(b.getAttribute('data-ds-ask'));
  toast(b.getAttribute('data-ds-ask') === 'special' ? 'The yardmaster will send a special up tonight.' : 'The yardmaster will run the second steam train tomorrow.');
  refreshDsSchedule();
});

// 📻 the railroad's radio (L): what the dispatcher, the yardmaster and the crews are saying, as they say it
let dsRadioEl = null, dsRadioOn = false, dsRadioSeen = -1;
function toggleDsRadio() {
  if (!dsRadioEl) {
    dsRadioEl = document.createElement('div');
    dsRadioEl.className = 'panel';
    dsRadioEl.style.cssText = 'position:fixed;left:14px;bottom:168px;width:420px;max-width:92vw;z-index:39;display:none;padding:9px 12px;pointer-events:none;';
    (document.getElementById('hud') || document.body).appendChild(dsRadioEl);
  }
  dsRadioOn = !dsRadioOn;
  dsRadioEl.style.display = dsRadioOn ? 'block' : 'none';
  toast(dsRadioOn ? '📻 Railroad radio on: the Durango & Silverton dispatcher, yardmaster and crews. L turns it off.' : '📻 Railroad radio off.');
  dsRadioSeen = -1;
  refreshDsRadio();
}
function refreshDsRadio() {
  if (!dsRadioOn || !dsFx) return;
  const lines = dsFx.ops.radio, key = lines.length ? lines[lines.length - 1].t : 0;
  if (key === dsRadioSeen) return;
  dsRadioSeen = key;
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  dsRadioEl.innerHTML = `<div class="sched-name" style="border-color:#f2c12e">📻 Durango & Silverton radio</div>` +
    (lines.length ? lines.slice(-5).map((l, i, a) => `<div class="sched-empty" style="opacity:${0.55 + 0.45 * (i + 1) / a.length}"><b style="color:#f2c12e">${esc(l.who)}:</b> ${esc(l.text)}</div>`).join('') : '<div class="sched-empty">Quiet on the line.</div>');
}

let clockTick = 0;

function frame() {
  if (!stepping) requestAnimationFrame(frame);
  // While the GPU context is being restored, render() would just no-op and spew
  // warnings — skip the whole frame. The rAF call above keeps the loop alive so
  // we pick right back up the instant the context returns (no page reload).
  if (contextLost) return;
  if (window.__tcnmFreeze && !stepping) return;   // debug: hold the picture still (used for map renders)
  bbFrame++; BB('input');
  // (tests can pin the time step with window.__tcnmDt and skip drawing with window.__tcnmNoRender)
  const realDt = window.__tcnmDt ? (clock.getDelta(), window.__tcnmDt) : Math.min(clock.getDelta(), 0.12); // higher cap so lag does not turn walking into slow motion
  let dt = realDt;
  const t = clock.elapsedTime;

  // --- game logic (movement, trains, world life) ---------------------------
  // Wrapped so a hiccup in any ONE subsystem can't skip the render below and
  // freeze the whole screen. The error is logged once; the game keeps running.
  try {

  if (mode === 'walk' && (ferrariFx.seated || mclarenFx.seated)) {
    // 🏎️ sitting at a table in the Rosso Racing Lounge: held in the chair (ferrarilounge.js env.hold); E opens the table menu
    player.onTrainCar = null;
  } else if (mode === 'walk' && charPosing) {
    // Character Creator open: stand still and turn slowly so you can see every side
    player.facing += dt * 0.6;
    player.updateWalk(dt, 0, 0, false, false);
    player.onTrainCar = null;
  } else if (mode === 'walk') {
    rig.moveBasis(camFwd);
    moveDir.set(0, 0, 0);
    // (the arrow keys walk too, as the key list on the loading screen says)
    const walkBack = keys.has('KeyS') || keys.has('ArrowDown');
    if (keys.has('KeyW') || keys.has('ArrowUp')) { moveDir.x += camFwd.x; moveDir.z += camFwd.z; }
    if (walkBack) { moveDir.x -= camFwd.x; moveDir.z -= camFwd.z; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { moveDir.x += camFwd.z; moveDir.z -= camFwd.x; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { moveDir.x -= camFwd.z; moveDir.z += camFwd.x; }
    if (moveDir.lengthSq() > 1) moveDir.normalize();
    if (tagGame.frozen()) moveDir.set(0, 0, 0);   // 🏃 just tagged: stand still for the count
    player.updateWalk(dt, moveDir.x, moveDir.z, keys.has('Space'), keys.has('ShiftLeft') || keys.has('ShiftRight'));
    arkansasFx.updateElevator(dt, player);
    bridgeBoardCheck();
    // are we standing on a train roof? (carried along with it below, after the
    // trains advance). Uses the deck list from last frame — consistent with the
    // car positions updateWalk just resolved against.
    player.onTrainCar = trainCarUnder(player.group.position.x, player.group.position.z, player.group.position.y);
    if (chute) {
      if (player.vel.y < -6.5) player.vel.y = -6.5;   // the canopy catches the air
      if (player.onGround) {
        player.group.remove(chuteCanopy);
        chute = false;
        toast('🪂 Perfect landing!');
      }
    }
    // (not while walking back: the walker has turned to face the camera, so swinging the camera round behind
    // them turns "back" with it, and with the mouse still they spun on the spot instead of walking)
    if (moveDir.lengthSq() > 0.001 && !walkBack) rig.follow(dt, player.facing + Math.PI, 0.32, 2.2);
  } else if (mode === 'atv' && dsFx) {
    const yaw = dsFx.drive(dt, keys);
    if (yaw != null) rig.follow(dt, yaw + Math.PI, 0.28, 2);
  } else if (mode === 'drive' && driveInRoom && activeEntry && player.riding) {
    rig.moveBasis(camFwd);
    moveDir.set(0, 0, 0);
    if (keys.has('KeyW')) { moveDir.x += camFwd.x; moveDir.z += camFwd.z; }
    if (keys.has('KeyS')) { moveDir.x -= camFwd.x; moveDir.z -= camFwd.z; }
    if (keys.has('KeyA')) { moveDir.x += camFwd.z; moveDir.z -= camFwd.x; }
    if (keys.has('KeyD')) { moveDir.x -= camFwd.z; moveDir.z += camFwd.x; }
    if (moveDir.lengthSq() > 1) moveDir.normalize();
    player.updateInside(dt, moveDir.x, moveDir.z);
  } else if (mode === 'cabin' && planeCabin.plane) {
    // walking about inside an airliner (planecabin.js)
    const f = planeCabin.plane;
    rig.moveBasis(camFwd);
    moveDir.set(0, 0, 0);
    if (keys.has('KeyW')) { moveDir.x += camFwd.x; moveDir.z += camFwd.z; }
    if (keys.has('KeyS')) { moveDir.x -= camFwd.x; moveDir.z -= camFwd.z; }
    if (keys.has('KeyA')) { moveDir.x += camFwd.z; moveDir.z -= camFwd.x; }
    if (keys.has('KeyD')) { moveDir.x -= camFwd.z; moveDir.z += camFwd.x; }
    if (moveDir.lengthSq() > 1) moveDir.normalize();
    const parked = f.phase === 'park';
    const info = bigAirportsFx.byId[f.atId], bz = parked && info && f.gateIdx != null && info.bridgeAt ? info.bridgeAt(f.gateIdx) : null;
    const doorOpen = parked && !(f.cabinGo && f.waitT < 5) && !!(bz ? bz.docked : true);
    inflightFx.update(dt, { f, alt: f.plane.position.y - heightAt(f.plane.position.x, f.plane.position.z), tripSec: tripSecOf(f) });
    if (planeCabin.update(dt, moveDir.x, moveDir.z, { parked, doorOpen }) === 'exit') {
      if (!cabinArrived && f.cabinGo) { /* the doors are shutting */ }
      else exitCabin(f);
    }
    // take your seat for landing if you are up and about when the aeroplane comes down low
    if (f.phase !== 'park' && !planeCabin.seated && (f.plane.position.y - heightAt(f.plane.position.x, f.plane.position.z)) < 120) {   // (you can only be up above 150 m, so this is the way down)
      planeCabin.sitMine(); rig.yaw = f.plane.rotation.y + Math.PI; rig.pitch = 0.08;
      toast('💺 "Cabin crew, seats for landing." You take your seat.', 4000);
    }
  } else if (mode === 'inside' && player.riding) {
    // walking around INSIDE a (possibly moving) train car
    rig.moveBasis(camFwd);
    moveDir.set(0, 0, 0);
    if (keys.has('KeyW')) { moveDir.x += camFwd.x; moveDir.z += camFwd.z; }
    if (keys.has('KeyS')) { moveDir.x -= camFwd.x; moveDir.z -= camFwd.z; }
    if (keys.has('KeyA')) { moveDir.x += camFwd.z; moveDir.z -= camFwd.x; }
    if (keys.has('KeyD')) { moveDir.x -= camFwd.z; moveDir.z += camFwd.x; }
    if (moveDir.lengthSq() > 1) moveDir.normalize();
    const through = player.updateInside(dt, moveDir.x, moveDir.z);
    if (through) {
      const entry = entryOfCar(player.riding);
      if (entry) {
        const idx = entry.train.cars.indexOf(player.riding);
        const next = entry.train.cars[idx + (through === 'fwd' ? -1 : 1)];
        if (next && next.interior) {
          player.switchCar(next, through === 'fwd' ? -1 : 1);
        } else if (next) toast("That car doesn't have a walkway.");
      }
    }
  }

  tagGame.update(dt);   // 🏃 the ring, the bot, who is "it"
  if (mode === 'golf') golfGame.update(dt);
  if (mode === 'kart') kartGame.update(dt);
  if (mode === 'car') carGame.update(dt);
  tickMissionBoard(dt);   // 🎯 mission board: timers, taxi pick-ups, train km and station stops
  if (dsFx && carGame.active) {
    const st = carGame.state();
    dsFx.blockIfNeeded('car', st.x, st.z, () => {
      carGame.shove(st.x - Math.sin(st.yaw) * 2.4, st.z - Math.cos(st.yaw) * 2.4);
    });
  }
  if (mode === 'operate') constructionGame.update(dt);
  vegasFx.update(dt, camera.position.x, camera.position.z);

  BB('trains');
  if (dsFx && !timeWarp.active) dsFx.update(dt);
  mtnRoadFx.update(dt);
  taxiFx.update(dt, !!(fairRide && fairRide.ride === taxiFx.ride), camera.position.x, camera.position.z);
  driverRidesFx.update(dt, camera.position.x, camera.position.z);
  if (fairRide && fairRide.ride.driverRide && fairRide.ride.justArrived) { fairRide.ride.justArrived = false; exitRide(); }
  // badges: tell them what is going on
  {
    if (!badgesFx) {
      const sil = dsRail.place.silverton.town(0, -60);
      badgesFx = createBadges({ places: {
        silverton: { x: sil[0], z: sil[1] }, cota: { x: cotaFx.center.x, z: cotaFx.center.z, r: 1300 },
        waterfall: dsRiver.pool ? { x: dsRiver.pool.x, z: dsRiver.pool.z } : null, nyc: { x0: 12100, x1: 13150, z0: -7700, z1: -6800 },
      } });
    }
    player.worldPos(_bw);
    const riding = (mode === 'ride' || mode === 'inside') && player.riding ? entryOfCar(player.riding) : mode === 'drive' ? activeEntry : null;
    badgesFx.tick(dt, {
      mode, x: _bw.x, z: _bw.z, night: weatherFx.state.nightness, trainId: riding ? ((riding.def && riding.def.id) || 'train') : null,
      mineRide: !!(fairRide && dsFx && dsFx.mine && fairRide.ride === dsFx.mine.ride), discovered: discovered.size,
      busRide: !!(fairRide && fairRide.ride === mtnRoadFx.ride),
    });
  }
  // trains: player-driven, autopilot, and driverless runaways
  byTable.clear();
  for (const e of trains) {
    let arr = byTable.get(e.train.table);
    if (!arr) { arr = []; byTable.set(e.train.table, arr); }
    arr.push(e.train);
  }
  const _tw = timeWarp.burst(realDt, weatherFx.state.clockT);
  if (_tw.done) timeWarp.finish();
  const _twSteps = _tw.steps.length ? _tw.steps : [realDt];
  if (_tw.on && !_tw.done) {
    if (dsFx) dsFx.skip(_tw.budget);
    weatherFx.advance(_tw.budget);
    if (timeWarp.reached(weatherFx.state.clockT)) timeWarp.finish();
  }
  if (!_tw.on) updateStalled(realDt);
  for (let _ti = 0; _ti < _twSteps.length; _ti++) {
  const dt = _twSteps[_ti];
  traffic.refresh(trains, dt);
  updateYards(dt);
  updateYielding(dt);
  Train.wet = weatherFx.state.raining ? 1 : weatherFx.state.snowing ? 0.7 : 0;      // wet rail: less grip
  for (const e of trains) {
    const train = e.train;
    const _yours = (mode === 'drive' && e === activeEntry)
      || (player.riding && train.cars.includes(player.riding))
      || (player.onTrainCar && train.cars.includes(player.onTrainCar));
    // the full physics (slack, lean, ride) only for your train and the ones near enough to see it on
    { const lp = train.cars[0].group.position, dx = lp.x - camera.position.x, dz = lp.z - camera.position.z; train.physOn = !e.mpRemote && (_yours || dx * dx + dz * dz < 350 * 350); }
    if (_yours && _ti === _twSteps.length - 1) trainFeel(train, realDt);
    if (_yours && _ti !== _twSteps.length - 1) continue;
    const dt = _yours ? realDt : _twSteps[_ti];
    // Friend trains: pose comes from the network — don't double-simulate physics
    if (e.mpRemote) {
      if (train.derailed) { train.tipPose(dt); train.place(); }
      train.spinWheels(dt);
      emitSmoke(smoke, train, dt, Math.abs(train.v) > 0.5 || train.throttleNotch > 0);
      continue;
    }
    if (e.dsAi) {
      emitSmoke(smoke, train, dt, Math.abs(train.v) > 0.3);
      continue;
    }
    // a freight car with no engine stays where it was set out
    if (!e.permanent && !train.cars.some((c) => c.isLoco) && !(mode === 'drive' && e === activeEntry)) {
      e.controller = null;
      train.throttleNotch = 0;
      if (train.v !== 0) { train.v = 0; train.place(); }
      continue;
    }
    if (e.distant) {
      const ridingThis = player.riding && train.cars.includes(player.riding);
      const drivingThis = mode === 'drive' && e === activeEntry;
      if (!ridingThis && !drivingThis) {
        const lp = train.loco.group.position;
        const dx = lp.x - camera.position.x;
        const dz = lp.z - camera.position.z;
        if (dx * dx + dz * dz > 2600 * 2600) {
          if (e._vis !== false) {
            for (const c of train.cars) c.group.visible = false;
            e._vis = false;
          }
          e._farAcc = (e._farAcc || 0) + dt;
          if (e._farAcc < 0.4) continue;
          const step = Math.min(e._farAcc, 0.5);
          e._farAcc = 0;
          if (e.controller) e.controller.update(step, byTable.get(train.table));
          continue;
        }
        if (e._vis === false) {
          for (const c of train.cars) c.group.visible = true;
          e._vis = true;
        }
      }
    }
    // bullet trains hate everything that isn't the high-speed main
    if (e.def && e.def.mainOnly && train.track !== tableWB && train.track !== tableEB && Math.abs(train.v) > 11) {
      train.v = Math.sign(train.v) * 11;
    }
    if (e.controller) {
      e.controller.update(dt, byTable.get(train.table));
    } else if (mode === 'drive' && e === activeEntry) {
      train.brake = keys.has('Space') ? 1 : 0;
      train.engBrake = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0;       // the engine's own brake
      train.sand = keys.has('KeyF');                                                   // sand under the wheels
      train.drive(dt);
      train.spinWheels(dt);
      if (driveCam === 'chase' && Math.abs(train.v) > 1) {
        rig.follow(dt, train.loco.group.rotation.y + (train.v >= 0 ? Math.PI : 0), 0.24, 1.5);
      }
    } else if (Math.abs(train.v) > 0.005 || train.throttleNotch > 0) {
      train.brake = 0; train.engBrake = 0; train.sand = false;
      train.drive(dt); // a runaway keeps rolling with whatever throttle it had!
      train.spinWheels(dt);
    }
    emitSmoke(smoke, train, dt,
      !!e.controller || (mode === 'drive' && e === activeEntry && train.throttleNotch > 0) || train.throttleNotch > 0);
  }
  }
  // multiplayer: stream your spawned / driven trains to the room
  if (IS_MP && isMultiplayerActive()) {
    lastMpTrainSync += dt;
    if (lastMpTrainSync >= 0.12) {
      lastMpTrainSync = 0;
      mpPublishAllLocalTrains(false);
    }
  }
  if (mode === 'ride' && player.riding) {
    const entry = entryOfCar(player.riding);
    if (entry && Math.abs(entry.train.v) > 1) {
      rig.follow(dt, player.riding.group.rotation.y + (entry.train.v >= 0 ? Math.PI : 0), 0.26, 1.5);
    }
  }
  // trains are solid matter you can climb on: rebuild the deck list from each
  // car's freshly-advanced pose, then carry the player along if they're walking
  // on a roof (else the car would just slide out from under their feet).
  BB('decks');
  beginTrainDecks();
  for (const e of trains) {
    for (const car of e.train.cars) {
      const g = car.group;
      if (!g.visible) continue;
      addTrainDeck(car, g.position.x, g.position.z, g.rotation.y, CAR_HALF_W, car.length / 2, g.position.y + car.topY);
    }
  }
  // passenger ships are solid decks you can walk on (same carry system as trains)
  shipsFx.registerDecks();
  cruiseFx.update(realDt, camera.position);
  if (mode === 'walk') carryOnTrain();
  BB('bump');
  // no ghosting through the train ahead: touch a STANDING CUT of cars and you
  // couple onto it; touch a real train and you bump, then trail it
  bumpCooldown -= dt;
  const isCut = (t) => !t.cars.some(c => c.isLoco);
  const coupleCut = (mover, cut, atFront) => {
    const idx = trains.findIndex(en => en.train === cut);
    if (idx < 0) return false;
    const entry = trains[idx];
    if (entry.delBtn && entry.delBtn.parent) entry.delBtn.parent.remove(entry.delBtn);
    trains.splice(idx, 1);
    if (atFront) mover.prependCars(cut.cars);
    else for (const c of cut.cars) mover.addCar(c);
    if (bumpCooldown <= 0) {
      toast(`🔗 CLUNK — coupled ${cut.cars.length} car${cut.cars.length > 1 ? 's' : ''}!`);
      bumpCooldown = 2;
    }
    return true;
  };
  for (const [tbl, arr] of byTable) {
    if (arr.length < 2) continue;
    const L = tbl.L, open = !!tbl.open;
    let coupled = false;
    for (const a of arr) {
      if (coupled) break;
      if (Math.abs(a.v) < 0.02 || isCut(a)) continue;
      for (const b of arr) {
        if (a === b) continue;
        if (a.v > 0) {
          const gap = open ? (b.sFront - b.length) - a.sFront : wrap(b.sFront - b.length - a.sFront, L);
          if (gap >= 0 && gap < 3 && a.v > Math.max(0, b.v)) {
            if (isCut(b) && !trains.find(en => en.train === b)?.permanent) {
              if (coupleCut(a, b, true)) { coupled = true; break; }
            } else if (!isCut(b)) {
              askCouple(a, b, true);
            }
            a.v = Math.max(0, b.v);
            if (mode === 'drive' && activeEntry && a === activeEntry.train && bumpCooldown <= 0) {
              toast('💥 CLUNK! There’s a train ahead — follow it or back off!');
              bumpCooldown = 4;
            }
          }
        } else if (a.v < 0) {
          const gap = open ? (a.sFront - a.length) - b.sFront : wrap(a.sFront - a.length - b.sFront, L);
          if (gap >= 0 && gap < 3 && a.v < Math.min(0, b.v)) {
            if (isCut(b) && !trains.find(en => en.train === b)?.permanent) {
              if (coupleCut(a, b, false)) { coupled = true; break; }
            } else if (!isCut(b)) {
              askCouple(a, b, false);
            }
            a.v = Math.min(0, b.v);
            if (mode === 'drive' && activeEntry && a === activeEntry.train && bumpCooldown <= 0) {
              toast('💥 CLUNK! You backed into a train!');
              bumpCooldown = 4;
            }
          }
        }
      }
    }
  }
  if (coupleNo && coupleNo.a && coupleNo.b) {
    const ta = coupleNo.a.train, tb = coupleNo.b.train;
    if (!ta || !tb || ta.track !== tb.track) coupleNo = null;
    else {
      const gap = Math.abs(ta.sFront - tb.sFront) - Math.max(ta.length, tb.length);
      if (gap > 8) coupleNo = null;
    }
  }
  if (couplePromptOpen() && couplePending) {
    if (!trains.includes(couplePending.ea) || !trains.includes(couplePending.eb)) {
      hideCouplePrompt();
      couplePending = null;
    }
  }
  BB('transfers');
  checkTransfers();
  clearYardExits();
  refreshDeleteButtons();
  BB('smoke');
  smoke.update(dt);
  BB('clouds');
  updateClouds(clouds, dt);
  BB('terrain');
  updateTerrainStream(camera.position.x, camera.position.z);
  BB('lod');
  updateTrackLod(camera.position.x, camera.position.z);
  updateTreeLod(camera.position.x, camera.position.z);
  BB('groundfx');
  updateGroundFx(camera, dt);
  BB('xmas');
  xmasFx.update(dt, performance.now() / 1000);
  BB('cull');
  updateCulling(scene, camera.position, dt);
  BB('birthday');
  birthdayFx.update(dt, trains);
  BB('america250');
  america250Fx.update(dt, trains, camera.position, weatherFx.state.dayness);
  updateUsgpLights(trains, weatherFx.state.dayness);

  // world life
  here();
  BB('river');
  riverFx.update(dt);
  BB('harbor');
  harborFx.update(dt);
  shipsFx.update(dt, boatRide, keys);
  // guards patrol / detect from wherever YOU are — walking, driving or flying
  {
    const sp = activeSpy ? spyPlayerXZ() : null;
    spyEvents = spyFx.update(dt, activeSpy, sp ? sp.x : 0, sp ? sp.z : 0);
  }
  agentFx.update(dt);
  if (nearPlaces(miningFx) || heldItemId === 'pickaxe' || heldItemId === 'diamond_pick') miningFx.update(dt);
  // mining: hold E near ore with pickaxe equipped
  if (mode === 'walk' && (heldItemId === 'pickaxe' || heldItemId === 'diamond_pick')
      && (keys.has('KeyE') || miningHold)) {
    player.worldPos(_pw);
    const node = miningFx.nearestNode(_pw.x, _pw.z, 4.5);
    if (node) {
      const got = miningFx.tickMine(dt, node, heldItemId === 'diamond_pick');
      if (got) {
        giveItem(got.item, false);
        bumpMission('mine', 1);
        toast(`${got.emoji || '⛏'} Mined ${got.item}! Added to your items.`, 4000);
        miningHold = false;
      }
    } else {
      miningFx.cancelMine();
      miningHold = false;
    }
  } else {
    miningFx.cancelMine();
    if (!keys.has('KeyE')) miningHold = false;
  }
  BB('roads');
  roadsFx.update(dt, trains.map(e => e.train), weatherFx.state.nightness, _pw.x, _pw.z);
  BB('attractions');
  if (nearPlaces(attractionsFx)) attractionsFx.update(dt);
  {
    const nearCota = nearSpot(cotaFx.center.x, cotaFx.center.z, 2800 * 2800);
    cotaFx.update(dt, nearCota, camera.position);
    if (cotaFx.paddock) {                                          // the paddock: its gate, TVs and effects, and security for anyone inside without a pass
      player.worldPos(_pw);
      cotaFx.paddock.update(dt, nearCota, _pw.x, _pw.z);
      if (nearCota && mode === 'walk') cotaFx.paddock.guard(_pw, ownsItem, { toast, moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); } });
    }
    // the pit walk (cotapitwalk.js): welcome and last call, and anyone left on the straight or in the pit lane once it
    // shuts is walked back to the fan zone
    if (cotaFx.pitWalk && nearCota && mode === 'walk') { player.worldPos(_pw); cotaFx.pitWalk.guard(_pw, { toast, moveTo: (x, y, z) => { player.group.position.set(x, y, z); player.vel.set(0, 0, 0); } }); }
    cotaBoard(nearSpot(cotaFx.center.x, cotaFx.center.z, 1900 * 1900));
  }
  BB('hadley');
  if (nearPlaces(hadleyFx)) hadleyFx.update(dt);
  BB('subway');
  subwayFx.update(dt);
  if (nearPlaces(secretMetroFx)) secretMetroFx.update(dt);
  if (nearPlaces(newYorkFx)) newYorkFx.update(dt, camera.position);
  BB('berth');
  if (mode === 'berth' || nearPlaces(berthFx)) berthFx.update(dt, weatherFx.state.dayness);
  if (mode === 'bullet' && bulletTrip) {
    const r = bulletLoungeFx.update(dt);
    if (r === 'arrive') finishBulletTrip();
    else if (bulletLoungeFx.getPhase() === 'choose') {
      // re-open dest menu a moment after close so kids can still pick a stop
      if (teleportMenuOpen()) bulletMenuWait = 0;
      else {
        bulletMenuWait += dt;
        if (bulletMenuWait > 1.2) {
          bulletMenuWait = 0;
          const items = bulletTrip.destOptions || [];
          if (items.length) {
            showTeleportMenu(items.map((it) => ({ name: it.name, state: it.state })), {
              title: '🚄 Bullet Express — where to?',
            });
          }
        }
      }
    }
  }
  if (mode === 'amtrak' && amtrakTrip) {
    const r = amtrakLoungeFx.update(dt);
    if (r === 'arrive') finishAmtrakTrip();
    else if (amtrakLoungeFx.getPhase() === 'choose') {
      if (teleportMenuOpen()) amtrakMenuWait = 0;
      else {
        amtrakMenuWait += dt;
        if (amtrakMenuWait > 1.2) {
          amtrakMenuWait = 0;
          const items = amtrakTrip.destOptions || [];
          if (items.length) {
            showTeleportMenu(items.map((it) => ({ name: it.name, state: it.state })), {
              title: '🚂 National Passenger — where to?',
            });
          }
        }
      }
    }
  }
  if (nearPlaces(amtrakFx)) amtrakFx.update(dt);
  BB('signals');
  signalsFx.update(dt, trains);
  BB('turntable');
  turntableFx.update(dt);
  BB('museum');
  if (nearPlaces(museumFx)) museumFx.update(dt);
  BB('eventgrounds');
  if (nearPlaces(eventGroundsFx)) eventGroundsFx.update(dt);
  updateTurntableSpin();
  BB('northwoods');
  if (nearPlaces(northwoodsFx)) northwoodsFx.update(dt);
  wildlifeFx.update(dt, trains.map(e => e.train), _pw.x, _pw.z);
  BB('ski');
  if (nearPlaces(skiFx)) skiFx.update(dt);
  BB('beach');
  if (nearPlaces(beachFx)) beachFx.update(dt);
  BB('hill');
  if (nearPlaces(hillFx)) hillFx.update(dt);
  if (nearPlaces(houstonFx) || (fairRide && fairRide.ride === houstonFx.city.ride)) houstonFx.update(dt, !!(fairRide && fairRide.ride === houstonFx.city.ride));
  legolandFx.update(dt, camera.position.x, camera.position.z);
  bigBoxFx.update(dt, camera.position.x, camera.position.z); monsterStandFx.update(camera.position.x, camera.position.z);
  { const pp = player.group.position; garageFx.update(dt, pp.x, pp.y, pp.z); fourSeasonsFx.update(dt, pp.x, pp.y, pp.z); saFx.update(dt, pp.x, pp.y, pp.z); apartmentsFx.update(dt, pp.x, pp.y, pp.z); neighborhoodsFx.update(dt, pp.x, pp.z); austinShopsFx.update(pp.x, pp.z); churchFx.update(dt, pp.x, pp.y, pp.z); }
  { const pg = player.group, onFoot = pg.parent === scene && mode === 'walk'; const pp = onFoot ? pg.position : camera.position;
    if (!onFoot && ferrariFx.seated) ferrariFx.standUp();
    ferrariFx.update(dt, pp.x, onFoot ? pp.y : -1e4, pp.z);
    if (onFoot) ferrariFx.guard(pp.x, pp.y, pp.z, (x, y, z) => { pg.position.set(x, y, z); player.vel.set(0, 0, 0); });
    if (!onFoot && mclarenFx.seated) mclarenFx.standUp();
    mclarenFx.update(dt, pp.x, onFoot ? pp.y : -1e4, pp.z);
    if (onFoot) mclarenFx.guard(pp.x, pp.y, pp.z, (x, y, z) => { pg.position.set(x, y, z); player.vel.set(0, 0, 0); }); }
  if (nearPlaces(galvestonFx)) galvestonFx.update(dt);
  if (nearPlaces(aspenFx)) aspenFx.update(dt);
  if (mode === 'golf' || nearPlaces(golfFx)) golfFx.update(dt);
  if (mode === 'kart' || nearPlaces(kartFx)) kartFx.update(dt);
  if (mode === 'car' || nearPlaces(carsFx)) carsFx.update(dt);
  if (mode === 'operate' || nearPlaces(constructionFx)) constructionFx.update(dt);
  workExtraFx.update(dt);
  BB('arizona');
  if (nearPlaces(arizonaFx)) arizonaFx.update(dt);
  if (nearPlaces(wyomingFx)) wyomingFx.update(dt);
  if (nearPlaces(montanaFx)) montanaFx.update(dt);
  tickAlaskaRegion(dt, camera.position.x, camera.position.z);
  BB('arena');
  if (nearPlaces(arenaFx)) arenaFx.update(dt);
  BB('wimberley');
  if (nearPlaces(wimberleyFx)) wimberleyFx.update(dt);
  BB('spacecenter');
  if (mode === 'rocket' || nearPlaces(spaceFx)) {
    const prevPh = spaceFx.getPhase();
    spaceFx.update(dt);
    const ph = spaceFx.getPhase();
    if (mode === 'rocket' && ph !== prevPh) {
      if (ph === 'dock') toast('🛰 Docked at the Orbital Lab! Press E to step onto the station.', 6500);
      if (ph === 'pad' && spaceFx.hasPassenger()) toast('🚀 Landed at Cape Texas! Press E to hop out.', 5500);
      if (ph === 'climb') toast('🚀 Liftoff!!!', 2500);
    }
  }
  BB('candy');
  if (nearPlaces(candyFx)) candyFx.update(dt);
  BB('cookie');
  if (nearPlaces(cookieFx)) cookieFx.update(dt);
  BB('crayola');
  if (nearPlaces(crayolaFx)) crayolaFx.update(dt);
  BB('lego');
  if (nearPlaces(legoFx)) legoFx.update(dt);
  BB('airisland');
  airIslandFx.update(dt, camera.position, fairRide ? fairRide.ride : null);
  if (fairRide && fairRide.ride.justArrived && airIslandFx.rides.includes(fairRide.ride)) { fairRide.ride.justArrived = false; exitRide(); }
  for (const l of lowerFx) { l.toast = toast; l.update(dt, camera.position); if (fairRide && fairRide.ride.justArrived && l.rides.includes(fairRide.ride)) { fairRide.ride.justArrived = false; exitRide(); } }
  BB('airports');
  if (mode === 'fly' || mode === 'heli' || nearAny(AIRPORTS) || nearAny(PUBLIC_AIRPORTS)) {
    airportsFx.update(dt, camera.position);   // (the little fields' ground crews only work near you: fieldservice.js)
    bigAirportsFx.update(dt, camera.position);
    workFx.update(dt);
    if (fairRide && fairRide.ride.justArrived) { fairRide.ride.justArrived = false; exitRide(); }
    updateShops();   // the Skyway has reached the other station: step out onto the platform
  }
  BB('mine');
  if (nearPlaces(mineFx)) mineFx.update(dt);
  BB('telluride');
  if (nearPlaces(tellurideFx)) tellurideFx.update(dt);
  if (nearSpot(mansionFx.mansionSpawn.x, mansionFx.mansionSpawn.z)) mansionFx.update(dt);
  if (nearPlaces(glassMansionsFx)) glassMansionsFx.update(dt);
  if (nearSpot(aspenMansionFx.bowlingPoint.x, aspenMansionFx.bowlingPoint.z)) aspenMansionFx.update(dt);
  { const pg = player.group, onFoot = pg.parent === scene; jackMansionFx.update(dt, onFoot ? pg.position.x : camera.position.x, onFoot ? pg.position.z : camera.position.z); }
  { const pg = player.group, onFoot = pg.parent === scene; collectionMansionFx.update(dt, onFoot ? pg.position.x : camera.position.x, onFoot ? pg.position.z : camera.position.z); }
  { const pg = player.group, onFoot = pg.parent === scene && mode === 'walk'; if (onFoot) displayFx.update(dt, pg.position.x, pg.position.y, pg.position.z); else displayFx.update(dt, camera.position.x, -1e4, camera.position.z); }   // 🗄️ display rooms
  if (jackSubwayFx) {
    jackSubwayFx.update(dt);
    if (jackSubwayFx.arrived) { jackSubwayFx.arrived = false; if (fairRide && fairRide.ride === jackSubwayFx.ride) { exitRide(); toast(jackSubwayFx.at === 1 ? "🚇 Jack's airfield. Mind the gold." : "🚇 Jack's Mansion. Welcome home.", 4000); } }
  }
  raceFeed.update(dt);                                             // 📺 the live race picture (only drawn while a screen wants it)
  raceScreens.update(dt);                                          // 📺 the phone's Race TV app, while it is open
  if (cotaFx.monorail) {                                           // 🚝 the TX Speedway Express monorail (cotamonorail.js): runs on its timetable
    cotaFx.monorail.update(dt);
    const tr = fairRide ? cotaFx.monorail.takeArrived(fairRide.ride) : null;
    if (tr) { exitRide(); toast(tr.at === 1 ? '🚝 Support Paddock. F3, F2, GT3 and Le Mans are this way. No pass needed.' : '🚝 Fan Zone. The shops, the Brick Blocks Store and the grandstand are this way.', 5000); }
    const stop = fairRide ? cotaFx.monorail.takeStop(fairRide.ride) : null;   // the Turn 15 stop: E gets off, or stay on
    // 📺 the race TVs in the cars: the live race while you ride (drawn only then), else the still card
    const onMono = !!(fairRide && cotaFx.monorail.trains.some((t) => t.ride === fairRide.ride));
    if (onMono) raceFeed.want();
    cotaFx.monorail.tv(raceFeed.texture, raceFeed.caption(), dt);
    if (stop) toast(`🚝 Turn 15 Fan Village. Press E to get off here, or stay on for ${stop.to} (leaves in ${Math.round(stop.wait)} s).`, 7000);
  }
  {                                                                // 🚌 the Paddock Shuttle and the Turn 15 Paddock (paddockbus.js, cota-paddock3.js)
    paddockBusFx.update(dt, camera.position);
    const ar = fairRide ? paddockBusFx.takeArrived(fairRide.ride) : null;
    if (ar) { exitRide(); toast(ar.at === 1 ? '🚌 Turn 15 Paddock! In through the back door: the Silver Arrow, the trophy, the cinema, the play zone and the rooftop deck.' : '🚌 Main paddock. The team motorhomes and the garages are this way.', 6000); }
    if (fairRide && paddockBusFx.riding(fairRide.ride)) raceFeed.want();
    else if (player.group.parent === scene && cotaFx.paddock3.wantsFeed(player.group.position.x, player.group.position.z)) raceFeed.want();
    else if (player.group.parent === scene && cotaFx.alpineSuite.wantsFeed(player.group.position.x, player.group.position.z)) raceFeed.want();
    paddockBusFx.tv(raceFeed.texture);
    const nw = cotaFx.paddock3.takeNews(); if (nw) toast(nw, 6000);
  }
  if (fairRide && cotaFx.y26 && cotaFx.y26.takeArrived(fairRide.ride)) exitRide();   // (The Circuit gondola, the COTALAND rides: cota2026.js)
  if (cotaFx.y26 && cotaFx.y26.takeNews) { const nw = cotaFx.y26.takeNews(); if (nw) toast(nw, 6000); }
  jackRailFx.update(dt, fairRide ? fairRide.ride : null, keys);
  if (jackWorkFx) jackWorkFx.update(dt, camera.position.x, camera.position.z);
  {
    const aboard = !!(fairRide && fairRide.ride === jackRoadFx.ride);
    if (aboard) { if (keys.has('KeyA')) jackRoadFx.sendTo(0); else if (keys.has('KeyD')) jackRoadFx.sendTo(1); }
    jackRoadFx.update(dt, aboard);
    if (jackRoadFx.takeArrived() && aboard && jackRoadFx.standingAt >= 0) { const k = jackRoadFx.standingAt; exitRide(); toast(k ? "🚐 Jack's Station. The stair and the little train are just ahead." : '🚐 Durango. The depot is down the line.', 4500); }
  }
  f1Fx.update(dt, camera.position.x, camera.position.z);
  homeDepotFx.update(dt, camera.position.x, camera.position.z);
  { const pp = player.group.position; supplyFx.update(dt, pp.x, pp.z, player); cargoDockFx.update(dt, pp.x, pp.z); cargoAirFx.update(dt, pp.x, pp.z); deliveryCentersFx.update(dt, pp.x, pp.z); freightYardsFx.update(dt, pp.x, pp.z); nightVansFx.update(dt, pp.x, pp.z); homeDeliveryFx.update(dt, pp.x, pp.y, pp.z); dealersFx.update(dt, pp.x, pp.z); acelaHallFx.update(dt, pp.x, pp.z); amazonSitesFx.update(dt, pp.x, pp.z); amazonFx.update(dt, pp.x, pp.z); }
  f1ShowFx.update(dt, camera.position.x, camera.position.z);
  if (nearPlaces(gameHideoutFx)) gameHideoutFx.update(dt);
  BB('military');
  if (nearPlaces(militaryFx)) militaryFx.update(dt);
  BB('crossings');
  crossingsFx.update(dt, crossingTrainFn, _pw.x, _pw.z);
  autoSpawner.update(dt);
  BB('racing team');
  if (nearPlaces(scuderiaFx)) scuderiaFx.update(dt);
  BB('drivein');
  if (nearPlaces(driveInFx)) driveInFx.update(dt);
  BB('movieset');
  if (nearPlaces(movieSetFx)) movieSetFx.update(dt);
  BB('farm');
  if (nearPlaces(farmFx)) farmFx.update(dt);
  BB('flight');
  updateFlight(dt);
  if (heliRide) updateHeli(dt);
  updateFerries(dt);
  updateAirTraffic(dt);
  updateAirliners(dt);
  updateDepartureBoards(dt);
  player.worldPos(_pw);
  BB('people');
  peopleFx.update(dt, trains, _pw);
  jobsFx.update(dt);
  sideFun.update(dt);
  checkJobDelivery();
  checkSpyMission(dt);
  BB('weather');
  // (the car you sit inside stays dry; rain runs down the glass of a cab you drive from)
  weatherFx.update(_tw.on && !_tw.done ? 0 : dt, _pw, camera, rig.mode === 'cab' ? player.riding : null, rig.mode === 'cab' && mode === 'drive');
  BB('nightlife');
  nightFx.update(weatherFx.state.nightness, dt, _pw);
  updateAviationLights(dt, weatherFx.state.nightness);
  BB('unlocks');
  checkUnlocks(dt);

  for (const pad of pads) {
    pad.gem.rotation.y += dt * 2.2;
    pad.gem.position.y = 2.6 + Math.sin(t * 2.4 + pad.x) * 0.3;
  }

  if (spawnMenuOpen() && currentPad) {
    player.worldPos(_pw);
    if (Math.hypot(currentPad.x - _pw.x, currentPad.z - _pw.z) > 12) hideSpawnMenu();
  }

  } catch (err) { reportFrameError(err); }

  // settle the body on frames where nothing walked it (seated, driving, posing)
  player.finishPose(dt);
  timeWarp.follow(player);

  // --- camera, HUD, map ----------------------------------------------------
  // Kept in its OWN guard, outside the logic block above, so a glitchy subsystem
  // can never stop the camera from following you or freeze the view.
  try {

  if (mode === 'fly' && flight && flight.manual && flight.speed > 1) {
    rig.follow(dt, flight.heading + Math.PI, 0.2, 1.4);   // chase cam trails the nose
  }
  if (mode === 'heli' && heliRide && Math.abs(heli.fwd || 0) > 1.5) {
    rig.follow(dt, heli.group.rotation.y + Math.PI, 0.2, 1.4);
  }
  if (mode === 'boat' && boatRide && Math.abs(boatRide.speed) > 0.8) {
    rig.follow(dt, boatRide.group.rotation.y + (boatRide.speed >= 0 ? Math.PI : 0), 0.22, 1.6);
  }
  if (mode === 'rocket' && spaceFx.hasPassenger()) {
    // gentle chase cam lag behind the climbing rocket
    const ph = spaceFx.getPhase();
    if (ph === 'climb' || ph === 'coast' || ph === 'return' || ph === 'land' || ph === 'countdown') {
      rig.follow(dt, 0, 0.08, 0.9);
    }
  }
  BB('rig');
  if (mode === 'golf') {
    golfGame.updateCamera(dt, focus);   // golf positions the camera & writes the ball into focus
  } else if (mode === 'kart') {
    kartGame.updateCamera(dt, focus);   // karting positions the camera & writes the kart into focus
  } else if (mode === 'f1watch') {
    vegasFx.updateCamera(dt, camera, focus);
  } else if (mode === 'car') {
    carGame.updateCamera(dt, focus);    // the street car positions the camera & writes itself into focus
  } else if (mode === 'operate') {
    constructionGame.updateCamera(dt, focus);   // the operator frames the machine & writes it into focus
  } else if (mode === 'berth') {
    // first-person from the berth pillow; the camera anchor lives in the cabin
    berthFx.cabInfo().group.getWorldPosition(focus);
    rig.update(dt, focus, berthFx.cabInfo());
  } else if (mode === 'drive' && activeEntry && driveInRoom) {
    const loco = activeEntry.train.loco;
    const base = loco.group.rotation.y + Math.PI;
    if (cabBase == null) {
      cabBase = base;
      rig.yaw = base;
    } else {
      let d = base - cabBase;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      rig.yaw += d;
      cabBase = base;
    }
    _v1.set(player.group.position.x, player.group.position.y + CAB_EYE, player.group.position.z);
    rig.mode = 'cab';
    rig.update(dt, focus, { group: loco.group, offset: _v1 });
  } else if (mode === 'inside' && player.riding && player.riding.interior && player.riding.interior.eye) {
    const car = player.riding, it = car.interior;
    const base = car.group.rotation.y;
    if (!insideFP) {
      // just stepped in: look along the car, level
      insideFP = true;
      rig.yaw = base + Math.PI;
      rig.pitch = 0.06;
      player.group.visible = false;
    } else if (insideCar === car && insideBase != null) {
      let d = base - insideBase;                       // the car turned under us: turn the view with it
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      rig.yaw += d;
    }
    insideBase = base; insideCar = car;
    const st = player.insideSeated;
    const eye = st ? (st.bed ? 1.0 : it.eye - 0.4) : it.eye;     // on a bed: propped up on the pillow
    _v1.set(player.group.position.x, it.floorY + eye, player.group.position.z);
    if (st && st.bed) _v1.z -= 0.25;                    // head on the pillow
    rig.mode = 'cab';
    car.group.getWorldPosition(focus);
    rig.update(dt, focus, { group: car.group, offset: _v1 });
  } else if (mode === 'cabin' && planeCabin.plane) {
    // first person inside the airliner: the view turns with the aeroplane
    const g = planeCabin.plane.plane, base = g.rotation.y;
    if (cabinBase != null) { let d = base - cabinBase; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; rig.yaw += d; }
    else { rig.yaw = base + (planeCabin.seated ? Math.PI : Math.PI * 0.35); rig.pitch = 0.05; }   // (seated: facing forward; just in at the door: looking across and down the aisle)
    if (planeCabin.seated && !cabinWasSeated) { rig.yaw = base + Math.PI; rig.pitch = 0.05; }   // sitting down (by a key, or buckled in for landing): face the seat in front
    cabinWasSeated = !!planeCabin.seated;
    cabinBase = base;
    planeCabin.eye(_v1);
    rig.mode = 'cab';
    g.getWorldPosition(focus);
    rig.update(dt, focus, { group: g, offset: _v1 });
  } else if (mode === 'bullet') {
    // first-person inside the Bullet Express lounge
    bulletLoungeFx.cabInfo().group.getWorldPosition(focus);
    rig.update(dt, focus, bulletLoungeFx.cabInfo());
  } else if (mode === 'amtrak') {
    amtrakLoungeFx.cabInfo().group.getWorldPosition(focus);
    rig.update(dt, focus, amtrakLoungeFx.cabInfo());
  } else if (mode === 'fairride' && raceTv.on && inGrandstand() && raceTv.live()) {
    raceTv.update(dt, camera, focus);                          // 📺 the TV cameras follow the battle
  } else if (mode === 'fairride' && fairRide && fairRide.ride.eye) {
    // a ride you look out of from your seat (the mine train): first person, and the view turns with the car
    const g = fairRide.mount, base = g.rotation.y;
    if (fairRide.base == null) { rig.yaw = base + Math.PI; rig.pitch = 0.05; }
    else { let d = base - fairRide.base; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; rig.yaw += d; }
    fairRide.base = base;
    rig.mode = 'cab';
    g.getWorldPosition(focus);
    rig.update(dt, focus, { group: g, offset: fairRide.ride.eye });
  } else if (mode === 'rocket' && spaceFx.hasPassenger()) {
    // follow the rocket body (a bit above the engines so you see the whole stack)
    focus.copy(spaceFx.rocketGroup.position);
    focus.y += 30;
    rig.update(dt, focus, null);
  } else {
    if (mode === 'atv' && dsFx) dsFx.focus(focus);
    else if (mode === 'drive' && activeEntry) focus.copy(activeEntry.train.loco.group.position);
    else if (mode === 'boat' && boatRide) {
      focus.copy(boatRide.group.position);
      focus.y += boatRide.helm.y * 0.55;
    } else player.worldPos(focus);
    rig.update(dt, focus, mode === 'drive' && activeEntry && driveCam === 'cab'
      ? { group: activeEntry.train.loco.group, offset: activeEntry.train.loco.cabPos } : null);
  }

  if (mode !== 'cabin') { cabinBase = null; cabinWasSeated = false; }
  if (insideFP && !(mode === 'inside' && player.riding && player.riding.interior && player.riding.interior.eye)) {
    insideFP = false; insideBase = null; insideCar = null;
    if (mode === 'walk' || mode === 'inside' || mode === 'ride') player.group.visible = true;
    if (mode === 'inside') rig.mode = 'chase';
  }

  sun.position.copy(focus).add(sunOffset);
  sun.target.position.copy(focus);

  // headlight: dark out → full beam, daylight → off (only while you're driving)
  if (headlight.visible) {
    const night = 1 - weatherFx.state.dayness;            // 0 = noon … 1 = deep night
    headlight.intensity = Math.max(0, (night - 0.4) / 0.6) * headlightMax;
  }

  // flashlight: on while walking, riding, or inside a car. Off in the cab and in planes.
  {
    const hold = mode === 'walk' || mode === 'ride' || mode === 'inside' || mode === 'berth';
    const lit = flashWant && hold;
    flash.visible = lit;
    flashFill.visible = lit;
    flash.intensity = lit ? 75 : 0;
    flashFill.intensity = lit ? 6 : 0;
    flashBody.material.emissive.setHex(lit ? 0x3a2a10 : 0x000000);
    flashLens.material.emissive.setHex(lit ? 0xfff1c2 : 0x000000);
    if (lit) {
      _flashDir.copy(focus).sub(camera.position);
      if (_flashDir.lengthSq() < 0.04) _flashDir.set(-Math.sin(rig.yaw), -0.15, -Math.cos(rig.yaw));
      _flashDir.normalize();
      flash.position.copy(focus);
      flash.position.y += 1.15;
      flash.position.addScaledVector(_flashDir, 0.45);
      flash.target.position.copy(flash.position).addScaledVector(_flashDir, 16);
      flashFill.position.copy(flash.position);
    }
  }

  BB('scan');
  scanInteractions();
  tickEventProgress(dt);
  BB('location');
  updateLocation();
  clockTick += dt;
  if (clockTick > 0.4) {
    clockTick = 0;
    setClock(formatGameTime(weatherFx.state.timeOfDay));
    if (scheduleOpen()) refreshArrivals();
    if (dsScheduleOpen()) refreshDsSchedule();
    refreshDsRadio();
  }
  if (mode === 'drive' && activeEntry) {
    const train = activeEntry.train;
    setTrainPanel(activeEntry.def.name, train.speedMph(), train.throttleNotch, train.reverse,
      keys.has('Space') || train.emergency, nextStopLine(train));
    const parts = [];
    if (activeEntry.def.mainOnly && train.track !== tableWB && train.track !== tableEB) {
      parts.push('🚄 Off the high-speed main — crawling!');
    }
    const lim = speedLimitFor(train);
    if (lim && train.speedMph() > lim + 2) parts.push(`⚠ SPEED LIMIT ${lim} — slow down!`);
    if (PHYS.mode === 'realistic' && train.fx) {
      if (train.derailed) parts.push('💥 Derailed. R puts the train back on the rails');
      else if (train.slipping) parts.push('⚠ WHEEL SLIP: ease off, or hold F for sand');
      else if (train.rough > 0.05) parts.push(`⚠ Curve: comfortable at ${Math.round(curveSpeeds(train.fx.kappa[0]).comfy * 2.237)} mph`);
      if (train.consist && train.consist.cyl[train.cars.length - 1] > 0.05 && !keys.has('Space') && !train.emergency) parts.push('brakes releasing…');
    }
    const ahead = junctionAhead(train, 600);
    if (ahead) parts.push(`J — ${ahead.junction.name} (${Math.round(ahead.dist)}m): ${ahead.junction.state === 'branch' ? '➜ ' + ahead.junction.branchLabel : 'MAIN'}`);
    if (!ttSpinning && activeEntry && Math.hypot(train.loco.group.position.x - turntableFx.x, train.loco.group.position.z - turntableFx.z) < turntableFx.radius + 2.5) {
      parts.push('J — spin the turntable!');
    }
    if (Math.abs(train.v) < 0.6) parts.push(driveInRoom ? 'WASD walk · ↑↓ throttle · E climb down · C outside' : 'E — climb down · C — inside the engine · T — autopilot');
    setPrompt(parts.join('  ·  '));
  } else if (mode === 'ride') {
    const entry = player.riding ? entryOfCar(player.riding) : null;
    if (entry) setTrainPanel(entry.def.name, entry.train.speedMph(), null, false, false, nextStopLine(entry.train));
    setPrompt(entry && Math.abs(entry.train.v) < 2 ? 'E — hop off · T — take the controls · C — change seat' : '');
  } else if (mode === 'inside') {
    const entry = player.riding ? entryOfCar(player.riding) : null;
    if (entry) setTrainPanel(entry.def.name, entry.train.speedMph(), null, false, false, nextStopLine(entry.train));
    setPrompt(nearBerth(player.riding)
      ? '🛏 F — climb into your sleeper berth!  ·  E — step off'
      : player.insideSeated
        ? (player.insideSeated.bed ? 'C — get up · mouse — look around' : 'C — stand up · enjoy the view!')
        : (player.riding && player.riding.kind === 'sleeper'
          ? 'WASD — walk the train · C — lie down on a bed · doors at the car ends · E — step off'
          : player.riding && player.riding.snack ? 'WASD — walk the train · F at the counter — get a snack · C — sit · E — step off'
          : 'WASD — walk the train · C — sit · doors at the car ends · E — step off'));
  } else if (mode === 'berth') {
    const train = inBerth && inBerth.entry.train;
    setTrainPanel('Texas Eagle 🛏', train ? train.speedMph() : 0, null, false, false);
    setLocation('Aboard the Texas Eagle');
    setPrompt('🛏 Sleeper berth — Mouse: look around · E: get up');
  } else if (mode === 'bullet') {
    const dest = bulletLoungeFx.getDest();
    const ph = bulletLoungeFx.getPhase();
    setTrainPanel('🚄 Bullet Express', ph === 'travel' ? 220 : 0, null, false, false);
    setLocation(dest ? `Express → ${dest.name}` : 'Bullet Express Lounge');
    setPrompt(ph === 'choose'
      ? '🚄 Pick a station on the menu · E cancel'
      : ph === 'travel'
        ? '🚄 High-speed run — scenery whipping past!'
        : '🚄 Arriving…');
  } else if (mode === 'amtrak') {
    const dest = amtrakLoungeFx.getDest();
    const ph = amtrakLoungeFx.getPhase();
    setTrainPanel('🚂 National Passenger Express', ph === 'travel' ? 110 : 0, null, false, false);
    setLocation(dest ? `National Passenger → ${dest.name}` : 'National Passenger Waiting Lounge');
    setPrompt(ph === 'choose'
      ? '🚂 Pick a destination · E cancel'
      : ph === 'travel'
        ? '🚂 Rolling through the countryside…'
        : '🚂 Arriving…');
  } else if (mode === 'fairride') {
    setTrainPanel(null);
    if (inGrandstand() && raceTv.on && raceTv.live()) setPrompt(`${raceTv.caption()}  ·  C next camera · E leave`);
    else setPrompt(fairRide ? (fairRide.ride.little ? jackRailFx.promptFor(fairRide.ride.little) : fairRide.ride.jackVan ? "🚐 red minivan — it drives itself.  A to Durango · D to Jack's Station · E hop off" : `${fairRide.ride.emoji} ${fairRide.ride.name} — enjoy the ride!  ·  E hop off · Mouse look around${inGrandstand() && raceTv.live() ? ' · C 📺 Race TV' : ''}`) : '');
  } else if (mode === 'golf') {
    setTrainPanel(null);
    setPrompt('');   // the golf scoreboard is the HUD now
  } else if (mode === 'kart') {
    const st = kartGame.state();
    setTrainPanel('🏎 Go-Kart', st.speedMph, null, false, st.braking);
    setPrompt(st.prompt);
  } else if (mode === 'f1watch') {
    setTrainPanel('🏎 Las Vegas GP', 0, null, false, false);
    setLocation('Las Vegas Grand Prix');
    setPrompt('🏎 Watching the race · C change camera · E leave');
  } else if (mode === 'car') {
    const st = carGame.state();
    setTrainPanel('🚗 ' + st.name, st.speedMph, null, false, st.braking);
    setPrompt(st.prompt);
  } else if (mode === 'operate') {
    const st = constructionGame.state();
    setTrainPanel(st.title, st.speedMph, null, false, st.braking);
    setPrompt(st.prompt);
  } else if (mode === 'fly' && flight && flight.manual) {
    const mph = Math.round(flight.speed * 2.237);
    const ftAlt = Math.round(Math.max(0, flight.plane.position.y -
      heightAt(flight.plane.position.x, flight.plane.position.z)) * 3.28);
    // the instrument panel is the pilot's display now — keep the corner panel off
    setTrainPanel(AERO_FLIGHT ? null : (flight.plane.userData.planeName || 'Your plane'), mph,
      Math.round(flight.throttle * 8), false, flight.brake);
    updateInstruments({
      speed: flight.speed, altFt: ftAlt, vs: flight.vel ? flight.vel.y : flight.speed * Math.sin(flight.pitch),
      headingRad: flight.heading, pitchRad: flight.pitch, rollRad: flight.roll,
      aoa: flight.aoa, g: flight.g, throttle: flight.throttle, stall: flight.stall,
      flaps: flight.flaps, gearDown: !flight.airborne || flight.speed < 8,
    });
    const asTxt = flight.antiStall ? (flight.protecting ? ' · ANTI-STALL' : ' · N anti-stall on') : ' · anti-stall OFF';
    const flapTxt = flight.hard ? (flight.flaps ? ' · flaps DOWN' : ' · F flaps') : '';
    if (flight.airborne) {
      const glide = flight.hard && ((flight.damage.wingL >= 2 && flight.damage.wingR >= 2) || flight.damage.engine >= 2);
      if (glide) setPrompt(`🛟 GLIDING — ${ftAlt} ft · ${mph} mph  ·  ←→ steer toward a runway · ↑ to flare · land gently!`);
      else setPrompt(`✈ ${ftAlt} ft · ${mph} mph  ·  ↑↓ climb / dive · ←→ turn · Space slow${asTxt}${flapTxt} · J parachute`);
    } else {
      setPrompt(flight.speed > ROTATE_SPEED
        ? `🛫 ${mph} mph — pull ↑ to take off!  ·  ←→ steer · Space brake${flapTxt}`
        : `🛩 Taxiing · ${mph} mph  ·  W faster · ←→ steer · build speed then ↑ to fly${flapTxt} · E hop out`);
    }
  } else if (mode === 'cabin' && planeCabin.plane) {
    const f = planeCabin.plane;
    const mph = Math.round((f.v || 0) * 2.237);
    const ftAlt = Math.round(Math.max(0, f.plane.position.y - heightAt(f.plane.position.x, f.plane.position.z)) * 3.28);
    const destCity = f.toId === 'ny' ? 'NEW YORK' : (bigAirportsFx.byId[f.toId] ? bigAirportsFx.byId[f.toId].city : '?');
    setTrainPanel(f.plane.userData.planeName || 'Airliner', mph, null, false, false);
    setPrompt(inflightFx.prompt() || planeCabin.prompt({ parked: f.phase === 'park', arrived: cabinArrived, status: f.phase === 'park' ? '' : `to ${destCity} · ${ftAlt} ft · ${mph} mph` }));
  } else if (mode === 'fly' && riddenAirliner) {
    const f = riddenAirliner;
    const mph = Math.round((f.v || 0) * 2.237);
    const ftAlt = Math.round(Math.max(0, f.plane.position.y -
      heightAt(f.plane.position.x, f.plane.position.z)) * 3.28);
    const destCity = f.toId === 'ny' ? 'NEW YORK' : (bigAirportsFx.byId[f.toId] ? bigAirportsFx.byId[f.toId].city : '?');   // (the New York shuttle has no big-airport entry)
    setTrainPanel(f.plane.userData.planeName || 'Airliner', mph, null, false, false);
    setPrompt(f.phase === 'park'
      ? `✈ Boarding — next stop ${destCity}  ·  sit back, the crew will close the doors soon!`
      : `✈ Riding to ${destCity} · ${ftAlt} ft · ${mph} mph  ·  E — ask the crew`);
  } else if (mode === 'heli' && heliRide) {
    const ft = Math.round(Math.max(0, heli.group.position.y -
      heightAt(heli.group.position.x, heli.group.position.z)) * 3.28);
    setTrainPanel('Your Helicopter', Math.round(Math.abs(heli.fwd || 0) * 2.237), null, false, false);
    setPrompt(heli.autoLand
      ? `🚁 Auto-landing… ${ft} ft`
      : `🚁 ${ft} ft  ·  Space/↑ up · Shift/↓ down · W/S fly · A/D turn · E land`);
  } else if (mode === 'boat' && boatRide) {
    const mph = Math.round(Math.abs(boatRide.speed) * 2.237);
    setTrainPanel(boatRide.name, mph, null, false, false);
    setPrompt(`${boatRide.emoji} ${mph} mph  ·  W/S throttle · A/D steer · E hop onto the deck`);
  } else if (mode === 'rocket' && spaceFx.hasPassenger()) {
    const ph = spaceFx.getPhase();
    const ft = Math.round(Math.max(0, spaceFx.rocketGroup.position.y - spaceFx.pad.y) * 3.28);
    setTrainPanel('Cape Texas Rocket', null, null, false, false);
    if (ph === 'countdown') setPrompt('🚀 COUNTDOWN — engines hot… hang on!');
    else if (ph === 'climb' || ph === 'coast') setPrompt(`🚀 ${ft} ft — flying to the Orbital Lab…`);
    else if (ph === 'dock') setPrompt('🛰 DOCKED — Press E to step onto the space station!');
    else if (ph === 'return' || ph === 'land') setPrompt(`🚀 ${ft} ft — heading home to Cape Texas…`);
    else if (ph === 'pad') setPrompt('🚀 Landed! Press E to hop out');
    else setPrompt('🚀 Rocket ride — E when docked or landed');
  } else if (mode === 'bus' && dsFx) {
    setTrainPanel('Durango Bus', null, null, false, false);
    setLocation('Durango');
    setPrompt(dsFx.busPrompt());
  } else {
    setTrainPanel(null);
  }
  // the six-pack only shows while you're hand-flying a plane
  setInstrumentsVisible(mode === 'fly' && !!flight && !!flight.manual);

  BB('map');
  player.worldPos(_pw);
  updateMap(
    trains.map(e => ({
      x: e.train.loco.group.position.x, z: e.train.loco.group.position.z,
      yaw: e.train.loco.group.rotation.y + (e.train.v < -0.05 ? Math.PI : 0),
      color: e.def.color,
      active: (mode === 'drive' && e === activeEntry) || !!(player.riding && e.train.cars.includes(player.riding)),
      name: e.def?.name || '',
    })),
    { x: _pw.x, z: _pw.z },
    junctions.map(j => ({
      x: j.x, z: j.z, branch: j.state === 'branch', name: j.name, label: j.branchLabel,
    })),
    (mode === 'drive' && activeEntry) ? activeEntry.train.loco.group.rotation.y
      : (player.riding ? player.riding.group.rotation.y : player.facing),
  );
  if (airMapVisible()) {
    const paths = [], planeDots = [];
    if (flight) {
      const pts = flightMapPts(flight);
      if (pts) paths.push({ pts, color: 'rgba(80,220,255,0.85)', width: 2 });
      else if (flight.trail && flight.trail.length > 1)
        paths.push({ pts: flight.trail, color: 'rgba(80,220,255,0.7)', width: 2, dash: [5, 4] });
      planeDots.push({
        x: flight.plane.position.x, z: flight.plane.position.z, kind: 'player',
        name: flight.plane.userData.planeName || 'Your plane',
      });
    }
    for (const f of ferries) {
      const pts = flightMapPts(f);
      if (pts) paths.push({ pts, color: 'rgba(255,255,255,0.5)', width: 1.5, dash: [4, 3] });
      planeDots.push({
        x: f.plane.position.x, z: f.plane.position.z, kind: 'ferry',
        name: f.plane.userData.planeName || '',
      });
    }
    for (const f of airTraffic) {
      planeDots.push({ x: f.plane.position.x, z: f.plane.position.z, kind: 'ferry', name: '' });
    }
    for (const f of airliners) {
      planeDots.push({
        x: f.plane.position.x, z: f.plane.position.z,
        kind: f === riddenAirliner ? 'player' : 'airliner',
        name: f.phase === 'fly' ? (f.plane.userData.planeName || '') : '',
      });
    }
    const airCounts = Object.fromEntries(Object.entries(airportsFx.fleets).map(([k, v]) => [k, v.length]));
    for (const id of HUB_IDS) airCounts[id] = airliners.filter(a => a.phase === 'park' && a.atId === id).length;
    updateAirMap(paths, planeDots, airCounts, { x: _pw.x, z: _pw.z });
  }

  // multiplayer: publish you (what you wear, what you are in), smooth friends
  if (IS_MP && isMultiplayerActive()) {
    publishPose(mpMyPose());
    updateRemoteAvatars(dt);
  }

  try { inspector.update(dt); pumpPictures(); } catch (e) { /* (a picture that will not draw just stays the painted one) */ }
  } catch (err) { reportFrameError(err); }

  // The render itself is guarded too: if it ever throws we log it instead of
  // letting the loop die. (GPU context-loss is handled separately, up top.)
  try {
    BB('render');
    if (mode === 'berth') berthFx.renderView(renderer, scene);
    if (mode === 'drive' && driveInRoom && cabRoom && activeEntry) {
      cabRoom.renderViews(renderer, scene, activeEntry.train);
    }
    gfx.update(dt);
    // inside an aeroplane the ambient-occlusion pass reads the land outside through the cabin walls (a faint ghost
    // of the airport over the bins), so it sits out while you are aboard
    if (!window.__tcnmNoRender) gfx.render(dt, mode === 'cabin' ? { noAO: true } : undefined);
    BB('end');
  } catch (err) { reportFrameError(err); }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm up the GPU while the loading screen is still up: three.js uploads each
// mesh the FIRST time it's drawn, so without this the game freeze-hitches at
// random moments while exploring (every new area scrolling into view = a big
// upload). One render with culling off pushes everything to the card now.
status('Warming up the graphics card…'); await breathe();
{
  // Get every material's shader ready now, so nothing stutters the first time it comes into view.
  // This used to draw the whole world once with nothing left out, which also sent every model and
  // every picture in the game to the graphics card at the same moment (about 0.8 GB of shapes and
  // 1.3 GB of pictures). That one frame was the most memory the game ever used and it crashed the
  // loader on machines without much. compile() prepares the shaders and sends nothing else: models
  // and pictures now go to the card as they first come into view.
  gfx.update(0);   // builds the sky reflections first, so materials compile in their final form
  // A very big mesh that asks never to be skipped is drawn from everywhere in the world, even with your back to it
  // (one of 1.8 million triangles, along the whole Durango & Silverton, was): let the camera's view decide for those.
  scene.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.frustumCulled && m.geometry && m.geometry.attributes.position && m.geometry.attributes.position.count > 400000) { m.geometry.computeBoundingSphere(); m.frustumCulled = true; } });
  renderer.compile(scene, camera);
}

document.getElementById('loading').remove();
frame();
// first visit only: "Start" on its last page remembers it (hud.js hideHowTo); the How to play button still opens it
let howtoSeen = false; try { howtoSeen = localStorage.getItem('tcnm_howto') === '1'; } catch (e) {}
if (!howtoSeen) showHowTo(0);
{
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'How to play';
  btn.className = 'hud-tool';
  btn.onclick = () => showHowTo(0);
  (document.getElementById('hud-tools') || document.body).appendChild(btn);
}
{
  // Train physics: Realistic (weight, wheel slip, brakes that take time, coupler slack, curve speed) or Simple (as the
  // game always was). Remembered. Realistic is the default, with derailing switched off: a young driver gets the heavy
  // feel and the warnings, and a curve taken too fast gives a rough ride, not a wreck, unless they ask for wrecks.
  try { const m = localStorage.getItem('tcnm_train_physics'); if (m === 'simple' || m === 'realistic') PHYS.mode = m; PHYS.derail = localStorage.getItem('tcnm_train_derail') === '1'; } catch (e) { /* no storage */ }
  const btn = document.createElement('button'), btn2 = document.createElement('button');
  btn.type = btn2.type = 'button'; btn.className = btn2.className = 'hud-tool';
  const show = () => {
    btn.textContent = '🚂 Train physics: ' + (PHYS.mode === 'realistic' ? 'Realistic' : 'Simple');
    btn2.textContent = '💥 Derailing: ' + (PHYS.derail ? 'On' : 'Off');
    btn2.style.display = PHYS.mode === 'realistic' ? '' : 'none';
  };
  btn.onclick = () => {
    PHYS.mode = PHYS.mode === 'realistic' ? 'simple' : 'realistic';
    try { localStorage.setItem('tcnm_train_physics', PHYS.mode); } catch (e) { /* no storage */ }
    if (PHYS.mode === 'simple') for (const e of trains) { if (e.train.derailed) e.train.rerail(); e.train.dropFx(); e.train.place(); }
    show();
    toast(PHYS.mode === 'realistic' ? 'Train physics: Realistic. Trains have weight: start gently, brake early, mind the curves.' : 'Train physics: Simple. Trains drive as they always did.', 4500);
  };
  btn2.onclick = () => {
    PHYS.derail = !PHYS.derail;
    try { localStorage.setItem('tcnm_train_derail', PHYS.derail ? '1' : '0'); } catch (e) { /* no storage */ }
    show();
    toast(PHYS.derail ? 'Derailing is on: far too fast round a curve and the train comes off. R puts it back.' : 'Derailing is off: too fast round a curve is only a rough ride.', 4500);
  };
  show();
  const tools = document.getElementById('hud-tools') || document.body;
  tools.appendChild(btn); tools.appendChild(btn2);
}
{
  // Graphics quality: Ultra → High → Medium (reloads the game to apply)
  const btn = document.createElement('button');
  btn.type = 'button';
  const label = { ultra: 'Ultra', high: 'High', medium: 'Medium' };
  btn.textContent = '✨ Graphics: ' + label[GFX.quality];
  btn.className = 'hud-tool';
  btn.onclick = () => {
    const next = GFX.levels[(GFX.levels.indexOf(GFX.quality) + 1) % GFX.levels.length];
    if (confirm('Switch graphics to ' + label[next] + '? The game will reload.')) setQuality(next);
  };
  (document.getElementById('hud-tools') || document.body).appendChild(btn);
}

// every older-style city building, folded into a few meshes per neighbourhood
const cityBatch = batchCityStatics(scene);

// Bandera and Lamy: rails and ties are ready before the first frame, not streamed in after you arrive
warmTrack(1650, -150, 420, 70);
warmTrack(450, -257, 420, 70);

// debug handle (open the browser console and poke around)
// the work room in Jack's Mansion: live cameras, maps, radio, schedule (made last: it reads everything else)
jackWorkFx = buildJackWorkroom(scene, {
  renderer, heightAt, floorY: jackMansionFx.floorY, screens: jackMansionFx.screens, dsRail, yards: specialYards,
  trains: () => trains, ds: () => dsFx, dayness: () => weatherFx.state.dayness,
  crossings: () => roadsFx.crossingSpots, addBlocker,
});

gfx.night.wire({ trains, groundAt: groundHeightAt, headlight });   // lamp pools, headlight beams, marker lights (gfx/nightlights.js)
window.TCNM = {
  cruiseFx, raceTv, raceFeed, raceScreens,
  get nearestAction() { return nearestAction; },   // (test hook: what E would do now)
  buildingRewards,                    // 🏡 building prizes won from events (buildrewards.js): has(id), grant(id), owned()
  missions: missionBoard,             // 🎯 the mission board (missions.js); registerAgent(def) for the secret agent job
  f1Fx, f1Cars, f1ShowFx, homeDepotFx, supplyFx, cargoDockFx, cargoAirFx, deliveryCentersFx, freightYardsFx, freightTrainsFx, nightVansFx, homeDeliveryFx, stockTagsFx, church: churchFx,
  tag: tagGame, alaska: alaskaFx, newYorkFx,
  places: { items: () => teleportItems(), go: (name) => teleportPick(name), coords: teleportCoords }, trainTimes,
  roadsFx,                            // the roads and their traffic (roads.js): .roads[i] = { id, table, vehicles, crossings, divided }
  autoSpawner, autoSpawnTrain, removeAutoSpawned, traffic, specialYards, setMode,
  yardRest, yardWake, yardCounts, yardSummary, yardMoves,
  // test rig: bring the far-object culler up to date without drawing frames
  settleCull(n = 12) { scene.updateMatrixWorld(true); for (let i = 0; i < n; i++) updateCulling(scene, camera.position, 3); },
  cityBatch,
  gfx, diag: trackDiag, mapDump, blockerDiag, overlap: overlapDiag, tableHeart,
  scene, camera, player, trains, spawnConsist, removeTrain, stations, pads,
  tableWB, tableEB, tableShort, tableHigh, spurs, yards, sidings, junctions, setJunction,
  checkTransfers, rig, renderer, sun, ROSTER, ENGINES, CARS, NpcController, stopsFor,
  attachCar, subwayFx, unlocked, signalsFx, turntableFx, weatherFx, townsFx, trailheadsFx, get dsFx() { return dsFx; }, dsRail, dsLay, jackMansionFx, collectionMansionFx, displayFx, jackSubwayFx, jackRailFx, jackRoadFx, get jackWorkFx() { return jackWorkFx; },
  peopleFx, discovered, airportsFx, startFlight, startManualFlight, updateFlight, getFlight: () => flight,
  jobsFx, openStore, buyItem, addCoins, setActiveJob, get coins() { return coins; }, getActiveJob: () => activeJob,
  spyFx, agentJob: agentFx, getSpy: () => activeSpy, setSpy: setActiveSpy, spyStage, spyTier,
  get spyRank() { return spyRank; }, set spyRank(v) { spyRank = v; },
  shopping, applePay: applePayFx, inflight: inflightFx, ownsItem, backpackItems, inspector, wearItem, giveItem, SHOP_ITEMS, jacksRail, airTraffic, bigAirportsFx, airIslandFx, airliners, boardAirliner, planeCabin, enterCabin, exitCabin, departCabin, getMode: () => mode, tickets: ticketsFx, work: workFx, lowerFx, getRidden: () => riddenAirliner, PUBLIC_AIRPORTS,
  crossingsFx, isTrainNearFn, crossingTrainFn, discoverSpots, heightAt, groundHeightAt, militaryFx, ferries, planeIdle, trackLodStats, treeLodStats, updateTrackLod, updateTreeLod, cullStats,
  step: () => { stepping = true; try { frame(); } finally { stepping = false; } },
  get screened() { return screened; }, setScreened: (v) => { screened = v; }, suitcase, ownedShirts, packShirt, unpackSuitcase,
  getNearest: () => nearestAction && nearestAction.label,
  buildFlightPath, buildAirlinerPath, gateOps, nyAirport: newYorkFx.airport,   // (New York's airport, for dev/airport)
  attractionsFx, boardRide, exitRide, taxiFx, escortFx, escortWhen, driverRidesFx, paddockBusFx, taxiMap, taxiKey, houstonFx, legolandFx, bigBoxFx, monsterStandFx, gingerFx, fourSeasons: fourSeasonsFx, saFx, apartmentsFx, neighborhoodsFx, amazonFx, amazonSitesFx, dealersFx, acelaHallFx, robotaxiGarage: garageFx, ferrariLounge: ferrariFx, mclarenLounge: mclarenFx, austinShops: austinShopsFx, austinFanFx, lamyFx, getFairRide: () => fairRide, badges: () => badgesFx, cotaFx, mtnRoadFx,
  mp: { sync: (list) => syncRemotePlayers(list), update: (dt) => updateRemoteAvatars(dt), avatars: remoteAvatars, myPose: () => mpMyPose(), stats: () => getNetStats() },
  getLook: () => look, applyLook: (l) => { Object.assign(look, l); player.applyLook(look); saveLook(); }, openCharacterMenu,
  placeConsist, makeTaggedCars, autopilotFor,   // (trailer and test rig)
  get activeEntry() { return activeEntry; }, get stalledGone() { return stalledGone; }, stopsForEntry, npcStops, get stalledMoved() { return stalledMoved; }, serviceTables,
  get mode() { return mode; },
  wildlifeFx, headlight, nightFx, photoMode, enterDrive,
  setHeadlightMax: (v) => { headlightMax = v; },
  golfFx, golfGame,
  kartFx, get kartGame() { return kartGame; }, cotaKartGame,
  carsFx, carGame,
  constructionFx, constructionGame,
  birthdayFx, summonBirthdayTrain, setBirthdayText, getBirthdayText,
  america250Fx, isAmerica250Season, boardAmerica250, xmasFx,
  multiplayer: IS_MP ? MP_SESSION : null,
  remoteAvatars,
  mpChatUI,
};
