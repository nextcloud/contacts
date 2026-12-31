<?php

/**
 * SPDX-FileCopyrightText: 2020 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Contacts\Service\Social;

use ChristophWurst\Nextcloud\Testing\TestCase;
use OCP\Http\Client\IClient;
use OCP\Http\Client\IClientService;
use OCP\Http\Client\IResponse;
use PHPUnit\Framework\MockObject\MockObject;

class MastodonProviderTest extends TestCase {
	private $provider;

	/** @var IClientService|MockObject */
	private $clientService;

	/** @var IClient|MockObject */
	private $client;

	/** @var IResponse|MockObject */
	private $response;

	protected function setUp(): void {
		parent::setUp();
		$this->clientService = $this->createMock(IClientService::class);
		$this->response = $this->createMock(IResponse::class);
		$this->client = $this->createMock(IClient::class);

		$this->clientService
			->method('newClient')
			->willReturn($this->client);

		$this->provider = new MastodonProvider(
			$this->clientService
		);
	}

	public function dataProviderSupportsContact() {
		$contactWithSocial = [
			'X-SOCIALPROFILE' => [
				['value' => 'user1@cloud1', 'type' => 'mastodon'],
				['value' => 'user2@cloud2', 'type' => 'mastodon']
			]
		];

		$contactWithoutSocial = [
			'X-SOCIALPROFILE' => [
				['value' => 'one', 'type' => 'social2'],
				['value' => 'two', 'type' => 'social1']
			]
		];

		$contactWithUntypedSocial = [
			'X-SOCIALPROFILE' => [
				['value' => 'untyped', 'type' => null]
			]
		];

		return [
			'contact with mastodon fields' => [$contactWithSocial, true],
			'contact without mastodon fields' => [$contactWithoutSocial, false],
			'contact with untyped social field' => [$contactWithUntypedSocial, false]
		];
	}

	/**
	 * @dataProvider dataProviderSupportsContact
	 */
	public function testSupportsContact($contact, $expected) {
		$this->client->method('get')->willReturn($this->response);
		$this->body = '{
			"subject": "acct:user1@cloud1",
			"aliases": [
				"https://cloud1/@user1",
				"https://cloud1/users/user1"
			],
			"links": [
				{
					"rel": "self",
					"type": "application/activity+json",
					"href": "https://cloud1/users/user1"
				}
			]
		}';
		$this->response->method('getBody')->willReturn($this->body);
		$result = $this->provider->supportsContact($contact);
		$this->assertEquals($expected, $result);
	}

	public function dataProviderGetImageUrls() {
		$contactWithSocial = [
			'X-SOCIALPROFILE' => [
				['value' => 'user1@cloud1', 'type' => 'mastodon'],
				['value' => '@user2@cloud2', 'type' => 'mastodon'],
				['value' => 'https://cloud3/@user3', 'type' => 'mastodon'],
				['value' => 'https://cloud/wrongSyntax', 'type' => 'mastodon'],
				['value' => '@wrongSyntax', 'type' => 'mastodon'],
				['value' => 'wrongSyntax', 'type' => 'mastodon']
			]
		];
		$contactWithSocialUrls = [
			'https://cloud1/.well-known/webfinger?resource=acct:user1@cloud1',
			'https://cloud2/.well-known/webfinger?resource=acct:user2@cloud2',
			'https://cloud3/.well-known/webfinger?resource=acct:user3@cloud3',
			'https://cloud1/users/user1',
			'https://cloud2/users/user2',
			'https://cloud3/users/user3',
		];
		$contactWithSocialApi = [
			'{"subject":"acct:user1@cloud1","aliases":["https://cloud1/@user1","https://cloud1/users/user1"],"links":[{"rel":"self","type":"application/activity+json","href":"https://cloud1/users/user1"}]}',
			'{"subject":"acct:user2@cloud2","aliases":["https://cloud2/@user2","https://cloud2/users/user2"],"links":[{"rel":"self","type":"application/activity+json","href":"https://cloud2/users/user2"}]}',
			'{"subject":"acct:user3@cloud3","aliases":["https://cloud3/@user3","https://cloud3/users/user3"],"links":[{"rel":"self","type":"application/activity+json","href":"https://cloud3/users/user3"}]}',
			'{"id":"1","icon":{"url":"user1.jpg"}}',
			'{"id":"2","icon":{"url":"user2.jpg"}}',
			'{"id":"3","icon":{"url":"user3.jpg"}}',
		];
		$contactWithSocialImgs = [
			'user1.jpg',
			'user2.jpg',
			'user3.jpg'
		];

		$contactWithoutSocial = [
			'X-SOCIALPROFILE' => [
				['value' => 'one', 'type' => 'socialx'],
				['value' => 'two', 'type' => 'socialy']
			]
		];
		$contactWithoutSocialUrls = [];
		$contactWithoutSocialApi = [];
		$contactWithoutSocialImgs = [];

		return [
			'contact with mastodon fields' => [
				$contactWithSocial,
				$contactWithSocialApi,
				$contactWithSocialUrls,
				$contactWithSocialImgs
			],
			'contact without mastodon fields' => [
				$contactWithoutSocial,
				$contactWithoutSocialApi,
				$contactWithoutSocialUrls,
				$contactWithoutSocialImgs
			]
		];
	}

	/**
	 * @dataProvider dataProviderGetImageUrls
	 */
	public function testGetImageUrls($contact, $api, $urls, $imgs) {
		if (count($urls)) {
			$this->response->method('getBody')->willReturnOnConsecutiveCalls(...$api);
			$expectedUrls = array_values($urls);
			$this->client
				->expects($this->exactly(count($urls)))
				->method('get')
				->willReturnCallback(function (string $url) use (&$expectedUrls) {
					$this->assertSame(array_shift($expectedUrls), $url);
					return $this->response;
				});
		}
		$result = $this->provider->getImageUrls($contact);
		$this->assertEquals($imgs, $result);
	}
}
