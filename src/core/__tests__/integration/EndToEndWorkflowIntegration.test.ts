import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { TaskLifecycleTracker } from '../../lifecycle/TaskLifecycleTracker'
import { EventManager } from '../../lifecycle/EventManager'
import { ModeCoordinator } from '../../coordination/ModeCoordinator'
import { ErrorClassificationTracking } from '../../error/ErrorClassificationTracking'
import { AutomaticRecoveryMechanisms } from '../../error/AutomaticRecoveryMechanisms'
import { ErrorEscalationManualIntervention } from '../../error/ErrorEscalationManualIntervention'
import { WorkflowContextManager } from '../../lifecycle/WorkflowContextManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('End-to-End Workflow Integration', () => {
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	let modeCoordinator: ModeCoordinator
	let errorTracker: ErrorClassificationTracking
	let recoveryMechanisms: AutomaticRecoveryMechanisms
	let escalationSystem: ErrorEscalationManualIntervention
	let contextManager: WorkflowContextManager
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(async () => {
		vi.clearAllMocks()
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)
		mockFs.unlink.mockResolvedValue(undefined)

		// Initialize all components
		eventManager = EventManager.getInstance()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		contextManager = WorkflowContextManager.getInstance(testWorkspaceRoot)
		modeCoordinator = ModeCoordinator.getInstance(testWorkspaceRoot)
		errorTracker = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
		recoveryMechanisms = AutomaticRecoveryMechanisms.getInstance(testWorkspaceRoot)
		escalationSystem = ErrorEscalationManualIntervention.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset all singleton instances
		;(EventManager as any).instance = null
		;(ModeStateManager as any).instance = null
		;(TaskLifecycleTracker as any).instance = null
		;(WorkflowContextManager as any).instance = null
		;(ModeCoordinator as any).instance = null
		;(ErrorClassificationTracking as any).instance = null
		;(AutomaticRecoveryMechanisms as any).instance = null
		;(ErrorEscalationManualIntervention as any).instance = null
	})

	describe('Complete Feature Development Workflow', () => {
		it('should execute complete feature development from planning to deployment', async () => {
			const workflowEvents: any[] = []
			const workflowId = 'feature-development-e2e'

			// Set up comprehensive event tracking
			const eventTypes = [
				'workflow:started', 'mode:switch_requested', 'mode:switch_approved',
				'task:created', 'task:status_updated', 'task:phase_added', 'task:phase_completed',
				'error:tracked', 'recovery:attempted', 'escalation:triggered'
			]

			eventTypes.forEach(eventType => {
				eventManager.on(eventType, (data) => {
					workflowEvents.push({ type: eventType, data, timestamp: new Date() })
				})
			})

			// Phase 1: Workflow Planning (Orchestrator Mode)
			await contextManager.createWorkflowContext(workflowId, {
				name: 'User Authentication Feature',
				description: 'Complete user authentication system with login, registration, and password reset',
				metadata: {
					priority: 'high',
					estimatedDuration: 480, // 8 hours
					complexity: 'medium'
				}
			})

			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflowId, phase: 'planning' },
				startTime: new Date(),
				metadata: { priority: 'high' }
			})

			// Create high-level planning task
			const planningTask = await taskTracker.createTask({
				title: 'Plan authentication feature architecture',
				description: 'Define system architecture and implementation approach',
				mode: Mode.Architect,
				priority: 'high',
				estimatedDuration: 60
			})

			// Phase 2: Detailed Architecture (Architect Mode)
			const architectSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Architect,
				reason: 'Need detailed architectural planning for authentication system',
				priority: 'high',
				context: { workflowId, taskId: planningTask.id, phase: 'architecture' }
			})

			expect(architectSwitch.success).toBe(true)
			await modeCoordinator.approveModeSwitch(architectSwitch.switchId!)

			// Execute architectural planning
			await taskTracker.updateTaskStatus(planningTask.id, 'in_progress')
			
			await taskTracker.addTaskPhase(planningTask.id, {
				name: 'Requirements Analysis',
				description: 'Analyze authentication requirements',
				estimatedDuration: 20
			})

			await taskTracker.completeTaskPhase(planningTask.id, 'Requirements Analysis', {
				requirements: [
					'User registration with email verification',
					'Secure login with JWT tokens',
					'Password reset functionality',
					'Session management'
				],
				constraints: ['GDPR compliance', 'Security best practices']
			})

			await taskTracker.addTaskPhase(planningTask.id, {
				name: 'System Design',
				description: 'Design authentication system architecture',
				estimatedDuration: 40
			})

			await taskTracker.completeTaskPhase(planningTask.id, 'System Design', {
				components: [
					'AuthService', 'UserRepository', 'TokenManager', 
					'EmailService', 'ValidationService'
				],
				database: {
					tables: ['users', 'sessions', 'password_resets'],
					indexes: ['email_unique', 'session_token']
				},
				apis: [
					'POST /auth/register', 'POST /auth/login', 
					'POST /auth/logout', 'POST /auth/reset-password'
				]
			})

			await taskTracker.updateTaskStatus(planningTask.id, 'completed')

			// Store architectural decisions in workflow context
			await contextManager.setContextData(workflowId, 'architecture', {
				components: ['AuthService', 'UserRepository', 'TokenManager'],
				database: { tables: ['users', 'sessions', 'password_resets'] },
				apis: ['POST /auth/register', 'POST /auth/login', 'POST /auth/logout']
			})

			// Phase 3: Implementation (Code Mode)
			const implementationTask = await taskTracker.createTask({
				title: 'Implement authentication system',
				description: 'Code the authentication components based on architectural design',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 240,
				dependencies: [planningTask.id]
			})

			const codeSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Architect,
				toMode: Mode.Code,
				reason: 'Architecture complete, ready for implementation',
				priority: 'high',
				context: { 
					workflowId, 
					taskId: implementationTask.id,
					planningTaskId: planningTask.id,
					phase: 'implementation'
				}
			})

			await modeCoordinator.approveModeSwitch(codeSwitch.switchId!)
			await taskTracker.updateTaskStatus(implementationTask.id, 'in_progress')

			// Implementation phases
			const implementationPhases = [
				{
					name: 'Database Setup',
					description: 'Create database schema and migrations',
					estimatedDuration: 30,
					outputs: { migrations: ['001_create_users.sql', '002_create_sessions.sql'] }
				},
				{
					name: 'Core Services',
					description: 'Implement authentication services',
					estimatedDuration: 90,
					outputs: { 
						files: ['AuthService.ts', 'UserRepository.ts', 'TokenManager.ts'],
						tests: ['AuthService.test.ts', 'UserRepository.test.ts']
					}
				},
				{
					name: 'API Endpoints',
					description: 'Create REST API endpoints',
					estimatedDuration: 60,
					outputs: {
						endpoints: ['auth/register', 'auth/login', 'auth/logout'],
						middleware: ['authMiddleware.ts', 'validationMiddleware.ts']
					}
				},
				{
					name: 'Integration Testing',
					description: 'Write and run integration tests',
					estimatedDuration: 60,
					outputs: { tests: ['auth.integration.test.ts'], coverage: '95%' }
				}
			]

			for (const phase of implementationPhases) {
				await taskTracker.addTaskPhase(implementationTask.id, phase)
				
				// Simulate some implementation time
				await new Promise(resolve => setTimeout(resolve, 10))
				
				await taskTracker.completeTaskPhase(implementationTask.id, phase.name, phase.outputs)
			}

			// Phase 4: Error Simulation and Recovery
			// Simulate an error during implementation
			const implementationError = new Error('Database connection pool exhausted during testing')
			const trackedError = await errorTracker.trackError(implementationError, Mode.Code, 'database_service', {
				operation: 'integration_testing',
				phase: 'Integration Testing',
				task: implementationTask.id,
				workflowId
			})

			// Attempt automatic recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)
			expect(recoveryAttempt).toBeDefined()

			// If recovery fails, escalate and switch to debug mode
			if (recoveryAttempt?.status === 'failed') {
				await escalationSystem.evaluateEscalation(trackedError, [recoveryAttempt])

				const debugSwitch = await modeCoordinator.requestModeSwitch({
					fromMode: Mode.Code,
					toMode: Mode.Debug,
					reason: 'Database connection issue requires investigation',
					priority: 'urgent',
					context: { 
						workflowId,
						errorId: trackedError.id,
						taskId: implementationTask.id,
						phase: 'debugging'
					}
				})

				await modeCoordinator.approveModeSwitch(debugSwitch.switchId!)

				// Create debugging task
				const debugTask = await taskTracker.createTask({
					title: 'Debug database connection issue',
					description: 'Investigate and fix database connection pool exhaustion',
					mode: Mode.Debug,
					priority: 'urgent',
					estimatedDuration: 30
				})

				await taskTracker.updateTaskStatus(debugTask.id, 'in_progress')
				
				await taskTracker.addTaskPhase(debugTask.id, {
					name: 'Root Cause Analysis',
					description: 'Identify the cause of connection pool exhaustion',
					estimatedDuration: 15
				})

				await taskTracker.completeTaskPhase(debugTask.id, 'Root Cause Analysis', {
					rootCause: 'Connection pool size too small for concurrent tests',
					evidence: ['Connection pool logs', 'Test execution metrics'],
					solution: 'Increase pool size and add connection cleanup'
				})

				await taskTracker.addTaskPhase(debugTask.id, {
					name: 'Fix Implementation',
					description: 'Apply fix for connection pool issue',
					estimatedDuration: 15
				})

				await taskTracker.completeTaskPhase(debugTask.id, 'Fix Implementation', {
					changes: ['Updated pool configuration', 'Added connection cleanup'],
					files: ['database.config.ts', 'test-setup.ts'],
					verification: 'All tests now pass'
				})

				await taskTracker.updateTaskStatus(debugTask.id, 'completed')

				// Resolve the error
				await errorTracker.resolveError(trackedError.id, {
					type: 'fix',
					description: 'Increased database connection pool size and added proper cleanup',
					steps: [
						{
							id: 'config_update',
							description: 'Update database pool configuration',
							action: 'configure',
							parameters: { poolSize: 20, maxConnections: 50 },
							automated: false,
							order: 1
						},
						{
							id: 'cleanup_implementation',
							description: 'Add connection cleanup in tests',
							action: 'code',
							parameters: { files: ['test-setup.ts'] },
							automated: false,
							order: 2
						}
					],
					effectiveness: 100,
					timeToResolve: 1800,
					resolvedBy: 'debug_mode',
					verified: true
				})

				// Switch back to code mode to complete implementation
				const backToCodeSwitch = await modeCoordinator.requestModeSwitch({
					fromMode: Mode.Debug,
					toMode: Mode.Code,
					reason: 'Issue resolved, continuing implementation',
					priority: 'high',
					context: { 
						workflowId,
						taskId: implementationTask.id,
						phase: 'implementation_completion'
					}
				})

				await modeCoordinator.approveModeSwitch(backToCodeSwitch.switchId!)
			}

			// Complete implementation task
			await taskTracker.updateTaskStatus(implementationTask.id, 'completed')

			// Phase 5: Final Verification and Completion
			const verificationTask = await taskTracker.createTask({
				title: 'Final verification and documentation',
				description: 'Verify all requirements are met and document the implementation',
				mode: Mode.Orchestrator,
				priority: 'medium',
				estimatedDuration: 60,
				dependencies: [implementationTask.id]
			})

			const finalSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Code,
				toMode: Mode.Orchestrator,
				reason: 'Implementation complete, final verification needed',
				priority: 'medium',
				context: { 
					workflowId,
					taskId: verificationTask.id,
					phase: 'verification'
				}
			})

			await modeCoordinator.approveModeSwitch(finalSwitch.switchId!)
			await taskTracker.updateTaskStatus(verificationTask.id, 'in_progress')

			await taskTracker.addTaskPhase(verificationTask.id, {
				name: 'Requirements Verification',
				description: 'Verify all requirements have been implemented',
				estimatedDuration: 30
			})

			await taskTracker.completeTaskPhase(verificationTask.id, 'Requirements Verification', {
				verified: [
					'User registration with email verification',
					'Secure login with JWT tokens',
					'Password reset functionality',
					'Session management'
				],
				testResults: { passed: 45, failed: 0, coverage: '98%' }
			})

			await taskTracker.addTaskPhase(verificationTask.id, {
				name: 'Documentation',
				description: 'Create implementation documentation',
				estimatedDuration: 30
			})

			await taskTracker.completeTaskPhase(verificationTask.id, 'Documentation', {
				documents: [
					'API Documentation',
					'Database Schema Documentation',
					'Deployment Guide',
					'Security Considerations'
				]
			})

			await taskTracker.updateTaskStatus(verificationTask.id, 'completed')

			// Verify complete workflow execution
			const allTasks = [planningTask.id, implementationTask.id, verificationTask.id]
			const completedTasks = await Promise.all(
				allTasks.map(taskId => taskTracker.getTask(taskId))
			)

			completedTasks.forEach(task => {
				expect(task?.status).toBe('completed')
				expect(task?.lifecycle.phases.length).toBeGreaterThan(0)
				task?.lifecycle.phases.forEach(phase => {
					expect(phase.status).toBe('completed')
				})
			})

			// Verify workflow context was maintained
			const finalContext = await contextManager.getWorkflowContext(workflowId)
			expect(finalContext).toBeDefined()

			const architecture = await contextManager.getContextData(workflowId, 'architecture')
			expect(architecture?.components).toContain('AuthService')

			// Verify error was resolved
			const resolvedError = errorTracker.getError(trackedError.id)
			expect(resolvedError?.resolution).toBeDefined()
			expect(resolvedError?.resolution?.verified).toBe(true)

			// Verify comprehensive event tracking
			expect(workflowEvents.length).toBeGreaterThan(10)
			expect(workflowEvents.some(e => e.type === 'task:created')).toBe(true)
			expect(workflowEvents.some(e => e.type === 'mode:switch_requested')).toBe(true)
			expect(workflowEvents.some(e => e.type === 'error:tracked')).toBe(true)

			// Verify final system state
			const finalMode = await modeCoordinator.getActiveMode()
			expect(finalMode).toBe(Mode.Orchestrator)

			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalSwitchRequests).toBeGreaterThan(3)
			expect(metrics.totalMessages).toBeGreaterThan(0)

			const taskMetrics = await taskTracker.getTaskMetrics()
			expect(taskMetrics.completedTasks).toBe(3)
			expect(taskMetrics.averageDuration).toBeGreaterThan(0)
		})
	})

	describe('Complex Error Recovery Scenarios', () => {
		it('should handle cascading failures with multi-mode recovery', async () => {
			const workflowId = 'cascading-failure-recovery'
			
			// Set up complex workflow
			await contextManager.createWorkflowContext(workflowId, {
				name: 'Cascading Failure Recovery Test',
				description: 'Testing complex error recovery across multiple modes'
			})

			// Start with a critical system task
			const systemTask = await taskTracker.createTask({
				title: 'Critical system operation',
				mode: Mode.Code,
				priority: 'critical'
			})

			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { workflowId, taskId: systemTask.id },
				startTime: new Date(),
				metadata: {}
			})

			await taskTracker.updateTaskStatus(systemTask.id, 'in_progress')

			// Simulate primary failure
			const primaryError = new Error('Primary database server failure')
			const trackedPrimaryError = await errorTracker.trackError(primaryError, Mode.Code, 'database_primary', {
				operation: 'data_write',
				task: systemTask.id,
				severity: 'critical'
			})

			// Attempt recovery
			const primaryRecovery = await recoveryMechanisms.attemptRecovery(trackedPrimaryError)

			// Simulate secondary failure during recovery
			const secondaryError = new Error('Backup database connection failed')
			const trackedSecondaryError = await errorTracker.trackError(secondaryError, Mode.Code, 'database_backup', {
				operation: 'failover',
				relatedError: trackedPrimaryError.id,
				task: systemTask.id
			})

			const secondaryRecovery = await recoveryMechanisms.attemptRecovery(trackedSecondaryError)

			// If both fail, should escalate and coordinate multi-mode response
			if (primaryRecovery?.status === 'failed' && secondaryRecovery?.status === 'failed') {
				// Escalate both errors
				await escalationSystem.evaluateEscalation(trackedPrimaryError, [primaryRecovery])
				await escalationSystem.evaluateEscalation(trackedSecondaryError, [secondaryRecovery])

				// Should trigger mode switch to debug for investigation
				const debugSwitch = await modeCoordinator.requestModeSwitch({
					fromMode: Mode.Code,
					toMode: Mode.Debug,
					reason: 'Multiple database failures require immediate investigation',
					priority: 'critical',
					context: {
						workflowId,
						primaryErrorId: trackedPrimaryError.id,
						secondaryErrorId: trackedSecondaryError.id,
						taskId: systemTask.id
					}
				})

				expect(debugSwitch.success).toBe(true)
				await modeCoordinator.approveModeSwitch(debugSwitch.switchId!)

				// Create emergency debugging task
				const emergencyDebugTask = await taskTracker.createTask({
					title: 'Emergency database failure investigation',
					mode: Mode.Debug,
					priority: 'critical',
					estimatedDuration: 45
				})

				await taskTracker.updateTaskStatus(emergencyDebugTask.id, 'in_progress')

				// Verify coordinated response
				const interventionRequests = escalationSystem.getInterventionRequests({
					errorId: trackedPrimaryError.id
				})

				expect(interventionRequests.length).toBeGreaterThan(0)
				expect(interventionRequests[0].severity).toBe('critical')

				const debugMode = await modeCoordinator.getActiveMode()
				expect(debugMode).toBe(Mode.Debug)
			}
		})
	})
})