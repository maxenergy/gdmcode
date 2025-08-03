import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeCoordinator } from '../ModeCoordinator'
import { EventManager } from '../../lifecycle/EventManager'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes

// Mock dependencies
vi.mock('../../lifecycle/EventManager')
vi.mock('../../lifecycle/ModeStateManager')

const mockEventManager = vi.mocked(EventManager)
const mockModeStateManager = vi.mocked(ModeStateManager)

describe('ModeCoordinator', () => {
	let modeCoordinator: ModeCoordinator
	let mockEventManagerInstance: any
	let mockStateManagerInstance: any
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(() => {
		vi.clearAllMocks()
		
		mockEventManagerInstance = {
			emitLifecycleEvent: vi.fn(),
			on: vi.fn(),
			off: vi.fn()
		}
		mockEventManager.getInstance.mockReturnValue(mockEventManagerInstance)
		
		mockStateManagerInstance = {
			getModeState: vi.fn(),
			setModeState: vi.fn(),
			getAllModeStates: vi.fn(),
			resetModeState: vi.fn()
		}
		mockModeStateManager.getInstance.mockReturnValue(mockStateManagerInstance)
		
		modeCoordinator = ModeCoordinator.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset singleton instance
		;(ModeCoordinator as any).instance = null
	})

	describe('getInstance', () => {
		it('should return singleton instance', () => {
			const instance1 = ModeCoordinator.getInstance(testWorkspaceRoot)
			const instance2 = ModeCoordinator.getInstance(testWorkspaceRoot)
			expect(instance1).toBe(instance2)
		})
	})

	describe('sendMessage', () => {
		it('should send message between modes successfully', async () => {
			const message = {
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request' as const,
				payload: { task: 'implement feature' },
				correlationId: 'test-correlation'
			}

			await modeCoordinator.sendMessage(message)

			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'mode:message_sent',
				expect.objectContaining({
					messageId: expect.any(String),
					from: Mode.Orchestrator,
					to: Mode.Code,
					type: 'task_request'
				}),
				'mode_coordination'
			)
		})

		it('should generate unique message IDs', async () => {
			const message1 = {
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request' as const,
				payload: { task: 'task 1' }
			}

			const message2 = {
				from: Mode.Orchestrator,
				to: Mode.Debug,
				type: 'task_request' as const,
				payload: { task: 'task 2' }
			}

			await modeCoordinator.sendMessage(message1)
			await modeCoordinator.sendMessage(message2)

			const calls = mockEventManagerInstance.emitLifecycleEvent.mock.calls
			const messageId1 = calls[0][1].messageId
			const messageId2 = calls[1][1].messageId

			expect(messageId1).not.toBe(messageId2)
		})

		it('should add timestamp to messages', async () => {
			const message = {
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request' as const,
				payload: { task: 'test task' }
			}

			const beforeSend = Date.now()
			await modeCoordinator.sendMessage(message)
			const afterSend = Date.now()

			const emittedMessage = mockEventManagerInstance.emitLifecycleEvent.mock.calls[0][1]
			const messageTimestamp = new Date(emittedMessage.timestamp).getTime()

			expect(messageTimestamp).toBeGreaterThanOrEqual(beforeSend)
			expect(messageTimestamp).toBeLessThanOrEqual(afterSend)
		})
	})

	describe('subscribeToMessages', () => {
		it('should subscribe to messages for a specific mode', () => {
			const handler = vi.fn()

			modeCoordinator.subscribeToMessages(Mode.Code, handler)

			expect(mockEventManagerInstance.on).toHaveBeenCalledWith(
				'mode:message_sent',
				expect.any(Function)
			)
		})

		it('should call handler only for messages targeted to subscribed mode', () => {
			const codeHandler = vi.fn()
			const debugHandler = vi.fn()

			modeCoordinator.subscribeToMessages(Mode.Code, codeHandler)
			modeCoordinator.subscribeToMessages(Mode.Debug, debugHandler)

			// Simulate message event for Code mode
			const messageForCode = {
				messageId: 'msg-1',
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request',
				payload: { task: 'code task' },
				timestamp: new Date()
			}

			// Get the registered event handler and call it
			const registeredHandler = mockEventManagerInstance.on.mock.calls[0][1]
			registeredHandler(messageForCode)

			expect(codeHandler).toHaveBeenCalledWith(messageForCode)
			expect(debugHandler).not.toHaveBeenCalled()
		})

		it('should handle multiple handlers for the same mode', () => {
			const handler1 = vi.fn()
			const handler2 = vi.fn()

			modeCoordinator.subscribeToMessages(Mode.Code, handler1)
			modeCoordinator.subscribeToMessages(Mode.Code, handler2)

			// Simulate message event
			const message = {
				messageId: 'msg-1',
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request',
				payload: { task: 'test task' },
				timestamp: new Date()
			}

			// Both handlers should be registered
			expect(mockEventManagerInstance.on).toHaveBeenCalledTimes(2)
		})
	})

	describe('unsubscribeFromMessages', () => {
		it('should unsubscribe handler from messages', () => {
			const handler = vi.fn()

			modeCoordinator.subscribeToMessages(Mode.Code, handler)
			modeCoordinator.unsubscribeFromMessages(Mode.Code, handler)

			expect(mockEventManagerInstance.off).toHaveBeenCalled()
		})

		it('should handle unsubscribing non-existent handler gracefully', () => {
			const handler = vi.fn()

			// Should not throw
			expect(() => {
				modeCoordinator.unsubscribeFromMessages(Mode.Code, handler)
			}).not.toThrow()
		})
	})

	describe('requestModeSwitch', () => {
		it('should request mode switch successfully', async () => {
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Need to investigate bug',
				priority: 'high' as const,
				context: { bugId: 'bug-123' }
			}

			mockStateManagerInstance.getModeState.mockResolvedValue({
				mode: Mode.Code,
				state: 'running',
				context: {},
				startTime: new Date(),
				metadata: {}
			})

			const result = await modeCoordinator.requestModeSwitch(switchRequest)

			expect(result.success).toBe(true)
			expect(result.switchId).toBeDefined()
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'mode:switch_requested',
				expect.objectContaining({
					switchId: result.switchId,
					fromMode: Mode.Code,
					toMode: Mode.Debug,
					reason: 'Need to investigate bug'
				}),
				'mode_coordination'
			)
		})

		it('should reject switch request if source mode is not active', async () => {
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			mockStateManagerInstance.getModeState.mockResolvedValue(null)

			const result = await modeCoordinator.requestModeSwitch(switchRequest)

			expect(result.success).toBe(false)
			expect(result.error).toContain('not currently active')
		})

		it('should reject switch request if target mode is already active', async () => {
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			mockStateManagerInstance.getModeState
				.mockResolvedValueOnce({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValueOnce({
					mode: Mode.Debug,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})

			const result = await modeCoordinator.requestModeSwitch(switchRequest)

			expect(result.success).toBe(false)
			expect(result.error).toContain('already active')
		})

		it('should handle same mode switch request', async () => {
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Code,
				reason: 'Refresh mode',
				priority: 'low' as const
			}

			const result = await modeCoordinator.requestModeSwitch(switchRequest)

			expect(result.success).toBe(false)
			expect(result.error).toContain('same mode')
		})
	})

	describe('approveModeSwitch', () => {
		it('should approve pending mode switch', async () => {
			// First create a switch request
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			mockStateManagerInstance.getModeState
				.mockResolvedValueOnce({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValueOnce(null) // Target mode not active

			const switchResult = await modeCoordinator.requestModeSwitch(switchRequest)
			
			// Now approve the switch
			const approvalResult = await modeCoordinator.approveModeSwitch(switchResult.switchId!)

			expect(approvalResult.success).toBe(true)
			expect(mockStateManagerInstance.setModeState).toHaveBeenCalledWith(
				Mode.Debug,
				expect.objectContaining({
					mode: Mode.Debug,
					state: 'running'
				})
			)
			expect(mockStateManagerInstance.resetModeState).toHaveBeenCalledWith(Mode.Code)
		})

		it('should reject approval of non-existent switch', async () => {
			const result = await modeCoordinator.approveModeSwitch('non-existent-id')

			expect(result.success).toBe(false)
			expect(result.error).toContain('not found')
		})

		it('should reject approval of already processed switch', async () => {
			// Create and approve a switch
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			mockStateManagerInstance.getModeState
				.mockResolvedValue({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValue(null)

			const switchResult = await modeCoordinator.requestModeSwitch(switchRequest)
			await modeCoordinator.approveModeSwitch(switchResult.switchId!)

			// Try to approve again
			const secondApproval = await modeCoordinator.approveModeSwitch(switchResult.switchId!)

			expect(secondApproval.success).toBe(false)
			expect(secondApproval.error).toContain('already processed')
		})
	})

	describe('rejectModeSwitch', () => {
		it('should reject pending mode switch', async () => {
			// Create a switch request
			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			mockStateManagerInstance.getModeState
				.mockResolvedValueOnce({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValueOnce(null)

			const switchResult = await modeCoordinator.requestModeSwitch(switchRequest)
			
			// Reject the switch
			const rejectionResult = await modeCoordinator.rejectModeSwitch(
				switchResult.switchId!,
				'Not appropriate at this time'
			)

			expect(rejectionResult.success).toBe(true)
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'mode:switch_rejected',
				expect.objectContaining({
					switchId: switchResult.switchId,
					reason: 'Not appropriate at this time'
				}),
				'mode_coordination'
			)
		})
	})

	describe('getActiveMode', () => {
		it('should return currently active mode', async () => {
			mockStateManagerInstance.getAllModeStates.mockResolvedValue([
				{
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				},
				{
					mode: Mode.Debug,
					state: 'idle',
					context: {},
					startTime: new Date(),
					metadata: {}
				}
			])

			const activeMode = await modeCoordinator.getActiveMode()

			expect(activeMode).toBe(Mode.Code)
		})

		it('should return null when no mode is active', async () => {
			mockStateManagerInstance.getAllModeStates.mockResolvedValue([
				{
					mode: Mode.Code,
					state: 'idle',
					context: {},
					startTime: new Date(),
					metadata: {}
				},
				{
					mode: Mode.Debug,
					state: 'idle',
					context: {},
					startTime: new Date(),
					metadata: {}
				}
			])

			const activeMode = await modeCoordinator.getActiveMode()

			expect(activeMode).toBeNull()
		})
	})

	describe('getCoordinationMetrics', () => {
		it('should return coordination metrics', async () => {
			// Send some messages to generate metrics
			await modeCoordinator.sendMessage({
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request',
				payload: { task: 'task 1' }
			})

			await modeCoordinator.sendMessage({
				from: Mode.Code,
				to: Mode.Debug,
				type: 'task_response',
				payload: { result: 'completed' }
			})

			const metrics = modeCoordinator.getCoordinationMetrics()

			expect(metrics.totalMessages).toBe(2)
			expect(metrics.messagesByType['task_request']).toBe(1)
			expect(metrics.messagesByType['task_response']).toBe(1)
			expect(metrics.messagesByMode[Mode.Orchestrator]).toBe(1)
			expect(metrics.messagesByMode[Mode.Code]).toBe(1)
			expect(metrics.messagesByMode[Mode.Debug]).toBe(1)
		})

		it('should include switch request metrics', async () => {
			// Create a switch request
			mockStateManagerInstance.getModeState
				.mockResolvedValueOnce({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValueOnce(null)

			await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium'
			})

			const metrics = modeCoordinator.getCoordinationMetrics()

			expect(metrics.totalSwitchRequests).toBe(1)
			expect(metrics.pendingSwitchRequests).toBe(1)
		})
	})

	describe('error handling', () => {
		it('should handle state manager errors gracefully', async () => {
			mockStateManagerInstance.getModeState.mockRejectedValue(new Error('State error'))

			const switchRequest = {
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Test switch',
				priority: 'medium' as const
			}

			const result = await modeCoordinator.requestModeSwitch(switchRequest)

			expect(result.success).toBe(false)
			expect(result.error).toBeDefined()
		})

		it('should handle event manager errors gracefully', async () => {
			mockEventManagerInstance.emitLifecycleEvent.mockImplementation(() => {
				throw new Error('Event error')
			})

			const message = {
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request' as const,
				payload: { task: 'test task' }
			}

			// Should not throw
			await expect(modeCoordinator.sendMessage(message)).resolves.toBeUndefined()
		})
	})

	describe('concurrent operations', () => {
		it('should handle concurrent message sending', async () => {
			const messages = Array.from({ length: 10 }, (_, i) => ({
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request' as const,
				payload: { task: `task ${i}` }
			}))

			const promises = messages.map(msg => modeCoordinator.sendMessage(msg))
			await Promise.all(promises)

			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledTimes(10)
		})

		it('should handle concurrent switch requests', async () => {
			mockStateManagerInstance.getModeState
				.mockResolvedValue({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: new Date(),
					metadata: {}
				})
				.mockResolvedValue(null)

			const switchRequests = Array.from({ length: 5 }, (_, i) => ({
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: `Switch ${i}`,
				priority: 'medium' as const
			}))

			const promises = switchRequests.map(req => modeCoordinator.requestModeSwitch(req))
			const results = await Promise.all(promises)

			// All should succeed (though only one would actually be processed)
			results.forEach(result => {
				expect(result.switchId).toBeDefined()
			})
		})
	})
})