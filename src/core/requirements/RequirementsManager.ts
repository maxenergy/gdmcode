import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"

export interface RequirementItem {
	id: string
	category: 'functional' | 'non-functional' | 'technical' | 'business'
	title: string
	description: string
	priority: 'high' | 'medium' | 'low'
	status: 'draft' | 'clarified' | 'approved' | 'implemented'
	questions: string[]
	answers: Record<string, string>
	dependencies: string[]
	acceptanceCriteria: string[]
	estimatedEffort?: number
	tags: string[]
	createdAt: Date
	updatedAt: Date
}

export interface RequirementsSession {
	id: string
	projectName: string
	description: string
	requirements: RequirementItem[]
	currentPhase: 'discovery' | 'clarification' | 'validation' | 'specification' | 'completed'
	completionPercentage: number
	metadata: {
		projectType: string[]
		domain: string[]
		techStack: string[]
		constraints: string[]
	}
	timeline: {
		startDate: Date
		targetDate?: Date
		milestones: Milestone[]
	}
	stakeholders: Stakeholder[]
	lastUpdated: Date
	version: number
}

export interface Milestone {
	id: string
	name: string
	description: string
	targetDate: Date
	requirements: string[]
	status: 'planned' | 'in-progress' | 'completed' | 'delayed'
}

export interface Stakeholder {
	id: string
	name: string
	role: string
	responsibilities: string[]
	contactInfo?: string
}

export class RequirementsManager {
	private static instance: RequirementsManager
	private sessions: Map<string, RequirementsSession> = new Map()
	private workspaceRoot: string

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
	}

	public static getInstance(workspaceRoot: string): RequirementsManager {
		if (!RequirementsManager.instance) {
			RequirementsManager.instance = new RequirementsManager(workspaceRoot)
		}
		return RequirementsManager.instance
	}

	public async createSession(
		projectName: string,
		description: string,
		metadata?: Partial<RequirementsSession['metadata']>
	): Promise<RequirementsSession> {
		const session: RequirementsSession = {
			id: this.generateSessionId(),
			projectName,
			description,
			requirements: [],
			currentPhase: 'discovery',
			completionPercentage: 0,
			metadata: {
				projectType: metadata?.projectType || [],
				domain: metadata?.domain || [],
				techStack: metadata?.techStack || [],
				constraints: metadata?.constraints || []
			},
			timeline: {
				startDate: new Date(),
				milestones: []
			},
			stakeholders: [],
			lastUpdated: new Date(),
			version: 1
		}

		this.sessions.set(session.id, session)
		await this.saveSession(session)
		return session
	}

	public async getSession(sessionId: string): Promise<RequirementsSession | undefined> {
		if (this.sessions.has(sessionId)) {
			return this.sessions.get(sessionId)
		}

		// Try to load from disk
		const session = await this.loadSession(sessionId)
		if (session) {
			this.sessions.set(sessionId, session)
		}
		return session
	}

	public async addRequirement(
		sessionId: string,
		requirement: Omit<RequirementItem, 'id' | 'createdAt' | 'updatedAt'>
	): Promise<RequirementItem> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Session ${sessionId} not found`)
		}

		const newRequirement: RequirementItem = {
			...requirement,
			id: this.generateRequirementId(),
			createdAt: new Date(),
			updatedAt: new Date()
		}

		session.requirements.push(newRequirement)
		session.lastUpdated = new Date()
		session.version++

		await this.saveSession(session)
		return newRequirement
	}

	public async updateRequirement(
		sessionId: string,
		requirementId: string,
		updates: Partial<RequirementItem>
	): Promise<RequirementItem> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Session ${sessionId} not found`)
		}

		const requirement = session.requirements.find(r => r.id === requirementId)
		if (!requirement) {
			throw new Error(`Requirement ${requirementId} not found`)
		}

		Object.assign(requirement, updates, { updatedAt: new Date() })
		session.lastUpdated = new Date()
		session.version++

		await this.saveSession(session)
		return requirement
	}

	public async updatePhase(
		sessionId: string,
		phase: RequirementsSession['currentPhase']
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Session ${sessionId} not found`)
		}

		session.currentPhase = phase
		session.completionPercentage = this.calculateCompletionPercentage(session)
		session.lastUpdated = new Date()
		session.version++

		await this.saveSession(session)
	}

	public async validateRequirements(sessionId: string): Promise<{
		isValid: boolean
		issues: string[]
		completionPercentage: number
		recommendations: string[]
	}> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Session ${sessionId} not found`)
		}

		const issues: string[] = []
		const recommendations: string[] = []

		// Check for completeness
		const incompleteRequirements = session.requirements.filter(r => 
			r.status === 'draft' || r.questions.length > Object.keys(r.answers).length
		)

		if (incompleteRequirements.length > 0) {
			issues.push(`${incompleteRequirements.length} requirements need clarification`)
		}

		// Check for conflicts
		const conflicts = this.detectConflicts(session.requirements)
		if (conflicts.length > 0) {
			issues.push(`${conflicts.length} potential conflicts detected`)
		}

		// Check for missing categories
		const categories = new Set(session.requirements.map(r => r.category))
		if (!categories.has('non-functional')) {
			recommendations.push("Consider adding non-functional requirements (performance, security, etc.)")
		}

		// Check for acceptance criteria
		const missingCriteria = session.requirements.filter(r => r.acceptanceCriteria.length === 0)
		if (missingCriteria.length > 0) {
			recommendations.push(`${missingCriteria.length} requirements missing acceptance criteria`)
		}

		const completionPercentage = this.calculateCompletionPercentage(session)
		const isValid = issues.length === 0 && completionPercentage >= 80

		return {
			isValid,
			issues,
			completionPercentage,
			recommendations
		}
	}

	public async generateSpecification(sessionId: string): Promise<string> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Session ${sessionId} not found`)
		}

		const spec = this.buildSpecificationDocument(session)
		
		// Save specification to file
		const specPath = path.join(this.workspaceRoot, '.kiro', 'requirements', `${sessionId}-specification.md`)
		await this.ensureDirectoryExists(path.dirname(specPath))
		await fs.writeFile(specPath, spec, 'utf-8')

		return spec
	}

	private calculateCompletionPercentage(session: RequirementsSession): number {
		if (session.requirements.length === 0) return 0

		const weights = {
			draft: 0.2,
			clarified: 0.6,
			approved: 1.0,
			implemented: 1.0
		}

		const totalWeight = session.requirements.reduce((sum, req) => {
			return sum + weights[req.status]
		}, 0)

		return Math.round((totalWeight / session.requirements.length) * 100)
	}

	private detectConflicts(requirements: RequirementItem[]): string[] {
		const conflicts: string[] = []
		
		// Simple conflict detection - can be enhanced
		for (let i = 0; i < requirements.length; i++) {
			for (let j = i + 1; j < requirements.length; j++) {
				const req1 = requirements[i]
				const req2 = requirements[j]
				
				// Check for contradictory requirements
				if (this.areConflicting(req1, req2)) {
					conflicts.push(`Conflict between ${req1.title} and ${req2.title}`)
				}
			}
		}

		return conflicts
	}

	private areConflicting(req1: RequirementItem, req2: RequirementItem): boolean {
		// Simple conflict detection logic - can be enhanced with more sophisticated analysis
		const conflictKeywords = [
			['synchronous', 'asynchronous'],
			['real-time', 'batch'],
			['public', 'private'],
			['simple', 'complex']
		]

		for (const [keyword1, keyword2] of conflictKeywords) {
			if (req1.description.toLowerCase().includes(keyword1) && 
				req2.description.toLowerCase().includes(keyword2)) {
				return true
			}
		}

		return false
	}

	private buildSpecificationDocument(session: RequirementsSession): string {
		const { requirements, projectName, description, metadata, timeline } = session

		const functionalReqs = requirements.filter(r => r.category === 'functional')
		const nonFunctionalReqs = requirements.filter(r => r.category === 'non-functional')
		const technicalReqs = requirements.filter(r => r.category === 'technical')
		const businessReqs = requirements.filter(r => r.category === 'business')

		return `# ${projectName} - Project Specification

## Executive Summary

${description}

**Project Type:** ${metadata.projectType.join(', ')}
**Domain:** ${metadata.domain.join(', ')}
**Technology Stack:** ${metadata.techStack.join(', ')}

## Functional Requirements

${functionalReqs.map(req => `### ${req.title}

**Description:** ${req.description}
**Priority:** ${req.priority}
**Status:** ${req.status}

**Acceptance Criteria:**
${req.acceptanceCriteria.map(criteria => `- ${criteria}`).join('\n')}

${req.dependencies.length > 0 ? `**Dependencies:** ${req.dependencies.join(', ')}` : ''}
`).join('\n')}

## Non-Functional Requirements

${nonFunctionalReqs.map(req => `### ${req.title}

**Description:** ${req.description}
**Priority:** ${req.priority}

**Acceptance Criteria:**
${req.acceptanceCriteria.map(criteria => `- ${criteria}`).join('\n')}
`).join('\n')}

## Technical Requirements

${technicalReqs.map(req => `### ${req.title}

**Description:** ${req.description}
**Priority:** ${req.priority}

**Acceptance Criteria:**
${req.acceptanceCriteria.map(criteria => `- ${criteria}`).join('\n')}
`).join('\n')}

## Business Requirements

${businessReqs.map(req => `### ${req.title}

**Description:** ${req.description}
**Priority:** ${req.priority}

**Acceptance Criteria:**
${req.acceptanceCriteria.map(criteria => `- ${criteria}`).join('\n')}
`).join('\n')}

## Implementation Roadmap

### High Priority Requirements
${requirements.filter(r => r.priority === 'high').map(r => `- ${r.title}`).join('\n')}

### Medium Priority Requirements
${requirements.filter(r => r.priority === 'medium').map(r => `- ${r.title}`).join('\n')}

### Low Priority Requirements
${requirements.filter(r => r.priority === 'low').map(r => `- ${r.title}`).join('\n')}

## Timeline

**Start Date:** ${timeline.startDate.toDateString()}
${timeline.targetDate ? `**Target Date:** ${timeline.targetDate.toDateString()}` : ''}

### Milestones
${timeline.milestones.map(milestone => `- **${milestone.name}** (${milestone.targetDate.toDateString()}): ${milestone.description}`).join('\n')}

---

*Generated on ${new Date().toDateString()} - Version ${session.version}*`
	}

	private async saveSession(session: RequirementsSession): Promise<void> {
		const sessionPath = path.join(this.workspaceRoot, '.kiro', 'requirements', `${session.id}.json`)
		await this.ensureDirectoryExists(path.dirname(sessionPath))
		await fs.writeFile(sessionPath, JSON.stringify(session, null, 2), 'utf-8')
	}

	private async loadSession(sessionId: string): Promise<RequirementsSession | undefined> {
		const sessionPath = path.join(this.workspaceRoot, '.kiro', 'requirements', `${sessionId}.json`)
		
		if (!(await fileExistsAtPath(sessionPath))) {
			return undefined
		}

		try {
			const content = await fs.readFile(sessionPath, 'utf-8')
			const session = JSON.parse(content) as RequirementsSession
			
			// Convert date strings back to Date objects
			session.lastUpdated = new Date(session.lastUpdated)
			session.timeline.startDate = new Date(session.timeline.startDate)
			if (session.timeline.targetDate) {
				session.timeline.targetDate = new Date(session.timeline.targetDate)
			}
			
			session.requirements.forEach(req => {
				req.createdAt = new Date(req.createdAt)
				req.updatedAt = new Date(req.updatedAt)
			})

			return session
		} catch (error) {
			console.error(`Failed to load requirements session ${sessionId}:`, error)
			return undefined
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
		}
	}

	private generateSessionId(): string {
		return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateRequirementId(): string {
		return `req_${Math.random().toString(36).substr(2, 9)}`
	}
}