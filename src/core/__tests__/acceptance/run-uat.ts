#!/usr/bin/env node

/**
 * User Acceptance Test Runner
 * 
 * This script runs comprehensive user acceptance tests for the Agent Lifecycle System.
 * It executes real-world scenarios with different user personas and generates detailed reports.
 */

import { execSync } from 'child_process'
import * as path from 'path'
import * as fs from 'fs'
import { UATExecutor } from './UATExecutor'
import { UATReporter } from './UATReporter'
import { USER_PERSONAS, getAllPersonas, getPersonaById } from './personas'
import { getFeatureDevelopmentScenarios } from './scenarios/FeatureDevelopmentScenarios'
import { getBugResolutionScenarios } from './scenarios/BugResolutionScenarios'
import { UATConfiguration, WorkflowScenario, UserPersona, TestExecution } from './types'

interface UATRunOptions {
	scenarios?: string[]
	personas?: string[]
	mode?: 'automated' | 'interactive' | 'hybrid'
	parallel?: boolean
	collectMetrics?: boolean
	generateReport?: boolean
	outputDir?: string
	verbose?: boolean
}

class UATRunner {
	private executor: UATExecutor
	private reporter: UATReporter
	private configuration: UATConfiguration
	private outputDir: string

	constructor(options: UATRunOptions = {}) {
		this.outputDir = options.outputDir || './uat-results'
		this.configuration = this.createConfiguration(options)
		this.executor = new UATExecutor(this.configuration)
		this.reporter = new UATReporter()

		// Ensure output directory exists
		if (!fs.existsSync(this.outputDir)) {
			fs.mkdirSync(this.outputDir, { recursive: true })
		}

		// Set up event listeners
		this.setupEventListeners(options.verbose || false)
	}

	/**
	 * Run all UAT scenarios
	 */
	async runAll(): Promise<void> {
		console.log('🚀 Starting User Acceptance Testing Suite\n')
		
		const scenarios = this.getAllScenarios()
		const personas = this.getSelectedPersonas()

		console.log(`📋 Running ${scenarios.length} scenarios with ${personas.length} personas`)
		console.log(`📁 Results will be saved to: ${this.outputDir}\n`)

		const executions = await this.executor.executeBatch(scenarios, personas, {
			parallel: this.configuration.execution.parallelism > 1,
			maxConcurrency: this.configuration.execution.parallelism,
			collectMetrics: this.configuration.metrics.collectDetailed
		})

		await this.generateReports(executions, scenarios, personas)
		this.printSummary(executions)
	}

	/**
	 * Run specific scenarios
	 */
	async runScenarios(scenarioIds: string[]): Promise<void> {
		console.log(`🎯 Running specific scenarios: ${scenarioIds.join(', ')}\n`)

		const allScenarios = this.getAllScenarios()
		const scenarios = allScenarios.filter(s => scenarioIds.includes(s.id))
		const personas = this.getSelectedPersonas()

		if (scenarios.length === 0) {
			console.error('❌ No matching scenarios found')
			this.listAvailableScenarios()
			return
		}

		const executions = await this.executor.executeBatch(scenarios, personas, {
			parallel: this.configuration.execution.parallelism > 1,
			maxConcurrency: this.configuration.execution.parallelism,
			collectMetrics: this.configuration.metrics.collectDetailed
		})

		await this.generateReports(executions, scenarios, personas)
		this.printSummary(executions)
	}

	/**
	 * Run scenarios for specific personas
	 */
	async runForPersonas(personaIds: string[]): Promise<void> {
		console.log(`👥 Running scenarios for personas: ${personaIds.join(', ')}\n`)

		const scenarios = this.getAllScenarios()
		const allPersonas = getAllPersonas()
		const personas = allPersonas.filter(p => personaIds.includes(p.id))

		if (personas.length === 0) {
			console.error('❌ No matching personas found')
			this.listAvailablePersonas()
			return
		}

		const executions = await this.executor.executeBatch(scenarios, personas, {
			parallel: this.configuration.execution.parallelism > 1,
			maxConcurrency: this.configuration.execution.parallelism,
			collectMetrics: this.configuration.metrics.collectDetailed
		})

		await this.generateReports(executions, scenarios, personas)
		this.printSummary(executions)
	}

	/**
	 * Run interactive UAT session
	 */
	async runInteractive(): Promise<void> {
		console.log('🎮 Starting Interactive UAT Session\n')

		// Interactive scenario selection
		const scenarios = await this.selectScenariosInteractively()
		const personas = await this.selectPersonasInteractively()

		console.log('\n🏃 Starting interactive execution...\n')

		for (const scenario of scenarios) {
			for (const persona of personas) {
				console.log(`\n📋 Executing: ${scenario.name} (${persona.name})`)
				
				const execution = await this.executor.executeScenario(scenario, persona, {
					mode: 'interactive',
					collectMetrics: true
				})

				// Show immediate results
				this.printExecutionSummary(execution)
				
				// Ask for user feedback
				const userFeedback = await this.collectInteractiveFeedback()
				execution.feedback = { ...execution.feedback, ...userFeedback }
			}
		}

		const allExecutions = this.executor.getAllExecutions()
		await this.generateReports(allExecutions, scenarios, personas)
	}

	/**
	 * Generate benchmark report comparing with baseline
	 */
	async runBenchmark(): Promise<void> {
		console.log('📊 Running UAT Benchmark Analysis\n')

		const scenarios = this.getAllScenarios()
		const personas = this.getSelectedPersonas()

		// Run current tests
		const executions = await this.executor.executeBatch(scenarios, personas, {
			parallel: false, // Sequential for accurate benchmarking
			collectMetrics: true
		})

		// Load previous benchmark if exists
		const benchmarkPath = path.join(this.outputDir, 'benchmark-baseline.json')
		let previousReport
		if (fs.existsSync(benchmarkPath)) {
			previousReport = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8'))
		}

		// Generate comparative report
		const report = this.reporter.generateReport(executions, scenarios, personas, previousReport)
		
		// Save as new baseline
		fs.writeFileSync(benchmarkPath, JSON.stringify(report, null, 2))
		
		// Generate benchmark-specific report
		await this.generateBenchmarkReport(report, previousReport)
	}

	/**
	 * Helper methods
	 */
	private createConfiguration(options: UATRunOptions): UATConfiguration {
		return {
			scenarios: {
				enabled: options.scenarios || [],
				disabled: [],
				customizations: {}
			},
			personas: {
				active: options.personas || Object.keys(USER_PERSONAS),
				customPersonas: []
			},
			execution: {
				mode: options.mode || 'automated',
				timeout: 1800000, // 30 minutes
				retries: 1,
				parallelism: options.parallel ? 3 : 1
			},
			metrics: {
				collectDetailed: options.collectMetrics !== false,
				performanceBenchmarks: true,
				qualityAnalysis: true,
				userFeedback: true
			},
			reporting: {
				format: 'html',
				includeArtifacts: true,
				detailLevel: 'comprehensive'
			}
		}
	}

	private setupEventListeners(verbose: boolean): void {
		this.executor.on('execution:started', (execution) => {
			if (verbose) {
				console.log(`▶️  Started: ${execution.scenarioId} (${execution.personaId})`)
			}
		})

		this.executor.on('execution:completed', (execution) => {
			const status = execution.status === 'completed' ? '✅' : '❌'
			const duration = execution.endTime 
				? Math.round((execution.endTime.getTime() - execution.startTime.getTime()) / 1000)
				: 0
			console.log(`${status} ${execution.scenarioId} (${execution.personaId}) - ${duration}s`)
		})

		this.executor.on('execution:failed', (execution, error) => {
			console.log(`❌ ${execution.scenarioId} (${execution.personaId}) - FAILED: ${error.message}`)
		})

		if (verbose) {
			this.executor.on('step:started', (execution, step) => {
				console.log(`   🔄 ${step.name}`)
			})

			this.executor.on('step:completed', (execution, step) => {
				console.log(`   ✅ ${step.name}`)
			})
		}
	}

	private getAllScenarios(): WorkflowScenario[] {
		return [
			...getFeatureDevelopmentScenarios(),
			...getBugResolutionScenarios()
		]
	}

	private getSelectedPersonas(): UserPersona[] {
		if (this.configuration.personas.active.length === 0) {
			return getAllPersonas()
		}
		return this.configuration.personas.active
			.map(id => getPersonaById(id))
			.filter(Boolean) as UserPersona[]
	}

	private async generateReports(
		executions: TestExecution[],
		scenarios: WorkflowScenario[],
		personas: UserPersona[]
	): Promise<void> {
		console.log('\n📊 Generating reports...')

		const report = this.reporter.generateReport(executions, scenarios, personas)

		// Save JSON report
		const jsonPath = path.join(this.outputDir, `uat-report-${Date.now()}.json`)
		fs.writeFileSync(jsonPath, this.reporter.exportToJSON(report))

		// Save HTML report
		const htmlPath = path.join(this.outputDir, `uat-report-${Date.now()}.html`)
		fs.writeFileSync(htmlPath, this.reporter.exportToHTML(report))

		// Save execution details
		const executionsPath = path.join(this.outputDir, `executions-${Date.now()}.json`)
		fs.writeFileSync(executionsPath, JSON.stringify(executions, null, 2))

		console.log(`📄 Reports saved:`)
		console.log(`   JSON: ${jsonPath}`)
		console.log(`   HTML: ${htmlPath}`)
		console.log(`   Executions: ${executionsPath}`)
	}

	private async generateBenchmarkReport(report: any, previousReport?: any): Promise<void> {
		const benchmarkHtml = `
<!DOCTYPE html>
<html>
<head>
    <title>UAT Benchmark Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .comparison { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .trend-up { color: #28a745; }
        .trend-down { color: #dc3545; }
        .trend-stable { color: #6c757d; }
    </style>
</head>
<body>
    <h1>UAT Benchmark Report</h1>
    <div class="comparison">
        <div>
            <h2>Current Results</h2>
            <p>Success Rate: ${Math.round(report.summary.successRate * 100)}%</p>
            <p>User Satisfaction: ${report.summary.userSatisfaction}/10</p>
            <p>Avg Duration: ${Math.round(report.summary.averageDuration / 60000)}m</p>
        </div>
        <div>
            <h2>Trends</h2>
            ${previousReport ? `
                <p class="trend-${report.trends.satisfaction.trend}">
                    Satisfaction: ${report.trends.satisfaction.change > 0 ? '+' : ''}${report.trends.satisfaction.change}%
                </p>
                <p class="trend-${report.trends.performance.trend}">
                    Performance: ${report.trends.performance.change > 0 ? '+' : ''}${report.trends.performance.change}%
                </p>
            ` : '<p>No previous data for comparison</p>'}
        </div>
    </div>
    <h2>Recommendations</h2>
    ${report.recommendations.map(rec => `
        <div style="margin: 10px 0; padding: 10px; border: 1px solid #ddd;">
            <h4>${rec.title}</h4>
            <p>${rec.description}</p>
        </div>
    `).join('')}
</body>
</html>
        `

		const benchmarkPath = path.join(this.outputDir, `benchmark-${Date.now()}.html`)
		fs.writeFileSync(benchmarkPath, benchmarkHtml)
		console.log(`📊 Benchmark report: ${benchmarkPath}`)
	}

	private printSummary(executions: TestExecution[]): void {
		const successful = executions.filter(e => e.status === 'completed').length
		const failed = executions.filter(e => e.status === 'failed').length
		const cancelled = executions.filter(e => e.status === 'cancelled').length

		const avgSatisfaction = executions.reduce((sum, e) => 
			sum + e.feedback.satisfaction.overall, 0
		) / executions.length

		const avgDuration = executions.reduce((sum, e) => {
			const duration = e.endTime ? e.endTime.getTime() - e.startTime.getTime() : 0
			return sum + duration
		}, 0) / executions.length

		console.log('\n📊 UAT Summary')
		console.log('=' .repeat(50))
		console.log(`Total Executions: ${executions.length}`)
		console.log(`Successful: ${successful} (${Math.round(successful / executions.length * 100)}%)`)
		console.log(`Failed: ${failed} (${Math.round(failed / executions.length * 100)}%)`)
		console.log(`Cancelled: ${cancelled}`)
		console.log(`Average Satisfaction: ${avgSatisfaction.toFixed(1)}/10`)
		console.log(`Average Duration: ${Math.round(avgDuration / 60000)}m ${Math.round((avgDuration % 60000) / 1000)}s`)

		if (successful / executions.length >= 0.8 && avgSatisfaction >= 7) {
			console.log('\n🎉 UAT Results: EXCELLENT')
			console.log('The Agent Lifecycle System meets user acceptance criteria!')
		} else if (successful / executions.length >= 0.6 && avgSatisfaction >= 6) {
			console.log('\n✅ UAT Results: GOOD')
			console.log('The system performs well but has room for improvement.')
		} else {
			console.log('\n⚠️  UAT Results: NEEDS IMPROVEMENT')
			console.log('The system requires significant improvements before release.')
		}
	}

	private printExecutionSummary(execution: TestExecution): void {
		const duration = execution.endTime 
			? execution.endTime.getTime() - execution.startTime.getTime()
			: 0
		const passedValidations = execution.results.filter(r => r.passed).length
		const totalValidations = execution.results.length

		console.log(`   Status: ${execution.status}`)
		console.log(`   Duration: ${Math.round(duration / 1000)}s`)
		console.log(`   Validations: ${passedValidations}/${totalValidations} passed`)
		console.log(`   Satisfaction: ${execution.feedback.satisfaction.overall}/10`)
	}

	private listAvailableScenarios(): void {
		console.log('\nAvailable scenarios:')
		this.getAllScenarios().forEach(scenario => {
			console.log(`  - ${scenario.id}: ${scenario.name} (${scenario.category})`)
		})
	}

	private listAvailablePersonas(): void {
		console.log('\nAvailable personas:')
		getAllPersonas().forEach(persona => {
			console.log(`  - ${persona.id}: ${persona.name} (${persona.experience})`)
		})
	}

	// Interactive methods (simplified for demo)
	private async selectScenariosInteractively(): Promise<WorkflowScenario[]> {
		// In a real implementation, this would use readline or inquirer
		// For now, return a subset for demo
		return this.getAllScenarios().slice(0, 2)
	}

	private async selectPersonasInteractively(): Promise<UserPersona[]> {
		// In a real implementation, this would use readline or inquirer
		// For now, return a subset for demo
		return [getPersonaById('junior-developer'), getPersonaById('senior-developer')].filter(Boolean) as UserPersona[]
	}

	private async collectInteractiveFeedback(): Promise<Partial<any>> {
		// In a real implementation, this would collect actual user feedback
		// For now, return mock feedback
		return {
			satisfaction: { overall: 8 },
			openFeedback: { likes: ['Interactive experience'], suggestions: ['More guidance'] }
		}
	}
}

// CLI Interface
async function main() {
	const args = process.argv.slice(2)
	const runner = new UATRunner({
		verbose: args.includes('--verbose') || args.includes('-v'),
		parallel: args.includes('--parallel'),
		collectMetrics: !args.includes('--no-metrics'),
		generateReport: !args.includes('--no-report'),
		outputDir: args.find(arg => arg.startsWith('--output='))?.split('=')[1]
	})

	try {
		if (args.includes('--help') || args.includes('-h')) {
			console.log('User Acceptance Test Runner for Agent Lifecycle System')
			console.log()
			console.log('Usage:')
			console.log('  npm run test:uat                    # Run all UAT scenarios')
			console.log('  npm run test:uat -- --interactive   # Run interactive UAT session')
			console.log('  npm run test:uat -- --benchmark     # Run benchmark analysis')
			console.log('  npm run test:uat -- --scenarios=id1,id2  # Run specific scenarios')
			console.log('  npm run test:uat -- --personas=id1,id2   # Run for specific personas')
			console.log('  npm run test:uat -- --parallel      # Run tests in parallel')
			console.log('  npm run test:uat -- --verbose       # Verbose output')
			console.log()
			console.log('Available scenarios:')
			runner['getAllScenarios']().forEach(s => console.log(`  - ${s.id}: ${s.name}`))
			console.log()
			console.log('Available personas:')
			getAllPersonas().forEach(p => console.log(`  - ${p.id}: ${p.name}`))
			return
		}

		if (args.includes('--interactive')) {
			await runner.runInteractive()
		} else if (args.includes('--benchmark')) {
			await runner.runBenchmark()
		} else if (args.some(arg => arg.startsWith('--scenarios='))) {
			const scenarioIds = args.find(arg => arg.startsWith('--scenarios='))?.split('=')[1].split(',') || []
			await runner.runScenarios(scenarioIds)
		} else if (args.some(arg => arg.startsWith('--personas='))) {
			const personaIds = args.find(arg => arg.startsWith('--personas='))?.split('=')[1].split(',') || []
			await runner.runForPersonas(personaIds)
		} else {
			await runner.runAll()
		}

	} catch (error) {
		console.error('❌ UAT execution failed:', error.message)
		if (args.includes('--verbose')) {
			console.error(error.stack)
		}
		process.exit(1)
	}
}

if (require.main === module) {
	main()
}

export { UATRunner }