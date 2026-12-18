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

export interface ChartMember {
	/** For someone managing people: the node holding their department or reports, shown on demand */
	subNodeId: string | null
	uid: string
	key: string
	fullName: string
	title: string | null
	photoUrl: string
}

export interface ChartNode {
	nodeId: string
	parentNodeId: string | null
	/** Read by d3-org-chart: show the children of this node on the first render */
	_expanded: boolean
	/** A department column, `fullName` being the department name */
	isDepartment: boolean
	uid: string | null
	key: string | null
	fullName: string
	title: string | null
	org: string | null
	photoUrl: string | null
	/** People reporting to this person, department columns and repeated cards left out */
	directReports: number
	/** Everyone below this person, counted once */
	totalReports: number
	/** Department column: who leads it */
	lead: ChartMember | null
	/** Department column: the lead is the manager above, shown a second time */
	leadIsRepeat: boolean
	/** Department column: the members, lead excluded; the ones managing people link to the node below */
	members: ChartMember[]
	/** Department column: everyone in the department under this manager, lead included */
	departmentSize: number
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
 * Reports are grouped by department into department columns under their manager. A column
 * is led by the report who manages people in that department, or else by the manager
 * again, so a director who also leads one of the departments below shows
 * up twice. The column lists the department members without reports of their own; the
 * ones who manage people get their own card below it. Reports in the same department
 * as the person above them, and reports without a department, stay directly under
 * that person.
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

	const reports = (person: ChartPerson) => reportsOf.get(person.uid) ?? []
	const hasReports = (person: ChartPerson) => reports(person).length > 0
	const managesInDepartment = (person: ChartPerson, department: string) => reports(person).some((report) => report.departments.includes(department))
	const member = (person: ChartPerson): ChartMember => ({
		subNodeId: null,
		uid: person.uid,
		key: person.key,
		fullName: person.fullName,
		title: person.title,
		photoUrl: person.photoUrl,
	})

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

	const empty = { lead: null, leadIsRepeat: false, members: [], departmentSize: 0 }

	const addPerson = (person: ChartPerson, parentNodeId: string | null): string => {
		const nodeId = parentNodeId === null ? person.uid : `${parentNodeId}/${person.uid}`
		nodes.push({
			nodeId,
			parentNodeId,
			_expanded: parentNodeId === null,
			isDepartment: false,
			uid: person.uid,
			key: person.key,
			fullName: person.fullName,
			title: person.title,
			org: person.org,
			photoUrl: person.photoUrl,
			directReports: reports(person).length,
			totalReports: countBelow(person.uid),
			...empty,
		})
		return nodeId
	}

	/**
	 * Add the reports of `manager` below `nodeId`, the department the manager stands in being `context`.
	 *
	 * @param manager The person whose reports to add
	 * @param nodeId The node of the manager
	 * @param context The department of the column the manager is in, or their first department
	 * @param shownDepartment The department whose members are already listed in the manager's column
	 */
	function expand(manager: ChartPerson, nodeId: string, context: string | null, shownDepartment: string | null = null): void {
		// Only expand someone once, and never loop on a manager cycle
		if (expanded.has(manager.uid)) {
			return
		}
		expanded.add(manager.uid)

		const columns = new Map<string, ChartPerson[]>()
		for (const report of reports(manager)) {
			if (shownDepartment !== null && report.departments.includes(shownDepartment)) {
				continue
			}
			if (report.departments.length === 0 || report.departments.includes(context ?? '')) {
				const own = report.departments.includes(context ?? '') ? context : null
				// Someone who only manages one sub-department is shown as its lead, not as a card above it
				const subDepartment = onlySubDepartment(report, own ?? '')
				if (subDepartment !== null && !expanded.has(report.uid)) {
					expanded.add(report.uid)
					addColumn(subDepartment, report, reports(report), nodeId, true)
				} else {
					expand(report, addPerson(report, nodeId), own)
				}
				continue
			}
			for (const department of report.departments) {
				columns.set(department, [...(columns.get(department) ?? []), report])
			}
		}

		for (const [department, departmentMembers] of columns) {
			addColumn(department, manager, departmentMembers, nodeId)
		}
	}

	/**
	 * The one department all of someone's reports are in, when it is not `department`
	 *
	 * @param person The person
	 * @param department The department the person is listed in
	 */
	function onlySubDepartment(person: ChartPerson, department: string): string | null {
		const departments = new Set(reports(person).flatMap((report) => report.departments))
		const [subDepartment] = departments
		return departments.size === 1 && subDepartment !== department && reports(person).every((report) => report.departments.length > 0)
			? subDepartment
			: null
	}

	/**
	 * Add a department card below `parentNodeId`
	 *
	 * @param department The department
	 * @param manager The person the members report to
	 * @param departmentMembers The members reporting to `manager`
	 * @param parentNodeId The node to add the card below
	 * @param managerLeads The manager leads this department and gets no card of their own
	 */
	function addColumn(department: string, manager: ChartPerson, departmentMembers: ChartPerson[], parentNodeId: string, managerLeads = false): void {
		const lead = managerLeads ? manager : departmentMembers.find((person) => managesInDepartment(person, department))
		const others = [...new Set([
			...departmentMembers.filter((person) => person !== lead),
			...(lead ? reports(lead).filter((report) => report.departments.includes(department)) : []),
		])]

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
			lead: member(lead ?? manager),
			leadIsRepeat: !lead,
			members: others.map(member),
			departmentSize: 1 + others.length,
		})

		const departmentNode = nodes[nodes.length - 1]
		for (const person of others.filter(hasReports)) {
			const row = departmentNode.members.find((m) => m.uid === person.uid)!
			// Someone who only manages one sub-department is shown as its lead, not as a card above it
			const subDepartment = onlySubDepartment(person, department)
			if (subDepartment !== null && !expanded.has(person.uid)) {
				expanded.add(person.uid)
				row.subNodeId = `${nodeId}/department:${subDepartment}`
				addColumn(subDepartment, person, reports(person), nodeId, true)
			} else {
				row.subNodeId = addPerson(person, nodeId)
				expand(person, row.subNodeId, department)
			}
		}
		if (lead) {
			expand(lead, nodeId, department, department)
		}
	}

	expand(head, addPerson(head, null), head.departments[0] ?? null)
	return nodes
}

/**
 * The nodes to draw: a department member's own department or reports only show once
 * their row is opened, everything else always shows.
 *
 * @param nodes The nodes of a chart
 * @param openNodeIds The ids of the opened sub-nodes
 */
export function visibleNodes(nodes: ChartNode[], openNodeIds: ReadonlySet<string>): ChartNode[] {
	const onDemand = new Set(nodes.flatMap((node) => node.members.map((m) => m.subNodeId)).filter((id): id is string => id !== null))
	const hidden = new Set<string>()
	for (const node of nodes) {
		// Parents come before their children in the list
		const parentHidden = node.parentNodeId !== null && hidden.has(node.parentNodeId)
		if (parentHidden || (onDemand.has(node.nodeId) && !openNodeIds.has(node.nodeId))) {
			hidden.add(node.nodeId)
		}
	}
	return nodes.filter((node) => !hidden.has(node.nodeId))
}
