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
import IconAccountGroup from 'vue-material-design-icons/AccountGroup.vue'

const props = defineProps<{
	/** The chart node to render */
	chartData: ChartNode
}>()

const route = useRoute()

const reportsSummary = computed(() => {
	const { directReports, totalReports } = props.chartData
	if (!directReports) {
		return ''
	}
	const direct = n('contacts', '%n report', '%n reports', directReports)
	return totalReports > directReports
		? t('contacts', '{direct} · {total} total', { direct, total: totalReports })
		: direct
})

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
			<IconAccountGroup :size="18" />
			<span class="org-chart-department__name">{{ chartData.fullName }}</span>
			<span class="org-chart-department__count">{{ chartData.departmentSize }}</span>
		</div>
		<router-link
			v-if="chartData.lead"
			class="org-chart-department__lead"
			:to="contactRoute(chartData.lead.key)">
			<NcAvatar
				disableTooltip
				isNoUser
				:displayName="chartData.lead.fullName"
				:url="avatarUrl(chartData.lead)"
				:size="40" />
			<span class="org-chart-department__text">
				<span class="org-chart-department__badge">{{ t('contacts', 'Lead') }}</span>
				<span class="org-chart-department__lead-name">{{ chartData.lead.fullName }}</span>
			</span>
		</router-link>
		<router-link
			v-for="member in chartData.members"
			:key="member.uid"
			class="org-chart-department__member"
			:to="contactRoute(member.key)">
			<NcAvatar
				disableTooltip
				isNoUser
				:displayName="member.fullName"
				:url="avatarUrl(member)"
				:size="28" />
			<span class="org-chart-department__text">
				<span class="org-chart-department__member-name">{{ member.fullName }}</span>
				<span v-if="member.title" class="org-chart-department__title">{{ member.title }}</span>
			</span>
		</router-link>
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
		<span class="org-chart-person__text">
			<span class="org-chart-person__name">{{ chartData.fullName }}</span>
			<span v-if="chartData.title" class="org-chart-person__title">{{ chartData.title }}</span>
			<span v-if="reportsSummary" class="org-chart-person__reports">{{ reportsSummary }}</span>
		</span>
	</router-link>
</template>

<style lang="scss" scoped>
%ellipsis {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.inner-box {
	box-sizing: border-box;
	border-radius: var(--border-radius-container-large, var(--border-radius-large));
}

.inner-box-highlight {
	outline: 2px solid var(--color-primary-element);
	outline-offset: -2px;
}

.org-chart-person {
	display: flex;
	align-items: center;
	gap: calc(var(--default-grid-baseline) * 3);
	height: 84px;
	padding: calc(var(--default-grid-baseline) * 3);
	border: 1px solid var(--color-border);
	background-color: var(--color-main-background);
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
	color: var(--color-main-text);

	&:hover {
		border-color: var(--color-border-maxcontrast);
	}

	&__text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	&__name {
		@extend %ellipsis;
		font-weight: bold;
	}

	&__title,
	&__reports {
		@extend %ellipsis;
		color: var(--color-text-maxcontrast);
	}

	&__reports {
		font-size: var(--font-size-small, 13px);
	}
}

.org-chart-department {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline);
	padding: calc(var(--default-grid-baseline) * 2);
	background-color: var(--color-background-dark);
	color: var(--color-main-text);

	&__header {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 2);
		height: 32px;
		padding-inline: calc(var(--default-grid-baseline) * 2);
		color: var(--color-text-maxcontrast);
	}

	&__name {
		@extend %ellipsis;
		flex: 1;
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	&__count {
		padding-inline: calc(var(--default-grid-baseline) * 2);
		border-radius: var(--border-radius-pill);
		background-color: var(--color-main-background);
	}

	&__lead,
	&__member {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 2);
		border-radius: var(--border-radius-element, var(--border-radius-large));
		color: var(--color-main-text);
	}

	&__lead {
		height: 60px;
		padding: calc(var(--default-grid-baseline) * 2);
		margin-bottom: var(--default-grid-baseline);
		border: 1px solid var(--color-border);
		background-color: var(--color-main-background);
	}

	&__member {
		height: 44px;
		padding-inline: calc(var(--default-grid-baseline) * 2);

		&:hover {
			background-color: var(--color-background-hover);
		}
	}

	&__text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	&__badge {
		color: var(--color-primary-element);
		font-size: 11px;
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	&__lead-name {
		@extend %ellipsis;
		font-weight: bold;
	}

	&__member-name {
		@extend %ellipsis;
	}

	&__title {
		@extend %ellipsis;
		color: var(--color-text-maxcontrast);
		font-size: var(--font-size-small, 13px);
	}
}
</style>
