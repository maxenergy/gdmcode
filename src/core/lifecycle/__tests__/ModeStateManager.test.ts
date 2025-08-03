import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeStateManager } from '../ModeStateManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'
import * as path from 'path'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('ModeStateManager', () => {
	let stateManager: ModeStateManager
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(() => {
		vi.clearAllMocks()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		
		// Mock successful file operations by default
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
	})

	afterEach(() => {
		// Reset singleton instance
		;(ModeStateManager as any).instance = null
	})

	describe('getInstance', () => {
		it('should return singleton instance', () => {
			const instance1 = ModeStateManager.getInstance(testWorkspaceRoot)
			const instance2 = ModeStateManager.getInstance(testWorkspaceRoot)
			expect(instance1).toBe(instance2)
		})
	})

	describe('setModeState', () => {
		it('should set mode state successfully', async () => {
			const modeState = {
				mode: Mode.Code,
				state: 'running' as const,
				context: { task: 'test-task' },
				startTime: new Date(),
				metadata: { test: true }
			}

			await stateManager.setModeState(Mode.Code, modeState)

			expect(mockFs.writeFile).toHaveBeenCalledWith(
				expect.stringContaining('code.json'),
				expect.stringContaining('"state":"running"'),
				'utf-8'
			)
		})

		it('should handle file write errors gracefully', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Write failed'))

			const modeState = {
				mode: Mode.Code,
				state: 'running' as const,
				context: {},
				startTime: new Date(),
				metadata: {}
			}

			// Should not throw
			await expect(stateManager.setModeState(Mode.Code, modeState)).resolves.toBeUndefined()
		})

		it('should create directory if it does not exist', async () => {
			const modeState = {
				mode: Mode.Code,
				state: 'running' as const,
				context: {},
				startTime: new Date(),
				metadata: {}
			}

			await stateManager.setModeState(Mode.Code, modeState)

			expect(mockFs.mkdir).toHaveBeenCalledWith(
				expect.stringContaining('.kiro/state'),
				{ recursive: true }
			)
		})
	})

	describe('getModeState', () => {
		it('should return mode state when file exists', async () => {
			const expectedState = {
				mode: Mode.Code,
				state: 'running',
				context: { task: 'test-task' },
				startTime: '2023-01-01T00:00:00.000Z',
				metadata: { test: true }
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(expectedState))

			const result = await stateManager.getModeState(Mode.Code)

			expect(result).toEqual({
				...expectedState,
				startTime: new Date(expectedState.startTime)
			})
		})

		it('should return null when file does not exist', async () => {
			mockFs.readFile.mockRejectedValue(new Error('File not found'))

			const result = await stateManager.getModeState(Mode.Code)

			expect(result).toBeNull()
		})

		it('should return null when file contains invalid JSON', async () => {
			mockFs.readFile.mockResolvedValue('invalid json')

			const result = await stateManager.getModeState(Mode.Code)

			expect(result).toBeNull()
		})
	})

	describe('getAllModeStates', () => {
		it('should return all mode states', async () => {
			const codeState = {
				mode: Mode.Code,
				state: 'running',
				context: {},
				startTime: '2023-01-01T00:00:00.000Z',
				metadata: {}
			}

			const debugState = {
				mode: Mode.Debug,
				state: 'idle',
				context: {},
				startTime: '2023-01-01T00:00:00.000Z',
				metadata: {}
			}

			mockFs.readFile
				.mockResolvedValueOnce(JSON.stringify(codeState))
				.mockResolvedValueOnce(JSON.stringify(debugState))
				.mockRejectedValue(new Error('File not found')) // For other modes

			const result = await stateManager.getAllModeStates()

			expect(result).toHaveLength(2)
			expect(result.find(s => s.mode === Mode.Code)).toBeDefined()
			expect(result.find(s => s.mode === Mode.Debug)).toBeDefined()
		})

		it('should handle mixed success and failure when reading states', async () => {
			mockFs.readFile
				.mockResolvedValueOnce(JSON.stringify({
					mode: Mode.Code,
					state: 'running',
					context: {},
					startTime: '2023-01-01T00:00:00.000Z',
					metadata: {}
				}))
				.mockRejectedValue(new Error('File not found'))

			const result = await stateManager.getAllModeStates()

			expect(result).toHaveLength(1)
			expect(result[0].mode).toBe(Mode.Code)
		})
	})

	describe('resetModeState', () => {
		it('should reset mode state to idle', async () => {
			await stateManager.resetModeState(Mode.Code)

			expect(mockFs.writeFile).toHaveBeenCalledWith(
				expect.stringContaining('code.json'),
				expect.stringContaining('"state":"idle"'),
				'utf-8'
			)
		})

		it('should handle reset errors gracefully', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Write failed'))

			// Should not throw
			await expect(stateManager.resetModeState(Mode.Code)).resolves.toBeUndefined()
		})
	})

	describe('clearAllStates', () => {
		it('should reset all mode states', async () => {
			await stateManager.clearAllStates()

			// Should write idle state for all modes
			expect(mockFs.writeFile).toHaveBeenCalledTimes(Object.values(Mode).length)
		})
	})

	describe('getStateTransitions', () => {
		it('should return state transitions for a mode', async () => {
			const transitions = [
				{
					from: 'idle',
					to: 'running',
					timestamp: new Date(),
					trigger: 'start',
					metadata: {}
				}
			]

			mockFs.readFile.mockResolvedValue(JSON.stringify(transitions))

			const result = await stateManager.getStateTransitions(Mode.Code)

			expect(result).toHaveLength(1)
			expect(result[0].from).toBe('idle')
			expect(result[0].to).toBe('running')
		})

		it('should return empty array when no transitions exist', async () => {
			mockFs.readFile.mockRejectedValue(new Error('File not found'))

			const result = await stateManager.getStateTransitions(Mode.Code)

			expect(result).toEqual([])
		})
	})

	describe('addStateTransition', () => {
		it('should add state transition', async () => {
			mockFs.readFile.mockResolvedValue('[]') // Empty transitions initially

			const transition = {
				from: 'idle' as const,
				to: 'running' as const,
				trigger: 'start',
				metadata: { test: true }
			}

			await stateManager.addStateTransition(Mode.Code, transition)

			expect(mockFs.writeFile).toHaveBeenCalledWith(
				expect.stringContaining('transitions'),
				expect.stringContaining('"from":"idle"'),
				'utf-8'
			)
		})

		it('should append to existing transitions', async () => {
			const existingTransitions = [
				{
					from: 'idle',
					to: 'running',
					timestamp: '2023-01-01T00:00:00.000Z',
					trigger: 'start',
					metadata: {}
				}
			]

			mockFs.readFile.mockResolvedValue(JSON.stringify(existingTransitions))

			const newTransition = {
				from: 'running' as const,
				to: 'completed' as const,
				trigger: 'finish',
				metadata: {}
			}

			await stateManager.addStateTransition(Mode.Code, newTransition)

			const writeCall = mockFs.writeFile.mock.calls[0]
			const writtenData = JSON.parse(writeCall[1] as string)
			expect(writtenData).toHaveLength(2)
		})
	})

	describe('error handling', () => {
		it('should handle JSON parsing errors gracefully', async () => {
			mockFs.readFile.mockResolvedValue('invalid json')

			const result = await stateManager.getModeState(Mode.Code)
			expect(result).toBeNull()
		})

		it('should handle file system errors gracefully', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Permission denied'))

			const modeState = {
				mode: Mode.Code,
				state: 'running' as const,
				context: {},
				startTime: new Date(),
				metadata: {}
			}

			// Should not throw
			await expect(stateManager.setModeState(Mode.Code, modeState)).resolves.toBeUndefined()
		})
	})

	describe('concurrent access', () => {
		it('should handle concurrent state updates', async () => {
			const promises = Array.from({ length: 10 }, (_, i) => {
				const modeState = {
					mode: Mode.Code,
					state: 'running' as const,
					context: { iteration: i },
					startTime: new Date(),
					metadata: {}
				}
				return stateManager.setModeState(Mode.Code, modeState)
			})

			await Promise.all(promises)

			expect(mockFs.writeFile).toHaveBeenCalledTimes(10)
		})
	})
})