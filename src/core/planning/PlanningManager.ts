import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { RequirementsManager, RequirementItem } from "../requirements/RequirementsManager"

export interface PlanningSession {
	id: string
	name: string
	description: string
	requirementsSessionId?: string
	status: PlanningStatus
	currentPhase: PlanningPhase
	iterations: PlanningIteration[]
	specifications: SpecificationDocument[]
	architecture: ArchitecturalDesign
	metadata: PlanningMetadata
	createdAt: Date
	updatedAt: Date
	version: number
}

export interface PlanningIteration {
	id: string
	version: number
	phase: PlanningPhase
	objectives: string[]
	deliverables: Deliverable[]
	feedback: IterationFeedback[]
	decisions: DesignDecision[]
	status: IterationStatus
	startTime: Date
	endTime?: Date
	duration?: number
}

export interface Deliverable {
	id: string
	name: string
	type: DeliverableType
	description: string
	content: string
	status: DeliverableStatus
	reviewComments: ReviewComment[]
	approvedBy?: string
	approvedAt?: Date
}

export interface IterationFeedback {
	id: string
	source: 'user' | 'system' | 'peer_review'
	type: 'clarification' | 'suggestion' | 'concern' | 'approval'
	content: string
	priority: 'low' | 'medium' | 'high' | 'critical'
	addressed: boolean
	response?: string
	timestamp: Date
}

export interface DesignDecision {
	id: string
	title: string
	description: string
	alternatives: Alternative[]
	selectedAlternative: string
	rationale: string
	implications: string[]
	stakeholders: string[]
	status: DecisionStatus
	timestamp: Date
}

export interface Alternative {
	id: string
	name: string
	description: string
	pros: string[]
	cons: string[]
	effort: number
	risk: 'low' | 'medium' | 'high'
	impact: 'low' | 'medium' | 'high'
}

export interface SpecificationDocument {
	id: string
	name: string
	type: SpecificationType
	content: string
	sections: SpecificationSection[]
	version: number
	status: DocumentStatus
	reviewers: string[]
	approvals: DocumentApproval[]
	lastModified: Date
}

export interface SpecificationSection {
	id: string
	title: string
	content: string
	subsections: SpecificationSection[]
	requirements: string[]
	diagrams: DiagramReference[]
}

export interface DiagramReference {
	id: string
	type: DiagramType
	title: string
	description: string
	mermaidCode?: string
	imageUrl?: string
}

export interface ArchitecturalDesign {
	overview: string
	principles: string[]
	patterns: ArchitecturalPattern[]
	components: ComponentDesign[]
	interfaces: InterfaceDesign[]
	dataFlow: DataFlowDesign
	deployment: DeploymentDesign
	constraints: ArchitecturalConstraint[]
}

export interface ComponentDesign {
	id: string
	name: string
	description: string
	responsibilities: string[]
	interfaces: string[]
	dependencies: string[]
	technology: string
	scalability: ScalabilityRequirement
	security: SecurityRequirement[]
}

export interface InterfaceDesign {
	id: string
	name: string
	type: 'api' | 'ui' | 'database' | 'message_queue' | 'file_system'
	description: string
	specification: string
	consumers: string[]
	providers: string[]
	contracts: InterfaceContract[]
}

export interface PlanningMetadata {
	projectType: string
	domain: string
	complexity: 'low' | 'medium' | 'high'
	timeline: {
		estimatedDuration: number
		milestones: Milestone[]
		dependencies: string[]
	}
	stakeholders: Stakeholder[]
	constraints: string[]
	assumptions: string[]
	risks: RiskAssessment[]
}

export enum PlanningStatus {
	Created = 'created',
	InProgress = 'in_progress',
	UnderReview = 'under_review',
	Approved = 'approved',
	Rejected = 'rejected',
	Completed = 'completed'
}

export enum PlanningPhase {
	Initiation = 'initiation',
	Analysis = 'analysis',
	Design = 'design',
	Specification = 'specification',
	Review = 'review',
	Finalization = 'finalization'
}

export enum IterationStatus {
	Planning = 'planning',
	InProgress = 'in_progress',
	Review = 'review',
	Completed = 'completed',
	Cancelled = 'cancelled'
}

export enum DeliverableType {
	TechnicalSpec = 'technical_spec',
	ArchitecturalDiagram = 'architectural_diagram',
	APISpecification = 'api_specification',
	DatabaseSchema = 'database_schema',
	UserStory = 'user_story',
	TestPlan = 'test_plan',
	DeploymentPlan = 'deployment_plan'
}

export enum DeliverableStatus {
	Draft = 'draft',
	InReview = 'in_review',
	Approved = 'approved',
	Rejected = 'rejected'
}

export enum DecisionStatus {
	Proposed = 'proposed',
	UnderReview = 'under_review',
	Approved = 'approved',
	Rejected = 'rejected',
	Implemented = 'implemented'
}

export enum SpecificationType {
	Technical = 'technical',
	Functional = 'functional',
	API = 'api',
	Database = 'database',
	Security = 'security',
	Performance = 'performance'
}

export enum DocumentStatus {
	Draft = 'draft',
	Review = 'review',
	Approved = 'approved',
	Published = 'published'
}

export enum DiagramType {
	Architecture = 'architecture',
	Sequence = 'sequence',
	Class = 'class',
	Database = 'database',
	Deployment = 'deployment',
	Flow = 'flow'
}

export interface ReviewComment {
	id: string
	reviewer: string
	content: string
	type: 'suggestion' | 'issue' | 'question' | 'approval'
	resolved: boolean
	timestamp: Date
}

export interface DocumentApproval {
	approver: string
	status: 'approved' | 'rejected' | 'conditional'
	comments: string
	timestamp: Date
}

export interface ArchitecturalPattern {
	name: string
	description: string
	applicability: string
	benefits: string[]
	drawbacks: string[]
	implementation: string
}

export interface DataFlowDesign {
	overview: string
	flows: DataFlow[]
	storages: DataStorage[]
	transformations: DataTransformation[]
}

export interface DataFlow {
	id: string
	name: string
	source: string
	destination: string
	dataType: string
	volume: string
	frequency: string
	security: string[]
}

export interface DataStorage {
	id: string
	name: string
	type: 'database' | 'cache' | 'file_system' | 'message_queue'
	technology: string
	capacity: string
	backup: string
	security: string[]
}

export interface DataTransformation {
	id: string
	name: string
	input: string
	output: string
	logic: string
	performance: string
}

export interface DeploymentDesign {
	overview: string
	environments: DeploymentEnvironment[]
	infrastructure: InfrastructureComponent[]
	scaling: ScalingStrategy
	monitoring: MonitoringStrategy
}

export interface DeploymentEnvironment {
	name: string
	purpose: string
	configuration: Record<string, any>
	resources: ResourceRequirement[]
}

export interface InfrastructureComponent {
	name: string
	type: string
	specifications: Record<string, any>
	dependencies: string[]
}

export interface ScalingStrategy {
	type: 'horizontal' | 'vertical' | 'hybrid'
	triggers: string[]
	limits: Record<string, number>
}

export interface MonitoringStrategy {
	metrics: string[]
	alerts: AlertRule[]
	dashboards: string[]
}

export interface AlertRule {
	name: string
	condition: string
	severity: 'low' | 'medium' | 'high' | 'critical'
	actions: string[]
}

export interface ArchitecturalConstraint {
	type: 'technical' | 'business' | 'regulatory' | 'performance'
	description: string
	impact: string
	mitigation: string
}

export interface ScalabilityRequirement {
	expectedLoad: string
	scalingStrategy: string
	bottlenecks: string[]
	monitoring: string[]
}

export interface SecurityRequirement {
	type: 'authentication' | 'authorization' | 'encryption' | 'audit'
	description: string
	implementation: string
	compliance: string[]
}

export interface InterfaceContract {
	operation: string
	input: string
	output: string
	errors: string[]
	constraints: string[]
}

export interface Milestone {
	name: string
	description: string
	targetDate: Date
	deliverables: string[]
	dependencies: string[]
}

export interface Stakeholder {
	name: string
	role: string
	responsibilities: string[]
	contactInfo?: string
}

export interface RiskAssessment {
	id: string
	description: string
	probability: 'low' | 'medium' | 'high'
	impact: 'low' | 'medium' | 'high'
	mitigation: string
	owner: string
}

export class PlanningManager {
	private static instance: PlanningManager
	private sessions: Map<string, PlanningSession> = new Map()
	private workspaceRoot: string
	private context: vscode.ExtensionContext
	private requirementsManager: RequirementsManager

	private constructor(context: vscode.ExtensionContext, workspaceRoot: string) {
		this.context = context
		this.workspaceRoot = workspaceRoot
		this.requirementsManager = RequirementsManager.getInstance(workspaceRoot)
	}

	public static getInstance(context: vscode.ExtensionContext, workspaceRoot: string): PlanningManager {
		if (!PlanningManager.instance) {
			PlanningManager.instance = new PlanningManager(context, workspaceRoot)
		}
		return PlanningManager.instance
	}

	/**
	 * Create a new planning session
	 */
	public async createPlanningSession(
		name: string,
		description: string,
		requirementsSessionId?: string,
		metadata: Partial<PlanningMetadata> = {}
	): Promise<PlanningSession> {
		const session: PlanningSession = {
			id: this.generateSessionId(),
			name,
			description,
			requirementsSessionId,
			status: PlanningStatus.Created,
			currentPhase: PlanningPhase.Initiation,
			iterations: [],
			specifications: [],
			architecture: this.initializeArchitecture(),
			metadata: {
				projectType: metadata.projectType || 'web',
				domain: metadata.domain || 'general',
				complexity: metadata.complexity || 'medium',
				timeline: metadata.timeline || {
					estimatedDuration: 0,
					milestones: [],
					dependencies: []
				},
				stakeholders: metadata.stakeholders || [],
				constraints: metadata.constraints || [],
				assumptions: metadata.assumptions || [],
				risks: metadata.risks || []
			},
			createdAt: new Date(),
			updatedAt: new Date(),
			version: 1
		}

		this.sessions.set(session.id, session)
		await this.persistSession(session)

		return session
	}

	/**
	 * Start a new planning iteration
	 */
	public async startIteration(
		sessionId: string,
		phase: PlanningPhase,
		objectives: string[]
	): Promise<PlanningIteration> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const iteration: PlanningIteration = {
			id: this.generateIterationId(),
			version: session.iterations.length + 1,
			phase,
			objectives,
			deliverables: [],
			feedback: [],
			decisions: [],
			status: IterationStatus.Planning,
			startTime: new Date()
		}

		session.iterations.push(iteration)
		session.currentPhase = phase
		session.status = PlanningStatus.InProgress
		session.updatedAt = new Date()

		await this.persistSession(session)
		return iteration
	}

	/**
	 * Add feedback to current iteration
	 */
	public async addIterationFeedback(
		sessionId: string,
		iterationId: string,
		feedback: Omit<IterationFeedback, 'id' | 'timestamp'>
	): Promise<IterationFeedback> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const iteration = session.iterations.find(i => i.id === iterationId)
		if (!iteration) {
			throw new Error(`Iteration ${iterationId} not found`)
		}

		const newFeedback: IterationFeedback = {
			...feedback,
			id: this.generateFeedbackId(),
			timestamp: new Date()
		}

		iteration.feedback.push(newFeedback)
		session.updatedAt = new Date()

		await this.persistSession(session)
		return newFeedback
	}

	/**
	 * Make a design decision
	 */
	public async makeDesignDecision(
		sessionId: string,
		iterationId: string,
		decision: Omit<DesignDecision, 'id' | 'timestamp'>
	): Promise<DesignDecision> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const iteration = session.iterations.find(i => i.id === iterationId)
		if (!iteration) {
			throw new Error(`Iteration ${iterationId} not found`)
		}

		const newDecision: DesignDecision = {
			...decision,
			id: this.generateDecisionId(),
			timestamp: new Date()
		}

		iteration.decisions.push(newDecision)
		session.updatedAt = new Date()

		await this.persistSession(session)
		return newDecision
	}

	/**
	 * Create a deliverable
	 */
	public async createDeliverable(
		sessionId: string,
		iterationId: string,
		deliverable: Omit<Deliverable, 'id' | 'reviewComments'>
	): Promise<Deliverable> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const iteration = session.iterations.find(i => i.id === iterationId)
		if (!iteration) {
			throw new Error(`Iteration ${iterationId} not found`)
		}

		const newDeliverable: Deliverable = {
			...deliverable,
			id: this.generateDeliverableId(),
			reviewComments: []
		}

		iteration.deliverables.push(newDeliverable)
		session.updatedAt = new Date()

		await this.persistSession(session)
		return newDeliverable
	}

	/**
	 * Generate specification document
	 */
	public async generateSpecification(
		sessionId: string,
		type: SpecificationType,
		name: string,
		content: string,
		sections: SpecificationSection[] = []
	): Promise<SpecificationDocument> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const specification: SpecificationDocument = {
			id: this.generateSpecificationId(),
			name,
			type,
			content,
			sections,
			version: 1,
			status: DocumentStatus.Draft,
			reviewers: [],
			approvals: [],
			lastModified: new Date()
		}

		session.specifications.push(specification)
		session.updatedAt = new Date()

		await this.persistSession(session)
		return specification
	}

	/**
	 * Update architectural design
	 */
	public async updateArchitecture(
		sessionId: string,
		updates: Partial<ArchitecturalDesign>
	): Promise<ArchitecturalDesign> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		Object.assign(session.architecture, updates)
		session.updatedAt = new Date()

		await this.persistSession(session)
		return session.architecture
	}

	/**
	 * Complete current iteration
	 */
	public async completeIteration(
		sessionId: string,
		iterationId: string,
		summary: string
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const iteration = session.iterations.find(i => i.id === iterationId)
		if (!iteration) {
			throw new Error(`Iteration ${iterationId} not found`)
		}

		iteration.status = IterationStatus.Completed
		iteration.endTime = new Date()
		iteration.duration = iteration.endTime.getTime() - iteration.startTime.getTime()

		// Add completion summary as feedback
		await this.addIterationFeedback(sessionId, iterationId, {
			source: 'system',
			type: 'approval',
			content: summary,
			priority: 'medium',
			addressed: true
		})

		session.updatedAt = new Date()
		await this.persistSession(session)
	}

	/**
	 * Get planning session
	 */
	public async getSession(sessionId: string): Promise<PlanningSession | undefined> {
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

	/**
	 * Generate planning report
	 */
	public generatePlanningReport(sessionId: string): string {
		const session = this.sessions.get(sessionId)
		if (!session) {
			return `Planning session ${sessionId} not found`
		}

		const totalIterations = session.iterations.length
		const completedIterations = session.iterations.filter(i => i.status === IterationStatus.Completed).length
		const totalDeliverables = session.iterations.reduce((sum, i) => sum + i.deliverables.length, 0)
		const approvedDeliverables = session.iterations.reduce((sum, i) => 
			sum + i.deliverables.filter(d => d.status === DeliverableStatus.Approved).length, 0)

		let report = `**Planning Report: ${session.name}**\n\n`
		report += `- **Status:** ${session.status}\n`
		report += `- **Current Phase:** ${session.currentPhase}\n`
		report += `- **Iterations:** ${completedIterations}/${totalIterations}\n`
		report += `- **Deliverables:** ${approvedDeliverables}/${totalDeliverables} approved\n`
		report += `- **Specifications:** ${session.specifications.length}\n`
		report += `- **Version:** ${session.version}\n\n`

		report += `**Project Metadata:**\n`
		report += `- **Type:** ${session.metadata.projectType}\n`
		report += `- **Domain:** ${session.metadata.domain}\n`
		report += `- **Complexity:** ${session.metadata.complexity}\n`
		report += `- **Stakeholders:** ${session.metadata.stakeholders.length}\n\n`

		if (session.iterations.length > 0) {
			report += `**Recent Iterations:**\n`
			session.iterations.slice(-3).forEach((iteration, index) => {
				const statusIcon = this.getIterationStatusIcon(iteration.status)
				const duration = iteration.duration ? this.formatDuration(iteration.duration) : 'N/A'
				report += `${index + 1}. ${statusIcon} **${iteration.phase}** (v${iteration.version}) - ${duration}\n`
				report += `   - Objectives: ${iteration.objectives.length}\n`
				report += `   - Deliverables: ${iteration.deliverables.length}\n`
				report += `   - Decisions: ${iteration.decisions.length}\n`
			})
		}

		if (session.specifications.length > 0) {
			report += `\n**Specifications:**\n`
			session.specifications.forEach((spec, index) => {
				const statusIcon = this.getDocumentStatusIcon(spec.status)
				report += `${index + 1}. ${statusIcon} **${spec.name}** (${spec.type}) - v${spec.version}\n`
			})
		}

		return report
	}

	/**
	 * Get planning recommendations
	 */
	public getPlanningRecommendations(sessionId: string): string[] {
		const session = this.sessions.get(sessionId)
		if (!session) {
			return []
		}

		const recommendations: string[] = []

		// Check for incomplete iterations
		const incompleteIterations = session.iterations.filter(i => i.status !== IterationStatus.Completed)
		if (incompleteIterations.length > 0) {
			recommendations.push(`Complete ${incompleteIterations.length} pending iteration(s)`)
		}

		// Check for unaddressed feedback
		const unaddressedFeedback = session.iterations.reduce((sum, i) => 
			sum + i.feedback.filter(f => !f.addressed && f.priority === 'high').length, 0)
		if (unaddressedFeedback > 0) {
			recommendations.push(`Address ${unaddressedFeedback} high-priority feedback item(s)`)
		}

		// Check for missing specifications
		if (session.specifications.length === 0) {
			recommendations.push('Create technical specifications for the project')
		}

		// Check for architectural completeness
		if (!session.architecture.overview) {
			recommendations.push('Define architectural overview and principles')
		}

		if (session.architecture.components.length === 0) {
			recommendations.push('Design system components and their interactions')
		}

		return recommendations
	}

	private initializeArchitecture(): ArchitecturalDesign {
		return {
			overview: '',
			principles: [],
			patterns: [],
			components: [],
			interfaces: [],
			dataFlow: {
				overview: '',
				flows: [],
				storages: [],
				transformations: []
			},
			deployment: {
				overview: '',
				environments: [],
				infrastructure: [],
				scaling: {
					type: 'horizontal',
					triggers: [],
					limits: {}
				},
				monitoring: {
					metrics: [],
					alerts: [],
					dashboards: []
				}
			},
			constraints: []
		}
	}

	private async persistSession(session: PlanningSession): Promise<void> {
		try {
			const sessionPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'planning',
				`${session.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(sessionPath))
			await fs.writeFile(sessionPath, JSON.stringify(session, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist planning session ${session.id}:`, error)
		}
	}

	private async loadSession(sessionId: string): Promise<PlanningSession | undefined> {
		try {
			const sessionPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'planning',
				`${sessionId}.json`
			)

			if (!(await fileExistsAtPath(sessionPath))) {
				return undefined
			}

			const content = await fs.readFile(sessionPath, 'utf-8')
			const session = JSON.parse(content) as PlanningSession

			// Convert date strings back to Date objects
			session.createdAt = new Date(session.createdAt)
			session.updatedAt = new Date(session.updatedAt)
			session.iterations.forEach(iteration => {
				iteration.startTime = new Date(iteration.startTime)
				if (iteration.endTime) {
					iteration.endTime = new Date(iteration.endTime)
				}
				iteration.feedback.forEach(feedback => {
					feedback.timestamp = new Date(feedback.timestamp)
				})
				iteration.decisions.forEach(decision => {
					decision.timestamp = new Date(decision.timestamp)
				})
			})

			return session
		} catch (error) {
			console.error(`Failed to load planning session ${sessionId}:`, error)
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

	private getIterationStatusIcon(status: IterationStatus): string {
		switch (status) {
			case IterationStatus.Planning: return '📋'
			case IterationStatus.InProgress: return '🔄'
			case IterationStatus.Review: return '👀'
			case IterationStatus.Completed: return '✅'
			case IterationStatus.Cancelled: return '❌'
			default: return '❓'
		}
	}

	private getDocumentStatusIcon(status: DocumentStatus): string {
		switch (status) {
			case DocumentStatus.Draft: return '📝'
			case DocumentStatus.Review: return '👀'
			case DocumentStatus.Approved: return '✅'
			case DocumentStatus.Published: return '📚'
			default: return '❓'
		}
	}

	private formatDuration(milliseconds: number): string {
		const seconds = Math.floor(milliseconds / 1000)
		const minutes = Math.floor(seconds / 60)
		const hours = Math.floor(minutes / 60)

		if (hours > 0) {
			return `${hours}h ${minutes % 60}m`
		} else if (minutes > 0) {
			return `${minutes}m ${seconds % 60}s`
		} else {
			return `${seconds}s`
		}
	}

	private generateSessionId(): string {
		return `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateIterationId(): string {
		return `iter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateFeedbackId(): string {
		return `fb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateDecisionId(): string {
		return `dec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateDeliverableId(): string {
		return `del_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateSpecificationId(): string {
		return `spec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}