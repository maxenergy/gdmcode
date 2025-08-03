#!/usr/bin/env node

/**
 * Integration Test Runner
 * 
 * This script runs the complete integration test suite for the Agent Lifecycle System.
 * It provides comprehensive testing of multi-mode workflows, performance, and compatibility.
 */

import { execSync } from 'child_process'
import * as path from 'path'
import * as fs from 'fs'

interface TestSuite {
	name: string
	file: string
	description: string
	timeout: number
	critical: boolean
}

const TEST_SUITES: TestSuite[] = [
	{
		name: 'Workflow Lifecycle',
		file: 'WorkflowLifecycleIntegration.test.ts',
		description: 'Complete workflow execution scenarios and state consistency',
		timeout: 60000,
		critical: true
	},
	{
		name: 'Mode Coordination',
		file: 'ModeCoordinationIntegration.test.ts',
		description: 'Multi-mode workflow coordination and context management',
		timeout: 45000,
		critical: true
	},
	{
		name: 'Error Recovery',
		file: 'ErrorRecoveryIntegration.test.ts',
		description: 'Automatic recovery workflows and error handling integration',
		timeout: 45000,
		critical: true
	},
	{
		name: 'End-to-End Workflows',
		file: 'EndToEndWorkflowIntegration.test.ts',
		description: 'Complete feature development workflows and complex scenarios',
		timeout: 90000,
		critical: true
	},
	{
		name: 'Performance & Scalability',
		file: 'PerformanceScalabilityIntegration.test.ts',
		description: 'High-volume operations and system stress testing',
		timeout: 120000,
		critical: false
	},
	{
		name: 'Compatibility',
		file: 'CompatibilityIntegration.test.ts',
		description: 'Integration with existing kilocode systems and backward compatibility',
		timeout: 60000,
		critical: true
	}
]

interface TestResult {
	suite: string
	passed: boolean
	duration: number
	error?: string
	coverage?: {
		lines: number
		functions: number
		branches: number
		statements: number
	}
}

class IntegrationTestRunner {
	private results: TestResult[] = []
	private startTime: number = 0
	private verbose: boolean = false

	constructor(verbose: boolean = false) {
		this.verbose = verbose
	}

	async runAllTests(): Promise<void> {
		console.log('🚀 Starting Agent Lifecycle System Integration Tests\n')
		this.startTime = Date.now()

		// Check prerequisites
		await this.checkPrerequisites()

		// Run test suites
		for (const suite of TEST_SUITES) {
			await this.runTestSuite(suite)
		}

		// Generate report
		this.generateReport()
	}

	async runCriticalTests(): Promise<void> {
		console.log('🎯 Running Critical Integration Tests Only\n')
		this.startTime = Date.now()

		await this.checkPrerequisites()

		const criticalSuites = TEST_SUITES.filter(suite => suite.critical)
		for (const suite of criticalSuites) {
			await this.runTestSuite(suite)
		}

		this.generateReport()
	}

	async runSpecificTest(suiteName: string): Promise<void> {
		console.log(`🔍 Running Specific Test Suite: ${suiteName}\n`)
		this.startTime = Date.now()

		await this.checkPrerequisites()

		const suite = TEST_SUITES.find(s => 
			s.name.toLowerCase().includes(suiteName.toLowerCase()) ||
			s.file.toLowerCase().includes(suiteName.toLowerCase())
		)

		if (!suite) {
			console.error(`❌ Test suite '${suiteName}' not found`)
			console.log('Available test suites:')
			TEST_SUITES.forEach(s => console.log(`  - ${s.name} (${s.file})`))
			process.exit(1)
		}

		await this.runTestSuite(suite)
		this.generateReport()
	}

	private async checkPrerequisites(): Promise<void> {
		console.log('🔍 Checking prerequisites...')

		// Check if vitest is available
		try {
			execSync('npx vitest --version', { stdio: 'pipe' })
		} catch (error) {
			console.error('❌ Vitest not found. Please install dependencies first.')
			process.exit(1)
		}

		// Check if integration test config exists
		const configPath = path.join(__dirname, 'vitest.config.integration.ts')
		if (!fs.existsSync(configPath)) {
			console.error('❌ Integration test configuration not found')
			process.exit(1)
		}

		// Check if test files exist
		const missingFiles = TEST_SUITES.filter(suite => 
			!fs.existsSync(path.join(__dirname, suite.file))
		)

		if (missingFiles.length > 0) {
			console.error('❌ Missing test files:')
			missingFiles.forEach(suite => console.error(`  - ${suite.file}`))
			process.exit(1)
		}

		console.log('✅ Prerequisites check passed\n')
	}

	private async runTestSuite(suite: TestSuite): Promise<void> {
		console.log(`📋 Running ${suite.name} Tests`)
		console.log(`   ${suite.description}`)
		console.log(`   Timeout: ${suite.timeout / 1000}s`)

		const startTime = Date.now()
		let result: TestResult

		try {
			// Run the specific test file
			const command = [
				'npx vitest run',
				`--config ${path.join(__dirname, 'vitest.config.integration.ts')}`,
				`--testTimeout ${suite.timeout}`,
				`--reporter=verbose`,
				suite.file
			].join(' ')

			if (this.verbose) {
				console.log(`   Command: ${command}`)
			}

			const output = execSync(command, {
				cwd: __dirname,
				stdio: 'pipe',
				encoding: 'utf8'
			})

			const duration = Date.now() - startTime

			// Parse coverage if available
			let coverage
			try {
				const coverageMatch = output.match(/Lines\s+:\s+([\d.]+)%.*Functions\s+:\s+([\d.]+)%.*Branches\s+:\s+([\d.]+)%.*Statements\s+:\s+([\d.]+)%/s)
				if (coverageMatch) {
					coverage = {
						lines: parseFloat(coverageMatch[1]),
						functions: parseFloat(coverageMatch[2]),
						branches: parseFloat(coverageMatch[3]),
						statements: parseFloat(coverageMatch[4])
					}
				}
			} catch (e) {
				// Coverage parsing failed, continue without it
			}

			result = {
				suite: suite.name,
				passed: true,
				duration,
				coverage
			}

			console.log(`✅ ${suite.name} - PASSED (${duration}ms)`)
			if (coverage) {
				console.log(`   Coverage: ${coverage.lines}% lines, ${coverage.functions}% functions`)
			}

		} catch (error: any) {
			const duration = Date.now() - startTime
			result = {
				suite: suite.name,
				passed: false,
				duration,
				error: error.message
			}

			console.log(`❌ ${suite.name} - FAILED (${duration}ms)`)
			if (this.verbose && error.stdout) {
				console.log('   Output:', error.stdout)
			}
			if (error.stderr) {
				console.log('   Error:', error.stderr)
			}
		}

		this.results.push(result)
		console.log() // Empty line for readability
	}

	private generateReport(): void {
		const totalDuration = Date.now() - this.startTime
		const passedTests = this.results.filter(r => r.passed)
		const failedTests = this.results.filter(r => !r.passed)
		const criticalFailures = failedTests.filter(r => 
			TEST_SUITES.find(s => s.name === r.suite)?.critical
		)

		console.log('📊 Integration Test Results')
		console.log('=' .repeat(50))
		console.log(`Total Duration: ${totalDuration}ms`)
		console.log(`Test Suites: ${this.results.length}`)
		console.log(`Passed: ${passedTests.length}`)
		console.log(`Failed: ${failedTests.length}`)
		console.log(`Critical Failures: ${criticalFailures.length}`)
		console.log()

		// Detailed results
		console.log('📋 Detailed Results:')
		this.results.forEach(result => {
			const status = result.passed ? '✅' : '❌'
			const critical = TEST_SUITES.find(s => s.name === result.suite)?.critical ? ' (CRITICAL)' : ''
			console.log(`${status} ${result.suite}${critical} - ${result.duration}ms`)
			
			if (result.coverage) {
				console.log(`   Coverage: ${result.coverage.lines}% lines, ${result.coverage.functions}% functions, ${result.coverage.branches}% branches`)
			}
			
			if (!result.passed && result.error) {
				console.log(`   Error: ${result.error.split('\n')[0]}`)
			}
		})

		// Coverage summary
		const coverageResults = this.results.filter(r => r.coverage)
		if (coverageResults.length > 0) {
			const avgCoverage = {
				lines: coverageResults.reduce((sum, r) => sum + r.coverage!.lines, 0) / coverageResults.length,
				functions: coverageResults.reduce((sum, r) => sum + r.coverage!.functions, 0) / coverageResults.length,
				branches: coverageResults.reduce((sum, r) => sum + r.coverage!.branches, 0) / coverageResults.length,
				statements: coverageResults.reduce((sum, r) => sum + r.coverage!.statements, 0) / coverageResults.length
			}

			console.log()
			console.log('📈 Average Coverage:')
			console.log(`Lines: ${avgCoverage.lines.toFixed(1)}%`)
			console.log(`Functions: ${avgCoverage.functions.toFixed(1)}%`)
			console.log(`Branches: ${avgCoverage.branches.toFixed(1)}%`)
			console.log(`Statements: ${avgCoverage.statements.toFixed(1)}%`)
		}

		// Performance insights
		console.log()
		console.log('⚡ Performance Insights:')
		const slowestTest = this.results.reduce((prev, current) => 
			prev.duration > current.duration ? prev : current
		)
		const fastestTest = this.results.reduce((prev, current) => 
			prev.duration < current.duration ? prev : current
		)
		console.log(`Slowest: ${slowestTest.suite} (${slowestTest.duration}ms)`)
		console.log(`Fastest: ${fastestTest.suite} (${fastestTest.duration}ms)`)

		// Final status
		console.log()
		if (criticalFailures.length > 0) {
			console.log('🚨 CRITICAL FAILURES DETECTED')
			console.log('The following critical test suites failed:')
			criticalFailures.forEach(failure => {
				console.log(`  - ${failure.suite}`)
			})
			process.exit(1)
		} else if (failedTests.length > 0) {
			console.log('⚠️  SOME TESTS FAILED')
			console.log('Non-critical test failures detected. System should still be functional.')
			process.exit(1)
		} else {
			console.log('🎉 ALL TESTS PASSED')
			console.log('Integration test suite completed successfully!')
			process.exit(0)
		}
	}
}

// CLI Interface
async function main() {
	const args = process.argv.slice(2)
	const verbose = args.includes('--verbose') || args.includes('-v')
	const runner = new IntegrationTestRunner(verbose)

	if (args.includes('--help') || args.includes('-h')) {
		console.log('Integration Test Runner for Agent Lifecycle System')
		console.log()
		console.log('Usage:')
		console.log('  npm run test:integration              # Run all tests')
		console.log('  npm run test:integration:critical     # Run critical tests only')
		console.log('  npm run test:integration -- <suite>   # Run specific test suite')
		console.log('  npm run test:integration -- --verbose # Verbose output')
		console.log()
		console.log('Available test suites:')
		TEST_SUITES.forEach(suite => {
			const critical = suite.critical ? ' (CRITICAL)' : ''
			console.log(`  - ${suite.name}${critical}`)
			console.log(`    ${suite.description}`)
		})
		return
	}

	if (args.includes('--critical')) {
		await runner.runCriticalTests()
	} else if (args.length > 0 && !args[0].startsWith('--')) {
		await runner.runSpecificTest(args[0])
	} else {
		await runner.runAllTests()
	}
}

if (require.main === module) {
	main().catch(error => {
		console.error('❌ Test runner failed:', error.message)
		process.exit(1)
	})
}

export { IntegrationTestRunner, TEST_SUITES }