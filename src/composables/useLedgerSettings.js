import { ref } from 'vue'
import { getBillCategories, loadCategoryBudgets, loadMonthlyBudget, parseAmount, saveCategoryBudget, saveExpenseCategory, saveMonthlyBudget } from '../utils/ledger.js'

const toast = (title) => uni.showToast({ title, icon: 'none' })

export function useLedgerSettings(form) {
  const budget = ref(loadMonthlyBudget())
  const expenseCategories = ref(getBillCategories('expense'))
  const categoryBudgets = ref(loadCategoryBudgets())
  function addCategory() {
    uni.showModal({
      title: '新增支出分类',
      editable: true,
      placeholderText: '例如：健身（最多 12 字）',
      success({ confirm, content }) {
        if (!confirm) return
        const name = content?.trim()
        if (!name || name.length > 12 || ['全部分类', '其余分类', '__proto__'].includes(name)) return toast('请换一个 1 至 12 字的分类名')
        if (!expenseCategories.value.includes(name)) {
          if (!saveExpenseCategory(name)) return toast('分类保存失败，请重试')
          expenseCategories.value = getBillCategories('expense')
        }
        form.category = name
      }
    })
  }

  function editBudget(category = '') {
    const current = category ? categoryBudgets.value[category] : budget.value
    uni.showModal({
      title: category ? category + '月预算（元）' : '设置月度预算（元）',
      editable: true,
      placeholderText: category ? (current || '未设置') + ' · 输入 0 取消' : String(current),
      success({ confirm, content }) {
        if (!confirm) return
        const amount = category && content?.trim() === '0' ? 0 : parseAmount(content)
        if (amount === null) return toast('预算须大于 0，最多两位小数')
        if (category) {
          if (!saveCategoryBudget(category, amount)) return toast('预算保存失败，请重试')
          categoryBudgets.value = loadCategoryBudgets()
          return
        }
        if (!saveMonthlyBudget(amount)) return toast('预算保存失败，请重试')
        budget.value = amount
      }
    })
  }


  function reloadSettings() {
    budget.value = loadMonthlyBudget()
    categoryBudgets.value = loadCategoryBudgets()
    expenseCategories.value = getBillCategories('expense')
  }

  return { addCategory, editBudget, reloadSettings, budget, expenseCategories, categoryBudgets }
}
