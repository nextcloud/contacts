/**
 * SPDX-FileCopyrightText: 2027 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

jest.mock('@nextcloud/vue', () => ({}), { virtual: true })
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showError: jest.fn(), showSuccess: jest.fn() }), { virtual: true })
jest.mock('downloadjs', () => jest.fn())
jest.mock('../../../src/components/AppNavigation/Settings/SettingsAddressbookShare.vue', () => ({}))
jest.mock('../../../src/services/logger.js', () => ({ __esModule: true, default: { error: jest.fn() } }))
jest.mock('../../../src/store/principals.js', () => ({}))

// eslint-disable-next-line import/first
import axios from '@nextcloud/axios'
// eslint-disable-next-line import/first
import { showError } from '@nextcloud/dialogs'
// eslint-disable-next-line import/first
import download from 'downloadjs'
// eslint-disable-next-line import/first
import SettingsAddressbook from '../../../src/components/AppNavigation/Settings/SettingsAddressbook.vue'

const { downloadAddressbook } = SettingsAddressbook.methods

/**
 * Build a component context for an address book created as "contacts".
 *
 * @param {string} displayName the current name of the address book
 * @return {object}
 */
function context(displayName) {
	return {
		addressbook: { displayName, url: '/remote.php/dav/addressbooks/users/alice/contacts/' },
		downloadLoading: false,
	}
}

describe('SettingsAddressbook.downloadAddressbook', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.useFakeTimers({ now: new Date(2027, 0, 2, 12) })
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	test('names the file after the current address book name and the date', async () => {
		const vcf = new Blob(['BEGIN:VCARD\r\nEND:VCARD\r\n'])
		axios.get.mockResolvedValue({ data: vcf })

		await downloadAddressbook.call(context('Family'))

		expect(axios.get).toHaveBeenCalledWith(
			'/remote.php/dav/addressbooks/users/alice/contacts/?export',
			{ responseType: 'blob' },
		)
		expect(download).toHaveBeenCalledWith(vcf, 'Family-2027-01-02.vcf', 'text/vcard')
		expect(showError).not.toHaveBeenCalled()
	})

	test('keeps characters the server strips from its file name', async () => {
		axios.get.mockResolvedValue({ data: new Blob([]) })

		await downloadAddressbook.call(context('Müller & العائلة'))

		expect(download).toHaveBeenCalledWith(expect.any(Blob), 'Müller & العائلة-2027-01-02.vcf', 'text/vcard')
	})

	test('shows an error and downloads nothing when the export fails', async () => {
		axios.get.mockRejectedValue(new Error('Request failed with status code 500'))
		const vm = context('Family')

		await downloadAddressbook.call(vm)

		expect(download).not.toHaveBeenCalled()
		expect(showError).toHaveBeenCalledTimes(1)
		expect(vm.downloadLoading).toBe(false)
	})

	test('is loading until the export has arrived', async () => {
		let resolve
		axios.get.mockReturnValue(new Promise((r) => { resolve = r }))
		const vm = context('Family')

		const downloading = downloadAddressbook.call(vm)
		expect(vm.downloadLoading).toBe(true)

		resolve({ data: new Blob([]) })
		await downloading
		expect(vm.downloadLoading).toBe(false)
	})
})
