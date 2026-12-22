<template>
  <view class="options">
    <text>图标 · {{ EVENT_ICONS[draft.icon] }}</text>
    <view class="icons">
      <button
        class="event-option"
        v-for="(title, icon) in EVENT_ICONS"
        :key="icon"
        :aria-label="title"
        :class="{ selected: draft.icon === icon }"
        @tap="draft.icon = icon"
      >
        <MapIcon :name="icon" :size="18" :color="draft.icon === icon ? '#fff' : '#365971'" />
      </button>
    </view>
    <button class="link" @tap="expanded = !expanded">
      关联账单 · {{ linkedCount }} {{ expanded ? '收起' : '选择' }}
    </button>
    <view v-if="expanded" class="records">
      <input v-model="keyword" placeholder="按日期、商户或分类搜索" />
      <scroll-view scroll-y class="results">
        <button class="event-option" v-for="row in records" :key="row.id" @tap="toggle(row.id)">
          {{ linkedIds.has(row.id) ? '✓' : '○' }}
          {{ row.date }} · {{ row.merchant || row.category }} · ¥{{ row.amount }}
        </button>
        <button class="event-option" v-if="limit < matches.length" @tap="limit += 30">显示更多</button>
        <text v-if="!records.length">暂无匹配账单</text>
      </scroll-view>
      <button v-if="linkedCount" class="link" @tap="draft.billIds = []">解除全部关联</button>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import MapIcon from '@/components/MapIcon.vue'
import { EVENT_ICONS } from '@/utils/schedule'
import { loadLedgerRecords } from '@/utils/ledger'

const props = defineProps({ draft: { type: Object, required: true } })
const expanded = ref(false)
const keyword = ref('')
const limit = ref(30)
const bills = loadLedgerRecords()
const linkedIds = computed(() => new Set(props.draft.billIds))
const linkedCount = computed(() => bills.filter(row => linkedIds.value.has(row.id)).length)

function rank(row) {
  if (linkedIds.value.has(row.id)) return 0
  return row.date === props.draft.date ? 1 : 2
}

const matches = computed(() => {
  const search = keyword.value.trim()
  return bills
    .filter(row => [row.date, row.merchant, row.category].some(value => value?.includes(search)))
    .sort((a, b) => rank(a) - rank(b))
})
const records = computed(() => matches.value.slice(0, limit.value))

function toggle(id) {
  const { billIds } = props.draft
  props.draft.billIds = billIds.includes(id) ? billIds.filter(key => key !== id) : [...billIds, id]
}
</script>

<style scoped lang="scss">
.options { font-size: 13px; margin-bottom: 14px; }
.icons {
  margin-top: 8px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  .event-option { display: flex; align-items: center; justify-content: center; margin: 0; padding: 0; width: 100%; min-width: 0; height: 36px; background: $color-bg-card; border-radius: 8px; }
  .selected { background: $brand-color; }
}
.link, .results .event-option { margin: 0; background: transparent; line-height: 1.5; padding: 8px 0; color: $brand-deep; font-size: 13px; text-align: left; }
.results { height: 150px; }
</style>
