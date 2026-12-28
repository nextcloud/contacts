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
jest.mock('@nextcloud/dialogs', () => ({ showError: jest.fn() }))

jest.mock('@mdi/svg/svg/cancel.svg?raw', () => ({ default: '' }), { virtual: true })
jest.mock('@mdi/svg/svg/delete-outline.svg', () => ({ default: '' }), { virtual: true })

import { showError } from '@nextcloud/dialogs'
import ContactDetails from '../../../src/components/ContactDetails.vue'

const details = ContactDetails.default || ContactDetails

describe('Birthday calendar exclusion', () => {
	test.each([true, false])('is only offered when the contact can be modified (%s)', (canModifyCard) => {
		const vm = { localContact: { vCard: {} }, canModifyCard }

		expect(details.computed.enableToggleBirthdayExclusion.call(vm)).toBe(canModifyCard)
	})

	test('reports a failed update and restores the contact', async () => {
		const properties = new Set()
		const vm = {
			...details.methods,
			excludeFromBirthdayKey: 'x-nc-exclude-from-birthday-calendar',
			localContact: {
				dav: { data: 'saved' },
				vCard: {
					hasProperty: (name) => properties.has(name),
					addPropertyWithValue: (name) => properties.add(name),
					removeProperty: (name) => properties.delete(name),
				},
			},
			logger: { error: jest.fn() },
			updateContact: jest.fn(async () => {
				vm.localContact.dav.data = 'unsaved'
				throw new Error('Forbidden')
			}),
		}

		await vm.toggleBirthdayExclusionForContact()

		expect(vm.updateContact).toHaveBeenCalled()
		expect(showError).toHaveBeenCalledWith('Unable to update contact')
		expect(properties.size).toBe(0)
		expect(vm.localContact.dav.data).toBe('saved')
	})
})
