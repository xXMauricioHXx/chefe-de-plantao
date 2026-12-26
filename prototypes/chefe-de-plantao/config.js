// PROTOTYPE - NOT FOR PRODUCTION
// Question: posicionar e melhorar salas, vendo as filas se desfazerem, dá sensação de progresso constante?
// Date: 2026-12-25
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// Room keys: rec recepção, fich fichamento, inter interrogatório, cela, armas arsenal, copa.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.4, min: 0, max: 1, step: 0.05 },

  // Money
  start_cash: { value: 25, min: 0, max: 1000, step: 5 },
  wage: { value: 0.08, min: 0, max: 2, step: 0.01 }, // per officer per second
  away_rate: { value: 0.5, min: 0, max: 1, step: 0.05 }, // share of the income earned while closed
  away_cap_h: { value: 8, min: 0.5, max: 24, step: 0.5 }, // hours

  // Rooms: seconds per suspect, what each stage pays, first upgrade price, build price
  rec_time: { value: 3, min: 0.5, max: 30, step: 0.5 },
  rec_pay: { value: 2, min: 0, max: 50, step: 0.5 },
  rec_up: { value: 8, min: 1, max: 200, step: 1 },
  rec_build: { value: 60, min: 5, max: 2000, step: 5 },
  fich_time: { value: 10, min: 0.5, max: 30, step: 0.5 },
  fich_pay: { value: 5, min: 0, max: 50, step: 0.5 },
  fich_up: { value: 9, min: 1, max: 200, step: 1 },
  fich_build: { value: 45, min: 5, max: 2000, step: 5 },
  inter_time: { value: 8, min: 0.5, max: 40, step: 0.5 },
  inter_pay: { value: 9, min: 0, max: 80, step: 0.5 },
  inter_up: { value: 26, min: 1, max: 400, step: 1 },
  inter_build: { value: 140, min: 5, max: 3000, step: 5 },
  cela_time: { value: 17, min: 1, max: 90, step: 0.5 },
  cela_pay: { value: 8, min: 0, max: 80, step: 0.5 },
  cela_up: { value: 13, min: 1, max: 300, step: 1 },
  cela_build: { value: 90, min: 5, max: 3000, step: 5 },
  armas_build: { value: 240, min: 5, max: 5000, step: 10 },
  armas_up: { value: 900, min: 10, max: 9000, step: 10 },
  armas_growth: { value: 3.6, min: 1.2, max: 8, step: 0.1 },
  copa_build: { value: 180, min: 5, max: 5000, step: 10 },
  copa_up: { value: 60, min: 5, max: 2000, step: 5 },
  copa_radius: { value: 4.6, min: 1, max: 15, step: 0.1 }, // tiles, centre to centre
  copa_boost: { value: 0.25, min: 0, max: 2, step: 0.01 }, // faster work for the rooms near it
  copa_boost_lv: { value: 0.03, min: 0, max: 0.5, step: 0.01 },

  // Upgrades
  up_growth: { value: 1.16, min: 1.02, max: 2, step: 0.01 }, // each level's price over the last
  up_pay: { value: 0.12, min: 0, max: 1, step: 0.01 }, // more pay per level
  up_speed: { value: 0.05, min: 0, max: 0.5, step: 0.01 }, // faster per level
  milestone_mult: { value: 1.5, min: 1, max: 5, step: 0.1 }, // more pay at each of the levels below
  mile1: { value: 8, min: 2, max: 60, step: 1 },
  mile2: { value: 18, min: 3, max: 60, step: 1 },
  mile3: { value: 30, min: 4, max: 60, step: 1 },
  mile4: { value: 44, min: 5, max: 60, step: 1 },
  mile5: { value: 58, min: 6, max: 60, step: 1 },
  build_growth: { value: 1.9, min: 1, max: 5, step: 0.1 }, // each extra room of a kind
  slot_cost: { value: 4, min: 1, max: 20, step: 0.5 }, // one more officer or bed, times the room's upgrade price base
  slot_growth: { value: 1.7, min: 1.1, max: 5, step: 0.1 },
  style_cost: { value: 20, min: 0, max: 1000, step: 5 },
  land_cost: { value: 700, min: 10, max: 20000, step: 50 },

  // Patrol
  car_cycle: { value: 2, min: 0.5, max: 60, step: 0.5 }, // seconds on the street between arrests
  car_speed: { value: 7.5, min: 1, max: 20, step: 0.5 }, // tiles per second
  car_cost: { value: 130, min: 10, max: 5000, step: 10 },
  car_growth: { value: 3, min: 1.2, max: 8, step: 0.1 },
  patrol_cost: { value: 25, min: 1, max: 1000, step: 1 },
  patrol_growth: { value: 1.4, min: 1.05, max: 3, step: 0.05 },
  patrol_step: { value: 0.07, min: 0, max: 0.5, step: 0.01 }, // extra suspects per trip, per level
  train_cost: { value: 40, min: 1, max: 1000, step: 1 },
  train_growth: { value: 1.45, min: 1.05, max: 3, step: 0.05 },
  train_step: { value: 0.05, min: 0, max: 0.5, step: 0.01 }, // faster work per level
  train_wage: { value: 0.12, min: 0, max: 1, step: 0.01 }, // higher wages per level

  // People and lines
  walk: { value: 2, min: 0.5, max: 8, step: 0.1 }, // tiles per second
  patience: { value: 32, min: 5, max: 180, step: 1 }, // seconds in one line before the case is lost
  fine: { value: 0.3, min: 0, max: 2, step: 0.05 }, // share of the case's pay lost with it
  line_red: { value: 3, min: 1, max: 12, step: 1 }, // people in line that turn the light red
  crowd_max: { value: 30, min: 5, max: 80, step: 1 }, // suspects inside before cars wait

  // Bigger cases: pay times this per tier, and slower to work
  tier_pay: { value: 1.9, min: 1, max: 6, step: 0.1 },
  tier_slow: { value: 0.18, min: 0, max: 2, step: 0.01 },
  boss_slow: { value: 2.4, min: 1, max: 10, step: 0.1 },
  op_cooldown: { value: 75, min: 5, max: 600, step: 5 }, // seconds
  op_size: { value: 5, min: 1, max: 9, step: 1 },

  // Missions: how much each asks
  m_cases: { value: 8, min: 1, max: 100, step: 1 },
  m_level: { value: 8, min: 2, max: 60, step: 1 },
  m_streak: { value: 12, min: 1, max: 100, step: 1 }, // cases in a row with none lost
  m_patrol: { value: 4, min: 1, max: 30, step: 1 },
  m_coffee: { value: 3, min: 1, max: 10, step: 1 }, // rooms within reach of a Copa
  m_ops: { value: 4, min: 1, max: 30, step: 1 },
  m_big: { value: 12, min: 1, max: 100, step: 1 }, // big cases in a row with none lost
  m_beds: { value: 5, min: 4, max: 8, step: 1 },
  m_robbers: { value: 15, min: 1, max: 100, step: 1 },
  m_rush_cases: { value: 30, min: 1, max: 300, step: 1 },
  m_rush_time: { value: 180, min: 10, max: 900, step: 10 }, // seconds
  m_dealers: { value: 15, min: 1, max: 100, step: 1 },
  m_calm_time: { value: 120, min: 5, max: 600, step: 5 }, // seconds with no red light

  // Mission prizes
  pay_fich3: { value: 50, min: 0, max: 500, step: 5 },
  pay_fich2: { value: 45, min: 0, max: 500, step: 5 },
  pay_cases: { value: 60, min: 0, max: 600, step: 5 },
  pay_beds: { value: 90, min: 0, max: 900, step: 5 },
  pay_level: { value: 120, min: 0, max: 1200, step: 5 },
  pay_inter: { value: 150, min: 0, max: 1500, step: 5 },
  pay_style: { value: 100, min: 0, max: 1000, step: 5 },
  pay_streak: { value: 200, min: 0, max: 2000, step: 5 },
  pay_robbers: { value: 300, min: 0, max: 3000, step: 5 },
  pay_team: { value: 350, min: 0, max: 3500, step: 5 },
  pay_land: { value: 300, min: 0, max: 3000, step: 5 },
  pay_rush: { value: 600, min: 0, max: 6000, step: 5 },
  pay_copa: { value: 500, min: 0, max: 5000, step: 5 },
  pay_dealers: { value: 1000, min: 0, max: 10000, step: 5 },
  pay_ops: { value: 1200, min: 0, max: 12000, step: 5 },
  pay_calm: { value: 1800, min: 0, max: 18000, step: 5 },
  pay_big: { value: 2500, min: 0, max: 25000, step: 5 },
  pay_boss: { value: 6000, min: 0, max: 60000, step: 5 },

  // The optional bonus (a pretend video)
  ad_len: { value: 4, min: 1, max: 30, step: 1 }, // seconds
  ad_cooldown: { value: 120, min: 0, max: 900, step: 10 }, // seconds
  ad_boost: { value: 2, min: 1, max: 5, step: 0.5 },
  ad_boost_time: { value: 60, min: 5, max: 600, step: 5 }, // seconds
};
