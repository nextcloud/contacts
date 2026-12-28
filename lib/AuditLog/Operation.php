<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Contacts\AuditLog;

use OCP\Log\Audit\CriticalActionPerformedEvent;

enum Operation: string {
	case FederatedInviteCreated = 'contacts.federated_invite.created';
	case FederatedInviteDeleted = 'contacts.federated_invite.deleted';
	case FederatedInviteAccepted = 'contacts.federated_invite.accepted';
	case FederatedInviteRemoteAccepted = 'contacts.federated_invite.remote_accepted';
	case OcmConfigUpdated = 'contacts.ocm_config.updated';
	case ConfigUpdated = 'contacts.config.updated';

	/**
	 * Builds the audit event; the operation is attached on servers whose event supports it (Nextcloud 36+).
	 * Null parameters are logged as empty strings, as admin_audit drops entries with null parameters.
	 *
	 * @param array<string, string|int|null> $parameters named scalar parameters
	 */
	public function event(string $message, array $parameters = []): CriticalActionPerformedEvent {
		$parameters = array_map(static fn (string|int|null $value): string|int => $value ?? '', $parameters);
		$arguments = [$message, $parameters, false];
		if (method_exists(CriticalActionPerformedEvent::class, 'getOperation')) {
			$arguments[] = $this->value;
		}
		return new CriticalActionPerformedEvent(...$arguments);
	}
}
