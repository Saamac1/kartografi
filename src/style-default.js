// Kartografin sisäänrakennettu paperityyli (RLML-kartografi.md K6, dataformaatit 9.6).
// Piirtäjän omat lajit ovat tavallisia `tiles.glyphs paper` -rivejä, jotka haetaan
// viimeisinä: pelin tai kartaston tyylin rivi voittaa ne, ja lajin voi vaihtaa
// kirjoittamatta piirtäjää. Nimi, jota ei ole missään, saa lajinsa nimen osista
// (rlml.js, guessKind).
//
// Rivit ovat piirtotavoittain, koska sama tile piirretään merikartalla ja luolassa eri
// tavoin (WATER on merikartalla vesi ja luolassa ulkopuoli).
(function () {
  'use strict';
  const KG = globalThis.KG = globalThis.KG || {};

  // merikartta (maps.theme sea): lajit dataformaattien luvusta 9.6
  const SEA = `tiles.glyphs paper
- WATER water
- SEA water
- GRASS grass
- SHRUBS shrubs
- BUSH shrubs
- FOREST conifer
- FOREST.conifer conifer
- FOREST.deciduous deciduous
- FOREST.palm palm
- FOREST.jungle deciduous
- FOREST.acacia deciduous
- CONIFER conifer
- DECIDUOUS deciduous
- PALM palm
- MOUNTAIN mountain
- HILL hill
- RIVER river
- TREASURE treasure
- KRAKEN kraken
- CLIFF cliff
- SAND beach
- BEACH beach
- HOUSE building
- BUILDING building
- RUINS ruins
- CASTLE_RUINS ruins
- SKULL_CAVE skullcave
- VOLCANO volcano
- MARSH marsh
- MOSS marsh
- REEDS reeds
- REED reeds
- SNOW snow
- ICE ice
- GLACIER ice
- FELL fell
- STONES stones
- SCREE stones
- LAVA lava
- ASH ash
- BASALT ash
- OBSIDIAN ash
- TRAIL grass
`;

  // luola ja laiva (maps.theme cave | ship): lajit, määreet ja symbolit luvusta 9.6
  const DUNGEON = `tiles.glyphs paper
- WALL solid rough
- WALL.moss solid rough pattern moss
- WALL.ornament solid straight pattern runes
- WALL.torch solid rough symbol torch
- ROCK solid rough
- FLOOR floor
- DOOR door
- DOOR.locked door locked
- STAIR.down stairs down
- STAIR.up stairs up
- CAVE_MOUTH exit
- SEA void
- WATER void
- VOID void
- RAIL solid straight thin
- HULL solid straight
- HULL.window solid straight symbol window
- HULL.port solid straight symbol port
- HULL.lantern solid straight symbol lantern
- DECK floor pattern planks
- CABIN floor pattern boards
- CRATE floor symbol crate
- HELM floor symbol helm
- GANGPLANK floor pattern gangplank
- GANGPLANK.end exit
- HATCH stairs down symbol hatch
- LADDER stairs up symbol ladder
- MAST symbol mast
- BARREL symbol barrel
- CANNON symbol cannon
- GEM symbol gem
- GOLD symbol gold
- KEY symbol key
- GOBLET symbol goblet
- CHEST symbol chest
- AMULET symbol amulet
- ORNAMENT symbol himmeli
- PILLAR symbol pillar
- MAP_TABLE symbol table
- ANCHOR symbol anchor
- CREW symbol crew
- TREASURE symbol chest
- SAIL
`;

  const api = { SEA, DUNGEON };
  KG.styleDefault = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
