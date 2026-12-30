<!--
  - SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<template>
	<AppContent :aria-label="t('contacts', 'Organization chart')">
		<OrgChart :data="transformData" />
	</AppContent>
</template>

<script>
import { NcAppContent as AppContent } from '@nextcloud/vue'
import OrgChart from '../OrgChart.vue'
import logger from '../../services/logger.js'
import { buildChart, DEPARTMENT_SEPARATOR, getChartHeads } from '../../utils/orgChart.ts'

export default {
	name: 'ChartContent',
	components: {
		AppContent,
		OrgChart,
	},

	props: {
		contactsList: {
			type: Object,
			required: true,
		},
	},

	data() {
		return {
			data: [],
			searchQuery: '',
		}
	},

	computed: {
		transformData() {
			// A manager is looked up in the address book of their report
			const peopleByAddressbook = new Map()
			for (const key of Object.keys(this.contactsList)) {
				const contact = this.contactsList[key]
				const people = peopleByAddressbook.get(contact.addressbook.id) ?? new Map()
				people.set(contact.uid, {
					uid: contact.uid,
					managerUid: contact.managersName,
					departments: contact.departments.map((path) => path.join(DEPARTMENT_SEPARATOR)),
					key: contact.key,
					fullName: contact.displayName,
					title: contact.title,
					org: contact.org,
					photoUrl: `${contact.url}?photo`,
				})
				peopleByAddressbook.set(contact.addressbook.id, people)
			}

			const charts = [...peopleByAddressbook.values()]
				.flatMap((people) => getChartHeads(people).map((head) => buildChart(people, head)))
			// Debugging logs to figure out why a graph might not show. Leave this in place until the logic is bulletproof
			logger.debug('Org charts', {
				charts: charts.map((nodes, index) => nodes.map((n) => `list ${index} ${n.nodeId} (${n.fullName}) -> ${n.parentNodeId}`)),
			})
			return charts
		},
	},
}
</script>
