/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ICAL from 'ical.js'
import PropertyDateTime from '../../../src/components/Properties/PropertyDateTime.vue'

jest.mock('@nextcloud/vue', () => ({
	NcDateTimePicker: { template: '<div />' },
	NcSelect: { template: '<div />' },
	NcTextField: { template: '<div />' },
}))

describe('PropertyDateTime', () => {
	test('parses a string date value as VCardTime', () => {
		const result = PropertyDateTime.computed.vcardTimeLocalValue.call({
			localValue: '20200605',
			propType: 'date',
		})

		expect(result).toBeInstanceOf(ICAL.VCardTime)
		expect(result.year).toBe(2020)
		expect(result.month).toBe(6)
		expect(result.day).toBe(5)
	})
})
