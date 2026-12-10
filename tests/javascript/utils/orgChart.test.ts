/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ChartNode, ChartPerson } from '../../../src/utils/orgChart.ts'

import { buildChart, getChartHeads, visibleNodes } from '../../../src/utils/orgChart.ts'

function people(list: Array<[string, string | null, string[]]>): Map<string, ChartPerson> {
	return new Map(list.map(([uid, managerUid, teams]) => [uid, {
		uid,
		managerUid,
		teams,
		key: `key-${uid}`,
		fullName: uid,
		title: null,
		org: null,
		photoUrl: `/${uid}?photo`,
	}]))
}

/**
 * The tree as indented lines, children sorted. A column reads
 * `[Team] lead | members`, with a star on a repeated lead.
 *
 * @param nodes The chart nodes
 */
function tree(nodes: ChartNode[]): string[] {
	const label = (node: ChartNode) => node.isTeam
		? `[${node.fullName}] ${node.lead!.fullName}${node.leadIsRepeat ? '*' : ''} | ${node.members.map((m) => m.fullName).sort().join(', ')}`
		: node.fullName
	const lines: string[] = []
	const walk = (parentNodeId: string | null, depth: number) => {
		nodes.filter((node) => node.parentNodeId === parentNodeId)
			.map((node) => ({ node, label: label(node) }))
			.sort((a, b) => a.label.localeCompare(b.label))
			.forEach(({ node, label }) => {
				lines.push('  '.repeat(depth) + label)
				walk(node.nodeId, depth + 1)
			})
	}
	walk(null, 0)
	return lines
}

describe('buildChart', () => {
	test('a director leading their own team leads its column', () => {
		const org = people([
			['stephan', null, ['Files department']],
			['dev1', 'stephan', ['Files team']],
			['dev2', 'stephan', ['Files team']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
			['idp2', 'louis', ['IDP team']],
			['marcel', 'stephan', ['Desktop team']],
			['desktop1', 'marcel', ['Desktop team']],
		])
		const nodes = buildChart(org, org.get('stephan')!)

		expect(tree(nodes)).toStrictEqual([
			'stephan',
			'  [Desktop team] marcel | desktop1',
			'  [Files team] stephan* | dev1, dev2',
			'  [IDP team] louis | idp1, idp2',
		])
		expect(nodes.find((node) => node.fullName === 'IDP team')!.teamSize).toBe(3)
	})

	test('people managing someone get their own card below the column', () => {
		const org = people([
			['head', null, []],
			['lead', 'head', ['Core']],
			['senior', 'lead', ['Core']],
			['junior', 'senior', ['Core']],
			['dev', 'lead', ['Core']],
		])

		expect(tree(buildChart(org, org.get('head')!))).toStrictEqual([
			'head',
			'  [Core] lead | dev, senior',
			'    senior',
			'      junior',
		])
	})

	test('someone managing only one sub-team leads its card instead of getting their own', () => {
		const org = people([
			['head', null, []],
			['sam', 'head', ['Identity']],
			['jamie', 'sam', ['Identity']],
			['alex', 'sam', ['Identity']],
			['nina', 'alex', ['Login']],
			['omar', 'alex', ['Login']],
			['drew', 'sam', ['Identity']],
			['pia', 'drew', ['SSO']],
			['intern', 'drew', []],
		])

		expect(tree(buildChart(org, org.get('head')!))).toStrictEqual([
			'head',
			'  [Identity] sam | alex, drew, jamie',
			'    [Login] alex | nina, omar',
			'    drew',
			'      [SSO] drew* | pia',
			'      intern',
		])
	})

	test('reports without a team or in the team of their manager stay direct', () => {
		const org = people([
			['boss', null, ['Board']],
			['assistant', 'boss', []],
			['deputy', 'boss', ['Board']],
		])

		expect(tree(buildChart(org, org.get('boss')!))).toStrictEqual([
			'boss',
			'  assistant',
			'  deputy',
		])
	})

	test('a lead\'s reports outside the team hang below the column', () => {
		const org = people([
			['head', null, []],
			['lead', 'head', ['Core']],
			['dev', 'lead', ['Core']],
			['intern', 'lead', []],
		])

		expect(tree(buildChart(org, org.get('head')!))).toStrictEqual([
			'head',
			'  [Core] lead | dev',
			'    intern',
		])
	})

	test('someone in several teams is listed in each column', () => {
		const org = people([
			['lead', null, []],
			['dev', 'lead', ['Files team', 'Viewer']],
		])

		expect(tree(buildChart(org, org.get('lead')!))).toStrictEqual([
			'lead',
			'  [Files team] lead* | dev',
			'  [Viewer] lead* | dev',
		])
	})

	test('counts people once, without columns and repeated leads', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team']],
			['dev2', 'stephan', ['Files team', 'Viewer']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
		])
		const head = buildChart(org, org.get('stephan')!)[0]

		expect([head.directReports, head.totalReports]).toStrictEqual([3, 4])
	})

	test('opens the head and the team columns', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
		])
		const open = buildChart(org, org.get('stephan')!).filter((node) => node._expanded).map((node) => node.nodeId)

		expect(open).toStrictEqual(['stephan', 'stephan/team:Files team', 'stephan/team:IDP team'])
	})

	test('every node id is unique', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team', 'Viewer']],
			['dev2', 'dev1', ['Files team']],
		])
		const ids = buildChart(org, org.get('stephan')!).map((node) => node.nodeId)

		expect(new Set(ids).size).toBe(ids.length)
	})

	test('a manager cycle does not loop', () => {
		const org = people([
			['head', null, []],
			['a', 'head', []],
			['b', 'a', []],
			['c', 'b', []],
		])
		org.set('loop', { ...org.get('c')!, uid: 'loop', managerUid: 'loop' })

		expect(tree(buildChart(org, org.get('head')!))).toStrictEqual(['head', '  a', '    b', '      c'])
	})
})

describe('visibleNodes', () => {
	const org = people([
		['head', null, []],
		['sam', 'head', ['Identity']],
		['alex', 'sam', ['Identity']],
		['nina', 'alex', ['Login']],
		['drew', 'sam', ['Identity']],
		['pia', 'drew', ['SSO']],
		['lead', 'head', ['Core']],
		['intern', 'lead', []],
	])
	const nodes = buildChart(org, org.get('head')!)
	const shown = (open: string[]) => visibleNodes(nodes, new Set(open)).map((node) => node.nodeId)

	test('hides the sub-teams of team members until their row is opened', () => {
		expect(shown([])).toStrictEqual([
			'head',
			'head/team:Identity',
			'head/team:Core',
		])
	})

	test('shows only the opened sub-team', () => {
		expect(shown(['head/team:Identity/team:Login'])).toStrictEqual([
			'head',
			'head/team:Identity',
			'head/team:Identity/team:Login',
			'head/team:Core',
		])
	})

	test('every member managing people links to a node of the chart', () => {
		const ids = new Set(nodes.map((node) => node.nodeId))
		const links = nodes.flatMap((node) => node.members.map((m) => m.subNodeId)).filter((id) => id !== null)

		expect(links).toHaveLength(3)
		expect(links.every((id) => ids.has(id!))).toBe(true)
	})
})

describe('getChartHeads', () => {
	test('returns the people with reports and no manager', () => {
		const org = people([
			['head', null, []],
			['report', 'head', []],
			['alone', null, []],
		])

		expect(getChartHeads(org).map((person) => person.uid)).toStrictEqual(['head'])
	})
})
