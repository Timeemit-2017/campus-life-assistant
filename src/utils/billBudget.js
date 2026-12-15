export function budgetCrossings(before, after, month, total, budgets) {
  function spent(records) {
    const cents = new Map([['', 0]])
    for (const item of records) {
      if (item?.type !== 'expense' || !item.date?.startsWith(month)) continue
      const amount = Math.round(Number(item.amount) * 100)
      if (!(amount > 0)) continue
      cents.set('', cents.get('') + amount)
      if (item.category) cents.set(item.category, (cents.get(item.category) || 0) + amount)
    }
    return cents
  }
  const previous = spent(before)
  const current = spent(after)
  const alerts = []
  for (const [name, limit] of [['', total], ...Object.entries(budgets)]) {
    for (const level of [100, 80]) {
      const threshold = Math.ceil(Math.round(limit * 100) * level / 100)
      if ((previous.get(name) || 0) < threshold && current.get(name) >= threshold) {
        alerts.push({ name: name || '本月总', level })
        break
      }
    }
  }
  return alerts
}
