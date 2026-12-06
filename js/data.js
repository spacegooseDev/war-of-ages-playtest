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
    rare:      { name: 'Rare',      mult: 1.10, color: '#5b9be6', gear: 1.25, subs: 1, order: 1 },
    epic:      { name: 'Epic',      mult: 1.22, color: '#b074ea', gear: 1.55, subs: 2, order: 2 },
    legendary: { name: 'Legendary', mult: 1.36, color: '#f0bf55', gear: 1.90, subs: 3, order: 3 }
  };
  D.rarityOrder = ['common', 'rare', 'epic', 'legendary'];
  D.roles = { attack: 'Attack', defense: 'Defense', support: 'Support' };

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
     Heroes are Rare, Epic or Legendary, and a hero's rarity never changes (from the design). Common is for gear only.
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
      passive: { id: 'aura', name: 'Raven Lord', desc: 'With the Jarl on the team, every ally has 10% more Attack.', atk: 0.1 },
      skills: [
        S('hrafn1', 'Lordly Stroke', 'strike', 0, 'melee', 'enemy', 'Strikes one enemy.', [{ k: 'dmg', m: 1.1 }]),
        S('hrafn2', 'Raven Banner', 'rally', 4, 'support', 'allies', 'Raises every ally\'s Attack and Defense for 2 turns.', [{ k: 'buff', id: 'atkUp', turns: 2, to: 'allies' }, { k: 'buff', id: 'defUp', turns: 2, to: 'allies' }]),
        S('hrafn3', 'Jarl\'s Judgment', 'execute', 5, 'melee', 'enemy', 'A mighty blow that cuts through 30% of the enemy\'s Defense. If it falls, every ally is healed a little.', [{ k: 'dmg', m: 2.9, pierce: 0.3 }, { k: 'onKill', fx: [{ k: 'heal', pct: 0.1, to: 'allies' }] }])
      ] },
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
        S('njal2', 'Outlawed', 'mark', 3, 'magic', 'enemy', 'Marks one enemy for 2 turns, so it takes 25% more damage, and lowers its Defense.', [{ k: 'dmg', m: 1.0 }, { k: 'debuff', id: 'mark', turns: 2, chance: 1 }, { k: 'debuff', id: 'defDown', turns: 2, chance: 0.8 }]),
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
      ] }
  };
  D.heroOrder = ['ketil', 'ylva', 'torvald', 'eira', 'sigrid', 'hallvard', 'brand', 'ulf', 'runa', 'hrafn', 'astrid', 'bjorn', 'gudrun', 'leif', 'thyra', 'njal', 'svanhild'];
  /* The starter team: 1 Legendary, 1 Epic and 2 Rares (from the design). Which heroes fill it is a stand-in. */
  D.starters = ['hrafn', 'ulf', 'torvald', 'eira'];
  D.heroRarities = ['rare', 'epic', 'legendary'];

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

  /* ---------- Gear ---------- */
  D.slots = {
    weapon: { name: 'Weapon', icon: 'weapon_axe', main: 'atk' },
    helm:   { name: 'Helm',   icon: 'helm',       main: 'hp' },
    armor:  { name: 'Armor',  icon: 'armor',      main: 'def' },
    charm:  { name: 'Charm',  icon: 'charm',      main: null }
  };
  D.slotOrder = ['weapon', 'helm', 'armor', 'charm'];
  D.sets = {
    raider:     { name: 'Raider',     icon: 'set_raider',     stat: 'atkPct', val: 12, desc: '2 pieces: Attack +12%' },
    shieldwall: { name: 'Shieldwall', icon: 'set_shieldwall', stat: 'defPct', val: 12, desc: '2 pieces: Defense +12%' },
    bear:       { name: 'Bear',       icon: 'set_bear',       stat: 'hpPct',  val: 12, desc: '2 pieces: Health +12%' },
    raven:      { name: 'Raven',      icon: 'set_raven',      stat: 'spdPct', val: 10, desc: '2 pieces: Speed +10%' },
    wolf:       { name: 'Wolf',       icon: 'set_wolf',       stat: 'crit',   val: 12, desc: '2 pieces: Critical chance +12%' }
  };
  D.setOrder = ['raider', 'shieldwall', 'bear', 'raven', 'wolf'];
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
  D.inventoryMax = 80;

  /* ---------- Money and rewards ---------- */
  /* Heroes earn experience in fights. Silver can also train a hero, but only up to the level of your strongest hero. */
  D.xpToNext = function (lvl) { return Math.round(40 * Math.pow(lvl, 1.3)); };
  D.stageHeroXp = function (ch, st, hard) {
    var lvl = D.stageLevel(ch, st, hard);
    return Math.round((hard ? 0.5 : 0.95) * D.xpToNext(lvl));
  };
  D.levelCost = function (lvl) { return Math.max(20, Math.round(0.6 * D.xpToNext(lvl) / 5) * 5); };
  D.gearCost = function (tier, rarity, lvl) { return Math.round(30 * (0.6 + 0.4 * tier) * D.rarity[rarity].gear * Math.pow(lvl + 1, 1.35) / 5) * 5; };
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
    rarity:  { name: 'Rarity material', short: 'Rarity',   icon: 'mat_rarity', desc: 'Raises the chance of Epic and Legendary heroes. A full load makes every hero at least Epic.' },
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
