/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { createApp, h, reactive } from 'vue'
import ContactDetailsAvatar from '../../../src/components/ContactDetails/ContactDetailsAvatar.vue'
import Contact from '../../../src/models/contact'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'user1' }) }))
jest.mock('@nextcloud/dialogs', () => ({}))
jest.mock('@nextcloud/vue', () => ({
	NcActionButton: {},
	NcActionLink: {},
	NcActions: { template: '<div />' },
	// Like the real one it shows what was loaded last, and the initials if any address failed, even an outdated one
	NcAvatar: {
		props: ['url'],
		data: () => ({ loaded: null, failed: false }),
		watch: {
			url: {
				immediate: true,
				handler(url) {
					this.failed = !url
					if (url) {
						const image = new global.Image()
						image.onload = () => { this.loaded = url }
						image.onerror = () => { this.failed = true }
						image.src = url
					}
				},
			},
		},
		template: '<img v-if="loaded && !failed" :src="loaded">',
	},
	NcButton: {},
	NcModal: { template: '<div />' },
}))
jest.mock('vue-cropperjs', () => ({}))

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const PHOTO = `PHOTO;ENCODING=b:${PNG}`
const OTHER_PHOTO = 'PHOTO;ENCODING=b:R0lGODlhAQABAAAAACw='

const buildContact = (name, ...lines) => {
	const contact = reactive(new Contact([
		'BEGIN:VCARD',
		'VERSION:3.0',
		`UID:${name}`,
		`FN:${name}`,
		...lines,
		'END:VCARD',
	].join('\n'), { id: 'addressbook1' }))
	contact.dav = { url: `https://cloud.example.test/${name}.vcf` }
	return contact
}

// Rendering and reading a photo both take a few turns of the event loop
const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('ContactDetailsAvatar', () => {
	const RealImage = global.Image
	let app
	let props
	let answers
	let waiting

	const settleImage = (image) => image[answers[image.url] ? 'onload' : 'onerror']()

	/**
	 * Let the server answer the requests for a picture. The browser keeps the answer.
	 *
	 * @param {string} name the name of the contact
	 * @param {boolean} hasPicture false for the empty answer to a photo without a TYPE parameter
	 */
	const answer = async (name, hasPicture) => {
		const url = `https://cloud.example.test/${name}.vcf?photo`
		answers[url] = hasPicture
		waiting.filter((image) => image.url === url).forEach(settleImage)
		await settle()
	}

	const load = async (contact, ...lines) => {
		contact.updateContact(buildContact(contact.uid, ...lines).jCal)
		await settle()
	}

	const shown = () => app._container.querySelector('img')?.getAttribute('src')

	const open = async (contact) => {
		props.contact = contact
		await settle()
	}

	beforeEach(async () => {
		answers = { 'blob:image/png': true, 'blob:image/gif': true }
		waiting = []
		global.Image = class {

			set src(url) {
				this.url = url
				if (url in answers) {
					Promise.resolve(this).then(settleImage)
				} else {
					waiting.push(this)
				}
			}

		}
		global.URL.createObjectURL = jest.fn((blob) => `blob:${blob.type}`)

		props = reactive({ contact: buildContact('anna'), isReadOnly: false, reloadBus: { emit: jest.fn() } })
		app = createApp({ render: () => h(ContactDetailsAvatar, { ...props, ref: 'avatar' }) })
		app.mount(document.createElement('div'))
		await settle()
	})

	afterEach(() => {
		app.unmount()
		global.Image = RealImage
	})

	test('shows the picture of the server until the full contact is loaded', async () => {
		await answer('anna', true)
		expect(shown()).toBe('https://cloud.example.test/anna.vcf?photo')

		await load(props.contact, `PHOTO;ENCODING=b;TYPE=png:${PNG}`)
		expect(shown()).toBe('https://cloud.example.test/anna.vcf?photo')
	})

	test('shows a photo without a TYPE parameter once the full contact is loaded (issue #5401)', async () => {
		await answer('anna', false)
		expect(shown()).toBeUndefined()

		await load(props.contact, PHOTO)
		expect(shown()).toBe('blob:image/png')
	})

	test.each([true, false])('keeps the photo if the server answers later (with a picture: %s)', async (hasPicture) => {
		await load(props.contact, PHOTO)
		await answer('anna', hasPicture)

		expect(shown()).toBe('blob:image/png')
	})

	test('does not show the picture of the previous contact', async () => {
		await open(buildContact('ben'))
		await answer('anna', true)
		expect(shown()).toBeUndefined()

		await answer('ben', true)
		expect(shown()).toBe('https://cloud.example.test/ben.vcf?photo')
	})

	test('does not bring back a deleted photo', async () => {
		await answer('anna', true)
		await load(props.contact, PHOTO)
		app._instance.refs.avatar.removePhoto()
		await load(props.contact)

		expect(shown()).toBeUndefined()
	})

	test('does not bring back a deleted photo if the server answers later', async () => {
		await load(props.contact, PHOTO)
		app._instance.refs.avatar.removePhoto()
		await settle()
		await answer('anna', true)

		expect(shown()).toBeUndefined()
	})

	test('shows the new photo if the open contact got another one', async () => {
		await load(props.contact, PHOTO)
		await load(props.contact, OTHER_PHOTO)

		expect(shown()).toBe('blob:image/gif')
	})

	test('hides the photo if the open contact lost it', async () => {
		await load(props.contact, PHOTO)
		await load(props.contact)

		expect(shown()).toBeUndefined()
	})

	test('does not show the photo of the previous contact if it is ready later', async () => {
		const ben = buildContact('ben', PHOTO)
		let ready
		ben.getPhotoUrl = () => new Promise((resolve) => { ready = resolve })
		await open(ben)
		await open(buildContact('cleo', OTHER_PHOTO))
		ready('blob:image/png')
		await settle()

		expect(shown()).toBe('blob:image/gif')
	})

	test('shows the picture of the server after a contact with a photo', async () => {
		await load(props.contact, PHOTO)
		await open(buildContact('ben'))
		await answer('ben', true)

		expect(shown()).toBe('https://cloud.example.test/ben.vcf?photo')
	})
})
