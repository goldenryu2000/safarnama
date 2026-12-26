// An example trip, so that a new person can see what a safarnama looks like. It is never saved in anyone's journal.
import { buildTrips } from './trips.js';
export const SAMPLE_ID = 'trip-sample';
const C = 'https://commons.wikimedia.org/wiki/File:', SA = 'CC BY-SA 4.0';
/** photo id: [photographer, licence, page] */
export const CREDITS = {
  'sample-bridge': ['SaurabhSetia', SA, `${C}Jibhi_Bridge.jpg`], 'sample-houses': ['Tanvi.sharmaaa', SA, `${C}Traditional_Houses_on_Jibhi_Hill.jpg`],
  'sample-waterfall': ['Rohan Pinto', SA, `${C}Jibhi_Waterfall,_Jibhi,_Himachal_Pradesh.jpg`], 'sample-khanag': ['Ayis.ha200*21', 'CC0', `${C}The_beauty_of_khanag_jalori_pass.jpg`],
  'sample-range': ['Prabhmeet Singh', SA, `${C}Himalayan_range_from_Jalori_Pass.jpg`], 'sample-raghupur': ['Gannu03', SA, `${C}Raghupur_Fort_in_Himachal_Pradesh_01.jpg`],
  'sample-mountains': ['Pbhuker007', SA, `${C}Great_Himalayan_National_Park_Mountain_View.jpg`], 'sample-kathkuni': ['Banchida', SA, `${C}Kath-_Kuni_House.jpg`],
};
const stop = (n, place, lat, lng, date, title, photos, parts, tips = '') => ({ id: `sample-stop-${n}`, trip: SAMPLE_ID, place, state: 'Himachal Pradesh', lat, lng, date, title, created: n, tips,
  photos: photos.map((p) => `sample-${p}`), parts: parts.map((p) => (Array.isArray(p) ? { photos: p.map((x) => `sample-${x}`) } : { text: p })), story: parts.filter((p) => typeof p === 'string').join('\n\n') });
export const SAMPLE_STOPS = [
  stop(1, 'Jibhi', 31.5924, 77.3535, '2025-03-10', 'A village beside a stream', ['bridge', 'waterfall', 'houses'], [
    'The bus dropped us at the edge of the village and drove off. After nine hours of engine noise, all we could hear was water.', ['waterfall'],
    'The waterfall is a short walk through the deodars. Someone had built little wooden bridges over the stream, and we crossed every one of them, some of them twice.', ['houses'],
    'In the evening the houses on the hill lit up one by one.'], 'Carry a warm jacket even in March. The sun leaves the valley early.'),
  stop(2, 'Jalori Pass', 31.5367, 77.3711, '2025-03-11', 'Snow at the top of the road', ['range', 'khanag'], [
    'The road climbs without a break, and the last bends still had snow on both sides. At the top there is a small temple, a few tea stalls and more mountains than we could count.', ['khanag'],
    'On the way down the clouds were below us.'], 'The pass closes when it snows. Ask in Jibhi before you start.'),
  stop(3, 'Raghupur Fort', 31.5497, 77.3452, '2025-03-11', 'The fort above the trees', ['raghupur'], [
    'We walked for about an hour from the pass, first through oak forest and then over open snow. Little is left of the fort, but this small stone temple still stands.', 'We ate our parathas on its steps, out of the wind.']),
  stop(4, 'Gushaini', 31.6368, 77.4262, '2025-03-13', 'The last village before the park', ['mountains', 'kathkuni'], [
    'The Great Himalayan National Park begins a few hours’ walk from here. Even from a distance, it looks like another country.', ['kathkuni'],
    'The old houses are built from layers of wood and stone with no cement. They move a little in an earthquake, and stay standing.']),
];
export const SAMPLE_TRIP = buildTrips(SAMPLE_STOPS, [{ id: SAMPLE_ID, kind: 'trip', title: 'Four days around Jibhi', created: 0 }])[0];
