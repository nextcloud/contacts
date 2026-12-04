/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ICAL from 'ical.js'

jest.mock('@nextcloud/vue', () => ({ NcButton: {}, NcSelect: {}, NcTextField: {} }), { virtual: true })
jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn((app, key, fallback) => fallback) }))
jest.mock('../../../src/components/Properties/PropertyDateTime.vue', () => ({}))
jest.mock('../../../src/components/Properties/PropertyMultipleText.vue', () => ({}))
jest.mock('../../../src/components/Properties/PropertySelect.vue', () => ({}))
jest.mock('../../../src/components/Properties/PropertyText.vue', () => ({}))
jest.mock('../../../src/components/Actions/ActionCopyNtoFN.vue', () => ({}))
jest.mock('../../../src/components/Actions/NcActionToggleYear.vue', () => ({}))
jest.mock('../../../src/mixins/OrgChartsMixin.js', () => ({}))

// eslint-disable-next-line import/first
import ContactDetailsProperty from '../../../src/components/ContactDetails/ContactDetailsProperty.vue'

const { get: getValue, set: setValue } = ContactDetailsProperty.computed.value

function parseNProperty(vcardText) {
	const comp = new ICAL.Component(ICAL.parse(vcardText))
	return comp.getFirstProperty('n')
}

describe('ContactDetailsProperty structured N value handling', () => {
	test('displays multiple middle names separated by spaces instead of commas', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }

		expect(getValue.call(vm)).toEqual(['Last', 'First', 'Middle1 Middle2', 'Pre.', 'Suff.'])
	})

	test('preserves multi-value additional names when updating another N component', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }

		const current = getValue.call(vm)
		current[1] = 'UpdatedFirst'
		setValue.call(vm, current)

		expect(property.toICALString()).toBe('N:Last;UpdatedFirst;Middle1,Middle2;Pre.;Suff.')
		expect(getValue.call(vm)).toEqual(['Last', 'UpdatedFirst', 'Middle1 Middle2', 'Pre.', 'Suff.'])
	})
})
