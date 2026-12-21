import { transformWithEsbuild } from 'vite'

// Build the bookmark as text. No remote script or runtime code evaluation.
async function readTimetable() {
  if (location.origin !== 'https://jw.xmu.edu.cn') return alert('请打开厦大教务')
  const base = '/gsapp/sys/wdkbapp/'
  async function post(path, params = {}) {
    const response = await fetch(path, {
      method: 'POST', mode: 'same-origin', credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: new URLSearchParams(params)
    })
    if (!response.ok) throw Error()
    return response.json()
  }
  try {
    const terms = (await post(base + 'modules/xskcb/kfdxnxqcx.do')).datas.kfdxnxqcx.rows
    const choice = terms.length === 1 ? '1' : prompt('选择学期序号\n' + terms.map((t, i) =>
      (i + 1) + '. ' + (t.XNXQDM_DISPLAY || t.XNXQDM)).join('\n'), '1')
    if (choice === null) return
    const term = terms[Number(choice) - 1]?.XNXQDM
    if (!term) return alert('学期无效，请重试')
    const ids = new Set(Array.from(document.body.innerText.matchAll(/学\s*号\s*[:：]\s*(\d{8,18})(?![\d*])/g), m => m[1]))
    if (ids.size > 1) return alert('多个学号')
    const id = [...ids][0] || (await post('/jwapp/sys/jwai/api/user/getCurrentUser.do')).datas?.getCurrentUser?.user_id
    if (!id) return alert('未识别到学号')
    const data = await post(base + 'wdkcb/queryXspkjg.do', { XH: id, XNXQDM: term })
    const rows = data.pkjgList ?? data.data.pkjgList
    if (!Array.isArray(rows)) throw Error()
    if (!rows.length) return alert('该学期没有排课')
    const text = 'XMU1:' + JSON.stringify([String(term), rows.map(r =>
      [r.KCMC, r.XQ, r.KSJCDM, r.JSJCDM || r.KSJCDM, r.ZCBH, r.JASMC, r.JSXM, r.KCDM])])
    try {
      await navigator.clipboard.writeText(text)
      alert('已复制，请回小夏粘贴')
    } catch {
      prompt('请长按全选复制，回小夏粘贴', text)
    }
  } catch {
    alert('课表读取失败，请检查教务页面')
  }
}

export async function buildBookmark() {
  const { code } = await transformWithEsbuild('void (' + readTimetable.toString() + ')()', 'bookmark.js',
    { minify: true, target: 'es2020', charset: 'utf8' })
  // 保留中文，避免把每个汉字膨胀成 9 个字符而导致书签被截断。
  return 'javascript:' + code.trim().replace(/[^\u4e00-\u9fff]+/g, s => encodeURI(s).replace(/#/g, '%23'))
}
