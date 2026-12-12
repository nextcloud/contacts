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
	test('displays multiple middle names separated by comma and space', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }

		expect(getValue.call(vm)).toEqual(['Last', 'First', 'Middle1, Middle2', 'Pre.', 'Suff.'])
	})

	test('preserves multi-value additional names when updating another N component', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }

		const current = getValue.call(vm)
		current[1] = 'UpdatedFirst'
		setValue.call(vm, current)

		expect(property.toICALString()).toBe('N:Last;UpdatedFirst;Middle1,Middle2;Pre.;Suff.')
		expect(getValue.call(vm)).toEqual(['Last', 'UpdatedFirst', 'Middle1, Middle2', 'Pre.', 'Suff.'])
	})

	test('splits comma-separated edits back into multi-value vCard components and keeps spaces as single values', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }

		const current = getValue.call(vm)
		current[2] = 'Middle1, Middle2, Middle3'
		setValue.call(vm, current)

		expect(property.toICALString()).toBe('N:Last;First;Middle1,Middle2,Middle3;Pre.;Suff.')
		expect(getValue.call(vm)).toEqual(['Last', 'First', 'Middle1, Middle2, Middle3', 'Pre.', 'Suff.'])

		const withSpace = getValue.call(vm)
		withSpace[2] = 'Mary Ann'
		setValue.call(vm, withSpace)

		expect(property.toICALString()).toBe('N:Last;First;Mary Ann;Pre.;Suff.')
		expect(getValue.call(vm)).toEqual(['Last', 'First', 'Mary Ann', 'Pre.', 'Suff.'])
	})

	test('ignores empty entries when editing comma-separated name components', () => {
		const property = parseNProperty('BEGIN:VCARD\r\nVERSION:4.0\r\nN:Last;First;Middle1,Middle2;Pre.;Suff.\r\nEND:VCARD')
		const vm = { property, propName: 'n' }
		const current = getValue.call(vm)
		current[2] = ', Mary Ann, '
		current[3] = ', , '
		setValue.call(vm, current)

		expect(property.toICALString()).toBe('N:Last;First;Mary Ann;;Suff.')
	})

	test('preserves the structure of a multi-value address when updating another component', () => {
		const card = new ICAL.Component(ICAL.parse('BEGIN:VCARD\r\nVERSION:4.0\r\nADR:;;Main Street,Unit 5;Town;;;\r\nEND:VCARD'))
		const property = card.getFirstProperty('adr')
		const vm = { property, propName: 'adr' }
		const current = getValue.call(vm)

		expect(current[2]).toEqual(['Main Street', 'Unit 5'])
		setValue.call(vm, current.map((part, index) => index === 3 ? 'New Town' : part))

		expect(property.toICALString()).toBe('ADR:;;Main Street,Unit 5;New Town;;;')
	})

	test('preserves a list of unstructured property values', () => {
		const card = new ICAL.Component(ICAL.parse('BEGIN:VCARD\r\nVERSION:4.0\r\nCATEGORIES:Work,Personal\r\nEND:VCARD'))
		const property = card.getFirstProperty('categories')
		const vm = { property, propName: 'categories' }

		expect(getValue.call(vm)).toEqual(['Work', 'Personal'])
		setValue.call(vm, ['Work', 'Family'])

		expect(property.toICALString()).toBe('CATEGORIES:Work,Family')
	})
})
