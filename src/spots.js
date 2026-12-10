// World coordinates are in metres: +x = east, +z = south, y = up.
// Landmark layout is an artistic approximation of Peshawar's old city, not a survey.
export const LANDMARKS = {
  mosque: { x: -170, z: -110, name: 'Mahabat Khan Mosque' },
  clock:  { x: 180,  z: 520,  name: 'Ghanta Ghar (Clock Tower)' },
  fort:   { x: -720, z: 130,  name: 'Bala Hisar Fort', hx: 130, hz: 90 },
  gor:    { x: 265,  z: 10,   name: 'Gor Khatri' },
};

// heading: compass degrees the player faces (and the wind blows toward). 0 = N, 90 = E, 270 = W
export const SPOTS = [
  { id: 'qissa',   name: 'Qissa Khwani Bazaar', area: 'Andar Shehr · Old City', desc: 'The storytellers\' bazaar. Mosque on your right, Bala Hisar and the Khyber hills ahead.',
    x: 0,    z: 0,   roofH: 16, heading: 285, wall: 0xf0a3ab, lat: 34.0083, lon: 71.5733 },
  { id: 'mahabat', name: 'Mahabat Khan Mosque', area: 'Andar Shehr', desc: 'Fly beside the white domes and minarets of the 17th-century Mughal mosque.',
    x: -80,  z: -60, roofH: 17, heading: 300, wall: 0xd9a46f, lat: 34.0107, lon: 71.5703 },
  { id: 'gor',     name: 'Gor Khatri', area: 'East Old City', desc: 'Historic caravanserai below you, the whole walled city stretching west.',
    x: 335,  z: 45,  roofH: 16, heading: 270, wall: 0xb86a54, lat: 34.0096, lon: 71.5806 },
  { id: 'clock',   name: 'Ghanta Ghar', area: 'Clock Tower · Cunningham', desc: 'Victorian clock tower dead ahead, sun on your right.',
    x: 175,  z: 440, roofH: 16, heading: 178, wall: 0xe0b98e, lat: 33.9989, lon: 71.5760 },
  { id: 'hisar',   name: 'Bala Hisar Fort', area: 'West Peshawar', desc: 'Massive fort walls ahead and the Khyber range glowing in the low sun.',
    x: -520, z: 190, roofH: 16, heading: 270, wall: 0xc9916a, lat: 34.0105, lon: 71.5575 },
];
