import { initPhone, presentTicket, hasBookedTicket } from "./phone.js";
initPhone();
// Before adding to this game, read AGENTS.md at the top of the repository: how to build trains, cities,
// terrain and people at this quality, and how to test them.
// main.js — TCNM Railway: init, game loop, modes (walk / ride / drive),
// double-track main + branches + spurs + yards, spawnable trains & cars,
// autopilot, junctions, teleport, minimap, river/roads/attractions/subway.
import { initRealism } from './gfx/realism.js';
import { facadeBox, facadeMaterial, batchCityStatics } from './gfx/city.js';
import { GFX, setQuality } from './gfx/settings.js';
import { trackDiag, mapDump, blockerDiag, overlapDiag } from './gfx/diag.js';
import * as THREE from 'three';
import {
  ROUTE_POINTS, SHORT_POINTS, HIGH_POINTS, JUNCTIONS, STATIONS, SPURS,
  TRESTLES, TUNNELS, ROADS, AUSTIN_GRID, SITES,
  WOODS_POINTS, SUMMIT_POINTS, COAST_POINTS, SOUTH_POINTS,
  TELLURIDE_POINTS, HERITAGE_POINTS, NORTHSTAR_POINTS, PECOS_POINTS,
  GULF2_POINTS, TROLLEY_POINTS, ASPEN_POINTS, ASPEN_SPUR_POINTS, HOUSTON2_POINTS, ARIZONA_POINTS, ARENA_POINTS, SPACEPORT_POINTS, AIRPORTS,
  WIMBERLEY_POINTS, UTAH_MAIN_POINTS, PACIFIC_POINTS, WYOMING_POINTS, MONTANA_POINTS, EAGLE_BYPASS_POINTS,
  PUBLIC_AIRPORTS, RIVER_POINTS, ZONES, WORLD, clampPlayableXZ,
} from './route.js';
import {
  buildHudson, buildHudsonTender, buildHudsonCoach, buildHEBLoco, buildHEBReefer, buildProduceCar,
  buildYellowLoco, buildYellowCoach,
  buildDaylightLoco, buildDaylightTender, buildDaylightCoach, buildDaylightObs,
} from './stock5.js';
import { buildRedFreightLoco, buildRedHopper, buildTNLoco, buildTNCoalHopper, buildTNGrainHopper, buildTNBoxcar } from './stock6.js';
import { buildGreenLoco, buildGreenHopper } from './stock7.js';
import { NEW_TRAIN_ROSTER, NY_SPECIAL_ROSTER, buildNySubwayCar } from './stock8.js';
import { LUXURY_ROSTER } from './luxury.js';
import { buildSnackCar, buildOldSnackCar, buildDSSnackCar } from './woodcoach.js';
import { buildJetFlat, buildF1Loco, buildF1Carrier, buildCandyLoco, buildCandyCar, buildCrusherLoco, buildMonsterFlat } from './stock4.js';
import { buildCandyFactory } from './candyfactory.js';
import { buildCookieFactory } from './cookiefactory.js';
import { buildCrayolaFactory } from './crayolafactory.js';
import { buildLegoFactory } from './legofactory.js';
import {
  buildLegoLoco, buildLegoBrickCar, buildLegoCoach, buildLegoCaboose, buildLegoConsist,
} from './legostock.js';
import { buildAirports } from './airports.js';
import { buildPublicAirports } from './bigairports.js';
import { shirtPrintTex } from './terminal.js';
import { buildBigMine } from './mine2.js';
import { buildTelluride } from './telluride.js';
import { buildMansion } from './mansion.js';
import { buildJacksRailway } from './jacksrail.js';
import { buildGlassMansions } from './glassmansions.js';
import { buildRealCrossings } from './crossings.js';
import { buildMilitaryBase, buildArmyLoco, buildTankFlat, buildMissileCar } from './military.js';
import { buildScuderia } from './scuderia.js';
import { buildDriveIn } from './drivein.js';
import { buildMovieSet } from './movieset.js';
import { buildVegas, buildVegasLoco, buildVegasCoach } from './vegas.js';
import { buildFarm } from './farm.js';
import { buildFarmLoco, buildGrainHopper, buildHayFlat, buildMilkTank } from './farmstock.js';
import { initTouchUI } from './touchui.js';
import { initInstruments, configInstruments, setInstrumentsVisible, updateInstruments } from './instruments.js';
import { TrackTable, OpenTrack, OffsetTrack, offsetLoopPoints, buildTrackMeshes, buildAlignment, fitProfile, updateTrackLod, trackLodStats, warmTrack } from './track.js';
import { createConnectors } from './connectors.js';
import { initWorld, addTerrainTrack, addWalkable, addBlocker, buildTerrain, buildScenery, buildSky, buildClouds, updateClouds, updateTerrainStream, warmTerrain, groundHeightAt, heightAt, heightRaw, autoBores, beginTrainDecks, addTrainDeck, trainCarUnder, dsBand } from './world.js';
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
import { buildRoads } from './roads.js';
import { buildAttractions } from './attractions.js';
import { buildCota } from './cota.js';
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
import { buildHouston } from './houston.js';
import { buildGalveston } from './galveston.js';
import { buildAspen } from './aspen.js';
import { buildAspenMansion } from './aspenmansion.js';
import { buildJackMansion, buildJackSubway } from './jackmansion.js';
import { buildJackRailway } from './jackrail.js';
import { buildJackRoad } from './jackroad.js';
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
import { buildWimberley } from './w