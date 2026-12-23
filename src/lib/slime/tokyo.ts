// The oat flakes of the Tokyo experiment: a station in each of the bigger
// places round it, [name, longitude, latitude]. The slime starts on the first.
// The coast and the railway in kanto.json are Natural Earth's (public domain),
// in thousandths of a degree.
export const CITIES: [string, number, number][] = [
  ['Tokyo', 139.767, 35.681],
  ['Yokohama', 139.622, 35.466],
  ['Yokosuka', 139.67, 35.279],
  ['Fujisawa', 139.487, 35.338],
  ['Hiratsuka', 139.349, 35.327],
  ['Odawara', 139.155, 35.256],
  ['Mishima', 138.911, 35.126],
  ['Machida', 139.446, 35.542],
  ['Atsugi', 139.364, 35.44],
  ['Hachiōji', 139.339, 35.656],
  ['Ōtsuki', 138.945, 35.613],
  ['Kōfu', 138.569, 35.667],
  ['Ōme', 139.258, 35.79],
  ['Kawagoe', 139.483, 35.907],
  ['Ōmiya', 139.624, 35.906],
  ['Kumagaya', 139.39, 36.139],
  ['Chichibu', 139.083, 35.997],
  ['Takasaki', 139.013, 36.322],
  ['Maebashi', 139.073, 36.383],
  ['Kiryū', 139.333, 36.411],
  ['Oyama', 139.806, 36.313],
  ['Utsunomiya', 139.898, 36.559],
  ['Mito', 140.477, 36.371],
  ['Tsuchiura', 140.206, 36.079],
  ['Kashiwa', 139.971, 35.862],
  ['Narita', 140.315, 35.777],
  ['Kashima', 140.624, 35.969],
  ['Chōshi', 140.827, 35.73],
  ['Chiba', 140.113, 35.613],
  ['Mobara', 140.304, 35.427],
  ['Kisarazu', 139.927, 35.382],
  ['Kamogawa', 140.104, 35.107],
  ['Tateyama', 139.862, 34.995],
];
const [LON, LAT] = [139.7, 35.77]; // the middle of the picture
const SQUASH = Math.cos((LAT * Math.PI) / 180);

/** Longitude and latitude to pixels, everything above in view with some air. */
export function projection(w: number, h: number) {
  const s = Math.min(w / (2.62 * SQUASH), h / 1.92);
  return { s, at: (lon: number, lat: number): [number, number] => [w / 2 + (lon - LON) * SQUASH * s, h / 2 - (lat - LAT) * s] };
}
