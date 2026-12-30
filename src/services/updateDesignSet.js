/**
 * SPDX-FileCopyrightText: 2020 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import ICAL from 'ical.js'

/**
 * Some clients group properties by naming them something like 'ITEM1.URL'.
 * These should be treated the same as their original (i.e. 'URL' in this
 * example), so we iterate through the vCard to find these properties and
 * add them to the ical.js design set.
 *
 * { @link https://github.com/nextcloud/contacts/issues/42 }
 *
 * @param {Array} vCard The ical.js vCard
 * @return {boolean} Whether or not the design set has been altered.
 */
function addGroupedProperties(vCard) {
	let madeChanges = false
	vCard[1].forEach((prop) => {
		const propGroup = prop[0].split('.')

		// if this is a grouped property, update the designSet
		if (propGroup.length === 2) {
			madeChanges = setPropertyAlias(propGroup[1], prop[0])
		}
	})
	return madeChanges
}

/**
 * Fixes misbehaviour with TYPE quotes and separated commas
 * Seems to have been introduced with https://github.com/mozilla-comm/ical.js/pull/387
 *
 * @return {boolean} Whether or not the design set has been altered.
 */
function setTypeMultiValueSeparateDQuote() {
	if (
		!ICAL.design.vcard.param.type
		|| ICAL.design.vcard.param.type.multiValueSeparateDQuote !== false
		|| !ICAL.design.vcard3.param.type
		|| ICAL.design.vcard3.param.type.multiValueSeparateDQuote !== false
	) {
		// https://github.com/mozilla-comm/ical.js/blob/ba8e2522ffd30ffbe65197a96a487689d6e6e9a1/lib/ical/stringify.js#L121
		ICAL.design.vcard.param.type.multiValueSeparateDQuote = false
		ICAL.design.vcard3.param.type.multiValueSeparateDQuote = false

		return true
	}

	return false
}

/**
 * Registers RFC 9554 PRONOUNS as a text property so its value is escaped
 * and unescaped, which ical.js does not do for unknown properties.
 *
 * @return {boolean} Whether or not the design set has been altered.
 */
function addPronounsProperty() {
	if (ICAL.design.vcard.property.pronouns && ICAL.design.vcard3.property.pronouns) {
		return false
	}

	ICAL.design.vcard.property.pronouns = { defaultType: 'text' }
	ICAL.design.vcard3.property.pronouns = { defaultType: 'text' }

	return true
}

/**
 * Register RFC 6474 DEATHDATE and recognize both extended dates in older vCards.
 *
 * @return {boolean} Whether the design sets changed.
 */
function addExtendedDateProperties() {
	const { vcard, vcard3 } = ICAL.design
	const type = 'date-and-or-time'
	if (vcard.property.deathdate && vcard3.property.anniversary
		&& vcard3.property.deathdate && vcard3.value[type]) {
		return false
	}

	vcard.property.deathdate ??= vcard.property.anniversary
	vcard3.value[type] ??= vcard.value[type]
	vcard3.property.anniversary ??= vcard.property.anniversary
	vcard3.property.deathdate ??= vcard.property.deathdate

	return true
}

/**
 * Check whether the ical.js design sets need updating (and if so, do it)
 *
 * @param {Array} vCard The ical.js vCard
 * @return {boolean} Whether or not the design set has been altered.
 */
export default function(vCard) {
	let madeChanges = false

	madeChanges |= setTypeMultiValueSeparateDQuote()
	madeChanges |= addPronounsProperty()
	madeChanges |= addExtendedDateProperties()
	madeChanges |= addGroupedProperties(vCard)

	return madeChanges
}

/**
 * @param {string} original Name of the property whose settings should be copied
 * @param {string} alias Name of the new property
 * @return {boolean} Whether or not the design set has been altered.
 */
export function setPropertyAlias(original, alias) {
	let madeChanges = false
	original = original.toLowerCase()
	alias = alias.toLowerCase()

	if (ICAL.design.vcard.property[original]) {
		ICAL.design.vcard.property[alias] = ICAL.design.vcard.property[original]
		madeChanges = true
	}

	if (ICAL.design.vcard3.property[original]) {
		ICAL.design.vcard3.property[alias] = ICAL.design.vcard3.property[original]
		madeChanges = true
	}

	return madeChanges
}
