/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Joins the levels of a department path into one name, the chart shows its last level */
export const DEPARTMENT_SEPARATOR = ' › '

/**
 * The last level of a department path, as shown on its box
 *
 * @param department The department, its levels joined by DEPARTMENT_SEPARATOR
 */
export function departmentName(department: string): string {
	return department.split(DEPARTMENT_SEPARATOR).at(-1)!
}

export interface ChartPerson {
	uid: string
	/** UID of the manager, from X-MANAGERSNAME */
	managerUid: string | null
	/** Department names, from X-NC-DEPARTMENT */
	departments: string[]
	key: string
	fullName: string
	title: string | null
	org: string | null
	photoUrl: string
}

export interface ChartNode {
	nodeId: string
	parentNodeId: string | null
	/** Read by d3-org-chart: show the children of this node on the first render */
	_expanded: boolean
	/** A department box, the other fields of the person are empty */
	isDepartment: boolean
	uid: string | null
	key: string | null
	fullName: string
	title: string | null
	org: string | null
	photoUrl: string | null
	/** People reporting to this person, department boxes and repeated cards left out */
	directReports: number
	/** Everyone below this person, counted once */
	totalReports: number
}

/**
 * The people with reports but no manager, each one is the head of a chart.
 *
 * @param people Everyone in the address book, by UID
 */
export function getChartHeads(people: Map<string, ChartPerson>): ChartPerson[] {
	const managers = new Set([...people.values()].map((person) => person.managerUid))
	return [...people.values()].filter((person) => person.managerUid === null && managers.has(person.uid))
}

/**
 * Build the nodes of the chart headed by `head`.
 *
 * Reports are grouped by department into department boxes under their manager. A box is led
 * by the report who manages people in that department, or else by the manager again,
 * so a director who also leads one of the departments below shows up twice.
 * Reports in the same department as the person above them, and reports without a
 * department, stay directly under that person. Someone in several departments shows up in
 * each one, with their own reports only under the first.
 *
 * @param people Everyone in the address book, by UID
 * @param head The head of the chart
 */
export function buildChart(people: Map<string, ChartPerson>, head: ChartPerson): ChartNode[] {
	const reportsOf = new Map<string, ChartPerson[]>()
	for (const person of people.values()) {
		if (person.managerUid !== null && person.managerUid !== person.uid) {
			reportsOf.set(person.managerUid, [...(reportsOf.get(person.managerUid) ?? []), person])
		}
	}

	const nodes: ChartNode[] = []
	const expanded = new Set<string>()

	const countBelow = (uid: string, seen = new Set<string>([uid])): number => {
		let count = 0
		for (const report of reportsOf.get(uid) ?? []) {
			if (!seen.has(report.uid)) {
				seen.add(report.uid)
				count += 1 + countBelow(report.uid, seen)
			}
		}
		return count
	}

	const addPerson = (person: ChartPerson, parentNodeId: string | null, open = parentNodeId === null): string => {
		const nodeId = parentNodeId === null ? person.uid : `${parentNodeId}/${person.uid}`
		nodes.push({
			nodeId,
			parentNodeId,
			_expanded: open,
			isDepartment: false,
			uid: person.uid,
			key: person.key,
			fullName: person.fullName,
			title: person.title,
			org: person.org,
			photoUrl: person.photoUrl,
			directReports: reportsOf.get(person.uid)?.length ?? 0,
			totalReports: countBelow(person.uid),
		})
		return nodeId
	}

	const addDepartment = (department: string, parentNodeId: string): string => {
		const nodeId = `${parentNodeId}/department:${department}`
		nodes.push({
			nodeId,
			parentNodeId,
			_expanded: true,
			isDepartment: true,
			uid: null,
			key: null,
			fullName: department,
			title: null,
			org: null,
			photoUrl: null,
			directReports: 0,
			totalReports: 0,
		})
		return nodeId
	}

	const managesInDepartment = (person: ChartPerson, department: string) => (reportsOf.get(person.uid) ?? []).some((report) => report.departments.includes(department))

	/**
	 * Add the reports of `manager` below `nodeId`, the department the manager stands in being `context`.
	 *
	 * @param manager The person whose reports to add
	 * @param nodeId The node of the manager
	 * @param context The department of the box the manager is in, or their first department
	 */
	const expand = (manager: ChartPerson, nodeId: string, context: string | null): void => {
		// Only expand someone once, and never loop on a manager cycle
		if (expanded.has(manager.uid)) {
			return
		}
		expanded.add(manager.uid)

		const boxes = new Map<string, ChartPerson[]>()
		const direct: ChartPerson[] = []
		for (const report of reportsOf.get(manager.uid) ?? []) {
			if (report.departments.length === 0 || report.departments.includes(context ?? '')) {
				direct.push(report)
				continue
			}
			for (const department of report.departments) {
				boxes.set(department, [...(boxes.get(department) ?? []), report])
			}
		}

		for (const report of direct) {
			const reportNodeId = addPerson(report, nodeId)
			expand(report, reportNodeId, report.departments.includes(context ?? '') ? context : null)
		}

		for (const [department, members] of boxes) {
			const departmentNodeId = addDepartment(department, nodeId)
			const lead = members.find((member) => managesInDepartment(member, department))
			const leadNodeId = addPerson(lead ?? manager, departmentNodeId, true)
			if (lead) {
				expand(lead, leadNodeId, department)
			}
			for (const member of members) {
				if (member === lead) {
					continue
				}
				// Without a lead, the members sit under the manager's second card
				const memberNodeId = addPerson(member, lead ? departmentNodeId : leadNodeId)
				if (member.departments[0] === department) {
					expand(member, memberNodeId, department)
				}
			}
		}
	}

	expand(head, addPerson(head, null), head.departments[0] ?? null)
	return nodes
}
