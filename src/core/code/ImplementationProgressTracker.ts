import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { PlanningManager, PlanningSession, SpecificationDocument } from "../planning/PlanningManager"
import { RequirementsManager, RequirementItem } from "../requirements/RequirementsManager"
import { ContextAwareCodeGenerator, GeneratedCode } from "./ContextAwareCodeGenerator"
import { EventManager } from "../lifecycle/EventManager"

export interface ImplementationProject {
	id: string
	name: string
	description: string
	planningSessionId?: string
	requirementsSessionId?: string
	status: ProjectStatus
	milestones: Milestone[]
	components: ComponentImplementation[]
	metrics: ProjectMetrics
	timeline: ProjectTimeline
	quality: QualityMetrics
	createdAt: Date
	updatedAt: Date
}

export interface Milestone {
	id: string
	name: string
	description: string
	targetDate: Date
	actualDate?: Date
	status: MilestoneStatus
	deliverables: string[]
	dependencies: string[]
	progress: number // 0-100
	blockers: Blocker[]
}

export interface ComponentImplementation {
	id: string
	name: string
	type: ComponentType
	description: string
	requirements: string[]
	specifications: string[]
	generatedCode: string[]
	status: ComponentStatus
	progress: ComponentProgress
	quality: ComponentQuality
	dependencies: string[]
	tests: TestSuite[]
	documentation: string
	createdAt: Date
	updatedAt: Date
}

export interface ComponentProgress {
	design: number // 0-100
	implementation: number // 0-100
	testing: number // 0-100
	documentation: number // 0-100
	review: number // 0-100
	overall: number // 0-100
}

export interface ComponentQuality {
	codeQuality: number // 0-100
	testCoverage: number // 0-100
	documentation: number // 0-100
	maintainability: number // 0-100
	performance: number // 0-100
	security: number // 0-100
	overall: number // 0-100
}

export interface TestSuite {
	id: string
	name: string
	type: TestType
	status: TestStatus
	coverage: number
	results: TestResult[]
	lastRun: Date
}

export interface TestResult {
	id: string
	name: string
	status: 'passed' | 'failed' | 'skipped'
	duration: number
	error?: string
	timestamp: Date
}

export interface ProjectMetrics {
	totalComponents: number
	completedComponents: number
	totalRequirements: number
	implementedRequirements: number
	totalSpecifications: number
	implementedSpecifications: number
	codeMetrics: CodeMetrics
	qualityMetrics: QualityMetrics
	timeMetrics: TimeMetrics
}

export interface CodeMetrics {
	totalLines: number
	productionLines: number
	testLines: number
	documentationLines: number
	duplicateLines: number
	technicalDebt: number
	complexity: number
}

export interface QualityMetrics {
	overallQuality: number
	codeQuality: number
	testCoverage: number
	documentationCoverage: number
	maintainabilityIndex: number
	securityScore: number
	performanceScore: number
}

export interface TimeMetrics {
	estimatedHours: number
	actualHours: number
	remainingHours: number
	efficiency: number // actual vs estimated
	velocity: number // story points per iteration
}

export interface ProjectTimeline {
	startDate: Date
	estimatedEndDate: Date
	actualEndDate?: Date
	phases: TimelinePhase[]
	iterations: ImplementationIteration[]
}

export interface TimelinePhase {
	id: string
	name: string
	description: string
	startDate: Date
	endDate: Date
	status: PhaseStatus
	deliverables: string[]
	progress: number
}

export interface ImplementationIteration {
	id: string
	name: string
	startDate: Date
	endDate: Date
	status: IterationStatus
	goals: string[]
	deliverables: string[]
	velocity: number
	burndown: BurndownPoint[]
}

export interface BurndownPoint {
	date: Date
	remainingWork: number
	completedWork: number
}

export interface Blocker {
	id: string
	title: string
	description: string
	severity: BlockerSeverity
	status: BlockerStatus
	assignee?: string
	createdAt: Date
	resolvedAt?: Date
}

export interface ProgressReport {
	projectId: string
	generatedAt: Date
	summary: ProgressSummary
	milestones: MilestoneProgress[]
	components: ComponentProgress[]
	quality: QualityReport
	timeline: TimelineReport
	recommendations: string[]
	risks: RiskAssessment[]
}

export interface ProgressSummary {
	overallProgress: number
	onTrack: boolean
	estimatedCompletion: Date
	blockers: number
	quality: number
	velocity: number
}

export interface MilestoneProgress {
	milestoneId: string
	name: string
	progress: number
	status: MilestoneStatus
	daysRemaining: number
	onTrack: boolean
}

export interface QualityReport {
	overallScore: number
	codeQuality: number
	testCoverage: number
	documentation: number
	trends: QualityTrend[]
	issues: QualityIssue[]
}

export interface QualityTrend {
	metric: string
	trend: 'improving' | 'declining' | 'stable'
	change: number
	period: string
}

export interface QualityIssue {
	type: 'code' | 'test' | 'documentation' | 'security' | 'performance'
	severity: 'low' | 'medium' | 'high' | 'critical'
	description: string
	component: string
	recommendation: string
}

export interface TimelineReport {
	onSchedule: boolean
	daysAhead: number
	daysBehind: number
	criticalPath: string[]
	upcomingMilestones: Milestone[]
	risks: TimelineRisk[]
}

export interface TimelineRisk {
	type: 'schedule' | 'resource' | 'dependency' | 'scope'
	severity: 'low' | 'medium' | 'high' | 'critical'
	description: string
	impact: string
	mitigation: string
}

export interface RiskAssessment {
	id: string
	type: 'technical' | 'schedule' | 'resource' | 'quality' | 'external'
	severity: 'low' | 'medium' | 'high' | 'critical'
	probability: number // 0-100
	impact: number // 0-100
	description: string
	mitigation: string
	owner: string
	status: 'identified' | 'mitigating' | 'resolved' | 'accepted'
}

export enum ProjectStatus {
	Planning = 'planning',
	InProgress = 'in_progress',
	OnHold = 'on_hold',
	Completed = 'completed',
	Cancelled = 'cancelled'
}

export enum MilestoneStatus {
	NotStarted = 'not_started',
	InProgress = 'in_progress',
	Completed = 'completed',
	Delayed = 'delayed',
	Cancelled = 'cancelled'
}

export enum ComponentType {
	Frontend = 'frontend',
	Backend = 'backend',
	Database = 'database',
	API = 'api',
	Service = 'service',
	Library = 'library',
	Integration = 'integration',
	Infrastructure = 'infrastructure'
}

export enum ComponentStatus {
	NotStarted = 'not_started',
	Designing = 'designing',
	Implementing = 'implementing',
	Testing = 'testing',
	Reviewing = 'reviewing',
	Completed = 'completed',
	Blocked = 'blocked'
}

export enum TestType {
	Unit = 'unit',
	Integration = 'integration',
	E2E = 'e2e',
	Performance = 'performance',
	Security = 'security',
	Accessibility = 'accessibility'
}

export enum TestStatus {
	NotStarted = 'not_started',
	Running = 'running',
	Passed = 'passed',
	Failed = 'failed',
	Skipped = 'skipped'
}

export enum PhaseStatus {
	NotStarted = 'not_started',
	InProgress = 'in_progress',
	Completed = 'completed',
	Delayed = 'delayed'
}

export enum IterationStatus {
	Planning = 'planning',
	Active = 'active',
	Completed = 'completed',
	Cancelled = 'cancelled'
}

export enum BlockerSeverity {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export enum BlockerStatus {
	Open = 'open',
	InProgress = 'in_progress',
	Resolved = 'resolved',
	Closed = 'closed'
}

export class ImplementationProgressTracker {
	private static instance: ImplementationProgressTracker
	private workspaceRoot: string
	private planningManager: PlanningManager
	private requirementsManager: RequirementsManager
	private codeGenerator: ContextAwareCodeGenerator
	private eventManager: EventManager
	private projects: Map<string, ImplementationProject> = new Map()

	private constructor(workspaceRoot: string, context: vscode.ExtensionContext) {
		this.workspaceRoot = workspaceRoot
		this.planningManager = PlanningManager.getInstance(context, workspaceRoot)
		this.requirementsManager = RequirementsManager.getInstance(workspaceRoot)
		this.codeGenerator = ContextAwareCodeGenerator.getInstance(workspaceRoot, context)
		this.eventManager = EventManager.getInstance()
	}

	public static getInstance(workspaceRoot: string, context: vscode.ExtensionContext): ImplementationProgressTracker {
		if (!ImplementationProgressTracker.instance) {
			ImplementationProgressTracker.instance = new ImplementationProgressTracker(workspaceRoot, context)
		}
		return ImplementationProgressTracker.instance
	}

	/**
	 * Create a new implementation project
	 */
	public async createProject(
		name: string,
		description: string,
		planningSessionId?: string,
		requirementsSessionId?: string
	): Promise<ImplementationProject> {
		const project: ImplementationProject = {
			id: this.generateProjectId(),
			name,
			description,
			planningSessionId,
			requirementsSessionId,
			status: ProjectStatus.Planning,
			milestones: [],
			components: [],
			metrics: this.initializeProjectMetrics(),
			timeline: this.initializeTimeline(),
			quality: this.initializeQualityMetrics(),
			createdAt: new Date(),
			updatedAt: new Date()
		}

		// Initialize from planning session if provided
		if (planningSessionId) {
			await this.initializeFromPlanningSession(project, planningSessionId)
		}

		// Initialize from requirements if provided
		if (requirementsSessionId) {
			await this.initializeFromRequirements(project, requirementsSessionId)
		}

		this.projects.set(project.id, project)
		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:project_created', {
			projectId: project.id,
			name,
			planningSessionId,
			requirementsSessionId
		}, 'progress_tracker')

		return project
	}

	/**
	 * Add a milestone to the project
	 */
	public async addMilestone(
		projectId: string,
		milestone: Omit<Milestone, 'id' | 'progress' | 'blockers'>
	): Promise<Milestone> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const newMilestone: Milestone = {
			...milestone,
			id: this.generateMilestoneId(),
			progress: 0,
			blockers: []
		}

		project.milestones.push(newMilestone)
		project.updatedAt = new Date()

		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:milestone_added', {
			projectId,
			milestoneId: newMilestone.id,
			name: newMilestone.name
		}, 'progress_tracker')

		return newMilestone
	}

	/**
	 * Add a component to the project
	 */
	public async addComponent(
		projectId: string,
		component: Omit<ComponentImplementation, 'id' | 'progress' | 'quality' | 'tests' | 'createdAt' | 'updatedAt'>
	): Promise<ComponentImplementation> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const newComponent: ComponentImplementation = {
			...component,
			id: this.generateComponentId(),
			progress: this.initializeComponentProgress(),
			quality: this.initializeComponentQuality(),
			tests: [],
			createdAt: new Date(),
			updatedAt: new Date()
		}

		project.components.push(newComponent)
		project.metrics.totalComponents++
		project.updatedAt = new Date()

		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:component_added', {
			projectId,
			componentId: newComponent.id,
			name: newComponent.name,
			type: newComponent.type
		}, 'progress_tracker')

		return newComponent
	}

	/**
	 * Update component progress
	 */
	public async updateComponentProgress(
		projectId: string,
		componentId: string,
		progress: Partial<ComponentProgress>
	): Promise<ComponentImplementation> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const component = project.components.find(c => c.id === componentId)
		if (!component) {
			throw new Error(`Component ${componentId} not found`)
		}

		// Update progress
		Object.assign(component.progress, progress)

		// Calculate overall progress
		component.progress.overall = this.calculateOverallProgress(component.progress)

		// Update component status based on progress
		component.status = this.determineComponentStatus(component.progress)
		component.updatedAt = new Date()

		// Update project metrics
		await this.updateProjectMetrics(project)

		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:component_progress_updated', {
			projectId,
			componentId,
			progress: component.progress.overall,
			status: component.status
		}, 'progress_tracker')

		return component
	}

	/**
	 * Update milestone progress
	 */
	public async updateMilestoneProgress(
		projectId: string,
		milestoneId: string,
		progress: number
	): Promise<Milestone> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const milestone = project.milestones.find(m => m.id === milestoneId)
		if (!milestone) {
			throw new Error(`Milestone ${milestoneId} not found`)
		}

		milestone.progress = Math.max(0, Math.min(100, progress))
		milestone.status = this.determineMilestoneStatus(milestone)

		if (milestone.progress === 100 && milestone.status !== MilestoneStatus.Completed) {
			milestone.status = MilestoneStatus.Completed
			milestone.actualDate = new Date()
		}

		project.updatedAt = new Date()
		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:milestone_progress_updated', {
			projectId,
			milestoneId,
			progress: milestone.progress,
			status: milestone.status
		}, 'progress_tracker')

		return milestone
	}

	/**
	 * Add a blocker to a milestone
	 */
	public async addBlocker(
		projectId: string,
		milestoneId: string,
		blocker: Omit<Blocker, 'id' | 'createdAt'>
	): Promise<Blocker> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const milestone = project.milestones.find(m => m.id === milestoneId)
		if (!milestone) {
			throw new Error(`Milestone ${milestoneId} not found`)
		}

		const newBlocker: Blocker = {
			...blocker,
			id: this.generateBlockerId(),
			createdAt: new Date()
		}

		milestone.blockers.push(newBlocker)
		project.updatedAt = new Date()

		await this.persistProject(project)

		this.eventManager.emitLifecycleEvent('implementation:blocker_added', {
			projectId,
			milestoneId,
			blockerId: newBlocker.id,
			severity: newBlocker.severity
		}, 'progress_tracker')

		return newBlocker
	}

	/**
	 * Generate progress report
	 */
	public async generateProgressReport(projectId: string): Promise<ProgressReport> {
		const project = await this.getProject(projectId)
		if (!project) {
			throw new Error(`Project ${projectId} not found`)
		}

		const report: ProgressReport = {
			projectId,
			generatedAt: new Date(),
			summary: this.generateProgressSummary(project),
			milestones: this.generateMilestoneProgress(project),
			components: project.components.map(c => c.progress),
			quality: this.generateQualityReport(project),
			timeline: this.generateTimelineReport(project),
			recommendations: this.generateRecommendations(project),
			risks: this.assessRisks(project)
		}

		return report
	}

	/**
	 * Get project velocity
	 */
	public calculateVelocity(projectId: string, iterations: number = 3): number {
		const project = this.projects.get(projectId)
		if (!project) {
			return 0
		}

		const recentIterations = project.timeline.iterations
			.filter(i => i.status === IterationStatus.Completed)
			.slice(-iterations)

		if (recentIterations.length === 0) {
			return 0
		}

		const totalVelocity = recentIterations.reduce((sum, iteration) => sum + iteration.velocity, 0)
		return totalVelocity / recentIterations.length
	}

	/**
	 * Predict completion date
	 */
	public predictCompletionDate(projectId: string): Date {
		const project = this.projects.get(projectId)
		if (!project) {
			return new Date()
		}

		const velocity = this.calculateVelocity(projectId)
		if (velocity === 0) {
			return project.timeline.estimatedEndDate
		}

		const remainingWork = this.calculateRemainingWork(project)
		const remainingIterations = Math.ceil(remainingWork / velocity)
		const iterationLength = 14 // 2 weeks in days

		const predictedDate = new Date()
		predictedDate.setDate(predictedDate.getDate() + (remainingIterations * iterationLength))

		return predictedDate
	}

	/**
	 * Get project health score
	 */
	public calculateHealthScore(projectId: string): number {
		const project = this.projects.get(projectId)
		if (!project) {
			return 0
		}

		const progressScore = this.calculateOverallProjectProgress(project)
		const qualityScore = project.quality.overallQuality
		const timelineScore = this.calculateTimelineScore(project)
		const blockerScore = this.calculateBlockerScore(project)

		return Math.round((progressScore + qualityScore + timelineScore + blockerScore) / 4)
	}

	private async getProject(projectId: string): Promise<ImplementationProject | undefined> {
		if (this.projects.has(projectId)) {
			return this.projects.get(projectId)
		}

		// Try to load from disk
		const project = await this.loadProject(projectId)
		if (project) {
			this.projects.set(projectId, project)
		}
		return project
	}

	private async initializeFromPlanningSession(
		project: ImplementationProject,
		planningSessionId: string
	): Promise<void> {
		const planningSession = await this.planningManager.getSession(planningSessionId)
		if (!planningSession) {
			return
		}

		// Create milestones from planning phases
		const phases = ['design', 'implementation', 'testing', 'deployment']
		for (const phase of phases) {
			const milestone: Milestone = {
				id: this.generateMilestoneId(),
				name: `${phase.charAt(0).toUpperCase() + phase.slice(1)} Phase`,
				description: `Complete ${phase} phase`,
				targetDate: new Date(Date.now() + (phases.indexOf(phase) + 1) * 30 * 24 * 60 * 60 * 1000),
				status: MilestoneStatus.NotStarted,
				deliverables: [],
				dependencies: phases.indexOf(phase) > 0 ? [phases[phases.indexOf(phase) - 1]] : [],
				progress: 0,
				blockers: []
			}
			project.milestones.push(milestone)
		}

		// Create components from specifications
		for (const spec of planningSession.specifications) {
			const component: ComponentImplementation = {
				id: this.generateComponentId(),
				name: spec.name,
				type: this.determineComponentType(spec.type),
				description: spec.content.substring(0, 200),
				requirements: [],
				specifications: [spec.id],
				generatedCode: [],
				status: ComponentStatus.NotStarted,
				progress: this.initializeComponentProgress(),
				quality: this.initializeComponentQuality(),
				dependencies: [],
				tests: [],
				documentation: '',
				createdAt: new Date(),
				updatedAt: new Date()
			}
			project.components.push(component)
		}

		project.metrics.totalComponents = project.components.length
		project.metrics.totalSpecifications = planningSession.specifications.length
	}

	private async initializeFromRequirements(
		project: ImplementationProject,
		requirementsSessionId: string
	): Promise<void> {
		const reqSession = await this.requirementsManager.getSession(requirementsSessionId)
		if (!reqSession) {
			return
		}

		project.metrics.totalRequirements = reqSession.requirements.length

		// Link requirements to components
		for (const component of project.components) {
			const relevantRequirements = reqSession.requirements.filter(req =>
				req.description.toLowerCase().includes(component.name.toLowerCase()) ||
				component.name.toLowerCase().includes(req.description.toLowerCase())
			)
			component.requirements = relevantRequirements.map(req => req.id)
		}
	}

	private initializeProjectMetrics(): ProjectMetrics {
		return {
			totalComponents: 0,
			completedComponents: 0,
			totalRequirements: 0,
			implementedRequirements: 0,
			totalSpecifications: 0,
			implementedSpecifications: 0,
			codeMetrics: {
				totalLines: 0,
				productionLines: 0,
				testLines: 0,
				documentationLines: 0,
				duplicateLines: 0,
				technicalDebt: 0,
				complexity: 0
			},
			qualityMetrics: this.initializeQualityMetrics(),
			timeMetrics: {
				estimatedHours: 0,
				actualHours: 0,
				remainingHours: 0,
				efficiency: 100,
				velocity: 0
			}
		}
	}

	private initializeQualityMetrics(): QualityMetrics {
		return {
			overallQuality: 0,
			codeQuality: 0,
			testCoverage: 0,
			documentationCoverage: 0,
			maintainabilityIndex: 0,
			securityScore: 0,
			performanceScore: 0
		}
	}

	private initializeTimeline(): ProjectTimeline {
		const now = new Date()
		const estimatedEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000) // 90 days

		return {
			startDate: now,
			estimatedEndDate: estimatedEnd,
			phases: [],
			iterations: []
		}
	}

	private initializeComponentProgress(): ComponentProgress {
		return {
			design: 0,
			implementation: 0,
			testing: 0,
			documentation: 0,
			review: 0,
			overall: 0
		}
	}

	private initializeComponentQuality(): ComponentQuality {
		return {
			codeQuality: 0,
			testCoverage: 0,
			documentation: 0,
			maintainability: 0,
			performance: 0,
			security: 0,
			overall: 0
		}
	}

	private calculateOverallProgress(progress: ComponentProgress): number {
		const weights = {
			design: 0.15,
			implementation: 0.40,
			testing: 0.25,
			documentation: 0.10,
			review: 0.10
		}

		return Math.round(
			progress.design * weights.design +
			progress.implementation * weights.implementation +
			progress.testing * weights.testing +
			progress.documentation * weights.documentation +
			progress.review * weights.review
		)
	}

	private determineComponentStatus(progress: ComponentProgress): ComponentStatus {
		if (progress.overall === 0) return ComponentStatus.NotStarted
		if (progress.design < 100) return ComponentStatus.Designing
		if (progress.implementation < 100) return ComponentStatus.Implementing
		if (progress.testing < 100) return ComponentStatus.Testing
		if (progress.review < 100) return ComponentStatus.Reviewing
		return ComponentStatus.Completed
	}

	private determineMilestoneStatus(milestone: Milestone): MilestoneStatus {
		const now = new Date()
		
		if (milestone.progress === 100) {
			return MilestoneStatus.Completed
		}
		
		if (milestone.progress === 0) {
			return now > milestone.targetDate ? MilestoneStatus.Delayed : MilestoneStatus.NotStarted
		}
		
		return now > milestone.targetDate ? MilestoneStatus.Delayed : MilestoneStatus.InProgress
	}

	private determineComponentType(specType: string): ComponentType {
		const typeMap: Record<string, ComponentType> = {
			'api': ComponentType.API,
			'database': ComponentType.Database,
			'frontend': ComponentType.Frontend,
			'backend': ComponentType.Backend,
			'service': ComponentType.Service,
			'technical': ComponentType.Service
		}
		return typeMap[specType.toLowerCase()] || ComponentType.Service
	}

	private async updateProjectMetrics(project: ImplementationProject): Promise<void> {
		// Update completion counts
		project.metrics.completedComponents = project.components.filter(
			c => c.status === ComponentStatus.Completed
		).length

		// Update quality metrics
		if (project.components.length > 0) {
			const avgQuality = project.components.reduce((sum, c) => sum + c.quality.overall, 0) / project.components.length
			project.quality.overallQuality = Math.round(avgQuality)
		}

		// Update code metrics from generated code
		let totalLines = 0
		for (const component of project.components) {
			for (const codeId of component.generatedCode) {
				// Would get actual metrics from generated code
				totalLines += 100 // Placeholder
			}
		}
		project.metrics.codeMetrics.totalLines = totalLines
	}

	private generateProgressSummary(project: ImplementationProject): ProgressSummary {
		const overallProgress = this.calculateOverallProjectProgress(project)
		const totalBlockers = project.milestones.reduce((sum, m) => sum + m.blockers.length, 0)
		const velocity = this.calculateVelocity(project.id)

		return {
			overallProgress,
			onTrack: this.isProjectOnTrack(project),
			estimatedCompletion: this.predictCompletionDate(project.id),
			blockers: totalBlockers,
			quality: project.quality.overallQuality,
			velocity
		}
	}

	private generateMilestoneProgress(project: ImplementationProject): MilestoneProgress[] {
		return project.milestones.map(milestone => ({
			milestoneId: milestone.id,
			name: milestone.name,
			progress: milestone.progress,
			status: milestone.status,
			daysRemaining: Math.ceil((milestone.targetDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)),
			onTrack: milestone.status !== MilestoneStatus.Delayed
		}))
	}

	private generateQualityReport(project: ImplementationProject): QualityReport {
		return {
			overallScore: project.quality.overallQuality,
			codeQuality: project.quality.codeQuality,
			testCoverage: project.quality.testCoverage,
			documentation: project.quality.documentationCoverage,
			trends: [], // Would calculate from historical data
			issues: [] // Would analyze code for issues
		}
	}

	private generateTimelineReport(project: ImplementationProject): TimelineReport {
		const now = new Date()
		const daysBehind = Math.max(0, Math.ceil((now.getTime() - project.timeline.estimatedEndDate.getTime()) / (24 * 60 * 60 * 1000)))
		const daysAhead = Math.max(0, Math.ceil((project.timeline.estimatedEndDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))

		return {
			onSchedule: daysBehind === 0,
			daysAhead: daysBehind === 0 ? daysAhead : 0,
			daysBehind,
			criticalPath: this.calculateCriticalPath(project),
			upcomingMilestones: project.milestones.filter(m => 
				m.status !== MilestoneStatus.Completed && 
				m.targetDate.getTime() - now.getTime() < 30 * 24 * 60 * 60 * 1000
			),
			risks: []
		}
	}

	private generateRecommendations(project: ImplementationProject): string[] {
		const recommendations: string[] = []

		// Progress recommendations
		const overallProgress = this.calculateOverallProjectProgress(project)
		if (overallProgress < 25) {
			recommendations.push('Consider breaking down large components into smaller, manageable tasks')
		}

		// Quality recommendations
		if (project.quality.testCoverage < 80) {
			recommendations.push('Increase test coverage to improve code quality and reduce bugs')
		}

		// Timeline recommendations
		if (!this.isProjectOnTrack(project)) {
			recommendations.push('Review project timeline and consider adjusting scope or resources')
		}

		// Blocker recommendations
		const totalBlockers = project.milestones.reduce((sum, m) => sum + m.blockers.length, 0)
		if (totalBlockers > 0) {
			recommendations.push(`Address ${totalBlockers} active blocker(s) to maintain project momentum`)
		}

		return recommendations
	}

	private assessRisks(project: ImplementationProject): RiskAssessment[] {
		const risks: RiskAssessment[] = []

		// Schedule risk
		if (!this.isProjectOnTrack(project)) {
			risks.push({
				id: this.generateRiskId(),
				type: 'schedule',
				severity: 'high',
				probability: 80,
				impact: 90,
				description: 'Project is behind schedule',
				mitigation: 'Review scope and allocate additional resources',
				owner: 'project_manager',
				status: 'identified'
			})
		}

		// Quality risk
		if (project.quality.overallQuality < 60) {
			risks.push({
				id: this.generateRiskId(),
				type: 'quality',
				severity: 'medium',
				probability: 70,
				impact: 70,
				description: 'Code quality is below acceptable standards',
				mitigation: 'Implement code reviews and increase testing',
				owner: 'tech_lead',
				status: 'identified'
			})
		}

		return risks
	}

	private calculateOverallProjectProgress(project: ImplementationProject): number {
		if (project.components.length === 0) {
			return 0
		}

		const totalProgress = project.components.reduce((sum, c) => sum + c.progress.overall, 0)
		return Math.round(totalProgress / project.components.length)
	}

	private isProjectOnTrack(project: ImplementationProject): boolean {
		const now = new Date()
		const totalDuration = project.timeline.estimatedEndDate.getTime() - project.timeline.startDate.getTime()
		const elapsed = now.getTime() - project.timeline.startDate.getTime()
		const expectedProgress = (elapsed / totalDuration) * 100

		const actualProgress = this.calculateOverallProjectProgress(project)
		
		return actualProgress >= expectedProgress * 0.9 // Allow 10% variance
	}

	private calculateRemainingWork(project: ImplementationProject): number {
		return project.components.reduce((sum, c) => sum + (100 - c.progress.overall), 0)
	}

	private calculateTimelineScore(project: ImplementationProject): number {
		return this.isProjectOnTrack(project) ? 100 : 50
	}

	private calculateBlockerScore(project: ImplementationProject): number {
		const totalBlockers = project.milestones.reduce((sum, m) => sum + m.blockers.length, 0)
		const criticalBlockers = project.milestones.reduce((sum, m) => 
			sum + m.blockers.filter(b => b.severity === BlockerSeverity.Critical).length, 0
		)

		if (criticalBlockers > 0) return 0
		if (totalBlockers > 5) return 25
		if (totalBlockers > 2) return 50
		if (totalBlockers > 0) return 75
		return 100
	}

	private calculateCriticalPath(project: ImplementationProject): string[] {
		// Simplified critical path calculation
		return project.milestones
			.filter(m => m.dependencies.length === 0 || m.status === MilestoneStatus.Delayed)
			.map(m => m.name)
	}

	private async persistProject(project: ImplementationProject): Promise<void> {
		try {
			const projectPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'implementation',
				`${project.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(projectPath))
			await fs.writeFile(projectPath, JSON.stringify(project, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist implementation project ${project.id}:`, error)
		}
	}

	private async loadProject(projectId: string): Promise<ImplementationProject | undefined> {
		try {
			const projectPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'implementation',
				`${projectId}.json`
			)

			if (!(await fileExistsAtPath(projectPath))) {
				return undefined
			}

			const content = await fs.readFile(projectPath, 'utf-8')
			const project = JSON.parse(content) as ImplementationProject

			// Convert date strings back to Date objects
			project.createdAt = new Date(project.createdAt)
			project.updatedAt = new Date(project.updatedAt)
			project.timeline.startDate = new Date(project.timeline.startDate)
			project.timeline.estimatedEndDate = new Date(project.timeline.estimatedEndDate)
			if (project.timeline.actualEndDate) {
				project.timeline.actualEndDate = new Date(project.timeline.actualEndDate)
			}

			project.milestones.forEach(milestone => {
				milestone.targetDate = new Date(milestone.targetDate)
				if (milestone.actualDate) {
					milestone.actualDate = new Date(milestone.actualDate)
				}
				milestone.blockers.forEach(blocker => {
					blocker.createdAt = new Date(blocker.createdAt)
					if (blocker.resolvedAt) {
						blocker.resolvedAt = new Date(blocker.resolvedAt)
					}
				})
			})

			project.components.forEach(component => {
				component.createdAt = new Date(component.createdAt)
				component.updatedAt = new Date(component.updatedAt)
				component.tests.forEach(test => {
					test.lastRun = new Date(test.lastRun)
					test.results.forEach(result => {
						result.timestamp = new Date(result.timestamp)
					})
				})
			})

			return project
		} catch (error) {
			console.error(`Failed to load implementation project ${projectId}:`, error)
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

	private generateProjectId(): string {
		return `impl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateMilestoneId(): string {
		return `milestone_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateComponentId(): string {
		return `comp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateBlockerId(): string {
		return `blocker_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateRiskId(): string {
		return `risk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}