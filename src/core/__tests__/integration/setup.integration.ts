import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest'
import { vi } from 'vitest'

// Global test setup for integration tests
beforeAll(async () => {
	// Set up global test environment
	process.env.NODE_ENV = 'test'
	process.env.KIRO_TEST_MODE = 'integration'
	
	// Mock console methods to reduce noise in test output
	vi.spyOn(console, 'log').mockImplementation(() => {})
	vi.spyOn(console, 'warn').mockImplementation(() => {})
	vi.spyOn(console, 'error').mockImplementation(() => {})
	
	// Set up global test timeout
	vi.setConfig({ testTimeout: 30000 })
})

afterAll(async () => {
	// Clean up global test environment
	vi.restoreAllMocks()
	
	// Clear any remaining timers
	vi.clearAllTimers()
	vi.useRealTimers()
})

beforeEach(async () => {
	// Reset all mocks before each test
	vi.clearAllMocks()
	
	// Reset fake timers if they were used
	vi.useRealTimers()
	
	// Clear any module cache to ensure clean state
	vi.resetModules()
})

afterEach(async () => {
	// Clean up after each test
	vi.clearAllTimers()
	vi.restoreAllMocks()
	
	// Force garbage collection if available
	if (global.gc) {
		global.gc()
	}
})

// Global error handler for unhandled rejections in tests
process.on('unhandledRejection', (reason, promise) => {
	console.error('Unhandled Rejection at:', promise, 'reason:', reason)
	// Don't exit the process in tests, just log the error
})

// Global error handler for uncaught exceptions in tests
process.on('uncaughtException', (error) => {
	console.error('Uncaught Exception:', error)
	// Don't exit the process in tests, just log the error
})

// Increase the default timeout for integration tests
vi.setConfig({
	testTimeout: 30000,
	hookTimeout: 10000
})