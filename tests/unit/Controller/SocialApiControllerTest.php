<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Contacts\Controller;

use ChristophWurst\Nextcloud\Testing\TestCase;
use OCA\Contacts\Service\SocialApiService;
use OCP\AppFramework\Http;
use OCP\EventDispatcher\IEventDispatcher;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IUserSession;
use OCP\Log\Audit\CriticalActionPerformedEvent;
use PHPUnit\Framework\MockObject\MockObject;

class SocialApiControllerTest extends TestCase {
	private IConfig&MockObject $config;
	private IEventDispatcher&MockObject $eventDispatcher;
	private SocialApiController $controller;

	protected function setUp(): void {
		parent::setUp();

		$this->config = $this->createMock(IConfig::class);
		$this->eventDispatcher = $this->createMock(IEventDispatcher::class);
		$this->controller = new SocialApiController(
			$this->createMock(IRequest::class),
			$this->config,
			$this->createMock(IUserSession::class),
			$this->createMock(SocialApiService::class),
			$this->eventDispatcher,
		);
	}

	public function testSetAppConfigLogsAuditEvent(): void {
		$this->config->expects($this->once())
			->method('setAppValue')
			->with('contacts', 'allowSocialSync', 'no');
		$this->eventDispatcher->expects($this->once())
			->method('dispatchTyped')
			->willReturnCallback(function (CriticalActionPerformedEvent $event): void {
				$this->assertSame(['configKey' => 'allowSocialSync', 'configValue' => 'no'], $event->getParameters());
				if (method_exists($event, 'getOperation')) {
					$this->assertSame('contacts.config.updated', $event->getOperation());
				}
			});

		$response = $this->controller->setAppConfig('allowSocialSync', 'no');

		$this->assertSame(Http::STATUS_OK, $response->getStatus());
	}

	public function testSetAppConfigRejectsUnknownKeyWithoutLogging(): void {
		$this->config->expects($this->never())->method('setAppValue');
		$this->eventDispatcher->expects($this->never())->method('dispatchTyped');

		$response = $this->controller->setAppConfig('unknownKey', 'yes');

		$this->assertSame(Http::STATUS_FORBIDDEN, $response->getStatus());
	}
}
