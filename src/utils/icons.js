/**
 * 跨微信小程序 + H5 通用 SVG 矢量图标（莫兰迪灰调色系）
 */
const toSvgUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

const icon = (paths, color, fill = 'none') =>
  toSvgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
  )

const IDLE = '#7c8995'
const ACTIVE = '#1a5ba8'

const HOME_PATHS =
  '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'
const LEDGER_PATHS =
  '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M16 12h5"/><circle cx="16.5" cy="12" r="1"/><path d="M7 9h5"/>'
const MAP_PATHS =
  '<path d="M12 21s6.5-5.2 6.5-11.2A6.5 6.5 0 1 0 5.5 9.8C5.5 15.8 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.3"/>'
const RESUME_PATHS =
  '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9.5 12h5M9.5 16h3.5"/>'
const SCHEDULE_PATHS =
  '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h2M14 14h2M8 18h2"/>'
const SETTINGS_PATHS =
  '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"/>'

export const NAV_ICONS = {
  index: { idle: icon(HOME_PATHS, IDLE), active: icon(HOME_PATHS, ACTIVE) },
  ledger: { idle: icon(LEDGER_PATHS, IDLE), active: icon(LEDGER_PATHS, ACTIVE) },
  schedule: { idle: icon(SCHEDULE_PATHS, IDLE), active: icon(SCHEDULE_PATHS, ACTIVE) },
  settings: { idle: icon(SETTINGS_PATHS, IDLE), active: icon(SETTINGS_PATHS, ACTIVE) },
  map: { idle: icon(MAP_PATHS, IDLE), active: icon(MAP_PATHS, ACTIVE) },
  resume: { idle: icon(RESUME_PATHS, IDLE), active: icon(RESUME_PATHS, ACTIVE) }
}

export const ICONS = {
  search: icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', '#608178'),
  xmuCrest: toSvgUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#F4F7FA" d="M32 50C25 42 20 34 17 24c-2-9-2-17 0-21 6 5 11 13 15 24 4-11 9-19 15-24 2 4 2 12 0 21-3 10-8 18-15 26Z"/><path fill="#D5E2EC" d="M14 14 10 32 32 50 24 38 19 26ZM50 14 54 32 32 50 40 38 45 26Z"/></svg>'
  ),
  wallet: icon(LEDGER_PATHS, '#4f6d85'),
  compass: icon(
    '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
    '#5a7a70'
  ),
  docStar: icon(RESUME_PATHS, '#8a6b52'),
  bus: icon(
    '<rect x="4" y="4" width="16" height="14" rx="3"/><path d="M4 11h16M8 18v2M16 18v2"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
    '#5a7a70'
  ),
  sparkle: icon(
    '<path d="m12 3 1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/>',
    '#6e6a86'
  ),
  send: icon('<path d="M21 3 10 14"/><path d="m21 3-6.5 18-3.8-7.7L3 9.5Z"/>', '#8a6b52'),
  location: icon(MAP_PATHS, '#4f6d85'),
  calendar: icon(SCHEDULE_PATHS, '#4f6d85'),
  clock: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', '#6e6a86'),
  book: icon(
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 0 4 22.5Z"/><path d="M4 5.5v17"/>',
    '#4f6d85'
  ),
  flag: icon('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5Z"/>', '#9e5b5b')
}
