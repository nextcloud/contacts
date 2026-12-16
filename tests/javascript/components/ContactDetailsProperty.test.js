/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ICAL from 'ical.js'
import ContactDetailsProperty from '../../../src/components/ContactDetails/ContactDetailsProperty.vue'

const component = ContactDetailsProperty.default || ContactDetailsProperty

const relatedProperty = (line) => {
	const vcard = `BEGIN:VCARD\nVERSION:4.0\nFN:John Example\n${line}\nEND:VCARD`
	return new ICAL.Component(ICAL.parse(vcard)).getFirstProperty('related')
}

const propTypeFor = (property, propModel = {}) => component.computed.propType.call({
	property,
	propModel,
})

describe('ContactDetailsProperty', () => {
	test('honours an explicit text value type', () => {
		const property = relatedProperty('RELATED;TYPE=SPOUSE;VALUE=text:Jane Example')

		expect(propTypeFor(property)).toBe('text')
	})

	test('keeps the default uri value type', () => {
		const property = relatedProperty('RELATED;TYPE=SPOUSE:https://example.com/jane')

		expect(propTypeFor(property)).toBe('uri')
	})

	test('keeps forced model types first', () => {
		const property = relatedProperty('RELATED;TYPE=SPOUSE;VALUE=text:Jane Example')

		expect(propTypeFor(property, { force: 'date' })).toBe('date')
	})
})
