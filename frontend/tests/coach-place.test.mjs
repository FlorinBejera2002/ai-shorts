import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

async function loadTypeScriptModule(relativePath) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(relativePath, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const {
  brightestColumnShare,
  choosePlace,
  columnAngle,
  directorReach,
  halfToNumber,
  keyLightAngle,
  OUTDOOR_SKY_RADIUS_M,
  placeExposure,
  placeMood,
  placeProjection,
  placeTurn,
  pictureGain,
  pictureTint,
  shadowElevation,
  LOWEST_SHADOW_SUN_DEG,
  captureOffset,
  photoFloorHeight,
  seatedViewDistance,
  seatedViewHeight,
  SEATED_HIP_HEIGHT_M,
  mayHavePhoto,
  photoHasSun,
  photoTurn,
  recordedSunElevation,
  sunDirection,
  placeFiles,
  recordedSunAngle
} = await loadTypeScriptModule('../src/lib/coach-place.ts')
const catalog = JSON.parse(readFileSync(new URL('../public/coach/places/places.json', import.meta.url), 'utf8'))

const choice = (overrides) => ({ kind: 'outdoor', indoor: false, timeOfDay: 'day', sky: 'clear', place: 'park', ...overrides })
const pick = (overrides) => choosePlace(catalog, choice(overrides))?.id ?? null

test('a park in daylight takes its clear or overcast photo by the sky', () => {
  assert.equal(pick({ sky: 'clear' }), 'charolettenbrunn_park')
  assert.equal(pick({ sky: 'partly_cloudy' }), 'charolettenbrunn_park')
  assert.equal(pick({ sky: 'overcast' }), 'greenwich_park_03')
  assert.equal(pick({ sky: 'fog' }), 'greenwich_park_03')
  assert.equal(pick({ sky: 'rain' }), 'greenwich_park_03')
})

test('golden light in a park takes the evening photo, and clear light never takes an overcast one', () => {
  assert.equal(pick({ timeOfDay: 'golden_evening', sky: 'clear' }), 'sunny_vondelpark')
  assert.equal(pick({ timeOfDay: 'golden_morning', sky: 'partly_cloudy' }), 'sunny_vondelpark')
  assert.equal(pick({ timeOfDay: 'golden_evening', sky: 'overcast' }), null)
})

test('a street takes its old town photo by day, its sunset, twilight, overcast or night photo, and snow at night', () => {
  const street = (overrides) => pick({ place: 'street', kind: 'outdoor', ...overrides })
  assert.equal(street({ sky: 'partly_cloudy' }), 'piazza_bologni')
  assert.equal(street({ sky: 'overcast' }), 'cobblestone_parish_road')
  assert.equal(street({ timeOfDay: 'golden_morning', sky: 'clear' }), 'palermo_square')
  assert.equal(street({ timeOfDay: 'blue_hour', sky: 'clear' }), 'twilight_sunset')
  assert.equal(street({ kind: 'night_street', timeOfDay: 'night', sky: 'clear' }), 'hansaplatz')
  assert.equal(street({ kind: 'night_street', timeOfDay: 'night', sky: 'overcast' }), null)
  assert.equal(street({ kind: 'night_street', timeOfDay: 'night', sky: 'snow' }), 'blaubeuren_church_square')
  assert.equal(street({ sky: 'snow' }), null, 'no snowy street by day')
})

test('interiors take their room photo at any indoor or daytime setting', () => {
  assert.equal(pick({ place: 'home', kind: 'room', indoor: true, timeOfDay: 'indoor', sky: null }), 'lythwood_room')
  assert.equal(pick({ place: 'office', kind: 'room', indoor: true, timeOfDay: 'indoor', sky: null }), 'poly_haven_studio')
  assert.equal(pick({ place: 'shop_interior', kind: 'public_interior', indoor: true, timeOfDay: 'day', sky: null }), 'comfy_cafe')
  assert.equal(pick({ place: 'event_venue', kind: 'outdoor', indoor: true, timeOfDay: 'indoor', sky: null }), 'ballroom')
  assert.equal(pick({ place: 'home', kind: 'room', indoor: true, timeOfDay: 'night', sky: null }), null)
})

test('a parked car shows its interior photo from inside, with the seat it was taken from under the presenter', () => {
  const car = choosePlace(catalog, choice({ place: 'car_parked', kind: 'car_parked', sky: 'rain' }))
  assert.equal(car?.id, 'yaris_interior_garage')
  assert.equal(car.seat_height_m !== undefined, true, 'the photo shows the seat the person sits on')
  assert.equal(photoFloorHeight(car), SEATED_HIP_HEIGHT_M - car.seat_height_m, 'the hips meet the cushion')
  assert.equal(pick({ place: 'car_parked', kind: 'car_parked', timeOfDay: 'night' }), null)
  const park = catalog.find((place) => place.id === 'charolettenbrunn_park')
  assert.equal(photoFloorHeight(park), 0, 'a photo without a seat stands on the studio floor')
  assert.equal(seatedViewDistance(car), car.seat_m, 'the director stands at the capture point, the seat in front of it')
  assert.equal(seatedViewHeight(car), photoFloorHeight(car) + car.ground_height_m, 'the eye is at the height the photo was taken from')
  assert.equal(seatedViewDistance(park), null, 'a photo without a seat keeps the director free')
})

test('a mountain has its daylight photo, warmed at a golden time; a snowy park shows only under snow', () => {
  assert.equal(pick({ place: 'mountain', sky: 'partly_cloudy' }), 'immenstadter_horn')
  assert.equal(pick({ place: 'mountain', timeOfDay: 'golden_evening', sky: 'clear' }), 'immenstadter_horn')
  assert.equal(pick({ place: 'mountain', timeOfDay: 'night', sky: 'clear' }), null)
  assert.equal(pick({ place: 'mountain', sky: 'snow' }), null)
  assert.equal(pick({ place: 'park', sky: 'snow' }), 'snowy_park_01')
  assert.equal(pick({ place: 'park', timeOfDay: 'night', sky: 'clear' }), 'blaubeuren_night')
})

test('a beach and public transport have their own photos', () => {
  assert.equal(pick({ place: 'beach', sky: 'clear' }), 'spiaggia_di_mondello')
  assert.equal(pick({ place: 'beach', sky: 'overcast' }), 'fish_hoek_beach')
  assert.equal(pick({ place: 'beach', timeOfDay: 'golden_evening', sky: 'clear' }), 'umhlanga_sunrise')
  assert.equal(pick({ place: 'public_transport', kind: 'public_interior', indoor: true, timeOfDay: 'day', sky: null }), 'metro_noord')
})

test('places without a photo, the studio and scenes without a plan keep the procedural set', () => {
  for (const place of ['studio']) {
    assert.equal(pick({ place, kind: 'outdoor' }), null, place)
  }
  assert.equal(pick({ kind: 'studio', place: 'park' }), null)
  assert.equal(pick({ place: null }), null)
})

test('a rooftop takes its own photos, and the street ones where it has none', () => {
  assert.equal(pick({ place: 'rooftop', sky: 'clear' }), 'homecoming_center_rooftop')
  assert.equal(pick({ place: 'rooftop', sky: 'overcast' }), 'hotel_rooftop_balcony')
  assert.equal(pick({ place: 'rooftop', timeOfDay: 'golden_evening', sky: 'clear' }), 'sunset_jhbcentral')
  assert.equal(pick({ place: 'rooftop', timeOfDay: 'blue_hour', sky: 'clear' }), 'rooftop_night')
  assert.equal(pick({ place: 'rooftop', timeOfDay: 'night', sky: 'overcast' }), null)
  assert.equal(pick({ place: 'rooftop', timeOfDay: 'golden_evening', sky: 'overcast' }), null)
})

test('blue hour takes its own photo, else an evening one, dimmed and cooled, and the sun leaves the person', () => {
  const twilight = catalog.find((place) => place.id === 'twilight_sunset')
  assert.equal(placeMood(twilight, 'blue_hour').tint, '#ffffff', 'a twilight photo keeps its colours')
  assert.equal(pick({ timeOfDay: 'blue_hour', sky: 'clear' }), 'sunny_vondelpark')
  assert.equal(pick({ timeOfDay: 'blue_hour', sky: 'overcast' }), 'greenwich_park_03')
  const evening = catalog.find((place) => place.id === 'sunny_vondelpark')
  const mood = placeMood(evening, 'blue_hour')
  assert.equal(mood.sunlit, false)
  assert.ok(mood.exposureScale < 1 && mood.environmentScale < 1 && mood.keyScale < 1)
  assert.notEqual(mood.tint, '#ffffff')
  assert.ok(mood.extraFill > 0, 'the face still reads')
  const plain = placeMood(evening, 'golden_evening')
  assert.deepEqual([plain.tint, plain.exposureScale, plain.sunlit, plain.extraFill], ['#ffffff', 1, true, 0])
  assert.ok(plain.rim && plain.rim.intensity > 0, 'a golden photo outlines the person from behind')
  assert.equal(placeMood(evening, 'day').rim, null)
  const night = catalog.find((place) => place.id === 'hansaplatz')
  assert.equal(placeMood(night, 'blue_hour').sunlit, true, 'a night photo is already dark')
})

test('the night street fills the face from the camera side', () => {
  const night = catalog.find((place) => place.id === 'hansaplatz')
  assert.ok(night.fill_intensity > 0)
})

test('the first matching photo of the catalogue wins', () => {
  const first = { ...catalog[0], id: 'first' }
  const second = { ...catalog[0], id: 'second' }
  assert.equal(choosePlace([first, second], choice({ place: 'street' }))?.id, 'first')
})

test('only scenes with a photographed place and a time of light may load the catalogue', () => {
  assert.equal(mayHavePhoto(choice({})), true)
  assert.equal(mayHavePhoto(choice({ kind: 'studio' })), false)
  assert.equal(mayHavePhoto(choice({ place: null })), false)
  assert.equal(mayHavePhoto(choice({ place: 'beach' })), true)
  assert.equal(mayHavePhoto(choice({ place: 'studio' })), false)
  assert.equal(mayHavePhoto(choice({ timeOfDay: 'blue_hour' })), true)
})

test('only a daylight or golden photo has a sun to light the scene from', () => {
  const photo = (id) => catalog.find((place) => place.id === id)
  assert.equal(photoHasSun(photo('charolettenbrunn_park')), true)
  assert.equal(photoHasSun(photo('buikslotermeerplein')), true)
  assert.equal(photoHasSun(photo('greenwich_park_03')), false)
  assert.equal(photoHasSun(photo('lythwood_room')), false)
  assert.equal(photoHasSun(photo('hansaplatz')), false)
  assert.equal(photoHasSun(photo('comfy_cafe')), false)
})

test('a recorded sun height is read in radians, and a sun direction keeps its bearing', () => {
  const park = catalog.find((place) => place.id === 'charolettenbrunn_park')
  assert.equal(recordedSunElevation(park), (74.4 * Math.PI) / 180)
  assert.equal(recordedSunElevation(catalog.find((place) => place.id === 'buikslotermeerplein')), null)
  const up = sunDirection(0, Math.PI / 2)
  assert.ok(Math.abs(up.y - 1) < 1e-9 && Math.abs(up.x) < 1e-9 && Math.abs(up.z) < 1e-9)
  const level = sunDirection(Math.PI / 2, 0)
  assert.ok(Math.abs(level.z - 1) < 1e-9 && Math.abs(level.y) < 1e-9)
})

test('a desktop draws the 4k picture and a compact screen the 2k one, both lit by the same HDR', () => {
  const park = catalog.find((place) => place.id === 'charolettenbrunn_park')
  assert.equal(placeFiles(park, false).resolution, '4k')
  assert.equal(placeFiles(park, true).picture, park.files.picture['2k'])
  assert.equal(placeFiles(park, true).light, placeFiles(park, false).light)
})

test('every place lists its light and both pictures, and the files exist', () => {
  for (const place of catalog) {
    for (const url of [place.files.light, place.files.picture['4k'], place.files.picture['2k']]) {
      assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), url)
    }
  }
})

test('the recorded sun of a photo sits at the column its azimuth names', () => {
  const park = catalog.find((place) => place.id === 'charolettenbrunn_park')
  const estimated = catalog.find((place) => place.id === 'buikslotermeerplein')
  assert.equal(recordedSunAngle(estimated), null)
  assert.ok(Math.abs(recordedSunAngle(park) - columnAngle(215.7 / 360)) < 1e-9)
  assert.ok(Math.abs(columnAngle(0.5)) < 1e-12)
  assert.ok(Math.abs(columnAngle(0.75) - Math.PI / 2) < 1e-12)
})

test('turning the photo by photoTurn moves its sun onto the target bearing', () => {
  const photoAngle = columnAngle(0.2)
  const target = Math.PI / 3
  const turn = photoTurn(photoAngle, target)
  // A turn about +y maps (x, z) to (x cos t + z sin t, -x sin t + z cos t), which is an angle minus the turn.
  const sunAfterTurn = photoAngle - turn
  assert.ok(Math.abs(sunAfterTurn - target) < 1e-12)
  const direction = [Math.cos(photoAngle), Math.sin(photoAngle)]
  const rotated = [
    direction[0] * Math.cos(turn) + direction[1] * Math.sin(turn),
    -direction[0] * Math.sin(turn) + direction[1] * Math.cos(turn)
  ]
  assert.ok(Math.abs(Math.atan2(rotated[1], rotated[0]) - target) < 1e-12)
})

test('half floats decode to their numbers', () => {
  assert.equal(halfToNumber(0x3c00), 1)
  assert.equal(halfToNumber(0xc000), -2)
  assert.equal(halfToNumber(0x0000), 0)
  assert.equal(halfToNumber(0x7c00), Number.POSITIVE_INFINITY)
  assert.equal(halfToNumber(0x0001), 2 ** -24)
})

test('the brightest sample gives the column of the sun in a half-float equirect', () => {
  const width = 64
  const height = 32
  const pixels = new Uint16Array(width * height * 4)
  const one = 0x3c00
  const dim = 0x2e66
  for (let i = 0; i < width * height; i++) pixels.set([dim, dim, dim, one], i * 4)
  const sunColumn = 48
  const sunRow = 10
  pixels.set([0x5b00, 0x5b00, 0x5b00, one], (sunRow * width + sunColumn) * 4)
  assert.equal(brightestColumnShare(pixels, width, height, 1), (sunColumn + 0.5) / width)
})

const placeById = (id) => catalog.find((place) => place.id === id)

test('interiors are projected at about the size of their room, outdoor photos far away', () => {
  assert.equal(placeProjection(placeById('charolettenbrunn_park')).radius, OUTDOOR_SKY_RADIUS_M)
  for (const id of ['lythwood_room', 'poly_haven_studio', 'comfy_cafe']) {
    const { radius, groundHeight } = placeProjection(placeById(id))
    assert.ok(radius >= 3 && radius <= 8, id)
    // The ground-projected skybox needs its walls beyond one and a half capture heights.
    assert.ok(radius > 1.5 * groundHeight, id)
  }
  assert.ok(placeProjection(placeById('ballroom')).radius > placeProjection(placeById('comfy_cafe')).radius)
  const bare = { ...placeById('lythwood_room'), sky_radius_m: undefined }
  assert.equal(placeProjection(bare).radius, OUTDOOR_SKY_RADIUS_M)
})

test('the director stays inside the photo, nearer the capture point than its walls', () => {
  const room = placeById('lythwood_room')
  assert.ok(directorReach(room) < placeProjection(room).radius)
  assert.ok(directorReach(room) > 2.5)
  assert.ok(directorReach(placeById('hansaplatz')) > 30)
})

test('exposure and soft light default to 1, and the night street lights people less than daylight', () => {
  assert.deepEqual(placeExposure({ ...placeById('hansaplatz'), exposure: undefined, environment_intensity: undefined }), {
    exposure: 1,
    environment: 1
  })
  for (const place of catalog) {
    const { exposure, environment } = placeExposure(place)
    assert.ok(exposure > 0 && environment > 0, place.id)
  }
  assert.ok(placeExposure(placeById('hansaplatz')).environment < placeExposure(placeById('buikslotermeerplein')).environment)
  assert.ok(placeById('hansaplatz').key_light.intensity < placeById('buikslotermeerplein').key_light.intensity)
})

test('a lamp or window light sits at its recorded column, or at the brightest one', () => {
  const brightest = 1.25
  const night = placeById('hansaplatz')
  assert.equal(keyLightAngle({ ...night, key_light: undefined }, brightest), null)
  assert.equal(keyLightAngle({ ...night, key_light: { ...night.key_light, azimuth_deg: undefined } }, brightest), brightest)
  const recorded = { ...night, key_light: { ...night.key_light, azimuth_deg: 270 } }
  assert.ok(Math.abs(keyLightAngle(recorded, brightest) - Math.PI / 2) < 1e-12)
})

test('a golden time without a golden photo warms a sunny daylight one and lowers its sun', () => {
  const street = catalog.find((place) => place.id === 'buikslotermeerplein')
  const mood = placeMood(street, 'golden_evening')
  assert.equal(mood.sunlit, true)
  assert.notEqual(mood.tint, '#ffffff')
  assert.ok(mood.sunElevationDeg !== null && mood.sunElevationDeg < 25)
  assert.equal(placeMood(street, 'day').sunElevationDeg, null)
  assert.equal(placeMood(catalog.find((place) => place.id === 'sunny_vondelpark'), 'golden_evening').sunElevationDeg, null)
  assert.equal(pick({ timeOfDay: 'golden_evening', sky: 'overcast' }), null, 'an overcast photo is never warmed')
})

test('a photo keeps its clearest view behind the person, turning at most its arc towards the sun', () => {
  const base = { ...catalog[0], view_deg: 180, view_arc_deg: 30 }
  const look = 1
  const clear = photoTurn(columnAngle(0.5), look)
  assert.ok(Math.abs(placeTurn(base, null, look) - clear) < 1e-9)
  const near = clear + (10 * Math.PI) / 180
  assert.ok(Math.abs(placeTurn(base, near, look) - near) < 1e-9, 'a sun within the arc is followed')
  const far = clear + (120 * Math.PI) / 180
  assert.ok(Math.abs(placeTurn(base, far, look) - (clear + Math.PI / 6)) < 1e-9, 'a sun beyond it is followed only to its edge')
  const withoutView = { ...catalog[0], view_deg: undefined }
  assert.equal(placeTurn(withoutView, 0.7, look), 0.7)
  assert.equal(placeTurn(withoutView, null, look), 0)
})

test('a person stands away from a cluttered capture point, and the offset turns with the photo', () => {
  const plain = { ...catalog[0], stand_m: undefined, stand_deg: undefined }
  assert.deepEqual(captureOffset(plain, 1), { x: 0, z: 0 })
  const place = { ...catalog[0], stand_m: 4, stand_deg: 270 }
  // Column 270 lies at angle pi/2 (+z): the capture point is 4 m towards -z from the person.
  const still = captureOffset(place, 0)
  assert.ok(Math.abs(still.x) < 1e-9 && Math.abs(still.z + 4) < 1e-9)
  const turned = captureOffset(place, Math.PI / 2)
  assert.ok(Math.abs(turned.x + 4) < 1e-9 && Math.abs(turned.z) < 1e-9)
  for (const entry of catalog.filter((item) => item.stand_m !== undefined)) {
    assert.ok(entry.stand_deg !== undefined && entry.sky_radius_m === undefined, `${entry.id} stands away outdoors only`)
  }
})

test("the director's view faces the photo's director column, with the same pull towards the sun", () => {
  const base = { ...catalog[0], view_deg: 180, director_deg: 90, view_arc_deg: 30 }
  const look = 1
  const director = photoTurn(columnAngle(0.25), look)
  assert.ok(Math.abs(placeTurn(base, null, look, true) - director) < 1e-9)
  assert.ok(Math.abs(placeTurn(base, null, look) - photoTurn(columnAngle(0.5), look)) < 1e-9, 'the camera keeps the clearest view')
  const far = director + (120 * Math.PI) / 180
  assert.ok(Math.abs(placeTurn(base, far, look, true) - (director + Math.PI / 6)) < 1e-9)
  const withoutDirector = { ...base, director_deg: undefined }
  assert.equal(placeTurn(withoutDirector, null, look, true), placeTurn(withoutDirector, null, look))
})

test('a small roof keeps the director close, and a night photo is dimmed as seen on screen', () => {
  const roof = { ...catalog[0], sky_radius_m: undefined, director_reach_m: 4 }
  assert.equal(directorReach(roof), 4)
  assert.equal(pictureGain({ ...catalog[0], picture_gain: undefined }), 1)
  assert.ok(Math.abs(pictureGain({ ...catalog[0], picture_gain: 0.5 }) - 0.5 ** 2.2) < 1e-9)
  for (const place of catalog.filter((entry) => entry.times.includes('night') && entry.set !== 'transport_station')) {
    assert.ok((place.picture_gain ?? 1) < 1, `${place.id} is dimmed so it reads as night`)
  }
})

test('a night photo whose lamps read as evening is cooled, and other photos keep their colour', () => {
  const byId = (id) => catalog.find((entry) => entry.id === id)
  assert.equal(pictureTint(byId('charolettenbrunn_park')), '#ffffff')
  const night = byId('blaubeuren_night')
  const [red, , blue] = [1, 3, 5].map((index) => Number.parseInt(pictureTint(night).slice(index, index + 2), 16))
  assert.ok(blue > red, 'a sodium-lit night is cooled')
  for (const entry of catalog.filter((place) => place.times.includes('night') && place.backdrop === undefined && place.sky_radius_m === undefined)) {
    assert.ok(pictureGain(entry) < 0.6, `${entry.id} is dimmed so it reads as night`)
  }
})

test('a low sun casts its shadow from no lower than the lowest shadow sun', () => {
  const lowest = (LOWEST_SHADOW_SUN_DEG * Math.PI) / 180
  assert.equal(shadowElevation(0.05), lowest)
  assert.equal(shadowElevation(1.2), 1.2)
})

test('the crowd keeps to the open ground of a place that ends close by', () => {
  for (const entry of catalog.filter((place) => place.crowd_reach_m !== undefined)) {
    assert.ok(entry.crowd_reach_m >= 3 && entry.crowd_reach_m <= 8, `${entry.id} leaves the crowd room beyond the presenter's clearance`)
  }
})
