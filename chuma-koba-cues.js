(function (root) {
  "use strict";

  const handover=68.66;
  const start=68.90;
  const end=117.216;
  const authoredHandover=112.34;
  const authoredKobaStart=117.12;
  const firstLift=28.83;
  const offsets=[
    [firstLift,firstLift],
    [41.04,34.06],
    [57.12,41.25],
    [70.24,47.51],
    [83.96,54.15],
    [102.10,62.66],
    [authoredHandover,handover],
    [authoredKobaStart,start],
  ];

  function convert(time,from,to) {
    if (time<=firstLift) return time;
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
      [72.94,"koba-wind"],[73.59,"cockpit-impact",{pilotDown:true,firstWreckGlassBroken:true},"Удар"],
      [74.31,"koba-land"],[74.88,"koba-step"],
      [75.39,"crowbar-pickup",{crowbarPicked:true,equip:"crowbar"},"Монтировка"],
    ]),
    stage("S03",76.11,81.87,[
      [76.28,"heli-burst",{rightStrafed:true}],[76.92,"heli-burst",{leftStrafed:true}],
      [77.24,"rocket"],[77.55,"street-crater",{streetCrater:true}],
      [78.30,"koba-look"],[78.63,"rocket",{goblinRocketLaunched:true}],
      [79.10,"street-crater",{secondWreck:true}],[79.71,"blade-step",{bladeCrossed:true}],
      [80.79,"koba-land",{farSideReached:true}],[81.24,"koba-run"],
    ]),
    stage("S04",81.87,85.47,[
      [82.39,"rocket"],[82.95,"manhole-blast",{manholeOpen:true}],
      [83.67,"jump",{sewerEntered:true},"В люк"],[84.38,"sewer-land"],[85.11,"sewer-demon"],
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
      [94.11,"rifle-pickup",{riflePicked:true,equip:"rifle",ammo:6},"Винтовка"],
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

  const api={handover,start,end,toStory,toMusic,phases};
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  else root.ChumaKobaCues=api;
})(typeof globalThis==="undefined" ? window : globalThis);
