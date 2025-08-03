import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { PlanningSession, PlanningManager } from "./PlanningManager"
import { EventManager } from "../lifecycle/EventManager"

export interface PlanningCheckpoint {
	id: string
	sessionId: string
	name: string
	description: string
	version: number
	state: PlanningSession
	metadata: CheckpointMetadata
	createdAt: Date
	createdBy: string
}

export interface CheckpointMetadata {
	phase: string
	milestone: string
	tags: string[]
	automatic: boolean
	reason: string
	size: number
	hash: string
}

export interface PlanningStateHistory {
	sessionId: string
	checkpoints: PlanningCheckpoint[]
	migrations: StateMigration[]
	backups: StateBackup[]
	metadata: HistoryMetadata
}

export interface StateMigration {
	id: string
	fromVersion: number
	toVersion: number
	description: string
	migrationScript: string
	appliedAt: Date
	success: boolean
	errors: string[]
}

export interface StateBackup {
	id: string
	sessionId: string
	type: BackupType
	filePath: string
	size: number
	createdAt: Date
	retentionPolicy: RetentionPolicy
	encrypted: boolean
}

export interface HistoryMetadata {
	totalCheckpoints: number
	totalMigrations: number
	totalBackups: number
	oldestCheckpoint: Date
	newestCheckpoint: Date
	storageUsed: number
}

export interface RestoreOptions {
	checkpointId?: string
	version?: number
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

export enum BackupType {
	Manual = 'manual',
	Automatic = 'automatic',
	Checkpoint = 'checkpoint',
	Migration = 'migration'
}

export interface RetentionPolicy {
	maxAge: number // days
	maxCount: number
	compressionEnabled: boolean
	archiveAfter: number // days
}

export class PlanningStatePersistence {
	private static instance: PlanningStatePersistence
	private workspaceRoot: string
	private eventManager: EventManager
	private planningManager: PlanningManager
	private histories: Map<string, PlanningStateHistory> = new Map()
	private retentionPolicies: Map<string, RetentionPolicy> = new Map()

	private constructor(workspaceRoot: string, context: vscode.ExtensionContext) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.planningManager = PlanningManager.getInstance(context, workspaceRoot)
		this.initializeDefaultPolicies()
	}

	public static getInstance(workspaceRoot: string, context: vscode.ExtensionContext): PlanningStatePersistence {
		if (!PlanningStatePersistence.instance) {
			PlanningStatePersistence.instance = new PlanningStatePersistence(workspaceRoot, context)
		}
		return PlanningStatePersistence.instance
	}

	/**
	 * Create a checkpoint of the current planning state
	 */
	public async createCheckpoint(
		sessionId: string,
		name: string,
		description: string,
		options: {
			automatic?: boolean
			reason?: string
			tags?: string[]
			milestone?: string
		} = {}
	): Promise<PlanningCheckpoint> {
		const session = await this.planningManager.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		// Create deep copy of session state
		const stateSnapshot = JSON.parse(JSON.stringify(session))
		const stateString = JSON.stringify(stateSnapshot)
		const hash = await this.calculateHash(stateString)

		const checkpoint: PlanningCheckpoint = {
			id: this.generateCheckpointId(),
			sessionId,
			name,
			description,
			version: session.version,
			state: stateSnapshot,
			metadata: {
				phase: session.currentPhase,
				milestone: options.milestone || '',
				tags: options.tags || [],
				automatic: options.automatic || false,
				reason: options.reason || 'Manual checkpoint',
				size: stateString.length,
				hash
			},
			createdAt: new Date(),
			createdBy: 'system'
		}

		// Add to history
		const history = await this.getOrCreateHistory(sessionId)
		history.checkpoints.push(checkpoint)
		history.metadata.totalCheckpoints++
		history.metadata.newestCheckpoint = checkpoint.createdAt
		if (!history.metadata.oldestCheckpoint) {
			history.metadata.oldestCheckpoint = checkpoint.createdAt
		}
		history.metadata.storageUsed += checkpoint.metadata.size

		// Persist checkpoint
		await this.persistCheckpoint(checkpoint)
		await this.persistHistory(history)

		// Apply retention policy
		await this.applyRetentionPolicy(sessionId)

		this.eventManager.emitLifecycleEvent('planning:checkpoint_created', {
			sessionId,
			checkpointId: checkpoint.id,
			name,
			version: checkpoint.version,
			automatic: options.automatic
		}, 'planning_persistence')

		return checkpoint
	}

	/**
	 * Restore planning state from a checkpoint
	 */
	public async restoreFromCheckpoint(
		sessionId: string,
		options: RestoreOptions
	): Promise<PlanningSession> {
		const history = await this.getHistory(sessionId)
		if (!history) {
			throw new Error(`No history found for planning session ${sessionId}`)
		}

		// Find checkpoint to restore
		let checkpoint: PlanningCheckpoint | undefined

		if (options.checkpointId) {
			checkpoint = history.checkpoints.find(c => c.id === options.checkpointId)
		} else if (options.version) {
			checkpoint = history.checkpoints.find(c => c.version === options.version)
		} else if (options.timestamp) {
			// Find closest checkpoint before timestamp
			const validCheckpoints = history.checkpoints
				.filter(c => c.createdAt <= options.timestamp!)
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			checkpoint = validCheckpoints[0]
		} else {
			// Get latest checkpoint
			checkpoint = history.checkpoints
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
		}

		if (!checkpoint) {
			throw new Error('No suitable checkpoint found for restore')
		}

		// Create backup of current state if requested
		if (options.createBackup) {
			await this.createBackup(sessionId, BackupType.Manual, 'Pre-restore backup')
		}

		// Validate checkpoint integrity if requested
		if (options.validateIntegrity) {
			const validation = await this.validateCheckpoint(checkpoint)
			if (!validation.valid) {
				throw new Error(`Checkpoint validation failed: ${validation.errors.map(e => e.message).join(', ')}`)
			}
		}

		// Restore state
		const restoredSession = JSON.parse(JSON.stringify(checkpoint.state))
		
		// Update timestamps and version
		restoredSession.updatedAt = new Date()
		if (!options.preserveCurrentState) {
			restoredSession.version = checkpoint.version
		}

		// Persist restored session
		await this.planningManager.persistSession?.(restoredSession)

		this.eventManager.emitLifecycleEvent('planning:state_restored', {
			sessionId,
			checkpointId: checkpoint.id,
			fromVersion: checkpoint.version,
			preserveCurrentState: options.preserveCurrentState
		}, 'planning_persistence')

		return restoredSession
	}

	/**
	 * Create a backup of the planning state
	 */
	public async createBackup(
		sessionId: string,
		type: BackupType,
		description: string,
		retentionPolicy?: RetentionPolicy
	): Promise<StateBackup> {
		const session = await this.planningManager.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const backupId = this.generateBackupId()
		const backupPath = path.join(
			this.workspaceRoot,
			'.kiro',
			'planning',
			'backups',
			`${backupId}.json`
		)

		const backupData = {
			sessionId,
			session,
			metadata: {
				description,
				type,
				createdAt: new Date(),
				version: session.version
			}
		}

		await this.ensureDirectoryExists(path.dirname(backupPath))
		await fs.writeFile(backupPath, JSON.stringify(backupData, null, 2), 'utf-8')

		const stats = await fs.stat(backupPath)
		const backup: StateBackup = {
			id: backupId,
			sessionId,
			type,
			filePath: backupPath,
			size: stats.size,
			createdAt: new Date(),
			retentionPolicy: retentionPolicy || this.getDefaultRetentionPolicy(),
			encrypted: false
		}

		// Add to history
		const history = await this.getOrCreateHistory(sessionId)
		history.backups.push(backup)
		history.metadata.totalBackups++
		history.metadata.storageUsed += backup.size

		await this.persistHistory(history)

		this.eventManager.emitLifecycleEvent('planning:backup_created', {
			sessionId,
			backupId,
			type,
			size: backup.size
		}, 'planning_persistence')

		return backup
	}

	/**
	 * Migrate planning state to a new version
	 */
	public async migrateState(
		sessionId: string,
		targetVersion: number,
		migrationScript?: string
	): Promise<StateMigration> {
		const session = await this.planningManager.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		const currentVersion = session.version
		if (currentVersion >= targetVersion) {
			throw new Error(`Session is already at version ${currentVersion}, cannot migrate to ${targetVersion}`)
		}

		// Create backup before migration
		await this.createBackup(sessionId, BackupType.Migration, `Pre-migration backup from v${currentVersion} to v${targetVersion}`)

		const migration: StateMigration = {
			id: this.generateMigrationId(),
			fromVersion: currentVersion,
			toVersion: targetVersion,
			description: `Migrate from version ${currentVersion} to ${targetVersion}`,
			migrationScript: migrationScript || this.getDefaultMigrationScript(currentVersion, targetVersion),
			appliedAt: new Date(),
			success: false,
			errors: []
		}

		try {
			// Apply migration
			const migratedSession = await this.applyMigration(session, migration)
			
			// Update version
			migratedSession.version = targetVersion
			migratedSession.updatedAt = new Date()

			// Persist migrated session
			await this.planningManager.persistSession?.(migratedSession)

			migration.success = true

			// Add to history
			const history = await this.getOrCreateHistory(sessionId)
			history.migrations.push(migration)
			history.metadata.totalMigrations++

			await this.persistHistory(history)

			this.eventManager.emitLifecycleEvent('planning:state_migrated', {
				sessionId,
				migrationId: migration.id,
				fromVersion: currentVersion,
				toVersion: targetVersion,
				success: true
			}, 'planning_persistence')

		} catch (error) {
			migration.success = false
			migration.errors.push(error.message)

			this.eventManager.emitLifecycleEvent('planning:migration_failed', {
				sessionId,
				migrationId: migration.id,
				fromVersion: currentVersion,
				toVersion: targetVersion,
				error: error.message
			}, 'planning_persistence')

			throw error
		}

		return migration
	}

	/**
	 * Validate planning state integrity
	 */
	public async validateState(sessionId: string): Promise<StateValidationResult> {
		const session = await this.planningManager.getSession(sessionId)
		if (!session) {
			throw new Error(`Planning session ${sessionId} not found`)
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
		const structureErrors = this.validateStructure(session)
		result.errors.push(...structureErrors)

		// Validate references
		const referenceErrors = this.validateReferences(session)
		result.errors.push(...referenceErrors)

		// Validate data consistency
		const consistencyErrors = this.validateDataConsistency(session)
		result.errors.push(...consistencyErrors)

		// Check for warnings
		const warnings = this.checkForWarnings(session)
		result.warnings.push(...warnings)

		// Generate suggestions
		result.suggestions = this.generateSuggestions(session, result.errors, result.warnings)

		// Update integrity status
		result.integrity.structureValid = structureErrors.length === 0
		result.integrity.referencesValid = referenceErrors.length === 0
		result.integrity.dataConsistent = consistencyErrors.length === 0
		result.valid = result.errors.filter(e => e.severity === 'error').length === 0

		return result
	}

	/**
	 * Get planning state history
	 */
	public async getHistory(sessionId: string): Promise<PlanningStateHistory | undefined> {
		if (this.histories.has(sessionId)) {
			return this.histories.get(sessionId)
		}

		return await this.loadHistory(sessionId)
	}

	/**
	 * Clean up old checkpoints and backups
	 */
	public async cleanup(sessionId: string): Promise<void> {
		const history = await this.getHistory(sessionId)
		if (!history) {
			return
		}

		const policy = this.retentionPolicies.get(sessionId) || this.getDefaultRetentionPolicy()
		const cutoffDate = new Date(Date.now() - policy.maxAge * 24 * 60 * 60 * 1000)

		// Clean up old checkpoints
		const checkpointsToRemove = history.checkpoints.filter(c => 
			c.createdAt < cutoffDate || 
			history.checkpoints.indexOf(c) >= policy.maxCount
		)

		for (const checkpoint of checkpointsToRemove) {
			await this.removeCheckpoint(checkpoint)
			const index = history.checkpoints.indexOf(checkpoint)
			if (index > -1) {
				history.checkpoints.splice(index, 1)
				history.metadata.totalCheckpoints--
				history.metadata.storageUsed -= checkpoint.metadata.size
			}
		}

		// Clean up old backups
		const backupsToRemove = history.backups.filter(b => 
			b.createdAt < cutoffDate ||
			history.backups.indexOf(b) >= policy.maxCount
		)

		for (const backup of backupsToRemove) {
			await this.removeBackup(backup)
			const index = history.backups.indexOf(backup)
			if (index > -1) {
				history.backups.splice(index, 1)
				history.metadata.totalBackups--
				history.metadata.storageUsed -= backup.size
			}
		}

		await this.persistHistory(history)

		this.eventManager.emitLifecycleEvent('planning:cleanup_completed', {
			sessionId,
			checkpointsRemoved: checkpointsToRemove.length,
			backupsRemoved: backupsToRemove.length
		}, 'planning_persistence')
	}

	/**
	 * Get storage statistics
	 */
	public async getStorageStats(sessionId?: string): Promise<{
		totalSessions: number
		totalCheckpoints: number
		totalBackups: number
		totalStorage: number
		sessionStats?: HistoryMetadata
	}> {
		if (sessionId) {
			const history = await this.getHistory(sessionId)
			return {
				totalSessions: 1,
				totalCheckpoints: history?.metadata.totalCheckpoints || 0,
				totalBackups: history?.metadata.totalBackups || 0,
				totalStorage: history?.metadata.storageUsed || 0,
				sessionStats: history?.metadata
			}
		}

		// Get stats for all sessions
		const planningDir = path.join(this.workspaceRoot, '.kiro', 'planning')
		let totalSessions = 0
		let totalCheckpoints = 0
		let totalBackups = 0
		let totalStorage = 0

		try {
			const files = await fs.readdir(planningDir)
			const sessionFiles = files.filter(f => f.endsWith('.json') && !f.includes('history'))
			
			totalSessions = sessionFiles.length

			for (const file of sessionFiles) {
				const sessionId = path.basename(file, '.json')
				const history = await this.getHistory(sessionId)
				if (history) {
					totalCheckpoints += history.metadata.totalCheckpoints
					totalBackups += history.metadata.totalBackups
					totalStorage += history.metadata.storageUsed
				}
			}
		} catch (error) {
			console.warn('Failed to calculate storage stats:', error)
		}

		return {
			totalSessions,
			totalCheckpoints,
			totalBackups,
			totalStorage
		}
	}

	private async getOrCreateHistory(sessionId: string): Promise<PlanningStateHistory> {
		let history = await this.getHistory(sessionId)
		
		if (!history) {
			history = {
				sessionId,
				checkpoints: [],
				migrations: [],
				backups: [],
				metadata: {
					totalCheckpoints: 0,
					totalMigrations: 0,
					totalBackups: 0,
					oldestCheckpoint: new Date(),
					newestCheckpoint: new Date(),
					storageUsed: 0
				}
			}
			this.histories.set(sessionId, history)
		}

		return history
	}

	private async persistCheckpoint(checkpoint: PlanningCheckpoint): Promise<void> {
		const checkpointPath = path.join(
			this.workspaceRoot,
			'.kiro',
			'planning',
			'checkpoints',
			`${checkpoint.id}.json`
		)

		await this.ensureDirectoryExists(path.dirname(checkpointPath))
		await fs.writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2), 'utf-8')
	}

	private async persistHistory(history: PlanningStateHistory): Promise<void> {
		const historyPath = path.join(
			this.workspaceRoot,
			'.kiro',
			'planning',
			'history',
			`${history.sessionId}.json`
		)

		await this.ensureDirectoryExists(path.dirname(historyPath))
		await fs.writeFile(historyPath, JSON.stringify(history, null, 2), 'utf-8')
		
		this.histories.set(history.sessionId, history)
	}

	private async loadHistory(sessionId: string): Promise<PlanningStateHistory | undefined> {
		try {
			const historyPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'planning',
				'history',
				`${sessionId}.json`
			)

			if (!(await fileExistsAtPath(historyPath))) {
				return undefined
			}

			const content = await fs.readFile(historyPath, 'utf-8')
			const history = JSON.parse(content) as PlanningStateHistory

			// Convert date strings back to Date objects
			history.checkpoints.forEach(checkpoint => {
				checkpoint.createdAt = new Date(checkpoint.createdAt)
			})
			history.migrations.forEach(migration => {
				migration.appliedAt = new Date(migration.appliedAt)
			})
			history.backups.forEach(backup => {
				backup.createdAt = new Date(backup.createdAt)
			})
			history.metadata.oldestCheckpoint = new Date(history.metadata.oldestCheckpoint)
			history.metadata.newestCheckpoint = new Date(history.metadata.newestCheckpoint)

			this.histories.set(sessionId, history)
			return history
		} catch (error) {
			console.error(`Failed to load planning history for ${sessionId}:`, error)
			return undefined
		}
	}

	private async validateCheckpoint(checkpoint: PlanningCheckpoint): Promise<StateValidationResult> {
		// Validate checksum
		const stateString = JSON.stringify(checkpoint.state)
		const calculatedHash = await this.calculateHash(stateString)
		
		const result: StateValidationResult = {
			valid: true,
			errors: [],
			warnings: [],
			suggestions: [],
			integrity: {
				checksumValid: calculatedHash === checkpoint.metadata.hash,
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
				message: 'Checkpoint checksum validation failed - data may be corrupted',
				severity: 'error'
			})
		}

		// Validate state structure
		const structureErrors = this.validateStructure(checkpoint.state)
		result.errors.push(...structureErrors)
		result.integrity.structureValid = structureErrors.length === 0

		result.valid = result.errors.filter(e => e.severity === 'error').length === 0

		return result
	}

	private validateStructure(session: PlanningSession): ValidationError[] {
		const errors: ValidationError[] = []

		// Required fields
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

		// Validate iterations
		session.iterations.forEach((iteration, index) => {
			if (!iteration.id) {
				errors.push({
					type: 'structure',
					field: `iterations[${index}].id`,
					message: 'Iteration ID is required',
					severity: 'error'
				})
			}

			if (!iteration.startTime) {
				errors.push({
					type: 'structure',
					field: `iterations[${index}].startTime`,
					message: 'Iteration start time is required',
					severity: 'error'
				})
			}
		})

		return errors
	}

	private validateReferences(session: PlanningSession): ValidationError[] {
		const errors: ValidationError[] = []

		// Validate specification references
		session.specifications.forEach((spec, index) => {
			spec.sections.forEach((section, sectionIndex) => {
				section.requirements.forEach((reqId, reqIndex) => {
					// This would need to check against actual requirements
					// For now, just validate format
					if (!reqId || typeof reqId !== 'string') {
						errors.push({
							type: 'reference',
							field: `specifications[${index}].sections[${sectionIndex}].requirements[${reqIndex}]`,
							message: 'Invalid requirement reference',
							severity: 'warning'
						})
					}
				})
			})
		})

		return errors
	}

	private validateDataConsistency(session: PlanningSession): ValidationError[] {
		const errors: ValidationError[] = []

		// Check version consistency
		if (session.version < 1) {
			errors.push({
				type: 'data',
				field: 'version',
				message: 'Session version must be >= 1',
				severity: 'error'
			})
		}

		// Check date consistency
		if (session.updatedAt < session.createdAt) {
			errors.push({
				type: 'data',
				field: 'updatedAt',
				message: 'Updated date cannot be before created date',
				severity: 'error'
			})
		}

		return errors
	}

	private checkForWarnings(session: PlanningSession): ValidationWarning[] {
		const warnings: ValidationWarning[] = []

		// Check for empty descriptions
		if (!session.description.trim()) {
			warnings.push({
				type: 'performance',
				field: 'description',
				message: 'Session description is empty',
				recommendation: 'Add a meaningful description to improve documentation'
			})
		}

		// Check for old sessions
		const daysSinceUpdate = (Date.now() - session.updatedAt.getTime()) / (1000 * 60 * 60 * 24)
		if (daysSinceUpdate > 30) {
			warnings.push({
				type: 'performance',
				field: 'updatedAt',
				message: `Session hasn't been updated in ${Math.floor(daysSinceUpdate)} days`,
				recommendation: 'Consider archiving or updating this session'
			})
		}

		return warnings
	}

	private generateSuggestions(
		session: PlanningSession,
		errors: ValidationError[],
		warnings: ValidationWarning[]
	): string[] {
		const suggestions: string[] = []

		if (errors.length > 0) {
			suggestions.push(`Fix ${errors.length} validation error(s) to ensure data integrity`)
		}

		if (warnings.length > 0) {
			suggestions.push(`Address ${warnings.length} warning(s) to improve session quality`)
		}

		if (session.iterations.length === 0) {
			suggestions.push('Start your first planning iteration to begin the design process')
		}

		if (session.specifications.length === 0) {
			suggestions.push('Create technical specifications to document your design decisions')
		}

		return suggestions
	}

	private async applyMigration(session: PlanningSession, migration: StateMigration): Promise<PlanningSession> {
		// This is a simplified migration system
		// In a real implementation, you'd have specific migration scripts for each version
		const migratedSession = JSON.parse(JSON.stringify(session))

		// Apply version-specific migrations
		if (migration.fromVersion === 1 && migration.toVersion === 2) {
			// Example migration: add new fields introduced in v2
			if (!migratedSession.metadata.timeline) {
				migratedSession.metadata.timeline = {
					estimatedDuration: 0,
					milestones: [],
					dependencies: []
				}
			}
		}

		return migratedSession
	}

	private getDefaultMigrationScript(fromVersion: number, toVersion: number): string {
		return `
// Migration from version ${fromVersion} to ${toVersion}
function migrate(session) {
	// Add migration logic here
	return session;
}
		`.trim()
	}

	private async applyRetentionPolicy(sessionId: string): Promise<void> {
		const policy = this.retentionPolicies.get(sessionId) || this.getDefaultRetentionPolicy()
		await this.cleanup(sessionId)
	}

	private async removeCheckpoint(checkpoint: PlanningCheckpoint): Promise<void> {
		try {
			const checkpointPath = path.join(
				this.workspaceRoot,
				'.kiro',
				'planning',
				'checkpoints',
				`${checkpoint.id}.json`
			)
			await fs.unlink(checkpointPath)
		} catch (error) {
			console.warn(`Failed to remove checkpoint ${checkpoint.id}:`, error)
		}
	}

	private async removeBackup(backup: StateBackup): Promise<void> {
		try {
			await fs.unlink(backup.filePath)
		} catch (error) {
			console.warn(`Failed to remove backup ${backup.id}:`, error)
		}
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

	private initializeDefaultPolicies(): void {
		// Set default retention policies
		this.retentionPolicies.set('default', this.getDefaultRetentionPolicy())
	}

	private getDefaultRetentionPolicy(): RetentionPolicy {
		return {
			maxAge: 90, // 90 days
			maxCount: 50, // Keep max 50 checkpoints
			compressionEnabled: true,
			archiveAfter: 30 // Archive after 30 days
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
		}
	}

	private generateCheckpointId(): string {
		return `chkpt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateBackupId(): string {
		return `backup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateMigrationId(): string {
		return `migr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}