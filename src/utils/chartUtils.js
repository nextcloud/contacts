/**
 * SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export function otherContacts({ $store, self }) {
	return $store.getters.getSortedContacts.filter(({ key }) => {
		const contact = $store.getters.getContact(key)
		return contact.addressbook.id === self.addressbook.id && contact.uid !== self.uid
	})
}
