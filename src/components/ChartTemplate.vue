<!--
  - SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { ChartMember, ChartNode } from '../utils/orgChart.ts'

import { n, t } from '@nextcloud/l10n'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import NcAvatar from '@nextcloud/vue/components/NcAvatar'
import NcButton from '@nextcloud/vue/components/NcButton'
import IconAccountGroupOutline from 'vue-material-design-icons/AccountGroupOutline.vue'
import IconChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import IconChevronUp from 'vue-material-design-icons/ChevronUp.vue'
import { departmentName } from '../utils/orgChart.ts'

const props = defineProps<{
	/** The chart node to render */
	chartData: ChartNode
	/** The sub-nodes currently shown, shared by every node of the chart */
	openNodeIds: ReadonlySet<string>
	/** Show or hide a sub-node */
	onToggle: (nodeId: string) => void
}>()

const route = useRoute()

const reportsSummary = computed(() => {
	const { directReports, totalReports } = props.chartData
	if (!directReports) {
		return ''
	}
	const direct = n('contacts', '%n report', '%n reports', directReports)
	return totalReports > directReports
		? t('contacts', '{direct} · {total} people', { direct, total: totalReports })
		: direct
})

const departmentSize = computed(() => n('contacts', '%n person', '%n people', props.chartData.departmentSize))

// The lead first, then the members
const rows = computed(() => props.chartData.lead
	? [{ ...props.chartData.lead, isLead: true }, ...props.chartData.members.map((member) => ({ ...member, isLead: false }))]
	: [])

/**
 * Label of the button showing the department or reports of a member
 *
 * @param row The member
 */
function toggleLabel(row: ChartMember) {
	return props.openNodeIds.has(row.subNodeId!)
		? t('contacts', 'Hide who reports to {name}', { name: row.fullName })
		: t('contacts', 'Show who reports to {name}', { name: row.fullName })
}

/**
 * Route to the contact of a person.
 *
 * @param key The contact key
 */
function contactRoute(key: string) {
	return { name: 'contact', params: { selectedGroup: route.params.selectedChart, selectedContact: key } }
}

/**
 * The avatar image of a person, if any.
 *
 * @param person The person
 */
function avatarUrl(person: ChartMember | ChartNode) {
	return person.photoUrl ?? undefined
}
</script>

<template>
	<div v-if="chartData.isDepartment" class="org-chart-department inner-box">
		<div class="org-chart-department__header">
			<IconAccountGroupOutline class="org-chart-department__icon" :size="20" />
			<span class="org-chart-department__name" :title="chartData.fullName">{{ departmentName(chartData.fullName) }}</span>
			<span class="org-chart-department__size">{{ departmentSize }}</span>
		</div>
		<div v-for="row in rows" :key="row.uid" class="org-chart-department__row">
			<router-link class="org-chart-department__person" :to="contactRoute(row.key)">
				<NcAvatar
					disableTooltip
					isNoUser
					:displayName="row.fullName"
					:url="avatarUrl(row)"
					:size="32" />
				<span class="org-chart-text">
					<span class="org-chart-text__name">{{ row.fullName }}</span>
					<span v-if="row.title" class="org-chart-text__sub">{{ row.title }}</span>
				</span>
			</router-link>
			<span v-if="row.isLead" class="org-chart-department__lead">{{ t('contacts', 'Lead') }}</span>
			<NcButton
				v-else-if="row.subNodeId"
				variant="tertiary"
				size="small"
				:aria-label="toggleLabel(row)"
				:title="toggleLabel(row)"
				:aria-expanded="openNodeIds.has(row.subNodeId) ? 'true' : 'false'"
				@click.stop="onToggle(row.subNodeId)">
				<template #icon>
					<IconChevronUp v-if="openNodeIds.has(row.subNodeId)" :size="20" />
					<IconChevronDown v-else :size="20" />
				</template>
			</NcButton>
		</div>
	</div>

	<router-link
		v-else
		class="org-chart-person inner-box"
		:to="contactRoute(chartData.key!)">
		<NcAvatar
			disableTooltip
			isNoUser
			:displayName="chartData.fullName"
			:url="avatarUrl(chartData)"
			:size="44" />
		<span class="org-chart-text">
			<span class="org-chart-text__name">{{ chartData.fullName }}</span>
			<span v-if="chartData.title" class="org-chart-text__sub">{{ chartData.title }}</span>
			<span v-if="reportsSummary" class="org-chart-text__sub">{{ reportsSummary }}</span>
		</span>
	</router-link>
</template>

<style lang="scss" scoped>
.inner-box {
	box-sizing: border-box;
	overflow: hidden;
	border: 1px solid var(--color-border-dark);
	border-radius: var(--border-radius-container, var(--border-radius-large));
	background-color: var(--color-main-background);
	color: var(--color-main-text);
}

.inner-box-highlight {
	border: 2px solid var(--color-primary-element);
}

.org-chart-text {
	display: flex;
	flex-direction: column;
	min-width: 0;
	line-height: 1.35;

	&__name,
	&__sub {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__name {
		font-weight: var(--font-weight-element, 500);
	}

	&__sub {
		color: var(--color-text-maxcontrast);
		font-size: var(--font-size-small, 13px);
	}
}

.org-chart-person {
	display: flex;
	align-items: center;
	gap: calc(var(--default-grid-baseline) * 3);
	height: 80px;
	padding: calc(var(--default-grid-baseline) * 3);

	&:hover {
		background-color: var(--color-background-hover);
	}
}

.org-chart-department {
	&__header {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 2);
		height: 46px;
		padding-inline: calc(var(--default-grid-baseline) * 3);
		border-bottom: 1px solid var(--color-border);
	}

	&__icon {
		color: var(--color-text-maxcontrast);
	}

	&__name {
		flex: 1;
		overflow: hidden;
		font-weight: var(--font-weight-heading, 600);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__size {
		color: var(--color-text-maxcontrast);
		font-size: var(--font-size-small, 13px);
	}

	&__row {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 2);
		height: 54px;
		padding-inline: calc(var(--default-grid-baseline) * 3);
		color: var(--color-main-text);

		& + & {
			border-top: 1px solid var(--color-border);
		}

		&:hover {
			background-color: var(--color-background-hover);
		}
	}

	&__person {
		display: flex;
		flex: 1;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 2.5);
		min-width: 0;
		height: 100%;
		color: var(--color-main-text);
	}

	&__lead {
		flex-shrink: 0;
		margin-inline-start: auto;
		padding-inline: calc(var(--default-grid-baseline) * 2);
		border-radius: var(--border-radius-small, 4px);
		background-color: var(--color-background-dark);
		font-size: 12px;
		font-weight: var(--font-weight-element, 500);
		line-height: 20px;
	}
}
</style>
