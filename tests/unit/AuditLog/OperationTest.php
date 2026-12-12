<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Contacts\Tests\AuditLog;

use ChristophWurst\Nextcloud\Testing\TestCase;
use OCA\Contacts\AuditLog\Operation;
use OCP\Log\Audit\CriticalActionPerformedEvent;

class OperationTest extends TestCase {
	public function testOperationIdsMatchServerFormat(): void {
		foreach (Operation::cases() as $operation) {
			$this->assertMatchesRegularExpression('/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/', $operation->value);
			$this->assertStringStartsWith('contacts.', $operation->value);
		}
	}

	public function testEventCarriesMessageParametersAndOperation(): void {
		$event = Operation::FederatedInviteCreated->event('Federated contact invite %s was created by user %s', ['inviteId' => 5, 'userId' => 'alice']);

		$this->assertSame('Federated contact invite %s was created by user %s', $event->getLogMessage());
		$this->assertSame(['inviteId' => 5, 'userId' => 'alice'], $event->getParameters());
		$this->assertFalse($event->getObfuscateParameters());
		$this->assertOperation(Operation::FederatedInviteCreated, $event);
	}

	public function testNullParameterBecomesEmptyString(): void {
		$event = Operation::FederatedInviteDeleted->event('Federated contact invite %s of user %s was deleted', ['inviteId' => null, 'userId' => 'alice']);

		$this->assertSame(['inviteId' => '', 'userId' => 'alice'], $event->getParameters());
	}

	private function assertOperation(Operation $operation, CriticalActionPerformedEvent $event): void {
		if (method_exists($event, 'getOperation')) {
			$this->assertSame($operation->value, $event->getOperation());
		}
	}
}
