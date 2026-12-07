/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ICAL from 'ical.js'
import ContactDetailsAvatar from '../../../src/components/ContactDetails/ContactDetailsAvatar.vue'

jest.mock('@nextcloud/initial-state', () => ({
	loadState: () => ['Facebook', 'Telegram', 'Gravatar'],
}))
jest.mock('@nextcloud/vue', () => ({}))
jest.mock('@nextcloud/dialogs', () => ({}))
jest.mock('@mattkrick/sanitize-svg', () => jest.fn())
jest.mock('vue-cropperjs', () => ({}))

function supportedSocial(properties) {
	const vCard = new ICAL.Component(ICAL.parse([
		'BEGIN:VCARD',
		'VERSION:3.0',
		'UID:avatar-test',
		'FN:Test contact',
		...properties,
		'END:VCARD',
	].join('\r\n')))

	return ContactDetailsAvatar.computed.supportedSocial.call({
		contact: { vCard },
		capitalize: ContactDetailsAvatar.methods.capitalize,
	})
}

describe('Social avatar sources', () => {
	test.each([
		'X-SOCIALPROFILE;x-user=+491700000000;x-displayname=Name;x-teamidentifier=57T9237FN3;x-bundleidentifiers=net.whatsapp.WhatsApp:x-apple:+491700000000',
		'IMPP:xmpp:test@example.invalid',
	])('ignores a property without TYPE: %s', (property) => {
		const result = supportedSocial([property])

		expect(result).toEqual([])
	})

	test('keeps supported sources alongside untyped and unsupported properties', () => {
		const result = supportedSocial([
			'X-SOCIALPROFILE:x-apple:+491700000000',
			'IMPP:xmpp:test@example.invalid',
			'X-SOCIALPROFILE;TYPE=FACEBOOK:https://facebook.com/test',
			'IMPP;TYPE=telegram:https://t.me/test',
			'X-SOCIALPROFILE;TYPE=UNKNOWN:https://example.invalid/test',
			'EMAIL:test@example.invalid',
		])

		expect(result).toEqual(['Facebook', 'Telegram', 'Gravatar'])
	})
})
