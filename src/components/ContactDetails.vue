<!--
  - SPDX-FileCopyrightText: 2018 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<AppContentDetails ref="detailsRoot" tabindex="-1">
		<!-- nothing selected or contact not found -->
		<EmptyContent
			v-if="!contact"
			class="empty-content"
			:name="t('contacts', 'No contact selected')"
			:description="t('contacts', 'Select a contact on the list to begin')">
			<template #icon>
				<IconContact :size="20" />
			</template>
		</EmptyContent>

		<!-- TODO: add empty content while this.loadingData === true -->
		<template v-else>
			<!-- contact header -->
			<DetailsHeader>
				<!-- avatar and upload photo -->
				<template #avatar>
					<ContactAvatar
						:contact="contact"
						:isReadOnly="isReadOnly"
						:reloadBus="reloadBus"
						@updateLocalContact="updateLocalContact" />
				</template>

				<!-- fullname -->
				<template #title>
					<div v-if="isReadOnly" class="contact-title">
						{{ contact.fullName }}
					</div>
					<NcInputField
						v-else
						id="contact-fullname"
						ref="fullname"
						v-model="contact.fullName"
						:label="t('contacts', 'Name')"
						type="text"
						autocomplete="off"
						autocorrect="off"
						spellcheck="false"
						name="fullname"
						@click="selectInput" />
				</template>

				<!-- org, title -->
				<template #subtitle>
					<template v-if="isReadOnly">
						<span v-html="formattedSubtitle" />
					</template>
					<template v-else>
						<NcInputField
							id="contact-title"
							v-model="contactTitle"
							:label="t('contacts', 'Title')"
							type="text"
							autocomplete="off"
							autocorrect="off"
							spellcheck="false"
							name="title" />
						<NcInputField
							id="contact-org"
							v-model="contactOrg"
							:label="t('contacts', 'Company')"
							type="text"
							autocomplete="off"
							autocorrect="off"
							spellcheck="false"
							name="org" />
					</template>
				</template>

				<template #quickActions>
					<div v-if="!editMode && !loadingData" class="quick-actions">
						<NcButton
							v-if="isTalkEnabled && isInSystemAddressBook"
							:aria-label="t('contacts', 'Go to talk conversation')"
							:name="t('contacts', 'Go to talk conversation')"
							class="icon-talk quick-action"
							:href="callUrl" />
						<NcButton
							v-if="profilePageLink"
							class="quick-action"
							:aria-label="t('contacts', 'View profile')"
							:name="t('contacts', 'View profile')"
							:href="profilePageLink">
							<template #icon>
								<IconAccount :size="20" />
							</template>
						</NcButton>
						<Actions
							class="quick-action"
							variant="secondary">
							<template #icon>
								<IconMail :size="20" />
							</template>
							<ActionLink
								v-for="emailAddress in emailAddressList"
								:key="emailAddress"
								:href="'mailto:' + emailAddress">
								<template #icon>
									<IconMail :size="20" />
								</template>
								{{ emailAddress }}
							</ActionLink>
						</Actions>
						<Actions
							class="quick-action"
							variant="secondary">
							<template #icon>
								<IconCall :size="20" />
							</template>
							<ActionLink
								v-for="phoneNumber in phoneNumberList"
								:key="phoneNumber"
								:href="'tel:' + phoneNumber">
								<template #icon>
									<IconCall :size="20" />
								</template>
								{{ phoneNumber }}
							</ActionLink>
						</Actions>

						<NcButton
							v-if="isRecentlyContacted && copyableAddressbooksOptions.length > 0"
							variant="primary"
							@click="addToAddressbook">
							<template #icon>
								<IconPlus :size="20" />
							</template>
							{{ t('contacts', 'Add to address book') }}
						</NcButton>
					</div>
				</template>

				<!-- actions -->
				<template #actions>
					<!-- warning message -->
					<component
						:is="warning.icon"
						v-if="warning"
						:title="warning ? warning.msg : ''"
						class="header-icon"
						:classes="warning.classes" />

					<!-- conflict message -->
					<div
						v-if="conflict"
						:title="conflict"
						class="header-icon header-icon--pulse icon-history"
						@click="refreshContact" />

					<!-- repaired contact message -->
					<div
						v-if="fixed"
						:title="t('contacts', 'This contact was broken and received a fix. Please review the content and click here to save it.')"
						class="header-icon header-icon--pulse icon-up"
						@click="updateContact" />

					<!-- edit button for own contact -->
					<NcButton
						v-if="isOwnContact"
						:href="profileSettingsUrl"
						:variant="isMobile ? 'secondary' : 'tertiary'">
						<template #icon>
							<PencilIcon :size="20" />
						</template>
						{{ t('contacts', 'Edit profile') }}
					</NcButton>

					<!-- edit and save buttons -->
					<template v-if="canModifyCard">
						<NcButton
							v-if="!editMode"
							:variant="isMobile ? 'secondary' : 'tertiary'"
							@click="editMode = true">
							<template #icon>
								<PencilIcon :size="20" />
							</template>
							{{ t('contacts', 'Edit') }}
						</NcButton>
						<NcButton
							v-else
							variant="secondary"
							:disabled="loadingUpdate || !isDataValid"
							@click="onSave">
							<template #icon>
								<IconLoading v-if="loadingUpdate" :size="20" />
								<CheckIcon v-else :size="20" />
							</template>
							{{ t('contacts', 'Save') }}
						</NcButton>
					</template>
				</template>
				<!-- menu actions -->
				<template #actionsMenu>
					<ActionLink
						:href="contact.url"
						:download="`${contact.displayName}.vcf`">
						<template #icon>
							<IconDownload :size="20" />
						</template>
						{{ t('contacts', 'Download') }}
					</ActionLink>
					<!-- user can clone if there is at least one option available -->
					<ActionButton
						v-if="isReadOnly && addressbooksOptions.length > 0"
						ref="cloneAction"
						:closeAfterClick="true"
						@click="cloneContact">
						<template #icon>
							<IconCopy :size="20" />
						</template>
						{{ t('contacts', 'Clone contact') }}
					</ActionButton>
					<ActionButton :closeAfterClick="true" @click="showQRcode">
						<template #icon>
							<IconQr :size="20" />
						</template>
						{{ t('contacts', 'Generate QR Code') }}
					</ActionButton>
					<ActionButton
						v-if="enableToggleBirthdayExclusion"
						:closeAfterClick="true"
						@click="toggleBirthdayExclusionForContact">
						<template #icon>
							<CakeIcon :size="20" />
						</template>
						{{ excludeFromBirthdayLabel }}
					</ActionButton>
					<ActionButton
						v-if="canDeleteCard"
						@click="deleteContact">
						<template #icon>
							<IconDelete :size="20" />
						</template>
						{{ t('contacts', 'Delete') }}
					</ActionButton>
				</template>
			</DetailsHeader>

			<!-- qrcode -->
			<NcDialog
				v-if="qrcode"
				id="qrcode-modal"
				size="small"
				:name="contact.displayName"
				@close="closeQrModal">
				<img
					:src="`data:image/svg+xml;base64,${qrcode}`"
					:alt="t('contacts', 'Contact vCard as QR code')"
					class="qrcode"
					width="400">
			</NcDialog>

			<!-- pick addressbook when cloning contact or adding a recently contacted one -->
			<NcDialog
				v-if="showPickAddressbookModal"
				id="pick-addressbook-modal"
				:name="pickAddressbookModalLabel"
				:buttons="buttonsPickAddressbookModal"
				@close="closePickAddressbookModal">
				<NcSelect
					v-model="pickedAddressbook"
					required
					:options="copyableAddressbooksOptions"
					:placeholder="t('contacts', 'Select address book')"
					:aria-label-combobox="t('contacts', 'Select address book')"
					label="name" />
			</NcDialog>

			<!-- contact details loading -->
			<IconLoading v-if="loadingData" :size="20" class="contact-details" />
			<!-- quick actions -->
			<div v-else-if="!loadingData" class="contact-details-wrapper" :class="[{ 'contact-details-wrapper-read-only': isReadOnly }]">
				<!-- contact details -->
				<section class="contact-details">
					<!-- properties iteration -->
					<!-- using contact.key in the key and index as key to avoid conflicts between similar data and exact key -->

					<div
						v-for="(properties, name) in groupedProperties"
						:key="name">
						<ContactDetailsProperty
							v-for="(property, index) in properties"
							:key="`${index}-${contact.key}-${property.name}`"
							:isFirstProperty="index === 0"
							:isLastProperty="index === properties.length - 1"
							:property="property"
							:contact="contact"
							:localContact="localContact"
							:bus="bus"
							:isReadOnly="isReadOnly" />
					</div>
				</section>

				<!-- addressbook change select - no last property because class is not applied here,
					empty property because this is a required prop on regular property-select. But since
					we are hijacking this... (this is supposed to be used with a ICAL.property, but to avoid code
					duplication, we created a fake propModel and property with our own options here) -->
				<PropertySelect
					:propModel="addressbookModel"
					:options="addressbooksOptions"
					:value="addressbook"
					:isFirstProperty="true"
					:isLastProperty="true"
					:property="{}"
					:addressBookSelection="true"
					:clearable="false"
					:isReadOnly="isReadOnly"
					class="property--addressbooks property--last"
					@update:value="updateAddressbook" />

				<!-- Groups always visible -->
				<PropertyGroups
					:value="localContact.groups"
					:propModel="groupsModel"
					:contact="contact"
					:isReadOnly="isReadOnly"
					class="property--groups property--last"
					@update:value="updateGroups" />
			</div>
			<div v-if="!editMode" class="related-resources">
				<NcRelatedResourcesPanel
					v-if="!filesPanelHasError"
					providerId="account"
					resourceType="files"
					:description="desc"
					:limit="5"
					:header="t('contacts', 'Media shares with you')"
					:itemId="contact.uid"
					:primary="true"
					@hasResources="value => hasFilesResources = value"
					@hasError="value => filesPanelHasError = value" />
				<NcRelatedResourcesPanel
					v-if="!talkPanelHasError"
					providerId="account"
					resourceType="talk"
					:description="desc"
					:limit="5"
					:header="t('contacts', 'Talk conversations with you')"
					:itemId="contact.uid"
					:primary="true"
					@hasResources="value => hasTalkResources = value"
					@hasError="value => talkPanelHasError = value" />
				<NcRelatedResourcesPanel
					v-if="!calendarPanelHasError"
					providerId="account"
					resourceType="calendar"
					:description="desc"
					:limit="5"
					:header="t('contacts', 'Calendar events with you')"
					:itemId="contact.uid"
					:primary="true"
					@hasResources="value => hasCalendarResources = value"
					@hasError="value => calendarPanelHasError = value" />
				<NcRelatedResourcesPanel
					v-if="!deckPanelHasError"
					providerId="account"
					resourceType="deck"
					:description="desc"
					:limit="5"
					:header="t('contacts', 'Deck cards with you')"
					:itemId="contact.uid"
					:primary="true"
					@hasResources="value => hasDeckResources = value"
					@hasError="value => deckPanelHasError = value" />
				<NcEmptyContent
					v-if="!hasRelatedResources && !loadingData"
					:name="t('contacts', 'No shared items with this contact')">
					<template #icon>
						<FolderMultipleImage :size="20" />
					</template>
				</NcEmptyContent>
			</div>
			<!-- new property select -->
			<AddNewProp
				v-if="!isReadOnly"
				class="last-edit"
				:bus="bus"
				:contact="contact" />

			<!-- Last modified-->
			<PropertyRev v-if="contact.rev" :value="contact.rev" class="last-edit" />
		</template>
	</AppContentDetails>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { getBuilder } from '@nextcloud/browser-storage'
import { showError } from '@nextcloud/dialogs'
import { loadState } from '@nextcloud/initial-state'
import { generateUrl } from '@nextcloud/router'
import {
	NcActionButton as ActionButton,
	NcActionLink as ActionLink,
	NcActions as Actions,
	NcAppContentDetails as AppContentDetails,
	NcEmptyContent as EmptyContent,
	NcLoadingIcon as IconLoading,
	NcButton,
	NcDialog,
	NcEmptyContent,
	NcInputField,
	NcRelatedResourcesPanel,
	NcSelect,
} from '@nextcloud/vue'
import ICAL from 'ical.js'
import escape from 'lodash/escape.js'
import mitt from 'mitt'
import { defineComponent, reactive, toRaw } from 'vue'
import IconContact from 'vue-material-design-icons/AccountMultipleOutline.vue'
import IconAccount from 'vue-material-design-icons/AccountOutline.vue'
import CakeIcon from 'vue-material-design-icons/Cake.vue'
import CheckIcon from 'vue-material-design-icons/Check.vue'
import IconCopy from 'vue-material-design-icons/ContentCopy.vue'
import IconMail from 'vue-material-design-icons/EmailOutline.vue'
import EyeCircleIcon from 'vue-material-design-icons/EyeCircleOutline.vue'
import FolderMultipleImage from 'vue-material-design-icons/FolderMultipleImage.vue'
import IconMessage from 'vue-material-design-icons/MessageProcessingOutline.vue'
import PencilIcon from 'vue-material-design-icons/PencilOutline.vue'
import IconCall from 'vue-material-design-icons/PhoneOutline.vue'
import IconPlus from 'vue-material-design-icons/Plus.vue'
import IconQr from 'vue-material-design-icons/Qrcode.vue'
import IconDelete from 'vue-material-design-icons/TrashCanOutline.vue'
import IconDownload from 'vue-material-design-icons/TrayArrowDown.vue'
import AddNewProp from './ContactDetails/ContactDetailsAddNewProp.vue'
import ContactAvatar from './ContactDetails/ContactDetailsAvatar.vue'
import ContactDetailsProperty from './ContactDetails/ContactDetailsProperty.vue'
import DetailsHeader from './DetailsHeader.vue'
import PropertyGroups from './Properties/PropertyGroups.vue'
import PropertyRev from './Properties/PropertyRev.vue'
import PropertySelect from './Properties/PropertySelect.vue'
import IsMobileMixin from '../mixins/IsMobileMixin.ts'
import RouterMixin from '../mixins/RouterMixin.js'
import { ADDRESSBOOK_RECENTLY_CONTACTED, GROUP_ALL_CONTACTS } from '../models/constants.ts'
import rfcProps from '../models/rfcProps.js'
import isTalkEnabled from '../services/isTalkEnabled.js'
import logger from '../services/logger.js'
import validate from '../services/validate.js'

const { profileEnabled } = loadState('user_status', 'profileEnabled', false)
const browserStorage = getBuilder('contacts').persist().build()

export default defineComponent({
	name: 'ContactDetails',

	components: {
		Actions,
		ActionButton,
		ActionLink,
		AddNewProp,
		AppContentDetails,
		ContactAvatar,
		ContactDetailsProperty,
		DetailsHeader,
		EmptyContent,
		IconContact,
		IconMail,
		IconMessage,
		IconCall,
		IconAccount,
		IconDownload,
		IconDelete,
		IconPlus,
		IconQr,
		CakeIcon,
		IconCopy,
		IconLoading,
		PencilIcon,
		CheckIcon,
		NcDialog,
		NcSelect,
		NcInputField,
		PropertyGroups,
		PropertyRev,
		PropertySelect,
		NcButton,
		NcRelatedResourcesPanel,
		NcEmptyContent,
		FolderMultipleImage,
	},

	mixins: [IsMobileMixin, RouterMixin],

	provide() {
		return {
			sharedState: this.sharedState,
		}
	},

	props: {
		contactKey: {
			type: String,
			default: undefined,
		},

		reloadBus: {
			type: Object,
			required: true,
		},

		desc: {
			type: String,
			required: false,
			default: '',
		},
	},

	data() {
		return {
			// if true, the local contact have been fixed and requires a push
			fixed: false,
			/**
			 * Local off-store clone of the selected contact for edition
			 * because we can't edit contacts data outside the store.
			 * Every change will be dispatched and updated on the real
			 * store contact after a debounce.
			 */
			localContact: undefined,
			loadingData: true,
			loadingUpdate: false,
			qrcode: '',
			showPickAddressbookModal: false,
			pickedAddressbook: null,
			editMode: false,
			editModeContactKey: null,
			newGroupsValue: [],
			newAddressBook: null,
			contactDetailsSelector: '.contact-details',
			excludeFromBirthdayKey: 'x-nc-exclude-from-birthday-calendar',

			// communication for ContactDetailsAddNewProp and ContactDetailsProperty
			bus: mitt(),
			showMenuPopover: false,
			profileEnabled,
			isTalkEnabled,
			hasFilesResources: false,
			hasTalkResources: false,
			hasCalendarResources: false,
			hasDeckResources: false,
			deckPanelHasError: false,
			filesPanelHasError: false,
			talkPanelHasError: false,
			addingToAddressbook: false,
			calendarPanelHasError: false,
			sharedState: reactive({ validEmail: true, validUrl: true }),
			lastUsedAddressBook: undefined,
		}
	},

	computed: {
		contactTitle: {
			get() {
				return this.contact?.title ?? ''
			},

			set(value) {
				if (this.contact) {
					this.contact.title = value
				}
			},
		},

		contactOrg: {
			get() {
				return this.contact?.org ?? ''
			},

			set(value) {
				if (this.contact) {
					this.contact.org = value
				}
			},
		},

		hasRelatedResources() {
			return this.hasFilesResources || this.hasTalkResources || this.hasCalendarResources || this.hasDeckResources
		},

		/**
		 * True if the contact is in the system address book
		 *
		 * @return {boolean}
		 */
		canModifyCard() {
			return this.contact.addressbook?.canModifyCard
		},

		/**
		 * True if the contact is in the system address book
		 *
		 * @return {boolean}
		 */
		canDeleteCard() {
			return this.contact.addressbook?.canDeleteCard
		},

		isRecentlyContacted() {
			return this.contact?.addressbook?.id === ADDRESSBOOK_RECENTLY_CONTACTED
		},

		pickAddressbookModalLabel() {
			return this.addingToAddressbook
				? t('contacts', 'Add to address book')
				: t('contacts', 'Clone contact')
		},

		buttonsPickAddressbookModal() {
			return [
				{
					variant: 'tertiary',
					callback: this.closePickAddressbookModal,
					label: t('contacts', 'Cancel'),
				},
				{
					variant: 'primary',
					callback: this.addingToAddressbook ? this.addToAddressbook : this.cloneContact,
					label: this.pickAddressbookModalLabel,
				},
			]
		},

		/**
		 * The address book is read-only or the contact is in read-only mode.
		 *
		 * @return {boolean}
		 */
		isReadOnly() {
			return !this.canModifyCard || !this.editMode
		},

		isDataValid() {
			return this.sharedState.validEmail && this.sharedState.validUrl
		},

		/**
		 * Warning messages
		 *
		 * @return {object | boolean}
		 */
		warning() {
			if (this.isOwnContact === true) {
				return false
			}
			if (this.canModifyCard === false) {
				return {
					icon: EyeCircleIcon,
					classes: [],
					msg: t('contacts', 'This contact is in read-only mode. You do not have permission to edit this contact.'),
				}
			}
			return false
		},

		/**
		 * Conflict message
		 *
		 * @return {string|boolean}
		 */
		conflict() {
			if (this.contact.conflict) {
				return t('contacts', 'The contact you were trying to edit has changed. Please manually refresh the contact. Any further edits will be discarded.')
			}
			return false
		},

		/**
		 * Contact properties copied and sorted by rfcProps.fieldOrder
		 *
		 * @return {Array}
		 */
		sortedProperties() {
			return this.localContact.properties
				.slice(0)
				.sort((a, b) => {
					const nameA = a.name.split('.').pop()
					const nameB = b.name.split('.').pop()
					return rfcProps.fieldOrder.indexOf(nameA) - rfcProps.fieldOrder.indexOf(nameB)
				})
		},

		/**
		 * Contact properties filtered and grouped by rfcProps.fieldOrder
		 *
		 * @return {object}
		 */
		groupedProperties() {
			return this.sortedProperties
				.reduce((list, property) => {
					// If there is no component to display this prop, ignore it
					if (!this.canDisplay(property)) {
						return list
					}

					// Group bday and deathdate together under 'lifeEvents'
					if (property.name === 'bday' || property.name === 'deathdate' || property.name === 'anniversary') {
						if (!list.lifeEvents) {
							list.lifeEvents = []
						}
						list.lifeEvents.push(property)
						return list
					}

					// Init if needed
					if (!list[property.name]) {
						list[property.name] = []
					}

					list[property.name].push(property)
					return list
				}, {})
		},

		/**
		 * Fake model to use the propertySelect component
		 *
		 * @return {object}
		 */
		addressbookModel() {
			return {
				readableName: t('contacts', 'Address book'),
				icon: 'icon-address-book',
				options: this.addressbooksOptions,
			}
		},

		/**
		 * Usable addressbook object linked to the local contact
		 *
		 * @return {string}
		 */
		addressbook() {
			return this.contact?.addressbook?.id || this.lastUsedAddressBook?.id
		},

		/**
		 * Fake model to use the propertyGroups component
		 *
		 * @return {object}
		 */
		groupsModel() {
			return {
				readableName: t('contacts', 'Contact groups'),
				icon: 'icon-contacts-dark',
			}
		},

		/**
		 * Store getters filtered and mapped to usable object
		 * This is the list of addressbooks that are available
		 *
		 * @return {{id: string, name: string, readOnly: boolean}[]}
		 */
		addressbooksOptions() {
			return this.addressbooks
				.filter((addressbook) => addressbook.enabled)
				.map((addressbook) => {
					return {
						id: addressbook.id,
						name: addressbook.displayName,
						readOnly: addressbook.readOnly,
					}
				})
		},

		/**
		 * Store getters filtered and mapped to usable object
		 * This is the list of addressbooks that are available to copy to
		 *
		 * @return {{id: string, name: string}[]}
		 */
		copyableAddressbooksOptions() {
			return this.addressbooksOptions
				.filter((option) => !option.readOnly)
				.filter((option) => option.id !== this.contact.addressbook.id)
				.map((addressbook) => {
					return {
						id: addressbook.id,
						name: addressbook.name,
					}
				})
		},

		// store getter
		addressbooks() {
			return this.$store.getters.getAddressbooks
		},

		contact() {
			return this.$store.getters.getContact(this.contactKey)
		},

		excludeFromBirthdayLabel() {
			return this.localContact.vCard.hasProperty(this.excludeFromBirthdayKey)
				? t('contacts', 'Add contact to Birthday Calendar')
				: t('contacts', 'Exclude contact from Birthday Calendar')
		},

		/**
		 * True if the contact can be excluded from (or added to) the user's birthday calendar
		 *
		 * @return {boolean}
		 */
		enableToggleBirthdayExclusion() {
			// Wait until localContact was fetched
			const isFetched = !!this.localContact?.vCard
			return isFetched && this.canModifyCard
		},

		/**
		 * Read-only representation of the contact title and organization.
		 *
		 * @return {string}
		 */
		formattedSubtitle() {
			const title = this.contact.title
			const organization = this.contact.org

			if (title && organization) {
				return t('contacts', '{title} at {organization}', {
					title,
					organization,
				})
			} else if (title) {
				return escape(title)
			} else if (organization) {
				return escape(organization)
			}

			return ''
		},

		profilePageLink() {
			return this.contact.socialLink('NEXTCLOUD')
		},

		emailAddressProperties() {
			return this.localContact.properties.find((property) => property.name === 'email')
		},

		emailAddress() {
			return this.emailAddressProperties?.getFirstValue()
		},

		phoneNumberProperties() {
			return this.localContact.properties.find((property) => property.name === 'tel')
		},

		phoneNumberList() {
			return this.groupedProperties?.tel?.map((prop) => prop.getFirstValue()).filter((tel) => !!tel)
		},

		emailAddressList() {
			return this.groupedProperties?.email?.map((prop) => prop.getFirstValue()).filter((address) => !!address)
		},

		callUrl() {
			return generateUrl('/apps/spreed/?callUser={uid}', { uid: this.contact.uid })
		},

		isInSystemAddressBook() {
			return this.contact.addressbook.id === 'z-server-generated--system'
		},

		isOwnContact() {
			return this.isInSystemAddressBook && this.contact.uid === getCurrentUser().uid
		},

		profileSettingsUrl() {
			return generateUrl('settings/user')
		},
	},

	watch: {
		async contact(newContact, oldContact) {
			if (this.contactKey && newContact !== oldContact) {
				await this.selectContact(this.contactKey)
				if (this.editMode) {
					this.selectInput()
				}
			}
		},

		contactKey(key) {
			if (key !== this.editModeContactKey) {
				this.editModeContactKey = null
			}
		},
	},

	beforeMount() {
		// load the desired data if we already selected a contact
		if (this.contactKey) {
			this.selectContact(this.contactKey)
		}

		// capture ctrl+s
		document.addEventListener('keydown', this.onCtrlSave)
		this.reloadBus.on('focus-details', this.focusDetails)

		this.lastUsedAddressBook = this.getLastUsedAddressBook()
	},

	beforeUnmount() {
		// unbind capture ctrl+s
		document.removeEventListener('keydown', this.onCtrlSave)
		this.reloadBus.off('focus-details', this.focusDetails)
	},

	methods: {
		/**
		 * Move focus into the details panel, used when navigating here from the contact list via keyboard
		 */
		focusDetails() {
			this.$refs.detailsRoot?.$el?.focus()
		},

		/**
		 * Move a recently contacted contact to a writable addressbook
		 * and open it in edit mode
		 */
		async addToAddressbook() {
			const addressbookId = this.pickedAddressbook?.id
				?? (this.copyableAddressbooksOptions.length === 1 ? this.copyableAddressbooksOptions[0].id : null)
			const addressbook = this.addressbooks.find((search) => search.id === addressbookId)
			if (!addressbook) {
				this.addingToAddressbook = true
				this.showPickAddressbookModal = true
				return false
			}

			this.loadingUpdate = true
			try {
				const contact = await this.$store.dispatch('moveContactToAddressbook', {
					contact: this.contact,
					addressbook,
				})
				this.editModeContactKey = contact.key
				this.closePickAddressbookModal()
				await this.$router.push({
					name: 'contact',
					params: { selectedGroup: GROUP_ALL_CONTACTS, selectedContact: contact.key },
				})
				await this.selectContact(contact.key)
			} catch (error) {
				logger.error(error)
				showError(t('contacts', 'An error occurred while trying to move the contact'))
			} finally {
				this.loadingUpdate = false
			}
		},

		updateGroups(value) {
			this.newGroupsValue = value
		},

		updateAddressbook(value) {
			this.newAddressBook = value
		},

		/**
		 * Send the local clone of contact to the store
		 */
		async updateContact() {
			this.fixed = false
			this.loadingUpdate = true
			try {
				await this.$store.dispatch('updateContact', this.localContact)
			} finally {
				this.loadingUpdate = false
			}

			// if we just created the contact, we need to force update the
			// localContact to match the proper store contact
			if (!this.localContact.dav) {
				this.logger.debug('New contact synced!', { localContact: this.localContact })
				// fetching newly created & storred contact
				const contact = this.$store.getters.getContact(this.localContact.key)
				await this.updateLocalContact(contact)
			}
		},

		/**
		 * Generate a qrcode for the contact
		 */
		async showQRcode() {
			const jCal = this.contact.jCal.slice(0)
			// do not encode photo
			jCal[1] = jCal[1].filter((props) => props[0] !== 'photo')

			const data = ICAL.stringify(jCal)
			if (data.length > 0) {
				const { getSVG } = await import('qreator/lib/svg')
				const svgBytes = await getSVG(data)
				const svgString = new TextDecoder().decode(svgBytes)
				this.qrcode = btoa(svgString)
			}
		},

		toggleBirthdayExclusion() {
			if (!this.localContact.vCard.hasProperty(this.excludeFromBirthdayKey)) {
				this.localContact.vCard.addPropertyWithValue(this.excludeFromBirthdayKey, true)
			} else {
				this.localContact.vCard.removeProperty(this.excludeFromBirthdayKey)
			}
		},

		async toggleBirthdayExclusionForContact() {
			const { dav } = this.localContact
			const data = dav?.data

			this.toggleBirthdayExclusion()
			try {
				await this.updateContact()
			} catch (error) {
				// Nothing was saved, so do not show the contact as changed
				this.toggleBirthdayExclusion()
				if (dav) {
					dav.data = data
				}
				this.logger.error('Unable to toggle the birthday calendar exclusion', { error })
				showError(t('contacts', 'Unable to update contact'))
			}
		},

		/**
		 * Select the text in the input if it is still set to 'Name'
		 */
		selectInput() {
			if (this.$refs.fullname && this.contact.fullName === t('contacts', 'Name')) {
				this.$refs.fullname.select()
			}
		},

		/**
		 * Select a contact, and update the localContact
		 * Fetch updated data if necessary
		 * Scroll to the selected contact if exists
		 *
		 * @param {string} key the contact key
		 */
		async selectContact(key) {
			this.loadingData = true
			this.editMode = false

			// local version of the contact
			const contact = this.$store.getters.getContact(key)

			if (contact) {
				// if contact exists AND if exists on server
				if (contact.dav) {
					try {
						await this.$store.dispatch('fetchFullContact', { contact })
						// clone to a local editable variable
						await this.updateLocalContact(contact)
					} catch (error) {
						if (error.name === 'ParserError') {
							showError(t('contacts', 'Syntax error. Cannot open the contact.'))
						} else if (error?.status === 404) {
							showError(t('contacts', 'The contact does not exist on the server anymore.'))
						} else {
							showError(t('contacts', 'Unable to retrieve the contact from the server, please check your network connection.'))
						}
						logger.error(error)
						// trigger a local deletion from the store only
						this.$store.dispatch('deleteContact', { contact: this.contact, dav: false })
					}
				} else {
					// clone to a local editable variable
					await this.updateLocalContact(contact)

					// enable edit mode by default when creating a new contact
					this.editMode = true
				}
			}

			// the store can trigger concurrent selections, keep a requested edit mode
			if (key === this.editModeContactKey) {
				this.editMode = true
			}

			this.loadingData = false
		},

		/**
		 * Dispatch contact deletion request and drop the deleted contact from
		 * the route, which would otherwise keep pointing at it
		 */
		async deleteContact() {
			await this.$store.dispatch('deleteContact', { contact: this.contact })
			this.$router.replace(this.listRoute())
		},

		/**
		 * Move contact to the specified addressbook
		 *
		 * @param {string} addressbookId the desired addressbook ID
		 */
		async moveContactToAddressbook(addressbookId) {
			const addressbook = this.addressbooks.find((search) => search.id === addressbookId)
			this.loadingUpdate = true
			if (addressbook) {
				try {
					const contact = await this.$store.dispatch('moveContactToAddressbook', {
						// we need to use the store contact, not the local contact
						// using this.contact and not this.localContact
						contact: this.contact,
						addressbook,
					})
					// select the contact again
					if (this.$route.params.selectedAddressbook) {
						this.$router.push({
							name: 'addressbook-contact',
							params: {
								selectedAddressbook: addressbook.id,
								selectedContact: contact.key,
							},
						})
					} else {
						this.$router.push({
							name: 'contact',
							params: {
								selectedGroup: this.$route.params.selectedGroup,
								selectedContact: contact.key,
							},
						})
					}
				} catch (error) {
					logger.error(error)
					showError(t('contacts', 'An error occurred while trying to move the contact'))
				} finally {
					this.loadingUpdate = false
				}
			}
		},

		/**
		 * Copy contact to the specified addressbook
		 *
		 * @param {string} addressbookId the desired addressbook ID
		 */
		async copyContactToAddressbook(addressbookId) {
			const addressbook = this.addressbooks.find((search) => search.id === addressbookId)
			this.loadingUpdate = true
			if (addressbook) {
				try {
					const contact = await this.$store.dispatch('copyContactToAddressbook', {
						// we need to use the store contact, not the local contact
						// using this.contact and not this.localContact
						contact: this.contact,
						addressbook,
					})
					// select the contact again
					if (this.$route.params.selectedAddressbook) {
						this.$router.push({
							name: 'addressbook-contact',
							params: {
								selectedAddressbook: this.$route.params.selectedAddressbook,
								selectedContact: contact.key,
							},
						})
					} else {
						this.$router.push({
							name: 'contact',
							params: {
								selectedGroup: this.$route.params.selectedGroup,
								selectedContact: contact.key,
							},
						})
					}
				} catch (error) {
					logger.error(error)
					showError(t('contacts', 'An error occurred while trying to copy the contact'))
				} finally {
					this.loadingUpdate = false
				}
			}
		},

		/**
		 * Refresh the data of a contact
		 */
		refreshContact() {
			this.$store.dispatch('fetchFullContact', { contact: this.contact, etag: this.conflict })
				.then(() => {
					this.contact.conflict = false
				})
		},

		// reset the current qrcode
		closeQrModal() {
			this.qrcode = ''
		},

		/**
		 *  Update this.localContact and set this.fixed
		 *
		 * @param {Contact} contact the contact to clone
		 */
		async updateLocalContact(contact) {
			// create empty contact and copy inner data
			const localContact = Object.assign(
				Object.create(Object.getPrototypeOf(contact)),
				contact,
			)

			this.fixed = validate(localContact)

			this.localContact = localContact
			this.newGroupsValue = [...this.localContact.groups]
		},

		onCtrlSave(e) {
			if (!this.editMode) {
				return
			}

			if (e.keyCode === 83 && (navigator.platform.match('Mac') ? e.metaKey : e.ctrlKey)) {
				e.preventDefault()
				this.onSave()
			}
		},

		/**
		 * Clone the current contact to another addressbook
		 */
		async cloneContact() {
			// only one addressbook, let's clone it there
			if (this.pickedAddressbook && this.addressbooks.find((addressbook) => addressbook.id === this.pickedAddressbook.id)) {
				this.logger.debug('Cloning contact to', { name: this.pickedAddressbook.name })
				await this.copyContactToAddressbook(this.pickedAddressbook.id)
				this.closePickAddressbookModal()
			} else if (this.addressbooksOptions.length === 1) {
				this.logger.debug('Cloning contact to', { name: this.addressbooksOptions[0].name })
				await this.copyContactToAddressbook(this.addressbooksOptions[0].id)
			} else {
				this.showPickAddressbookModal = true
				return false
			}
		},

		closePickAddressbookModal() {
			this.showPickAddressbookModal = false
			this.pickedAddressbook = null
			this.addingToAddressbook = false
		},

		/**
		 * Should display the property
		 *
		 * @param {Property} property the property to check
		 * @return {boolean}
		 */
		canDisplay(property) {
			// Make sure we have some model for the property and check for ITEM.PROP custom label format
			const propModel = rfcProps.properties[property.name.split('.').pop()]

			const propType = propModel && propModel.force
				? propModel.force
				: property.getDefaultType()

			return propModel && propType !== 'unknown'
		},

		/**
		 * Save the contact. This handler is triggered by the save button.
		 */
		async onSave() {
			this.editModeContactKey = null
			try {
				this.localContact.groups = [...this.newGroupsValue]
				await this.$store.dispatch('updateContactGroups', {
					groupNames: this.newGroupsValue,
					contact: this.contact,
				})

				// New contact + different address book: move locally before createVCard
				// so Activity credits the final book (create-then-move logged the default).
				// See https://github.com/nextcloud/contacts/issues/5757
				const pendingAddressBookId = this.newAddressBook
				const isNewContact = !this.contact.dav
				if (
					isNewContact
					&& pendingAddressBookId
					&& pendingAddressBookId !== this.contact.addressbook.id
				) {
					const addressbook = this.addressbooks.find((ab) => ab.id === pendingAddressBookId)
					if (addressbook) {
						this.updateAddressBookAccesses(pendingAddressBookId)
						// createVCard uses localContact.addressbook — keep the clone in sync
						this.localContact.addressbook = addressbook
						await this.moveContactToAddressbook(pendingAddressBookId)
						this.newAddressBook = null
					}
				}

				await this.updateContact()
				if (this.newAddressBook && this.newAddressBook !== this.contact.addressbook.id) {
					this.updateAddressBookAccesses(this.newAddressBook)
					await this.moveContactToAddressbook(this.newAddressBook)
					this.newAddressBook = null
				}
				this.editMode = false
				await this.$store.commit('resortAddressbooks')
			} catch (error) {
				this.logger.error('error while saving contact', { error })
				showError(t('contacts', 'Unable to update contact'))
				this.logger.error(`Unable to update contact: ${error}`, {
					error,
					contact: toRaw(this.contact),
					localContact: toRaw(this.localContact),
				})
			}
		},

		getLastUsedAddressBook() {
			const lastUsed = JSON.parse(browserStorage.getItem('last-used-addressbook') || '{}')

			if (lastUsed?.id === null || lastUsed?.id === undefined) {
				return
			}

			return this.addressbooksOptions?.find((option) => option.id === lastUsed.id) ?? undefined
		},

		updateAddressBookAccesses(newAddressBook) {
			let lastUsedAddressBook = JSON.parse(browserStorage.getItem('last-used-addressbook') || '{}')

			if (!lastUsedAddressBook || typeof lastUsedAddressBook !== 'object') {
				lastUsedAddressBook = {}
			}

			lastUsedAddressBook.id = newAddressBook

			browserStorage.setItem('last-used-addressbook', JSON.stringify(lastUsedAddressBook))
		},
	},
})
</script>

<style lang="scss" scoped>
// List of all properties
.contact-details-wrapper {
	display: inline;
	align-items: flex-start;
	padding-bottom: calc(var(--default-grid-baseline) * 5);
	gap: calc(var(--default-grid-baseline) * 4);
	float: inline-start;
}
@media only screen and (max-width: 600px) {
	.contact-details-wrapper {
		display: block;
	}
}

section.contact-details {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

#qrcode-modal {
	.qrcode {
		max-width: 100%;
	}
}

:deep(.v-select.select) {
	min-width: 0;
	width: 100%;
	max-width: 100%;
	margin: 0;
}

.action-item {
	background-color: var(--color-primary-element-light);
	border-radius: var(--border-radius-rounded);
}

:deep(.button-vue--vue-tertiary:hover),
:deep(.button-vue--vue-tertiary:active) {
	background-color: var(--color-primary-element-light-hover) !important;
}

.related-resources {
	display:inline-grid;
	margin-top: 88px;
	flex-direction: column;
	margin-bottom: -30px;
}
@media only screen and (max-width: 1600px) {
	.related-resources {
		float: inline-start;
		display: inline-grid;
		margin-inline-start: 80px;
		flex-direction: column;
		margin-bottom: 0;
		margin-top: 40px;
	}
}

.last-edit {
	display: inline-flex;
}
// forcing the size only for contacts app to fit the text size of the contacts app
:deep(.related-resources__header h5) {
	font-size: medium;
	opacity: .7;
	color: var(--color-primary-element);
}

.empty-content {
	height: 100%;
}

.contact-title {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

:deep(.contact-details-wrapper-read-only  .input-field__input) {
	box-shadow: none !important;
}

.quick-actions {
	display: flex;
}
</style>
