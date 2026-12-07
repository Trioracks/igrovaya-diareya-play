(function (root) {
  "use strict";

  const highFive=67.02;
  const handover=68.66;
  const start=68.90;
  const end=117.216;
  const authoredHandover=112.34;
  const authoredKobaStart=117.12;
  const taxiDeparture=2.42;
  const cockpit=Object.freeze({glass:73.46,pilot:73.61});
  const street=Object.freeze({
    launch:78.63,hit:79.10,touchdown:79.58,board:80.08,farSide:80.79,
    drainRocket:80.80,drainBlast:81.02,drainStage:81.16,drainJump:81.51,drainLand:82.46,
  });
  const sewerFireball=Object.freeze({launch:84.58,impact:85.20,end:85.46});
  // Authored scene time and its corresponding cue in the original recording.
  // Camera, actions, and sounds share this clock across the whole route.
  const offsets=[
    [taxiDeparture,taxiDeparture],
    [4.30,4.07], // Leave the burning taxi behind
    [6.86,5.64], // Enter the foyer
    [9.76,7.28], // First visit to the lift
    [12.70,8.94], // Return to the concierge
    [16.20,10.80], // Turn from the desk
    [17.84,11.71], // Demon fight
    [21.34,13.69], // Red card pickup
    [23.04,14.66], // Return to the lift with the card
    [26.18,16.07], // Present the card
    [27.18,16.67], // Walk into the lift
    [28.83,17.80], // Inside the lift
    [31.52,19.65], // Pull away after the floor selection
    [34.87,22.05], // Fourth floor
    [35.72,22.65], // Demon enters through the roof
    [37.85,24.22], // Lift falls after the fight
    [41.04,26.55], // Exit from the crashed lift
    [54.47,34.49], // Extinguisher and stair door
    [57.12,36.16], // Upper stairs
    [62.98,39.46], // Boar encounter
    [66.71,41.71], // Shotgun pickup
    [70.24,43.74], // Apartment 601
    [78.65,48.36], // Kitchen partition
    [80.43,49.57], // Approach to the wrecked partition
    [83.96,51.57], // Helicopter approach
    [92.31,56.31], // Facade rocket
    [95.03,58.06], // Fire across the corridor
    [99.51,60.65], // Door 603
    [102.10,62.07], // RPG handover
    [104.91,63.80], // Turn towards the window
    [107.07,65.04], // Fire at the helicopter
    [109.95,highFive], // High-five
    [authoredHandover,handover],
    [authoredKobaStart,start],
  ];

  function convert(time,from,to) {
    if (time<=taxiDeparture) return time;
    for (let i=1;i<offsets.length;i++) {
      const previous=offsets[i-1], next=offsets[i];
      if (time>next[from]) continue;
      const ratio=(time-previous[from])/(next[from]-previous[from]);
      return previous[to]+ratio*(next[to]-previous[to]);
    }
    return time+offsets.at(-1)[to]-offsets.at(-1)[from];
  }

  const toStory=time=>convert(time,1,0);
  const toMusic=time=>convert(time,0,1);
  const stage=(id,a,b,entries)=>({
    id,start:toStory(a),end:toStory(b),
    marks:entries.map(([at,type,delta={},action])=>[toStory(at),delta,type,action]),
    input:entries.filter(entry=>typeof entry[3]==="string").map(([at,type,,label])=>({at:toStory(at),type,label})),
  });

  const phases=[
    stage("S01",start,72.51,[
      [69.15,"koba-point"],[70.34,"koba-step"],[70.82,"koba-step"],[71.12,"koba-run"],
      [71.43,"jump",{windowJumped:true},"Прыжок"],
    ]),
    stage("S02",72.51,76.11,[
      [72.94,"koba-wind"],[cockpit.glass,"glass-break",{firstWreckGlassBroken:true}],
      [cockpit.pilot,"cockpit-impact",{pilotDown:true},"Удар двумя ногами"],
      [73.86,"koba-land"],[74.73,"koba-land"],[74.96,"koba-step"],
      [75.39,"crowbar-pickup",{crowbarPicked:true,equip:"crowbar"},"Монтировка"],
    ]),
    stage("S03",76.11,street.drainStage,[
      [76.28,"heli-burst",{rightStrafed:true}],[76.92,"heli-burst",{leftStrafed:true}],
      [77.24,"rocket"],[77.55,"street-crater",{streetCrater:true}],
      [78.30,"koba-look"],[street.launch,"rocket",{goblinRocketLaunched:true}],
      [street.hit,"street-crater",{secondWreck:true}],[street.touchdown,"street-crater"],
      [street.board,"blade-step",{bladeCrossed:true}],[street.farSide,"koba-land",{farSideReached:true}],
      [street.drainRocket,"rocket"],[80.92,"koba-run"],[street.drainBlast,"manhole-blast",{manholeOpen:true}],
    ]),
    stage("S04",street.drainStage,85.47,[
      [street.drainJump,"jump",{sewerEntered:true},"В люк"],[street.drainLand,"sewer-land"],
      [sewerFireball.launch,"sewer-fireball"],[85.11,"sewer-demon"],
    ]),
    stage("S05",85.47,90.87,[
      [85.73,"spider-drop"],[86.17,"spider-strike",{sewerDemonDead:true}],
      [86.91,"crowbar-hit",{firstSpiderDead:true},"Удар монтировкой"],
      [87.39,"koba-step"],[88.24,"spider-drop"],
      [88.71,"crowbar-hit",{secondSpiderDead:true},"Удар монтировкой"],
      [89.72,"big-spider",{bigSpiderSeen:true}],
    ]),
    stage("S06",90.87,95.91,[
      [90.94,"koba-run"],[91.75,"big-spider"],[93.07,"koba-run"],
      [94.11,"rifle-pickup",{riflePicked:true,equip:"rifle",ammo:6},"Карабин"],
      [95.32,"big-spider",{spiderBlockedEntrance:true}],
    ]),
    stage("S07",95.91,100.23,[
      [96.63,"shoot",{spiderCriticalFired:true},"Выстрел в глаз"],
      [97.42,"spider-strike",{bigSpiderDead:true}], [98.35,"rifle-bolt"],
      [98.79,"jump",{spiderMount:true},"На тело"],[99.15,"koba-land"],
    ]),
    stage("S08",100.23,106.35,[
      [100.41,"rotor",{rescueArrived:true}],[100.88,"rope-drop"],
      [101.31,"rope-grab",{ladderGrabbed:true},"Хват за лестницу"],
      [101.78,"kamikaze-scream"],
      [102.39,"shoot",{chainShots:1},"Первый выстрел"],[102.60,"chain-blast",{chainsDetonated:1}],[102.93,"rifle-bolt"],
      [103.83,"shoot",{chainShots:2},"Второй выстрел"],[104.03,"chain-blast",{chainsDetonated:2}],[104.37,"rifle-bolt"],
      [105.27,"shoot",{chainShots:3},"Третий выстрел"],[105.48,"chain-blast",{chainsDetonated:3}],
      [105.81,"rifle-bolt"],
    ]),
    stage("S09",106.35,112.83,[
      [107.07,"rocket",{roofRockets:1}],[107.57,"rocket-pass"],
      [108.15,"rocket",{roofRockets:2}],
      [108.51,"shoot",{roofShots:1},"Перехват ракеты"],[108.69,"chain-blast",{roofRocketIntercepted:true}],
      [109.27,"rifle-bolt"],[110.67,"shoot",{roofShots:2},"Выстрел по стрелку"],
      [111.44,"spider-strike",{roofWolfDown:true}],
    ]),
    stage("S10",112.83,end,[
      [113.11,"rotor"],[114.04,"heli-burst"],[115.11,"heli-burst",{escaped:true}],
    ]),
  ];

  const branches=Object.freeze({
    bladeHitAt:street.board+.18, hatchHitAt:81.67, pursuitHitAt:92,
    rifleHitAt:94.40, riflePickAt:94.86, spiderHitAt:97.31, wolfHitAt:111.44,
  });
  const api={highFive,handover,start,end,toStory,toMusic,phases,cockpit,street,branches,sewerFireball};
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  root.ChumaKobaCues=api;
})(typeof globalThis==="undefined" ? window : globalThis);
