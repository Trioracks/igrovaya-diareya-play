(function () {
  "use strict";

  const duration = 118.615375;

  // Seconds in the shipped mix. Section boundaries are also outcome sync points.
  const sections = [
    { id: "mine", start: 0, end: 17.30 },
    { id: "guard", start: 17.30, end: 23.80 },
    { id: "turn", start: 23.80, end: 27.42 },
    { id: "fire", start: 27.42, end: 34.00 },
    { id: "water", start: 34.00, end: 35.78 },
    { id: "rock", start: 35.78, end: 38.45 },
    { id: "rot", start: 38.45, end: 42.39 },
    { id: "platform", start: 42.39, end: 49.70 },
    { id: "chase", start: 49.70, end: 60.74 },
    { id: "wall", start: 60.74, end: 62.56 },
    { id: "intro", start: 62.56, end: 69.05 },
    { id: "bulldog", start: 69.05, end: 81.76 },
    { id: "doberman", start: 81.76, end: 92.70 },
    { id: "efim", start: 92.70, end: 114.55 },
    { id: "victory", start: 114.55, end: duration }
  ];

  function movement(id, section, start, hit, end, action, options) {
    return { id, section, start, hit, end, action, ...options };
  }

  function exchange(section, number, start, hit, end, attack, counter) {
    return {
      id: `${section}-${number}`, section, start, hit, end,
      action: "box", attack, counter, final: number === 4
    };
  }

  const mineGap = { width: 2.48, recoverFor: 1.07 };
  const mineSpikeBeats = [11.14, 11.57, 12.00];
  const floorSpikes = { spikes: 'floor', jumpArc: [.13, .19] };
  const mineArrowBeats = [13.28, 14.14];
  const arrowJump = [.13, .22];
  function mineArrow(side, hit) {
    return movement("mine-arrow-"+(side<0 ? "left" : "right"), "mine", hit-.25, hit, hit+.10,
      "jump", { arrowSide: side, inputEnd: hit+.05, jumpArc: arrowJump, jumpClearance: .56 });
  }
  const events = [
    movement("mine-gap", "mine", 6.18, 6.42, 6.52, "jump", mineGap),
    movement("mine-gap-two", "mine", 7.90, 8.14, 8.24, "jump", mineGap),
    movement("mine-log", "mine", 9.18, 9.85, 9.94, "jump",
      { beam: { release: 9.42, rightRelease: 9.50, impact: 9.85 } }),
    movement("mine-spikes", "mine", 10.93, mineSpikeBeats[0], 11.23, "jump", floorSpikes),
    movement("mine-spikes-ceiling", "mine", 11.41, mineSpikeBeats[1], 11.66, "run-under", { spikes: 'ceiling' }),
    movement("mine-spikes-last", "mine", 11.79, mineSpikeBeats[2], 12.09, "jump", floorSpikes),
    mineArrow(-1, mineArrowBeats[0]),
    mineArrow(1, mineArrowBeats[1]),
    movement("mine-log-two", "mine", 15.18, 15.73, 15.82, "jump",
      { beam: { release: 15.43, rightRelease: 15.51, impact: 15.73 } }),
    movement("guard-hammer", "guard", 18.24, 18.86, 19.10, "dash", { quickDodge: true }),
    movement("guard-side", "guard", 19.93, 20.57, 20.57, "dash", { quickDodge: true }),
    movement("guard-flame", "guard", 21.22, 21.43, 21.56, "jump", {
      inputEnd: 21.495, jumpArc: [.15, .31], jumpClearance: .56,
      wallFlame: { on: 18.58, burn: 21.485, off: 21.72, targetLane: 1.05, height: 42, clearanceHeight: 24 }
    }),
    movement("guard-gap", "guard", 22.08, 22.29, 22.37, "jump", mineGap),
    movement("guard-roll", "guard", 22.93, 23.14, 23.23, "jump", {
      inputEnd: 23.167, jumpArc: [.14, .27], jumpClearance: .51,
      rolling: { release: 21.86, rightRelease: 21.94, ground: 22.29, victim: 22.71, victimLead: 4 }
    }),
    movement("step-one", "turn", 25.22, 25.70, 25.77, "jump",
      { platform: {lane:-.75,height:16,width:.64,length:3.26} }),
    movement("step-two", "turn", 25.82, 26.35, 26.42, "jump",
      { platform: {lane:.75,height:25,width:.64,length:3.16} }),
    movement("step-three", "turn", 26.47, 26.99, 27.06, "jump",
      { platform: {lane:0,height:19,width:.66,length:3.24}, reward: "cereal" }),
    movement("swordsman", "fire", 28.39, 29.56, 29.66, "dash"),
    movement("flame", "fire", 29.79, 30.42, 30.59, "jump"),
    movement("pyro", "fire", 31.32, 32.13, 32.25, "jump"),
    movement("rock", "rock", 36.03, 36.84, 37.00, "jump"),
    movement("warrior-center", "rot", 39.42, 40.28, 40.42, "dash"),
    movement("warrior-low", "rot", 40.68, 41.56, 41.72, "jump"),
    movement("warrior-platform", "platform", 42.48, 43.27, 43.42, "jump"),
    movement("gap", "platform", 45.36, 46.27, 46.43, "jump"),
    movement("chase-center", "chase", 50.55, 51.42, 51.57, "dash"),
    movement("chase-low", "chase", 52.12, 53.13, 53.30, "jump"),
    movement("chase-dash", "chase", 57.76, 58.26, 58.38, "dash"),
    movement("chase-jump", "chase", 58.41, 58.70, 58.86, "dash-jump"),
    movement("wall", "wall", 61.06, 61.70, 61.85, "jump"),

    exchange("bulldog", 1, 70.59, 71.56, 71.72, "jab", "jaw"),
    exchange("bulldog", 2, 73.38, 74.13, 74.29, "cross", "jaw"),
    exchange("bulldog", 3, 76.72, 77.56, 77.71, "uppercut", "nose"),
    exchange("bulldog", 4, 80.13, 80.99, 81.10, "hook", "jaw"),

    exchange("doberman", 1, 82.36, 83.13, 83.28, "body", "body"),
    exchange("doberman", 2, 84.92, 85.70, 85.87, "hook", "jaw"),
    exchange("doberman", 3, 87.76, 88.70, 88.82, "jab", "nose"),
    exchange("doberman", 4, 91.25, 92.13, 92.21, "cross", "uppercut"),

    exchange("efim", 1, 93.79, 94.70, 94.86, "cross", "body"),
    exchange("efim", 2, 99.22, 100.27, 100.43, "body", "uppercut"),
    exchange("efim", 3, 105.36, 106.27, 106.43, "uppercut", "nose"),
    exchange("efim", 4, 112.63, 113.56, 113.71, "hook", "hook")
  ];

  const moments = {
    mineDoorStart: .42,
    mineDoorOpen: 2.14,
    mineRunStart: 2.18,
    mineRunFull: 4.29,
    mineSpikeBeats,
    mineArrowBeats,
    spikesWarning: 10.49,
    fogReveal: 14.26,
    fogGateStart: 16.11,
    fogGateOpen: 17.14,
    fogGateCrossing: 17.30,
    fogThins: 18.06,
    fogClears: 18.66,
    television: 24.70,
    surfLaunch: 34.10,
    surfHeart: 35.13,
    flowerBloom: 47.15,
    wallBreak: 62.09
  };

  function mineEntrance(time) {
    const { mineDoorStart, mineDoorOpen, mineRunStart, mineRunFull } = moments;
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const smooth = value => { const p = clampUnit(value); return p * p * (3 - 2 * p); };
    const ramp = mineRunFull - mineRunStart;
    const progress = clampUnit((time - mineRunStart) / ramp);
    // Integrate the speed curve and meet the existing route at its original position.
    const distance = ramp * progress ** 3 * (1 - progress * .5) + Math.max(0, time - mineRunFull);
    return {
      distance,
      travelTime: time >= mineRunFull ? time : mineRunFull - ramp * .5 + distance,
      pace: smooth(progress),
      open: smooth((time - mineDoorStart) / (mineDoorOpen - mineDoorStart)),
      shake: smooth((time - mineDoorStart) / .16) * (1 - smooth((time - mineDoorOpen) / .24))
    };
  }

  function fogGate(time) {
    const { fogGateStart: opensAt, fogGateOpen: stopsAt } = moments;
    const p = Math.max(0, Math.min(1, (time - opensAt) / (stopsAt - opensAt)));
    return {
      open: .5 * p * p * (3 - 2 * p),
      opensAt, stopsAt, portal: true,
      shake: .3 * Math.sin(Math.PI * p)
    };
  }

  function fogTraversal(time) {
    const { fogGateCrossing, fogThins, fogClears } = moments;
    const brake = .22;
    const hold = .78;
    const accelerate = .53;
    const speedDrop = .69;
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const ease = p => p * p * (3 - 2 * p);
    const integral = p => p ** 3 * (1 - p * .5);
    const elapsed = time - fogGateCrossing;
    const entering = clampUnit(elapsed / brake);
    const slow = Math.max(0, Math.min(hold, elapsed - brake));
    const leaving = clampUnit((elapsed - brake - hold) / accelerate);
    // Keep the music clock running. Integrate the pace for world movement and footsteps.
    const lag = speedDrop * (brake * integral(entering) + slow + accelerate * (leaving - integral(leaving)));
    return {
      travelTime: time - lag,
      pace: 1 - speedDrop * (ease(entering) - ease(leaving)),
      density: ease(clampUnit((elapsed + .14) / .40))
        * (1 - ease(clampUnit((time - fogThins) / (fogClears - fogThins))))
    };
  }

  function guardDash(time, hit, press = hit - .17) {
    const pressAt = press;
    const departure = pressAt < hit ? Math.min(.078, hit - pressAt) : .078;
    const returnAt = Math.max(hit + .165, pressAt + departure + .044);
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const ease = p => p * p * (3 - 2 * p);
    const out = clampUnit((time - pressAt) / departure);
    const back = clampUnit((time - returnAt) / .085);
    return {
      pressAt, returnAt,
      offset: 78 * (ease(out) - ease(back)),
      direction: out > 0 && out < 1 ? -1 : back > 0 && back < 1 ? 1 : 0,
      speed: 4 * (out * (1 - out) + back * (1 - back))
    };
  }


  function guardFlamePressure(time,{start,hit,end,wallFlame:{on,off}}) {
    const ease=value=>{
      const p=Math.max(0,Math.min(1,value));
      return p*p*(3-2*p);
    };
    const arrival=ease((time-on)/.42);
    const accent=ease((time-start)/(hit-start));
    const retreat=1-ease((time-end-.012)/(off-end-.012));
    const pressure=.78+.055*Math.sin((time-hit)*39)+.16*accent;
    return arrival*retreat*pressure;
  }


  function stepPlatformPose(time,{start,hit,end,platform}) {
    const clampUnit=value=>Math.max(0,Math.min(1,value));
    const age=time-hit;
    const front=.70;
    const vigil=clampUnit((time-start+.13)/.16)*(1-clampUnit((time-end)/.12));
    const footing=clampUnit((age+.035)/.15)
      *clampUnit(((platform.length-front)/8.6+.06-age)/.075);
    return {front,footing,vigil};
  }


  function stepRoute(time,steps,inputs,results={},watching=false) {
    const unit=value=>Math.max(0,Math.min(1,value));
    const ease=value=>{
      const p=unit(value);
      return p*p*(3-2*p);
    };
    const support=(event,at,landing)=>{
      if (!event || at<landing) return 0;
      return event.platform.height*stepPlatformPose(at,event).footing;
    };
    let previous,previousLanding=0,previousPress;
    for (const event of steps) {
      if (results[event.id]==="miss" && time>=event.end) {
        previous=undefined;
        previousPress=undefined;
        continue;
      }
      const press=inputs[event.id] ?? (watching ? event.hit-.25 : Infinity);
      if (press>time) continue;
      const landing=Math.min(event.hit+.205,Math.max(event.hit+.12,press+.24));
      if (time<landing) {
        const progress=unit((time-press)/(landing-press));
        const blend=ease(progress);
        const startLane=previous?.platform.lane ?? 0;
        const startHeight=support(previous,press,previousLanding);
        const height=startHeight+(event.platform.height-startHeight)*blend
          +Math.sin(Math.PI*progress)*(29+17*(landing-press));
        const floor=startHeight+(event.platform.height-startHeight)*unit((progress-.65)/.35);
        return {lane:startLane+(event.platform.lane-startLane)*blend,height,floor,airborne:true,progress,press};
      }
      previous=event;
      previousLanding=landing;
      previousPress=press;
    }
    const height=support(previous,time,previousLanding);
    return {lane:previous?.platform.lane ?? 0,height,floor:height,airborne:false,progress:0,
      press:previousPress,landAge:previous ? time-previousLanding : Infinity};
  }

  function guardBurnPose(age) {
    const ease=value=>{
      const p=Math.max(0,Math.min(1,value));
      return p*p*(3-2*p);
    };
    const collapse=ease((age-.60)/.26);
    return {
      age,
      raise:ease(age/.19)*(1-collapse),
      bare:ease((age-.13)/.37),
      fire:ease(age/.10)*(1-ease((age-.335)/.27)),
      collapse,
      crumbleAge:Math.max(0,age-.60),
      ended:age>=1.13
    };
  }

  function guardRollMotion(time, { rolling, end }) {
    const {release,rightRelease,ground,victim,victimLead}=rolling;
    const clampUnit=value=>Math.max(0,Math.min(1,value));
    const anchorLead=6.9;
    const rollingStart=5.9;
    const falling=clampUnit((time-release)/(ground-release));
    const right=clampUnit((time-rightRelease)/(ground-rightRelease));
    const approach=clampUnit((time-ground)/(victim-ground));
    const closing=(time-victim)/(end-victim);
    const lead=time<ground ? anchorLead-(anchorLead-rollingStart)*falling**2
      : time<victim ? rollingStart-(rollingStart-victimLead)*approach**1.12
      : victimLead*(1-closing);
    const spin=Math.max(0,(rollingStart-lead)/.74);
    const wobble=Math.sin(spin*.63);
    const strike=clampUnit((time-victim)/.17);
    const recoil=Math.sin(Math.PI*strike);
    const bounce=time>=ground ? Math.abs(Math.sin(spin)) * 3 * Math.max(0,1-(time-ground)/.66) : 0;
    const corner=-.18-1.42*falling+.12*wobble;
    return {
      lead,anchorLead,impactLead:rollingStart,impactAge:time-ground,
      leftHeight:23+99*(1-falling**1.82)+bounce+5*recoil,
      rightHeight:23+99*(1-right**1.82)+bounce+2*recoil,
      lane:.11*wobble,skew:corner-.07*recoil,
      spin:time>=ground ? spin : undefined
    };
  }

  function mineLogMotion(time, { beam: { release, rightRelease, impact }, end }) {
    const clampUnit = p => Math.max(0, Math.min(1, p));
    const left = clampUnit((time - release) / (impact - release));
    const right = clampUnit((time - rightRelease) / (impact - rightRelease));
    const impactAge = time - impact;
    const anchorLead = 3.12;
    const impactLead = .95;
    const bounce = Math.sin(Math.PI * clampUnit(impactAge / .22));
    return {
      lead: time >= impact ? impactLead * (end - time) / (end - impact)
        : anchorLead - (anchorLead - impactLead) * right ** 2,
      anchorLead,
      impactLead,
      impactAge,
      leftHeight: 23 + 54 * (1 - left ** 1.72) - 9.5 * Math.sin(left * Math.PI) + 6 * bounce,
      rightHeight: 23 + 54 * (1 - right ** 2.18) + 16 * bounce,
      skew: 1.2 * Math.sin(right * Math.PI) + .66 * right + .54 * bounce,
      lane: .13 * left + .14 * bounce
    };
  }

  const chart = { duration, sections, events, moments, mineEntrance, fogGate, fogTraversal, guardDash, guardFlamePressure, stepPlatformPose, stepRoute, guardBurnPose, guardRollMotion, mineLogMotion };
  if (typeof module !== "undefined" && module.exports) module.exports = chart;
  if (typeof window !== "undefined") window.Level3Chart = chart;
})();
