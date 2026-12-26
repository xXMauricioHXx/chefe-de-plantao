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

  // Missions: how much each asks
  m_cases: { value: 8, min: 1, max: 100, step: 1 },
  m_streak: { value: 12, min: 1, max: 100, step: 1 }, // cases in a row with none lost
  m_coffee: { value: 3, min: 1, max: 10, step: 1 }, // rooms within reach of a Copa
  m_ops: { value: 4, min: 1, max: 30, step: 1 },
  m_big: { value: 12, min: 1, max: 100, step: 1 }, // big cases in a row with none lost
  m_beds: { value: 5, min: 4, max: 8, step: 1 },
  m_robbers: { value: 15, min: 1, max: 100, step: 1 },
  m_rush_cases: { value: 30, min: 1, max: 300, step: 1 },
  m_rush_time: { value: 180, min: 10, max: 900, step: 10 }, // seconds
  m_dealers: { value: 15, min: 1, max: 100, step: 1 },
  m_calm_time: { value: 120, min: 5, max: 600, step: 5 }, // seconds with no red light

  // The chief's office: simple calls. The prize grows with the station's level; rep is a share of the next level
  chefe_open: { value: 1, min: 1, max: 30, step: 1 },
  call_every: { value: 60, min: 5, max: 600, step: 5 }, // seconds between calls, more or less
  call_first: { value: 45, min: 1, max: 600, step: 5 },
  call_queue: { value: 3, min: 1, max: 10, step: 1 }, // unanswered calls at once
  call_ring: { value: 60, min: 5, max: 600, step: 5 }, // seconds to answer
  call_wait: { value: 90, min: 5, max: 600, step: 5 }, // seconds to send someone once accepted
  call_growth: { value: 1.4, min: 1, max: 3, step: 0.05 },
  call_som_time: { value: 14, min: 3, max: 300, step: 1 },
  call_som_cash: { value: 45, min: 0, max: 5000, step: 5 },
  call_som_rep: { value: 0.1, min: 0, max: 1, step: 0.01 },
  call_furto_time: { value: 10, min: 3, max: 300, step: 1 },
  call_furto_cash: { value: 60, min: 0, max: 5000, step: 5 },
  call_furto_rep: { value: 0, min: 0, max: 1, step: 0.01 },
  call_transito_time: { value: 10, min: 3, max: 300, step: 1 },
  call_transito_cash: { value: 0, min: 0, max: 5000, step: 5 },
  call_transito_rep: { value: 0.25, min: 0, max: 1, step: 0.01 },
  call_apoio_time: { value: 20, min: 3, max: 300, step: 1 },
  call_apoio_cash: { value: 0, min: 0, max: 5000, step: 5 },
  call_apoio_rep: { value: 0.3, min: 0, max: 1, step: 0.01 },
  call_help: { value: 0.2, min: 0, max: 2, step: 0.05 }, // each agent sent solves it this much faster
  call_help_lv: { value: 0.1, min: 0, max: 1, step: 0.01 },
  call_risk: { value: 0.2, min: 0, max: 1, step: 0.05 }, // chance of a tired agent or a repair
  call_calm: { value: 0.6, min: 0, max: 1, step: 0.05 }, // each agent sent multiplies that chance by this
  call_tired: { value: 25, min: 0, max: 600, step: 5 },
  call_fix: { value: 15, min: 1, max: 600, step: 5 },
  call_tokens: { value: 1, min: 0, max: 50, step: 1 }, // for each agent sent
  m_calls: { value: 5, min: 1, max: 50, step: 1 }, // mission: calls answered

  // Mission prizes
  prize_base: { value: 50, min: 5, max: 1000, step: 5 }, // the first mission
  prize_growth: { value: 1.125, min: 1, max: 2, step: 0.005 }, // each later mission pays this much more
  prize_room: { value: 2, min: 0, max: 20, step: 0.5 }, // an endless mission pays this many upgrades
  prize_xp: { value: 3, min: 0, max: 50, step: 1 },
  claim_wait: { value: 12, min: 1, max: 60, step: 1 }, // seconds before a finished mission pays by itself

  // The optional bonus (a pretend video)
  ad_len: { value: 4, min: 1, max: 30, step: 1 }, // seconds
  ad_cooldown: { value: 120, min: 0, max: 900, step: 10 }, // seconds
  ad_boost: { value: 2, min: 1, max: 5, step: 0.5 },
  ad_boost_time: { value: 60, min: 5, max: 600, step: 5 }, // seconds

  // Station level: experience comes from closed cases, missions and operations
  xp_base: { value: 8, min: 1, max: 200, step: 1 },
  xp_pow: { value: 1.4, min: 0.5, max: 3, step: 0.05 },

  // When each room opens (station level) and how long it takes to build (seconds)
  fich_open: { value: 1, min: 1, max: 30, step: 1 },
  fich_wait: { value: 6, min: 1, max: 900, step: 1 },
  rec_open: { value: 2, min: 1, max: 30, step: 1 },
  rec_wait: { value: 15, min: 1, max: 900, step: 1 },
  cela_open: { value: 2, min: 1, max: 30, step: 1 },
  cela_wait: { value: 15, min: 1, max: 900, step: 1 },
  inter_open: { value: 2, min: 1, max: 30, step: 1 },
  inter_wait: { value: 20, min: 1, max: 900, step: 1 },
  armas_open: { value: 3, min: 1, max: 30, step: 1 },
  armas_wait: { value: 35, min: 1, max: 900, step: 1 },
  copa_open: { value: 4, min: 1, max: 30, step: 1 },
  copa_wait: { value: 30, min: 1, max: 900, step: 1 },
  cozi_open: { value: 5, min: 1, max: 30, step: 1 },
  cozi_wait: { value: 60, min: 1, max: 900, step: 1 },
  enf_open: { value: 6, min: 1, max: 30, step: 1 },
  enf_wait: { value: 75, min: 1, max: 900, step: 1 },
  acad_open: { value: 8, min: 1, max: 30, step: 1 },
  acad_wait: { value: 100, min: 1, max: 900, step: 1 },

  // Each desk, bed and bench has its own level; together they raise the room's level
  room_step: { value: 2, min: 1, max: 20, step: 1 }, // upgrades for room level 2; each level after asks this many more
  room_bonus: { value: 0.04, min: 0, max: 0.5, step: 0.01 }, // more pay per room level
  spot_step: { value: 2, min: 1, max: 10, step: 1 }, // room levels between one new spot and the next
  bench_calm: { value: 1, min: 0, max: 3, step: 0.05 }, // more patience for who waits on a bench
  bench_calm_lv: { value: 0.1, min: 0, max: 1, step: 0.01 }, // and per bench level
  bench_work: { value: 0.1, min: 0, max: 1, step: 0.01 }, // who sat is attended this much faster
  bench_work_lv: { value: 0.02, min: 0, max: 0.2, step: 0.01 }, // and per bench level
  bench_up: { value: 0.7, min: 0.1, max: 5, step: 0.1 }, // bench upgrade price, times the room's upgrade price
  bench_buy: { value: 3, min: 0.5, max: 20, step: 0.5 }, // one more bench, times the room's upgrade price
  bench_max: { value: 20, min: 3, max: 60, step: 1 },
  m_bench: { value: 3, min: 2, max: 20, step: 1 }, // mission: bench level
  m_room: { value: 3, min: 2, max: 20, step: 1 }, // mission: room level

  // Kitchen, infirmary and gym
  cozi_build: { value: 420, min: 5, max: 9000, step: 10 },
  cozi_up: { value: 70, min: 5, max: 3000, step: 5 },
  cozi_calm: { value: 0.4, min: 0, max: 3, step: 0.05 }, // more patience in every line
  cozi_calm_lv: { value: 0.03, min: 0, max: 0.5, step: 0.01 },
  enf_build: { value: 650, min: 5, max: 9000, step: 10 },
  enf_up: { value: 90, min: 5, max: 3000, step: 5 },
  enf_heal: { value: 1, min: 0, max: 9, step: 0.1 }, // faster rest after a failed operation
  enf_heal_lv: { value: 0.08, min: 0, max: 1, step: 0.01 },
  acad_build: { value: 1400, min: 5, max: 20000, step: 10 },
  acad_up: { value: 130, min: 5, max: 5000, step: 5 },
  acad_power: { value: 0.15, min: 0, max: 2, step: 0.01 }, // stronger teams
  acad_power_lv: { value: 0.02, min: 0, max: 0.5, step: 0.01 },

  // More land: price and the station level that opens each plot
  land_cost0: { value: 700, min: 10, max: 99000, step: 50 },
  land_open0: { value: 4, min: 1, max: 30, step: 1 },
  land_cost1: { value: 3500, min: 10, max: 99000, step: 50 },
  land_open1: { value: 8, min: 1, max: 30, step: 1 },
  land_cost2: { value: 12000, min: 10, max: 99000, step: 50 },
  land_open2: { value: 11, min: 1, max: 30, step: 1 },

  // The prison bus, at the back door
  bus_cycle: { value: 20, min: 2, max: 180, step: 1 }, // seconds between visits
  bus_quick: { value: 0.06, min: 0, max: 0.5, step: 0.01 },
  bus_seats: { value: 7, min: 1, max: 40, step: 1 },
  bus_pay: { value: 2, min: 0, max: 50, step: 0.5 }, // for each prisoner taken
  bus_step: { value: 0.2, min: 0, max: 2, step: 0.05 },
  bus_cost: { value: 50, min: 5, max: 2000, step: 5 },
  bus_growth: { value: 1.45, min: 1.05, max: 4, step: 0.05 },
  yard_max: { value: 12, min: 2, max: 24, step: 1 }, // waiting outside before the cells hold them

  // Agents, by rarity: 0 comum, 1 raro, 2 épico, 3 lendário
  odds0: { value: 62, min: 0, max: 100, step: 1 },
  odds1: { value: 26, min: 0, max: 100, step: 1 },
  odds2: { value: 10, min: 0, max: 100, step: 1 },
  odds3: { value: 2, min: 0, max: 100, step: 1 },
  bonus0: { value: 0.1, min: 0, max: 2, step: 0.01 },
  bonus1: { value: 0.16, min: 0, max: 2, step: 0.01 },
  bonus2: { value: 0.24, min: 0, max: 2, step: 0.01 },
  bonus3: { value: 0.36, min: 0, max: 2, step: 0.01 },
  power0: { value: 6, min: 1, max: 200, step: 1 },
  power1: { value: 9, min: 1, max: 200, step: 1 },
  power2: { value: 14, min: 1, max: 200, step: 1 },
  power3: { value: 22, min: 1, max: 200, step: 1 },
  bonus_lv: { value: 0.15, min: 0, max: 1, step: 0.01 }, // more room bonus per level
  power_lv: { value: 0.3, min: 0, max: 2, step: 0.05 },
  power_other: { value: 0.8, min: 0.1, max: 1, step: 0.05 }, // a jailer's strength next to a patrol officer's
  power_arms: { value: 0.15, min: 0, max: 1, step: 0.05 }, // per armoury level
  recruit_cost: { value: 80, min: 5, max: 5000, step: 5 },
  recruit_growth: { value: 1.22, min: 1, max: 3, step: 0.01 },
  dup_tokens: { value: 10, min: 1, max: 100, step: 1 },
  token_step: { value: 5, min: 1, max: 50, step: 1 },
  agent_cost: { value: 40, min: 1, max: 2000, step: 5 },
  agent_growth: { value: 1.5, min: 1, max: 4, step: 0.05 },
  agent_max: { value: 15, min: 2, max: 50, step: 1 },

  // Operations: difficulty, prize, seconds away and suspects brought in
  op0_d: { value: 6, min: 1, max: 999, step: 1 },
  op0_cash: { value: 30, min: 0, max: 9999, step: 5 },
  op0_time: { value: 18, min: 3, max: 300, step: 1 },
  op0_n: { value: 2, min: 1, max: 8, step: 1 },
  op1_d: { value: 18, min: 1, max: 999, step: 1 },
  op1_cash: { value: 90, min: 0, max: 9999, step: 5 },
  op1_time: { value: 28, min: 3, max: 300, step: 1 },
  op1_n: { value: 3, min: 1, max: 8, step: 1 },
  op2_d: { value: 42, min: 1, max: 999, step: 1 },
  op2_cash: { value: 240, min: 0, max: 9999, step: 5 },
  op2_time: { value: 38, min: 3, max: 300, step: 1 },
  op2_n: { value: 4, min: 1, max: 8, step: 1 },
  op3_d: { value: 85, min: 1, max: 999, step: 1 },
  op3_cash: { value: 600, min: 0, max: 9999, step: 5 },
  op3_time: { value: 50, min: 3, max: 300, step: 1 },
  op3_n: { value: 5, min: 1, max: 8, step: 1 },
  op_growth: { value: 1.15, min: 1, max: 2, step: 0.01 }, // harder after each win
  op_cash_growth: { value: 1.18, min: 1, max: 2, step: 0.01 },
  op_cooldown: { value: 10, min: 0, max: 300, step: 1 },
  op_rest: { value: 45, min: 0, max: 600, step: 5 }, // seconds a beaten team rests
  op_tokens: { value: 4, min: 0, max: 50, step: 1 },
  op_tokens_room: { value: 0.5, min: 0, max: 1, step: 0.05 }, // share of a won operation's tokens for each specialist at a room

  // The wanted: station level, difficulty and reward
  want0_lv: { value: 2, min: 1, max: 40, step: 1 },
  want0_d: { value: 8, min: 1, max: 2000, step: 1 },
  want0_cash: { value: 120, min: 0, max: 99999, step: 10 },
  want1_lv: { value: 4, min: 1, max: 40, step: 1 },
  want1_d: { value: 22, min: 1, max: 2000, step: 1 },
  want1_cash: { value: 350, min: 0, max: 99999, step: 10 },
  want2_lv: { value: 6, min: 1, max: 40, step: 1 },
  want2_d: { value: 45, min: 1, max: 2000, step: 1 },
  want2_cash: { value: 900, min: 0, max: 99999, step: 10 },
  want3_lv: { value: 8, min: 1, max: 40, step: 1 },
  want3_d: { value: 85, min: 1, max: 2000, step: 1 },
  want3_cash: { value: 2200, min: 0, max: 99999, step: 10 },
  want4_lv: { value: 10, min: 1, max: 40, step: 1 },
  want4_d: { value: 130, min: 1, max: 2000, step: 1 },
  want4_cash: { value: 5000, min: 0, max: 99999, step: 10 },
  want5_lv: { value: 12, min: 1, max: 40, step: 1 },
  want5_d: { value: 190, min: 1, max: 2000, step: 1 },
  want5_cash: { value: 12000, min: 0, max: 99999, step: 10 },
  want_time: { value: 35, min: 3, max: 300, step: 1 },
  want_xp: { value: 6, min: 0, max: 100, step: 1 },
};
