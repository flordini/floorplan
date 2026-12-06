export const fixtureCategories = [
  'Openings & partitions', 'Baths & showers', 'Water fittings & drainage', 'Toilets & basins',
  'Storage & accessories', 'Accessibility', 'Laundry & utility', 'Lighting & services',
] as const
export type FixtureCategory = typeof fixtureCategories[number]

type Paint = 'body' | 'light' | 'ink' | 'none'
type Coordinates = readonly [number, number]
export type FixturePrimitive =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; radius: number; fill: Paint }
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number; fill: Paint; dashed?: boolean }
  | { kind: 'path'; points: Coordinates[]; closed: boolean; fill: Paint; dashed?: boolean }

const rect = (x: number, y: number, w: number, h: number, radius = 0, fill: Paint = 'body'): FixturePrimitive =>
  ({ kind: 'rect', x, y, w, h, radius, fill })
const ellipse = (x: number, y: number, rx: number, ry = rx, fill: Paint = 'light', dashed = false): FixturePrimitive =>
  ({ kind: 'ellipse', x, y, rx, ry, fill, dashed })
const path = (points: Coordinates[], fill: Paint = 'none', closed = false, dashed = false): FixturePrimitive =>
  ({ kind: 'path', points, closed, fill, dashed })
const line = (x: number, y: number, toX: number, toY: number, dashed = false) =>
  path([[x, y], [toX, toY]], 'none', false, dashed)
const polygon = (points: Coordinates[], fill: Paint = 'body') => path(points, fill, true)
const inset = (radius = 0) => rect(3, 3, 94, 94, radius)
const dot = (x: number, y: number, radius = 3) => ellipse(x, y, radius, radius, 'ink')
const cross = (x: number, y: number, size: number) => [
  line(x - size, y, x + size, y), line(x, y - size, x, y + size),
]
const handle = (x: number, y: number) => line(x - 8, y, x + 8, y)
const slats = (values: number[], from = 18, to = 82) => values.map(y => line(from, y, to, y))
const ribbing = (values: number[], from = 18, to = 82) => values.map(x => line(x, from, x, to))
const perforations = (values: number[]) => values.flatMap(x => values.map(y => dot(x, y, 2.5)))

export type FixtureDefinition = {
  name: string; category: FixtureCategory; w: number; h: number; fill: string
  search: string; primitives: FixturePrimitive[]
}
const colors = {
  white: '#eef1e9', glass: '#cadde0', metal: '#d3d8d3', wood: '#d7c6a8',
  fabric: '#cedbd0', service: '#ecd9b2', zone: 'none',
}
const category = (category: FixtureCategory) =>
  (name: string, w: number, h: number, color: keyof typeof colors, search: string, primitives: FixturePrimitive[]): FixtureDefinition =>
    ({ name, category, w, h, fill: colors[color], search, primitives })
const opening = category('Openings & partitions')
const bath = category('Baths & showers')
const water = category('Water fittings & drainage')
const sanitary = category('Toilets & basins')
const storage = category('Storage & accessories')
const access = category('Accessibility')
const laundry = category('Laundry & utility')
const service = category('Lighting & services')
const tub = (roundness: number, drainX: number) => [
  rect(1, 1, 98, 98, roundness), rect(9, 13, 82, 74, roundness, 'light'), dot(drainX, 50),
]
const showerTray = () => [
  inset(3), rect(9, 9, 82, 82, 3, 'light'), ellipse(50, 50, 7), ...cross(50, 50, 4),
]
const bowl = (wallMounted = false) => [
  rect(wallMounted ? 19 : 10, 3, wallMounted ? 62 : 80, wallMounted ? 13 : 26, 5),
  ellipse(50, 59, 33, 38, 'body'), ellipse(50, 61, 23, 25), dot(50, 67, 2.8),
]
const basin = (wallMounted = false) => [
  rect(3, 3, 94, 94, wallMounted ? 13 : 4), ellipse(50, 57, 35, 29), dot(50, 58), line(50, 13, 50, 31),
]
const cabinet = (panels: number) => [
  inset(2), ...Array.from({ length: panels - 1 }, (_, i) => line(5, (i + 1) * 100 / panels, 95, (i + 1) * 100 / panels)),
  ...Array.from({ length: panels }, (_, i) => handle(50, (i + 0.76) * 100 / panels)),
]
const grabBar = (points: Coordinates[]) => [
  path(points), ellipse(points[0][0], points[0][1], 4.5, 12, 'body'),
  ellipse(points[points.length - 1][0], points[points.length - 1][1], 4.5, 12, 'body'),
]
const appliance = (door: boolean) => [
  inset(5), line(4, 26, 96, 26), dot(82, 15), line(15, 15, 43, 15),
  door ? ellipse(50, 61, 27, 26, 'light') : rect(20, 38, 60, 45, 6, 'light'),
]
const ceiling = () => [ellipse(50, 50, 44, 44, 'body'), ellipse(50, 50, 26, 26), ...cross(50, 50, 13)]

export const fixtures = {
  'sliding-door': opening('Sliding door', 90, 8, 'wood', 'barn bypass slider porta correr', [
    rect(3, 27, 94, 46, 2, 'none'), rect(3, 38, 59, 18, 1), rect(40, 54, 56, 12, 1),
    line(22, 15, 76, 15), path([[66, 7], [76, 15], [66, 23]]),
  ]),
  'pocket-door': opening('Pocket door', 90, 10, 'wood', 'cavity sliding door porta correr embutir', [
    rect(3, 30, 94, 40, 0, 'none'), rect(3, 37, 61, 24, 0),
    line(63, 48, 94, 48, true), line(12, 13, 56, 13), path([[46, 6], [56, 13], [46, 20]]),
  ]),
  'louver-window': opening('Louvered window', 60, 12, 'glass', 'jalousie ventilation basculante veneziana janela', [
    inset(1), ...[15, 35, 55, 75].map(x => line(x, 78, x + 12, 22)), line(3, 50, 97, 50),
  ]),
  'threshold': opening('Threshold strip', 80, 8, 'metal', 'sill transition strip soleira', [inset(), line(3, 50, 97, 50)]),
  'privacy-partition': opening('Privacy partition', 100, 10, 'wood', 'divider half wall toilet cubicle partition divisoria', [
    inset(1), line(8, 27, 92, 27), line(8, 73, 92, 73),
  ]),

  'alcove-tub': bath('Alcove bathtub', 170, 75, 'white', 'bath tub inset built-in banheira alcova', tub(5, 78)),
  'freestanding-tub': bath('Freestanding bathtub', 170, 75, 'white', 'oval soaking roll top bath banheira freestanding', [
    ellipse(50, 50, 48, 46, 'body'), ellipse(50, 50, 39, 34), dot(50, 50),
  ]),
  'drop-in-tub': bath('Drop-in bathtub', 180, 90, 'white', 'deck-mounted inset bath tiled surround banheira embutida', [
    inset(), rect(12, 16, 76, 68, 18, 'light'), dot(76, 50), line(96, 5, 96, 95),
  ]),
  'corner-tub': bath('Corner bathtub', 140, 140, 'white', 'corner bath banheira canto', [
    polygon([[3, 3], [96, 3], [96, 45], [82, 73], [57, 91], [28, 97], [3, 97]]),
    polygon([[12, 12], [85, 12], [85, 42], [72, 65], [52, 80], [30, 86], [12, 86]], 'light'), dot(28, 27),
  ]),
  'soaking-tub': bath('Deep soaking tub', 100, 100, 'white', 'ofuro japanese sit bath banheira imersao', [
    ellipse(50, 50, 47, 47, 'body'), ellipse(50, 50, 38, 38), rect(33, 59, 34, 20, 4), dot(50, 38),
  ]),
  'whirlpool-tub': bath('Whirlpool bathtub', 180, 85, 'white', 'jacuzzi spa jetted bath hidro banheira', [
    ...tub(14, 78), ...[26, 50, 68].flatMap(x => [dot(x, 26, 2.5), dot(x, 74, 2.5)]),
  ]),
  'walk-in-tub': bath('Walk-in bathtub', 135, 75, 'white', 'accessible step-in bath hinged tub door', [
    ...tub(8, 78), rect(16, 20, 24, 60, 5), line(46, 96, 68, 96, true), line(46, 85, 46, 97), line(68, 85, 68, 97),
  ]),
  'tub-shower': bath('Tub and shower combo', 170, 75, 'white', 'bathtub shower combination over bath shower', [
    ...tub(5, 78), ellipse(88, 50, 5, 11), ...[30, 43, 56, 69].map(y => line(85, y, 74, y, true)),
  ]),
  'glass-enclosure': bath('Glass shower enclosure', 90, 90, 'glass', 'glass box square cubicle frameless box vidro', [
    inset(0), path([[9, 97], [9, 9], [91, 9], [91, 97]]), line(9, 91, 56, 91), line(53, 86, 53, 95), dot(50, 44, 4),
  ]),
  'corner-enclosure': bath('Corner glass enclosure', 90, 90, 'glass', 'neo angle shower enclosure corner glass box vidro canto', [
    polygon([[3, 3], [97, 3], [97, 54], [54, 97], [3, 97]]),
    line(89, 54, 54, 89), line(75, 67, 67, 75), ellipse(38, 42, 6),
  ]),
  'quadrant-enclosure': bath('Quadrant glass enclosure', 90, 90, 'glass', 'curved shower corner rounded glass box', [
    polygon([[3, 3], [97, 3], [97, 48], [91, 68], [77, 84], [55, 95], [34, 97], [3, 97]]),
    path([[89, 48], [84, 64], [72, 78], [53, 88], [34, 90]]), line(74, 73, 67, 79), dot(39, 45),
  ]),
  'fixed-glass-screen': bath('Fixed glass shower screen', 90, 2, 'glass', 'glass panel fixed splash guard walk-in box vidro fixo', [
    inset(), line(5, 50, 95, 50), rect(4, 6, 6, 88, 0, 'ink'), rect(90, 6, 6, 88, 0, 'ink'),
  ]),
  'sliding-shower-screen': bath('Sliding glass shower screen', 120, 5, 'glass', 'slider glass panel box vidro correr', [
    inset(), rect(4, 14, 63, 31, 0, 'light'), rect(32, 53, 64, 31, 0, 'light'), line(61, 7, 61, 47), line(38, 51, 38, 92),
  ]),
  'shower-curtain': bath('Shower curtain and rail', 120, 5, 'fabric', 'shower rod fabric cortina', [
    line(2, 44, 98, 44), path([[2, 54], [12, 78], [23, 52], [35, 78], [48, 52], [61, 78], [73, 52], [86, 78], [98, 54]]),
    ...[6, 27, 49, 71, 94].map(x => dot(x, 44, 1.8)),
  ]),
  'shower-tray': bath('Shower tray', 90, 90, 'white', 'pan base receptor shower floor piso box', showerTray()),
  'shower-curb': bath('Shower curb', 90, 10, 'white', 'kerb step lip threshold soleira box', [inset(1), line(5, 33, 95, 33), line(5, 68, 95, 68)]),
  'shower-niche': bath('Recessed shower niche', 45, 12, 'white', 'wall recess cubby shelf nicho', [
    rect(3, 20, 94, 77, 0, 'none'), rect(12, 20, 76, 59, 2), line(12, 20, 88, 20, true), line(50, 22, 50, 76),
  ]),
  'shower-bench': bath('Built-in shower bench', 85, 38, 'wood', 'shower seat bench banco', [
    rect(3, 3, 94, 94, 7), line(4, 15, 96, 15), line(14, 82, 86, 82, true),
  ]),
  'steam-generator': bath('Steam generator', 39, 17, 'metal', 'steam shower sauna generator vapor', [
    inset(5), ...ribbing([22, 32, 42], 26, 73), path([[60, 68], [68, 36], [77, 62], [86, 30]]),
  ]),

  'wall-showerhead': water('Wall showerhead', 22, 25, 'metal', 'fixed shower head spray chuveiro ducha parede', [
    rect(38, 3, 24, 15, 3), line(50, 18, 50, 41), ellipse(50, 62, 30, 24, 'body'),
    ...[37, 50, 63].flatMap(x => [dot(x, 55, 2), dot(x, 69, 2)]),
  ]),
  'rain-showerhead': water('Ceiling rain showerhead', 30, 30, 'metal', 'rainfall overhead ceiling shower head chuveiro teto', [
    rect(5, 5, 90, 90, 7), ...perforations([25, 42, 58, 75]),
  ]),
  'handheld-shower': water('Handheld shower and hose', 17, 32, 'metal', 'hand shower handheld wand hose ducha manual', [
    ellipse(41, 27, 22, 22, 'body'), rect(35, 44, 12, 30, 3),
    path([[41, 74], [43, 87], [60, 96], [75, 85], [75, 48]]), dot(75, 45, 4),
  ]),
  'body-spray': water('Body spray jet', 9, 9, 'metal', 'body jets shower spray bico ducha', [
    ellipse(50, 50, 44, 44, 'body'), ellipse(50, 50, 32, 32), ...perforations([39, 50, 61]),
  ]),
  'shower-mixer': water('Shower mixer valve', 16, 8, 'metal', 'diverter thermostat control registro misturador', [
    rect(4, 15, 92, 70, 10), ellipse(50, 50, 22, 28), line(50, 50, 63, 33), dot(18, 50), dot(82, 50),
  ]),
  'thermostatic-bar': water('Thermostatic shower bar', 30, 9, 'metal', 'exposed mixer valve shower temperature control', [
    rect(5, 25, 90, 50, 8), line(20, 28, 20, 72), line(80, 28, 80, 72), ellipse(50, 77, 7, 14, 'body'),
  ]),
  'basin-faucet': water('Basin faucet', 5, 18, 'metal', 'tap sink mixer torneira banheiro lavatorio', [
    ellipse(50, 29, 38, 18, 'body'), rect(34, 31, 32, 59, 10), line(52, 23, 81, 9),
  ]),
  'wall-faucet': water('Wall-mounted faucet', 22, 19, 'metal', 'wall tap three hole spout torneira parede', [
    ellipse(20, 24, 10, 13, 'body'), ellipse(80, 24, 10, 13, 'body'), rect(43, 15, 14, 73, 4),
    ...cross(20, 24, 7), ...cross(80, 24, 7),
  ]),
  'tub-filler': water('Freestanding tub filler', 21, 28, 'metal', 'floor-mounted bath spout torneira banheira', [
    ellipse(31, 26, 23, 21, 'body'), rect(25, 25, 16, 62, 5), rect(38, 69, 47, 18, 5),
    ellipse(67, 31, 13, 13, 'body'), line(67, 43, 72, 66),
  ]),
  'bidet-sprayer': water('Handheld bidet sprayer', 13, 25, 'metal', 'hygiene spray shattaf douche ducha higienica', [
    rect(16, 9, 23, 54, 6), rect(35, 9, 32, 17, 4), path([[27, 63], [30, 82], [48, 94], [69, 89], [77, 74], [77, 59]]),
  ]),
  'round-drain': water('Round floor drain', 10, 10, 'metal', 'round shower drain waste grate ralo redondo', [
    ellipse(50, 50, 46, 46, 'body'), ellipse(50, 50, 36, 36), ...slats([32, 44, 56, 68], 23, 77),
  ]),
  'square-drain': water('Square floor drain', 12, 12, 'metal', 'square shower drain floor waste grate ralo quadrado', [
    inset(4), rect(13, 13, 74, 74, 2, 'light'), ...perforations([29, 50, 71]),
  ]),
  'linear-drain': water('Linear shower drain', 75, 7, 'metal', 'channel trench slot floor waste ralo linear', [
    inset(2), rect(8, 23, 84, 54, 1, 'light'), ...ribbing([14, 22, 30, 38, 46, 54, 62, 70, 78, 86], 28, 72),
  ]),
  'tile-in-drain': water('Tile-in drain', 12, 12, 'metal', 'concealed insert invisible drain ralo oculto', [
    inset(2), rect(14, 14, 72, 72, 0, 'light'), rect(23, 23, 54, 54, 0, 'body'),
  ]),
  'drain-cleanout': water('Drain cleanout', 15, 15, 'metal', 'soil pipe rodding point inspection plug caixa inspecao', [
    ellipse(50, 50, 45, 45, 'body'), rect(29, 29, 42, 42, 4, 'light'), line(36, 63, 64, 37),
  ]),
  'p-trap': water('P-trap and waste connection', 24, 24, 'metal', 'siphon sink trap plumbing sifao', [
    path([[14, 12], [14, 66], [23, 86], [46, 89], [65, 77], [65, 43], [88, 43]]),
    path([[29, 12], [29, 63], [35, 72], [47, 72], [50, 62], [50, 28], [88, 28]]),
    line(10, 12, 33, 12), line(88, 24, 88, 47),
  ]),
  'shutoff-valve': water('Water shutoff valve', 10, 10, 'metal', 'isolator isolation stop valve registro agua', [
    line(2, 50, 98, 50), polygon([[21, 20], [79, 80], [79, 20], [21, 80]]), line(50, 50, 50, 15), handle(50, 15),
  ]),
  'water-points': water('Hot and cold water points', 15, 6, 'metal', 'water supply rough-in hot cold plumbing pontos agua quente fria', [
    ellipse(23, 50, 14, 30, 'body'), ellipse(77, 50, 14, 30, 'body'), ...cross(23, 50, 7), line(70, 50, 84, 50),
  ]),

  'floor-toilet': sanitary('Floor-mounted toilet', 40, 68, 'white', 'wc toilet close coupled vaso sanitario', bowl()),
  'wall-toilet': sanitary('Wall-hung toilet', 37, 52, 'white', 'wall mounted toilet cantilever wc vaso suspenso', bowl(true)),
  'accessible-toilet': sanitary('Elongated accessible toilet', 45, 77, 'white', 'comfort height ADA elongated wc vaso acessivel', [
    ...bowl(), polygon([[16, 28], [26, 29], [26, 73], [18, 73]]),
    polygon([[84, 28], [74, 29], [74, 73], [82, 73]]),
  ]),
  'bidet': sanitary('Bidet', 38, 57, 'white', 'floor bidet washlet bide', [
    rect(15, 4, 70, 28, 8), ellipse(50, 54, 34, 43, 'body'), ellipse(50, 59, 25, 29), line(50, 16, 50, 41), dot(50, 60, 2),
  ]),
  'urinal': sanitary('Urinal', 38, 34, 'white', 'public restroom urinal mictorio', [
    rect(13, 3, 74, 25, 5), ellipse(50, 56, 33, 39, 'body'), ellipse(50, 59, 21, 22), dot(50, 61),
  ]),
  'squat-pan': sanitary('Squat toilet pan', 48, 60, 'white', 'squat toilet floor pan squatting wc', [
    inset(11), ellipse(50, 49, 21, 35), dot(50, 73), rect(8, 26, 13, 46, 3), rect(79, 26, 13, 46, 3),
  ]),
  'toilet-cistern': sanitary('Concealed toilet cistern', 50, 16, 'metal', 'carrier in-wall toilet tank cisterna embutida', [
    inset(3), rect(15, 22, 70, 56, 3, 'light'), ...cross(50, 50, 12),
  ]),
  'flush-plate': sanitary('Dual-flush plate', 25, 4, 'metal', 'toilet flush button placa descarga', [
    inset(4), ellipse(32, 50, 13, 25), ellipse(68, 50, 19, 30),
  ]),
  'wall-basin': sanitary('Wall-mounted basin', 54, 43, 'white', 'wall hung sink lavatorio suspenso', basin(true)),
  'vessel-basin': sanitary('Vessel basin', 42, 42, 'white', 'bowl countertop above counter round sink cuba apoio', [
    ellipse(50, 50, 46, 46, 'body'), ellipse(50, 50, 38, 38), dot(50, 50),
  ]),
  'undermount-basin': sanitary('Undermount basin', 48, 35, 'white', 'countertop sink undermounted inset drop-in cuba embutir', [
    rect(4, 5, 92, 90, 12, 'none'), rect(14, 16, 72, 68, 17, 'light'), dot(50, 50),
  ]),
  'pedestal-basin': sanitary('Pedestal basin', 53, 45, 'white', 'pedestal sink lavatorio coluna', [
    rect(35, 63, 30, 33, 6, 'none'), rect(5, 3, 90, 82, 16), ellipse(50, 48, 33, 23), dot(50, 50), line(50, 14, 50, 30),
  ]),
  'corner-basin': sanitary('Corner hand basin', 42, 42, 'white', 'triangular corner sink lavatorio canto', [
    polygon([[3, 3], [97, 3], [97, 34], [79, 62], [54, 82], [30, 97], [3, 97]]), ellipse(44, 44, 26, 24), dot(46, 47),
  ]),
  'trough-basin': sanitary('Double trough basin', 130, 45, 'white', 'communal multi-user sinks wash trough pia dupla', [
    inset(3), rect(9, 22, 82, 65, 6, 'light'), ...[27, 73].flatMap(x => [line(x, 9, x, 29), dot(x, 57)]),
  ]),

  'countertop': storage('Countertop', 100, 50, 'wood', 'counter bench slab bancada', [inset(1), line(5, 88, 95, 88)]),
  'tall-cabinet': storage('Tall linen cabinet', 40, 36, 'wood', 'tallboy linen cupboard tower armario alto', cabinet(2)),
  'wall-cabinet': storage('Wall cabinet', 65, 23, 'wood', 'hanging cabinet cupboard armario suspenso', [
    inset(1), line(50, 8, 50, 91), line(41, 41, 41, 65), line(59, 41, 59, 65), line(5, 86, 95, 86, true),
  ]),
  'drawer-unit': storage('Drawer unit', 45, 44, 'wood', 'drawers dresser gaveteiro', cabinet(3)),
  'open-shelf': storage('Open shelving unit', 55, 30, 'wood', 'rack floating shelves prateleira estante', [
    inset(1), rect(12, 13, 34, 31, 3, 'light'), rect(12, 54, 34, 31, 3, 'light'), rect(57, 13, 30, 72, 3, 'light'),
  ]),
  'corner-shelf': storage('Corner shelf', 27, 27, 'wood', 'triangular shelf prateleira canto', [
    polygon([[4, 4], [96, 4], [90, 35], [75, 62], [62, 75], [35, 90], [4, 96]]),
    line(24, 18, 24, 78), line(43, 18, 43, 66), line(62, 18, 62, 51),
  ]),
  'medicine-cabinet': storage('Mirrored medicine cabinet', 60, 15, 'glass', 'mirror cabinet shaving cabinet armario espelho', [
    inset(2), line(7, 22, 93, 22), line(50, 8, 50, 86), line(17, 78, 35, 33), line(67, 78, 85, 33),
  ]),
  'mirror': storage('Wall mirror', 65, 3, 'glass', 'vanity mirror espelho mirrored panel', [
    inset(2), line(6, 73, 94, 73), ...[20, 45, 70].map(x => line(x, 63, x + 10, 32)),
  ]),
  'towel-rail': storage('Towel bar', 65, 9, 'metal', 'single towel rail toalheiro barra', [
    line(8, 65, 92, 65), ellipse(8, 35, 5, 15, 'body'), ellipse(92, 35, 5, 15, 'body'), line(8, 35, 8, 65), line(92, 35, 92, 65),
  ]),
  'towel-ring': storage('Towel ring', 20, 9, 'metal', 'hand towel holder towel ring argola toalheiro', [
    ellipse(50, 57, 44, 32, 'body'), ellipse(50, 57, 36, 24, 'none'), rect(43, 6, 14, 30, 4),
  ]),
  'robe-hook': storage('Robe hook', 6, 7, 'metal', 'towel hook wall peg cabide gancho', [
    ellipse(48, 29, 31, 18, 'body'), path([[48, 29], [48, 79], [66, 91], [82, 73]]), dot(81, 73, 4),
  ]),
  'toilet-paper-holder': storage('Toilet paper holder', 18, 12, 'white', 'toilet roll holder suporte papel higienico', [
    rect(15, 7, 70, 17, 4), rect(10, 28, 80, 61, 8), ellipse(78, 57, 12, 26), ellipse(78, 57, 5, 12, 'none'),
  ]),
  'toilet-brush': storage('Toilet brush and holder', 12, 12, 'white', 'toilet brush caddy escova sanitaria', [
    ellipse(50, 55, 39, 36, 'body'), ellipse(50, 55, 27, 25), line(50, 55, 78, 8), dot(50, 55, 5),
  ]),
  'soap-dish': storage('Soap dish', 16, 12, 'white', 'soap tray saboneteira', [
    rect(4, 10, 92, 80, 18), rect(24, 25, 52, 50, 17, 'light'), ...slats([23, 38, 53, 68, 82], 10, 20),
  ]),
  'soap-dispenser': storage('Soap dispenser', 9, 11, 'white', 'lotion pump gel dispenser sabonete liquido', [
    inset(15), ellipse(50, 53, 26, 26), line(50, 53, 82, 27), dot(50, 53, 4),
  ]),
  'toothbrush-holder': storage('Toothbrush cup', 10, 10, 'white', 'tumbler toothbrush holder porta escovas', [
    ellipse(50, 50, 43, 43, 'body'), ellipse(50, 50, 32, 32), ...[35, 50, 65].map((x, i) => line(x, 70, x + 4, 25 + i * 8)),
  ]),
  'toiletry-caddy': storage('Shower caddy', 29, 15, 'metal', 'shower basket toiletry organizer suporte shampoo', [
    inset(7), ...ribbing([20, 36, 52, 68, 84]), line(5, 70, 95, 70),
  ]),
  'waste-bin': storage('Waste bin', 24, 24, 'metal', 'trash can pedal bin lixeira', [
    ellipse(50, 46, 40, 40, 'body'), ellipse(50, 46, 31, 31), rect(41, 85, 18, 12, 4), line(42, 46, 58, 46),
  ]),
  'laundry-hamper': storage('Laundry hamper', 43, 36, 'wood', 'laundry basket dirty clothes cesto roupas', [
    inset(12), rect(15, 14, 70, 72, 12, 'light'), ...ribbing([31, 43, 55, 67], 23, 77), handle(50, 7),
  ]),
  'bath-mat': storage('Bath mat', 75, 45, 'fabric', 'rug anti-slip mat tapete banheiro', [
    inset(12), rect(13, 17, 74, 66, 8, 'none'), ...slats([29, 42, 55, 68], 24, 76),
  ]),
  'bathroom-scale': storage('Bathroom scale', 32, 32, 'white', 'body weight scale balanca', [
    inset(11), rect(32, 13, 36, 21, 4, 'light'), rect(16, 45, 25, 40, 7, 'none'), rect(59, 45, 25, 40, 7, 'none'),
  ]),
  'stool': storage('Bathroom stool', 34, 34, 'wood', 'small seat step stool banquinho', [
    ellipse(50, 50, 46, 46, 'body'), ellipse(50, 50, 34, 34), ...[35, 65].flatMap(x => [dot(x, 34, 3.5), dot(x, 66, 3.5)]),
  ]),
  'planter': storage('Plant pot', 30, 30, 'fabric', 'plant planter vase vaso plantas decor', [
    ellipse(50, 50, 46, 46, 'body'), ellipse(50, 50, 36, 36, 'none'),
    polygon([[50, 80], [28, 56], [37, 39], [50, 48], [60, 25], [72, 44], [66, 62]], 'light'), line(50, 77, 59, 43),
  ]),

  'straight-grab-bar': access('Straight grab bar', 60, 9, 'metal', 'accessible safety rail barra apoio', grabBar([[6, 65], [14, 39], [86, 39], [94, 65]])),
  'angled-grab-bar': access('L-shaped grab bar', 60, 45, 'metal', 'corner angled support safety rail barra apoio L', grabBar([[8, 84], [20, 72], [20, 21], [95, 21]])),
  'fold-up-grab-bar': access('Fold-up toilet support rail', 15, 75, 'metal', 'hinged flip up grab bar accessibility barra articulada', [
    rect(16, 3, 68, 12, 3), path([[36, 16], [36, 86], [50, 93], [65, 86], [65, 16]]), line(50, 18, 50, 81, true),
  ]),
  'folding-seat': access('Folding shower seat', 45, 40, 'wood', 'wall mounted accessible transfer bench assento articulado', [
    rect(6, 3, 88, 13, 2), rect(9, 19, 82, 77, 9), ...ribbing([29, 43, 57, 71], 24, 91),
  ]),
  'shower-chair': access('Shower chair', 46, 48, 'white', 'portable bathing chair mobility cadeira banho', [
    rect(10, 12, 80, 78, 12), rect(16, 5, 68, 16, 4), rect(4, 27, 11, 49, 4), rect(85, 27, 11, 49, 4), ...perforations([34, 50, 66]),
  ]),
  'turning-space': access('Wheelchair turning space', 150, 150, 'zone', 'turning circle maneuvering clearance accessible giro cadeira rodas', [
    ellipse(50, 50, 47, 47, 'none', true),
    line(15, 50, 85, 50, true), line(50, 15, 50, 85, true), ...cross(50, 50, 5),
  ]),
  'transfer-clearance': access('Transfer clearance', 90, 120, 'zone', 'clear floor space wheelchair access approach transferencia acessivel', [
    path([[3, 3], [97, 3], [97, 97], [3, 97]], 'none', true, true),
    line(50, 80, 50, 22), path([[37, 36], [50, 22], [63, 36]]),
  ]),
  'emergency-pull': access('Emergency pull cord', 12, 12, 'service', 'alarm call cord assist call accessible emergency', [
    ellipse(50, 50, 44, 44, 'body'), line(50, 15, 50, 58), ellipse(50, 67, 9, 13), line(35, 25, 65, 25),
  ]),

  'front-load-washer': laundry('Front-load washer', 60, 62, 'white', 'washing machine laundry lavadora frontal', [
    ...appliance(true), path([[28, 65], [39, 58], [50, 65], [61, 58], [72, 65]]),
  ]),
  'top-load-washer': laundry('Top-load washer', 62, 68, 'white', 'washing machine top loader lavadora superior', [
    ...appliance(false), path([[34, 56], [42, 49], [50, 56], [58, 49], [66, 56]]), handle(50, 77),
  ]),
  'dryer': laundry('Dryer', 60, 65, 'white', 'tumble dryer secadora', [
    ...appliance(true), ...[41, 50, 59].map(x => path([[x - 3, 76], [x + 3, 65], [x - 3, 55], [x + 3, 45]])),
  ]),
  'laundry-stack': laundry('Stacked washer and dryer', 64, 69, 'white', 'laundry tower washer dryer combo torre lavagem', [
    ...appliance(false), rect(23, 39, 24, 41, 4, 'none'), rect(53, 39, 24, 41, 4, 'none'), ellipse(34, 58, 7), ellipse(65, 58, 7),
  ]),
  'utility-sink': laundry('Utility sink', 55, 50, 'white', 'laundry trough deep mop sink tanque lavadouro', [
    inset(2), rect(14, 28, 72, 62, 7, 'light'), dot(50, 68, 4), line(50, 13, 50, 38), ...[25, 36, 64, 75].map(x => line(x, 16, x, 24)),
  ]),
  'drying-rack': laundry('Fold-out drying rack', 75, 45, 'metal', 'clothes airer laundry rack varal', [
    path([[4, 19], [96, 19], [96, 90], [4, 90]], 'none', true), ...slats([30, 43, 56, 69, 82], 5, 95),
    rect(10, 6, 9, 18, 0), rect(81, 6, 9, 18, 0),
  ]),

  'ceiling-light': service('Ceiling light', 25, 25, 'service', 'ceiling fixture flush light luminaria teto', ceiling()),
  'recessed-light': service('Recessed downlight', 9, 9, 'service', 'spotlight recessed spot lighting light ponto luz', [
    ellipse(50, 50, 44, 44, 'body'), ellipse(50, 50, 21, 21), line(33, 33, 67, 67), line(33, 67, 67, 33),
  ]),
  'vanity-light': service('Vanity light bar', 50, 8, 'service', 'mirror sconce wall light light bar arandela', [
    rect(4, 20, 92, 58, 6), ...[20, 40, 60, 80].map(x => ellipse(x, 49, 6, 21, 'light')),
  ]),
  'exhaust-fan': service('Exhaust fan', 24, 24, 'metal', 'extractor extractor fan ventilation exaustor', [
    inset(6), ellipse(50, 50, 36, 36, 'light'), dot(50, 50, 6),
    polygon([[50, 45], [51, 22], [64, 19], [71, 28], [67, 38]], 'body'),
    polygon([[54, 52], [77, 63], [74, 76], [63, 79], [56, 72]], 'body'),
    polygon([[46, 53], [30, 69], [21, 61], [21, 50], [30, 45]], 'body'),
  ]),
  'air-grille': service('Ventilation grille', 30, 18, 'metal', 'air vent duct grille ventilation grelha', [
    inset(3), rect(9, 11, 82, 78, 2, 'light'), ...slats([25, 37, 50, 63, 75], 13, 87),
  ]),
  'outlet': service('Electrical outlet', 12, 7, 'service', 'gfci socket receptacle power tomada', [
    inset(8), ...[28, 72].flatMap(x => [ellipse(x, 50, 17, 30, 'light'), line(x - 6, 37, x - 6, 49), line(x + 6, 37, x + 6, 49), dot(x, 61)]),
  ]),
  'switch': service('Light switch', 8, 5, 'service', 'electrical switch wall interruptor', [
    inset(8), rect(28, 18, 44, 65, 4, 'light'), line(29, 51, 71, 51),
  ]),
  'towel-warmer': service('Heated towel rail', 55, 14, 'metal', 'heated towel rack radiator toalheiro termico', [
    rect(5, 18, 90, 63, 7, 'none'), ...slats([28, 41, 54, 68], 12, 88), rect(10, 6, 9, 19, 0), rect(81, 6, 9, 19, 0),
  ]),
  'radiator': service('Panel radiator', 70, 14, 'white', 'bathroom heater panel aquecedor radiador', [
    inset(3), ...ribbing([14, 26, 38, 50, 62, 74, 86], 20, 80), dot(91, 52, 3.5),
  ]),
  'water-heater': service('Water heater', 46, 46, 'service', 'hot water cylinder tank boiler aquecedor boiler', [
    ellipse(50, 50, 44, 44, 'body'), ellipse(50, 50, 32, 32, 'light'), dot(42, 50), dot(58, 50),
  ]),
  'floor-heat': service('Radiant floor heating zone', 95, 125, 'zone', 'underfloor heating mat electric hydronic piso aquecido', [
    path([[3, 3], [97, 3], [97, 97], [3, 97]], 'none', true, true),
    path([[16, 87], [16, 15], [33, 15], [33, 85], [50, 85], [50, 15], [67, 15], [67, 85], [84, 85], [84, 15]]),
  ]),
  'access-panel': service('Service access panel', 35, 35, 'metal', 'inspection hatch plumbing access tampa inspeção', [
    inset(1), rect(14, 14, 72, 72, 2, 'light'), line(25, 50, 38, 50), line(75, 25, 75, 75, true),
  ]),
  'leak-sensor': service('Water leak sensor', 8, 8, 'service', 'flood detector sensor vazamento', [
    ellipse(50, 50, 44, 44, 'body'), polygon([[50, 22], [68, 56], [62, 70], [50, 76], [38, 70], [32, 56]], 'light'),
  ]),
  'hand-dryer': service('Wall hand dryer', 28, 16, 'metal', 'public restroom dryer secador de maos', [
    inset(10), line(16, 32, 84, 32), ...slats([52, 61, 70], 26, 74),
  ]),
} satisfies Record<string, FixtureDefinition>

export type FixtureId = keyof typeof fixtures
export const fixtureIds = Object.keys(fixtures) as FixtureId[]
export const validFixtureId = (id: unknown): id is FixtureId =>
  typeof id === 'string' && Object.hasOwn(fixtures, id)
