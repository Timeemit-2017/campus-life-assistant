<template>
  <view class="page settings-page" :class="themeClass">
    <view class="page-heading">
      <text class="page-heading__eyebrow">SETTINGS</text>
      <text class="page-heading__title">设置</text>
      <text class="page-heading__desc">调整外观、地图日程栏方向与气泡记账分类。</text>
    </view>

    <view class="settings-card">
      <view class="settings-card__head">
        <text class="settings-card__title">外观主题</text>
        <text class="settings-card__desc">选择浅色、深色，或跟随系统外观自动切换。</text>
      </view>
      <view class="option-grid">
        <button
          v-for="option in themeOptions"
          :key="option.id"
          class="option-card"
          :class="{ 'is-active': settings.theme === option.id }"
          @tap="chooseTheme(option.id)"
        >
          <view class="theme-preview" :class="'is-' + option.id">
            <view class="theme-preview__bar" />
            <view class="theme-preview__body">
              <view class="theme-preview__line" />
              <view class="theme-preview__line is-short" />
            </view>
          </view>
          <text class="option-card__label">{{ option.label }}</text>
        </button>
      </view>
    </view>

    <view class="settings-card">
      <view class="settings-card__head">
        <text class="settings-card__title">地图日程列表方向</text>
        <text class="settings-card__desc">决定地图左上方日程卡片的排列方式。</text>
      </view>
      <view class="option-grid is-two">
        <button
          v-for="option in railOptions"
          :key="option.id"
          class="option-card is-rail"
          :class="{ 'is-active': settings.railDirection === option.id }"
          @tap="chooseRailDirection(option.id)"
        >
          <view class="rail-preview" :class="'is-' + option.id">
            <view v-for="n in 3" :key="n" class="rail-preview__card" :class="'is-' + n" />
          </view>
          <text class="option-card__label">{{ option.label }}</text>
        </button>
      </view>
    </view>

    <view class="settings-card">
      <view class="settings-card__head">
        <text class="settings-card__title">气泡记账分类</text>
        <text class="settings-card__desc">点击地图地点气泡中的「记账」时，可快速点选的支出 / 收入分类。</text>
      </view>
      <view class="type-tabs">
        <button
          v-for="type in billTypes"
          :key="type.id"
          class="type-tabs__item"
          :class="{ 'is-active': categoryType === type.id }"
          @tap="categoryType = type.id"
        >
          {{ type.label }}
        </button>
      </view>
      <view class="category-chips">
        <view
          v-for="category in currentCategories"
          :key="category"
          class="category-chip"
        >
          <text class="category-chip__name">{{ category }}</text>
          <button
            class="category-chip__remove"
            :aria-label="'移除分类 ' + category"
            @tap="removeCategory(category)"
          >
            ×
          </button>
        </view>
      </view>
      <view class="category-add">
        <input
          v-model="newCategory"
          class="category-add__input"
          maxlength="12"
          confirm-type="done"
          placeholder="输入新分类名称（最多 12 字）"
          @confirm="addCategory"
        />
        <button
          class="category-add__btn"
          @tap="addCategory"
        >
          添加
        </button>
      </view>
      <view class="settings-card__foot">
        <text class="settings-card__hint">至少保留一个分类；新分类仅影响地图气泡的快捷选项。</text>
        <button
          class="reset-btn"
          @tap="resetCategories"
        >
          恢复默认
        </button>
      </view>
    </view>

    <AppTabBar current="settings" />
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import AppTabBar from '@/components/AppTabBar.vue'
import { useAppSettings } from '@/composables/useAppSettings'

const {
  settings,
  themeClass,
  setTheme,
  setRailDirection,
  setQuickBillCategories,
  resetQuickBillCategories
} = useAppSettings()

const themeOptions = [
  { id: 'system', label: '跟随系统' },
  { id: 'light', label: '浅色' },
  { id: 'dark', label: '深色' }
]
const railOptions = [
  { id: 'horizontal', label: '横向排列' },
  { id: 'vertical', label: '纵向排列' }
]
const billTypes = [
  { id: 'expense', label: '支出' },
  { id: 'income', label: '收入' }
]
const categoryType = ref('expense')
const newCategory = ref('')
const currentCategories = computed(
  () => settings.value.quickBillCategories[categoryType.value] || []
)

function chooseTheme(theme) {
  setTheme(theme)
}
function chooseRailDirection(direction) {
  setRailDirection(direction)
}
function addCategory() {
  const name = newCategory.value.trim()
  if (!name) {
    uni.showToast({ title: '请输入分类名称', icon: 'none' })
    return
  }
  if (name.length > 12) {
    uni.showToast({ title: '分类名称最多 12 个字', icon: 'none' })
    return
  }
  if (currentCategories.value.includes(name)) {
    uni.showToast({ title: '该分类已存在', icon: 'none' })
    return
  }
  if (currentCategories.value.length >= 20) {
    uni.showToast({ title: '最多添加 20 个分类', icon: 'none' })
    return
  }
  const next = {
    ...settings.value.quickBillCategories,
    [categoryType.value]: [...currentCategories.value, name]
  }
  if (!setQuickBillCategories(next)) return
  newCategory.value = ''
}
function removeCategory(category) {
  if (currentCategories.value.length <= 1) {
    uni.showToast({ title: '至少保留一个分类', icon: 'none' })
    return
  }
  const next = {
    ...settings.value.quickBillCategories,
    [categoryType.value]: currentCategories.value.filter((item) => item !== category)
  }
  setQuickBillCategories(next)
}
function resetCategories() {
  if (!resetQuickBillCategories()) return
  newCategory.value = ''
  uni.showToast({ title: '已恢复默认分类', icon: 'success' })
}
</script>

<style lang="scss" scoped src="./index.scss"></style>
