import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
	test: {
		name: 'integration',
		environment: 'node',
		testTimeout: 30000, // 30 seconds for integration tests
		hookTimeout: 10000, // 10 seconds for setup/teardown
		globals: true,
		setupFiles: ['./setup.integration.ts'],
		include: [
			'**/*.integration.test.ts',
			'**/integration/**/*.test.ts',
			'**/*Integration.test.ts'
		],
		exclude: [
			'**/node_modules/**',
			'**/dist/**',
			'**/*.unit.test.ts'
		],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json', 'html'],
			reportsDirectory: './coverage/integration',
			include: [
				'src/core/**/*.ts'
			],
			exclude: [
				'**/__tests__/**',
				'**/*.test.ts',
				'**/*.spec.ts',
				'**/types.ts',
				'**/index.ts'
			],
			thresholds: {
				global: {
					branches: 70,
					functions: 70,
					lines: 70,
					statements: 70
				}
			}
		},
		pool: 'threads',
		poolOptions: {
			threads: {
				singleThread: false,
				maxThreads: 4,
				minThreads: 1
			}
		},
		logHeapUsage: true,
		sequence: {
			concurrent: true,
			shuffle: false
		}
	},
	resolve: {
		alias: {
			'@': path.resolve(__dirname, '../../../'),
			'@core': path.resolve(__dirname, '../../'),
			'@tests': path.resolve(__dirname, '../')
		}
	}
})