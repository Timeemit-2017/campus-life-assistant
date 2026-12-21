<template>
  <view
    class="navigation-screen" :style="mapHeaderStyle"
    :class="[themeClass, 'rail-' + railDirection, { 'has-schedule-rail': calendar.scheduleCards.length > 0 && !pinAction && !bubbleClosing }]"
  >
    <view class="map-stage">
      <CampusAtlas
        v-show="!nativeMap"
        ref="atlas"
        :meta="places.meta"
        :route="route"
        :places="bills.showingBills ? [] : places.filteredPlaces"
        :filtered="places.category !== '全部' || Boolean(places.keyword)"
        :bill-groups="bills.billLayer === 'bills' ? bills.mappedBills.groups : []"
        :heat-cells="bills.billLayer === 'heat' ? bills.heatCells : []"
        :heat-metric="bills.heatMetric"
        :selected-id="selectedId"
        :show-labels="labels"
        :focus-selection="Boolean(selectedId)"
        :geo-point="gps.mapLocation"
        :following="following"
        :insets="insets"
        :initial-point="gps.overviewPoint"
        :overlay-pins="pinAction || bubbleClosing ? [] : calendar.schedulePins"
        :selected-overlay-id="calendar.activeScheduleId"
        @select="selection.onPlacePinTap"
        @select-cell="selectCell"
        @select-overlay="calendar.openSchedulePin"
        @tap-blank="selection.onBlankTap"
        @nearby="selection.nearby"
        @viewport-ready="selection.alignBubble"
        @interact="following = false"
        @zoom-change="zoomLevel = $event"
      />
      <!-- #ifndef H5 -->
      <map
        v-if="nativeMap"
        class="native-map"
        :latitude="gps.mapCenter.lat"
        :longitude="gps.mapCenter.lng"
        :scale="gps.mapCenter.scale"
        :markers="gps.markers"
        :show-location="Boolean(gps.position)"
        @markertap="onMarkerTap"
      />
      <!-- #endif -->
    </view>
    <MapOverlayControls
      v-model:keyword="places.keyword"
      :overlay="overlay"
      :campus="places.campus"
      :meta="places.meta"
      :campus-counts="places.campusCounts"
      :category="places.category"
      :results="places.filteredPlaces"
      :bill-layer="bills.billLayer"
      :show-schedule="calendar.scheduleVisible"
      @bills="toggleBills"
      @toggle-overlay="toggleOverlay"
      @close-overlay="overlay = ''"
      @focus-search="openSearch"
      @select-campus="switchCampus"
      @select-category="setCategory"
      @select-place="selection.selectPlace"
      @copy-shuttle="copyShuttleLink"
      @toggle-schedule="calendar.toggleSchedule"
    />
    <MapTools
      v-model:labels="labels"
      v-model:native-map="nativeMap"
      :layers-open="overlay === 'layers'"
      :meta="places.meta"
      :show-schedule="calendar.scheduleVisible"
      :zoom-level="zoomLevel"
      :position="gps.position"
      :location-status="gps.locationStatus"
      :following="following"
      @overview="gps.showOverview"
      @zoom="gps.changeZoom"
      @locate="gps.locate"
      @toggle-layers="toggleOverlay('layers')"
      @toggle-schedule="calendar.toggleSchedule"
    />
    <view
      v-if="calendar.scheduleCards.length && !pinAction && !bubbleClosing"
      class="map-schedule-rail"
    >
      <MapScheduleCard
        v-for="item in calendar.scheduleCards"
        :key="item.id + '-' + item.date"
        :item="item"
        :now="calendar.scheduleNow"
        :collapsed="item.id !== calendar.activeScheduleId"
        @expand="calendar.openSchedulePin(item)"
        @close="calendar.activeScheduleId = ''"
        @navigate="selection.planRoute(item.place)"
        @show-place="calendar.showSchedulePlace(item)"
        @complete="calendar.completeScheduleItem(item)"
      />
    </view>
    <view
      v-if="!calendar.activeSchedule && (gps.locationStatus === 'locating' || gps.locationError || gps.position)"
      class="location-status"
      :class="{ 'has-error': gps.locationError }"
      role="status"
      aria-live="polite"
    >
      <view class="location-status__line">
        <view class="status-dot" />
        <text>{{ gps.locationHeadline }}</text>
        <MapButton
          v-if="gps.position"
          label="停止定位"
          @activate="gps.stopLocation"
        >
          停止
        </MapButton>
      </view>
      <text
        v-if="gps.position"
        class="location-status__detail"
      >
        {{ gps.locationDetail }}
      </text>
      <MapButton
        v-if="gps.otherCampus"
        class="location-link"
        @activate="gps.switchToLocationCampus"
      >
        切换到{{ CAMPUS_META[gps.otherCampus].name }} →
      </MapButton>
      <MapButton
        v-if="gps.locationError"
        class="location-link"
        @activate="gps.locate"
      >
        重新定位
      </MapButton>
    </view>
    <view v-if="routeTarget" class="destination-sheet">
      <RoutePanel
        :key="routeTarget.id || routeTarget.name"
        :target="routeTarget"
        :position="gps.position"
        :places="places.campusPlaces"
        :meta="places.meta"
        @route="selection.drawRoute"
        @close="selection.closeRoute"
        @locate="gps.locate"
      />
    </view>
    <view v-if="bills.showingBills && !choices.length && !pinAction && !bubbleClosing" class="destination-sheet">
      <MapButton
        class="sheet-grip"
        :label="expanded ? '收起账单面板' : '展开账单面板'"
        @activate="expanded = !expanded"
      >
        <view />
      </MapButton>
      <MapBillPanel
        v-model:mode="bills.billLayer"
        v-model:metric="bills.heatMetric"
        v-model:start="bills.billRange.start"
        v-model:end="bills.billRange.end"
        v-model:category="bills.billCategory"
        v-model:type="bills.billType"
        :period="bills.billPeriod"
        :range-label="bills.billRangeLabel"
        :campus-name="places.meta.name"
        :categories="bills.billCategories"
        :groups="bills.mappedBills.groups"
        :unlocated="bills.mappedBills.unlocated"
        :selected-cell="bills.selectedCell"
        :expanded="expanded"
        @period="bills.setBillPeriod"
        @close="closeBills"
        @select="selection.selectPlace"
        @records="bills.openBillRecords"
        @clear-cell="bills.selectedCell = null"
        @unlocated="bills.openBillRecords(bills.mappedBills.unlocatedIds)"
      />
    </view>
    <view
      v-if="calendar.scheduleVisible && !pinAction && !bubbleClosing && !overlay && !choices.length"
      class="map-timeline"
    >
      <MapTimeline
        :date="calendar.selectedDate"
        :dates="calendar.dates"
        :periods="calendar.scheduleSettings.periods"
        :kind="calendar.kind"
        :period="calendar.period"
        :exams="calendar.examDates"
        :expanded="calendar.timelineOpen"
        @date="calendar.selectScheduleDate"
        @week="calendar.shiftWeek"
        @today="calendar.goToday"
        @kind="calendar.kind = $event"
        @period="calendar.period = $event"
        @toggle="calendar.timelineOpen = !calendar.timelineOpen"
      />
    </view>
    <view v-if="choices.length" class="destination-sheet">
      <MapButton label="关闭列表" icon="close" @activate="choices = []">关闭</MapButton>
      <scroll-view scroll-y class="map-choices">
        <button v-for="choice in choices" :key="choice.id" @tap="choose(choice)">
          {{ choice.label }}
        </button>
      </scroll-view>
    </view>
    <view class="map-attribution">
      <text>厦大校园矢量图</text>
      <!-- #ifdef H5 -->
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        © OpenStreetMap contributors
      </a>
      <a
        :href="places.meta.source.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        厦大楼栋资料
      </a>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <text>© OpenStreetMap contributors</text>
      <!-- #endif -->
    </view>
    <MapPlaceActionSheet
      :open="Boolean(pinAction)"
      :place="pinAction?.place || null"
      :coords="pinAction?.coords || null"
      :campus-name="places.meta.name"
      :distance="selection.pinDistance"
      :favorited="selection.pinFavorited"
      :bills="activeBills"
      :bill-scope="bills.billRangeLabel"
      :anchor="pinAction"
      @records="showPlaceBills"
      @close="selection.closePinAction"
      @toggle-favorite="selection.togglePinFavorite"
      @correct="selection.correctPlace"
      @quick-save-ledger="saveQuickLedger"
      @detail-ledger="openLedgerDetail"
      @quick-save-schedule="calendar.saveQuickSchedule"
      @detail-schedule="calendar.openScheduleDetail"
      @navigate="selection.navigateFromPin"
      @closing-change="bubbleClosing = $event"
    />
    <view
      v-if="calendar.editorOpen && calendar.editorEntry"
      class="pin-editor-layer"
    >
      <ScheduleEditor
        :entry="calendar.editorEntry"
        :settings="calendar.scheduleSettings"
        :entries="calendar.scheduleEntries"
        mode="create"
        :default-date="calendar.selectedDate"
        @save="calendar.handleScheduleSave"
        @close="calendar.editorOpen = false"
        @delete="calendar.editorOpen = false"
      />
    </view>
    <AppTabBar current="map" />
  </view>
</template>

<script setup>
import { ref, watch } from 'vue'
import AppTabBar from '@/components/AppTabBar.vue'
import CampusAtlas from '@/components/CampusAtlas.vue'
import MapButton from '@/components/MapButton.vue'
import MapOverlayControls from '@/components/map/MapOverlayControls.vue'
import MapTools from '@/components/map/MapTools.vue'
import MapBillPanel from '@/components/map/MapBillPanel.vue'
import MapScheduleCard from '@/components/map/MapScheduleCard.vue'
import MapPlaceActionSheet from '@/components/map/MapPlaceActionSheet.vue'
import ScheduleEditor from '@/components/schedule/ScheduleEditor.vue'
import { CAMPUS_META } from '@/utils/xmuMapData'
import RoutePanel from '@/components/map/RoutePanel.vue'
import MapTimeline from '@/components/map/MapTimeline.vue'
import { useAppSettings } from '@/composables/useAppSettings'
import { useCampusMap } from './useCampusMap'

const { themeClass, mapHeaderStyle, railDirection } = useAppSettings()
const bubbleClosing = ref(false)
const {
  atlas, overlay, labels, nativeMap, selectedId, following, insets, zoomLevel,
  pinAction, choices, routeTarget, route, expanded, activeBills,
  places, gps, calendar, bills, selection,
  openSearch, toggleOverlay, switchCampus, setCategory, copyShuttleLink, onMarkerTap, choose,
  toggleBills, closeBills, selectCell, showPlaceBills, saveQuickLedger, openLedgerDetail
} = useCampusMap()

watch(
  pinAction,
  (next, previous) => {
    if (next) bubbleClosing.value = false
    else if (previous) bubbleClosing.value = true
  },
  { flush: 'sync' }
)
</script>

<style scoped lang="scss" src="./map.scss"></style>
