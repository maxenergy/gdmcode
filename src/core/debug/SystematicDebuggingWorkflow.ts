import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { EventManager } from "../lifecycle/EventManager"

export interface DebuggingSession {
	id: string
	name: string
	description: string
	problemStatement: string
	status: DebuggingStatus
	priority: Priority
	severity: Severity
	category: ProblemCategory
	environment: EnvironmentInfo
	timeline: DebuggingTimeline
	investigation: Investigation
	hypotheses: Hypothesis[]
	experiments: Experiment[]
	findings: Finding[]
	resolution: Resolution | null
	metadata: DebuggingMetadata
	createdAt: Date
	updatedAt: Date
}

export interface Investigation {
	id: string
	currentPhase: InvestigationPhase
	methodology: string
	steps: InvestigationStep[]
	evidence: Evidence[]
	rootCauses: RootCause[]
	progress: InvestigationProgress
}

export interface InvestigationStep {
	id: string
	name: string
	description: string
	type: StepType
	status: StepStatus
	methodology: string
	inputs: StepInput[]
	outputs: StepOutput[]
	duration: number
	startTime: Date
	endTime?: Date
	assignee?: string
	notes: string
}

export interface Hypothesis {
	id: string
	statement: string
	confidence: number // 0-100
	priority: Priority
	status: HypothesisStatus
	evidence: string[]
	experiments: string[]
	reasoning: string
	createdAt: Date
	updatedAt: Date
	validatedAt?: Date
}

export interface Experiment {
	id: string
	name: string
	description: string
	hypothesis: string
	type: ExperimentType
	methodology: string
	setup: ExperimentSetup
	execution: ExperimentExecution
	results: ExperimentResult[]
	conclusion: string
	status: ExperimentStatus
	createdAt: Date
	completedAt?: Date
}

export interface ExperimentSetup {
	environment: string
	preconditions: string[]
	tools: string[]
	data: string[]
	configuration: Record<string, any>
}

export interface ExperimentExecution {
	steps: string[]
	commands: string[]
	observations: string[]
	measurements: Measurement[]
	logs: LogEntry[]
}

export interface ExperimentResult {
	id: string
	type: 'observation' | 'measurement' | 'log' | 'screenshot' | 'data'
	content: any
	timestamp: Date
	significance: 'low' | 'medium' | 'high' | 'critical'
}

export interface Finding {
	id: string
	title: string
	description: string
	type: FindingType
	severity: Severity
	confidence: number
	evidence: string[]
	implications: string[]
	recommendations: string[]
	relatedHypotheses: string[]
	createdAt: Date
}

export interface RootCause {
	id: string
	description: string
	category: RootCauseCategory
	confidence: number
	evidence: string[]
	contributingFactors: string[]
	impact: ImpactAssessment
	preventionMeasures: string[]
}

export interface Resolution {
	id: string
	type: ResolutionType
	description: string
	steps: ResolutionStep[]
	verification: VerificationPlan
	status: ResolutionStatus
	implementedAt?: Date
	verifiedAt?: Date
	effectiveness: number // 0-100
}

export interface ResolutionStep {
	id: string
	description: string
	type: 'fix' | 'workaround' | 'mitigation' | 'prevention'
	priority: Priority
	status: StepStatus
	assignee?: string
	estimatedEffort: number
	actualEffort?: number
	completedAt?: Date
}

export interface VerificationPlan {
	criteria: string[]
	tests: VerificationTest[]
	metrics: string[]
	timeline: string
}

export interface VerificationTest {
	id: string
	name: string
	description: string
	type: 'unit' | 'integration' | 'system' | 'acceptance'
	status: TestStatus
	result?: TestResult
}

export interface Evidence {
	id: string
	type: EvidenceType
	title: string
	description: string
	content: any
	source: string
	reliability: number // 0-100
	timestamp: Date
	tags: string[]
}

export interface EnvironmentInfo {
	platform: string
	version: string
	configuration: Record<string, any>
	dependencies: string[]
	resources: ResourceInfo
}

export interface ResourceInfo {
	cpu: string
	memory: string
	disk: string
	network: string
}

export interface DebuggingTimeline {
	startTime: Date
	endTime?: Date
	milestones: TimelineMilestone[]
	phases: PhaseInfo[]
	totalDuration?: number
}

export interface TimelineMilestone {
	id: string
	name: string
	description: string
	targetDate: Date
	actualDate?: Date
	status: MilestoneStatus
}

export interface PhaseInfo {
	phase: InvestigationPhase
	startTime: Date
	endTime?: Date
	duration?: number
	activities: string[]
	outcomes: string[]
}

export interface InvestigationProgress {
	overallProgress: number // 0-100
	phaseProgress: Record<InvestigationPhase, number>
	completedSteps: number
	totalSteps: number
	hypothesesTested: number
	experimentsCompleted: number
}

export interface DebuggingMetadata {
	reporter: string
	assignee?: string
	stakeholders: string[]
	tags: string[]
	relatedIssues: string[]
	externalReferences: string[]
	estimatedEffort: number
	actualEffort?: number
}

export interface StepInput {
	name: string
	type: string
	value: any
	source: string
}

export interface StepOutput {
	name: string
	type: string
	value: any
	significance: string
}

export interface Measurement {
	metric: string
	value: number
	unit: string
	timestamp: Date
	context: Record<string, any>
}

export interface LogEntry {
	level: 'debug' | 'info' | 'warn' | 'error' | 'fatal'
	message: string
	timestamp: Date
	source: string
	context: Record<string, any>
}

export interface ImpactAssessment {
	scope: 'local' | 'component' | 'system' | 'organization'
	severity: Severity
	affectedUsers: number
	businessImpact: string
	technicalImpact: string
}

export interface DebuggingTemplate {
	id: string
	name: string
	description: string
	category: ProblemCategory
	methodology: string
	steps: TemplateStep[]
	hypotheses: string[]
	experiments: string[]
	tools: string[]
	metadata: TemplateMetadata
}

export interface TemplateStep {
	name: string
	description: string
	type: StepType
	methodology: string
	estimatedDuration: number
	tools: string[]
	inputs: string[]
	outputs: string[]
}

export interface TemplateMetadata {
	complexity: 'simple' | 'medium' | 'complex'
	estimatedTime: number
	requiredSkills: string[]
	applicableEnvironments: string[]
}

export enum DebuggingStatus {
	Open = 'open',
	InProgress = 'in_progress',
	OnHold = 'on_hold',
	Resolved = 'resolved',
	Closed = 'closed',
	Cancelled = 'cancelled'
}

export enum Priority {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Critical = 'critical'
}

export enum Severity {
	Minor = 'minor',
	Major = 'major',
	Critical = 'critical',
	Blocker = 'blocker'
}

export enum ProblemCategory {
	Bug = 'bug',
	Performance = 'performance',
	Security = 'security',
	Integration = 'integration',
	Configuration = 'configuration',
	Infrastructure = 'infrastructure',
	UserExperience = 'user_experience',
	DataIntegrity = 'data_integrity'
}

export enum InvestigationPhase {
	ProblemDefinition = 'problem_definition',
	InformationGathering = 'information_gathering',
	HypothesisGeneration = 'hypothesis_generation',
	Experimentation = 'experimentation',
	RootCauseAnalysis = 'root_cause_analysis',
	SolutionDesign = 'solution_design',
	Implementation = 'implementation',
	Verification = 'verification'
}

export enum StepType {
	Analysis = 'analysis',
	Investigation = 'investigation',
	Experiment = 'experiment',
	Documentation = 'documentation',
	Communication = 'communication',
	Implementation = 'implementation'
}

export enum StepStatus {
	NotStarted = 'not_started',
	InProgress = 'in_progress',
	Completed = 'completed',
	Blocked = 'blocked',
	Skipped = 'skipped'
}

export enum HypothesisStatus {
	Proposed = 'proposed',
	Testing = 'testing',
	Validated = 'validated',
	Refuted = 'refuted',
	Inconclusive = 'inconclusive'
}

export enum ExperimentType {
	Reproduction = 'reproduction',
	Isolation = 'isolation',
	Comparison = 'comparison',
	Stress = 'stress',
	Regression = 'regression',
	Exploratory = 'exploratory'
}

export enum ExperimentStatus {
	Planned = 'planned',
	Running = 'running',
	Completed = 'completed',
	Failed = 'failed',
	Cancelled = 'cancelled'
}

export enum FindingType {
	Symptom = 'symptom',
	Cause = 'cause',
	Pattern = 'pattern',
	Anomaly = 'anomaly',
	Correlation = 'correlation'
}

export enum RootCauseCategory {
	Code = 'code',
	Configuration = 'configuration',
	Environment = 'environment',
	Process = 'process',
	Human = 'human',
	External = 'external'
}

export enum ResolutionType {
	Fix = 'fix',
	Workaround = 'workaround',
	Mitigation = 'mitigation',
	Prevention = 'prevention'
}

export enum ResolutionStatus {
	Planned = 'planned',
	InProgress = 'in_progress',
	Implemented = 'implemented',
	Verified = 'verified',
	Failed = 'failed'
}

export enum TestStatus {
	NotStarted = 'not_started',
	Running = 'running',
	Passed = 'passed',
	Failed = 'failed',
	Blocked = 'blocked'
}

export enum TestResult {
	Pass = 'pass',
	Fail = 'fail',
	Inconclusive = 'inconclusive'
}

export enum EvidenceType {
	Log = 'log',
	Screenshot = 'screenshot',
	Code = 'code',
	Configuration = 'configuration',
	Data = 'data',
	Measurement = 'measurement',
	Observation = 'observation'
}

export enum MilestoneStatus {
	NotStarted = 'not_started',
	InProgress = 'in_progress',
	Completed = 'completed',
	Delayed = 'delayed'
}

export class SystematicDebuggingWorkflow {
	private static instance: SystematicDebuggingWorkflow
	private workspaceRoot: string
	private eventManager: EventManager
	private sessions: Map<string, DebuggingSession> = new Map()
	private templates: Map<string, DebuggingTemplate> = new Map()

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.initializeDefaultTemplates()
	}

	public static getInstance(workspaceRoot: string): SystematicDebuggingWorkflow {
		if (!SystematicDebuggingWorkflow.instance) {
			SystematicDebuggingWorkflow.instance = new SystematicDebuggingWorkflow(workspaceRoot)
		}
		return SystematicDebuggingWorkflow.instance
	}

	/**
	 * Create a new debugging session
	 */
	public async createDebuggingSession(
		name: string,
		description: string,
		problemStatement: string,
		options: {
			priority?: Priority
			severity?: Severity
			category?: ProblemCategory
			environment?: Partial<EnvironmentInfo>
			templateId?: string
		} = {}
	): Promise<DebuggingSession> {
		const session: DebuggingSession = {
			id: this.generateSessionId(),
			name,
			description,
			problemStatement,
			status: DebuggingStatus.Open,
			priority: options.priority || Priority.Medium,
			severity: options.severity || Severity.Major,
			category: options.category || ProblemCategory.Bug,
			environment: this.initializeEnvironment(options.environment),
			timeline: this.initializeTimeline(),
			investigation: this.initializeInvestigation(),
			hypotheses: [],
			experiments: [],
			findings: [],
			resolution: null,
			metadata: {
				reporter: 'system',
				stakeholders: [],
				tags: [],
				relatedIssues: [],
				externalReferences: [],
				estimatedEffort: 0
			},
			createdAt: new Date(),
			updatedAt: new Date()
		}

		// Initialize from template if provided
		if (options.templateId) {
			await this.initializeFromTemplate(session, options.templateId)
		}

		this.sessions.set(session.id, session)
		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:session_created', {
			sessionId: session.id,
			name,
			category: session.category,
			priority: session.priority,
			severity: session.severity
		}, 'debugging_workflow')

		return session
	}

	/**
	 * Add a hypothesis to the investigation
	 */
	public async addHypothesis(
		sessionId: string,
		statement: string,
		confidence: number,
		reasoning: string,
		priority: Priority = Priority.Medium
	): Promise<Hypothesis> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const hypothesis: Hypothesis = {
			id: this.generateHypothesisId(),
			statement,
			confidence: Math.max(0, Math.min(100, confidence)),
			priority,
			status: HypothesisStatus.Proposed,
			evidence: [],
			experiments: [],
			reasoning,
			createdAt: new Date(),
			updatedAt: new Date()
		}

		session.hypotheses.push(hypothesis)
		session.updatedAt = new Date()

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:hypothesis_added', {
			sessionId,
			hypothesisId: hypothesis.id,
			statement,
			confidence
		}, 'debugging_workflow')

		return hypothesis
	}

	/**
	 * Create and execute an experiment
	 */
	public async createExperiment(
		sessionId: string,
		name: string,
		description: string,
		hypothesisId: string,
		type: ExperimentType,
		methodology: string,
		setup: ExperimentSetup
	): Promise<Experiment> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const experiment: Experiment = {
			id: this.generateExperimentId(),
			name,
			description,
			hypothesis: hypothesisId,
			type,
			methodology,
			setup,
			execution: {
				steps: [],
				commands: [],
				observations: [],
				measurements: [],
				logs: []
			},
			results: [],
			conclusion: '',
			status: ExperimentStatus.Planned,
			createdAt: new Date()
		}

		session.experiments.push(experiment)
		session.updatedAt = new Date()

		// Link experiment to hypothesis
		const hypothesis = session.hypotheses.find(h => h.id === hypothesisId)
		if (hypothesis) {
			hypothesis.experiments.push(experiment.id)
		}

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:experiment_created', {
			sessionId,
			experimentId: experiment.id,
			name,
			type,
			hypothesisId
		}, 'debugging_workflow')

		return experiment
	}

	/**
	 * Execute an experiment step
	 */
	public async executeExperimentStep(
		sessionId: string,
		experimentId: string,
		step: string,
		command?: string,
		observation?: string
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const experiment = session.experiments.find(e => e.id === experimentId)
		if (!experiment) {
			throw new Error(`Experiment ${experimentId} not found`)
		}

		experiment.execution.steps.push(step)
		if (command) {
			experiment.execution.commands.push(command)
		}
		if (observation) {
			experiment.execution.observations.push(observation)
		}

		experiment.status = ExperimentStatus.Running
		session.updatedAt = new Date()

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:experiment_step_executed', {
			sessionId,
			experimentId,
			step,
			hasCommand: !!command,
			hasObservation: !!observation
		}, 'debugging_workflow')
	}

	/**
	 * Add experiment result
	 */
	public async addExperimentResult(
		sessionId: string,
		experimentId: string,
		result: Omit<ExperimentResult, 'id' | 'timestamp'>
	): Promise<ExperimentResult> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const experiment = session.experiments.find(e => e.id === experimentId)
		if (!experiment) {
			throw new Error(`Experiment ${experimentId} not found`)
		}

		const experimentResult: ExperimentResult = {
			...result,
			id: this.generateResultId(),
			timestamp: new Date()
		}

		experiment.results.push(experimentResult)
		session.updatedAt = new Date()

		await this.persistSession(session)

		return experimentResult
	}

	/**
	 * Complete an experiment with conclusion
	 */
	public async completeExperiment(
		sessionId: string,
		experimentId: string,
		conclusion: string,
		hypothesisValidated: boolean
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const experiment = session.experiments.find(e => e.id === experimentId)
		if (!experiment) {
			throw new Error(`Experiment ${experimentId} not found`)
		}

		experiment.conclusion = conclusion
		experiment.status = ExperimentStatus.Completed
		experiment.completedAt = new Date()

		// Update related hypothesis
		const hypothesis = session.hypotheses.find(h => h.id === experiment.hypothesis)
		if (hypothesis) {
			hypothesis.status = hypothesisValidated ? HypothesisStatus.Validated : HypothesisStatus.Refuted
			hypothesis.validatedAt = new Date()
			hypothesis.updatedAt = new Date()
		}

		session.updatedAt = new Date()
		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:experiment_completed', {
			sessionId,
			experimentId,
			hypothesisValidated,
			resultsCount: experiment.results.length
		}, 'debugging_workflow')
	}

	/**
	 * Add a finding to the investigation
	 */
	public async addFinding(
		sessionId: string,
		finding: Omit<Finding, 'id' | 'createdAt'>
	): Promise<Finding> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const newFinding: Finding = {
			...finding,
			id: this.generateFindingId(),
			createdAt: new Date()
		}

		session.findings.push(newFinding)
		session.updatedAt = new Date()

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:finding_added', {
			sessionId,
			findingId: newFinding.id,
			type: newFinding.type,
			severity: newFinding.severity
		}, 'debugging_workflow')

		return newFinding
	}

	/**
	 * Identify root cause
	 */
	public async identifyRootCause(
		sessionId: string,
		rootCause: Omit<RootCause, 'id'>
	): Promise<RootCause> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const newRootCause: RootCause = {
			...rootCause,
			id: this.generateRootCauseId()
		}

		session.investigation.rootCauses.push(newRootCause)
		session.investigation.currentPhase = InvestigationPhase.SolutionDesign
		session.updatedAt = new Date()

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:root_cause_identified', {
			sessionId,
			rootCauseId: newRootCause.id,
			category: newRootCause.category,
			confidence: newRootCause.confidence
		}, 'debugging_workflow')

		return newRootCause
	}

	/**
	 * Create resolution plan
	 */
	public async createResolution(
		sessionId: string,
		resolution: Omit<Resolution, 'id' | 'status'>
	): Promise<Resolution> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const newResolution: Resolution = {
			...resolution,
			id: this.generateResolutionId(),
			status: ResolutionStatus.Planned
		}

		session.resolution = newResolution
		session.status = DebuggingStatus.InProgress
		session.investigation.currentPhase = InvestigationPhase.Implementation
		session.updatedAt = new Date()

		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:resolution_created', {
			sessionId,
			resolutionId: newResolution.id,
			type: newResolution.type,
			stepsCount: newResolution.steps.length
		}, 'debugging_workflow')

		return newResolution
	}

	/**
	 * Update resolution step status
	 */
	public async updateResolutionStep(
		sessionId: string,
		stepId: string,
		status: StepStatus,
		actualEffort?: number
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session || !session.resolution) {
			throw new Error(`Debugging session or resolution not found`)
		}

		const step = session.resolution.steps.find(s => s.id === stepId)
		if (!step) {
			throw new Error(`Resolution step ${stepId} not found`)
		}

		step.status = status
		if (actualEffort !== undefined) {
			step.actualEffort = actualEffort
		}
		if (status === StepStatus.Completed) {
			step.completedAt = new Date()
		}

		// Update resolution status if all steps are completed
		const allCompleted = session.resolution.steps.every(s => s.status === StepStatus.Completed)
		if (allCompleted) {
			session.resolution.status = ResolutionStatus.Implemented
			session.resolution.implementedAt = new Date()
			session.investigation.currentPhase = InvestigationPhase.Verification
		}

		session.updatedAt = new Date()
		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:resolution_step_updated', {
			sessionId,
			stepId,
			status,
			allCompleted
		}, 'debugging_workflow')
	}

	/**
	 * Complete debugging session
	 */
	public async completeSession(
		sessionId: string,
		effectiveness: number,
		summary: string
	): Promise<void> {
		const session = await this.getSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		session.status = DebuggingStatus.Resolved
		session.timeline.endTime = new Date()
		session.timeline.totalDuration = session.timeline.endTime.getTime() - session.timeline.startTime.getTime()

		if (session.resolution) {
			session.resolution.status = ResolutionStatus.Verified
			session.resolution.verifiedAt = new Date()
			session.resolution.effectiveness = Math.max(0, Math.min(100, effectiveness))
		}

		session.investigation.currentPhase = InvestigationPhase.Verification
		session.investigation.progress = this.calculateInvestigationProgress(session)

		session.updatedAt = new Date()
		await this.persistSession(session)

		this.eventManager.emitLifecycleEvent('debug:session_completed', {
			sessionId,
			effectiveness,
			duration: session.timeline.totalDuration,
			hypothesesTested: session.hypotheses.length,
			experimentsCompleted: session.experiments.filter(e => e.status === ExperimentStatus.Completed).length,
			findingsCount: session.findings.length
		}, 'debugging_workflow')
	}

	/**
	 * Generate debugging report
	 */
	public generateDebuggingReport(sessionId: string): string {
		const session = this.sessions.get(sessionId)
		if (!session) {
			return `Debugging session ${sessionId} not found`
		}

		const duration = session.timeline.totalDuration || (Date.now() - session.timeline.startTime.getTime())
		const completedExperiments = session.experiments.filter(e => e.status === ExperimentStatus.Completed)
		const validatedHypotheses = session.hypotheses.filter(h => h.status === HypothesisStatus.Validated)

		let report = `# Debugging Report: ${session.name}\n\n`
		report += `## Overview\n`
		report += `- **Status:** ${session.status}\n`
		report += `- **Priority:** ${session.priority}\n`
		report += `- **Severity:** ${session.severity}\n`
		report += `- **Category:** ${session.category}\n`
		report += `- **Duration:** ${this.formatDuration(duration)}\n`
		report += `- **Current Phase:** ${session.investigation.currentPhase}\n\n`

		report += `## Problem Statement\n`
		report += `${session.problemStatement}\n\n`

		if (session.hypotheses.length > 0) {
			report += `## Hypotheses (${session.hypotheses.length})\n`
			session.hypotheses.forEach((hypothesis, index) => {
				const statusIcon = this.getHypothesisStatusIcon(hypothesis.status)
				report += `${index + 1}. ${statusIcon} **${hypothesis.statement}** (${hypothesis.confidence}% confidence)\n`
				report += `   - Status: ${hypothesis.status}\n`
				report += `   - Priority: ${hypothesis.priority}\n`
				if (hypothesis.reasoning) {
					report += `   - Reasoning: ${hypothesis.reasoning}\n`
				}
				report += '\n'
			})
		}

		if (session.experiments.length > 0) {
			report += `## Experiments (${completedExperiments.length}/${session.experiments.length} completed)\n`
			session.experiments.forEach((experiment, index) => {
				const statusIcon = this.getExperimentStatusIcon(experiment.status)
				report += `${index + 1}. ${statusIcon} **${experiment.name}** (${experiment.type})\n`
				report += `   - Status: ${experiment.status}\n`
				report += `   - Results: ${experiment.results.length}\n`
				if (experiment.conclusion) {
					report += `   - Conclusion: ${experiment.conclusion}\n`
				}
				report += '\n'
			})
		}

		if (session.findings.length > 0) {
			report += `## Key Findings (${session.findings.length})\n`
			session.findings.forEach((finding, index) => {
				report += `${index + 1}. **${finding.title}** (${finding.type}, ${finding.severity})\n`
				report += `   - ${finding.description}\n`
				if (finding.recommendations.length > 0) {
					report += `   - Recommendations: ${finding.recommendations.join(', ')}\n`
				}
				report += '\n'
			})
		}

		if (session.investigation.rootCauses.length > 0) {
			report += `## Root Causes (${session.investigation.rootCauses.length})\n`
			session.investigation.rootCauses.forEach((rootCause, index) => {
				report += `${index + 1}. **${rootCause.description}** (${rootCause.category})\n`
				report += `   - Confidence: ${rootCause.confidence}%\n`
				report += `   - Impact: ${rootCause.impact.scope} (${rootCause.impact.severity})\n`
				if (rootCause.preventionMeasures.length > 0) {
					report += `   - Prevention: ${rootCause.preventionMeasures.join(', ')}\n`
				}
				report += '\n'
			})
		}

		if (session.resolution) {
			report += `## Resolution\n`
			report += `- **Type:** ${session.resolution.type}\n`
			report += `- **Status:** ${session.resolution.status}\n`
			report += `- **Steps:** ${session.resolution.steps.length}\n`
			if (session.resolution.effectiveness !== undefined) {
				report += `- **Effectiveness:** ${session.resolution.effectiveness}%\n`
			}
			report += `\n**Description:** ${session.resolution.description}\n\n`

			const completedSteps = session.resolution.steps.filter(s => s.status === StepStatus.Completed)
			report += `**Progress:** ${completedSteps.length}/${session.resolution.steps.length} steps completed\n\n`
		}

		return report
	}

	/**
	 * Get debugging recommendations
	 */
	public getDebuggingRecommendations(sessionId: string): string[] {
		const session = this.sessions.get(sessionId)
		if (!session) {
			return []
		}

		const recommendations: string[] = []

		// Progress recommendations
		const progress = session.investigation.progress.overallProgress
		if (progress < 25) {
			recommendations.push('Consider breaking down the problem into smaller, more manageable parts')
		}

		// Hypothesis recommendations
		const untestedHypotheses = session.hypotheses.filter(h => h.status === HypothesisStatus.Proposed)
		if (untestedHypotheses.length > 0) {
			recommendations.push(`Test ${untestedHypotheses.length} pending hypothesis(es) with targeted experiments`)
		}

		// Experiment recommendations
		const failedExperiments = session.experiments.filter(e => e.status === ExperimentStatus.Failed)
		if (failedExperiments.length > 0) {
			recommendations.push('Review and retry failed experiments with improved methodology')
		}

		// Evidence recommendations
		if (session.investigation.evidence.length < 3) {
			recommendations.push('Gather more evidence to support your investigation')
		}

		// Timeline recommendations
		const duration = Date.now() - session.timeline.startTime.getTime()
		const estimatedDuration = session.metadata.estimatedEffort * 60 * 60 * 1000 // Convert hours to ms
		if (duration > estimatedDuration * 1.5) {
			recommendations.push('Consider escalating or requesting additional resources')
		}

		return recommendations
	}

	private async getSession(sessionId: string): Promise<DebuggingSession | undefined> {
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

	private async initializeFromTemplate(session: DebuggingSession, templateId: string): Promise<void> {
		const template = this.templates.get(templateId)
		if (!template) {
			return
		}

		// Initialize investigation steps from template
		session.investigation.methodology = template.methodology
		session.investigation.steps = template.steps.map(step => ({
			id: this.generateStepId(),
			name: step.name,
			description: step.description,
			type: step.type,
			status: StepStatus.NotStarted,
			methodology: step.methodology,
			inputs: [],
			outputs: [],
			duration: 0,
			startTime: new Date(),
			notes: ''
		}))

		// Add template hypotheses
		for (const hypothesisStatement of template.hypotheses) {
			await this.addHypothesis(session.id, hypothesisStatement, 50, 'From template')
		}

		session.metadata.estimatedEffort = template.metadata.estimatedTime
	}

	private initializeEnvironment(partial?: Partial<EnvironmentInfo>): EnvironmentInfo {
		return {
			platform: partial?.platform || process.platform,
			version: partial?.version || process.version,
			configuration: partial?.configuration || {},
			dependencies: partial?.dependencies || [],
			resources: partial?.resources || {
				cpu: 'Unknown',
				memory: 'Unknown',
				disk: 'Unknown',
				network: 'Unknown'
			}
		}
	}

	private initializeTimeline(): DebuggingTimeline {
		return {
			startTime: new Date(),
			milestones: [],
			phases: []
		}
	}

	private initializeInvestigation(): Investigation {
		return {
			id: this.generateInvestigationId(),
			currentPhase: InvestigationPhase.ProblemDefinition,
			methodology: 'systematic',
			steps: [],
			evidence: [],
			rootCauses: [],
			progress: {
				overallProgress: 0,
				phaseProgress: {} as Record<InvestigationPhase, number>,
				completedSteps: 0,
				totalSteps: 0,
				hypothesesTested: 0,
				experimentsCompleted: 0
			}
		}
	}

	private calculateInvestigationProgress(session: DebuggingSession): InvestigationProgress {
		const completedSteps = session.investigation.steps.filter(s => s.status === StepStatus.Completed).length
		const totalSteps = session.investigation.steps.length
		const hypothesesTested = session.hypotheses.filter(h => 
			h.status === HypothesisStatus.Validated || h.status === HypothesisStatus.Refuted
		).length
		const experimentsCompleted = session.experiments.filter(e => 
			e.status === ExperimentStatus.Completed
		).length

		const overallProgress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0

		return {
			overallProgress: Math.round(overallProgress),
			phaseProgress: {} as Record<InvestigationPhase, number>, // Would calculate per phase
			completedSteps,
			totalSteps,
			hypothesesTested,
			experimentsCompleted
		}
	}

	private getHypothesisStatusIcon(status: HypothesisStatus): string {
		switch (status) {
			case HypothesisStatus.Proposed: return '💡'
			case HypothesisStatus.Testing: return '🔬'
			case HypothesisStatus.Validated: return '✅'
			case HypothesisStatus.Refuted: return '❌'
			case HypothesisStatus.Inconclusive: return '❓'
			default: return '❓'
		}
	}

	private getExperimentStatusIcon(status: ExperimentStatus): string {
		switch (status) {
			case ExperimentStatus.Planned: return '📋'
			case ExperimentStatus.Running: return '🔄'
			case ExperimentStatus.Completed: return '✅'
			case ExperimentStatus.Failed: return '❌'
			case ExperimentStatus.Cancelled: return '🚫'
			default: return '❓'
		}
	}

	private formatDuration(milliseconds: number): string {
		const seconds = Math.floor(milliseconds / 1000)
		const minutes = Math.floor(seconds / 60)
		const hours = Math.floor(minutes / 60)
		const days = Math.floor(hours / 24)

		if (days > 0) {
			return `${days}d ${hours % 24}h`
		} else if (hours > 0) {
			return `${hours}h ${minutes % 60}m`
		} else if (minutes > 0) {
			return `${minutes}m ${seconds % 60}s`
		} else {
			return `${seconds}s`
		}
	}

	private initializeDefaultTemplates(): void {
		// Bug Investigation Template
		this.templates.set('bug-investigation', {
			id: 'bug-investigation',
			name: 'Bug Investigation',
			description: 'Systematic approach to investigating software bugs',
			category: ProblemCategory.Bug,
			methodology: 'scientific method',
			steps: [
				{
					name: 'Problem Reproduction',
					description: 'Reproduce the bug consistently',
					type: StepType.Investigation,
					methodology: 'controlled reproduction',
					estimatedDuration: 30,
					tools: ['debugger', 'logs'],
					inputs: ['bug report', 'test data'],
					outputs: ['reproduction steps', 'environment details']
				},
				{
					name: 'Environment Analysis',
					description: 'Analyze the environment where the bug occurs',
					type: StepType.Analysis,
					methodology: 'environmental comparison',
					estimatedDuration: 20,
					tools: ['system info', 'configuration'],
					inputs: ['environment details'],
					outputs: ['environment analysis']
				},
				{
					name: 'Code Analysis',
					description: 'Analyze relevant code sections',
					type: StepType.Analysis,
					methodology: 'static analysis',
					estimatedDuration: 45,
					tools: ['code editor', 'static analyzer'],
					inputs: ['reproduction steps'],
					outputs: ['code analysis', 'potential causes']
				}
			],
			hypotheses: [
				'The bug is caused by incorrect input validation',
				'The bug is related to race conditions',
				'The bug is caused by memory management issues',
				'The bug is due to incorrect business logic'
			],
			experiments: [
				'Test with different input values',
				'Test in different environments',
				'Test with debugging enabled',
				'Test with simplified scenarios'
			],
			tools: ['debugger', 'profiler', 'logs', 'test framework'],
			metadata: {
				complexity: 'medium',
				estimatedTime: 4,
				requiredSkills: ['debugging', 'analysis'],
				applicableEnvironments: ['development', 'staging', 'production']
			}
		})

		// Performance Investigation Template
		this.templates.set('performance-investigation', {
			id: 'performance-investigation',
			name: 'Performance Investigation',
			description: 'Systematic approach to investigating performance issues',
			category: ProblemCategory.Performance,
			methodology: 'performance analysis',
			steps: [
				{
					name: 'Performance Baseline',
					description: 'Establish performance baseline',
					type: StepType.Investigation,
					methodology: 'measurement',
					estimatedDuration: 30,
					tools: ['profiler', 'monitoring'],
					inputs: ['performance metrics'],
					outputs: ['baseline measurements']
				},
				{
					name: 'Bottleneck Identification',
					description: 'Identify performance bottlenecks',
					type: StepType.Analysis,
					methodology: 'profiling',
					estimatedDuration: 60,
					tools: ['profiler', 'APM tools'],
					inputs: ['baseline measurements'],
					outputs: ['bottleneck analysis']
				}
			],
			hypotheses: [
				'The performance issue is caused by database queries',
				'The performance issue is related to memory usage',
				'The performance issue is caused by network latency',
				'The performance issue is due to inefficient algorithms'
			],
			experiments: [
				'Profile with different load levels',
				'Test with optimized queries',
				'Test with increased memory',
				'Test with algorithm improvements'
			],
			tools: ['profiler', 'APM', 'database tools', 'load testing'],
			metadata: {
				complexity: 'complex',
				estimatedTime: 6,
				requiredSkills: ['performance analysis', 'profiling'],
				applicableEnvironments: ['staging', 'production']
			}
		})
	}

	private async persistSession(session: DebuggingSession): Promise<void> {
		try {
			const sessionPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				`${session.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(sessionPath))
			await fs.writeFile(sessionPath, JSON.stringify(session, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist debugging session ${session.id}:`, error)
		}
	}

	private async loadSession(sessionId: string): Promise<DebuggingSession | undefined> {
		try {
			const sessionPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				`${sessionId}.json`
			)

			if (!(await fileExistsAtPath(sessionPath))) {
				return undefined
			}

			const content = await fs.readFile(sessionPath, 'utf-8')
			const session = JSON.parse(content) as DebuggingSession

			// Convert date strings back to Date objects
			session.createdAt = new Date(session.createdAt)
			session.updatedAt = new Date(session.updatedAt)
			session.timeline.startTime = new Date(session.timeline.startTime)
			if (session.timeline.endTime) {
				session.timeline.endTime = new Date(session.timeline.endTime)
			}

			session.hypotheses.forEach(hypothesis => {
				hypothesis.createdAt = new Date(hypothesis.createdAt)
				hypothesis.updatedAt = new Date(hypothesis.updatedAt)
				if (hypothesis.validatedAt) {
					hypothesis.validatedAt = new Date(hypothesis.validatedAt)
				}
			})

			session.experiments.forEach(experiment => {
				experiment.createdAt = new Date(experiment.createdAt)
				if (experiment.completedAt) {
					experiment.completedAt = new Date(experiment.completedAt)
				}
				experiment.results.forEach(result => {
					result.timestamp = new Date(result.timestamp)
				})
			})

			session.findings.forEach(finding => {
				finding.createdAt = new Date(finding.createdAt)
			})

			return session
		} catch (error) {
			console.error(`Failed to load debugging session ${sessionId}:`, error)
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
		return `debug_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateInvestigationId(): string {
		return `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateStepId(): string {
		return `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateHypothesisId(): string {
		return `hyp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateExperimentId(): string {
		return `exp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateResultId(): string {
		return `res_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateFindingId(): string {
		return `find_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateRootCauseId(): string {
		return `rc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateResolutionId(): string {
		return `sol_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}