import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { SystematicDebuggingWorkflow, DebuggingSession } from "./SystematicDebuggingWorkflow"
import { EventManager } from "../lifecycle/EventManager"

export interface DebuggingSnapshot {
	id: string
	sessionId: string
	name: string
	description: string
	state: DebuggingSession
	metadata: SnapshotMetadata
	createdAt: Date
	createdBy: string
}

export interface SnapshotMetadata {
	phase: string
	milestone: string
	tags: string[]
	automatic: boolean
	reason: string
	size: number
	hash: string
	version: number
}

export interface DebuggingHistory {
	sessionId: string
	snapshots: DebuggingSnapshot[]
	knowledgeEntries: KnowledgeEntry[]
	patterns: DebuggingPattern[]
	metrics: HistoryMetrics
	metadata: HistoryMetadata
}

export interface KnowledgeEntry {
	id: string
	title: string
	description: string
	category: KnowledgeCategory
	problemPattern: string
	solution: string
	evidence: string[]
	effectiveness: number // 0-100
	applicability: string[]
	tags: string[]
	relatedSessions: string[]
	createdAt: Date
	updatedAt: Date
	usageCount: number
}

export interface DebuggingPattern {
	id: string
	name: string
	description: string
	problemSignature: PatternSignature
	solutionTemplate: SolutionTemplate
	confidence: number // 0-100
	occurrences: PatternOccurrence[]
	effectiveness: number // 0-100
	metadata: PatternMetadata
}

export interface PatternSignature {
	symptoms: string[]
	environment: string[]
	errorMessages: string[]
	codePatterns: string[]
	contextualFactors: string[]
}

export interface SolutionTemplate {
	steps: string[]
	tools: string[]
	verificationCriteria: string[]
	preventionMeasures: string[]
	estimatedTime: number
}

export interface PatternOccurrence {
	sessionId: string
	timestamp: Date
	context: Record<string, any>
	outcome: 'resolved' | 'unresolved' | 'partial'
	effectiveness: number
}

export interface PatternMetadata {
	complexity: 'simple' | 'medium' | 'complex'
	frequency: number
	lastSeen: Date
	environments: string[]
	categories: string[]
}

export interface HistoryMetrics {
	totalSessions: number
	totalSnapshots: number
	totalKnowledgeEntries: number
	totalPatterns: number
	averageResolutionTime: number
	successRate: number
	storageUsed: number
}

export interface HistoryMetadata {
	oldestSession: Date
	newestSession: Date
	mostActiveCategory: string
	topPatterns: string[]
	knowledgeGrowthRate: number
}

export interface RestoreOptions {
	snapshotId?: string
	timestamp?: Date
	preserveCurrentState?: boolean
	createBackup?: boolean
	validateIntegrity?: boolean
}

export interface StateValidationResult {
	valid: boolean
	errors: ValidationError[]
	warnings: ValidationWarning[]
	suggestions: string[]
	integrity: IntegrityCheck
}

export interface ValidationError {
	type: 'structure' | 'data' | 'reference' | 'constraint'
	field: string
	message: string
	severity: 'error' | 'warning'
}

export interface ValidationWarning {
	type: 'deprecation' | 'performance' | 'compatibility'
	field: string
	message: string
	recommendation: string
}

export interface IntegrityCheck {
	checksumValid: boolean
	referencesValid: boolean
	structureValid: boolean
	dataConsistent: boolean
	lastChecked: Date
}

export interface KnowledgeSearchQuery {
	keywords?: string[]
	category?: KnowledgeCategory
	problemPattern?: string
	tags?: string[]
	minEffectiveness?: number
	maxAge?: number // days
}

export interface KnowledgeSearchResult {
	entries: KnowledgeEntry[]
	patterns: DebuggingPattern[]
	totalResults: number
	searchTime: number
	suggestions: string[]
}

export interface LearningInsight {
	id: string
	type: InsightType
	title: string
	description: string
	evidence: string[]
	confidence: number
	actionable: boolean
	recommendations: string[]
	generatedAt: Date
}

export enum KnowledgeCategory {
	Bug = 'bug',
	Performance = 'performance',
	Security = 'security',
	Integration = 'integration',
	Configuration = 'configuration',
	Infrastructure = 'infrastructure',
	UserExperience = 'user_experience',
	DataIntegrity = 'data_integrity'
}

export enum InsightType {
	Pattern = 'pattern',
	Trend = 'trend',
	Anomaly = 'anomaly',
	Opportunity = 'opportunity',
	Risk = 'risk'
}

export class DebuggingStatePersistence {
	private static instance: DebuggingStatePersistence
	private workspaceRoot: string
	private eventManager: EventManager
	private debuggingWorkflow: SystematicDebuggingWorkflow
	private histories: Map<string, DebuggingHistory> = new Map()
	private knowledgeBase: Map<string, KnowledgeEntry> = new Map()
	private patterns: Map<string, DebuggingPattern> = new Map()

	private constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.debuggingWorkflow = SystematicDebuggingWorkflow.getInstance(workspaceRoot)
	}

	public static getInstance(workspaceRoot: string): DebuggingStatePersistence {
		if (!DebuggingStatePersistence.instance) {
			DebuggingStatePersistence.instance = new DebuggingStatePersistence(workspaceRoot)
		}
		return DebuggingStatePersistence.instance
	}

	/**
	 * Create a snapshot of the current debugging state
	 */
	public async createSnapshot(
		sessionId: string,
		name: string,
		description: string,
		options: {
			automatic?: boolean
			reason?: string
			tags?: string[]
			milestone?: string
		} = {}
	): Promise<DebuggingSnapshot> {
		const session = await this.getDebuggingSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		// Create deep copy of session state
		const stateSnapshot = JSON.parse(JSON.stringify(session))
		const stateString = JSON.stringify(stateSnapshot)
		const hash = await this.calculateHash(stateString)

		const snapshot: DebuggingSnapshot = {
			id: this.generateSnapshotId(),
			sessionId,
			name,
			description,
			state: stateSnapshot,
			metadata: {
				phase: session.investigation.currentPhase,
				milestone: options.milestone || '',
				tags: options.tags || [],
				automatic: options.automatic || false,
				reason: options.reason || 'Manual snapshot',
				size: stateString.length,
				hash,
				version: 1
			},
			createdAt: new Date(),
			createdBy: 'system'
		}

		// Add to history
		const history = await this.getOrCreateHistory(sessionId)
		history.snapshots.push(snapshot)
		history.metrics.totalSnapshots++
		history.metrics.storageUsed += snapshot.metadata.size

		// Persist snapshot
		await this.persistSnapshot(snapshot)
		await this.persistHistory(history)

		this.eventManager.emitLifecycleEvent('debug:snapshot_created', {
			sessionId,
			snapshotId: snapshot.id,
			name,
			automatic: options.automatic
		}, 'debugging_persistence')

		return snapshot
	}

	/**
	 * Restore debugging state from a snapshot
	 */
	public async restoreFromSnapshot(
		sessionId: string,
		options: RestoreOptions
	): Promise<DebuggingSession> {
		const history = await this.getHistory(sessionId)
		if (!history) {
			throw new Error(`No history found for debugging session ${sessionId}`)
		}

		// Find snapshot to restore
		let snapshot: DebuggingSnapshot | undefined

		if (options.snapshotId) {
			snapshot = history.snapshots.find(s => s.id === options.snapshotId)
		} else if (options.timestamp) {
			// Find closest snapshot before timestamp
			const validSnapshots = history.snapshots
				.filter(s => s.createdAt <= options.timestamp!)
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			snapshot = validSnapshots[0]
		} else {
			// Get latest snapshot
			snapshot = history.snapshots
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
		}

		if (!snapshot) {
			throw new Error('No suitable snapshot found for restore')
		}

		// Create backup of current state if requested
		if (options.createBackup) {
			await this.createSnapshot(sessionId, 'Pre-restore backup', 'Automatic backup before restore', {
				automatic: true,
				reason: 'Pre-restore backup'
			})
		}

		// Validate snapshot integrity if requested
		if (options.validateIntegrity) {
			const validation = await this.validateSnapshot(snapshot)
			if (!validation.valid) {
				throw new Error(`Snapshot validation failed: ${validation.errors.map(e => e.message).join(', ')}`)
			}
		}

		// Restore state
		const restoredSession = JSON.parse(JSON.stringify(snapshot.state))
		restoredSession.updatedAt = new Date()

		this.eventManager.emitLifecycleEvent('debug:state_restored', {
			sessionId,
			snapshotId: snapshot.id,
			preserveCurrentState: options.preserveCurrentState
		}, 'debugging_persistence')

		return restoredSession
	}

	/**
	 * Add knowledge entry from debugging session
	 */
	public async addKnowledgeEntry(
		sessionId: string,
		entry: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>
	): Promise<KnowledgeEntry> {
		const knowledgeEntry: KnowledgeEntry = {
			...entry,
			id: this.generateKnowledgeId(),
			createdAt: new Date(),
			updatedAt: new Date(),
			usageCount: 0
		}

		this.knowledgeBase.set(knowledgeEntry.id, knowledgeEntry)

		// Add to history
		const history = await this.getOrCreateHistory(sessionId)
		history.knowledgeEntries.push(knowledgeEntry)
		history.metrics.totalKnowledgeEntries++

		await this.persistKnowledgeEntry(knowledgeEntry)
		await this.persistHistory(history)

		this.eventManager.emitLifecycleEvent('debug:knowledge_added', {
			sessionId,
			knowledgeId: knowledgeEntry.id,
			category: knowledgeEntry.category,
			effectiveness: knowledgeEntry.effectiveness
		}, 'debugging_persistence')

		return knowledgeEntry
	}

	/**
	 * Search knowledge base
	 */
	public async searchKnowledge(query: KnowledgeSearchQuery): Promise<KnowledgeSearchResult> {
		const startTime = Date.now()
		const entries: KnowledgeEntry[] = []
		const patterns: DebuggingPattern[] = []

		// Search knowledge entries
		for (const entry of this.knowledgeBase.values()) {
			if (this.matchesKnowledgeQuery(entry, query)) {
				entries.push(entry)
			}
		}

		// Search patterns
		for (const pattern of this.patterns.values()) {
			if (this.matchesPatternQuery(pattern, query)) {
				patterns.push(pattern)
			}
		}

		// Sort by relevance and effectiveness
		entries.sort((a, b) => b.effectiveness - a.effectiveness)
		patterns.sort((a, b) => b.effectiveness - a.effectiveness)

		const searchTime = Date.now() - startTime

		return {
			entries: entries.slice(0, 20), // Limit results
			patterns: patterns.slice(0, 10),
			totalResults: entries.length + patterns.length,
			searchTime,
			suggestions: this.generateSearchSuggestions(query, entries, patterns)
		}
	}

	/**
	 * Identify debugging pattern from session
	 */
	public async identifyPattern(sessionId: string): Promise<DebuggingPattern | null> {
		const session = await this.getDebuggingSession(sessionId)
		if (!session) {
			return null
		}

		// Extract pattern signature from session
		const signature = this.extractPatternSignature(session)
		
		// Check if pattern already exists
		const existingPattern = this.findSimilarPattern(signature)
		if (existingPattern) {
			// Update existing pattern
			existingPattern.occurrences.push({
				sessionId,
				timestamp: new Date(),
				context: this.extractSessionContext(session),
				outcome: session.status === 'resolved' ? 'resolved' : 'unresolved',
				effectiveness: session.resolution?.effectiveness || 0
			})
			existingPattern.metadata.frequency++
			existingPattern.metadata.lastSeen = new Date()
			
			await this.persistPattern(existingPattern)
			return existingPattern
		}

		// Create new pattern if session is resolved
		if (session.status === 'resolved' && session.resolution) {
			const pattern: DebuggingPattern = {
				id: this.generatePatternId(),
				name: `${session.category} Pattern`,
				description: `Pattern identified from ${session.name}`,
				problemSignature: signature,
				solutionTemplate: this.extractSolutionTemplate(session),
				confidence: 75, // Initial confidence
				occurrences: [{
					sessionId,
					timestamp: new Date(),
					context: this.extractSessionContext(session),
					outcome: 'resolved',
					effectiveness: session.resolution.effectiveness
				}],
				effectiveness: session.resolution.effectiveness,
				metadata: {
					complexity: 'medium',
					frequency: 1,
					lastSeen: new Date(),
					environments: [session.environment.platform],
					categories: [session.category]
				}
			}

			this.patterns.set(pattern.id, pattern)
			await this.persistPattern(pattern)

			this.eventManager.emitLifecycleEvent('debug:pattern_identified', {
				sessionId,
				patternId: pattern.id,
				confidence: pattern.confidence
			}, 'debugging_persistence')

			return pattern
		}

		return null
	}

	/**
	 * Generate learning insights from debugging history
	 */
	public async generateLearningInsights(sessionId?: string): Promise<LearningInsight[]> {
		const insights: LearningInsight[] = []

		if (sessionId) {
			// Generate insights for specific session
			const history = await this.getHistory(sessionId)
			if (history) {
				insights.push(...this.analyzeSessionInsights(history))
			}
		} else {
			// Generate global insights
			insights.push(...this.analyzeGlobalInsights())
		}

		return insights
	}

	/**
	 * Validate debugging state integrity
	 */
	public async validateState(sessionId: string): Promise<StateValidationResult> {
		const session = await this.getDebuggingSession(sessionId)
		if (!session) {
			throw new Error(`Debugging session ${sessionId} not found`)
		}

		const result: StateValidationResult = {
			valid: true,
			errors: [],
			warnings: [],
			suggestions: [],
			integrity: {
				checksumValid: true,
				referencesValid: true,
				structureValid: true,
				dataConsistent: true,
				lastChecked: new Date()
			}
		}

		// Validate structure
		const structureErrors = this.validateSessionStructure(session)
		result.errors.push(...structureErrors)

		// Validate references
		const referenceErrors = this.validateSessionReferences(session)
		result.errors.push(...referenceErrors)

		// Validate data consistency
		const consistencyErrors = this.validateSessionConsistency(session)
		result.errors.push(...consistencyErrors)

		// Check for warnings
		const warnings = this.checkSessionWarnings(session)
		result.warnings.push(...warnings)

		// Generate suggestions
		result.suggestions = this.generateSessionSuggestions(session, result.errors, result.warnings)

		// Update integrity status
		result.integrity.structureValid = structureErrors.length === 0
		result.integrity.referencesValid = referenceErrors.length === 0
		result.integrity.dataConsistent = consistencyErrors.length === 0
		result.valid = result.errors.filter(e => e.severity === 'error').length === 0

		return result
	}

	/**
	 * Get debugging statistics
	 */
	public async getDebuggingStats(sessionId?: string): Promise<{
		totalSessions: number
		totalSnapshots: number
		totalKnowledge: number
		totalPatterns: number
		averageResolutionTime: number
		successRate: number
		topCategories: { category: string; count: number }[]
		recentActivity: { date: string; sessions: number }[]
	}> {
		if (sessionId) {
			const history = await this.getHistory(sessionId)
			if (history) {
				return {
					totalSessions: 1,
					totalSnapshots: history.snapshots.length,
					totalKnowledge: history.knowledgeEntries.length,
					totalPatterns: history.patterns.length,
					averageResolutionTime: history.metrics.averageResolutionTime,
					successRate: history.metrics.successRate,
					topCategories: [],
					recentActivity: []
				}
			}
		}

		// Calculate global statistics
		let totalSessions = 0
		let totalSnapshots = 0
		let totalKnowledge = this.knowledgeBase.size
		let totalPatterns = this.patterns.size
		let totalResolutionTime = 0
		let resolvedSessions = 0

		for (const history of this.histories.values()) {
			totalSessions += history.metrics.totalSessions
			totalSnapshots += history.metrics.totalSnapshots
			totalResolutionTime += history.metrics.averageResolutionTime * history.metrics.totalSessions
			resolvedSessions += Math.round(history.metrics.successRate * history.metrics.totalSessions / 100)
		}

		const averageResolutionTime = totalSessions > 0 ? totalResolutionTime / totalSessions : 0
		const successRate = totalSessions > 0 ? (resolvedSessions / totalSessions) * 100 : 0

		return {
			totalSessions,
			totalSnapshots,
			totalKnowledge,
			totalPatterns,
			averageResolutionTime,
			successRate,
			topCategories: [], // Would calculate from actual data
			recentActivity: [] // Would calculate from actual data
		}
	}

	private async getOrCreateHistory(sessionId: string): Promise<DebuggingHistory> {
		let history = await this.getHistory(sessionId)
		
		if (!history) {
			history = {
				sessionId,
				snapshots: [],
				knowledgeEntries: [],
				patterns: [],
				metrics: {
					totalSessions: 1,
					totalSnapshots: 0,
					totalKnowledgeEntries: 0,
					totalPatterns: 0,
					averageResolutionTime: 0,
					successRate: 0,
					storageUsed: 0
				},
				metadata: {
					oldestSession: new Date(),
					newestSession: new Date(),
					mostActiveCategory: '',
					topPatterns: [],
					knowledgeGrowthRate: 0
				}
			}
			this.histories.set(sessionId, history)
		}

		return history
	}

	private async getHistory(sessionId: string): Promise<DebuggingHistory | undefined> {
		if (this.histories.has(sessionId)) {
			return this.histories.get(sessionId)
		}

		return await this.loadHistory(sessionId)
	}

	private async getDebuggingSession(sessionId: string): Promise<DebuggingSession | null> {
		// This would integrate with SystematicDebuggingWorkflow
		// For now, return null
		return null
	}

	private extractPatternSignature(session: DebuggingSession): PatternSignature {
		return {
			symptoms: session.findings.map(f => f.description),
			environment: [session.environment.platform, session.environment.version],
			errorMessages: [], // Would extract from logs/evidence
			codePatterns: [], // Would extract from code analysis
			contextualFactors: [session.category, session.severity]
		}
	}

	private extractSolutionTemplate(session: DebuggingSession): SolutionTemplate {
		if (!session.resolution) {
			return {
				steps: [],
				tools: [],
				verificationCriteria: [],
				preventionMeasures: [],
				estimatedTime: 0
			}
		}

		return {
			steps: session.resolution.steps.map(s => s.description),
			tools: [], // Would extract from investigation steps
			verificationCriteria: session.resolution.verification.criteria,
			preventionMeasures: session.investigation.rootCauses.flatMap(rc => rc.preventionMeasures),
			estimatedTime: session.resolution.steps.reduce((sum, s) => sum + s.estimatedEffort, 0)
		}
	}

	private extractSessionContext(session: DebuggingSession): Record<string, any> {
		return {
			category: session.category,
			priority: session.priority,
			severity: session.severity,
			environment: session.environment,
			hypothesesCount: session.hypotheses.length,
			experimentsCount: session.experiments.length,
			findingsCount: session.findings.length
		}
	}

	private findSimilarPattern(signature: PatternSignature): DebuggingPattern | undefined {
		for (const pattern of this.patterns.values()) {
			const similarity = this.calculateSignatureSimilarity(signature, pattern.problemSignature)
			if (similarity > 0.7) { // 70% similarity threshold
				return pattern
			}
		}
		return undefined
	}

	private calculateSignatureSimilarity(sig1: PatternSignature, sig2: PatternSignature): number {
		// Simple similarity calculation based on common elements
		const symptomSimilarity = this.calculateArraySimilarity(sig1.symptoms, sig2.symptoms)
		const environmentSimilarity = this.calculateArraySimilarity(sig1.environment, sig2.environment)
		const errorSimilarity = this.calculateArraySimilarity(sig1.errorMessages, sig2.errorMessages)
		
		return (symptomSimilarity + environmentSimilarity + errorSimilarity) / 3
	}

	private calculateArraySimilarity(arr1: string[], arr2: string[]): number {
		if (arr1.length === 0 && arr2.length === 0) return 1
		if (arr1.length === 0 || arr2.length === 0) return 0
		
		const intersection = arr1.filter(item => arr2.includes(item))
		const union = [...new Set([...arr1, ...arr2])]
		
		return intersection.length / union.length
	}

	private matchesKnowledgeQuery(entry: KnowledgeEntry, query: KnowledgeSearchQuery): boolean {
		if (query.category && entry.category !== query.category) return false
		if (query.minEffectiveness && entry.effectiveness < query.minEffectiveness) return false
		if (query.maxAge) {
			const ageInDays = (Date.now() - entry.createdAt.getTime()) / (24 * 60 * 60 * 1000)
			if (ageInDays > query.maxAge) return false
		}
		
		if (query.keywords) {
			const searchText = `${entry.title} ${entry.description} ${entry.problemPattern}`.toLowerCase()
			return query.keywords.some(keyword => searchText.includes(keyword.toLowerCase()))
		}
		
		if (query.tags) {
			return query.tags.some(tag => entry.tags.includes(tag))
		}
		
		return true
	}

	private matchesPatternQuery(pattern: DebuggingPattern, query: KnowledgeSearchQuery): boolean {
		if (query.minEffectiveness && pattern.effectiveness < query.minEffectiveness) return false
		
		if (query.keywords) {
			const searchText = `${pattern.name} ${pattern.description}`.toLowerCase()
			return query.keywords.some(keyword => searchText.includes(keyword.toLowerCase()))
		}
		
		return true
	}

	private generateSearchSuggestions(
		query: KnowledgeSearchQuery,
		entries: KnowledgeEntry[],
		patterns: DebuggingPattern[]
	): string[] {
		const suggestions: string[] = []
		
		if (entries.length === 0 && patterns.length === 0) {
			suggestions.push('Try broader search terms')
			suggestions.push('Check spelling of keywords')
		}
		
		if (query.minEffectiveness && query.minEffectiveness > 80) {
			suggestions.push('Consider lowering effectiveness threshold')
		}
		
		return suggestions
	}

	private analyzeSessionInsights(history: DebuggingHistory): LearningInsight[] {
		const insights: LearningInsight[] = []
		
		// Pattern frequency insight
		if (history.patterns.length > 0) {
			const mostFrequentPattern = history.patterns.reduce((prev, current) => 
				prev.metadata.frequency > current.metadata.frequency ? prev : current
			)
			
			insights.push({
				id: this.generateInsightId(),
				type: InsightType.Pattern,
				title: 'Recurring Pattern Detected',
				description: `Pattern "${mostFrequentPattern.name}" occurs frequently in debugging sessions`,
				evidence: [`Frequency: ${mostFrequentPattern.metadata.frequency}`],
				confidence: 85,
				actionable: true,
				recommendations: [
					'Create automated detection for this pattern',
					'Develop preventive measures',
					'Update documentation with common solutions'
				],
				generatedAt: new Date()
			})
		}
		
		return insights
	}

	private analyzeGlobalInsights(): LearningInsight[] {
		const insights: LearningInsight[] = []
		
		// Knowledge base growth insight
		if (this.knowledgeBase.size > 50) {
			insights.push({
				id: this.generateInsightId(),
				type: InsightType.Opportunity,
				title: 'Rich Knowledge Base',
				description: 'The debugging knowledge base has grown significantly',
				evidence: [`${this.knowledgeBase.size} knowledge entries`],
				confidence: 90,
				actionable: true,
				recommendations: [
					'Consider creating debugging guides from knowledge entries',
					'Implement knowledge recommendation system',
					'Share knowledge with team members'
				],
				generatedAt: new Date()
			})
		}
		
		return insights
	}

	private validateSessionStructure(session: DebuggingSession): ValidationError[] {
		const errors: ValidationError[] = []
		
		if (!session.id) {
			errors.push({
				type: 'structure',
				field: 'id',
				message: 'Session ID is required',
				severity: 'error'
			})
		}
		
		if (!session.name) {
			errors.push({
				type: 'structure',
				field: 'name',
				message: 'Session name is required',
				severity: 'error'
			})
		}
		
		return errors
	}

	private validateSessionReferences(session: DebuggingSession): ValidationError[] {
		const errors: ValidationError[] = []
		
		// Validate hypothesis-experiment references
		session.hypotheses.forEach((hypothesis, index) => {
			hypothesis.experiments.forEach(expId => {
				const experimentExists = session.experiments.some(exp => exp.id === expId)
				if (!experimentExists) {
					errors.push({
						type: 'reference',
						field: `hypotheses[${index}].experiments`,
						message: `Referenced experiment ${expId} not found`,
						severity: 'warning'
					})
				}
			})
		})
		
		return errors
	}

	private validateSessionConsistency(session: DebuggingSession): ValidationError[] {
		const errors: ValidationError[] = []
		
		// Check timeline consistency
		if (session.timeline.endTime && session.timeline.endTime < session.timeline.startTime) {
			errors.push({
				type: 'data',
				field: 'timeline.endTime',
				message: 'End time cannot be before start time',
				severity: 'error'
			})
		}
		
		return errors
	}

	private checkSessionWarnings(session: DebuggingSession): ValidationWarning[] {
		const warnings: ValidationWarning[] = []
		
		// Check for old sessions
		const daysSinceUpdate = (Date.now() - session.updatedAt.getTime()) / (24 * 60 * 60 * 1000)
		if (daysSinceUpdate > 30) {
			warnings.push({
				type: 'performance',
				field: 'updatedAt',
				message: `Session hasn't been updated in ${Math.floor(daysSinceUpdate)} days`,
				recommendation: 'Consider archiving or closing this session'
			})
		}
		
		return warnings
	}

	private generateSessionSuggestions(
		session: DebuggingSession,
		errors: ValidationError[],
		warnings: ValidationWarning[]
	): string[] {
		const suggestions: string[] = []
		
		if (errors.length > 0) {
			suggestions.push(`Fix ${errors.length} validation error(s)`)
		}
		
		if (warnings.length > 0) {
			suggestions.push(`Address ${warnings.length} warning(s)`)
		}
		
		if (session.hypotheses.length === 0) {
			suggestions.push('Add hypotheses to guide your investigation')
		}
		
		if (session.experiments.length === 0) {
			suggestions.push('Create experiments to test your hypotheses')
		}
		
		return suggestions
	}

	private async validateSnapshot(snapshot: DebuggingSnapshot): Promise<StateValidationResult> {
		// Validate checksum
		const stateString = JSON.stringify(snapshot.state)
		const calculatedHash = await this.calculateHash(stateString)
		
		const result: StateValidationResult = {
			valid: true,
			errors: [],
			warnings: [],
			suggestions: [],
			integrity: {
				checksumValid: calculatedHash === snapshot.metadata.hash,
				referencesValid: true,
				structureValid: true,
				dataConsistent: true,
				lastChecked: new Date()
			}
		}
		
		if (!result.integrity.checksumValid) {
			result.errors.push({
				type: 'data',
				field: 'checksum',
				message: 'Snapshot checksum validation failed - data may be corrupted',
				severity: 'error'
			})
		}
		
		result.valid = result.errors.filter(e => e.severity === 'error').length === 0
		
		return result
	}

	private async calculateHash(data: string): Promise<string> {
		// Simple hash function - in production, use crypto.createHash
		let hash = 0
		for (let i = 0; i < data.length; i++) {
			const char = data.charCodeAt(i)
			hash = ((hash << 5) - hash) + char
			hash = hash & hash // Convert to 32-bit integer
		}
		return hash.toString(36)
	}

	private async persistSnapshot(snapshot: DebuggingSnapshot): Promise<void> {
		try {
			const snapshotPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				'snapshots',
				`${snapshot.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(snapshotPath))
			await fs.writeFile(snapshotPath, JSON.stringify(snapshot, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist debugging snapshot ${snapshot.id}:`, error)
		}
	}

	private async persistHistory(history: DebuggingHistory): Promise<void> {
		try {
			const historyPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				'history',
				`${history.sessionId}.json`
			)

			await this.ensureDirectoryExists(path.dirname(historyPath))
			await fs.writeFile(historyPath, JSON.stringify(history, null, 2), 'utf-8')
			
			this.histories.set(history.sessionId, history)
		} catch (error) {
			console.error(`Failed to persist debugging history ${history.sessionId}:`, error)
		}
	}

	private async persistKnowledgeEntry(entry: KnowledgeEntry): Promise<void> {
		try {
			const entryPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				'knowledge',
				`${entry.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(entryPath))
			await fs.writeFile(entryPath, JSON.stringify(entry, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist knowledge entry ${entry.id}:`, error)
		}
	}

	private async persistPattern(pattern: DebuggingPattern): Promise<void> {
		try {
			const patternPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				'patterns',
				`${pattern.id}.json`
			)

			await this.ensureDirectoryExists(path.dirname(patternPath))
			await fs.writeFile(patternPath, JSON.stringify(pattern, null, 2), 'utf-8')
		} catch (error) {
			console.error(`Failed to persist debugging pattern ${pattern.id}:`, error)
		}
	}

	private async loadHistory(sessionId: string): Promise<DebuggingHistory | undefined> {
		try {
			const historyPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'debugging',
				'history',
				`${sessionId}.json`
			)

			if (!(await fileExistsAtPath(historyPath))) {
				return undefined
			}

			const content = await fs.readFile(historyPath, 'utf-8')
			const history = JSON.parse(content) as DebuggingHistory

			// Convert date strings back to Date objects
			history.snapshots.forEach(snapshot => {
				snapshot.createdAt = new Date(snapshot.createdAt)
			})
			history.knowledgeEntries.forEach(entry => {
				entry.createdAt = new Date(entry.createdAt)
				entry.updatedAt = new Date(entry.updatedAt)
			})
			history.patterns.forEach(pattern => {
				pattern.metadata.lastSeen = new Date(pattern.metadata.lastSeen)
				pattern.occurrences.forEach(occurrence => {
					occurrence.timestamp = new Date(occurrence.timestamp)
				})
			})

			this.histories.set(sessionId, history)
			return history
		} catch (error) {
			console.error(`Failed to load debugging history for ${sessionId}:`, error)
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

	private generateSnapshotId(): string {
		return `snap_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateKnowledgeId(): string {
		return `know_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generatePatternId(): string {
		return `pat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateInsightId(): string {
		return `ins_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}