/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export interface ChartPerson {
	uid: string
	/** UID of the manager, from X-MANAGERSNAME */
	managerUid: string | null
	/** Team names, from X-NC-TEAM */
	teams: string[]
	key: string
	fullName: string
	title: string | null
	org: string | null
	photoUrl: string
}

export interface ChartMember {
	/** For someone managing people: the node holding their team or reports, shown on demand */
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
	/** A team column, `fullName` being the team name */
	isTeam: boolean
	uid: string | null
	key: string | null
	fullName: string
	title: string | null
	org: string | null
	photoUrl: string | null
	/** People reporting to this person, team columns and repeated cards left out */
	directReports: number
	/** Everyone below this person, counted once */
	totalReports: number
	/** Team column: who leads it */
	lead: ChartMember | null
	/** Team column: the lead is the manager above, shown a second time */
	leadIsRepeat: boolean
	/** Team column: the members, lead excluded; the ones managing people link to the node below */
	members: ChartMember[]
	/** Team column: everyone in the team under this manager, lead included */
	teamSize: number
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
 * Reports are grouped by team into team columns under their manager. A column
 * is led by the report who manages people in that team, or else by the manager
 * again, so someone leading their department and one of its teams shows up
 * twice. The column lists the team members without reports of their own; the
 * ones who manage people get their own card below it. Reports in the same team
 * as the person above them, and reports without a team, stay directly under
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
	const managesInTeam = (person: ChartPerson, team: string) => reports(person).some((report) => report.teams.includes(team))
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

	const empty = { lead: null, leadIsRepeat: false, members: [], teamSize: 0 }

	const addPerson = (person: ChartPerson, parentNodeId: string | null): string => {
		const nodeId = parentNodeId === null ? person.uid : `${parentNodeId}/${person.uid}`
		nodes.push({
			nodeId,
			parentNodeId,
			_expanded: parentNodeId === null,
			isTeam: false,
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
	 * Add the reports of `manager` below `nodeId`, the team the manager stands in being `context`.
	 *
	 * @param manager The person whose reports to add
	 * @param nodeId The node of the manager
	 * @param context The team of the column the manager is in, or their first team
	 * @param shownTeam The team whose members are already listed in the manager's column
	 */
	function expand(manager: ChartPerson, nodeId: string, context: string | null, shownTeam: string | null = null): void {
		// Only expand someone once, and never loop on a manager cycle
		if (expanded.has(manager.uid)) {
			return
		}
		expanded.add(manager.uid)

		const columns = new Map<string, ChartPerson[]>()
		for (const report of reports(manager)) {
			if (shownTeam !== null && report.teams.includes(shownTeam)) {
				continue
			}
			if (report.teams.length === 0 || report.teams.includes(context ?? '')) {
				expand(report, addPerson(report, nodeId), report.teams.includes(context ?? '') ? context : null)
				continue
			}
			for (const team of report.teams) {
				columns.set(team, [...(columns.get(team) ?? []), report])
			}
		}

		for (const [team, teamMembers] of columns) {
			addColumn(team, manager, teamMembers, nodeId)
		}
	}

	/**
	 * The one team all of someone's reports are in, when it is not `team`
	 *
	 * @param person The person
	 * @param team The team the person is listed in
	 */
	function onlySubTeam(person: ChartPerson, team: string): string | null {
		const teams = new Set(reports(person).flatMap((report) => report.teams))
		const [subTeam] = teams
		return teams.size === 1 && subTeam !== team && reports(person).every((report) => report.teams.length > 0)
			? subTeam
			: null
	}

	/**
	 * Add a team card below `parentNodeId`
	 *
	 * @param team The team
	 * @param manager The person the members report to
	 * @param teamMembers The members reporting to `manager`
	 * @param parentNodeId The node to add the card below
	 * @param managerLeads The manager leads this team and gets no card of their own
	 */
	function addColumn(team: string, manager: ChartPerson, teamMembers: ChartPerson[], parentNodeId: string, managerLeads = false): void {
		const lead = managerLeads ? manager : teamMembers.find((person) => managesInTeam(person, team))
		const others = [...new Set([
			...teamMembers.filter((person) => person !== lead),
			...(lead ? reports(lead).filter((report) => report.teams.includes(team)) : []),
		])]

		const nodeId = `${parentNodeId}/team:${team}`
		nodes.push({
			nodeId,
			parentNodeId,
			_expanded: true,
			isTeam: true,
			uid: null,
			key: null,
			fullName: team,
			title: null,
			org: null,
			photoUrl: null,
			directReports: 0,
			totalReports: 0,
			lead: member(lead ?? manager),
			leadIsRepeat: !lead,
			members: others.map(member),
			teamSize: 1 + others.length,
		})

		const teamNode = nodes[nodes.length - 1]
		for (const person of others.filter(hasReports)) {
			const row = teamNode.members.find((m) => m.uid === person.uid)!
			// Someone who only manages one sub-team is shown as its lead, not as a card above it
			const subTeam = onlySubTeam(person, team)
			if (subTeam !== null && !expanded.has(person.uid)) {
				expanded.add(person.uid)
				row.subNodeId = `${nodeId}/team:${subTeam}`
				addColumn(subTeam, person, reports(person), nodeId, true)
			} else {
				row.subNodeId = addPerson(person, nodeId)
				expand(person, row.subNodeId, team)
			}
		}
		if (lead) {
			expand(lead, nodeId, team, team)
		}
	}

	expand(head, addPerson(head, null), head.teams[0] ?? null)
	return nodes
}

/**
 * The nodes to draw: a team member's own team or reports only show once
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
