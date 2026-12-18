/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ICAL from 'ical.js'
import ActionCopyNtoFN from '../../../src/components/Actions/ActionCopyNtoFN.vue'

jest.mock('@nextcloud/vue', () => ({ NcActionButton: {} }), { virtual: true })
jest.mock('vue-material-design-icons/ContentCopy.vue', () => ({}))

test('copies the given and family names without comma separators', () => {
	const vCard = new ICAL.Component(ICAL.parse('BEGIN:VCARD\r\nVERSION:4.0\r\nN:de la Cruz,Smith;Mary Ann;Jane;;\r\nEND:VCARD'))
	const localContact = { vCard, fullName: '' }
	const component = { localContact, $emit: jest.fn() }

	ActionCopyNtoFN.methods.copyNToFN.call({ component })

	expect(localContact.fullName).toBe('Mary Ann de la Cruz Smith')
	expect(component.$emit).toHaveBeenCalledWith('update')
})
