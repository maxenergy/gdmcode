/**
 * User Acceptance Test Reporter
 * Generates comprehensive reports from UAT execution results
 */

import {
	TestExecution,
	UATReport,
	ScenarioReport,
	PersonaReport,
	TrendAnalysis,
	Recommendation,
	Issue,
	WorkflowScenario,
	UserPersona
} from './types'

export class UATReporter {
	/**
	 * Generate comprehensive UAT report from execution results
	 */
	generateReport(
		executions: TestExecution[],
		scenarios: WorkflowScenario[],
		personas: UserPersona[],
		previousReport?: UATReport
	): UATReport {
		const reportId = `uat-report-${Date.now()}`
		const generatedAt = new Date()
		
		// Calculate report period
		const executionDates = executions.map(e => e.startTime)
		const period = {
			startDate: new Date(Math.min(...executionDates.map(d => d.getTime()))),
			endDate: new Date(Math.max(...executionDates.map(d => d.getTime())))
		}

		// Generate summary statistics
		const summary = this.generateSummary(executions)

		// Generate scenario reports
		const scenarioReports = this.generateScenarioReports(executions, scenarios)

		// Generate persona reports
		const personaReports = this.generatePersonaReports(executions, personas)

		// Generate trend analysis
		const trends = this.generateTrendAnalysis(executions, previousReport)

		// Generate recommendations
		const recommendations = this.generateRecommendations(executions, scenarios, personas)

		return {
			id: reportId,
			generatedAt,
			period,
			summary,
			scenarios: scenarioReports,
			personas: personaReports,
			trends,
			recommendations
		}
	}

	/**
	 * Generate executive summary
	 */
	private generateSummary(executions: TestExecution[]) {
		const totalExecutions = executions.length
		const successfulExecutions = executions.filter(e => e.status === 'completed').length
		const successRate = totalExecutions > 0 ? successfulExecutions / totalExecutions : 0

		const totalDuration = executions.reduce((sum, e) => {
			const duration = e.endTime 
				? e.endTime.getTime() - e.startTime.getTime()
				: 0
			return sum + duration
		}, 0)
		const averageDuration = totalExecutions > 0 ? totalDuration / totalExecutions : 0

		const averageSatisfaction = executions.reduce((sum, e) => 
			sum + e.feedback.satisfaction.overall, 0
		) / totalExecutions

		return {
			totalExecutions,
			successRate: Math.round(successRate * 100) / 100,
			averageDuration: Math.round(averageDuration),
			userSatisfaction: Math.round(averageSatisfaction * 10) / 10
		}
	}

	/**
	 * Generate scenario-specific reports
	 */
	private generateScenarioReports(
		executions: TestExecution[],
		scenarios: WorkflowScenario[]
	): ScenarioReport[] {
		return scenarios.map(scenario => {
			const scenarioExecutions = executions.filter(e => e.scenarioId === scenario.id)
			
			if (scenarioExecutions.length === 0) {
				return {
					scenarioId: scenario.id,
					executions: 0,
					successRate: 0,
					averageDuration: 0,
					metrics: this.getEmptyMetrics(),
					commonIssues: [],
					improvements: []
				}
			}

			const successfulExecutions = scenarioExecutions.filter(e => e.status === 'completed').length
			const successRate = successfulExecutions / scenarioExecutions.length

			const totalDuration = scenarioExecutions.reduce((sum, e) => {
				const duration = e.endTime 
					? e.endTime.getTime() - e.startTime.getTime()
					: 0
				return sum + duration
			}, 0)
			const averageDuration = totalDuration / scenarioExecutions.length

			// Aggregate metrics
			const metrics = this.aggregateMetrics(scenarioExecutions)

			// Identify common issues
			const commonIssues = this.identifyCommonIssues(scenarioExecutions, scenario)

			// Generate improvement suggestions
			const improvements = this.generateScenarioImprovements(scenarioExecutions, scenario)

			return {
				scenarioId: scenario.id,
				executions: scenarioExecutions.length,
				successRate: Math.round(successRate * 100) / 100,
				averageDuration: Math.round(averageDuration),
				metrics,
				commonIssues,
				improvements
			}
		})
	}

	/**
	 * Generate persona-specific reports
	 */
	private generatePersonaReports(
		executions: TestExecution[],
		personas: UserPersona[]
	): PersonaReport[] {
		return personas.map(persona => {
			const personaExecutions = executions.filter(e => e.personaId === persona.id)
			
			if (personaExecutions.length === 0) {
				return {
					personaId: persona.id,
					executions: 0,
					satisfaction: 0,
					preferredWorkflows: [],
					commonChallenges: [],
					suggestions: []
				}
			}

			const averageSatisfaction = personaExecutions.reduce((sum, e) => 
				sum + e.feedback.satisfaction.overall, 0
			) / personaExecutions.length

			// Identify preferred workflows (high satisfaction scenarios)
			const preferredWorkflows = this.identifyPreferredWorkflows(personaExecutions)

			// Identify common challenges
			const commonChallenges = this.identifyCommonChallenges(personaExecutions, persona)

			// Aggregate suggestions
			const suggestions = this.aggregateSuggestions(personaExecutions)

			return {
				personaId: persona.id,
				executions: personaExecutions.length,
				satisfaction: Math.round(averageSatisfaction * 10) / 10,
				preferredWorkflows,
				commonChallenges,
				suggestions
			}
		})
	}

	/**
	 * Generate trend analysis
	 */
	private generateTrendAnalysis(
		executions: TestExecution[],
		previousReport?: UATReport
	): TrendAnalysis {
		const currentMetrics = this.aggregateMetrics(executions)
		
		// If no previous report, show current values with no trend
		if (!previousReport) {
			return {
				satisfaction: {
					current: currentMetrics.usability.userSatisfaction,
					previous: currentMetrics.usability.userSatisfaction,
					change: 0,
					trend: 'stable',
					dataPoints: []
				},
				performance: {
					current: currentMetrics.timing.totalDuration,
					previous: currentMetrics.timing.totalDuration,
					change: 0,
					trend: 'stable',
					dataPoints: []
				},
				quality: {
					current: currentMetrics.quality.codeQuality,
					previous: currentMetrics.quality.codeQuality,
					change: 0,
					trend: 'stable',
					dataPoints: []
				},
				adoption: {
					current: executions.length,
					previous: executions.length,
					change: 0,
					trend: 'stable',
					dataPoints: []
				}
			}
		}

		// Calculate trends compared to previous report
		const previousMetrics = this.aggregateMetrics([]) // Would need previous executions
		
		return {
			satisfaction: this.calculateTrend(
				currentMetrics.usability.userSatisfaction,
				previousMetrics.usability.userSatisfaction
			),
			performance: this.calculateTrend(
				currentMetrics.timing.totalDuration,
				previousMetrics.timing.totalDuration,
				true // Lower is better for performance
			),
			quality: this.calculateTrend(
				currentMetrics.quality.codeQuality,
				previousMetrics.quality.codeQuality
			),
			adoption: this.calculateTrend(
				executions.length,
				previousReport.summary.totalExecutions
			)
		}
	}

	/**
	 * Generate actionable recommendations
	 */
	private generateRecommendations(
		executions: TestExecution[],
		scenarios: WorkflowScenario[],
		personas: UserPersona[]
	): Recommendation[] {
		const recommendations: Recommendation[] = []

		// Analyze success rates and identify improvement opportunities
		const lowSuccessScenarios = scenarios.filter(scenario => {
			const scenarioExecutions = executions.filter(e => e.scenarioId === scenario.id)
			const successRate = scenarioExecutions.filter(e => e.status === 'completed').length / scenarioExecutions.length
			return successRate < 0.7
		})

		// Recommendations for low-success scenarios
		lowSuccessScenarios.forEach(scenario => {
			recommendations.push({
				id: `improve-${scenario.id}`,
				priority: 'high',
				category: 'functionality',
				title: `Improve ${scenario.name} Success Rate`,
				description: `The ${scenario.name} scenario has a low success rate. Consider simplifying steps or improving guidance.`,
				impact: 'Improved user success and satisfaction',
				effort: 'medium',
				timeline: '2-4 weeks'
			})
		})

		// Analyze user satisfaction by persona
		personas.forEach(persona => {
			const personaExecutions = executions.filter(e => e.personaId === persona.id)
			const avgSatisfaction = personaExecutions.reduce((sum, e) => 
				sum + e.feedback.satisfaction.overall, 0
			) / personaExecutions.length

			if (avgSatisfaction < 6) {
				recommendations.push({
					id: `improve-${persona.id}-experience`,
					priority: 'medium',
					category: 'usability',
					title: `Improve Experience for ${persona.name}`,
					description: `${persona.name} persona shows low satisfaction. Consider adjusting workflows to better match their preferences.`,
					impact: 'Better user experience for this persona type',
					effort: 'medium',
					timeline: '3-6 weeks'
				})
			}
		})

		// Performance recommendations
		const slowExecutions = executions.filter(e => {
			const duration = e.endTime ? e.endTime.getTime() - e.startTime.getTime() : 0
			return duration > 300000 // 5 minutes
		})

		if (slowExecutions.length > executions.length * 0.3) {
			recommendations.push({
				id: 'improve-performance',
				priority: 'medium',
				category: 'performance',
				title: 'Optimize Workflow Performance',
				description: 'Many workflows are taking longer than expected. Consider optimizing system response times.',
				impact: 'Faster workflow completion and better user experience',
				effort: 'high',
				timeline: '6-8 weeks'
			})
		}

		// Quality recommendations
		const avgQuality = executions.reduce((sum, e) => 
			sum + e.metrics.quality.codeQuality, 0
		) / executions.length

		if (avgQuality < 7) {
			recommendations.push({
				id: 'improve-quality',
				priority: 'medium',
				category: 'quality',
				title: 'Enhance Code Quality Output',
				description: 'Generated code quality is below target. Consider improving code generation templates and validation.',
				impact: 'Higher quality deliverables and reduced technical debt',
				effort: 'high',
				timeline: '4-8 weeks'
			})
		}

		return recommendations.sort((a, b) => {
			const priorityOrder = { high: 3, medium: 2, low: 1 }
			return priorityOrder[b.priority] - priorityOrder[a.priority]
		})
	}

	/**
	 * Helper methods
	 */
	private getEmptyMetrics() {
		return {
			timing: { totalDuration: 0, phaseBreakdown: {}, waitTime: 0, activeTime: 0 },
			quality: { codeQuality: 0, testCoverage: 0, documentationScore: 0, errorRate: 0 },
			usability: { userSatisfaction: 0, easeOfUse: 0, learnability: 0, efficiency: 0 },
			productivity: { tasksCompleted: 0, linesOfCode: 0, bugsFixed: 0, featuresDelivered: 0 }
		}
	}

	private aggregateMetrics(executions: TestExecution[]) {
		if (executions.length === 0) {
			return this.getEmptyMetrics()
		}

		const aggregated = this.getEmptyMetrics()
		
		executions.forEach(execution => {
			// Aggregate timing
			aggregated.timing.totalDuration += execution.metrics.timing.totalDuration
			aggregated.timing.waitTime += execution.metrics.timing.waitTime
			aggregated.timing.activeTime += execution.metrics.timing.activeTime

			// Aggregate quality
			aggregated.quality.codeQuality += execution.metrics.quality.codeQuality
			aggregated.quality.testCoverage += execution.metrics.quality.testCoverage
			aggregated.quality.documentationScore += execution.metrics.quality.documentationScore
			aggregated.quality.errorRate += execution.metrics.quality.errorRate

			// Aggregate usability
			aggregated.usability.userSatisfaction += execution.metrics.usability.userSatisfaction
			aggregated.usability.easeOfUse += execution.metrics.usability.easeOfUse
			aggregated.usability.learnability += execution.metrics.usability.learnability
			aggregated.usability.efficiency += execution.metrics.usability.efficiency

			// Aggregate productivity
			aggregated.productivity.tasksCompleted += execution.metrics.productivity.tasksCompleted
			aggregated.productivity.linesOfCode += execution.metrics.productivity.linesOfCode
			aggregated.productivity.bugsFixed += execution.metrics.productivity.bugsFixed
			aggregated.productivity.featuresDelivered += execution.metrics.productivity.featuresDelivered
		})

		// Calculate averages
		const count = executions.length
		aggregated.timing.totalDuration /= count
		aggregated.timing.waitTime /= count
		aggregated.timing.activeTime /= count
		
		aggregated.quality.codeQuality /= count
		aggregated.quality.testCoverage /= count
		aggregated.quality.documentationScore /= count
		aggregated.quality.errorRate /= count
		
		aggregated.usability.userSatisfaction /= count
		aggregated.usability.easeOfUse /= count
		aggregated.usability.learnability /= count
		aggregated.usability.efficiency /= count

		return aggregated
	}

	private identifyCommonIssues(executions: TestExecution[], scenario: WorkflowScenario): Issue[] {
		const issues: Issue[] = []
		
		// Analyze failed validations
		const failedValidations = executions.flatMap(e => 
			e.results.filter(r => !r.passed)
		)

		// Group by validation type
		const validationGroups = failedValidations.reduce((groups, result) => {
			const key = result.validationId
			if (!groups[key]) {
				groups[key] = []
			}
			groups[key].push(result)
			return groups
		}, {} as Record<string, any[]>)

		// Create issues for common failures
		Object.entries(validationGroups).forEach(([validationId, failures]) => {
			if (failures.length > executions.length * 0.3) { // More than 30% failure rate
				issues.push({
					id: `issue-${scenario.id}-${validationId}`,
					description: `High failure rate for validation: ${validationId}`,
					frequency: failures.length,
					severity: failures.length > executions.length * 0.6 ? 'high' : 'medium',
					category: 'validation',
					affectedPersonas: [...new Set(failures.map(f => 
						executions.find(e => e.results.includes(f))?.personaId
					))].filter(Boolean) as string[],
					suggestedFix: 'Review validation criteria and improve workflow step clarity'
				})
			}
		})

		return issues
	}

	private generateScenarioImprovements(executions: TestExecution[], scenario: WorkflowScenario): string[] {
		const improvements: string[] = []
		
		// Analyze execution patterns
		const avgDuration = executions.reduce((sum, e) => {
			const duration = e.endTime ? e.endTime.getTime() - e.startTime.getTime() : 0
			return sum + duration
		}, 0) / executions.length

		if (avgDuration > scenario.estimatedDuration * 60000 * 1.5) { // 50% longer than estimated
			improvements.push('Optimize workflow steps to reduce execution time')
		}

		const avgSatisfaction = executions.reduce((sum, e) => 
			sum + e.feedback.satisfaction.overall, 0
		) / executions.length

		if (avgSatisfaction < 7) {
			improvements.push('Improve user guidance and step clarity')
		}

		// Analyze common feedback
		const commonDislikes = executions.flatMap(e => e.feedback.openFeedback.dislikes)
		if (commonDislikes.length > 0) {
			improvements.push('Address common user concerns: ' + commonDislikes.slice(0, 2).join(', '))
		}

		return improvements
	}

	private identifyPreferredWorkflows(executions: TestExecution[]): string[] {
		return executions
			.filter(e => e.feedback.satisfaction.overall >= 8)
			.map(e => e.scenarioId)
			.filter((id, index, arr) => arr.indexOf(id) === index) // Unique values
	}

	private identifyCommonChallenges(executions: TestExecution[], persona: UserPersona): string[] {
		const challenges: string[] = []
		
		// Analyze pain points from feedback
		const painPoints = executions.flatMap(e => e.feedback.openFeedback.painPoints)
		const uniquePainPoints = [...new Set(painPoints)]
		
		if (uniquePainPoints.length > 0) {
			challenges.push(...uniquePainPoints.slice(0, 3)) // Top 3 pain points
		}

		// Analyze failure patterns
		const failureRate = executions.filter(e => e.status !== 'completed').length / executions.length
		if (failureRate > 0.3) {
			challenges.push('High failure rate in workflow completion')
		}

		return challenges
	}

	private aggregateSuggestions(executions: TestExecution[]): string[] {
		const allSuggestions = executions.flatMap(e => e.feedback.openFeedback.suggestions)
		const suggestionCounts = allSuggestions.reduce((counts, suggestion) => {
			counts[suggestion] = (counts[suggestion] || 0) + 1
			return counts
		}, {} as Record<string, number>)

		return Object.entries(suggestionCounts)
			.sort(([, a], [, b]) => b - a)
			.slice(0, 5) // Top 5 suggestions
			.map(([suggestion]) => suggestion)
	}

	private calculateTrend(current: number, previous: number, lowerIsBetter = false) {
		const change = current - previous
		const percentChange = previous !== 0 ? (change / previous) * 100 : 0
		
		let trend: 'improving' | 'stable' | 'declining'
		if (Math.abs(percentChange) < 5) {
			trend = 'stable'
		} else if (lowerIsBetter) {
			trend = change < 0 ? 'improving' : 'declining'
		} else {
			trend = change > 0 ? 'improving' : 'declining'
		}

		return {
			current,
			previous,
			change: Math.round(percentChange * 100) / 100,
			trend,
			dataPoints: [] // Would be populated with historical data
		}
	}

	/**
	 * Export report in different formats
	 */
	exportToJSON(report: UATReport): string {
		return JSON.stringify(report, null, 2)
	}

	exportToHTML(report: UATReport): string {
		return `
<!DOCTYPE html>
<html>
<head>
    <title>UAT Report - ${report.generatedAt.toISOString().split('T')[0]}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 5px; }
        .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin: 20px 0; }
        .metric { background: white; padding: 15px; border: 1px solid #ddd; border-radius: 5px; text-align: center; }
        .metric h3 { margin: 0 0 10px 0; color: #333; }
        .metric .value { font-size: 24px; font-weight: bold; color: #007acc; }
        .section { margin: 30px 0; }
        .recommendations { background: #fff3cd; padding: 15px; border-radius: 5px; }
        .recommendation { margin: 10px 0; padding: 10px; background: white; border-radius: 3px; }
        .high-priority { border-left: 4px solid #dc3545; }
        .medium-priority { border-left: 4px solid #ffc107; }
        .low-priority { border-left: 4px solid #28a745; }
    </style>
</head>
<body>
    <div class="header">
        <h1>User Acceptance Testing Report</h1>
        <p>Generated: ${report.generatedAt.toLocaleString()}</p>
        <p>Period: ${report.period.startDate.toLocaleDateString()} - ${report.period.endDate.toLocaleDateString()}</p>
    </div>

    <div class="summary">
        <div class="metric">
            <h3>Total Executions</h3>
            <div class="value">${report.summary.totalExecutions}</div>
        </div>
        <div class="metric">
            <h3>Success Rate</h3>
            <div class="value">${Math.round(report.summary.successRate * 100)}%</div>
        </div>
        <div class="metric">
            <h3>Avg Duration</h3>
            <div class="value">${Math.round(report.summary.averageDuration / 60000)}m</div>
        </div>
        <div class="metric">
            <h3>User Satisfaction</h3>
            <div class="value">${report.summary.userSatisfaction}/10</div>
        </div>
    </div>

    <div class="section">
        <h2>Recommendations</h2>
        <div class="recommendations">
            ${report.recommendations.map(rec => `
                <div class="recommendation ${rec.priority}-priority">
                    <h4>${rec.title}</h4>
                    <p>${rec.description}</p>
                    <small>Impact: ${rec.impact} | Effort: ${rec.effort} | Timeline: ${rec.timeline}</small>
                </div>
            `).join('')}
        </div>
    </div>

    <div class="section">
        <h2>Scenario Performance</h2>
        ${report.scenarios.map(scenario => `
            <div style="margin: 15px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px;">
                <h4>Scenario: ${scenario.scenarioId}</h4>
                <p>Executions: ${scenario.executions} | Success Rate: ${Math.round(scenario.successRate * 100)}% | Avg Duration: ${Math.round(scenario.averageDuration / 60000)}m</p>
                ${scenario.improvements.length > 0 ? `<p><strong>Improvements:</strong> ${scenario.improvements.join(', ')}</p>` : ''}
            </div>
        `).join('')}
    </div>
</body>
</html>
        `
	}
}