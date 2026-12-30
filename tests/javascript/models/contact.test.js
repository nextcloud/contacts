/**
 * SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import Contact from '../../../src/models/contact'

const getPropertyLines = (property, vcard) => {
	return vcard.match(new RegExp(`^${property}[;:].*`, 'gmi'))
}

describe('Test uid getter robustness', () => {

	test('uid is returned as a plain string for a regular UID', () => {
		const contact = new Contact(`
			BEGIN:VCARD
			VERSION:3.0
			UID:123456789-123465-123456-123456789
			FN:Test contact
			END:VCARD`.replace(/\t/gmi, ''),
		{ id: 'addressbook1' })

		expect(contact.uid).toStrictEqual('123456789-123465-123456-123456789')
		expect(typeof contact.key).toStrictEqual('string')
	})

	test('uid does not throw for a value-typed UID (issue #5149)', () => {
		// vCard diagnosed in https://github.com/nextcloud/contacts/issues/5149
		const contact = new Contact(`
			BEGIN:VCARD
			VERSION:3.0
			FN:Foo
			N:Bar;Baz;;;
			UID;VALUE=DATE-TIME:20260203T091857Z
			REV:20260203T091742Z
			END:VCARD`.replace(/\t/gmi, ''),
		{ id: 'addressbook1' })

		expect(typeof contact.uid).toStrictEqual('string')
		expect(typeof contact.key).toStrictEqual('string')
	})

})

describe('Test stripping quotes from TYPE', () => {

	let contact
	let property

	beforeEach(() => {
		contact = new Contact(`
			BEGIN:VCARD
			VERSION:3.0
			UID:123456789-123465-123456-123456789
			FN:Test contact
			END:VCARD`.replace(/\t/gmi, '')
		)
		property = contact.vCard.addPropertyWithValue('TEl', '+00 123 456 789')
	})

	test('Test stripping quotes from SINGLE TYPE', () => {
		property.setParameter('type', ['VOICE'])
		const line = getPropertyLines('TEL', contact.toStringStripQuotes())[0]

		expect(line).toStrictEqual('TEL;TYPE=VOICE:+00 123 456 789')
	})

	test('Test stripping quotes from MULTIPLE TYPES', () => {
		property.setParameter('type', ['WORK', 'VOICE'])
		const line = getPropertyLines('TEL', contact.toStringStripQuotes())[0]

		expect(line).toStrictEqual('TEL;TYPE=WORK,VOICE:+00 123 456 789')
	})

	test('Test stripping quotes from MULTIPLE SPLIT TYPES', () => {
		property.setParameter('type', ['WORK,VOICE'])
		const line = getPropertyLines('TEL', contact.toStringStripQuotes())[0]

		expect(line).toStrictEqual('TEL;TYPE=WORK,VOICE:+00 123 456 789')
	})

	test('Test hasEmail matches any email address case insensitively', () => {
		const contactWithEmails = new Contact(`
			BEGIN:VCARD
			VERSION:3.0
			UID:123456789-123465-123456-123456789
			FN:Test contact
			EMAIL:first@example.com
			EMAIL:Second@Example.com
			END:VCARD`.replace(/\t/gmi, '')
		)

		expect(contactWithEmails.hasEmail('first@example.com')).toBe(true)
		expect(contactWithEmails.hasEmail('second@example.com')).toBe(true)
		expect(contactWithEmails.hasEmail('third@example.com')).toBe(false)
	})

	test('Test stripping quotes from MULTIPLE SPLIT TYPES and MULTIPLE PROPERTIES', () => {
		const property2 = contact.vCard.addPropertyWithValue('TEl', '+99 876 543 210')
		property.setParameter('type', ['WORK,VOICE'])
		property2.setParameter('type', ['HOME'])

		const lines = getPropertyLines('TEL', contact.toStringStripQuotes())

		expect(lines).toStrictEqual([
			'TEL;TYPE=WORK,VOICE:+00 123 456 789',
			'TEL;TYPE=HOME:+99 876 543 210',
		])
	})

})

describe('Test reading an invalid REV', () => {
	test('Does not throw when reading a malformed revision', () => {
		const contact = new Contact(`
			BEGIN:VCARD
			VERSION:3.0
			FN:Test contact
			REV:2026-08-04T10::24Z
			END:VCARD`.replace(/\t/gmi, '')
		)
		expect(contact.rev).toBeNull()
	})

	test('Does not return a text revision', () => {
		const contact = new Contact(`
			BEGIN:VCARD
			VERSION:4.0
			FN:Test contact
			REV;VALUE=TEXT:garbage
			END:VCARD`.replace(/\t/gmi, '')
		)
		expect(contact.rev).toBeNull()
	})

	test('Does not invent a revision', () => {
		const contact = new Contact(`
			BEGIN:VCARD
			VERSION:4.0
			FN:Test contact
			END:VCARD`.replace(/\t/gmi, '')
		)
		expect(contact.rev).toBeNull()
		expect(contact.vCard.hasProperty('rev')).toBe(false)
	})
})
