/**
 * Type definitions for User Acceptance Testing framework
 */

export interface UserPersona {
	id: string
	name: string
	description: string
	experience: 'junior' | 'mid' | 'senior' | 'lead'
	skills: string[]
	goals: string[]
	painPoints: string[]
	preferences: {
		workflowStyle: 'guided' | 'flexible' | 'efficient'
		feedbackLevel: 'minimal' | 'moderate' | 'detailed'
		automationPreference: 'low' | 'medium' | 'high'
	}
}

export interface WorkflowScenario {
	id: string
	name: string
	description: string
	category: ScenarioCategory
	complexity: 'simple' | 'moderate' | 'complex'
	estimatedDuration: number // minutes
	prerequisites: string[]
	steps: WorkflowStep[]
	expectedOutcomes: ExpectedOutcome[]
	variations: ScenarioVariation[]
}

export type ScenarioCategory = 
	| 'feature-development'
	| 'bug-resolution'
	| 'code-quality'
	| 'documentation'
	| 'performance-optimization'
	| 'refactoring'
	| 'testing'
	| 'deployment'

export interface WorkflowStep {
	id: string
	name: string
	description: string
	mode: string
	userActions: UserAction[]
	systemActions: SystemAction[]
	validationPoints: ValidationPoint[]
	timeoutMs: number
}

export interface UserAction {
	type: 'input' | 'click' | 'select' | 'wait' | 'validate'
	description: string
	target?: string
	value?: any
	optional?: boolean
	alternatives?: UserAction[]
}

export interface SystemAction {
	type: 'mode_switch' | 'task_creation' | 'analysis' | 'generation' | 'validation'
	description: string
	expectedDuration: number
	successCriteria: string[]
}

export interface ValidationPoint {
	id: string
	description: string
	type: 'functional' | 'performance' | 'quality' | 'usability'
	criteria: ValidationCriteria
	weight: number // 1-10, importance weight
}

export interface ValidationCriteria {
	functional?: {
		outputExists: boolean
		outputCorrect: boolean
		noErrors: boolean
	}
	performance?: {
		maxDurationMs: number
		memoryUsageMB: number
		cpuUsagePercent: number
	}
	quality?: {
		codeQualityScore: number
		testCoverage: number
		documentationComplete: boolean
	}
	usability?: {
		stepsRequired: number
		userSatisfaction: number // 1-10
		errorRecoveryTime: number
	}
}

export interface ExpectedOutcome {
	id: string
	description: string
	type: 'artifact' | 'state' | 'metric' | 'behavior'
	criteria: any
	priority: 'must-have' | 'should-have' | 'nice-to-have'
}

export interface ScenarioVariation {
	id: string
	name: string
	description: string
	changes: {
		steps?: Partial<WorkflowStep>[]
		outcomes?: Partial<ExpectedOutcome>[]
		persona?: Partial<UserPersona>
	}
}

export interface PerformanceMetrics {
	timing: {
		totalDuration: number
		phaseBreakdown: Record<string, number>
		waitTime: number
		activeTime: number
	}
	quality: {
		codeQuality: number
		testCoverage: number
		documentationScore: number
		errorRate: number
	}
	usability: {
		userSatisfaction: number
		easeOfUse: number
		learnability: number
		efficiency: number
	}
	productivity: {
		tasksCompleted: number
		linesOfCode: number
		bugsFixed: number
		featuresDelivered: number
	}
}

export interface TestExecution {
	id: string
	scenarioId: string
	personaId: string
	startTime: Date
	endTime?: Date
	status: 'running' | 'completed' | 'failed' | 'cancelled'
	results: TestResult[]
	metrics: PerformanceMetrics
	feedback: UserFeedback
	artifacts: TestArtifact[]
}

export interface TestResult {
	stepId: string
	validationId: string
	passed: boolean
	actualValue: any
	expectedValue: any
	message: string
	timestamp: Date
}

export interface UserFeedback {
	satisfaction: {
		overall: number // 1-10
		workflow: number
		guidance: number
		efficiency: number
	}
	ratings: {
		easeOfUse: number // 1-10
		intuitiveness: number
		helpfulness: number
		reliability: number
	}
	openFeedback: {
		likes: string[]
		dislikes: string[]
		suggestions: string[]
		painPoints: string[]
	}
	nps: number // Net Promoter Score: -100 to 100
}

export interface TestArtifact {
	id: string
	type: 'code' | 'documentation' | 'test' | 'config' | 'log'
	name: string
	path: string
	content: string
	metadata: Record<string, any>
	createdAt: Date
}

export interface UATReport {
	id: string
	generatedAt: Date
	period: {
		startDate: Date
		endDate: Date
	}
	summary: {
		totalExecutions: number
		successRate: number
		averageDuration: number
		userSatisfaction: number
	}
	scenarios: ScenarioReport[]
	personas: PersonaReport[]
	trends: TrendAnalysis
	recommendations: Recommendation[]
}

export interface ScenarioReport {
	scenarioId: string
	executions: number
	successRate: number
	averageDuration: number
	metrics: PerformanceMetrics
	commonIssues: Issue[]
	improvements: string[]
}

export interface PersonaReport {
	personaId: string
	executions: number
	satisfaction: number
	preferredWorkflows: string[]
	commonChallenges: string[]
	suggestions: string[]
}

export interface TrendAnalysis {
	satisfaction: TrendData
	performance: TrendData
	quality: TrendData
	adoption: TrendData
}

export interface TrendData {
	current: number
	previous: number
	change: number
	trend: 'improving' | 'stable' | 'declining'
	dataPoints: { date: Date; value: number }[]
}

export interface Recommendation {
	id: string
	priority: 'high' | 'medium' | 'low'
	category: 'performance' | 'usability' | 'functionality' | 'quality'
	title: string
	description: string
	impact: string
	effort: 'low' | 'medium' | 'high'
	timeline: string
}

export interface Issue {
	id: string
	description: string
	frequency: number
	severity: 'low' | 'medium' | 'high' | 'critical'
	category: string
	affectedPersonas: string[]
	suggestedFix: string
}

export interface UATConfiguration {
	scenarios: {
		enabled: string[]
		disabled: string[]
		customizations: Record<string, any>
	}
	personas: {
		active: string[]
		customPersonas: UserPersona[]
	}
	execution: {
		mode: 'automated' | 'interactive' | 'hybrid'
		timeout: number
		retries: number
		parallelism: number
	}
	metrics: {
		collectDetailed: boolean
		performanceBenchmarks: boolean
		qualityAnalysis: boolean
		userFeedback: boolean
	}
	reporting: {
		format: 'html' | 'pdf' | 'json'
		includeArtifacts: boolean
		detailLevel: 'summary' | 'detailed' | 'comprehensive'
	}
}