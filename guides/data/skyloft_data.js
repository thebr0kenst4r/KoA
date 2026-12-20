// ============================================================================
// SKYLOFT GARDEN MODULAR DATA FILE (data/skyloft_data.js) — PURE ES5 (v4.0)
// Compatibility: Android 5.1+ WebView / Offline file:// / Modern Browsers
// Total Verified Monuments: 113 (Standard, G1–G7, Event) + 2 Joined Sets
//
// OVERRIDE / SINGLE-FILE DESIGN:
// - Placed in data/skyloft_data.js (separate from skyloft_img/).
// - Automatically supersedes the minimal inline fallback inside the HTML.
// - To reintegrate into a single standalone HTML file later, paste this entire
//   file between /* === START_INLINE_DATA_FALLBACK === */ and
//   /* === END_INLINE_DATA_FALLBACK === */.
//
// Row Schema for RAW_BUILDINGS:
// [0] id         : Unique string key
// [1] name       : Official in-game monument name
// [2] gen        : Pool ("Standard","G1","G2","G3","G4","G5","G6","G7","Event")
// [3] rarity     : Rarity tier ("Gold","Purple","Blue")
// [4] maxLv      : Verified maximum level (30, 50, or 90)
// [5] baseStat   : Primary stat name
// [6] baseLv1    : Lv. 1 base value
// [7] baseStep   : Exact per-level increment
// [8] milestones : Array of [unlockLv, statName, value]
// [9] imgFile    : Standardized /skyloft_img/ filename
// [10] flag      : 0 = Standard Generation Pool (controlled by genEnabled[gen])
//                  1 = Event / Non-Chest Pool (controlled by genEnabled.Event or override)
// ============================================================================
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. SHARED MILESTONE TEMPLATES
     -------------------------------------------------------------------------- */
  var MS_GA = [
    [5, "Cavalry Critical Hit Damage Reduction", 1.4],
    [10, "Troop Critical Hit Damage Reduction", 1.4],
    [15, "Infantry Critical Hit Damage Reduction", 2.1],
    [20, "Bowmen Damage Received", -3.5],
    [25, "March Capacity", 20000]
  ];

  var MS_GB = [
    [5, "Infantry Damage Received", -2.8],
    [10, "Bowmen Damage Received", -1.4],
    [15, "Cavalry Damage Received", -1.4],
    [20, "Infantry Damage", 2.8],
    [25, "Troop Critical Hit Damage Reduction", 1.0]
  ];

  var MS_GC = [
    [5, "Bowmen Critical Hit Chance", 3.5],
    [10, "Cavalry Critical Hit Chance", 3.5],
    [15, "Troop Critical Hit Chance", 3.5]
  ];

  var MS_PA = [
    [5, "Bowmen Damage Received", -0.6],
    [10, "Cavalry Damage Received", -0.6],
    [15, "Troop Damage Received", -0.6],
    [20, "Bowmen Critical Hit Damage", 0.6],
    [25, "Bowmen Critical Hit Damage Reduction", 0.4]
  ];

  var MS_PB = [
    [5, "Cavalry Critical Hit Damage Reduction", 0.6],
    [10, "Troop Critical Hit Damage Reduction", 1.5],
    [15, "Infantry Critical Hit Damage Reduction", 0.9],
    [20, "Bowmen Damage Received", -1.5],
    [25, "March Capacity", 10000]
  ];

  var MS_PC = [
    [5, "Bowmen Critical Hit Damage", 0.6],
    [10, "Bowmen Critical Hit Damage Reduction", 0.6],
    [15, "Infantry Damage Received", -0.6],
    [20, "Bowmen Damage Received", -0.6],
    [25, "Troop Critical Hit Damage Reduction", 0.4]
  ];

  var MS_BA = [
    [5, "Bowmen Damage Received", -0.4],
    [10, "Cavalry Damage Received", -0.4],
    [15, "Troop Damage", 0.4],
    [20, "Troop Damage Received", -0.4],
    [25, "Infantry Damage", 0.4]
  ];

  var MS_BC = [
    [5, "Infantry Damage", 0.3],
    [10, "Cavalry Damage Received", -0.4],
    [15, "Bowmen Damage", 0.4],
    [20, "Bowmen Damage Received", -0.4],
    [25, "Cavalry Damage", 0.4]
  ];

  var MS_BD = [
    [5, "Cavalry Damage", 0.4],
    [10, "Infantry Damage", 0.4],
    [15, "Bowmen Damage", 0.4],
    [20, "Bowmen Damage Received", -0.4],
    [25, "Infantry Damage Received", -0.4]
  ];

  /* --------------------------------------------------------------------------
     2. PER-GENERATION ENABLE/DISABLE DEFAULTS
     -------------------------------------------------------------------------- */
  var DEFAULT_GEN_ENABLED = {
    Standard: true,
    G1: true,
    G2: true,
    G3: true,
    G4: true,
    G5: true,
    G6: true,
    G7: true,
    Event: false
  };

  /* --------------------------------------------------------------------------
     3. COMPLETE 113-MONUMENT VERIFIED DATABASE
     - Set component steps calibrated to Lv.3 Shipwreck & Lv.8 Romance screenshots
     - 6 new Winter monuments reclassified as Event (flag = 1) until in G7 chests
     -------------------------------------------------------------------------- */
  var RAW_BUILDINGS = [
    // ========================================================================
    // STANDARD CHOICE CHEST (18 MONUMENTS: 7 Gold, 5 Purple, 6 Blue)
    // ========================================================================
    ["romance_serenade_box", "Romance Serenade Box", "Standard", "Gold", 50, "Troop Damage", 3.0, 0.98, [], "std_g_romance_serenade_box.jpg", 0],
    ["sweet_dreamer", "Sweet Dreamer", "Standard", "Gold", 50, "Troop Damage Received", -3.0, -0.975, [], "std_g_sweet_dreamer.jpg", 0],
    ["shipwreck_park", "Shipwreck Park", "Standard", "Gold", 30, "Troop Damage", 2.6, 0.90, [], "std_g_shipwreck_park.jpg", 0],
    ["pirate_octopus", "Pirate Octopus", "Standard", "Gold", 30, "Troop Damage Received", -2.6, -0.90, [], "std_g_pirate_octopus.jpg", 0],
    ["floating_gardens", "Floating Gardens", "Standard", "Gold", 30, "Troop Damage Received", -2.6, -0.50, [
      [5, "Infantry Critical Hit Resistance Chance", 3.5],
      [10, "Cavalry Critical Hit Resistance Chance", 3.5],
      [15, "Troop Critical Hit Damage", 7.0]
    ], "std_g_floating_gardens.jpg", 0],
    ["fortune_koi_paradise", "Fortune Koi Paradise", "Standard", "Gold", 30, "Troop Damage", 2.0, 0.655, MS_GA, "std_g_fortune_koi_paradise.jpg", 0],
    ["golden_bastion", "Golden Bastion", "Standard", "Gold", 30, "Troop Damage Received", -2.0, -0.65, [
      [5, "Infantry Damage Received", -2.8],
      [10, "Bowmen Damage Received", -1.4],
      [15, "Bowmen Critical Hit Damage", 1.4],
      [20, "Infantry Damage", 2.8],
      [25, "Troop Critical Hit Damage Reduction", 1.0]
    ], "std_g_golden_bastion.jpg", 0],

    ["melody_of_love", "Melody of Love", "Standard", "Purple", 50, "Troop Damage Received", -1.7, -0.557, [], "std_p_melody_of_love.jpg", 0],
    ["rubber_ducky_splash", "Rubber Ducky Splash", "Standard", "Purple", 30, "Troop Damage Received", -1.5, -0.50, [], "std_p_rubber_ducky_splash.jpg", 0],
    ["whitestone_tower", "Whitestone Tower", "Standard", "Purple", 30, "Troop Damage Received", -1.5, -0.30, [
      [5, "Infantry Critical Hit Resistance Chance", 1.5],
      [10, "Cavalry Critical Hit Resistance Chance", 1.5],
      [15, "Troop Critical Hit Damage", 3.0]
    ], "std_p_whitestone_tower.jpg", 0],
    ["lucky_lion_dance", "Lucky Lion Dance", "Standard", "Purple", 30, "Troop Damage", 1.1, 0.35, MS_PB, "std_p_lucky_lion_dance.jpg", 0],
    ["golden_sanctum", "Golden Sanctum", "Standard", "Purple", 30, "Cavalry Damage", 1.5, 0.50, MS_PC, "std_p_golden_sanctum.jpg", 0],

    ["love_key", "Love Key", "Standard", "Blue", 50, "Troop Health", 225.0, 75.0, [], "std_b_love_key.jpg", 0],
    ["loveheart_kitty", "Loveheart Kitty", "Standard", "Blue", 50, "Troop Defense", 225.0, 75.0, [], "std_b_loveheart_kitty.jpg", 0],
    ["relaxed_capybara", "Relaxed Capybara", "Standard", "Blue", 30, "Troop Defense", 281.3, 93.75, [], "std_b_relaxed_capybara.jpg", 0],
    ["summer_beach_chair", "Summer Beach Chair", "Standard", "Blue", 30, "Troop Health", 281.3, 93.75, [], "std_b_summer_beach_chair.jpg", 0],
    ["golden_cannon", "Golden Cannon", "Standard", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BD, "std_b_golden_cannon.jpg", 0],
    ["festive_lantern", "Festive Lantern", "Standard", "Blue", 30, "Troop Attack", 150.0, 50.0, MS_BC, "std_b_festive_lantern.jpg", 0],

    // ========================================================================
    // GENERATION 1 CHOICE CHEST (14 MONUMENTS: 6 Gold, 4 Purple, 4 Blue)
    // ========================================================================
    ["crystal_citadel", "Crystal Citadel", "G1", "Gold", 50, "Troop Damage Received", -1.4, -0.45, [
      [15, "Bowmen Defense", 400.0],
      [25, "Bowmen Damage", 3.0],
      [35, "Additional Dark Element Attack", 50],
      [40, "Troop Damage", 10.0]
    ], "g1_g_crystal_citadel.jpg", 0],
    ["eternal_lighthouse", "Eternal Lighthouse", "G1", "Gold", 50, "Troop Damage", 2.0, 0.65, MS_GA, "g1_g_eternal_lighthouse.jpg", 0],
    ["luminous_christmas_tree", "Luminous Christmas Tree", "G1", "Gold", 50, "Troop Damage", 2.7, 0.85, [
      [10, "Bowmen Critical Hit Chance", 3.5],
      [15, "Cavalry Critical Hit Chance", 3.5],
      [20, "Troop Critical Hit Chance", 3.5],
      [25, "Additional Light Element Attack", 100]
    ], "g1_g_luminous_christmas_tree.jpg", 0],
    ["oceans_embrace", "Ocean's Embrace", "G1", "Gold", 50, "Troop Damage Received", -2.0, -0.65, [
      [5, "Infantry Damage Received", -2.8],
      [10, "Infantry Critical Hit Damage", 1.4],
      [15, "Bowmen Critical Hit Damage", 1.4],
      [20, "Infantry Damage", 2.8],
      [25, "Troop Critical Hit Damage Reduction", 1.0]
    ], "g1_g_oceans_embrace.jpg", 0],
    ["tower_of_memories", "Tower of Memories", "G1", "Gold", 50, "Troop Damage", 2.0, 0.65, MS_GA, "g1_g_tower_of_memories.jpg", 0],
    ["crimson_coral_sanctuary", "Crimson Coral Sanctuary", "G1", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g1_g_crimson_coral_sanctuary.jpg", 0],

    ["sentinel_of_the_tides", "Sentinel of the Tides", "G1", "Purple", 50, "Cavalry Damage", 1.5, 0.50, MS_PC, "g1_p_sentinel_of_the_tides.jpg", 0],
    ["tower_of_glory", "Tower of Glory", "G1", "Purple", 50, "Troop Damage", 1.1, 0.35, MS_PB, "g1_p_tower_of_glory.jpg", 0],
    ["crystal_snowflake", "Crystal Snowflake", "G1", "Purple", 50, "Troop Damage Received", -0.8, -0.25, [
      [10, "Cavalry Damage", 3.0],
      [20, "Troop Damage", 4.0],
      [30, "Troop Critical Hit Damage Reduction Chance", 1.0]
    ], "g1_p_crystal_snowflake.jpg", 0],
    ["golden_koi_pavilion", "Golden Koi Pavilion", "G1", "Purple", 50, "Troop Damage Received", -0.8, -0.25, [
      [10, "Cavalry Damage", 3.0],
      [20, "Troop Damage", 4.0],
      [30, "Troop Critical Hit Damage Reduction Chance", 1.0]
    ], "g1_p_golden_koi_pavilion.jpg", 0],

    ["black_sail", "Black Sail", "G1", "Blue", 50, "Troop Health", 196.9, 65.625, MS_BD, "g1_b_black_sail.jpg", 0],
    ["tower_of_eternity", "Tower of Eternity", "G1", "Blue", 50, "Troop Attack", 150.0, 50.0, MS_BC, "g1_b_tower_of_eternity.jpg", 0],
    ["santa_claus", "Santa Claus", "G1", "Blue", 50, "Troop Defense", 150.0, 50.0, [
      [10, "Troop Damage Received", -0.9],
      [30, "Infantry Damage", 4.0],
      [40, "Troop Damage", 4.0],
      [45, "Troop Damage Received", -1.5]
    ], "g1_b_santa_claus.jpg", 0],
    ["lantern_blossom_tree", "Lantern Blossom Tree", "G1", "Blue", 50, "Troop Defense", 150.0, 50.0, [
      [10, "Troop Damage Received", -0.9],
      [30, "Infantry Damage", 4.0],
      [40, "Troop Damage", 4.0],
      [45, "Troop Damage Received", -1.5]
    ], "g1_b_lantern_blossom_tree.jpg", 0],

    // ========================================================================
    // GENERATION 2 CHOICE CHEST (12 MONUMENTS: 4 Gold, 4 Purple, 4 Blue)
    // ========================================================================
    ["dragon_breath_fortress", "Dragon Breath Fortress", "G2", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g2_g_dragon_breath_fortress.jpg", 0],
    ["inferno_stronghold", "Inferno Stronghold", "G2", "Gold", 30, "Troop Damage Received", -2.0, -0.60, MS_GB, "g2_g_inferno_stronghold.jpg", 0],
    ["love_paradise", "Love Paradise", "G2", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "g2_g_love_paradise.jpg", 0],
    ["romantic_ode", "Romantic Ode", "G2", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g2_g_romantic_ode.jpg", 0],

    ["frost_castle", "Frost Castle", "G2", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g2_p_frost_castle.jpg", 0],
    ["void_sanctuary", "Void Sanctuary", "G2", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g2_p_void_sanctuary.jpg", 0],
    ["cupids_arrow", "Cupid's Arrow", "G2", "Purple", 30, "Troop Damage", 1.1, 0.35, MS_PB, "g2_p_cupids_arrow.jpg", 0],
    ["wings_of_cupid", "Wings of Cupid", "G2", "Purple", 30, "Troop Damage", 1.1, 0.35, MS_PB, "g2_p_wings_of_cupid.jpg", 0],

    ["enigma_tower", "Enigma Tower", "G2", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g2_b_enigma_tower.jpg", 0],
    ["stellar_tower", "Stellar Tower", "G2", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g2_b_stellar_tower.jpg", 0],
    ["ring_of_roses", "Ring of Roses", "G2", "Blue", 30, "Troop Attack", 150.0, 50.0, MS_BC, "g2_b_ring_of_roses.jpg", 0],
    ["vow_of_roses", "Vow of Roses", "G2", "Blue", 30, "Troop Attack", 150.0, 50.0, MS_BC, "g2_b_vow_of_roses.jpg", 0],

    // ========================================================================
    // GENERATION 3 CHOICE CHEST (12 MONUMENTS: 3 Gold, 4 Purple, 5 Blue)
    // ========================================================================
    ["dazzling_christmas_tree", "Dazzling Christmas Tree", "G3", "Gold", 30, "Troop Damage Received", -1.6, -0.50, [
      [5, "Troop Damage Received", -1.4],
      [10, "Troop Damage Received", -1.4],
      [15, "Troop Critical Hit Damage Reduction Chance", 3.5],
      [20, "Troop Damage", 1.4],
      [25, "Troop Damage", 1.4]
    ], "g3_g_dazzling_christmas_tree.jpg", 0],
    ["frostflame_citadel", "Frostflame Citadel", "G3", "Gold", 30, "Bowmen Damage", 2.6, 0.65, [
      [5, "Troop Damage Received", -2.6],
      [10, "Infantry Critical Hit Chance", 3.5],
      [15, "Troop Damage", 2.6]
    ], "g3_g_frostflame_citadel.jpg", 0],
    ["church_red_dragon", "The Church of the Red Dragon", "G3", "Gold", 30, "Troop Damage", 2.7, 0.85, MS_GC, "g3_g_the_church_of_the_red_dr.jpg", 0],

    ["christmas_hot_air_balloon", "Christmas Hot Air Balloon", "G3", "Purple", 30, "Infantry Damage Received", -1.1, -0.35, [
      [5, "Troop Damage Received", -1.1],
      [10, "Infantry Critical Hit Chance", 1.5],
      [15, "Troop Damage", 1.1]
    ], "g3_p_christmas_hot_air_balloo.jpg", 0],
    ["frostflame_sanctuary", "Frostflame Sanctuary", "G3", "Purple", 30, "Infantry Damage Received", -1.1, -0.35, [
      [5, "Troop Damage Received", -1.1],
      [10, "Infantry Critical Hit Chance", 1.5],
      [15, "Troop Damage", 1.1]
    ], "g3_p_frostflame_sanctuary.jpg", 0],
    ["tower_of_the_sword", "The Tower of the Sword", "G3", "Purple", 30, "Troop Damage", 1.8, 0.60, [
      [5, "Bowmen Critical Hit Chance", 1.5],
      [10, "Cavalry Critical Hit Chance", 1.5],
      [15, "Troop Critical Hit Chance", 1.5]
    ], "g3_p_the_tower_of_the_sword.jpg", 0],
    ["watcher_statue", "Watcher Statue", "G3", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g3_p_watcher_statue.jpg", 0],

    ["christmas_carousel", "Christmas Carousel", "G3", "Blue", 30, "Troop Defense", 120.0, 40.0, [
      [10, "Troop Damage Received", -0.4],
      [15, "Troop Damage Received", -0.4],
      [20, "Troop Damage", 0.4],
      [25, "Troop Damage", 0.4]
    ], "g3_b_christmas_carousel.jpg", 0],
    ["frostflame_hall", "Frostflame Hall", "G3", "Blue", 30, "Troop Attack", 247.0, 27.0, [
      [10, "Troop Damage Received", -1.5],
      [15, "Troop Damage", 1.5]
    ], "g3_b_frostflame_hall.jpg", 0],
    ["statue_of_the_lady", "Statue of the Lady", "G3", "Blue", 30, "Troop Health", 247.0, 27.0, [
      [10, "Infantry Damage", 2.3],
      [15, "Infantry Damage Received", -2.3]
    ], "g3_b_statue_of_the_lady.jpg", 0],
    ["bell_tower_of_tintagel", "The Bell Tower of Tintagel", "G3", "Blue", 30, "Troop Attack", 247.0, 27.0, [
      [10, "Cavalry Damage Received", -2.3],
      [15, "Cavalry Damage", 2.3]
    ], "g3_b_the_bell_tower_of_tintag.jpg", 0],
    ["oak_of_tintagel", "The Oak of Tintagel", "G3", "Blue", 30, "Troop Defense", 247.0, 27.0, [
      [10, "Bowmen Damage Received", -2.3],
      [15, "Bowmen Damage", 2.3]
    ], "g3_b_the_oak_of_tintagel.jpg", 0],

    // ========================================================================
    // GENERATION 4 CHOICE CHEST (6 MONUMENTS: 2 Gold, 2 Purple, 2 Blue)
    // ========================================================================
    ["emerald_shrine", "Emerald Shrine", "G4", "Gold", 30, "Troop Damage Received", -1.1, -0.70, MS_GB, "g4_g_emerald_shrine.jpg", 0],
    ["evernight_pumpkin_fortress", "Evernight Pumpkin Fortress", "G4", "Gold", 30, "Troop Damage Received", -1.1, -0.70, MS_GB, "g4_g_evernight_pumpkin_fortre.jpg", 0],

    ["desert_haven", "Desert Haven", "G4", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g4_p_desert_haven.jpg", 0],
    ["evernight_enigma_spire", "Evernight Enigma Spire", "G4", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g4_p_evernight_enigma_spire.jpg", 0],

    ["dawnlight_beacon", "Dawnlight Beacon", "G4", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g4_b_dawnlight_beacon.jpg", 0],
    ["greeting_jack_o_lantern", "Greeting Jack-o'-lantern", "G4", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g4_b_greeting_jack_o_lantern.jpg", 0],

    // ========================================================================
    // GENERATION 5 CHOICE CHEST (18 MONUMENTS: 6 Gold, 6 Purple, 6 Blue)
    // ========================================================================
    ["gilded_sands_citadel", "Gilded Sands Citadel", "G5", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g5_g_gilded_sands_citadel.jpg", 0],
    ["guardian_dragon_relic", "Guardian Dragon Relic", "G5", "Gold", 30, "Troop Damage Received", -2.0, -0.60, MS_GB, "g5_g_guardian_dragon_relic.jpg", 0],
    ["holly_gingerbread_sanctum", "Holly Gingerbread Sanctum", "G5", "Gold", 30, "Troop Damage Received", -2.0, -0.60, MS_GB, "g5_g_holly_gingerbread_sanctu.jpg", 0],
    ["pavilion_of_endless_serenade", "Pavilion of Endless Serenade", "G5", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g5_g_pavilion_of_endless_sere.jpg", 0],
    ["poseidons_sanctuary", "Poseidon's Sanctuary", "G5", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "g5_g_poseidons_sanctuary.jpg", 0],
    ["spartan_warrior", "Spartan Warrior", "G5", "Gold", 50, "Troop Damage Received", -1.4, -0.50, [
      [5, "Bowmen Damage Received", -1.4],
      [10, "Cavalry Damage Received", -1.4],
      [15, "Troop Damage Received", -1.4],
      [20, "Bowmen Critical Hit Damage", 1.4],
      [25, "Bowmen Critical Hit Damage Reduction", 1.0],
      [30, "Troop Damage", 2.0]
    ], "g5_g_spartan_warrior.jpg", 0],

    ["cupids_sweet_covenant", "Cupid's Sweet Covenant", "G5", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g5_p_cupids_sweet_covenant.jpg", 0],
    ["sugarcrystal_gingerbread_isle", "Sugarcrystal Gingerbread Isle", "G5", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g5_p_sugarcrystal_gingerbread.jpg", 0],
    ["thunderlit_sandspire_tower", "Thunderlit Sandspire Tower", "G5", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g5_p_thunderlit_sandspire_tow.jpg", 0],
    ["tidal_resonance_tower", "Tidal Resonance Tower", "G5", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g5_p_tidal_resonance_tower.jpg", 0],
    ["tide_beacon", "Tide Beacon", "G5", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g5_p_tide_beacon.jpg", 0],
    ["cerberus", "Cerberus", "G5", "Purple", 30, "Troop Defense", 150.0, 50.0, [
      [10, "Infantry Damage", 10.0],
      [20, "Cavalry Damage", 10.0],
      [30, "Bowmen Damage", 5.0]
    ], "g5_p_cerberus.jpg", 0],

    ["crispy_gingerbread_outcrop", "Crispy Gingerbread Outcrop", "G5", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g5_b_crispy_gingerbread_outcr.jpg", 0],
    ["heartbound_departure_point", "Heartbound Departure Point", "G5", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g5_b_heartbound_departure_poi.jpg", 0],
    ["ocean_astrolabe", "Ocean Astrolabe", "G5", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g5_b_ocean_astrolabe.jpg", 0],
    ["quicksand_spring_platform", "Quicksand Spring Platform", "G5", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g5_b_quicksand_spring_platfor.jpg", 0],
    ["wyrmling_lighthouse", "Wyrmling Lighthouse", "G5", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g5_b_wyrmling_lighthouse.jpg", 0],
    ["manticore", "Manticore", "G5", "Blue", 30, "Troop Defense", 150.0, 50.0, [
      [10, "Infantry Damage", 10.0],
      [20, "Cavalry Damage", 10.0],
      [30, "Bowmen Damage", 5.0]
    ], "g5_b_manticore.jpg", 0],

    // ========================================================================
    // GENERATION 6 CHOICE CHEST (9 MONUMENTS: 3 Gold, 3 Purple, 3 Blue)
    // ========================================================================
    ["blazing_snow_citadel", "Blazing Snow Citadel", "G6", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g6_g_blazing_snow_citadel.jpg", 0],
    ["celestial_crown_sanctuary", "Celestial Crown Sanctuary", "G6", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g6_g_celestial_crown_sanctuar.jpg", 0],
    ["crab_lifted_coral_palace", "Crab-Lifted Coral Palace", "G6", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "g6_g_crab_lifted_coral_palace.jpg", 0],

    ["frostfire_sanctum", "Frostfire Sanctum", "G6", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g6_p_frostfire_sanctum.jpg", 0],
    ["turtle_guardian_fort", "Turtle Guardian Fort", "G6", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g6_p_turtle_guardian_fort.jpg", 0],
    ["windwhisper_cloudhall", "Windwhisper Cloudhall", "G6", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g6_p_windwhisper_cloudhall.jpg", 0],

    ["astral_sentinel_statue", "Astral Sentinel Statue", "G6", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g6_b_astral_sentinel_statue.jpg", 0],
    ["coconut_breeze_sandcastle", "Coconut Breeze Sandcastle", "G6", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g6_b_coconut_breeze_sandcastl.jpg", 0],
    ["emberhold_tower", "Emberhold Tower", "G6", "Blue", 30, "Troop Health", 196.9, 65.625, MS_BA, "g6_b_emberhold_tower.jpg", 0],

    // ========================================================================
    // GENERATION 7 CHOICE CHEST (10 MONUMENTS: 3 Gold, 4 Purple, 3 Blue)
    // ========================================================================
    ["crimson_flame_citadel", "Crimson Flame Citadel", "G7", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g7_g_crimson_flame_citadel.jpg", 0],
    ["silverriver_vow_terrace", "Silverriver Vow Terrace", "G7", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g7_g_silverriver_vow_terrace.jpg", 0],
    ["sunwheel_nexus_citadel", "Sunwheel Nexus Citadel", "G7", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g7_g_sunwheel_nexus_citadel.jpg", 0],

    ["radiant_goddess_court", "Radiant Goddess Court", "G7", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_radiant_goddess_court.jpg", 0],
    ["lotus_lantern_tower", "Lotus Lantern Tower", "G7", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_lotus_lantern_tower.jpg", 0],
    ["gear_council_bastion", "Gear Council Bastion", "G7", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_gear_council_bastion.jpg", 0],
    ["azure_tidesong_tower", "Azure Tidesong Tower", "G7", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_azure_tidesong_tower.jpg", 0],

    ["dawnlight_altar", "Dawnlight Altar", "G7", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "g7_b_dawnlight_altar.jpg", 0],
    ["firefly_romance_pavilion", "Firefly Romance Pavilion", "G7", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "g7_b_firefly_romance_pavilion.jpg", 0],
    ["sandvein_energy_tower", "Sandvein Energy Tower", "G7", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "g7_b_sandvein_energy_tower.jpg", 0],

    // ========================================================================
    // EVENTS (14 MONUMENTS — flag = 1: Includes the 6 new Winter monuments
    // reclassified to Event until they enter G7 Choice Chests)
    // ========================================================================
    ["everfrost_dragonrealm", "Everfrost Dragonrealm", "Event", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g7_g_everfrost_dragonrealm.jpg", 1],
    ["snowman_miracle", "Snowman Miracle", "Event", "Gold", 30, "Troop Damage Received", -2.0, -0.65, MS_GB, "g7_g_snowman_miracle.jpg", 1],
    ["radiant_noel_tree", "Radiant Noel Tree", "Event", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_radiant_noel_tree.jpg", 1],
    ["frostveil_fortress", "Frostveil Fortress", "Event", "Purple", 30, "Troop Damage", 1.5, 0.50, MS_PA, "g7_p_frostveil_fortress.jpg", 1],
    ["icecrown_tower", "Icecrown Tower", "Event", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "g7_b_icecrown_tower.jpg", 1],
    ["hearthglow_candy_cottage", "Hearthglow Candy Cottage", "Event", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "g7_b_hearthglow_candy_cottage.jpg", 1],

    ["dragonblaze_arena", "Dragonblaze Arena", "Event", "Gold", 90, "Troop Attack", 35.0, 12.0, [
      [10, "Troop Damage", 2.1],
      [30, "Troop Critical Hit Damage Reduction", 3.5],
      [50, "Troop Damage", 2.1],
      [70, "Troop Critical Hit Damage Reduction", 3.5],
      [90, "Troop Damage", 2.1]
    ], "evt_g_dragonblaze_arena.jpg", 1],
    ["gemini_zodiac", "Gemini", "Event", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "evt_g_gemini.jpg", 1],
    ["aries_zodiac", "Aries", "Event", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "evt_g_aries.jpg", 1],
    ["aquarius_zodiac", "Aquarius", "Event", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "evt_g_aquarius.jpg", 1],
    ["taurus_zodiac", "Taurus", "Event", "Gold", 30, "Troop Damage", 2.0, 0.65, MS_GA, "evt_g_taurus.jpg", 1],

    ["blazing_dragon_stronghold", "Blazing Dragon Stronghold", "Event", "Purple", 90, "Troop Health", 20.0, 7.0, [
      [10, "Troop Damage", 0.9],
      [30, "Troop Critical Hit Damage Reduction", 1.5],
      [50, "Troop Damage", 0.9],
      [70, "Troop Critical Hit Damage Reduction", 1.5],
      [90, "Troop Damage", 0.9]
    ], "evt_p_blazing_dragon_stronghold.jpg", 1],

    ["tidebreath_spirit_pool", "Tidebreath Spirit Pool", "Event", "Blue", 30, "Troop Health", 196.9, 65.63, MS_BA, "evt_b_tidebreath_spirit_pool.jpg", 1],
    ["scarlet_drake_city", "Scarlet Drake City", "Event", "Blue", 90, "Troop Defense", 7.5, 2.5, [
      [10, "Infantry Damage", 0.7],
      [30, "Troop Damage", 0.4],
      [50, "Cavalry Damage", 0.7],
      [70, "Troop Damage", 0.4],
      [90, "Bowmen Damage", 0.7]
    ], "evt_b_scarlet_drake_city.jpg", 1]
  ];

  /* --------------------------------------------------------------------------
     4. CHOICE CHESTS I, II, & III VERIFIED ROSTERS
     Choice I   = 20 frags / chest
     Choice II  = 5 frags / chest OR 1:1 Choice I
     Choice III = 5 frags / chest OR 1:1 Choice II / Choice I
     -------------------------------------------------------------------------- */
  var REWARD_POOLS = {
    I_Gold: [
      "church_red_dragon", "oceans_embrace", "romantic_ode", "love_paradise", "dragon_breath_fortress",
      "eternal_lighthouse", "luminous_christmas_tree", "crystal_citadel", "tower_of_memories", "shipwreck_park",
      "frostflame_citadel", "pirate_octopus", "golden_bastion", "fortune_koi_paradise", "floating_gardens",
      "romance_serenade_box", "sweet_dreamer", "dazzling_christmas_tree", "inferno_stronghold", "crimson_coral_sanctuary"
    ],
    II_Gold: [
      "emerald_shrine", "poseidons_sanctuary", "evernight_pumpkin_fortress", "guardian_dragon_relic",
      "gilded_sands_citadel", "pavilion_of_endless_serenade", "holly_gingerbread_sanctum", "spartan_warrior",
      "blazing_snow_citadel", "celestial_crown_sanctuary", "crab_lifted_coral_palace"
    ],
    III_Gold: [
      "holly_gingerbread_sanctum", "spartan_warrior", "gilded_sands_citadel", "pavilion_of_endless_serenade"
    ],
    I_Purple: [
      "watcher_statue", "sentinel_of_the_tides", "wings_of_cupid", "cupids_arrow", "void_sanctuary",
      "golden_koi_pavilion", "crystal_snowflake", "tower_of_glory", "rubber_ducky_splash", "tower_of_the_sword",
      "golden_sanctum", "lucky_lion_dance", "whitestone_tower", "melody_of_love", "christmas_hot_air_balloon",
      "frostflame_sanctuary", "frost_castle"
    ],
    II_Purple: [
      "desert_haven", "tide_beacon", "evernight_enigma_spire", "tidal_resonance_tower",
      "cupids_sweet_covenant", "sugarcrystal_gingerbread_isle", "thunderlit_sandspire_tower", "cerberus",
      "frostfire_sanctum", "turtle_guardian_fort", "windwhisper_cloudhall"
    ],
    III_Purple: [
      "sugarcrystal_gingerbread_isle", "cerberus", "thunderlit_sandspire_tower", "cupids_sweet_covenant"
    ],
    I_Blue: [
      "oak_of_tintagel", "relaxed_capybara", "vow_of_roses", "ring_of_roses", "stellar_tower",
      "lantern_blossom_tree", "santa_claus", "tower_of_eternity", "black_sail", "summer_beach_chair",
      "bell_tower_of_tintagel", "golden_cannon", "festive_lantern", "love_key", "loveheart_kitty",
      "christmas_carousel", "frostflame_hall", "statue_of_the_lady", "enigma_tower"
    ],
    II_Blue: [
      "dawnlight_beacon", "ocean_astrolabe", "greeting_jack_o_lantern", "wyrmling_lighthouse",
      "crispy_gingerbread_outcrop", "heartbound_departure_point", "quicksand_spring_platform", "manticore",
      "astral_sentinel_statue", "coconut_breeze_sandcastle", "emberhold_tower"
    ],
    III_Blue: [
      "crispy_gingerbread_outcrop", "manticore", "quicksand_spring_platform", "heartbound_departure_point"
    ]
  };

  /* --------------------------------------------------------------------------
     5. JOINED COMBINATION SETS (VERIFIED FROM GALLERY & DETAILS SCREENSHOTS)
     - Requires baseId owned to start merging subIds (sub pieces cannot merge
       to each other without the base piece).
     - Full Set Effect activates once all 5 pieces are equipped.
     - Active Set Level = min(Lv of all 5 equipped pieces).
     - Set Bonus(Lv) = setLv1 + (setLv - 1) * setStep
     -------------------------------------------------------------------------- */
  var JOINED_SETS = [
    {
      id: "set_romance_serenade",
      name: "Romance Serenade Box Set",
      baseId: "romance_serenade_box",
      subIds: ["sweet_dreamer", "melody_of_love", "loveheart_kitty", "love_key"],
      ids: ["romance_serenade_box", "sweet_dreamer", "melody_of_love", "loveheart_kitty", "love_key"],
      setStat: "Draconic Stone Basic Stats & Bond",
      setLv1: 2.3,
      setStep: 0.743, // Verified: Lv.1 = +2.3%, Lv.8 = +7.5%
      lethPerPct: 4.5,
      bonusLeth: 12.0,
      imgFile: "std_g_romance_serenade_box.jpg",
      label: "Draconic Stone Basic Stats & Bond"
    },
    {
      id: "set_shipwreck_expedition",
      name: "Shipwreck Expedition",
      baseId: "shipwreck_park",
      subIds: ["pirate_octopus", "rubber_ducky_splash", "relaxed_capybara", "summer_beach_chair"],
      ids: ["shipwreck_park", "pirate_octopus", "rubber_ducky_splash", "relaxed_capybara", "summer_beach_chair"],
      setStat: "Troop Critical Hit Damage",
      setLv1: 0.9,
      setStep: 0.35, // Verified: Lv.1 = +0.9%, Lv.3 = +1.6%
      lethPerPct: 3.8,
      bonusLeth: 8.5,
      imgFile: "std_g_shipwreck_park.jpg",
      label: "Troop Critical Hit Damage"
    }
  ];

  /* --------------------------------------------------------------------------
     6. STAGE-AWARE LETHALITY WEIGHTS & ABILITY LIST
     -------------------------------------------------------------------------- */
  var STAGE_W = {
    EARLY:   { cc: 2.5, cr: 2.2, cd: 1.5, cdr: 1.4, march: 2.5, base: 0.15,  elem: 0.10 },
    MID:     { cc: 3.8, cr: 3.4, cd: 2.5, cdr: 2.2, march: 1.4, base: 0.04,  elem: 0.20 },
    LATE:    { cc: 4.5, cr: 4.0, cd: 3.2, cdr: 2.9, march: 0.8, base: 0.008, elem: 0.30 },
    ENDGAME: { cc: 5.0, cr: 4.5, cd: 3.8, cdr: 3.4, march: 0.5, base: 0.002, elem: 0.35 }
  };

  var ABILITY_OPTIONS = [
    "Troop Damage", "Troop Damage Received",
    "Infantry Damage", "Cavalry Damage", "Bowmen Damage",
    "Infantry Damage Received", "Cavalry Damage Received", "Bowmen Damage Received",
    "Troop Attack", "Troop Defense", "Troop Health",
    "Infantry Attack", "Cavalry Attack", "Bowmen Attack",
    "Infantry Defense", "Cavalry Defense", "Bowmen Defense",
    "Infantry Health", "Cavalry Health", "Bowmen Health",
    "Troop Critical Hit Chance", "Infantry Critical Hit Chance", "Cavalry Critical Hit Chance", "Bowmen Critical Hit Chance",
    "Troop Critical Hit Resistance Chance", "Infantry Critical Hit Resistance Chance", "Cavalry Critical Hit Resistance Chance", "Bowmen Critical Hit Resistance Chance",
    "Troop Critical Hit Damage", "Infantry Critical Hit Damage", "Cavalry Critical Hit Damage", "Bowmen Critical Hit Damage",
    "Troop Critical Hit Damage Reduction", "Infantry Critical Hit Damage Reduction", "Cavalry Critical Hit Damage Reduction", "Bowmen Critical Hit Damage Reduction",
    "Troop Critical Hit Damage Reduction Chance",
    "March Capacity", "Rally Capacity",
    "Additional Light Element Attack", "Additional Dark Element Attack",
    "Additional Fire Element Attack", "Additional Water Element Attack", "Additional Wind Element Attack",
    "Elemental Damage Dealt", "Elemental Damage Reduction",
    "Transcendent Skill Damage Dealt", "Transcendent Skill Damage Reduction",
    "Draconic Stone Basic Stats & Bond",
    "Construction Speed", "Research Speed", "Training Speed", "Instant Building Speedup (s)"
  ];

  /* --------------------------------------------------------------------------
     7. EXPORT TO GLOBAL NAMESPACE (Supersedes Inline HTML Fallback)
     -------------------------------------------------------------------------- */
  global.SKYLOFT_DATA = {
    version: "4.0.0-verified",
    source: "data/skyloft_data.js",
    RAW_BUILDINGS: RAW_BUILDINGS,
    REWARD_POOLS: REWARD_POOLS,
    JOINED_SETS: JOINED_SETS,
    DEFAULT_GEN_ENABLED: DEFAULT_GEN_ENABLED,
    STAGE_W: STAGE_W,
    ABILITY_OPTIONS: ABILITY_OPTIONS
  };
})(window);
