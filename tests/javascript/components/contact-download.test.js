/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

jest.mock('@nextcloud/browser-storage', () => {
	const storage = { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }
	const builder = { persist: () => builder, clearOnLogout: () => builder, build: () => storage }
	return { getBuilder: () => builder }
})
jest.mock('@nextcloud/initial-state', () => ({
	loadState: jest.fn((app, key, fallback) => fallback),
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (path) => path,
	generateRemoteUrl: (path) => path,
	generateOcsUrl: (path) => path,
	imagePath: (app, path) => path,
}))
jest.mock('downloadjs', () => jest.fn())
jest.mock('ical.js', () => ({ design: { vcard: {}, vcard3: {} } }))
jest.mock('../../../src/components/ContactDetails/ContactDetailsAddNewProp.vue', () => ({ default: {} }))
jest.mock('../../../src/components/ContactDetails/ContactDetailsAvatar.vue', () => ({ default: {} }))
jest.mock('../../../src/components/ContactDetails/ContactDetailsProperty.vue', () => ({ default: {} }))
jest.mock('../../../src/components/DetailsHeader.vue', () => ({ default: {} }))
jest.mock('../../../src/components/Properties/PropertyGroups.vue', () => ({ default: {} }))
jest.mock('../../../src/components/Properties/PropertyRev.vue', () => ({ default: {} }))
jest.mock('../../../src/components/Properties/PropertySelect.vue', () => ({ default: {} }))
jest.mock('../../../src/models/rfcProps.js', () => ({ default: { properties: {}, fieldOrder: [] } }))
jest.mock('../../../src/services/isTalkEnabled.js', () => ({ default: false }))
jest.mock('../../../src/services/validate.js', () => ({ default: jest.fn() }))

jest.mock('@mdi/svg/svg/cancel.svg?raw', () => ({ default: '' }), { virtual: true })
jest.mock('@mdi/svg/svg/delete-outline.svg', () => ({ default: '' }), { virtual: true })

import download from 'downloadjs'
import ContactDetails from '../../../src/components/ContactDetails.vue'

const details = ContactDetails.default || ContactDetails

describe('Contact download', () => {
	test('names the file after the contact', () => {
		const contact = { displayName: 'Jane Doe', dav: { data: 'BEGIN:VCARD\r\nEND:VCARD\r\n' } }

		details.methods.downloadContact.call({ contact })

		expect(download).toHaveBeenCalledWith(expect.any(Blob), 'Jane Doe.vcf', 'text/vcard')
		expect(download.mock.calls[0][0].size).toBe(24)
	})
})
