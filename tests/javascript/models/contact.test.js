/**
 * SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { Buffer } from 'buffer'
import logger from '../../../src/services/logger.js'
import Contact from '../../../src/models/contact'

const getPropertyLines = (property, vcard) => {
	return vcard.match(new RegExp(`^${property}[;:].*`, 'gmi'))
}

describe('Test getPhotoUrl', () => {

	// 1x1 transparent PNG
	const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

	const buildContact = (photoLine, version = '3.0') => new Contact(`
		BEGIN:VCARD
		VERSION:${version}
		UID:123456789-123465-123456-123456789
		FN:Test contact
		${photoLine}
		END:VCARD`.replace(/\t/gmi, ''),
	{ id: 'addressbook1' })

	beforeAll(() => {
		global.URL.createObjectURL = jest.fn((blob) => `blob:${blob.type}`)
	})

	beforeEach(() => {
		jest.spyOn(logger, 'warn').mockImplementation(() => {})
	})

	afterEach(() => {
		logger.warn.mockRestore()
	})

	test('photo with an explicit TYPE parameter', async () => {
		const contact = buildContact(`PHOTO;ENCODING=b;TYPE=png:${pngB64}`)

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/png')
	})

	test('photo without a TYPE parameter is detected from the image data (issue #5401)', async () => {
		const contact = buildContact(`PHOTO;ENCODING=b:${pngB64}`)

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/png')
		expect(logger.warn).not.toHaveBeenCalled()
	})

	test('jpeg photo without a TYPE parameter', async () => {
		const contact = buildContact('PHOTO;ENCODING=b:/9j/4AAQSkZJRgABAQ==')

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/jpeg')
		expect(logger.warn).not.toHaveBeenCalled()
	})

	test.each([
		['gif', Buffer.from('474946383961', 'hex').toString('base64'), 'gif'],
		['svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64'), 'svg+xml'],
		['XML-prefixed svg', Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64'), 'svg+xml'],
		['webp', Buffer.from('524946460000000057454250', 'hex').toString('base64'), 'webp'],
		['avif', Buffer.from('000000006674797061766966', 'hex').toString('base64'), 'avif'],
		['jpeg with DQT marker', Buffer.from('FFD8FFDB00000000', 'hex').toString('base64'), 'jpeg'],
		['jpeg with Exif marker', Buffer.from('FFD8FFE100000000', 'hex').toString('base64'), 'jpeg'],
	])('detects %s photos without a TYPE parameter', async (name, photoB64, expectedType) => {
		const contact = buildContact(`PHOTO;ENCODING=b:${photoB64}`)

		expect(await contact.getPhotoUrl()).toStrictEqual(`blob:image/${expectedType}`)
		expect(logger.warn).not.toHaveBeenCalled()
	})

	test.each([
		['bmp', '424D00000000000000000000'],
		['non-WebP RIFF', '52494646000000004C495354'],
	])('does not detect unsupported %s data as an accepted image type', async (name, photoHex) => {
		const photoB64 = Buffer.from(photoHex, 'hex').toString('base64')
		const contact = buildContact(`PHOTO;ENCODING=b:${photoB64}`)

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/jpeg')
		expect(logger.warn).toHaveBeenCalledWith('Could not detect the photo type from its content, assuming JPEG')
	})

	test('photo of an unknown type falls back to jpeg and warns', async () => {
		// base64 that matches none of the known magic byte signatures
		const contact = buildContact('PHOTO;ENCODING=b:Zm9vYmFyYmF6cXV4')

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/jpeg')
		expect(logger.warn).toHaveBeenCalledWith('Could not detect the photo type from its content, assuming JPEG')
	})

	test('photo from a data uri (vCard 4.0)', async () => {
		const contact = buildContact(`PHOTO:data:image/png;base64,${pngB64}`, '4.0')

		expect(await contact.getPhotoUrl()).toStrictEqual('blob:image/png')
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
