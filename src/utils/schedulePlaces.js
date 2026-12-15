import { normalizePlaceQuery, searchPlaces } from './map.js'
import { normalizeEntry } from './scheduleEntries.js'

function placeNameVariants(place) {
  const parentheticals = String(place.name || '')
    .match(/[（(]([^）)]+)[）)]/g)
    ?.map((item) => item.slice(1, -1))
    .filter(Boolean) || []
  return [place.name, ...(place.aliases || []), ...parentheticals].filter(Boolean)
}

function locationSegments(text) {
  const source = String(text || '').trim()
  if (!source) return []
  const parts = source
    .split(/[\/、;；,，|\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  return [source, ...parts]
}

function campusHintFor(text) {
  const source = String(text || '')
  if (/翔安|西部片区|西部区|学武楼|坤銮楼|文宣楼|学信楼|启信楼|益海嘉里|主楼群/.test(source))
    return 'xiangan'
  if (/思明|群贤|南强|芙蓉|海韵|嘉庚|囊萤|集美|联兴|庄汉水楼/.test(source)) return 'siming'
  return ''
}

/**
 * 把一段地点文本匹配到校园 POI。
 *
 * - 优先取最长的完整包含匹配，因此“群贤二 404”会命中“群贤二”；
 * - 多地点（A / B / C）会逐段尝试，取第一个命中的主地点，原始文本仍完整保留；
 * - 模糊搜索只作为兜底，并且要求名称互为子串且长度 ≥2，避免把
 *   “西部片区2号楼108”误认成“学生事务大厅（一楼）”。
 */
export function matchPlace(text, places = []) {
  const source = String(text || '').trim()
  if (!source || !Array.isArray(places) || !places.length) return null
  const hintedCampus = campusHintFor(source)
  const queries = locationSegments(source)
    .map((segment) => normalizePlaceQuery(segment))
    .filter(Boolean)
  if (!queries.length) return null

  let best = null
  let bestScore = 0
  for (const query of queries) {
    for (const place of places) {
      if (hintedCampus && place.campus !== hintedCampus) continue
      for (const rawName of placeNameVariants(place)) {
        const name = normalizePlaceQuery(rawName)
        if (!name || name.length < 2) continue
        let score = 0
        if (query === name) score = 1000 + name.length
        else if (query.startsWith(name)) score = 500 + name.length
        else if (query.includes(name)) score = 300 + name.length
        if (score > bestScore) {
          bestScore = score
          best = place
        }
      }
    }
  }

  if (!best) {
    const pool = hintedCampus ? places.filter((place) => place.campus === hintedCampus) : places
    for (const segment of locationSegments(source)) {
      const [candidate] = searchPlaces(pool, segment)
      if (!candidate) continue
      const acceptable = placeNameVariants(candidate).some((rawName) => {
        const name = normalizePlaceQuery(rawName)
        if (!name || name.length < 2) return false
        const query = normalizePlaceQuery(segment)
        return Boolean(query) && (query.includes(name) || name.includes(query))
      })
      if (acceptable) {
        best = candidate
        break
      }
    }
  }

  if (!best) return null
  return {
    placeId: best.id,
    placeName: best.name,
    campus: best.campus,
    x: best.x,
    y: best.y,
    lat: best.lat,
    lng: best.lng
  }
}

/** 把一组原始条目补齐地点匹配信息后写入本地。 */
export function attachPlaces(entries, places = []) {
  return entries.map((entry) => {
    const selected = entry.placeId != null && places.find(place => place.id === entry.placeId)
    if (entry.kind === 'event' && (entry.followLocation || entry.freePoint)) {
      return normalizeEntry({ ...entry, placeId: null, placeName: '', campus: entry.freePoint?.campus })
    }
    const match = selected
      ? { placeId: selected.id, placeName: selected.name, campus: selected.campus }
      : matchPlace(entry.locationText, places)
    return normalizeEntry({
      ...entry,
      placeId: match?.placeId ?? null,
      placeName: match?.placeName ?? '',
      campus: match?.campus ?? ''
    })
  })
}
