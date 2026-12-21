// ==UserScript==
// @name         厦大教务课表导出 ICS
// @namespace    campus-life-assistant
// @version      1.1.1
// @description  在厦门大学教务课表页导出 .ics，供校园生活助手导入；使用当前登录态，不读取或保存密码
// @match        https://jw.xmu.edu.cn/gsapp/sys/wdkbapp/*
// @match        https://jw.xmu.edu.cn/jwapp/sys/studentWdksapApp/*
// @match        https://jw.xmu.edu.cn/appShow?appId=4979568947762216*
// @match        https://jw.xmu.edu.cn/appShow?appId=4768687067472349*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/**
 * 使用方式：
 * 1. 浏览器已登录 jw.xmu.edu.cn，打开「我的课表」页面；
 * 2. 页面右下角出现「导出课表 ICS」；
 * 3. 输入开学第一周周一（脚本会记住），下载 .ics；
 * 4. 在校园生活助手「导入课表」里选择该 .ics。
 *
 * 说明：本脚本只调用当前页面同源的课表接口，不读取账号密码，也不向第三方
 * 发送数据。接口路径来自公开的教务前端分析，脚本为本项目独立实现。
 */
(function () {
  'use strict'

  const APP_ENTRY = '/gsapp/sys/wdkbapp'
  const CANCELLED = new Error('已取消')
  const EXAM_APP_ID = '4768687067472349'
  const EXAM_API = '/jwapp/sys/studentWdksapApp/modules/wdksap'
  // 厦大官方校历第一周周一（来源：dblab 校历）
  const TERM_MONDAYS = {
    20251: '2025-09-01',
    20252: '2026-03-02',
    20253: '2026-06-29',
    20261: '2026-09-07',
    20262: '2027-02-15',
    20263: '2027-06-14'
  }
  const FALLBACK_PERIODS = {
    1: ['08:00', '08:45'],
    2: ['08:55', '09:40'],
    3: ['10:10', '10:55'],
    4: ['11:05', '11:50'],
    5: ['14:30', '15:15'],
    6: ['15:25', '16:10'],
    7: ['16:40', '17:25'],
    8: ['17:35', '18:20'],
    9: ['19:10', '19:55'],
    10: ['20:05', '20:50'],
    11: ['21:00', '21:45']
  }
  const MAX_EVENTS = 3000

  function addButton() {
    if (document.getElementById('cla-export-ics')) return
    const button = document.createElement('button')
    button.id = 'cla-export-ics'
    button.type = 'button'
    button.textContent = '导出课表 ICS'
    button.style.cssText = [
      'position:fixed',
      'right:24px',
      'bottom:24px',
      'z-index:2147483647',
      'padding:10px 16px',
      'border:0',
      'border-radius:999px',
      'background:#4f6d85',
      'color:#fff',
      'font-size:13px',
      'font-weight:700',
      'box-shadow:0 6px 20px rgba(42,60,78,.3)',
      'cursor:pointer'
    ].join(';')
    button.addEventListener('click', () => {
      button.disabled = true
      button.textContent = '正在读取课表…'
      exportIcs()
        .then((name) => {
          button.textContent = `已导出 ${name}`
          setTimeout(() => {
            button.disabled = false
            button.textContent = '导出课表 ICS'
          }, 2500)
        })
        .catch((error) => {
          if (error !== CANCELLED) alert('导出失败：' + error.message)
          button.disabled = false
          button.textContent = '导出课表 ICS'
        })
    })
    document.body.appendChild(button)
  }

  function addExamButton() {
    if (document.getElementById('cla-export-exam-ics')) return
    const button = document.createElement('button')
    button.id = 'cla-export-exam-ics'
    button.type = 'button'
    button.textContent = '导出考试 ICS'
    button.style.cssText = [
      'position:fixed',
      'right:24px',
      'bottom:76px',
      'z-index:2147483647',
      'padding:10px 16px',
      'border:0',
      'border-radius:999px',
      'background:#6e6a86',
      'color:#fff',
      'font-size:13px',
      'font-weight:700',
      'box-shadow:0 6px 20px rgba(42,60,78,.3)',
      'cursor:pointer'
    ].join(';')
    button.addEventListener('click', () => {
      button.disabled = true
      button.textContent = '正在读取考试…'
      exportExamIcs()
        .then((name) => {
          button.textContent = `已导出 ${name}`
          setTimeout(() => {
            button.disabled = false
            button.textContent = '导出考试 ICS'
          }, 2500)
        })
        .catch((error) => {
          if (error !== CANCELLED) alert(`导出失败：${error.message}\n\n请确认已登录教务，并先打开一次「考试安排」页面。`)
          button.disabled = false
          button.textContent = '导出考试 ICS'
        })
    })
    document.body.appendChild(button)
  }

  async function post(path, params = {}) {
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin', mode: 'same-origin',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams(params).toString()
    })
    if (!response.ok) throw new Error(`教务接口 HTTP ${response.status}`)
    const text = await response.text()
    try {
      return JSON.parse(text)
    } catch {
      throw new Error('教务接口未返回 JSON，登录态可能已失效')
    }
  }

  async function postExam(path, params = {}) {
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin', mode: 'same-origin',
      headers: {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: new URLSearchParams(params).toString()
    })
    if (!response.ok) throw new Error(`考试接口 HTTP ${response.status}`)
    const text = await response.text()
    try {
      return JSON.parse(text)
    } catch {
      throw new Error('考试接口未返回 JSON，登录态可能已失效')
    }
  }

  function fullExamTerm(short) {
    const matched = /^(\d{4})([123])$/.exec(String(short || ''))
    if (!matched) throw new Error(`考试学期格式异常：${short}`)
    const year = Number(matched[1])
    return `${year}-${year + 1}-${matched[2]}`
  }

  function downloadIcs(content, fileName) {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  async function resolveSemester() {
    const data = await post(`${APP_ENTRY}/modules/xskcb/kfdxnxqcx.do`)
    const rows = data?.datas?.kfdxnxqcx?.rows || []
    if (!rows.length) throw new Error('没有读到学期列表')
    let index = 0
    if (rows.length > 1) {
      const menu = rows
        .map((row, i) => `${i + 1}. ${row.XNXQDM_DISPLAY || row.XNXQDM}`)
        .join('\n')
      const picked = prompt(`选择要导出的学期：\n${menu}`, '1')
      if (picked === null) throw CANCELLED
      const value = Number(picked)
      if (!Number.isInteger(value) || value < 1 || value > rows.length) throw new Error('请选择列表中的学期序号')
      index = value - 1
    }
    const semester = String(rows[index].XNXQDM || '').trim()
    if (!semester) throw new Error('教务系统未提供学期编号')
    return { semester, display: rows[index].XNXQDM_DISPLAY || semester }
  }

  async function resolveStudentId() {
    // 课表页会直接显示学号。部分账号能看到课表，但用户接口不返回 user_id。
    const text = document.body.innerText || ''
    const ids = new Set(Array.from(text.matchAll(/学\s*号\s*[:：]\s*(\d{8,18})(?![\d*])/g), m => m[1]))
    if (ids.size === 1) return [...ids][0]
    if (ids.size > 1) throw new Error('页面显示多个学号，请打开本人的「我的课表」')
    const data = await post('/jwapp/sys/jwai/api/user/getCurrentUser.do')
    const id = data?.datas?.getCurrentUser?.user_id
    if (!id || !String(id).trim()) throw new Error('未识别到学号，请等「我的课表」右上角显示学号后再导出')
    return String(id).trim()
  }

  async function resolvePeriods(studentId, semester) {
    const map = {}
    try {
      const data = await post(`${APP_ENTRY}/wdkcb/queryXsskjc.do`, { XH: studentId, XNXQDM: semester })
      const rows = data?.data || data?.rows || []
      for (const row of rows) {
        const index = Number(row.DM)
        const start = toClock(row.KSSJ)
        const end = toClock(row.JSSJ)
        // 教务字典里可能包含 12:00-14:00 的午休时段，不是教学节次。
        if (Number.isInteger(index) && index >= 1 && start && end && start < end && toMinutes(end) - toMinutes(start) <= 90)
          map[index] = [start, end]
      }
    } catch {}
    return { ...FALLBACK_PERIODS, ...map }
  }

  async function exportIcs() {
    const { semester, display } = await resolveSemester()
    const studentId = await resolveStudentId()
    const termStart = askTermStart(semester)
    const periods = await resolvePeriods(studentId, semester)
    const data = await post(`${APP_ENTRY}/wdkcb/queryXspkjg.do`, {
      XH: studentId,
      XNXQDM: semester
    })
    const rows = data?.pkjgList ?? data?.data?.pkjgList
    if (!Array.isArray(rows)) throw new Error('未识别教务返回的课表格式，请检查登录状态或使用表格导入')
    if (!rows.length) throw new Error('当前学期没有排课数据')

    const groups = new Map()
    const skipped = []
    for (const row of rows) {
      const title = String(row.KCMC || '').trim()
      const weekday = Number(row.XQ)
      const startPeriod = Number(row.KSJCDM)
      const endPeriod = Number(row.JSJCDM || row.KSJCDM)
      const weeks = parseWeekMask(row.ZCBH)
      if (!title || !Number.isInteger(weekday) || weekday < 1 || weekday > 7 || !weeks.length || weeks.at(-1) > 30 ||
          !periods[startPeriod] || !periods[endPeriod] || startPeriod > endPeriod ||
          periods[startPeriod][0] >= periods[endPeriod][1]) {
        skipped.push(title || '未命名课程')
        continue
      }
      const key = [row.KCDM, title, weekday, startPeriod, endPeriod, row.ZCBH].join('|')
      const group = groups.get(key) || {
        key,
        title,
        weekday,
        startPeriod,
        endPeriod,
        weeks,
        rooms: new Set(),
        teachers: new Set(),
        weekText: row.ZCMC || ''
      }
      const room = String(row.JASMC || '').trim()
      if (room) group.rooms.add(room)
      String(row.JSXM || '')
        .split(/[,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .forEach((teacher) => group.teachers.add(teacher))
      groups.set(key, group)
    }

    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CampusLifeAssistant//XMU Timetable ICS//CN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${escapeText(`厦门大学课表 ${display}`)}`,
      `X-XMU-TERM-START:${termStart.replace(/-/g, '')}`,
      `X-XMU-SEMESTER:${escapeText(semester)}`
    ]

    let count = 0
    for (const group of groups.values()) {
      const window = periods[group.startPeriod]
      const endWindow = periods[group.endPeriod] || window
      const room = [...group.rooms].join(' / ')
      const teacher = [...group.teachers].join(', ')
      for (const week of group.weeks) {
        if (count >= MAX_EVENTS) throw new Error('课次过多，已停止生成以避免漏课')
        const date = addDays(termStart, (week - 1) * 7 + (group.weekday - 1))
        const dtStart = `${date.replace(/-/g, '')}T${window[0].replace(':', '')}00`
        const dtEnd = `${date.replace(/-/g, '')}T${endWindow[1].replace(':', '')}00`
        const summary = group.title
        const description = [
          teacher ? `教师: ${teacher}` : '',
          group.weekText ? `周次: ${group.weekText}` : '',
          `节次: 第${group.startPeriod}-${group.endPeriod}节`
        ]
          .filter(Boolean)
          .join('\n')
        const uid = `${hash(group.key)}-w${week}@campus-life-assistant`
        lines.push(
          'BEGIN:VEVENT',
          `UID:${uid}`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${dtStart}`,
          `DTEND:${dtEnd}`,
          `SUMMARY:${escapeText(summary)}`,
          room ? `LOCATION:${escapeText(room)}` : 'LOCATION:',
          `DESCRIPTION:${escapeText(description)}`,
          'X-XMU-KIND:class',
          `X-XMU-WEEKS:${week}`,
          `X-XMU-WEEKDAY:${group.weekday}`,
          `X-XMU-PERIODS:${group.startPeriod}-${group.endPeriod}`,
          teacher ? `X-XMU-TEACHER:${escapeText(teacher)}` : 'X-XMU-TEACHER:',
          `X-XMU-SEMESTER:${escapeText(semester)}`,
          'END:VEVENT'
        )
        count += 1
      }
    }
    lines.push('END:VCALENDAR')
    if (!count) throw new Error('未能识别课程的星期、节次或周次，请核对教务页面')
    const warning = skipped.length
      ? `\n注意：有 ${skipped.length} 条排课无法识别，将跳过：${skipped.slice(0, 5).join('、')}。请手动核对。`
      : ''
    const names = new Set([...groups.values()].map(group => group.title))
    if (!confirm(`${display} · 第一周周一 ${termStart}\n${names.size} 门课，共 ${count} 次上课。${warning}\n\n下载 ICS 后，发给微信文件传输助手，在小夏「设置 → 导入课表」中选择该文件。`)) throw CANCELLED
    const fileName = `xmu-timetable-${semester}.ics`
    downloadIcs(lines.map(foldLine).join('\r\n') + '\r\n', fileName)
    return fileName
  }

  async function exportExamIcs() {
    const { semester, display } = await resolveSemester()
    const fullTerm = fullExamTerm(semester)

    const appShow = await fetch(`/appShow?appId=${EXAM_APP_ID}`, { credentials: 'same-origin', mode: 'same-origin' })
    if (appShow.url && appShow.url.includes('403.html')) {
      throw new Error('当前账号没有考试应用权限')
    }

    const identity = await postExam(`${EXAM_API}/cxxsjbxx.do`)
    const person = identity?.datas?.cxxsjbxx?.rows?.[0]
    if (!person?.XH) throw new Error('未读取到考试身份信息')

    const role = await postExam('/jwapp/sys/jwpubapp/pub/setJwCommonAppRole.do')
    if (role?.success !== true && `${role?.success}` !== '1') {
      throw new Error('考试应用初始化失败')
    }

    const rows = []
    let total = 0
    for (let page = 1; page <= 50; page += 1) {
      const payload = await postExam(`${EXAM_API}/cxxsksap.do`, {
        XNXQDM: fullTerm,
        pageSize: 100,
        pageNumber: page
      })
      const node = payload?.datas?.cxxsksap
      const pageRows = node?.rows || []
      total = Number(node?.totalSize) || 0
      rows.push(...pageRows)
      if (!pageRows.length || rows.length >= total) break
    }
    if (!rows.length) throw new Error('当前学期没有考试安排')

    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CampusLifeAssistant//XMU Exam ICS//CN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${escapeText(`厦门大学考试安排 ${display}`)}`,
      `X-XMU-SEMESTER:${escapeText(fullTerm)}`
    ]
    let count = 0
    for (const row of rows) {
      const title = String(row.KCM || row.KCMC || '').trim()
      const dateText = String(row.KSRQ || row.KSRQMS || '')
      const dateMatch = /(\d{4})-(\d{2})-(\d{2})/.exec(dateText)
      if (!title || !dateMatch) continue
      const date = `${dateMatch[1]}${dateMatch[2]}${dateMatch[3]}`
      const timeMatch = /(\d{1,2}:\d{2})\s*[-~至到]\s*(\d{1,2}:\d{2})/.exec(
        String(row.KSSJMS || '')
      )
      const start = (timeMatch?.[1] || '09:00').padStart(5, '0')
      const end = (timeMatch?.[2] || '11:00').padStart(5, '0')
      const place = String(row.JASMC || row.KSDD || '').trim()
      const seat = String(row.ZWH || '').trim()
      const type = String(row.KSLXDM_DISPLAY || row.KSLXMC || row.KSMC || '').trim()
      const description = [
        type ? `类型: ${type}` : '',
        seat ? `座位: ${seat}` : ''
      ]
        .filter(Boolean)
        .join('\n')
      const uid = `${hash(`${title}|${date}|${start}|${place}`)}@campus-life-assistant`
      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${date}T${start.replace(':', '')}00`,
        `DTEND:${date}T${end.replace(':', '')}00`,
        `SUMMARY:${escapeText(title)}`,
        place ? `LOCATION:${escapeText(place)}` : 'LOCATION:',
        `DESCRIPTION:${escapeText(description)}`,
        'X-XMU-KIND:exam',
        seat ? `X-XMU-SEAT:${escapeText(seat)}` : 'X-XMU-SEAT:',
        type ? `X-XMU-EXAM-TYPE:${escapeText(type)}` : 'X-XMU-EXAM-TYPE:',
        `X-XMU-SEMESTER:${escapeText(fullTerm)}`,
        'END:VEVENT'
      )
      count += 1
    }
    lines.push('END:VCALENDAR')
    if (!count) throw new Error('没有可导出的考试')

    const content = lines.map(foldLine).join('\r\n') + '\r\n'
    const fileName = `xmu-exams-${semester}.ics`
    downloadIcs(content, fileName)
    return fileName
  }

  function askTermStart(semester) {
    const short = semester.replace(/^(\d{4})-\d{4}-([123])$/, '$1$2')
    const key = 'cla-xmu-ics-term-start-' + short
    const suggestion = localStorage.getItem(key) || TERM_MONDAYS[short] || ''
    const input = prompt('请核对开学第一周周一（YYYY-MM-DD）', suggestion)
    if (input === null) throw CANCELLED
    const value = input.trim()
    const date = new Date(value + 'T00:00:00')
    if (formatDate(date) !== value || date.getDay() !== 1) throw new Error('请填写有效的周一日期，例如 2026-09-07')
    localStorage.setItem(key, value)
    return value
  }

  function addDays(key, amount) {
    const date = new Date(`${key}T00:00:00`)
    date.setDate(date.getDate() + amount)
    return formatDate(date)
  }

  function formatDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
  }

  function parseWeekMask(mask) {
    const weeks = []
    const text = String(mask || '').trim()
    if (!/^[01]+$/.test(text)) return []
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '1') weeks.push(index + 1)
    }
    return weeks
  }

  function toClock(value) {
    if (value === null || value === undefined) return null
    const text = String(value).trim()
    const clock = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(text)
    if (clock && Number(clock[1]) < 24) return clock[1].padStart(2, '0') + ':' + clock[2]
    if (!/^(?:[01]?\d|2[0-3])[0-5]\d$/.test(text)) return null
    const digits = text.replace(/\D/g, '')
    if (digits.length === 3) return `${digits.slice(0, 1).padStart(2, '0')}:${digits.slice(1)}`
    if (digits.length === 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`
    return null
  }

  function toMinutes(clock) {
    const [hours, minutes] = String(clock).split(':').map(Number)
    return hours * 60 + minutes
  }

  function escapeText(value) {
    return String(value || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
  }

  function foldLine(line) {
    const encoder = new TextEncoder()
    let result = ''
    let current = ''
    let bytes = 0
    let limit = 74
    for (const char of String(line)) {
      const size = encoder.encode(char).length
      if (bytes + size > limit) {
        result += current + '\r\n '
        current = ''
        bytes = 0
        limit = 73
      }
      current += char
      bytes += size
    }
    return result + current
  }

  function hash(text) {
    let value = 0
    for (let index = 0; index < text.length; index += 1) {
      value = (value * 31 + text.charCodeAt(index)) >>> 0
    }
    return value.toString(36)
  }

  const appId = new URL(location.href).searchParams.get('appId')
  if (location.pathname.startsWith(APP_ENTRY + '/') || appId === '4979568947762216') addButton()
  if (location.pathname.startsWith('/jwapp/sys/studentWdksapApp/') || appId === EXAM_APP_ID) addExamButton()
})()
