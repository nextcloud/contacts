/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ChartNode, ChartPerson } from '../../../src/utils/orgChart.ts'

import { buildChart, getChartHeads } from '../../../src/utils/orgChart.ts'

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
 * The tree as indented lines, team boxes in brackets, children sorted
 *
 * @param nodes The chart nodes
 */
function tree(nodes: ChartNode[]): string[] {
	const lines: string[] = []
	const walk = (parentNodeId: string | null, depth: number) => {
		nodes.filter((node) => node.parentNodeId === parentNodeId)
			.map((node) => ({ node, label: node.isTeam ? `[${node.fullName}]` : node.fullName }))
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
	test('a director leading their own team shows up in the team box', () => {
		const org = people([
			['stephan', null, ['Files department']],
			['dev1', 'stephan', ['Files team']],
			['dev2', 'stephan', ['Files team']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
			['marcel', 'stephan', ['Desktop team']],
			['desktop1', 'marcel', ['Desktop team']],
		])

		expect(tree(buildChart(org, org.get('stephan')!))).toStrictEqual([
			'stephan',
			'  [Desktop team]',
			'    marcel',
			'      desktop1',
			'  [Files team]',
			'    stephan',
			'      dev1',
			'      dev2',
			'  [IDP team]',
			'    louis',
			'      idp1',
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

	test('someone in several teams shows up in each, with their reports once', () => {
		const org = people([
			['lead', null, []],
			['dev', 'lead', ['Files team', 'Viewer']],
			['intern', 'dev', ['Files team']],
		])

		expect(tree(buildChart(org, org.get('lead')!))).toStrictEqual([
			'lead',
			'  [Files team]',
			'    dev',
			'      intern',
			'  [Viewer]',
			'    lead',
			'      dev',
		])
	})

	test('counts people once, without team boxes and repeated cards', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team']],
			['dev2', 'stephan', ['Files team', 'Viewer']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
		])
		const nodes = buildChart(org, org.get('stephan')!)
		const counts = (nodeId: string) => {
			const node = nodes.find((n) => n.nodeId === nodeId)!
			return [node.directReports, node.totalReports]
		}

		expect(counts('stephan')).toStrictEqual([3, 4])
		expect(counts('stephan/team:Files team/stephan')).toStrictEqual([3, 4])
		expect(counts('stephan/team:IDP team/louis')).toStrictEqual([1, 1])
	})

	test('opens the head, the team boxes and their leads', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team']],
			['louis', 'stephan', ['IDP team']],
			['idp1', 'louis', ['IDP team']],
		])
		const open = buildChart(org, org.get('stephan')!).filter((node) => node._expanded).map((node) => node.nodeId)

		expect(open).toStrictEqual([
			'stephan',
			'stephan/team:Files team',
			'stephan/team:Files team/stephan',
			'stephan/team:IDP team',
			'stephan/team:IDP team/louis',
		])
	})

	test('every node id is unique', () => {
		const org = people([
			['stephan', null, []],
			['dev1', 'stephan', ['Files team', 'Viewer']],
			['dev2', 'stephan', ['Files team']],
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
		org.get('a')!.managerUid = 'head'
		org.set('loop', { ...org.get('c')!, uid: 'loop', managerUid: 'loop' })

		expect(tree(buildChart(org, org.get('head')!))).toStrictEqual(['head', '  a', '    b', '      c'])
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
