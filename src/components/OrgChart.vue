<!--
  - SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { ChartNode } from '../utils/orgChart.ts'

import { getCanonicalLocale, t } from '@nextcloud/l10n'
import * as d3 from 'd3'
import { OrgChart } from 'd3-org-chart'
import { computed, createApp, onMounted, ref, useTemplateRef, watch } from 'vue'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcSelect from '@nextcloud/vue/components/NcSelect'
import IconArrowCollapseAll from 'vue-material-design-icons/ArrowCollapseAll.vue'
import IconArrowExpandAll from 'vue-material-design-icons/ArrowExpandAll.vue'
import IconFitToScreenOutline from 'vue-material-design-icons/FitToScreenOutline.vue'
import IconMagnifyMinusOutline from 'vue-material-design-icons/MagnifyMinusOutline.vue'
import IconMagnifyPlusOutline from 'vue-material-design-icons/MagnifyPlusOutline.vue'
import ChartTemplate from './ChartTemplate.vue'
import LegacyGlobalMixin from '../mixins/LegacyGlobalMixin.js'
import router from './../router/index.js'

const props = withDefaults(defineProps<{
	/** One list of nodes per chart */
	data?: ChartNode[][]
}>(), {
	data: () => [],
})

type ChartNodeState = ChartNode & { rendered?: HTMLElement, _highlighted?: boolean, _upToTheRootHighlighted?: boolean }

const container = useTemplateRef<HTMLDivElement>('container')
const selected = ref(0)
const expandedAll = ref(false)
let chart: OrgChart<ChartNodeState> | null = null

const charts = computed(() => props.data
	.map((nodes, index) => {
		const head = nodes.find((node) => node.parentNodeId === null)!
		return { id: index, label: head.org ? `${head.org} (${head.fullName})` : head.fullName }
	})
	.sort((a, b) => a.label.localeCompare(b.label, getCanonicalLocale(), { sensitivity: 'base' })))

const selectedChart = computed({
	get: () => charts.value.find((option) => option.id === selected.value),
	set: (option) => {
		selected.value = option?.id ?? 0
	},
})

// Sizes of the cards rendered by ChartTemplate
const NODE_WIDTH = 240
const PERSON_HEIGHT = 84
const DEPARTMENT_BASE_HEIGHT = 120
const DEPARTMENT_MEMBER_HEIGHT = 48

/**
 * Height of a node, a department column grows with its members.
 *
 * @param node The chart node
 */
function nodeHeight(node: ChartNode) {
	return node.isDepartment ? DEPARTMENT_BASE_HEIGHT + node.members.length * DEPARTMENT_MEMBER_HEIGHT : PERSON_HEIGHT
}

/**
 * Draw the selected chart.
 */
function render() {
	const nodes = props.data[selected.value]
	if (!nodes?.length || !container.value) {
		return
	}
	chart ??= new OrgChart<ChartNodeState>()
	expandedAll.value = false

	chart
		.container(container.value as unknown as string)
		.data(nodes.map((node) => ({ ...node })))
		.compact(false)
		.nodeWidth(() => NODE_WIDTH)
		.nodeHeight((d) => nodeHeight(d.data))
		.childrenMargin(() => 56)
		.siblingsMargin(() => 20)
		.neighbourMargin(() => 40)
		.nodeContent(() => '')
		.buttonContent(({ node }) => `<div class="org-chart-expand">${node.children ? '−' : '+'} ${node.data._directSubordinatesPaging}</div>`)
		.nodeUpdate(function(this: SVGGElement, d) {
			// Render the vue component of each node once
			const containerHTMLElement = this.querySelector('.node-foreign-object-div')
			if (containerHTMLElement) {
				if (!d.data.rendered) {
					const app = createApp(ChartTemplate, { chartData: d.data })
					app.use(router)
					app.mixin(LegacyGlobalMixin)
					d.data.rendered = document.createElement('div')
					app.mount(d.data.rendered)
				}
				containerHTMLElement.appendChild(d.data.rendered)
			}

			d3.select(this)
				.select('.inner-box')
				.classed('inner-box-highlight', !!(d.data._highlighted || d.data._upToTheRootHighlighted))
		})
		.linkUpdate(function(this: SVGPathElement, d) {
			d3.select(this)
				.attr('stroke', d.data._upToTheRootHighlighted ? 'var(--color-primary-element)' : 'var(--color-border-maxcontrast)')
				.attr('stroke-width', d.data._upToTheRootHighlighted ? 2 : 1.5)
			if (d.data._upToTheRootHighlighted) {
				d3.select(this).raise()
			}
		})
		.onNodeClick((d) => {
			const highlighted = chart!.data()?.find((item) => item.nodeId === d.id)?._upToTheRootHighlighted
			chart!.clearHighlighting()
			if (!highlighted) {
				chart!.setUpToTheRootHighlighted(d.id).render()
			}
		})
		.initialZoom(1)
		.render()
}

/**
 * Open or close every node.
 */
function toggleAll() {
	expandedAll.value = !expandedAll.value
	if (expandedAll.value) {
		chart?.expandAll()
	} else {
		chart?.collapseAll()
	}
	chart?.fit()
}

watch(() => props.data, render)
watch(selected, render)
onMounted(render)
</script>

<template>
	<div class="org-chart">
		<div class="org-chart__header">
			<h2 class="org-chart__title">
				{{ t('contacts', 'Organization chart') }}
			</h2>
			<NcSelect
				v-if="charts.length > 1"
				v-model="selectedChart"
				class="org-chart__select"
				:aria-label-combobox="t('contacts', 'Select chart')"
				:options="charts"
				:clearable="false"
				:searchable="false"
				label="label" />
		</div>
		<div class="org-chart__toolbar" role="toolbar" :aria-label="t('contacts', 'Chart controls')">
			<NcButton
				variant="tertiary"
				:aria-label="t('contacts', 'Zoom in')"
				:title="t('contacts', 'Zoom in')"
				@click="chart?.zoomIn()">
				<template #icon>
					<IconMagnifyPlusOutline :size="20" />
				</template>
			</NcButton>
			<NcButton
				variant="tertiary"
				:aria-label="t('contacts', 'Zoom out')"
				:title="t('contacts', 'Zoom out')"
				@click="chart?.zoomOut()">
				<template #icon>
					<IconMagnifyMinusOutline :size="20" />
				</template>
			</NcButton>
			<NcButton
				variant="tertiary"
				:aria-label="t('contacts', 'Fit to screen')"
				:title="t('contacts', 'Fit to screen')"
				@click="chart?.fit()">
				<template #icon>
					<IconFitToScreenOutline :size="20" />
				</template>
			</NcButton>
			<NcButton
				variant="tertiary"
				:aria-label="expandedAll ? t('contacts', 'Collapse all') : t('contacts', 'Expand all')"
				:title="expandedAll ? t('contacts', 'Collapse all') : t('contacts', 'Expand all')"
				@click="toggleAll">
				<template #icon>
					<IconArrowCollapseAll v-if="expandedAll" :size="20" />
					<IconArrowExpandAll v-else :size="20" />
				</template>
			</NcButton>
		</div>
		<div ref="container" class="org-chart__container" />
	</div>
</template>

<style lang="scss" scoped>
.org-chart {
	position: relative;
	display: flex;
	flex-direction: column;
	height: 100%;

	&__header {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 3);
		min-height: var(--default-clickable-area);
		// Leave room for the navigation toggle
		padding: calc(var(--default-grid-baseline) * 2) calc(var(--default-grid-baseline) * 4) calc(var(--default-grid-baseline) * 2) calc(var(--default-clickable-area) + var(--default-grid-baseline) * 4);
		border-bottom: 1px solid var(--color-border);
	}

	&__title {
		margin: 0;
		font-size: 20px;
	}

	&__select {
		min-width: 280px;
	}

	&__toolbar {
		position: absolute;
		top: calc(var(--default-clickable-area) + var(--default-grid-baseline) * 7);
		inset-inline-end: calc(var(--default-grid-baseline) * 3);
		z-index: 1;
		display: flex;
		gap: var(--default-grid-baseline);
		padding: var(--default-grid-baseline);
		border: 1px solid var(--color-border);
		border-radius: var(--border-radius-container-large, var(--border-radius-large));
		background-color: var(--color-main-background);
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
	}

	&__container {
		flex: 1;
		min-height: 0;
		background-color: var(--color-main-background);

		:deep(svg) {
			height: 100%;
		}

		:deep(.org-chart-expand) {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-width: 36px;
			height: 22px;
			margin: 9px 2px;
			padding-inline: var(--default-grid-baseline);
			border: 1px solid var(--color-border-maxcontrast);
			border-radius: var(--border-radius-pill);
			background-color: var(--color-main-background);
			color: var(--color-text-maxcontrast);
			font-size: 12px;
		}
	}
}
</style>
