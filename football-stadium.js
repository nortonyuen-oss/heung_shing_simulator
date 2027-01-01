// 香城大球場 (Norton 2027-01-01): the 城超聯主場 at true size, a 10x13 lot in one picture, empty or on a match day.
//
// The art (building-models-draft/stadium) is one 3D model in two views, for the lot's long side running up-right on
// screen (a) or up-left (b), so that the front door always faces the viewer. Each has a match-day picture - the
// full house, the players and the fans' banners - fetched only once a match is on. The 4x4 stadiums of older
// saves keep their lot and picture, and have no match day.
//
// A match is on
//  - when the council passes 城超聯主場日 or 梅建國's exhibition match: that afternoon, or the next one if it has gone eight;
//  - under 城超聯足球聯賽制度 (policy footballLeagueSystem), in March, June, September and December.
// One sky-day is a month (game-clock.js), so a match day is that month's: the crowd is in from 14:00 to 22:00.
// Under a No. 8 signal or above nobody comes.

const FOOTBALL_STADIUM_LOT = Object.freeze({ short: 10, long: 13 });
const FOOTBALL_LEAGUE_POLICY_ID = 'footballLeagueSystem';
const FOOTBALL_LEAGUE_MONTHS = Object.freeze([3, 6, 9, 12]);
const FOOTBALL_MATCH_RESOLUTIONS = Object.freeze(['leagueMatchday', 'muiKinKwokMatch']);
const FOOTBALL_MATCH_START_MINUTE = 14 * 60;
const FOOTBALL_MATCH_END_MINUTE = 22 * 60;
const FOOTBALL_MATCH_LAST_START_MINUTE = 20 * 60;     // a match day passed later than this is the next day's
// what a league match day brings that month
const FOOTBALL_LEAGUE_MATCH_MODIFIERS = Object.freeze({ happiness: 0.01, commercialDemand: 0.02, tourism: 4, attractiveness: 2, traffic: 0.06 });
let footballStadiumStamp = '';
let footballStadiumCity = null;

function isNewFootballStadium(record) {
  return record?.type === 'football_stadium' && record.spriteKey !== 'football_stadium_4x4' && Number(record.footprintCols) !== Number(record.footprintRows);
}

// Whether the lots' columns run up-right on screen at this turn of the map.
function isFootballStadiumColsUpRight() {
  const from = isoToScreen(0, 0);
  const to = isoToScreen(1, 0);
  return (to.x - from.x > 0) !== (to.y - from.y > 0);
}

// The lot a new one takes at this turn of the map: as in view a.
function getFootballStadiumFootprint() {
  const { short, long } = FOOTBALL_STADIUM_LOT;
  return isFootballStadiumColsUpRight() ? { footprintCols: long, footprintRows: short } : { footprintCols: short, footprintRows: long };
}

function getFootballStadiumArtKey(record, match = isFootballMatchOn()) {
  const view = isFootballStadiumColsUpRight() === (Number(record.footprintCols) > Number(record.footprintRows)) ? 'a' : 'b';
  return `football_stadium_10x13_${view}${match ? '_match' : ''}`;
}

// ── The fixtures ──────────────────────────────────────────────────────────────

function isFootballLeagueMonth(month = city.month) {
  return isPolicyActive(FOOTBALL_LEAGUE_POLICY_ID) && FOOTBALL_LEAGUE_MONTHS.includes(Number(month));
}

// Minutes counted from a midnight (environment minute 0 is the sky-day's 06:00 start).
function getFootballClock() {
  return getEnvironmentMinutes() + GAME_DAY_START_MINUTES;
}

function isFootballMatchCancelled() {
  return typeof isDroneShowCancelledByTyphoon === 'function' && isDroneShowCancelledByTyphoon();
}

function isFootballMatchOn() {
  if (typeof city === 'undefined' || !city.council || isFootballMatchCancelled()) return false;
  const now = getFootballClock();
  const special = city.council.stadiumMatch;
  if (special && now >= Number(special.from) && now < Number(special.until)) return true;
  const minute = now % 1440;
  return minute >= FOOTBALL_MATCH_START_MINUTE && minute < FOOTBALL_MATCH_END_MINUTE && isFootballLeagueMonth();
}

// The council has passed a match (council-voting.js): its day.
function scheduleFootballMatch(resolutionId) {
  if (!FOOTBALL_MATCH_RESOLUTIONS.includes(resolutionId) || !city.council) return null;
  const now = getFootballClock();
  const day = Math.floor(now / 1440) + (now % 1440 >= FOOTBALL_MATCH_LAST_START_MINUTE ? 1 : 0);
  city.council.stadiumMatch = {
    resolutionId,
    from: Math.max(now, day * 1440 + FOOTBALL_MATCH_START_MINUTE),
    until: day * 1440 + FOOTBALL_MATCH_END_MINUTE,
  };
  return city.council.stadiumMatch;
}

// Each displayed minute: a league match day's gate opens once, with what it brings the city.
function updateFootballLeagueClock(payload) {
  const minute = Number(payload?.minutes);
  if (typeof city === 'undefined' || !city.council || !(minute >= FOOTBALL_MATCH_START_MINUTE && minute < FOOTBALL_MATCH_END_MINUTE)) return;
  if (!isFootballLeagueMonth() || typeof hasBuildingType !== 'function' || !hasBuildingType('football_stadium')) return;
  const monthIndex = getCityMonthIndex();
  if (Number(city.council.footballLeagueMonthIndex) === monthIndex) return;
  city.council.footballLeagueMonthIndex = monthIndex;
  const cancelled = isFootballMatchCancelled();
  if (!cancelled) addCouncilTemporaryEffect(FOOTBALL_LEAGUE_POLICY_ID, 1, FOOTBALL_LEAGUE_MATCH_MODIFIERS);
  if (typeof showToast === 'function') showToast(t(cancelled ? 'footballLeague.cancelled' : 'footballLeague.kickOff'), cancelled ? 'warning' : 'success');
}

// ── The picture ───────────────────────────────────────────────────────────────

// Each frame: the stadium's picture, when the map turns or a match starts or ends.
function updateFootballStadium(scene) {
  if (!scene?.buildingSprites || typeof buildingData === 'undefined') return;
  const count = typeof getBuildingCount === 'function' ? getBuildingCount('football_stadium') : 0;
  const stamp = count ? `${mapRotation}|${count}|${isFootballMatchOn()}` : '';
  if (stamp === footballStadiumStamp && footballStadiumCity === buildingData) return;
  footballStadiumStamp = stamp;
  footballStadiumCity = buildingData;
  if (count) refreshFootballStadiumSprites(scene);
}

function refreshFootballStadiumSprites(scene) {
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!isNewFootballStadium(record)) return;
    const key = getFootballStadiumArtKey(record);
    if (key === record.spriteKey) return;
    const sprite = scene.buildingSprites.get(id);
    if (sprite && !scene.textures.exists(key)) {
      // the old picture stays until the new one is in
      const { model } = getShunTakRecordArt(key);
      if (!model || typeof requestZoneModelTexture !== 'function') return;
      requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
        if (loaded && sprite.active) refreshFootballStadiumSprites(scene);
      }, { persistent: true, sprite });
      return;
    }
    setShunTakPieceArt(scene, id, record, key);      // (shun-tak.js: one building's picture changed for another)
  });
}

if (typeof onGameClockEvent === 'function') onGameClockEvent('gameclock:time', updateFootballLeagueClock);

if (typeof module !== 'undefined') module.exports = { FOOTBALL_LEAGUE_MONTHS, FOOTBALL_STADIUM_LOT, FOOTBALL_MATCH_RESOLUTIONS };
