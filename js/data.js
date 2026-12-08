/* War of Ages web tester: every rule, number and name in the game.
   EVERYTHING HERE IS A STAND-IN for play-testing. Play-testing decides what stays. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA = root.WOA || {};
  var D = W.D = {};

  D.maxLevel = 40;
  D.growth = function (lvl) { return 1 + 0.07 * (lvl - 1); };

  D.rarity = {
    common:    { name: 'Common',    mult: 1.00, color: '#a9b1ba', gear: 1.00, subs: 0, order: 0 },
    uncommon:  { name: 'Uncommon',  mult: 1.05, color: '#63b56b', gear: 1.00, subs: 0, order: 0.5 },   /* heroes only (stand-in numbers); no gear is Uncommon */
    rare:      { name: 'Rare',      mult: 1.10, color: '#5b9be6', gear: 1.25, subs: 1, order: 1 },
    epic:      { name: 'Epic',      mult: 1.22, color: '#b074ea', gear: 1.55, subs: 2, order: 2 },
    legendary: { name: 'Legendary', mult: 1.36, color: '#f0bf55', gear: 1.90, subs: 3, order: 3 }
  };
  D.rarityOrder = ['common', 'rare', 'epic', 'legendary'];   /* the rarities gear comes in */
  D.roles = { attack: 'Attack', defense: 'Defense', support: 'Support' };
  /* Three classes, with the weapon inside: a hero's class follows the weapon they carry (D.horde.heroWeapon).
     A class is a label to read a hero by; it changes no number. */
  D.classes = {
    melee:  { name: 'Melee',  text: 'Blades and spears. In Horde Defense they fight at the wall; a Support hero can also take a tower.' },
    ranged: { name: 'Ranged', text: 'Bows and thrown axes. In Horde Defense they can take a tower.' },
    mage:   { name: 'Mage',   text: 'Spells. In Horde Defense they can take a tower.' }
  };
  D.classOrder = ['melee', 'ranged', 'mage'];
  D.weaponClass = { blade: 'melee', spear: 'melee', bow: 'ranged', axes: 'ranged', spell: 'mage' };
  D.weaponOf = function (id) { return D.horde.heroWeapon[id] || 'blade'; };
  D.classOf = function (id) { return D.weaponClass[D.weaponOf(id)] || 'melee'; };

  D.ages = {
    viking: { name: 'The Viking Age', short: 'Vikings', years: '793 to 1066',
      blurb: 'Raiders, traders and settlers of the northern seas. The first Age to wake on the continent.',
      /* Each Age gives its heroes a passive of its own (from the design). Which passive, and its number, are stand-ins. */
      passive: { id: 'raid', name: 'Raider\'s Fury', desc: 'Every Viking hero has this. When one of them defeats an enemy, that hero\'s next turn comes 25% sooner.', tm: 0.25 } },
    second: { name: 'The next Age', short: '???', years: 'not yet written', locked: true,
      blurb: 'Another stretch of history is stirring. It opens in a later build.' }
  };

  /* Buffs and harms. val = strength. */
  D.fx = {
    atkUp:   { name: 'Attack Up',     good: true,  icon: 'atk_up',   val: 0.25, desc: 'Attack +25%' },
    defUp:   { name: 'Defense Up',    good: true,  icon: 'def_up',   val: 0.40, desc: 'Defense +40%' },
    spdUp:   { name: 'Speed Up',      good: true,  icon: 'spd_up',   val: 0.25, desc: 'Speed +25%' },
    regen:   { name: 'Mending',       good: true,  icon: 'regen',    val: 0.04, desc: 'Heals 4% of max health each turn' },
    shield:  { name: 'Shield',        good: true,  icon: 'shield_buff', desc: 'Soaks up damage' },
    taunt:   { name: 'Taunt',         good: true,  icon: 'taunt',    desc: 'Enemies must attack this fighter' },
    atkDown: { name: 'Attack Down',   good: false, icon: 'atk_down', val: 0.25, desc: 'Attack -25%' },
    defDown: { name: 'Defense Down',  good: false, icon: 'def_down', val: 0.30, desc: 'Defense -30%' },
    spdDown: { name: 'Speed Down',    good: false, icon: 'spd_down', val: 0.25, desc: 'Speed -25%' },
    mark:    { name: 'Marked',        good: false, icon: 'mark',     val: 0.25, desc: 'Takes 25% more damage' },
    bleed:   { name: 'Bleeding',      good: false, icon: 'bleed',    val: 0.05, boss: 0.02, dot: true, desc: 'Loses 5% of max health each turn' },
    burn:    { name: 'Burning',       good: false, icon: 'burn',     val: 0.04, boss: 0.015, dot: true, desc: 'Loses 4% of max health each turn, and healing is halved' },
    poison:  { name: 'Brine Rot',     good: false, icon: 'poison',   val: 0.03, boss: 0.012, dot: true, desc: 'Loses 3% of max health each turn' },
    stun:    { name: 'Stunned',       good: false, icon: 'stun',     skip: true, desc: 'Misses the next turn' },
    freeze:  { name: 'Frozen',        good: false, icon: 'freeze',   skip: true, desc: 'Misses the next turn' }
  };

  function S(id, name, icon, cd, kind, target, desc, fx) { return { id: id, name: name, icon: icon, cd: cd, kind: kind, target: target, desc: desc, fx: fx }; }

  /* ---------- Heroes: the Viking Age ----------
     A hero's rarity never changes (from the design). Rare, Epic and Legendary heroes come from summoning; Common and
     Uncommon heroes join in the Campaign (D.joins).
     The design's Mythic heroes (real and mythological figures, Norse gods for the Vikings) are not in the tester yet. */
  D.heroes = {
    ketil: { id: 'ketil', name: 'Ketil', title: 'Raider', age: 'viking', role: 'attack', rarity: 'rare',
      base: { hp: 900, atk: 104, def: 50, spd: 101, crit: 10 },
      lore: 'First over the side of the ship and first back with his arms full.',
      passive: { id: 'plunder', name: 'Plunder', desc: 'With Ketil on the team, fights pay 10% more Silver.' },
      skills: [
        S('ketil1', 'Spear Jab', 'pierce', 0, 'melee', 'enemy', 'Strikes one enemy. 25% chance to cause Bleeding for 2 turns.', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 0.25 }]),
        S('ketil2', 'Axe Volley', 'throw_axe', 3, 'ranged', 'all', 'Throws axes at every enemy.', [{ k: 'dmg', m: 0.72 }]),
        S('ketil3', 'Smash and Grab', 'strike', 4, 'melee', 'enemy', 'A heavy blow on one enemy. If it falls, Ketil acts again sooner.', [{ k: 'dmg', m: 1.75 }, { k: 'onKill', fx: [{ k: 'tm', v: 0.6, to: 'self' }] }])
      ] },
    ylva: { id: 'ylva', name: 'Ylva', title: 'Huntress', age: 'viking', role: 'attack', rarity: 'rare',
      base: { hp: 820, atk: 110, def: 44, spd: 106, crit: 12 },
      lore: 'She fed a whole steading through three hard winters with one bow.',
      passive: { id: 'keenEye', name: 'Keen Eye', desc: 'Ylva has +15% critical chance.', crit: 15 },
      skills: [
        S('ylva1', 'Loose', 'arrow', 0, 'ranged', 'enemy', 'Shoots one enemy.', [{ k: 'dmg', m: 1.0 }]),
        S('ylva2', 'Marked Shot', 'mark', 3, 'ranged', 'enemy', 'Shoots one enemy and Marks it for 2 turns, so it takes 25% more damage.', [{ k: 'dmg', m: 1.45 }, { k: 'debuff', id: 'mark', turns: 2, chance: 1 }]),
        S('ylva3', 'Hail of Arrows', 'volley', 4, 'ranged', 'all', 'Three arrows at random enemies.', [{ k: 'dmg', m: 0.8, to: 'random', n: 3 }])
      ] },
    torvald: { id: 'torvald', name: 'Torvald', title: 'Huscarl', age: 'viking', role: 'defense', rarity: 'rare', starter: true,
      base: { hp: 1260, atk: 68, def: 86, spd: 94, crit: 8 },
      lore: 'A house guard who has never once stepped back from a shield wall.',
      passive: { id: 'bulwark', name: 'Bulwark', desc: 'Torvald takes 15% less damage.', reduce: 0.15 },
      skills: [
        S('torvald1', 'Spear Thrust', 'pierce', 0, 'melee', 'enemy', 'Strikes one enemy. Hits harder the more Defense Torvald has.', [{ k: 'dmg', m: 0.8, scale: 'def' }]),
        S('torvald2', 'Shield Wall', 'guard', 4, 'support', 'self', 'Taunts every enemy and raises his own Defense for 2 turns.', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'defUp', turns: 2, to: 'self' }]),
        S('torvald3', 'Hold the Line', 'rally', 5, 'support', 'allies', 'Gives every ally a Shield worth 10% of Torvald\'s max health for 2 turns.', [{ k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.1 }])
      ] },
    eira: { id: 'eira', name: 'Eira', title: 'Healer', age: 'viking', role: 'support', rarity: 'rare', starter: true,
      base: { hp: 1010, atk: 82, def: 60, spd: 104, crit: 8 },
      lore: 'She knows which moss stops bleeding and which words stop fear.',
      passive: { id: 'herbLore', name: 'Herb Lore', desc: 'Eira\'s healing is 25% stronger on allies below half health.', bonus: 0.25 },
      skills: [
        S('eira1', 'Staff Strike', 'bash', 0, 'melee', 'enemy', 'Strikes one enemy and heals the most wounded ally a little.', [{ k: 'dmg', m: 0.8 }, { k: 'heal', m: 0.35, to: 'lowest' }]),
        S('eira2', 'Poultice', 'heal', 3, 'support', 'ally', 'Heals the most wounded ally and removes one harm from them.', [{ k: 'heal', m: 2.0, to: 'lowest' }, { k: 'cleanse', to: 'lowest', n: 1 }]),
        S('eira3', 'Hearth Smoke', 'cleanse', 5, 'support', 'allies', 'Heals every ally and gives them Mending for 2 turns.', [{ k: 'heal', m: 0.9, to: 'allies' }, { k: 'buff', id: 'regen', turns: 2, to: 'allies' }])
      ] },
    sigrid: { id: 'sigrid', name: 'Sigrid', title: 'Shieldmaiden', age: 'viking', role: 'attack', rarity: 'legendary',
      base: { hp: 960, atk: 108, def: 58, spd: 100, crit: 12 },
      lore: 'She took up her father\'s shield the day he fell, and has not put it down.',
      passive: { id: 'bloodScent', name: 'Blood Scent', desc: 'Sigrid deals 25% more damage to Bleeding enemies.', bonus: 0.25 },
      skills: [
        S('sigrid1', 'Axe Chop', 'strike', 0, 'melee', 'enemy', 'Strikes one enemy. 40% chance to cause Bleeding for 2 turns.', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 0.4 }]),
        S('sigrid2', 'Cleave', 'cleave', 3, 'melee', 'enemy', 'A wide swing: full force on one enemy and half force on the others.', [{ k: 'dmg', m: 1.25 }, { k: 'dmg', m: 0.6, to: 'others' }]),
        S('sigrid3', 'Shield Bash', 'bash', 4, 'melee', 'enemy', 'Slams one enemy. 65% chance to Stun it for 1 turn.', [{ k: 'dmg', m: 1.35 }, { k: 'debuff', id: 'stun', turns: 1, chance: 0.65 }])
      ] },
    hallvard: { id: 'hallvard', name: 'Hallvard', title: 'Skald', age: 'viking', role: 'support', rarity: 'epic',
      base: { hp: 980, atk: 84, def: 58, spd: 108, crit: 8 },
      lore: 'A poet who has sung at three kings\' tables and fought in all their wars.',
      passive: { id: 'verse', name: 'Long Verse', desc: 'Helpful effects Hallvard gives last 1 turn longer.' },
      skills: [
        S('hallvard1', 'Biting Verse', 'song', 0, 'melee', 'enemy', 'Strikes one enemy. 35% chance to lower its Attack for 2 turns.', [{ k: 'dmg', m: 0.9 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.35 }]),
        S('hallvard2', 'War Song', 'roar', 4, 'support', 'allies', 'Raises every ally\'s Attack for 2 turns and hurries their next turn.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'tm', v: 0.15, to: 'allies' }]),
        S('hallvard3', 'Rousing Chorus', 'rally', 5, 'support', 'allies', 'Raises every ally\'s Speed for 2 turns and removes one harm from each.', [{ k: 'buff', id: 'spdUp', turns: 2, to: 'allies' }, { k: 'cleanse', to: 'allies', n: 1 }])
      ] },
    brand: { id: 'brand', name: 'Brand', title: 'Smith', age: 'viking', role: 'defense', rarity: 'rare',
      base: { hp: 1180, atk: 72, def: 90, spd: 92, crit: 8 },
      lore: 'He knows exactly where mail is weakest, because he made most of it.',
      passive: { id: 'tempered', name: 'Tempered', desc: 'Brand\'s Defense cannot be lowered.' },
      skills: [
        S('brand1', 'Hammer Blow', 'hammer', 0, 'melee', 'enemy', 'Strikes one enemy, harder the more Defense Brand has. 40% chance to lower its Defense for 2 turns.', [{ k: 'dmg', m: 0.75, scale: 'def' }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.4 }]),
        S('brand2', 'Sunder', 'execute', 3, 'melee', 'enemy', 'A crushing blow that always lowers the enemy\'s Defense for 2 turns.', [{ k: 'dmg', m: 1.55, scale: 'def' }, { k: 'debuff', id: 'defDown', turns: 2, chance: 1 }]),
        S('brand3', 'Temper Steel', 'guard', 5, 'support', 'allies', 'Raises every ally\'s Defense for 2 turns and gives each a small Shield.', [{ k: 'buff', id: 'defUp', turns: 2, to: 'allies' }, { k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.08 }])
      ] },
    ulf: { id: 'ulf', name: 'Ulf', title: 'Berserker', age: 'viking', role: 'attack', rarity: 'epic', starter: true,
      base: { hp: 1000, atk: 116, def: 46, spd: 104, crit: 14 },
      lore: 'He wears the bear\'s skin and, when the horns sound, the bear\'s temper.',
      passive: { id: 'rage', name: 'Bear\'s Rage', desc: 'Ulf deals 4% more damage for every 10% of health he is missing.', per: 0.04 },
      skills: [
        S('ulf1', 'Double Hew', 'cleave', 0, 'melee', 'enemy', 'Two quick blows on one enemy.', [{ k: 'dmg', m: 0.6, hits: 2 }]),
        S('ulf2', 'Blood Frenzy', 'frenzy', 4, 'support', 'self', 'Raises his own Attack and Speed for 2 turns and acts again at once.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'self' }, { k: 'buff', id: 'spdUp', turns: 2, to: 'self' }, { k: 'tm', v: 1.0, to: 'self' }]),
        S('ulf3', 'Reaver\'s Leap', 'execute', 4, 'melee', 'enemy', 'A killing blow: 50% more damage to enemies below half health, and Ulf heals for 30% of the damage.', [{ k: 'dmg', m: 2.4, low: 0.5, steal: 0.3 }])
      ] },
    runa: { id: 'runa', name: 'Runa', title: 'Seeress', age: 'viking', role: 'support', rarity: 'epic',
      base: { hp: 990, atk: 88, def: 56, spd: 110, crit: 8 },
      lore: 'She carries an iron staff and answers questions nobody has asked yet.',
      passive: { id: 'foresight', name: 'Foresight', desc: 'With Runa on the team, every ally starts the fight 20% closer to their first turn.', tm: 0.2 },
      skills: [
        S('runa1', 'Ill Omen', 'curse', 0, 'magic', 'enemy', 'Strikes one enemy. 50% chance to lower its Speed for 2 turns.', [{ k: 'dmg', m: 0.9 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.5 }]),
        S('runa2', 'Doom-Sight', 'rune', 4, 'magic', 'all', 'Lowers the Attack of every enemy for 2 turns (80% chance each) and pushes back their next turn.', [{ k: 'dmg', m: 0.5 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.8 }, { k: 'tm', v: -0.2, to: 'all' }]),
        S('runa3', 'Weave Fate', 'storm', 5, 'support', 'allies', 'Heals every ally a little and brings all their next turns closer.', [{ k: 'heal', pct: 0.08, to: 'allies' }, { k: 'tm', v: 0.25, to: 'allies' }])
      ] },
    hrafn: { id: 'hrafn', name: 'Jarl Hrafn', title: 'Jarl', age: 'viking', role: 'attack', rarity: 'legendary', starter: true,
      base: { hp: 1040, atk: 112, def: 62, spd: 103, crit: 12 },
      lore: 'Lord of a hundred oars. Men follow him because he has never asked them to go first.',
      passive: { id: 'aura', name: 'Wolf Lord', desc: 'With the Jarl on the team, every ally has 10% more Attack.', atk: 0.1 },
      skills: [
        S('hrafn1', 'Lordly Stroke', 'strike', 0, 'melee', 'enemy', 'Strikes one enemy.', [{ k: 'dmg', m: 1.1 }]),
        S('hrafn2', 'Howl of the Pack', 'roar', 4, 'support', 'allies', 'Raises every ally\'s Attack and Defense for 2 turns.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'buff', id: 'defUp', turns: 2, to: 'allies' }]),
        S('hrafn3', 'Jarl\'s Judgment', 'execute', 5, 'melee', 'enemy', 'A mighty blow that cuts through 30% of the enemy\'s Defense. If it falls, his spirit wolf leaps onto another enemy and every ally is healed a little.', [{ k: 'dmg', m: 2.6, pierce: 0.3 }, { k: 'onKill', fx: [{ k: 'heal', pct: 0.1, to: 'allies' }, { k: 'dmg', m: 1.2, to: 'random', n: 1 }] }])
      ],
      moves: { hrafn1: 'strike', hrafn2: 'banner', hrafn3: 'judgment' } },
    /* Seven more heroes, added in 0.4.0 so there is more to summon. Stand-ins like the first ten. */
    astrid: { id: 'astrid', name: 'Astrid', title: 'Spear-Maiden', age: 'viking', role: 'attack', rarity: 'rare',
      base: { hp: 880, atk: 106, def: 50, spd: 105, crit: 10 },
      lore: 'She learned the spear keeping wolves off her father\'s sheep. Raiders turned out to be slower.',
      passive: { id: 'keenEye', name: 'Steady Hand', desc: 'Astrid has +10% critical chance.', crit: 10 },
      skills: [
        S('astrid1', 'Long Reach', 'pierce', 0, 'melee', 'enemy', 'Strikes one enemy. 30% chance to lower its Defense for 2 turns.', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.3 }]),
        S('astrid2', 'Skewer', 'execute', 3, 'melee', 'enemy', 'A thrust that cuts through 30% of the enemy\'s Defense.', [{ k: 'dmg', m: 1.6, pierce: 0.3 }]),
        S('astrid3', 'Hedge of Spears', 'guard', 5, 'support', 'allies', 'Raises every ally\'s Defense for 2 turns.', [{ k: 'buff', id: 'defUp', turns: 2, to: 'allies' }])
      ] },
    bjorn: { id: 'bjorn', name: 'Bjorn', title: 'Axeman', age: 'viking', role: 'attack', rarity: 'rare',
      base: { hp: 960, atk: 108, def: 48, spd: 97, crit: 10 },
      lore: 'A woodcutter who found that men fall faster than oaks.',
      passive: { id: 'rage', name: 'Stubborn', desc: 'Bjorn deals 3% more damage for every 10% of health he is missing.', per: 0.03 },
      skills: [
        S('bjorn1', 'Hew', 'strike', 0, 'melee', 'enemy', 'Strikes one enemy.', [{ k: 'dmg', m: 1.05 }]),
        S('bjorn2', 'Great Cleave', 'cleave', 3, 'melee', 'enemy', 'A wide swing: full force on one enemy and half force on the others.', [{ k: 'dmg', m: 1.2 }, { k: 'dmg', m: 0.55, to: 'others' }]),
        S('bjorn3', 'Fell the Oak', 'hammer', 4, 'melee', 'enemy', 'A heavy blow. 50% chance to Stun the enemy for 1 turn.', [{ k: 'dmg', m: 1.55 }, { k: 'debuff', id: 'stun', turns: 1, chance: 0.5 }])
      ] },
    gudrun: { id: 'gudrun', name: 'Gudrun', title: 'Wise-Woman', age: 'viking', role: 'support', rarity: 'rare',
      base: { hp: 1040, atk: 80, def: 64, spd: 102, crit: 8 },
      lore: 'Every village has one. Nobody crosses her, and everybody comes to her when the fever does.',
      passive: { id: 'bulwark', name: 'Thick Furs', desc: 'Gudrun takes 10% less damage.', reduce: 0.1 },
      skills: [
        S('gudrun1', 'Rap of the Staff', 'bash', 0, 'melee', 'enemy', 'Strikes one enemy. 30% chance to lower its Attack for 2 turns.', [{ k: 'dmg', m: 0.85 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.3 }]),
        S('gudrun2', 'Warding Charm', 'rune', 4, 'support', 'allies', 'Gives every ally a Shield worth 9% of Gudrun\'s max health for 2 turns.', [{ k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.09 }]),
        S('gudrun3', 'Bitter Brew', 'cleanse', 4, 'support', 'allies', 'Removes one harm from every ally and gives them Mending for 2 turns.', [{ k: 'cleanse', to: 'allies', n: 1 }, { k: 'buff', id: 'regen', turns: 2, to: 'allies' }])
      ] },
    leif: { id: 'leif', name: 'Leif', title: 'Skirmisher', age: 'viking', role: 'attack', rarity: 'rare',
      base: { hp: 840, atk: 104, def: 46, spd: 109, crit: 12 },
      lore: 'Too light for the shield wall, so he runs ahead of it and makes the other side angry.',
      passive: { id: 'keenEye', name: 'Sharp-Eyed', desc: 'Leif has +12% critical chance.', crit: 12 },
      skills: [
        S('leif1', 'Quick Throw', 'throw_axe', 0, 'ranged', 'enemy', 'Throws an axe at one enemy.', [{ k: 'dmg', m: 0.95 }]),
        S('leif2', 'Hamstring', 'trap', 3, 'ranged', 'enemy', 'Hits one enemy and lowers its Speed for 2 turns (80% chance).', [{ k: 'dmg', m: 1.25 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.8 }]),
        S('leif3', 'Run Them Ragged', 'volley', 4, 'ranged', 'all', 'Throws axes at every enemy and pushes back their next turns.', [{ k: 'dmg', m: 0.6 }, { k: 'tm', v: -0.15, to: 'all' }])
      ] },
    thyra: { id: 'thyra', name: 'Thyra', title: 'Sword-Dancer', age: 'viking', role: 'attack', rarity: 'epic',
      base: { hp: 940, atk: 114, def: 50, spd: 108, crit: 14 },
      lore: 'She fights the way others dance at midsummer, and she has never had to pay for her own ale.',
      passive: { id: 'bloodScent', name: 'Red Blade', desc: 'Thyra deals 20% more damage to Bleeding enemies.', bonus: 0.2 },
      skills: [
        S('thyra1', 'Twin Cuts', 'cleave', 0, 'melee', 'enemy', 'Two quick cuts on one enemy. 45% chance to cause Bleeding for 2 turns.', [{ k: 'dmg', m: 0.58, hits: 2 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 0.45 }]),
        S('thyra2', 'Whirl', 'storm', 3, 'melee', 'all', 'Strikes every enemy. 50% chance to cause Bleeding for 2 turns.', [{ k: 'dmg', m: 0.8 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 0.5 }]),
        S('thyra3', 'Last Step', 'execute', 4, 'melee', 'enemy', 'A killing blow: 40% more damage to enemies below half health. If it falls, Thyra acts again sooner.', [{ k: 'dmg', m: 2.0, low: 0.4 }, { k: 'onKill', fx: [{ k: 'tm', v: 0.5, to: 'self' }] }])
      ] },
    njal: { id: 'njal', name: 'Old Njal', title: 'Lawspeaker', age: 'viking', role: 'support', rarity: 'epic',
      base: { hp: 1000, atk: 86, def: 60, spd: 106, crit: 8 },
      lore: 'He knows the whole law by heart, and exactly which part of it you have just broken.',
      passive: { id: 'verse', name: 'Long Memory', desc: 'Helpful effects Old Njal gives last 1 turn longer.' },
      skills: [
        S('njal1', 'Rebuke', 'curse', 0, 'magic', 'enemy', 'Strikes one enemy. 40% chance to lower its Attack for 2 turns.', [{ k: 'dmg', m: 0.9 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.4 }]),
        S('njal2', 'Outlawed', 'mark', 3, 'magic', 'enemy', 'Marks one enemy for 2 turns, so it takes 25% more damage. 80% chance to lower its Defense for 2 turns.', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'mark', turns: 2, chance: 1 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.8 }]),
        S('njal3', 'Call the Thing', 'rally', 5, 'support', 'allies', 'Raises every ally\'s Attack and Speed for 2 turns.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'buff', id: 'spdUp', turns: 2, to: 'allies' }])
      ] },
    svanhild: { id: 'svanhild', name: 'Svanhild', title: 'Storm-Caller', age: 'viking', role: 'attack', rarity: 'legendary',
      base: { hp: 980, atk: 110, def: 56, spd: 105, crit: 12 },
      lore: 'Ships that carry her never want for wind. Ships that cross her never reach the shore.',
      passive: { id: 'bulwark', name: 'Sea-Blessed', desc: 'Svanhild takes 12% less damage.', reduce: 0.12 },
      skills: [
        S('svanhild1', 'Gale', 'storm', 0, 'magic', 'enemy', 'Strikes one enemy. 35% chance to lower its Speed for 2 turns.', [{ k: 'dmg', m: 1.05 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.35 }]),
        S('svanhild2', 'Riptide', 'curse', 3, 'magic', 'all', 'Strikes every enemy and pushes back their next turns.', [{ k: 'dmg', m: 0.8 }, { k: 'tm', v: -0.12, to: 'all' }]),
        S('svanhild3', 'Maelstrom', 'storm', 5, 'magic', 'all', 'A great storm on every enemy. 25% chance to Stun each for 1 turn.', [{ k: 'dmg', m: 1.2 }, { k: 'debuff', id: 'stun', turns: 1, chance: 0.25 }])
      ] },
    /* Eight more heroes: a Legendary Defense, a Legendary Support, and the first Uncommon and Common heroes. Some are made
       for one mode. Stand-ins like the rest. */
    arnbjorg: { id: 'arnbjorg', name: 'Arnbjorg', title: 'Axe-Warden', age: 'viking', role: 'defense', rarity: 'legendary',
      base: { hp: 1260, atk: 60, def: 90, spd: 96, crit: 8 },
      lore: 'She holds the shield in one hand and throws with the other, and she has never needed a third.',
      passive: { id: 'bulwark', name: 'Iron Hide', desc: 'Arnbjorg takes 18% less damage.', reduce: 0.18 },
      skills: [
        S('arnbjorg1', 'Bearded Axe', 'throw_axe', 0, 'ranged', 'enemy', 'Throws an axe at one enemy, harder the more Defense Arnbjorg has. 30% chance to lower its Attack for 2 turns.', [{ k: 'dmg', m: 0.75, scale: 'def' }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.3 }]),
        S('arnbjorg2', 'Plant the Shield', 'guard', 4, 'support', 'self', 'Taunts every enemy and gives Arnbjorg a Shield worth 15% of her max health, both for 2 turns.', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'shield', turns: 2, to: 'self', pctHp: 0.15 }]),
        S('arnbjorg3', 'Break Their Boast', 'volley', 4, 'ranged', 'all', 'Knocks one helpful effect off every enemy (a Shield, a Taunt, a raised stat), then throws axes at them, harder the more Defense Arnbjorg has.', [{ k: 'strip', n: 1 }, { k: 'dmg', m: 0.5, scale: 'def' }])
      ] },
    ingunn: { id: 'ingunn', name: 'Ingunn', title: 'Charm-Singer', age: 'viking', role: 'support', rarity: 'legendary',
      base: { hp: 1040, atk: 90, def: 60, spd: 106, crit: 8 },
      lore: 'Sailors pay her to sing over their ships. None of them has ever asked for the silver back.',
      passive: { id: 'verse', name: 'Long Song', desc: 'Helpful effects Ingunn gives last 1 turn longer.' },
      skills: [
        S('ingunn1', 'Sharp Charm', 'curse', 0, 'magic', 'enemy', 'Strikes one enemy and heals the most wounded ally a little.', [{ k: 'dmg', m: 0.85 }, { k: 'heal', m: 0.35, to: 'lowest' }]),
        S('ingunn2', 'Charm of Shelter', 'rune', 3, 'support', 'allies', 'Gives every ally a Shield worth 6% of Ingunn\'s max health for 2 turns and removes one harm from each.', [{ k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.06 }, { k: 'cleanse', to: 'allies', n: 1 }]),
        S('ingunn3', 'Healing Song', 'heal', 5, 'support', 'allies', 'Heals every ally and raises their Attack for 2 turns.', [{ k: 'heal', m: 0.8, to: 'allies' }, { k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }])
      ] },
    grim: { id: 'grim', name: 'Grim', title: 'Trapper', age: 'viking', role: 'attack', rarity: 'uncommon',
      base: { hp: 960, atk: 98, def: 52, spd: 115, crit: 10 },
      lore: 'He has snared everything that walks in the northern woods, and he is not fussy about what comes next.',
      passive: { id: 'bloodScent', name: 'Cruel Barbs', desc: 'Grim deals 35% more damage to Bleeding enemies.', bonus: 0.35 },
      skills: [
        S('grim1', 'Snare Jab', 'pierce', 0, 'melee', 'enemy', 'Strikes one enemy. 40% chance to lower its Speed for 2 turns.', [{ k: 'dmg', m: 1.3 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.4 }]),
        S('grim2', 'Barbed Snare', 'trap', 2, 'melee', 'enemy', 'Strikes one enemy, causes Bleeding for 2 turns and lowers its Defense for 2 turns.', [{ k: 'dmg', m: 1.7 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 1 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 1 }]),
        S('grim3', 'Run It Down', 'mark', 4, 'melee', 'enemy', 'Strikes one enemy, Marks it for 2 turns so it takes 25% more damage, and pushes back its next turn.', [{ k: 'dmg', m: 2.5 }, { k: 'debuff', id: 'mark', turns: 2, chance: 1 }, { k: 'tm', v: -0.3, to: 'target' }])
      ] },
    finn: { id: 'finn', name: 'Finn', title: 'Wright', age: 'viking', role: 'support', rarity: 'uncommon',
      base: { hp: 1000, atk: 74, def: 62, spd: 90, crit: 6 },
      lore: 'He builds gates for a living. He has never once been paid to open one.',
      passive: { id: 'tempered', name: 'Seasoned Oak', desc: 'Finn\'s Defense cannot be lowered.' },
      skills: [
        S('finn1', 'Hatchet Toss', 'throw_axe', 0, 'ranged', 'enemy', 'Throws a hatchet at one enemy.', [{ k: 'dmg', m: 0.85 }]),
        S('finn2', 'Patch the Shields', 'guard', 4, 'support', 'allies', 'Gives every ally a Shield worth 6% of Finn\'s max health for 2 turns.', [{ k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.06 }]),
        S('finn3', 'Shore Up', 'hammer', 5, 'support', 'ally', 'Gives the most wounded ally a Shield worth 15% of Finn\'s max health and raises their Defense, both for 2 turns.', [{ k: 'buff', id: 'shield', turns: 2, to: 'lowest', pctHp: 0.15 }, { k: 'buff', id: 'defUp', turns: 2, to: 'lowest' }])
      ] },
    vigdis: { id: 'vigdis', name: 'Vigdis', title: 'Rune-Carver', age: 'viking', role: 'defense', rarity: 'uncommon',
      base: { hp: 1150, atk: 80, def: 80, spd: 102, crit: 6 },
      lore: 'She cuts a ring of runes into the ground before every fight and dares the enemy to cross it.',
      passive: { id: 'bulwark', name: 'Rune-Warded', desc: 'Vigdis takes 12% less damage.', reduce: 0.12 },
      skills: [
        S('vigdis1', 'Binding Word', 'curse', 0, 'magic', 'enemy', 'Strikes one enemy. 30% chance to lower its Attack for 2 turns.', [{ k: 'dmg', m: 0.85 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.3 }]),
        S('vigdis2', 'Ward Circle', 'rune', 4, 'support', 'allies', 'Taunts every enemy and gives every ally a Shield worth 8% of Vigdis\'s max health, both for 2 turns.', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'shield', turns: 2, to: 'allies', pctHp: 0.08 }]),
        S('vigdis3', 'Hex of Weakness', 'storm', 5, 'magic', 'all', 'Strikes every enemy and lowers their Attack for 2 turns (60% chance each).', [{ k: 'dmg', m: 0.75 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.6 }])
      ] },
    toke: { id: 'toke', name: 'Toke', title: 'Horn-Blower', age: 'viking', role: 'support', rarity: 'common',
      base: { hp: 1000, atk: 78, def: 58, spd: 112, crit: 6 },
      lore: 'He cannot sing and he cannot fight much, but every crew he has blown the horn for has got there first.',
      passive: { id: 'foresight', name: 'Early Horn', desc: 'With Toke on the team, every ally starts the fight 20% closer to their first turn.', tm: 0.2 },
      skills: [
        S('toke1', 'Rough Swing', 'strike', 0, 'melee', 'enemy', 'Strikes one enemy and brings every ally\'s next turn 10% closer.', [{ k: 'dmg', m: 0.8 }, { k: 'tm', v: 0.1, to: 'allies' }]),
        S('toke2', 'Sound the Horn', 'roar', 3, 'support', 'allies', 'Raises every ally\'s Speed for 2 turns and brings all their next turns 30% closer.', [{ k: 'buff', id: 'spdUp', turns: 2, to: 'allies' }, { k: 'tm', v: 0.3, to: 'allies' }]),
        S('toke3', 'War Cry', 'rally', 4, 'support', 'allies', 'Raises every ally\'s Attack for 2 turns and removes one harm from each.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'cleanse', to: 'allies', n: 1 }])
      ] },
    dagny: { id: 'dagny', name: 'Dagny', title: 'Lookout', age: 'viking', role: 'attack', rarity: 'common',
      base: { hp: 760, atk: 120, def: 40, spd: 90, crit: 10 },
      lore: 'She sees a sail on the sea before anyone else sees the sea. Close up she is less sure of herself.',
      passive: { id: 'keenEye', name: 'Far Sight', desc: 'Dagny has +15% critical chance.', crit: 15 },
      skills: [
        S('dagny1', 'Long Shot', 'arrow', 0, 'ranged', 'enemy', 'Shoots one enemy.', [{ k: 'dmg', m: 0.95 }]),
        S('dagny2', 'Warning Shots', 'volley', 3, 'ranged', 'all', 'Two arrows at random enemies.', [{ k: 'dmg', m: 0.7, to: 'random', n: 2 }]),
        S('dagny3', 'Signal Fire', 'volley', 4, 'ranged', 'all', 'Shoots every enemy.', [{ k: 'dmg', m: 0.55 }])
      ] },
    stein: { id: 'stein', name: 'Stein', title: 'Gatekeeper', age: 'viking', role: 'defense', rarity: 'common',
      base: { hp: 1320, atk: 76, def: 96, spd: 96, crit: 6 },
      lore: 'He kept the gate of a small steading for thirty years, and nobody he did not like ever came through it.',
      passive: { id: 'bulwark', name: 'Stout', desc: 'Stein takes 10% less damage.', reduce: 0.1 },
      skills: [
        S('stein1', 'Shove', 'bash', 0, 'melee', 'enemy', 'Strikes one enemy, harder the more Defense Stein has.', [{ k: 'dmg', m: 0.75, scale: 'def' }]),
        S('stein2', 'Bar the Door', 'guard', 4, 'support', 'self', 'Taunts every enemy and gives himself Mending, both for 2 turns.', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'regen', turns: 2, to: 'self' }]),
        S('stein3', 'Stand Behind Me', 'rally', 5, 'support', 'ally', 'Gives the most wounded ally a Shield worth 22% of Stein\'s max health for 2 turns.', [{ k: 'buff', id: 'shield', turns: 2, to: 'lowest', pctHp: 0.22 }])
      ] }
  };
  D.heroOrder = ['ketil', 'ylva', 'torvald', 'eira', 'sigrid', 'hallvard', 'brand', 'ulf', 'runa', 'hrafn', 'astrid', 'bjorn', 'gudrun', 'leif', 'thyra', 'njal', 'svanhild', 'arnbjorg', 'ingunn', 'grim', 'finn', 'vigdis', 'toke', 'dagny', 'stein'];
  /* The starter team: 1 Legendary, 1 Epic and 2 Rares (from the design). Which heroes fill it is a stand-in. */
  D.starters = ['hrafn', 'ulf', 'torvald', 'eira'];
  D.heroRarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  D.summonRarities = ['rare', 'epic', 'legendary'];   /* what summoning can bring */

  /* ---------- Enemies: the Unwritten (histories that never happened) ---------- */
  var KIND = {
    grunt:  { hp: 560,  atk: 64, def: 42, spd: 93,  crit: 6 },
    archer: { hp: 450,  atk: 74, def: 32, spd: 101, crit: 10 },
    tank:   { hp: 860,  atk: 52, def: 74, spd: 86,  crit: 5 },
    caster: { hp: 470,  atk: 68, def: 36, spd: 99,  crit: 6 },
    brute:  { hp: 980,  atk: 82, def: 54, spd: 80,  crit: 6 },
    boss:   { hp: 3300, atk: 96, def: 72, spd: 97,  crit: 8 },
    bigboss:{ hp: 4700, atk: 108, def: 80, spd: 100, crit: 10 }
  };
  function E(id, name, kind, skills, extra) {
    var e = { id: id, name: name, kind: kind, base: KIND[kind], skills: skills, boss: kind === 'boss' || kind === 'bigboss' };
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }
  D.enemies = {
    /* Chapter 1: the Frostbound, a raiding fleet frozen in a winter that never ended */
    frost_raider: E('frost_raider', 'Frostbound Raider', 'grunt', [
      S('fr1', 'Rimed Axe', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }])]),
    frost_archer: E('frost_archer', 'Frostbound Archer', 'archer', [
      S('fa1', 'Cold Shaft', 'arrow', 0, 'ranged', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('fa2', 'Ice Arrow', 'arrow', 3, 'ranged', 'enemy', '', [{ k: 'dmg', m: 1.2 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.5 }])]),
    frost_shield: E('frost_shield', 'Ice-Wall Bearer', 'tank', [
      S('fs1', 'Shield Shove', 'bash', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 0.85 }]),
      S('fs2', 'Ice Wall', 'guard', 4, 'support', 'self', '', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'defUp', turns: 2, to: 'self' }])]),
    frost_seer: E('frost_seer', 'Hoarfrost Seer', 'caster', [
      S('fz1', 'Hoarfrost', 'curse', 0, 'magic', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('fz2', 'Deep Freeze', 'storm', 4, 'magic', 'all', '', [{ k: 'dmg', m: 0.6 }, { k: 'debuff', id: 'freeze', turns: 1, chance: 0.25 }])]),
    frost_helmsman: E('frost_helmsman', 'The Frozen Helmsman', 'boss', [
      S('fh1', 'Steering Oar', 'bash', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('fh2', 'Black Ice', 'storm', 3, 'magic', 'all', '', [{ k: 'dmg', m: 0.75 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.6 }]),
      S('fh3', 'Rime Coat', 'guard', 5, 'support', 'self', '', [{ k: 'buff', id: 'shield', turns: 3, to: 'self', pctHp: 0.14 }, { k: 'buff', id: 'defUp', turns: 2, to: 'self' }])]),
    frost_jarl: E('frost_jarl', 'The Jarl of the Long Winter', 'bigboss', [
      S('fj1', 'Winter Blade', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.05 }]),
      S('fj2', 'Winter\'s Verdict', 'execute', 3, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.6 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.8 }]),
      S('fj3', 'The Long Winter', 'storm', 4, 'magic', 'all', '', [{ k: 'dmg', m: 0.85 }, { k: 'debuff', id: 'freeze', turns: 1, chance: 0.3 }])], { enrage: { below: 0.4, atk: 0.3 } }),
    /* Chapter 2: the Drowned, a fleet that never sailed home */
    drowned_oarsman: E('drowned_oarsman', 'Drowned Oarsman', 'grunt', [
      S('do1', 'Rotten Oar', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'poison', turns: 3, chance: 0.25 }])]),
    drowned_harpooner: E('drowned_harpooner', 'Drowned Harpooner', 'archer', [
      S('dh1', 'Harpoon', 'pierce', 0, 'ranged', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('dh2', 'Drag Under', 'pierce', 3, 'ranged', 'enemy', '', [{ k: 'dmg', m: 1.3 }, { k: 'tm', v: -0.3, to: 'target' }])]),
    drowned_brute: E('drowned_brute', 'Barnacled Brute', 'brute', [
      S('db1', 'Anchor Swing', 'hammer', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.05 }]),
      S('db2', 'Anchor Slam', 'hammer', 4, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.1 }, { k: 'dmg', m: 0.5, to: 'others' }, { k: 'debuff', id: 'stun', turns: 1, chance: 0.4 }])]),
    tide_caller: E('tide_caller', 'Tide-Caller', 'caster', [
      S('tc1', 'Salt Lash', 'curse', 0, 'magic', 'enemy', '', [{ k: 'dmg', m: 0.95 }]),
      S('tc2', 'Tidal Mend', 'heal', 3, 'support', 'allies', '', [{ k: 'heal', pct: 0.1, to: 'allies' }]),
      S('tc3', 'Spring Tide', 'roar', 5, 'support', 'allies', '', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }])]),
    drowned_netter: E('drowned_netter', 'The Net-Mender', 'boss', [
      S('dn1', 'Gaff Hook', 'pierce', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'bleed', turns: 2, chance: 0.3 }]),
      S('dn2', 'Cast Net', 'trap', 4, 'ranged', 'all', '', [{ k: 'dmg', m: 0.6 }, { k: 'debuff', id: 'spdDown', turns: 2, chance: 0.7 }]),
      S('dn3', 'Mend', 'heal', 5, 'support', 'self', '', [{ k: 'heal', pct: 0.12, to: 'self' }, { k: 'buff', id: 'atkUp', turns: 2, to: 'self' }])]),
    drowned_captain: E('drowned_captain', 'Captain of the Sunken Fleet', 'bigboss', [
      S('dc1', 'Kelp-Bound Blade', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.05 }, { k: 'debuff', id: 'poison', turns: 3, chance: 0.4 }]),
      S('dc2', 'Hail of Rivets', 'volley', 3, 'ranged', 'all', '', [{ k: 'dmg', m: 0.8, to: 'random', n: 4 }]),
      S('dc3', 'All Hands', 'rally', 5, 'support', 'allies', '', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'buff', id: 'spdUp', turns: 2, to: 'allies' }])], { enrage: { below: 0.4, atk: 0.3 } }),
    /* Chapter 3: the Ashen, the guests of a hall that never burned */
    ash_thrall: E('ash_thrall', 'Ash Thrall', 'grunt', [
      S('at1', 'Charred Club', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'burn', turns: 2, chance: 0.2 }])]),
    ash_axeman: E('ash_axeman', 'Ember Axeman', 'archer', [
      S('aa1', 'Ember Axe', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.05 }]),
      S('aa2', 'Ember Cleave', 'cleave', 3, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.1 }, { k: 'dmg', m: 0.5, to: 'others' }, { k: 'debuff', id: 'burn', turns: 2, chance: 0.5 }])]),
    ash_guard: E('ash_guard', 'Hall-Guard', 'tank', [
      S('ag1', 'Scorched Spear', 'pierce', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 0.9 }]),
      S('ag2', 'Bar the Door', 'guard', 4, 'support', 'self', '', [{ k: 'buff', id: 'taunt', turns: 2, to: 'self' }, { k: 'buff', id: 'shield', turns: 2, to: 'self', pctHp: 0.2 }])]),
    cinder_witch: E('cinder_witch', 'Cinder Witch', 'caster', [
      S('cw1', 'Spark', 'curse', 0, 'magic', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('cw2', 'Cinder Hex', 'curse', 3, 'magic', 'enemy', '', [{ k: 'dmg', m: 0.8 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.8 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.8 }]),
      S('cw3', 'Pyre', 'storm', 5, 'magic', 'all', '', [{ k: 'dmg', m: 0.75 }, { k: 'debuff', id: 'burn', turns: 2, chance: 0.6 }])]),
    feast_warden: E('feast_warden', 'The Feast-Warden', 'boss', [
      S('fw1', 'Carving Blade', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.0 }]),
      S('fw2', 'Roasting Spit', 'pierce', 3, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.5 }, { k: 'debuff', id: 'burn', turns: 2, chance: 0.8 }]),
      S('fw3', 'Feast of Ash', 'heal', 5, 'support', 'self', '', [{ k: 'heal', pct: 0.12, to: 'self' }, { k: 'buff', id: 'atkUp', turns: 2, to: 'self' }])]),
    unwritten_king: E('unwritten_king', 'The King Who Was Never Crowned', 'bigboss', [
      S('uk1', 'Uncrowned Blade', 'strike', 0, 'melee', 'enemy', '', [{ k: 'dmg', m: 1.1 }]),
      S('uk2', 'Unmake', 'execute', 3, 'magic', 'enemy', '', [{ k: 'strip', n: 2 }, { k: 'dmg', m: 1.65 }]),
      S('uk3', 'Crownless Decree', 'storm', 4, 'magic', 'all', '', [{ k: 'dmg', m: 0.9 }, { k: 'debuff', id: 'atkDown', turns: 2, chance: 0.6 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.6 }])], { enrage: { below: 0.35, atk: 0.35 } })
  };

  /* ---------- Campaign ---------- */
  D.chapters = [
    { id: 1, name: 'The Shore That Never Thawed', scene: 'frost', foe: 'the Frostbound',
      blurb: 'A raiding fleet sailed into a winter that never ended. It is still here, locked in the ice, and so is its crew.',
      types: { g: 'frost_raider', a: 'frost_archer', t: 'frost_shield', c: 'frost_seer', B: 'frost_helmsman', E: 'frost_jarl' },
      stages: ['Rimed Beach', 'The Locked Fleet', 'Ice-Ribbed Hulls', 'Whiteout', 'The Frozen Helmsman', 'Pressure Ridge', 'Aurora Watch', 'The Still Oars', 'Black Ice', 'The Jarl of the Long Winter'] },
    { id: 2, name: 'The Fleet That Never Sailed', scene: 'sea', foe: 'the Drowned',
      blurb: 'These ships never left harbour in any saga you know. Their crews went down at anchor, and they have not stopped rowing.',
      types: { g: 'drowned_oarsman', a: 'drowned_harpooner', t: 'drowned_brute', c: 'tide_caller', B: 'drowned_netter', E: 'drowned_captain' },
      stages: ['Wreck Shallows', 'The Drowned Quay', 'Kelp Rope', 'The Bell Under Water', 'The Net-Mender', 'Storm Wall', 'Salt Graves', 'The Listing Deck', 'Undertow', 'Captain of the Sunken Fleet'] },
    { id: 3, name: 'The Hall That Never Burned', scene: 'hall', foe: 'the Ashen',
      blurb: 'A great hall that should have stood for a thousand years. In this telling it burned on its first night, and the feast goes on in the ashes.',
      types: { g: 'ash_thrall', a: 'ash_axeman', t: 'ash_guard', c: 'cinder_witch', B: 'feast_warden', E: 'unwritten_king' },
      stages: ['Ash Road', 'Cold Hearths', 'The Smoke Gate', 'Cinder Yard', 'The Feast-Warden', 'Charred Benches', 'The Ember Stair', 'Hall of Sparks', 'The Empty High Seat', 'The King Who Was Never Crowned'] }
  ];
  /* Who stands in each wave. g grunt, a archer, t tank, c caster, B mid boss, E end boss. */
  D.wavePlan = [
    ['gg', 'ga', 'gga'],
    ['ga', 'gga', 'tga'],
    ['gga', 'tga', 'tca'],
    ['tgg', 'caa', 'tcga'],
    ['gga', 'tca', 'gBa'],
    ['taa', 'cgg', 'tcaa'],
    ['tgga', 'caag', 'tcca'],
    ['tgga', 'tcaa', 'ttca'],
    ['gcaa', 'ttca', 'tcca'],
    ['tgca', 'tcaa', 'cEt']
  ];
  /* Fine tuning from the balance simulator: [enemy health, enemy attack] per stage (1 = as written). Filled in by tools/sim.js. */
  D.tune = { normal: [], hard: [] };

  D.stageIndex = function (ch, st) { return (ch - 1) * 10 + st; };
  D.stageLevel = function (ch, st, hard) {
    var n = D.stageIndex(ch, st);
    return hard ? Math.round(28 + (n - 1) * 0.45) : Math.round(1 + (n - 1) * 0.9);
  };
  D.stage = function (ch, st, hard) {
    var c = D.chapters[ch - 1], n = D.stageIndex(ch, st), lvl = D.stageLevel(ch, st, hard);
    var tune = (hard ? D.tune.hard : D.tune.normal)[n - 1] || [1, 1];
    var waves = D.wavePlan[st - 1].map(function (code) {
      return code.split('').map(function (ch1) {
        var id = c.types[ch1], boss = ch1 === 'B' || ch1 === 'E';
        return { id: id, lvl: lvl + (boss ? 1 : 0) };
      });
    });
    var boss = st === 5 || st === 10;
    return {
      key: (hard ? 'h' : 'n') + ch + '-' + st, ch: ch, st: st, hard: !!hard, n: n, name: c.stages[st - 1], scene: c.scene,
      lvl: lvl, tune: tune, waves: waves, boss: boss, bigBoss: st === 10,
      silver: Math.round((120 + 46 * n) * (hard ? 2.4 : 1)),
      xp: Math.round((20 + 4 * n) * (hard ? 1.8 : 1)),
      tier: (hard ? 3 : 0) + ch
    };
  };

  /* ---------- Horde Defense: hold a gate against a horde coming down one road ----------
     Every name and number in this block is a stand-in. The mode's idea: three heroes behind a gate (more as the
     stronghold grows), each guarding the stretch of road in front of the place they stand at; a crowd of weak
     enemies with a few dangerous ones, coming down one side of the road or another; and a stronghold that is
     built up between fights with the stars won. Nothing grows during a fight: the player wins it by who they
     bring, where they stand them and when they move them.
     Sizes are in "ref" units: 100 at level 1, growing with level the way heroes do. */
  D.horde = {
    maxHeroLvl: 6, lanes: 5,                         /* five lanes down the road, one in front of each place on the wall */
    lvlDmg: 0.10, lvlSpeed: 0.02,                   /* each weapon level: +10% damage, 2% faster. A hero's weapon level is 1 plus their rank. */
    places: [-0.8, -0.4, 0, 0.4, 0.8],              /* the five places on the wall, across the road (-1 to 1); lane n runs up the road from place n */
    jitter: 0.12,                                   /* how far an enemy strays from the middle of its lane */
    /* Three towers behind the wall: places 5, 6 and 7, counted on after the five places on the wall. A hero with a bow, a spell
       or thrown axes may stand on one, and so may any Support hero. From a tower a hero aims down every lane, but not at what
       stands right under the wall. Blades and spears do not strike from a tower. All of it is a stand-in. */
    towers: [-0.5, 0, 0.5], towerFree: 1,           /* across the road; the middle tower is open from the start, the Towers building opens the other two */
    towerBlind: 0.1,                                /* from a tower, nothing closer to the wall than this can be hit */
    towerHelp: 1.3,                                 /* a Support hero on a tower helps this much more */
    climb: 0.4,                                     /* seconds to go up to a tower or come down from one */
    beside: 0.45,                                   /* how far along the wall a Support hero's help reaches: the places right next to theirs */
    spread: [[], [2], [1, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4]],   /* where 1 to 5 heroes stand until the player places them */
    walk: 1.0, settle: 0.2,                         /* how fast a hero walks along the wall, and the breath they take on arriving; they do not strike meanwhile */
    lean: 0.1,                                      /* how far a hero steps from their place towards what they fight */
    guardWide: 0.6,                                 /* the stretch of wall a Defense hero protects, each side of where they stand: their lane and the one on each side */
    warn: 4,                                        /* seconds of warning before a wave sets out */
    autoLook: 1.5, carefulLook: 6,                  /* how many seconds ahead the Auto button looks when it moves heroes, and the balance checks' careful player */
    /* The sides a wave can come down. Lanes are counted 0 to 4 across the road. */
    sides: {
      L: { name: 'left', lanes: [0, 1] }, C: { name: 'middle', lanes: [1, 2, 3] }, R: { name: 'right', lanes: [3, 4] },
      F: { name: 'both ends', lanes: [0, 4] }, A: { name: 'whole road', lanes: [0, 1, 2, 3, 4] }
    },
    unlock: { ch: 1, st: 10 },                      /* the Campaign stage (Normal) that opens this mode */
    gateShare: { defense: 1.5, other: 0.8 },        /* how much of a hero's Health goes into the gate */
    gateArmor: { defense: 0.12, other: 0.02 },      /* how much of a hero's Defense is taken off every blow on the gate */
    mend: 0.08,                                     /* a Support hero mends this share of their Attack each second */
    gateStep: 0.15,                                 /* each Gate timbers level */
    stars: [0.7, 0.35],                             /* gate left for 3 stars, for 2 stars */
    /* How a hero fights from the wall. reach is how far up the road (0 the wall, 1 the far end); wide is how far to each
       side of their place (lanes are 0.4 apart). A hero cannot aim outside that stretch: a blade or a spear holds its own lane
       (a blade's swing still catches the front of the lanes beside it), axes and spells cover three lanes, and a bow covers
       all five from the middle place, four from the next ones and three from an end. */
    weapons: {
      blade: { name: 'Blade', icon: 'cleave', reach: 0.13, wide: 0.2, every: 0.95, dmg: 1.0, pierce: 0, cleave: 2, cleaveDmg: 0.6,
        text: 'Fights at the wall. Hits hardest and cuts several enemies at once.', cover: 'Holds the lane they stand in; the swing also catches the front of the lanes beside it.', perk3: 'Cuts one more enemy with each swing.', perk5: 'Every enemy in the swing takes the full blow.' },
      spear: { name: 'Spear', icon: 'pierce', reach: 0.18, wide: 0.2, every: 1.1, dmg: 0.9, pierce: 0.45, line: 2, lineDmg: 0.75,
        text: 'Reaches over the front rank and runs through three in a line. Good against armour.', cover: 'Holds the lane they stand in.', perk3: 'Runs through one more enemy.', perk5: 'Reaches much further up the road.' },
      axes: { name: 'Thrown axes', icon: 'throw_axe', reach: 0.62, wide: 0.6, every: 1.35, dmg: 1.3, pierce: 0.7, fly: 0.5,
        text: 'Reaches over half way up the road. Heavy single hits that split armour.', cover: 'Covers their own lane and the one on each side.', perk3: 'The axe glances on to a second enemy.', perk5: 'The axe glances on to a third enemy.' },
      bow: { name: 'Bow', icon: 'arrow', reach: 1.0, wide: 1.0, every: 0.8, dmg: 0.55, pierce: 0, critMul: 1.9, fly: 0.34,
        text: 'Reaches the far end of the road. Fast, light hits; weak against armour.', cover: 'Covers two lanes to each side: the whole road from the middle place, three lanes from an end.', perk3: 'Looses two arrows at a time.', perk5: 'Looses three arrows at a time.' },
      spell: { name: 'Spell', icon: 'rune', reach: 0.85, wide: 0.6, every: 1.7, dmg: 0.5, pierce: 0.5, radius: 0.085, fly: 0.45,
        text: 'Reaches most of the way up the road. Hits every enemy in a small circle.', cover: 'Covers their own lane and the one on each side.', perk3: 'The circle is a third wider.', perk5: 'The circle is wider again.' }
    },
    heroWeapon: { ketil: 'spear', ylva: 'bow', torvald: 'spear', eira: 'spear', sigrid: 'blade', hallvard: 'blade', brand: 'blade', ulf: 'blade', runa: 'spell',
      hrafn: 'blade', astrid: 'spear', bjorn: 'blade', gudrun: 'spear', leif: 'axes', thyra: 'blade', njal: 'spell', svanhild: 'spell',
      arnbjorg: 'axes', ingunn: 'spell', grim: 'spear', finn: 'axes', vigdis: 'spell', toke: 'blade', dagny: 'bow', stein: 'spear' },
    /* How a blade is used. A cleaver also strikes into the lanes beside their own; a duellist fights one enemy at a time and hits it much harder. */
    styles: {
      cleave: { name: 'Cleaver', wide: 0.6, lean: 0.3, text: 'Best against crowds: when their own lane is clear they strike into the lanes beside it.' },
      duel: { name: 'Duellist', dmg: 1.45, pierce: [0, 0.25, 0.5], text: 'Best against elites and bosses: one enemy at a time, hit 45% harder.', perk3: 'Ignores a quarter of the armour.', perk5: 'Ignores half of the armour.' }
    },
    heroStyle: { sigrid: 'cleave', bjorn: 'cleave', thyra: 'cleave', ulf: 'duel', hrafn: 'duel', brand: 'duel', hallvard: 'duel', toke: 'duel' },
    /* What each Support hero adds. Help for the others reaches the places right next to theirs. */
    helps: {
      mend: { name: 'Mends the gate', icon: 'heal', text: 'Mends the gate all through the fight.' },
      haste: { name: 'Quickens', icon: 'song', amt: 0.15, text: 'The heroes at the places next to theirs strike 15% faster.' },
      might: { name: 'Emboldens', icon: 'rally', amt: 0.15, text: 'The heroes at the places next to theirs hit 15% harder.' },
      chill: { name: 'Slows', icon: 'curse', slow: 0.3, hold: 2, text: 'Their spells slow what they hit by 30% for 2 seconds (elites and bosses by half as much).' }
    },
    heroHelp: { eira: 'mend', gudrun: 'mend', hallvard: 'haste', njal: 'might', runa: 'chill', ingunn: 'might', finn: 'mend', toke: 'haste' },
    /* Every champion's ultimate, named after a skill of their own. The player sets it off by tapping the hero's picture when it
       is charged. every is the seconds a full charge takes; dmg is in blows of the hero's Attack. reach and wide say where it
       lands, measured from the hero's place (from a tower it covers every lane). All of it is a stand-in. */
    ults: {
      ketil: { kind: 'blast', id: 'blast', name: 'Axe Volley', icon: 'throw_axe', every: 60, dmg: 2, pierce: 0.7, reach: 0.62, wide: 0.6, text: 'An axe at every enemy within their reach, three lanes wide and over half way up the road.' },
      ylva: { kind: 'rain', id: 'rain', name: 'Hail of Arrows', icon: 'volley', every: 60, dmg: 1.5, n: 12, reach: 1, wide: 1, text: 'Twelve arrows fall on the enemies they cover, archers and seers first.' },
      torvald: { kind: 'hold', id: 'hold', name: 'Shield Wall', icon: 'guard', every: 55, dur: 6, cut: 0.75, text: 'The stretch of wall they stand at takes 75% less damage for 6 seconds.' },
      eira: { kind: 'mend', id: 'mend', name: 'Hearth Smoke', icon: 'cleanse', every: 55, heal: 0.15, text: 'Restores 15% of the gate at once.' },
      sigrid: { kind: 'blast', id: 'blast', name: 'Shield Bash', icon: 'bash', every: 60, dmg: 1.8, reach: 0.2, wide: 0.6, stun: 2.5, need: 3, text: 'Strikes and stuns everything at the wall in their lane and the lanes beside it.' },
      hallvard: { kind: 'team', id: 'team', name: 'War Song', icon: 'roar', every: 65, dur: 8, haste: 0.5, text: 'Every hero strikes 50% faster for 8 seconds.' },
      brand: { kind: 'team', id: 'hold', name: 'Temper Steel', icon: 'guard', every: 60, dur: 6, gate: 0.4, text: 'The whole gate takes 40% less damage for 6 seconds.' },
      ulf: { kind: 'fury', id: 'fury', name: 'Blood Frenzy', icon: 'frenzy', every: 55, dur: 6, text: 'Strikes twice as fast for 6 seconds.' },
      runa: { kind: 'team', id: 'team', name: 'Doom-Sight', icon: 'rune', every: 65, dur: 6, slow: 0.5, text: 'Every enemy on the road is slowed by half for 6 seconds (elites and bosses by a quarter).' },
      hrafn: { kind: 'strike', id: 'strike', name: 'Jarl\'s Judgment', icon: 'execute', every: 60, dmg: 9, pierce: 1, reach: 0.25, wide: 0.6, mend: 0.05, text: 'One mighty blow on the strongest enemy near the wall, straight through armour. If it falls, 5% of the gate is restored.' },
      astrid: { kind: 'blast', id: 'blast', name: 'Skewer', icon: 'execute', every: 55, dmg: 3, pierce: 0.8, reach: 1, wide: 0.2, need: 3, text: 'A thrust through every enemy in their lane, all the way up the road.' },
      bjorn: { kind: 'strike', id: 'strike', name: 'Fell the Oak', icon: 'hammer', every: 60, dmg: 6, pierce: 0.5, reach: 0.2, wide: 0.6, stun: 4, text: 'A heavy blow on the strongest enemy at the wall near them, and a 4 second stun (2 on elites and bosses).' },
      gudrun: { kind: 'shield', id: 'mend', name: 'Warding Charm', icon: 'rune', every: 60, dur: 8, amt: 0.12, text: 'A ward on the gate soaks up damage worth 12% of the gate for 8 seconds.' },
      leif: { kind: 'blast', id: 'blast', name: 'Run Them Ragged', icon: 'volley', every: 60, dmg: 1.6, pierce: 0.7, reach: 0.7, wide: 0.6, push: 0.12, text: 'An axe at every enemy they cover, and each is knocked back up the road.' },
      thyra: { kind: 'blast', id: 'blast', name: 'Whirl', icon: 'storm', every: 55, dmg: 1.5, reach: 0.2, wide: 0.6, times: 2, need: 3, text: 'Strikes everything at the wall in their lane and the lanes beside it, twice.' },
      njal: { kind: 'team', id: 'team', name: 'Call the Thing', icon: 'rally', every: 65, dur: 8, might: 0.4, text: 'Every hero hits 40% harder for 8 seconds.' },
      svanhild: { kind: 'blast', id: 'blast', name: 'Maelstrom', icon: 'storm', every: 70, dmg: 1.3, pierce: 0.5, reach: 1, wide: 9, stun: 1.5, chance: 0.35, need: 8, text: 'A storm strikes every enemy on the road. 35% chance to stun each.' },
      arnbjorg: { kind: 'hold', id: 'hold', name: 'Plant the Shield', icon: 'guard', every: 55, dur: 6, cut: 0.6, text: 'The stretch of wall she guards (her lane and one each side, or around her tower) takes 60% less damage for 6 seconds.' },
      ingunn: { kind: 'mend', id: 'mend', name: 'Healing Song', icon: 'heal', every: 60, heal: 0.15, text: 'Restores 15% of the gate at once.' },
      grim: { kind: 'strike', id: 'strike', name: 'Barbed Snare', icon: 'trap', every: 55, dmg: 3, pierce: 0.45, reach: 0.2, wide: 0.2, bleed: 3, bleedT: 4, sunder: 0.5, sunderT: 6, text: '3 blows on the strongest enemy at the wall in his lane; it bleeds for 3 more blows over 4 seconds and its armour is halved for 6 seconds.' },
      finn: { kind: 'mend', id: 'mend', name: 'Shore Up', icon: 'hammer', every: 60, heal: 0.12, over: 10, text: 'Mends 12% of the gate over 10 seconds.' },
      vigdis: { kind: 'shield', id: 'mend', name: 'Ward Circle', icon: 'rune', every: 60, dur: 8, amt: 0.14, text: 'A ward on the gate soaks up damage worth 14% of the gate for 8 seconds.' },
      toke: { kind: 'team', id: 'team', name: 'Sound the Horn', icon: 'roar', every: 65, dur: 6, haste: 0.25, text: 'Every hero strikes 25% faster for 6 seconds.' },
      dagny: { kind: 'rain', id: 'rain', name: 'Signal Fire', icon: 'volley', every: 60, dmg: 1.6, n: 12, reach: 1, wide: 1, mark: 0.25, markT: 8, text: 'Twelve arrows fall on the enemies she covers, archers and seers first; each enemy hit takes 25% more damage from every hero for 8 seconds.' },
      stein: { kind: 'hold', id: 'hold', name: 'Bar the Door', icon: 'guard', every: 55, dur: 8, cut: 0.5, text: 'The stretch of wall he stands at (his lane and one each side) takes 50% less damage for 8 seconds.' }
    },
    /* The three skills a hero can bring to the wall, in the order of their own skill list. The player picks one before the
       fight and it is that hero's ultimate. today marks the ultimate from before there was a choice: its rules are in ults
       above, and the list is joined up below the data. tower says what the skill does from a tower, for a hero who can
       climb one; good is what it is best against. What a rule may hold besides the ones ults already use:
       main (blows on the strongest of those hit), pick and max (which enemies and how many: front, fast, strong),
       aim (wounded: the most wounded instead of the strongest), low (blows on an enemy below half health),
       refund (charge given back when an elite or a boss falls to it), heal (gate mended when it lands), over (a mend
       spread over seconds), def (damage added for each point of Defense), lane (one lane only, even from a tower),
       around (how far its slow spreads from its target), and what it leaves on an enemy for a time: slow, soft (hits the
       gate softer), mark (takes more damage from heroes), sunder (armour off), bleed (blows spread over bleedT seconds).
       Team rules: charge (the other heroes' ultimates fill faster), bigMight (harder blows on elites and bosses).
       All of it is a stand-in. */
    kit: {
      ketil: [
        { kind: 'blast', id: 'blast', dmg: 3, pierce: 0.45, reach: 1, wide: 0.2, pick: 'front', max: 3, need: 3, every: 55, text: 'A jab through the front three enemies in his lane, however far up the lane they are, 3 blows each.', good: 'One crowded lane' },
        { today: true, good: 'Crowds across three lanes' },
        { kind: 'strike', id: 'strike', dmg: 6, pierce: 0.45, reach: 0.25, wide: 0.6, refund: 0.5, every: 60, text: '6 blows on the strongest enemy near the wall. Half the wait comes back if an elite or boss falls to it.', good: 'Elites and bosses' }],
      ylva: [
        { kind: 'blast', id: 'blast', dmg: 2, reach: 1, wide: 0.2, lane: true, need: 3, every: 55, text: 'An arrow down the whole length of her lane: 2 blows on every enemy in it. Armour stops much of it.', tower: 'Down the busiest lane', good: 'One long, busy lane' },
        { kind: 'strike', id: 'strike', dmg: 4, reach: 1, wide: 1, mark: 0.25, markT: 8, every: 55, text: '4 blows on the strongest enemy in any lane she can reach; for 8 seconds it takes 25% more damage from every hero.', tower: 'The same, any lane', good: 'Bringing down an elite or boss with the team' },
        { today: true, tower: 'The same, every lane', good: 'Archers, seers and a spread-out crowd' }],
      torvald: [
        { kind: 'strike', id: 'strike', dmg: 5, def: 2, pierce: 0.45, reach: 0.2, wide: 0.6, every: 55, text: 'A thrust worth 5 blows on the strongest enemy at the wall in his stretch, harder the more Defense he has.', good: 'A big enemy beating on his stretch' },
        { today: true, good: 'A crush on one stretch of the gate' },
        { kind: 'shield', id: 'mend', amt: 0.15, dur: 8, every: 65, text: 'A ward on the whole gate soaks up damage worth 15% of the gate for 8 seconds.', good: 'Pressure along the whole gate' }],
      eira: [
        { kind: 'strike', id: 'strike', dmg: 3, pierce: 0.45, reach: 0.2, wide: 0.2, heal: 0.05, every: 55, text: '3 blows on the strongest enemy at the wall in her lane, and 5% of the gate is mended.', tower: 'Only the 5% mend, no blows. It mends even with no enemy at the wall.', good: 'Fighting and mending at once' },
        { kind: 'shield', id: 'mend', amt: 0.1, dur: 10, every: 55, text: 'A ward on the gate soaks up damage worth 10% of the gate for 10 seconds.', tower: 'The same', good: 'Stopping damage before it lands' },
        { today: true, tower: 'The same', good: 'Saving a gate that is low' }],
      sigrid: [
        { kind: 'strike', id: 'strike', dmg: 4, reach: 0.2, wide: 0.2, bleed: 3, bleedT: 4, every: 55, text: '4 blows on the strongest enemy at the wall in her lane, then it bleeds for 3 more blows over 4 seconds.', good: 'A tough enemy at her lane' },
        { kind: 'blast', id: 'blast', dmg: 2, main: 4, reach: 0.2, wide: 0.6, need: 3, every: 55, text: 'A wide swing at the wall: 4 blows on the strongest enemy, 2 blows on every other enemy in her three lanes.', good: 'A crowd at the wall with one big enemy in it' },
        { today: true, good: 'Freezing a crowd at the wall' }],
      hallvard: [
        { kind: 'strike', id: 'strike', dmg: 4, reach: 0.2, wide: 0.2, soft: 0.25, softT: 8, every: 55, text: '4 blows on the strongest enemy at the wall in his lane; it hits the gate 25% softer for 8 seconds.', tower: 'Only the verse, no blows: the strongest enemy at the wall in any lane hits the gate 25% softer for 8 seconds', good: 'Blunting an elite or boss at the gate' },
        { today: true, tower: 'The same', good: 'A big wave, with every hero fighting' },
        { kind: 'team', id: 'team', dur: 8, charge: 1, every: 65, text: 'Every other hero\'s ultimate charges twice as fast for 8 seconds.', tower: 'The same', good: 'Getting the big buttons back sooner' }],
      brand: [
        { kind: 'blast', id: 'blast', dmg: 2, reach: 0.2, wide: 0.2, sunder: 0.5, sunderT: 5, need: 3, every: 55, text: 'Hammers every enemy at the wall in his lane: 2 blows each, and their armour is halved for 5 seconds.', good: 'Shield-bearers crowding his lane' },
        { kind: 'strike', id: 'strike', dmg: 4, reach: 0.2, wide: 0.6, sunder: 1, sunderT: 8, every: 55, text: 'A crushing blow worth 4 hits on the strongest enemy near him; then for 8 seconds all blows ignore its armour.', good: 'Bosses and armoured elites, with the team' },
        { today: true, good: 'A gate under heavy attack' }],
      ulf: [
        { kind: 'blast', id: 'blast', dmg: 2, times: 2, reach: 0.2, wide: 0.2, need: 3, every: 55, text: 'Two quick sweeps through every enemy at the wall in his lane, 2 blows each sweep, 4 in all.', good: 'A crowded lane at the wall' },
        { today: true, good: 'A long brawl at the wall' },
        { kind: 'strike', id: 'strike', dmg: 5, low: 7, mend: 0.02, reach: 0.2, wide: 0.6, every: 60, text: 'Leaps on the strongest enemy at the wall: 5 blows, or 7 below half health. Any kill by it mends 2% of the gate.', good: 'Finishing wounded elites and bosses' }],
      runa: [
        { kind: 'strike', id: 'strike', dmg: 4, pierce: 0.5, reach: 0.85, wide: 0.6, slow: 0.5, slowT: 5, every: 55, text: 'Curses the strongest enemy in her reach: 4 blows, and it walks 50% slower for 5 seconds (elites and bosses 25%).', tower: 'The same, any lane', good: 'Slowing an elite before it reaches the wall' },
        { today: true, tower: 'The same', good: 'A big wave on the whole road' },
        { kind: 'fill', id: 'team', amt: 0.25, every: 65, text: 'Every other hero\'s ultimate fills by a quarter.', tower: 'The same', good: 'Getting everyone\'s ultimate back sooner' }],
      hrafn: [
        { kind: 'blast', id: 'blast', dmg: 3, reach: 0.2, wide: 0.2, need: 3, every: 55, text: 'A lordly stroke through every enemy at the wall in his lane, 3 blows each.', good: 'A crowded lane at the wall' },
        { kind: 'team', id: 'team', dur: 8, bigMight: 0.4, every: 60, text: 'For 8 seconds every hero hits elites and bosses 40% harder.', good: 'An elite or a boss, whole team' },
        { today: true, good: 'Elites and bosses' }],
      astrid: [
        { kind: 'strike', id: 'strike', dmg: 3, pierce: 0.45, reach: 1, wide: 0.2, mark: 0.25, markT: 6, every: 55, text: 'Thrusts at the strongest enemy in her own lane only, near or far: 3 blows, and it takes 25% more damage for 6 seconds.', good: 'Marking an elite or boss for the team' },
        { today: true, good: 'A long line in one lane' },
        { kind: 'hold', id: 'hold', dur: 8, cut: 0.5, every: 65, text: 'The stretch of wall she stands at (her lane and one each side) takes 50% less damage for 8 seconds.', good: 'A crowd pressing her stretch of wall' }],
      bjorn: [
        { kind: 'blast', id: 'blast', dmg: 2, reach: 0.2, wide: 0.2, push: 0.1, need: 3, every: 55, text: 'Hews every enemy at the wall in his lane: 2 blows each, and knocks each back a tenth of the road.', good: 'Buying time in a crowded lane' },
        { kind: 'blast', id: 'blast', dmg: 2, main: 4, reach: 0.2, wide: 0.6, need: 3, every: 55, text: 'A wide swing at the wall across three lanes: 4 blows on the strongest enemy, 2 on each of the rest.', good: 'Crowds at the wall across three lanes' },
        { today: true, good: 'Stopping an elite or boss at the wall' }],
      gudrun: [
        { kind: 'strike', id: 'strike', dmg: 3, pierce: 0.45, reach: 0.2, wide: 0.2, soft: 0.25, softT: 12, every: 55, text: '3 blows on the strongest enemy at the wall in her lane; it hits the gate 25% softer for 12 seconds.', tower: 'Only the weakening, no blows: the strongest enemy at the wall in any lane hits the gate 25% softer for 12 seconds', good: 'Blunting an elite or boss at the gate for longer' },
        { today: true, tower: 'The same', good: 'Stopping damage before it lands' },
        { kind: 'mend', id: 'mend', heal: 0.12, over: 8, every: 60, text: 'Mends 12% of the gate over 8 seconds.', tower: 'The same', good: 'Steady repair while the wall holds' }],
      leif: [
        { kind: 'strike', id: 'strike', dmg: 5, pierce: 0.7, reach: 0.62, wide: 0.6, every: 55, text: 'An axe worth 5 blows at the strongest enemy in his reach, over half way up the road, through most of its armour.', tower: 'The same, any lane', good: 'Hitting an elite or boss before it reaches the wall' },
        { kind: 'blast', id: 'blast', dmg: 2, pierce: 0.7, reach: 0.62, wide: 0.6, pick: 'fast', max: 3, slow: 0.5, slowT: 6, need: 3, every: 55, text: 'Axes at the 3 fastest enemies in his reach: 2 blows each, 50% slower for 6 seconds (elites and bosses 25%).', tower: 'The same, any lane', good: 'Runners and fast enemies' },
        { today: true, tower: 'The same, every lane', good: 'Buying time across three lanes' }],
      thyra: [
        { kind: 'blast', id: 'blast', dmg: 1, reach: 0.2, wide: 0.6, pick: 'strong', max: 2, bleed: 3, bleedT: 6, need: 2, every: 55, text: 'One cut on each of the two strongest enemies near her, 1 blow each; each then bleeds for 3 more blows over 6 seconds.', good: 'Wearing down two big enemies at once' },
        { today: true, good: 'Crowds at the wall' },
        { kind: 'strike', id: 'strike', aim: 'wounded', dmg: 5, low: 7, refund: 0.5, reach: 0.2, wide: 0.6, every: 60, text: 'Lunges at the most wounded enemy near her: 5 blows, 7 if it is below half health. If an elite or boss falls to it, half the wait comes back.', good: 'Finishing off wounded enemies, elites and bosses best' }],
      njal: [
        { kind: 'blast', id: 'blast', dmg: 1, pierce: 0.5, reach: 0.85, wide: 0.6, soft: 0.3, softT: 6, every: 55, text: 'Every enemy in his reach, three lanes wide, takes 1 blow and hits the gate 30% softer for 6 seconds.', tower: 'Every lane, not just three', good: 'Easing a crowd pounding the gate' },
        { kind: 'strike', id: 'strike', dmg: 1, pierce: 0.5, reach: 0.85, wide: 0.6, mark: 0.4, markT: 8, every: 55, text: 'Marks the strongest enemy in his reach: 1 blow, then for 8 seconds it takes 40% more damage from every hero.', tower: 'The same, any lane', good: 'Bringing down an elite or boss with the team' },
        { today: true, tower: 'The same', good: 'A big wave or a boss' }],
      svanhild: [
        { kind: 'strike', id: 'strike', dmg: 4, pierce: 0.5, reach: 0.85, wide: 0.6, slow: 0.4, slowT: 4, around: 0.1, every: 55, text: 'A gust on the strongest enemy in reach: 4 blows to it, and it and every enemy close around it are slowed 40% for 4 seconds (20% on elites and bosses).', tower: 'The same, any lane', good: 'Slowing a strong enemy and those around it, before the wall' },
        { kind: 'blast', id: 'blast', dmg: 1, pierce: 0.5, reach: 0.85, wide: 0.6, push: 0.1, every: 55, text: 'A wave down her three lanes: 1 blow each, knocking every enemy back a tenth of the road (elites and bosses half).', tower: 'Every lane, not just three', good: 'Buying time' },
        { today: true, tower: 'The same', good: 'The whole road at once' }],
      arnbjorg: [
        { kind: 'strike', id: 'strike', dmg: 4, def: 2, pierce: 0.7, reach: 0.62, wide: 0.6, every: 55, text: 'An axe worth 4 blows at the strongest enemy in her reach, over half way up the road, harder the more Defense she has.', tower: 'The same, any lane', good: 'A big enemy, before it reaches the wall' },
        { today: true, tower: 'The same, around her tower', good: 'A crush on one stretch of the gate' },
        { kind: 'blast', id: 'blast', dmg: 1.5, pierce: 0.7, reach: 0.62, wide: 0.6, sunder: 0.5, sunderT: 6, need: 3, every: 55, text: 'An axe at every enemy in her reach, three lanes wide: 1.5 blows each, and their armour is halved for 6 seconds.', tower: 'Every lane, not just three', good: 'Shield-bearers in a crowd' }],
      ingunn: [
        { kind: 'strike', id: 'strike', dmg: 3, pierce: 0.5, reach: 0.85, wide: 0.6, heal: 0.04, every: 55, text: '3 blows on the strongest enemy in her reach, and 4% of the gate is mended.', tower: 'The same, any lane', good: 'Fighting and mending at once' },
        { kind: 'shield', id: 'mend', amt: 0.12, dur: 10, every: 60, text: 'A ward on the gate soaks up damage worth 12% of the gate for 10 seconds.', tower: 'The same', good: 'Stopping damage before it lands' },
        { today: true, tower: 'The same', good: 'Saving a gate that is low' }],
      grim: [
        { kind: 'strike', id: 'strike', dmg: 3, pierce: 0.45, reach: 0.2, wide: 0.2, slow: 0.4, slowT: 4, every: 55, text: '3 blows on the strongest enemy at the wall in his lane, and it is slowed 40% for 4 seconds (elites and bosses 20%).', good: 'One enemy in his lane' },
        { today: true, good: 'A tough enemy at his lane' },
        { kind: 'strike', id: 'strike', dmg: 2, pierce: 0.45, reach: 0.2, wide: 0.2, mark: 0.25, markT: 6, every: 55, text: '2 blows on the strongest enemy at the wall in his lane; for 6 seconds it takes 25% more damage from every hero.', good: 'Marking an elite or boss at his lane' }],
      finn: [
        { kind: 'strike', id: 'strike', dmg: 4, pierce: 0.7, reach: 0.62, wide: 0.6, heal: 0.03, every: 55, text: 'A hatchet worth 4 blows at the strongest enemy in his reach, and 3% of the gate is mended.', tower: 'The same, any lane', good: 'Fighting and mending at once' },
        { kind: 'shield', id: 'mend', amt: 0.14, dur: 8, every: 60, text: 'A ward on the gate soaks up damage worth 14% of the gate for 8 seconds.', tower: 'The same', good: 'Stopping damage before it lands' },
        { today: true, tower: 'The same', good: 'Steady repair while the wall holds' }],
      vigdis: [
        { kind: 'strike', id: 'strike', dmg: 2, pierce: 0.5, reach: 0.85, wide: 0.6, soft: 0.3, softT: 8, every: 55, text: '2 blows on the strongest enemy in her reach; it hits the gate 30% softer for 8 seconds.', tower: 'The same, any lane', good: 'Blunting an elite or boss before it reaches the wall' },
        { today: true, tower: 'The same', good: 'Stopping damage before it lands' },
        { kind: 'blast', id: 'blast', dmg: 1, pierce: 0.5, reach: 0.85, wide: 0.6, soft: 0.25, softT: 8, need: 4, every: 60, text: 'Every enemy in her reach, three lanes wide, takes 1 blow and hits the gate 25% softer for 8 seconds.', tower: 'Every lane, not just three', good: 'Easing a crowd pounding the gate' }],
      toke: [
        { kind: 'strike', id: 'strike', dmg: 3, reach: 0.2, wide: 0.2, every: 55, text: '3 blows on the strongest enemy at the wall in his lane.', tower: 'Nothing. A blade does not strike from a tower', good: 'One enemy at his lane' },
        { today: true, tower: 'The same', good: 'A big wave, with every hero fighting' },
        { kind: 'team', id: 'team', dur: 6, might: 0.2, every: 65, text: 'Every hero hits 20% harder for 6 seconds.', tower: 'The same', good: 'A big wave, with every hero fighting' }],
      dagny: [
        { kind: 'strike', id: 'strike', dmg: 6, reach: 1, wide: 1, every: 55, text: '6 blows on the strongest enemy she can reach, however far up the road.', tower: 'The same, any lane', good: 'An elite far up the road' },
        { kind: 'blast', id: 'blast', dmg: 2, reach: 1, wide: 1, pick: 'fast', max: 4, slow: 0.3, slowT: 4, need: 3, every: 55, text: 'Arrows at the 4 fastest enemies she can reach: 2 blows each, and 30% slower for 4 seconds (elites and bosses 15%).', tower: 'The same, any lane', good: 'Runners' },
        { today: true, tower: 'The same, every lane', good: 'Archers, seers and a spread-out crowd' }],
      stein: [
        { kind: 'blast', id: 'blast', dmg: 2, reach: 0.2, wide: 0.2, push: 0.1, need: 3, every: 55, text: 'Shoves every enemy at the wall in his lane: 2 blows each, and each is pushed back a tenth of the road (elites and bosses half as far).', good: 'Buying time in a crowded lane' },
        { today: true, good: 'A crush on his stretch of the gate' },
        { kind: 'shield', id: 'mend', amt: 0.1, dur: 8, every: 60, text: 'A ward on the gate soaks up damage worth 10% of the gate for 8 seconds.', good: 'Pressure along the whole gate' }]
    },
    ultStart: [0.4, 0.7, 1],                        /* how full the ultimates are when a fight starts, by War horn level */
    ultUses: [2, 3, 4],                             /* how many times each button can be set off in a stage, by Rune stone level. A stand-in. */
    /* What the side that plays itself keeps its buttons for: an elite or a boss on the road, this many enemies at the wall,
       or the gate under this share. It keeps its last use for the last assault unless the gate is in danger. Stand-ins. */
    autoSave: { crowd: 6, gate: 0.5, danger: 0.3, keep: 1 },
    /* What an offer can do to one skill when an elite or a boss falls: one of these eight changes. Each lasts for that fight only,
       and a skill takes each change once. What a change does depends on the kind of skill (see H.changed in horde-engine.js).
       fight marks the ones that need a hero who strikes from where they stand; w is how much the side that plays itself likes
       each one. The numbers are stand-ins. */
    changes: {
      quick: { name: 'Quick Hands', icon: 'frenzy', amt: 0.5, dur: 8, w: 2, fight: true },      /* after the skill the hero strikes this much faster for dur seconds */
      more: { name: 'One More', icon: 'cleave', rain: 0.25, w: 2.5, fight: true },               /* one more enemy, one lane wider on each side, or this share more arrows */
      frost: { name: 'Frostbite', icon: 'freeze', slow: 0.4, hold: 4, w: 1.5, fight: true },
      stagger: { name: 'Stagger', icon: 'bash', stun: 1, w: 1.5, fight: true },
      shove: { name: 'Shove', icon: 'hammer', push: 0.08, w: 1.2, fight: true },
      wind: { name: 'Second Wind', icon: 'roar', amt: 0.4, w: 1.6 },                               /* this share off the wait */
      brace: { name: 'Brace the Gate', icon: 'guard', amt: 0.5, w: 2.2 },                          /* a ward this much bigger, or a hold this much longer */
      salve: { name: 'Strong Salve', icon: 'heal', amt: 0.6, w: 2.2 }                              /* a mend this much bigger */
    },
    changeOrder: ['quick', 'more', 'frost', 'stagger', 'shove', 'wind', 'brace', 'salve'],
    /* heroes offered a card when an elite or a boss falls; one more with the Trophy hall; no offer with fewer enemies than tail left.
       learn: the chance that the card for a hero who holds one skill teaches them one of their other two (otherwise it changes a skill);
       learnW: how much the side that plays itself likes a new skill. */
    offer: { n: 2, hall: 1, tail: 6, learn: 0.67, learnW: 5 },
    /* A stage is its wave list run three times over: three assaults, each bigger and tougher than the one before. An elite closes
       each of the first two and a boss closes the last. All of it is a stand-in. */
    acts: { n: 3, gap: 6, count: [0.85, 1, 1.15], grow: [1, 1.12, 1.25], name: ['First assault', 'Second assault', 'Last assault'] },
    elite: { hp: 6, dmg: 1.8, size: 1.3, speed: 0.85, charge: 0.2 },   /* an elite against an ordinary one of its kind; charge is how far an elite's or a boss's fall pushes every ultimate on */
    /* What each role adds. special is the ultimate of a hero who has none of their own in the list above. */
    roles: {
      attack: { text: 'Deals the damage.', special: { id: 'fury', kind: 'fury', name: 'Fury', icon: 'frenzy', every: 26, dur: 6, text: 'Strikes twice as fast for 6 seconds.' } },
      defense: { text: 'Makes the gate much stronger, and takes a bite out of every blow on the stretch of wall they stand at.', special: { id: 'hold', kind: 'hold', name: 'Hold Fast', icon: 'guard', every: 30, dur: 6, cut: 0.75, text: 'The stretch of wall they stand at takes 75% less damage for 6 seconds.' } },
      support: { text: 'Helps the others: mends the gate, quickens or emboldens the heroes next to them, or slows the horde.', special: { id: 'mend', kind: 'mend', name: 'Mend', icon: 'heal', every: 28, heal: 0.15, text: 'Restores 15% of the gate at once.' } }
    },
    /* The enemy kinds. look is the letter of the chapter's figure. hp, dmg and armor are in ref units;
       spd is the seconds it takes to walk the whole road; stand is where it stops (0 means at the wall). */
    kinds: {
      walker: { name: 'Raiders', one: 'Raider', look: 'g', hp: 3.2, spd: 24, dmg: 0.42, every: 1.3, armor: 0, size: 1,
        text: 'The bulk of the horde.', weak: 'Anything works. Blades cut them down at the wall.' },
      runner: { name: 'Runners', one: 'Runner', look: 'g', hp: 1.3, spd: 11.5, dmg: 0.3, every: 1.0, armor: 0, size: 0.8,
        text: 'Fast and frail. They reach the gate before slow weapons are ready.', weak: 'Frost Rune, Spiked Ditch, bows and spells.' },
      shield: { name: 'Shield-bearers', one: 'Shield-bearer', look: 't', hp: 6.5, spd: 36, dmg: 0.6, every: 1.6, armor: 0.75, size: 1.05,
        text: 'Their armour turns light hits aside.', weak: 'Fire Pots, Javelins, thrown axes and spears.' },
      archer: { name: 'Archers', one: 'Archer', look: 'a', hp: 1.8, spd: 22, dmg: 0.26, every: 1.8, armor: 0, size: 1, stand: 0.42,
        text: 'They stop out of reach of blades and shoot the gate.', weak: 'Bows, spells, thrown axes, Arrow Volley and Thunder.' },
      seer: { name: 'Seers', one: 'Seer', look: 'c', hp: 2.6, spd: 28, dmg: 0.3, every: 1.5, armor: 0, size: 1, stand: 0.5, ward: 0.45, wardRange: 0.24,
        text: 'Enemies near a seer take much less damage.', weak: 'Tap the seer so your heroes aim at it. Thunder strikes seers first.' },
      champion: { name: 'Champion', look: 'B', hp: 26, spd: 40, dmg: 1.6, every: 2.0, armor: 0.35, size: 1.2, boss: true,
        text: 'One huge enemy that breaks gates. Slowing works at half strength.', weak: 'Javelins, thrown axes and your hardest hitters.' },
      warlord: { name: 'Warlord', look: 'E', hp: 48, spd: 44, dmg: 2.2, every: 2.0, armor: 0.45, size: 1.3, boss: true,
        text: 'The leader of the host. Slowing works at half strength.', weak: 'Javelins, thrown axes and your hardest hitters.' }
    },
    kindOrder: ['walker', 'runner', 'shield', 'archer', 'seer', 'champion', 'warlord'],
    /* The wall's defences. Built and levelled in the stronghold (three levels each), then picked before a fight.
       Their strength follows the level of the heroes at the gate. */
    defs: {
      volley: { name: 'Arrow Volley', icon: 'volley', cost: [0, 3, 4], every: [5, 4.6, 4.2], n: [5, 7, 9], dmg: [0.5, 0.58, 0.66],
        text: 'Arrows fall on enemies anywhere on the road, archers and seers first.', good: 'Archers, seers and runners. Weak against armour.' },
      fire: { name: 'Fire Pots', icon: 'burn', cost: [2, 3, 4], every: [6.5, 6, 5.5], radius: [0.075, 0.085, 0.1], dur: [3.5, 4, 4.5], dps: [0.4, 0.52, 0.66],
        text: 'Burning pitch lands where the horde is thickest. Fire ignores armour.', good: 'Shield-bearers and packed crowds.' },
      frost: { name: 'Frost Rune', icon: 'freeze', cost: [2, 3, 4], from: 0.28, to: 0.42, slow: [0.35, 0.45, 0.55], hold: [2, 2.5, 3], vuln: [0, 0.12, 0.2],
        text: 'A rune across the road slows every enemy that crosses it. At level 2 slowed enemies also take more damage.', good: 'Runners. It buys time for everything else.' },
      javelin: { name: 'Javelins', icon: 'weapon_spear', cost: [2, 3, 4], every: [3.4, 3, 2.6], dmg: [2.8, 3.4, 4.2],
        text: 'A heavy javelin at the toughest enemy on the road. It goes straight through armour.', good: 'Shield-bearers and champions.' },
      thunder: { name: 'Thunder', icon: 'storm', cost: [2, 3, 4], every: [7, 6.5, 6], dmg: [1.7, 2.1, 2.5], chain: [0, 1, 2], stun: [0.6, 0.8, 1.0],
        text: 'Lightning strikes the enemy standing furthest back, seers and archers first, and stuns it.', good: 'Seers and archers.' },
      ditch: { name: 'Spiked Ditch', icon: 'trap', cost: [2, 3, 4], to: 0.15, dps: [0.45, 0.58, 0.72], slow: [0, 0.1, 0.2],
        text: 'Stakes in front of the wall wound everything that stands there.', good: 'Raiders and runners at the wall.' }
    },
    defOrder: ['volley', 'fire', 'frost', 'javelin', 'thunder', 'ditch'],
    /* The stronghold: what the stars can build besides the defences. Costs are in stars. */
    builds: {
      posts: { name: 'Hero posts', icon: 'heroes', cost: [6, 10], text: ['A 4th hero stands at the gate.', 'A 5th hero stands at the gate.'] },
      crews: { name: 'Defence crews', icon: 'flag', cost: [5], text: ['A 3rd defence can be manned in each fight.'] },
      gate: { name: 'Gate timbers', icon: 'shield', cost: [2, 3, 4], text: ['The gate is 15% stronger.', 'The gate is 30% stronger.', 'The gate is 45% stronger.'] },
      towers: { name: 'Towers', icon: 'arrow', cost: [4], text: ['The two side towers open: three places behind the wall instead of one.'] },
      hall: { name: 'Trophy hall', icon: 'rally', cost: [6], text: ['When an elite or a boss falls, three champions are offered a card instead of two.'] },
      horn: { name: 'War horn', icon: 'roar', cost: [3, 5], text: ['Ultimates start every fight 70% charged instead of 40%.', 'Ultimates start every fight fully charged.'] },
      rune: { name: 'Rune stone', icon: 'rune', cost: [6, 9], text: ['Every ultimate can be used 3 times in a stage instead of 2.', 'Every ultimate can be used 4 times in a stage.'] }
    },
    buildOrder: ['posts', 'crews', 'gate', 'towers', 'hall', 'horn', 'rune'],
    baseHeroes: 3, baseDefs: 2,
    /* The level the horde comes at. 'off': the stage's own level, so the mode checks the levels and gear earned in the Campaign.
       ('top', the level of the strongest hero at the gate, and 'up', never under the stage's level, were tried in build 0.5.0.) */
    matchLevel: 'off',
    /* Ten stages. chapter picks the enemy figures and the ground. lvl is the horde's level: the Campaign's Normal stages run
       from level 1 to 27 and Hard from 28 to 41, so the last four stages here need Hard-mode levels.
       gear and champ are what the stage asks of the heroes, shown on the set-up screen: gear is how much their gear adds to
       their numbers (percent), champ is how far rarity and rank lift them over plain Rare heroes (percent). A stage is tuned
       so that having one of levels, gear and champions loses and having two wins (tools/horde-sim.js checks).
       waves: [second, kind, how many, over how many seconds, side] is one assault; D.hordeStage runs it three times over
       (see acts above). elites are the two kinds whose elite closes the first and the second assault. A champion or a warlord
       in the list comes only in the last assault; a stage with neither gets a champion to close it.
       tough scales enemy health and (less) their damage. */
    stages: [
      { name: 'The First Night', elites: ['walker', 'walker'], chapter: 1, lvl: 12, gear: 30, champ: 10, tough: 0.89,
        waves: [[2, 'walker', 9, 5, 'C'], [11, 'walker', 12, 6, 'L'], [21, 'walker', 15, 7, 'R'], [33, 'walker', 18, 7, 'F'], [45, 'walker', 21, 8, 'C'], [57, 'walker', 24, 7, 'A']] },
      { name: 'Runners on the Ice', elites: ['runner', 'walker'], chapter: 1, lvl: 15, gear: 33, champ: 10, tough: 1.02,
        waves: [[2, 'walker', 12, 5, 'C'], [9, 'runner', 15, 4, 'R'], [18, 'walker', 15, 6, 'L'], [24, 'runner', 21, 5, 'L'], [34, 'walker', 18, 7, 'R'], [40, 'runner', 24, 6, 'F'], [52, 'walker', 18, 7, 'C'], [56, 'runner', 30, 7, 'A'], [66, 'walker', 18, 6, 'F']] },
      { name: 'The Shield Line', elites: ['walker', 'shield'], chapter: 1, lvl: 18, gear: 36, champ: 11, tough: 0.63,
        waves: [[2, 'walker', 12, 5, 'A'], [8, 'shield', 4, 3, 'C'], [18, 'walker', 18, 7, 'L'], [24, 'shield', 6, 4, 'R'], [36, 'walker', 18, 7, 'R'], [40, 'shield', 8, 5, 'L'], [54, 'shield', 10, 6, 'C'], [58, 'walker', 24, 9, 'F'], [70, 'shield', 6, 3, 'F']] },
      { name: 'Arrows in the Whiteout', elites: ['archer', 'shield'], chapter: 1, lvl: 21, gear: 40, champ: 12, tough: 0.73,
        waves: [[2, 'walker', 15, 5, 'C'], [8, 'archer', 4, 3, 'L'], [18, 'walker', 18, 7, 'R'], [22, 'archer', 6, 4, 'R'], [32, 'runner', 18, 4, 'L'], [38, 'walker', 18, 7, 'C'], [44, 'archer', 8, 5, 'F'], [56, 'shield', 6, 4, 'C'], [60, 'walker', 24, 9, 'A'], [66, 'archer', 9, 6, 'C'], [76, 'runner', 24, 5, 'F']] },
      { name: 'The Helmsman\'s Host', elites: ['shield', 'archer'], chapter: 1, lvl: 24, gear: 44, champ: 13, tough: 0.86,
        waves: [[2, 'walker', 18, 6, 'A'], [10, 'runner', 18, 4, 'L'], [18, 'shield', 6, 4, 'R'], [26, 'walker', 21, 7, 'C'], [30, 'archer', 6, 4, 'L'], [42, 'walker', 24, 9, 'F'], [48, 'champion', 1, 0, 'C'], [52, 'runner', 24, 6, 'R'], [62, 'shield', 8, 5, 'L'], [70, 'walker', 24, 9, 'A'], [78, 'archer', 6, 4, 'R']] },
      { name: 'The Tide Comes In', elites: ['runner', 'shield'], chapter: 2, lvl: 27, gear: 48, champ: 14, tough: 1.05,
        waves: [[2, 'runner', 24, 5, 'C'], [10, 'walker', 18, 6, 'L'], [16, 'shield', 6, 3, 'R'], [24, 'runner', 36, 7, 'F'], [34, 'shield', 8, 4, 'C'], [40, 'walker', 24, 9, 'R'], [48, 'runner', 42, 8, 'L'], [60, 'shield', 10, 6, 'F'], [66, 'walker', 24, 9, 'C'], [74, 'runner', 48, 9, 'A']] },
      { name: 'Seers on the Quay', elites: ['seer', 'shield'], chapter: 2, lvl: 30, gear: 55, champ: 15, tough: 0.92,
        waves: [[2, 'walker', 18, 6, 'C'], [6, 'seer', 1, 0, 'C'], [16, 'shield', 8, 4, 'L'], [20, 'seer', 1, 0, 'L'], [28, 'walker', 24, 9, 'R'], [32, 'archer', 8, 5, 'R'], [42, 'seer', 2, 3, 'F'], [46, 'shield', 10, 6, 'C'], [58, 'walker', 30, 11, 'A'], [62, 'runner', 30, 6, 'L'], [70, 'seer', 2, 3, 'C'], [74, 'archer', 9, 6, 'L'], [84, 'shield', 8, 4, 'R']] },
      { name: 'The Drowned March', elites: ['archer', 'seer'], chapter: 2, lvl: 33, gear: 62, champ: 16, tough: 1.11,
        waves: [[2, 'walker', 24, 7, 'A'], [8, 'archer', 8, 4, 'R'], [16, 'runner', 36, 7, 'L'], [24, 'shield', 10, 5, 'C'], [30, 'seer', 2, 2, 'C'], [38, 'walker', 30, 11, 'F'], [44, 'champion', 1, 0, 'L'], [50, 'archer', 9, 6, 'L'], [58, 'runner', 42, 8, 'R'], [66, 'shield', 12, 6, 'F'], [72, 'seer', 2, 2, 'F'], [80, 'walker', 36, 11, 'A'], [88, 'champion', 1, 0, 'R']] },
      { name: 'Ash on the Wind', elites: ['shield', 'seer'], chapter: 3, lvl: 36, gear: 70, champ: 18, tough: 0.93,
        waves: [[2, 'shield', 10, 5, 'C'], [6, 'seer', 2, 2, 'C'], [14, 'runner', 36, 7, 'F'], [22, 'walker', 30, 9, 'L'], [28, 'archer', 9, 5, 'R'], [36, 'champion', 1, 0, 'R'], [40, 'shield', 12, 6, 'L'], [46, 'seer', 2, 2, 'L'], [54, 'runner', 48, 9, 'A'], [62, 'walker', 36, 11, 'R'], [70, 'archer', 12, 6, 'F'], [76, 'champion', 1, 0, 'L'], [82, 'shield', 12, 6, 'C'], [90, 'runner', 42, 7, 'F']] },
      { name: 'The Uncrowned Host', elites: ['archer', 'shield'], chapter: 3, lvl: 39, gear: 80, champ: 20, tough: 1.24,
        waves: [[2, 'walker', 30, 9, 'A'], [6, 'archer', 9, 5, 'L'], [14, 'shield', 12, 6, 'R'], [20, 'seer', 2, 2, 'R'], [26, 'runner', 48, 9, 'F'], [36, 'champion', 1, 0, 'L'], [40, 'walker', 36, 11, 'C'], [46, 'archer', 12, 6, 'R'], [54, 'shield', 14, 7, 'L'], [58, 'seer', 3, 3, 'F'], [66, 'runner', 54, 9, 'A'], [76, 'warlord', 1, 0, 'C'], [80, 'walker', 36, 11, 'F'], [86, 'archer', 12, 6, 'C'], [94, 'shield', 12, 6, 'R'], [100, 'runner', 42, 7, 'L']] }
    ]
  };
  /* Join up each hero's three wall skills: today's ultimate comes from ults, and the others take their name and icon from
     the hero's own skill of the same number. key is how a pick is remembered. */
  (function () {
    var HDk = D.horde.kit, id, k, s, u;
    for (id in HDk) for (k = 0; k < HDk[id].length; k++) {
      s = D.heroes[id].skills[k];
      if (HDk[id][k].today) { u = D.horde.ults[id]; u.today = true; u.tower = HDk[id][k].tower || ''; u.good = HDk[id][k].good; HDk[id][k] = u; }
      else { HDk[id][k].name = s.name; HDk[id][k].icon = s.icon; }
      HDk[id][k].key = id + (k + 1); HDk[id][k].slot = k;
    }
  })();
  /* Experience for a win: a little over one level for a hero at that level. */
  D.hordeHeroXp = function (lvl) { return Math.round(1.2 * D.xpToNext(lvl)); };
  /* A stage as it is played: three assaults made from its wave list. Each wave is [second, kind, how many, over how many
     seconds, side, assault (0 to 2), 'elite' for an elite]. */
  D.hordeStage = function (n) {
    var HD = D.horde, s = HD.stages[n - 1]; if (!s) return null;
    var A = HD.acts, len = 0, waves = [], starts = [], count = {}, total = 0, last = 0, elites = 0, hadBoss = false, endBoss = '', flip = { L: 'R', R: 'L' }, k;
    s.waves.forEach(function (w) { len = Math.max(len, w[0] + w[3]); if (HD.kinds[w[1]].boss) hadBoss = true; });
    for (k = 0; k < A.n; k++) (function (k) {
      var t0 = k * (len + A.gap), lastAct = k === A.n - 1;
      starts.push(t0);
      s.waves.forEach(function (w) {
        if (HD.kinds[w[1]].boss) { if (lastAct) { waves.push([t0 + w[0], w[1], w[2], w[3], w[4], k]); endBoss = w[1]; } return; }
        waves.push([t0 + w[0], w[1], Math.max(1, Math.round(w[2] * A.count[k])), w[3], k % 2 ? (flip[w[4]] || w[4]) : w[4], k]);
      });
      if (!lastAct) waves.push([t0 + len + 1, (s.elites && s.elites[k]) || 'walker', 1, 0, 'C', k, 'elite']);
      else if (!hadBoss) { waves.push([t0 + len + 1, 'champion', 1, 0, 'C', k]); endBoss = 'champion'; }
    })(k);
    waves.sort(function (a, b) { return a[0] - b[0]; });
    waves.forEach(function (w) { if (w[6] === 'elite') elites++; else count[w[1]] = (count[w[1]] || 0) + w[2]; total += w[2]; last = Math.max(last, w[0] + w[3]); });
    return { n: n, key: 'd' + n, name: s.name, chapter: s.chapter, scene: D.chapters[s.chapter - 1].scene, types: D.chapters[s.chapter - 1].types, foe: D.chapters[s.chapter - 1].foe,
      lvl: s.lvl, gear: s.gear || 0, champ: s.champ || 0, tough: s.tough, waves: waves, count: count, total: total, last: last,
      acts: A.n, starts: starts, elites: elites, eliteKinds: (s.elites || []).slice(0, A.n - 1), endBoss: endBoss,
      kinds: HD.kindOrder.filter(function (k) { return count[k]; }), boss: hadBoss,
      silver: 140 + 60 * n, heroXp: D.hordeHeroXp(s.lvl), xp: 20 + 6 * n };
  };

  /* ---------- Patch notes: what changed in each build, newest first. Shown from the camp and from Settings. ---------- */
  D.patchNotes = [
    { v: '0.16.0', date: '8 Dec 2026', title: 'Jarl moves', items: [
      'In Campaign fights Jarl now moves: his own strike, his banner skill with a spirit wolf, a heavy finishing blow, a stagger when he is hit, a fall, a win pose and an entrance.',
      'His banner skill is now called Howl of the Pack. What it does has not changed.',
      'Jarl\'s Judgment: when it fells its target, his spirit wolf now leaps onto another enemy. Its own blow is slightly weaker to pay for that.',
      'His passive is now called Wolf Lord. What it does has not changed.',
      'The other heroes are unchanged for now.'
    ] },
    { v: '0.15.0', date: '7 Dec 2026', title: 'Sideways, and bigger fighters', items: [
      'On a phone the game is now made to be played sideways. Hold the phone upright and it asks you to turn it. Tap "Play upright instead" if you prefer that, and change it any time in Settings under Screen.',
      'In Campaign fights the fighters are much bigger on a phone: up to 1.7 times their old size sideways and 1.3 times upright. Sideways, the row of faces sits in the top bar, next to the stage\'s name. Horde Defense keeps its old sizes for now.',
      'You can put the game on your Home Screen like an app. It opens with no browser bars, which gives the fighters their full size sideways. The steps are on your profile under "Play it like an app". On an iPhone, copy your save code first, because the Home Screen copy starts as a new game there.',
      'On a computer or a tablet nothing has changed.'
    ] },
    { v: '0.14.3', date: '7 Dec 2026', title: 'Jarl faces the fight', items: [
      'Jarl Hrafn\'s painted figure now stands turned toward the enemy, weapon in both hands. Before, he faced you.',
      'His card and his round face are new and sharper.'
    ] },
    { v: '0.14.2', date: '7 Dec 2026', title: 'A painted Jarl', items: [
      'Jarl Hrafn is the first hero with painted art: a new card, a new face and a new standing figure, on the hero screens and in both kinds of fight.',
      'The other heroes keep their drawn look for now. A painted figure moves as one piece, so it is a little stiffer in a fight than the drawn ones.'
    ] },
    { v: '0.14.1', date: '7 Dec 2026', title: 'Fixes', items: [
      'Eira\'s Poultice now removes a harm from the same ally it heals. Before, it could heal one hero and take the harm off another.',
      'Results screen: giving the piece you just won to a hero no longer starts the same fight again.',
      'Results screen: when the piece a fight dropped was sold straight away by your junk rules, its card now says so. Before, it asked you to tap it and then said the piece was gone.',
      'Ketil: lost fights now pay 10% more Silver with him on the team too, in the Campaign and in Horde Defense, as his text says. The Silver shown before a fight now counts him.',
      'Old Njal\'s Outlawed now says that its Defense drop has an 80% chance, and Svanhild\'s Maelstrom in Horde Defense now says that its stun has a 35% chance. The chances have not changed.',
      'Fight report: when a smaller Shield is cast over a larger one, the damage soaked is now counted for the hero who gave the larger one.',
      'Horde Defense: the gate\'s percentage is now rounded down, on the meter and on the results. Before, a gate just under 70% could show as 70% and still earn 2 stars.',
      'Horde Defense report: a hero who fought and was moved to a tower at the end no longer gets the red "Did not strike" note.',
      'Horde Defense: the red warning for an elite now covers the one lane it walks down. Before, it covered three.',
      'Horde Defense now remembers speed 3×. Before, it went back to 1× each time the game was opened.',
      'Horde Defense with a keyboard: while a card is waiting to be picked, the keys no longer move heroes or open Pause behind it, and a card can no longer be left over the next screen. An arrow key at the last tower now does nothing, where it used to say the tower was not built.',
      'On some phones the sound did not start with the first tap. The game now tries again on every tap until it plays.',
      'A save code with a damaged hero or stage in it can no longer stop the game from loading.'] },
    { v: '0.14.0', date: '7 Dec 2026', title: 'Advanced sets and a bigger bag', items: [
      'Four new gear sets, nine in all. Boar is a new basic set: 2 pieces give Attack +6% and Health +6%, and every pair counts, as with the other basic sets.',
      'Three sets are advanced: Longship, Anvil and Wellspring. They give nothing for 2 or 3 pieces. When one hero wears all 4 (weapon, helm, armor and charm), they give a much bigger bonus. Longship: Attack +30% and Critical chance +15%. Anvil: Defense +30% and Health +20%. Wellspring: Speed +25% and Health +20%.',
      'Advanced sets have a gold ring on their icon.',
      'On Normal, 85 in 100 pieces that drop are from basic sets. On Hard, 70 in 100 are from advanced sets. Within each kind, every set is equally likely. Gifts for winning stages have not changed.',
      'The five sets you already had work exactly as before.',
      'Speed counts in the Campaign only. Horde Defense does not use it, so Raven and the Speed part of Wellspring do nothing there.',
      'A full bag no longer sells the gear a fight drops. A piece that does not fit is held for you, with no limit on how many. Held pieces cannot be worn or upgraded. On the Gear screen you can keep one (if the bag has room) or sell it, or use Keep all that fit and Sell all held.',
      'If your bag was already over its limit, every piece stays where it is. Nothing was moved or sold.',
      'Buy more bag space on the Gear screen with Silver, 20 places at a time, up to 200 places. The first 20 cost 8,000 Silver, and each purchase costs more than the last: 15,000, 25,000, 40,000, 60,000 and 90,000.',
      'Auto continue stops when a piece is held, as it stopped before when the bag was full. Selling junk after a battle still only sells from the bag.',
      'Equip best now counts sets, and it never breaks up a full advanced set. The Better and Weaker tags on gear count what the swap does to your sets too.',
      'Results screen: on a narrow phone the Auto continue choices no longer cut off the words Next stage.'] },
    { v: '0.13.0', date: '7 Dec 2026', title: 'Eight new heroes and three classes', items: [
      'Eight new heroes, 25 in all. Two are Legendary and are not Attack heroes: Arnbjorg (Defense) and Ingunn (Support). They come from summoning, like the other Legendaries.',
      'The first Uncommon and Common heroes: Grim, Finn and Vigdis (Uncommon), and Toke, Dagny and Stein (Common). They are not summoned. Each joins you the first time you win one Campaign stage, and the Heroes screen says which stage. Stages you had already won count, so those heroes have joined you now.',
      'Some of the new heroes are made for one kind of fight. Grim and Toke do their best work in the Campaign and are weak in Horde Defense. Finn and Dagny are the other way round. The ratings show it.',
      'Every hero now has a class, Melee, Ranged or Mage, shown with their weapon, such as "Melee · Spear". The Heroes screen can show one class at a time. A class is a label: it changes no number.',
      'Ratings now run S, A, B, C and D. With 25 heroes, D marks the three weakest in each kind of fight. Some older heroes moved a letter because the roster grew.',
      'Uncommon is a new rarity for heroes, between Common and Rare. Gear does not have it.',
      'Heroes who joined in the Campaign cannot rank up in this build, because spare copies come only from summoning.'] },
    { v: '0.12.0', date: '7 Dec 2026', title: 'Recorded sounds', items: [
      'Sword swings, blade hits, blocks, arrow hits, heavy hits, coins and equipping gear now play short recordings in place of the sounds the game made itself. Most have a few takes, so the same one never plays twice running.',
      'A new switch, Recorded sounds, sits with the sound settings on the Settings page and on both pause screens. Off brings back the older sounds.',
      'The recordings are free to use (CC0), by Kenney, StarNinjas and rubberduck, from OpenGameArt.org. They load after the first tap; until then the older sounds play.'] },
    { v: '0.11.0', date: '7 Dec 2026', title: 'Learn a second skill', items: [
      'Horde Defense: when an elite or a boss falls you now pick one card. A card either teaches a hero one of their other two skills, or changes a skill a hero already holds. Either way it lasts for the rest of that fight.',
      'A learned skill is a second, round button beside the hero\'s picture. It is ready at once, fills on its own wait, and can be set off as many times in a stage as an ultimate: 2 times, or 3 and 4 with the Rune stone. A hero holds two skills at most.',
      'For a hero who holds one skill, about two cards in three teach a skill. The others change one.',
      'The eight skills you could win in a fight before are now changes to one skill: Quick Hands, One More, Frostbite, Stagger, Shove, Second Wind, Strong Salve and Brace the Gate. The card reads "Hero · Skill → Change" and says what the change does, with the numbers before and after where there are any.',
      'Those eight no longer boost a hero\'s ordinary blows for the whole fight.',
      'Auto sets off a learned skill by the same rules as an ultimate.',
      'On a keyboard, Q, W, E, R and T set off the learned skills of heroes 1 to 5.',
      'The Skills list and the fight report name every learned skill and every change, and the report counts how often each skill was set off.',
      'All ten stages were measured again with the new rules. Their toughness moved by 3% or less, and four Horde Defense rating letters moved one step.'] },
    { v: '0.10.0', date: '7 Dec 2026', title: 'Pick your ultimate', items: [
      'Horde Defense: before a fight you now pick one of each hero\'s three skills. That skill is the hero\'s ultimate in this mode. The start button reads "Pick skills" until every hero on the wall has one, and you can change a pick before any fight.',
      'Each ultimate can be set off 2 times in a stage. Gold dots on the hero\'s picture show the uses left, and a picture with none left turns grey.',
      'A new building in the stronghold, the Rune stone, raises that to 3 uses and then 4.',
      '34 new skills on the wall, so every hero has three to choose from. New effects among them: marks (the enemy takes more damage from every hero), broken armour, bleeding, weakening (the enemy hits the gate softer) and slow mends. Coloured dots beside an enemy\'s health bar show what is on it.',
      'Two of the same thing never add up: the stronger one holds. An ultimate that would do nothing, because one at least as strong is already up for at least as long, is refused and keeps its use. A short line beside the picture says why it did not go off.',
      'From a tower, the ultimate of a bow, a spell or thrown axes can reach right under the wall. A blade or a spear on a tower keeps only the mend or the weakening of its skill.',
      'Auto now keeps ultimates for big moments: an elite or a boss on the road, a crowd at the wall, or the gate under half. In Horde Defense, Auto opens once you have won a stage there by hand.',
      'Four skills that could be learned in the middle of a fight are retired: Heavy Blows, Sharp Eye, Armour Breaker and Far Reach.',
      'Sound settings are now on the pause screen of both fight modes.',
      'Every Horde Defense stage was balanced again for the two-uses rule, and each hero\'s page now says what their three skills do on the wall.'] },
    { v: '0.9.3', date: '7 Dec 2026', title: 'Report and screen fixes', items: [
      'Campaign report: the share shown for the enemy that hurt you most could read too high when poison, bleeding or burning from an earlier wave kept hurting your heroes. That damage is now counted for the enemy that caused it.',
      'Horde Defense: floating numbers and skill names could be pushed far to the right after the screen changed size, or jump sideways as they rose. Both are fixed.',
      'Horde Defense on a wide screen: the wall could shift to the right if the screen changed size while an "Ultimate ready" tag was showing. It now stays in place.'] },
    { v: '0.9.2', date: '6 Dec 2026', title: 'Fuller fight reports', items: [
      'Campaign report: under each hero you now see kills, their biggest hit and the skill that made it, how many skills they used, and how many harmful effects they landed on enemies.',
      'Campaign report: a new line names the enemy that hurt your team most, with its share of the damage you took.',
      'Horde Defense report: a ward on the gate now shows how much damage it kept off, and a hero who shields their stretch of the wall shows how much they held back.',
      'Horde Defense: tap a mender on the wall and a green line glows along the whole wall. In 0.9.1 it was drawn behind the stakes, where it could not be seen.',
      'Horde Defense: the "+ gate" numbers and skill names no longer appear underneath the hero pictures.'] },
    { v: '0.9.1', date: '6 Dec 2026', title: 'Horde Defense, easier to read', items: [
      'Team setup: the long small text is gone. A short legend, bigger hero rows you can tap, and a "How the wall works" button.',
      'Ultimates: every hero has one. When a picture at the left says READY a gold tag appears beside it: tap either one. The first time, the fight stops to explain it.',
      'Skills won in a fight: a banner names the new skill, its icon stays beside the hero, and the new Skills button lists every ultimate and skill.',
      'Support heroes show their work: the gate glows green and counts up when it is mended, and a helped hero gets a ring. A hero who cannot strike from a tower no longer shows a strike box.',
      'Battle report: kills, ultimates used, gate mended and help given for every hero, and the damage the gate took.',
      'The 0.9.0 note was unclear: gear upgrades and hero training cost 50% more Silver, not less.'] },
    { v: '0.9.0', date: '6 Dec 2026', title: 'Unlocks, gifts and less tapping', items: [
      'When something new opens you now get a full-screen notice: Auto, Horde Defense, a new chapter, Hard mode and the three unlocks below.',
      'Beating the 1-5 boss gives two Legendary pieces of gear, and finishing chapter 1 gives a full Epic set. Already past them? Win those stages once more to collect.',
      'Finishing chapter 1 opens "Sell junk after each battle". The switch is in Gear, under Junk rules.',
      'Finishing chapter 2 opens a Max button on gear upgrades and on hero training: it buys every step you can pay for.',
      'Finishing chapter 3 opens auto continue: a switch on the results screen starts the next stage, or the same one again, by itself. It stops on a loss or a full bag.',
      'Gear upgrades and hero training now cost 50% more Silver.'
    ] },
    { v: '0.8.1', date: '6 Dec 2026', title: 'Campaign fights, easier to read', items: [
      'Buffs and debuffs are bigger. A buff sits on a green plate with an arrow up, a debuff on a red plate with an arrow down, and each shows how many turns it has left.',
      'A new button in a fight (the scroll, next to pause) opens a guide: what is on every fighter right now, and what each buff and debuff does. The fight waits while you read.',
      'Health and shield are shown as numbers on your heroes and on bosses. Other enemies show theirs while you choose a target.',
      'The ability buttons and their text are bigger on a PC and smaller on a phone held sideways.',
      'Heroes: a hero you just summoned is marked NEW until you open their page, and the dot on the Heroes button then clears. A small gold arrow marks a hero who can rank up.'
    ] },
    { v: '0.8.0', date: '6 Dec 2026', title: 'Horde Defense, second rework', items: [
      'Stages are much longer. Each one now comes in three assaults, about four to six minutes in all, each bigger and tougher than the last.',
      'An elite closes each of the first two assaults and a boss closes the last.',
      'When an elite or a boss falls, the fight stops and you choose a new skill for one of two champions picked at random. It lasts for the rest of that fight.',
      'Every champion has an ultimate of their own, named after one of their skills. It takes about a minute to charge. An elite\'s fall pushes every ultimate on.',
      'Three towers stand behind the wall. Bows, spells, thrown axes and Support heroes can stand on one. From a tower a hero aims down every lane, but not right under the wall.',
      'Sigrid, Bjorn and Thyra are cleavers: they also strike into the lanes beside their own. Ulf, Hrafn, Brand and Hallvard are duellists: one enemy at a time, hit much harder.',
      'Support heroes now differ. Eira and Gudrun mend the gate. Hallvard quickens the heroes next to them, Njal makes them hit harder, and Runa\'s spells slow the horde.',
      'Three new stronghold buildings: Towers, Trophy hall and War horn.',
      'All ten stages were retuned for the new rules. Every number is a stand-in.',
      'These patch notes.'] },
    { v: '0.7.0', date: '6 Dec 2026', title: 'Learning the game', items: [
      'After a Campaign fight the results say what went well and what to change, with a button that takes you there.',
      'A Guides page, opened from Heroes: how to build a team, how to gear a hero, and a rating for every hero in each mode.',
      'The buttons on the results screen stay in view however long the page is.'] },
    { v: '0.6.1', date: '6 Dec 2026', title: 'Small fixes', items: [
      'The cog opens Settings and the cog closes it.',
      'Summoning charges rarity material for each hero.',
      'Stage labels say "Enemies level", and the team screen shows your own levels beside it.',
      'Gear: "Unequip all", and the bag can be narrowed and ordered.',
      'Press and hold a hero (or right click) to open their page from the team screens.',
      'After a Campaign fight: damage, damage taken, damage blocked and healing for each hero.'] }
  ];

  /* ---------- Gear ---------- */
  D.slots = {
    weapon: { name: 'Weapon', icon: 'weapon_axe', main: 'atk' },
    helm:   { name: 'Helm',   icon: 'helm',       main: 'hp' },
    armor:  { name: 'Armor',  icon: 'armor',      main: 'def' },
    charm:  { name: 'Charm',  icon: 'charm',      main: null }
  };
  D.slotOrder = ['weapon', 'helm', 'armor', 'charm'];
  D.gearTiers = 6;
  /* A new player chooses every skill by hand until this stage of chapter 1 is beaten; then the Auto button opens.
     The number is a stand-in. */
  D.learn = { hand: 5 };
  /* Gear sets. A basic set gives its bonus for every 2 pieces, so four slots can hold two pairs. An advanced set gives
     nothing for 2 or 3 pieces: its bonus counts once, when one hero wears all four pieces (weapon, helm, armor and charm).
     A set may raise two numbers. Stand-ins: every name and number of the four sets added in 0.14.0. */
  D.sets = {
    raider:     { name: 'Raider',     icon: 'set_raider',     grade: 'basic',    bonuses: [{ stat: 'atkPct', val: 12 }], desc: '2 pieces: Attack +12%' },
    shieldwall: { name: 'Shieldwall', icon: 'set_shieldwall', grade: 'basic',    bonuses: [{ stat: 'defPct', val: 12 }], desc: '2 pieces: Defense +12%' },
    bear:       { name: 'Bear',       icon: 'set_bear',       grade: 'basic',    bonuses: [{ stat: 'hpPct', val: 12 }], desc: '2 pieces: Health +12%' },
    raven:      { name: 'Raven',      icon: 'set_raven',      grade: 'basic',    bonuses: [{ stat: 'spdPct', val: 10 }], desc: '2 pieces: Speed +10%' },
    wolf:       { name: 'Wolf',       icon: 'set_wolf',       grade: 'basic',    bonuses: [{ stat: 'crit', val: 12 }], desc: '2 pieces: Critical chance +12%' },
    boar:       { name: 'Boar',       icon: 'set_boar',       grade: 'basic',    bonuses: [{ stat: 'atkPct', val: 6 }, { stat: 'hpPct', val: 6 }], desc: '2 pieces: Attack +6%, Health +6%' },
    longship:   { name: 'Longship',   icon: 'set_longship',   grade: 'advanced', bonuses: [{ stat: 'atkPct', val: 30 }, { stat: 'crit', val: 15 }], desc: 'All 4 pieces: Attack +30%, Critical chance +15%' },
    anvil:      { name: 'Anvil',      icon: 'set_anvil',      grade: 'advanced', bonuses: [{ stat: 'defPct', val: 30 }, { stat: 'hpPct', val: 20 }], desc: 'All 4 pieces: Defense +30%, Health +20%' },
    wellspring: { name: 'Wellspring', icon: 'set_wellspring', grade: 'advanced', bonuses: [{ stat: 'spdPct', val: 25 }, { stat: 'hpPct', val: 20 }], desc: 'All 4 pieces: Speed +25%, Health +20%' }
  };
  D.setOrder = ['raider', 'shieldwall', 'bear', 'raven', 'wolf', 'boar', 'longship', 'anvil', 'wellspring'];
  D.setGrades = { basic: 'Basic', advanced: 'Advanced' };
  D.setsOf = function (grade) { return D.setOrder.filter(function (s) { return D.sets[s].grade === grade; }); };
  /* The five sets the game began with. A piece made with no set and no drop named (the reference player of the balance
     checks) is drawn from these with one roll, as before 0.14.0, so the measured tuning still holds. */
  D.firstSets = ['raider', 'shieldwall', 'bear', 'raven', 'wolf'];
  /* When a fight drops a piece: the share that comes from an advanced set. Boss stages use the same shares, and within
     a grade every set is equally likely. Stand-ins. */
  D.advancedShare = { normal: 0.15, hard: 0.7 };
  D.statNames = { hp: 'Health', atk: 'Attack', def: 'Defense', spd: 'Speed', crit: 'Critical chance', atkPct: 'Attack', hpPct: 'Health', defPct: 'Defense', spdPct: 'Speed' };
  D.statIsPct = { atkPct: true, hpPct: true, defPct: true, spdPct: true, crit: true };
  D.statIcon = { hp: 'hp', atk: 'atk', def: 'def', spd: 'spd', crit: 'crit', atkPct: 'atk', hpPct: 'hp', defPct: 'def', spdPct: 'spd' };
  D.gearMaxLevel = 10;
  /* Main stat at +0 for tier 1, common. */
  D.mainBase = { atk: 14, hp: 170, def: 11, atkPct: 4, hpPct: 4, defPct: 4, spd: 4, crit: 4 };
  D.mainPerTier = { atk: 14, hp: 170, def: 11, atkPct: 1, hpPct: 1, defPct: 1, spd: 1, crit: 1 };
  D.charmMains = ['atkPct', 'hpPct', 'defPct', 'spd', 'crit'];
  D.subPool = ['atkPct', 'hpPct', 'defPct', 'spd', 'crit', 'atk', 'hp', 'def'];
  D.subBase = { atkPct: 2.5, hpPct: 2.5, defPct: 2.5, spd: 1.5, crit: 2.5, atk: 5, hp: 60, def: 4 };
  D.subPerTier = { atkPct: 0.5, hpPct: 0.5, defPct: 0.5, spd: 0.5, crit: 0.5, atk: 4, hp: 50, def: 3 };
  D.slotNames = {
    weapon: ['Bearded Axe', 'Raiding Spear', 'War Sword', 'Dane Axe', 'Pattern-Welded Sword', 'Jarl\'s Blade'],
    helm: ['Leather Cap', 'Iron Cap', 'Nose-Guard Helm', 'Banded Helm', 'Spectacle Helm', 'Gilded Helm'],
    armor: ['Padded Tunic', 'Leather Jerkin', 'Mail Shirt', 'Long Mail', 'Riveted Byrnie', 'Jarl\'s Byrnie'],
    charm: ['Bone Charm', 'Amber Bead', 'Bronze Token', 'Silver Ring', 'Rune Pendant', 'Gold Arm-Ring']
  };
  /* Chance of each rarity when gear drops. */
  D.dropOdds = {
    normal:     { common: 0.68, rare: 0.27, epic: 0.05, legendary: 0 },
    normalBoss: { common: 0.30, rare: 0.50, epic: 0.20, legendary: 0 },
    hard:       { common: 0.30, rare: 0.47, epic: 0.20, legendary: 0.03 },
    hardBoss:   { common: 0,    rare: 0.45, epic: 0.43, legendary: 0.12 }
  };
  /* The bag: the pieces nobody wears. It starts with room for D.inventoryMax and grows by D.bag.step places for each
     purchase with Silver, each dearer than the last, up to D.bag.max. A piece gained while the bag is full is held
     until the player keeps it or sells it. Stand-ins: the step, the top and every price. */
  D.inventoryMax = 80;
  D.bag = { step: 20, max: 200, prices: [8000, 15000, 25000, 40000, 60000, 90000] };

  /* ---------- Money and rewards ---------- */
  /* Heroes earn experience in fights. Silver can also train a hero, but only up to the level of your strongest hero. */
  D.xpToNext = function (lvl) { return Math.round(40 * Math.pow(lvl, 1.3)); };
  D.stageHeroXp = function (ch, st, hard) {
    var lvl = D.stageLevel(ch, st, hard);
    return Math.round((hard ? 0.5 : 0.95) * D.xpToNext(lvl));
  };
  D.costUp = 1.5;   /* stand-in: training and gear upgrades cost 50% more since 0.9.0 */
  D.levelCost = function (lvl) { return Math.max(30, Math.round(D.costUp * 0.6 * D.xpToNext(lvl) / 5) * 5); };
  D.gearCost = function (tier, rarity, lvl) { return Math.round(D.costUp * 30 * (0.6 + 0.4 * tier) * D.rarity[rarity].gear * Math.pow(lvl + 1, 1.35) / 5) * 5; };
  /* Gifts for winning a Campaign stage on normal, given once. Stand-ins: the tiers, the slots and the sets. */
  D.gifts = [
    { ch: 1, st: 5, rarity: 'legendary', tier: 2, set: 'raider', slots: ['weapon', 'armor'] },
    { ch: 1, st: 10, rarity: 'epic', tier: 3, set: 'shieldwall', slots: ['weapon', 'helm', 'armor', 'charm'] }
  ];
  /* Heroes who join for winning a Campaign stage on normal, once. Every Common and Uncommon hero comes this way and
     never from summoning. Stand-ins: that they join like this at all, and the stage each joins at. */
  D.joins = [
    { ch: 1, st: 3, hero: 'toke' }, { ch: 1, st: 7, hero: 'stein' }, { ch: 1, st: 9, hero: 'dagny' },
    { ch: 2, st: 2, hero: 'finn' }, { ch: 2, st: 4, hero: 'grim' }, { ch: 3, st: 2, hero: 'vigdis' }
  ];
  D.joinOf = function (id) { for (var i = 0; i < D.joins.length; i++) if (D.joins[i].hero === id) return D.joins[i]; return null; };
  /* What opens as the Campaign is played. Each gets a full-screen notice the moment it opens. */
  D.unlocks = {
    auto: { name: 'Auto', icon: 'auto', text: 'In a fight the Auto button now picks skills for you. Switch it on or off at any time, top right.' },
    horde: { name: 'Horde Defense', icon: 'shield', text: 'A second battle mode for the same heroes: hold the gate against a horde. It is on the Camp and under Campaign.' },
    autosell: { name: 'Sell junk after each battle', icon: 'trash', text: 'A new switch sells junk gear by itself after every win. Turn it on in Gear, under Junk rules.' },
    max: { name: 'Upgrade to max', icon: 'upgrade', text: 'Gear upgrades and hero training now have a Max button. It buys every step you can pay for in one tap.' },
    cont: { name: 'Auto continue', icon: 'play', text: 'After a win, a switch on the results screen starts the next fight by itself: the next stage, or the same one again.' }
  };
  D.sellValue = function (tier, rarity, lvl) { return Math.round(40 * tier * D.rarity[rarity].gear * (1 + 0.5 * lvl)); };
  D.accountXpFor = function (lvl) { return Math.round(90 * Math.pow(lvl, 1.45)); };
  /* ---------- Summoning ----------
     The rules follow the game's design:
       - Every hero in the world is held in one place, and materials bring them back.
       - Base material sets how many heroes come. Rarity material raises the rarity. Age material raises the chance of
         the Age you pick, 75% at most, and that chance climbs after each miss.
       - The Sigil (a working name): very hard to get. It guarantees the Age you pick and gives 75% Epic, 25% Legendary.
         Each miss raises the Legendary chance and a Legendary resets it. It can be used only when every material is
         filled to the top, it then overrides the rarity material, and it covers the whole summon.
       - A duplicate ranks up the hero you have, or breaks down into a material.
       - "New heroes first" is a switch the player turns on or off.
     Every NUMBER here is a stand-in for testing. "(design)" marks one that the design names; "(proposed)" marks one
     that was put forward for testing and never confirmed; the rest are placeholders. The testing tools in the game
     can change each of them without a new build. The full account is in the README of the game's own repository. */
  D.summon = {
    maxHeroes: 3,                                   /* heroes in one summon with the base material full (proposed) */
    basePerHero: 2,                                 /* base material used for each hero */
    gauge: 10,                                      /* the most rarity or Age material one summon holds */
    oddsEmpty: { epic: 0.20, legendary: 0.02 },     /* no rarity material loaded; the rest are Rare */
    oddsFull:  { epic: 0.94, legendary: 0.06 },     /* rarity material full: at least an Epic is certain */
    ageCap: 0.75,                                   /* (design) */
    resonance: { start: 0.50, step: 0.05 },         /* (proposed) waits for a second Age */
    sigil: { start: 0.25, step: 0.15, need: 1 },    /* 25% is (design); +15 points after each miss is (proposed); need = Sigils used by one summon */
    rankMax: 5, rankBonus: 0.05,                    /* each rank: +5% Health, Attack and Defense */
    remnants: { rare: 2, epic: 6, legendary: 20 },  /* from breaking down one spare copy */
    trade: { base: 4, rarity: 2 }                   /* Remnants needed for one of each */
  };
  /* The names are working names. */
  D.mats = {
    base:    { name: 'Base material',   short: 'Base',     icon: 'mat_base',   desc: 'Sets how many heroes a summon brings.' },
    rarity:  { name: 'Rarity material', short: 'Rarity',   icon: 'mat_rarity', desc: 'Raises the chance of Epic and Legendary heroes. It is loaded for each hero in the summon. A full load makes every hero at least Epic.' },
    age:     { name: 'Age material',    short: 'Age',      icon: 'mat_age',    desc: 'Raises the chance of heroes from the Age you pick, 75% at most. It has nothing to choose between until a second Age opens.' },
    sigil:   { name: 'Sigil',           short: 'Sigil',    icon: 'sigil',      desc: 'The rarest material. Every hero in the summon is Epic or Legendary, and each miss raises the Legendary chance.' },
    remnant: { name: 'Remnants',        short: 'Remnants', icon: 'remnant',    desc: 'Left over when a spare copy of a hero is broken down. Trade them for summoning materials.' }
  };
  D.matOrder = ['base', 'rarity', 'age', 'sigil', 'remnant'];
  /* What fights pay towards summoning. All stand-ins. */
  D.rewards = {
    start: { base: 6, rarity: 5 },
    firstClear: { base: 1 }, firstClearBoss: { base: 2, rarity: 2 }, chapterBoss: { sigil: 1 },
    threeStars: { rarity: 1 }, accountLevel: { rarity: 2 }
  };
  /* The numbers a tester can change from the Testing screen: [path in D.summon, label, lowest, highest, shown as a percentage]. */
  D.knobs = [
    ['maxHeroes', 'Heroes in one full summon', 1, 5, false],
    ['basePerHero', 'Base material for each hero', 1, 5, false],
    ['oddsEmpty.epic', 'Epic chance, no rarity material', 0, 100, true],
    ['oddsEmpty.legendary', 'Legendary chance, no rarity material', 0, 100, true],
    ['oddsFull.epic', 'Epic chance, rarity material full', 0, 100, true],
    ['oddsFull.legendary', 'Legendary chance, rarity material full', 0, 100, true],
    ['sigil.start', 'Sigil: Legendary chance to begin with', 0, 100, true],
    ['sigil.step', 'Sigil: added after each miss', 0, 100, true],
    ['sigil.need', 'Sigils used by one summon', 1, 5, false],
    ['rankBonus', 'Strength added by each rank', 0, 50, true]
  ];
  D.summonDefaults = JSON.parse(JSON.stringify(D.summon));

  /* ---------- Profile borders ---------- */
  D.borders = [
    { id: 'iron',   name: 'Iron',   how: 'Yours from the start.' },
    { id: 'bronze', name: 'Bronze', how: 'Finish chapter 1.' },
    { id: 'silver', name: 'Silver', how: 'Finish chapter 2.' },
    { id: 'gold',   name: 'Gold',   how: 'Finish chapter 3.' },
    { id: 'frost',  name: 'Frost',  how: 'Earn 3 stars on every stage of chapter 1.' },
    { id: 'tide',   name: 'Tide',   how: 'Earn 3 stars on every stage of chapter 2.' },
    { id: 'ember',  name: 'Ember',  how: 'Earn 3 stars on every stage of chapter 3.' },
    { id: 'jarl',   name: 'Jarl',   how: 'Finish chapter 3 on Hard.' }
  ];
})();
