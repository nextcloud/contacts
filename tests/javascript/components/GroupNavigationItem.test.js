/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

jest.mock('@nextcloud/vue', () => ({
	NcActionButton: { template: '<div><slot /></div>' },
	NcActionInput: { template: '<div><slot /></div>' },
	NcAppNavigationItem: { template: '<div><slot /></div>' },
	NcLoadingIcon: {},
	NcCounterBubble: {},
}))
jest.mock('@nextcloud/dialogs', () => ({ showError: jest.fn(), showWarning: jest.fn() }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn() }))
jest.mock('downloadjs', () => jest.fn())
jest.mock('vue-material-design-icons/AccountMultiple.vue', () => ({}))
jest.mock('vue-material-design-icons/AccountMultipleOutline.vue', () => ({}))
jest.mock('vue-material-design-icons/EmailOutline.vue', () => ({}))
jest.mock('vue-material-design-icons/FolderEditOutline.vue', () => ({}))
jest.mock('vue-material-design-icons/Plus.vue', () => ({}))
jest.mock('vue-material-design-icons/TrashCanOutline.vue', () => ({}))
jest.mock('vue-material-design-icons/TrayArrowDown.vue', () => ({}))
jest.mock('../../../src/services/logger.js', () => ({
	__esModule: true,
	default: { error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}))

import { showWarning } from '@nextcloud/dialogs'
import GroupNavigationItem from '../../../src/components/AppNavigation/GroupNavigationItem.vue'

const component = GroupNavigationItem.default || GroupNavigationItem

describe('GroupNavigationItem emailGroup', () => {
	test('skips contacts that are not in the store when an address book is disabled', () => {
		const contacts = {
			available: {
				email: 'Jane Example <jane@example.com>',
				fullName: 'Jane Example',
			},
			withoutEmail: {
				email: null,
				fullName: 'No Email',
			},
		}
		const group = { contacts: ['missing', 'withoutEmail', 'available'] }

		const emails = component.methods.getGroupEmails(contacts, group)

		expect(emails).toEqual(['Jane Example <jane@example.com>'])
	})
})

describe('GroupNavigationItem downloadGroup', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	test('skips contacts that are not in the store when an address book is disabled', () => {
		const addressbookMultigetExport = jest.fn().mockResolvedValue([{ body: 'BEGIN:VCARD\nEND:VCARD' }])
		const vm = {
			contacts: {
				available: {
					addressbook: {
						id: 'addressbook',
						dav: { addressbookMultigetExport },
					},
					url: '/contacts/available.vcf',
				},
			},
			downloadVcardPromise: jest.fn(),
		}
		const group = { name: 'Team', contacts: ['missing', 'available'] }

		component.methods.downloadGroup.call(vm, group)

		expect(addressbookMultigetExport).toHaveBeenCalledWith(['/contacts/available.vcf'])
		expect(vm.downloadVcardPromise).toHaveBeenCalledTimes(1)
		expect(showWarning).not.toHaveBeenCalled()
	})

	test('does not download an empty vCard when every group member is hidden', () => {
		const vm = {
			contacts: {},
			downloadVcardPromise: jest.fn(),
		}
		const group = { name: 'Team', contacts: ['missing1', 'missing2'] }

		component.methods.downloadGroup.call(vm, group)

		expect(vm.downloadVcardPromise).not.toHaveBeenCalled()
		expect(showWarning).toHaveBeenCalledWith('No visible contacts in this group')
	})
})
