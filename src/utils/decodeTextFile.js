import gbkTable from './gbkTable.js'

// 部分小程序环境没有 TextDecoder。严格检查 UTF-8，避免把 GBK 中文读成乱码。
function continuationCount(first) {
  if (first >= 0xc2 && first <= 0xdf) return 1
  if (first >= 0xe0 && first <= 0xef) return 2
  if (first >= 0xf0 && first <= 0xf4) return 3
  throw new Error('UTF-8 编码无效')
}

function decodeUtf8(bytes) {
  const output = []
  const minCodePoint = [0, 0x80, 0x800, 0x10000]
  for (let i = 0; i < bytes.length;) {
    const first = bytes[i++]
    if (first < 0x80) {
      output.push(String.fromCharCode(first))
      continue
    }
    const count = continuationCount(first)
    let code = first & (0x7f >> (count + 1))
    for (let j = 0; j < count; j++) {
      const next = bytes[i++]
      if ((next & 0xc0) !== 0x80) throw new Error('UTF-8 编码无效')
      code = (code << 6) | (next & 0x3f)
    }
    const surrogate = code >= 0xd800 && code <= 0xdfff
    if (code < minCodePoint[count] || code > 0x10ffff || surrogate) {
      throw new Error('UTF-8 编码无效')
    }
    output.push(String.fromCodePoint(code))
  }
  return output.join('').replace(/^\uFEFF/, '')
}

function decodeGbk(bytes) {
  const output = []
  for (let i = 0; i < bytes.length; i++) {
    const first = bytes[i]
    if (first <= 0x80) {
      output.push(first === 0x80 ? '€' : String.fromCharCode(first))
      continue
    }
    const next = bytes[++i]
    if (first > 0xfe || next === undefined || next < 0x40 || next === 0x7f || next > 0xfe) {
      throw new Error('GBK 编码无效')
    }
    // 每个首字节对应 190 个尾字节，跳过 0x7f。
    const column = next - 0x40 - (next > 0x7f ? 1 : 0)
    const char = gbkTable[(first - 0x81) * 190 + column]
    if (!char || char === '\uFFFD') throw new Error('GBK 编码无效')
    output.push(char)
  }
  return output.join('')
}

export function decodeTextFile(bytes, encoding = 'auto') {
  const buffer = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)

  function decode(format) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder(format, { fatal: true }).decode(buffer)
    }
    return format === 'gbk' ? decodeGbk(buffer) : decodeUtf8(buffer)
  }

  if (encoding !== 'auto') return decode(encoding)
  try {
    return decode('utf-8')
  } catch {
    return decode('gbk')
  }
}
