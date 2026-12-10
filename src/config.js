// Tweak the game here. Everything is plain data so it is easy to edit on GitHub.
export const CONFIG = {
  cutsToWin: 8,          // first to N cuts wins the match
  pointsPerCut: 5,
  windKmh: 23,           // base wind speed
  temperatureC: 21,      // shown in HUD (Peshawar, sunny December afternoon)
  respawnSeconds: 3.2,
  lineMin: 25,
  lineMax: 320,
  rivals: [
    { name: 'Zalmay',    flag: 'PK', color: '#ff6bd6', skill: 0.9 },
    { name: 'Gul Khan',  flag: 'PK', color: '#7cf2a2', skill: 0.7 },
    { name: 'Bacha Jan', flag: 'PK', color: '#ffb44d', skill: 0.8 },
    { name: 'Tutul',     flag: 'BD', color: '#59d0ff', skill: 0.6 },
    { name: 'SkyRider',  flag: 'AE', color: '#ffe24d', skill: 0.75 },
  ],
  chatReplies: [
    'Wah ustad! 👏', 'Dheel do, dheel!', 'Aaj nahi bachoge 😄', 'Pecha lagao!', 'Kya baat hai!', 'Bo Kata!', 'Khanda na karo, kheencho!',
  ],
};
