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

  const events = [
    movement("mine-log", "mine", 9.18, 9.85, 10.00, "jump"),
    movement("mine-spikes", "mine", 11.81, 12.42, 12.56, "jump"),
    movement("guard-hammer", "guard", 19.16, 19.85, 20.00, "dash"),
    movement("guard-sweep", "guard", 20.62, 21.41, 21.52, "jump"),
    movement("guard-spear", "guard", 21.66, 22.27, 22.41, "jump"),
    movement("guard-arm", "guard", 22.61, 23.13, 23.30, "jump"),
    movement("step-one", "turn", 25.22, 25.70, 25.77, "jump"),
    movement("step-two", "turn", 25.82, 26.35, 26.42, "jump"),
    movement("step-three", "turn", 26.47, 26.99, 27.06, "jump", { reward: "cereal" }),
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
    spikesWarning: 11.16,
    fogReveal: 16.11,
    television: 24.70,
    surfLaunch: 34.10,
    surfHeart: 35.13,
    flowerBloom: 47.15,
    wallBreak: 62.09
  };

  const chart = { duration, sections, events, moments };
  if (typeof module !== "undefined" && module.exports) module.exports = chart;
  if (typeof window !== "undefined") window.Level3Chart = chart;
})();
