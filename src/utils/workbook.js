import { read, utils } from 'xlsx'

export function readWorkbook(bytes) {
  const book = read(bytes, { type: 'array', sheets: 0, cellFormula: false, dateNF: 'yyyy-mm-dd' })
  const sheet = book.Sheets[book.SheetNames[0]]
  if (!sheet?.['!ref']) throw new Error('首张表为空，请检查文件')
  const range = utils.decode_range(sheet['!ref'])
  if (range.e.r > 10000 || range.e.c > 100) throw new Error('表格过大，请只保留需要导入的区域')
  return utils.sheet_to_csv(sheet, { blankrows: false })
}
