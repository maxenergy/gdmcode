/**
 * Bug Resolution User Acceptance Test Scenarios
 * These scenarios test systematic debugging and problem-solving workflows
 */

import { WorkflowScenario, WorkflowStep, ExpectedOutcome, ValidationPoint } from '../types'

export const BUG_RESOLUTION_SCENARIOS: WorkflowScenario[] = [
	{
		id: 'production-bug-investigation',
		name: 'Production Bug Investigation and Fix',
		description: 'Investigate and resolve a critical production bug with systematic debugging approach',
		category: 'bug-resolution',
		complexity: 'complex',
		estimatedDuration: 120, // 2 hours
		prerequisites: [
			'Production error logs available',
			'Codebase access',
			'Debugging tools configured',
			'Test environment available'
		],
		steps: [
			{
				id: 'bug-analysis',
				name: 'Initial Bug Analysis',
				description: 'Analyze the bug report and gather initial information',
				mode: 'orchestrator',
				userActions: [
					{
						type: 'input',
						description: 'Provide bug report details',
						value: 'Users are experiencing 500 errors when trying to submit forms. Error started appearing after the latest deployment.'
					},
					{
						type: 'validate',
						description: 'Review the analysis and investigation plan',
						target: 'investigation-plan'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze bug report and create investigation strategy',
						expectedDuration: 300000, // 5 minutes
						successCriteria: [
							'Bug severity assessed',
							'Investigation plan created',
							'Potential causes identified',
							'Debugging strategy defined'
						]
					}
				],
				validationPoints: [
					{
						id: 'analysis-thoroughness',
						description: 'Bug analysis is comprehensive and systematic',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 8
					}
				],
				timeoutMs: 600000 // 10 minutes
			},
			{
				id: 'systematic-debugging',
				name: 'Systematic Debugging Investigation',
				description: 'Use Debug mode to systematically investigate the issue',
				mode: 'debug',
				userActions: [
					{
						type: 'input',
						description: 'Start systematic debugging investigation',
						value: 'Investigate the 500 errors using systematic debugging approach. Check logs, trace execution, and identify root cause.'
					},
					{
						type: 'validate',
						description: 'Review debugging findings and hypothesis',
						target: 'debugging-results'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Perform systematic debugging investigation',
						expectedDuration: 900000, // 15 minutes
						successCriteria: [
							'Error logs analyzed',
							'Code execution traced',
							'Root cause identified',
							'Hypothesis validated',
							'Fix strategy determined'
						]
					}
				],
				validationPoints: [
					{
						id: 'debugging-effectiveness',
						description: 'Debugging process effectively identifies root cause',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 10
					},
					{
						id: 'debugging-methodology',
						description: 'Debugging follows systematic methodology',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 8,
								documentationComplete: true,
								testCoverage: 0 // Not applicable for debugging
							}
						},
						weight: 8
					}
				],
				timeoutMs: 1200000 // 20 minutes
			},
			{
				id: 'bug-fix-implementation',
				name: 'Bug Fix Implementation',
				description: 'Implement the fix for the identified issue',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Implement the bug fix',
						value: 'Implement the fix for the form submission issue based on the debugging findings'
					},
					{
						type: 'validate',
						description: 'Review the implemented fix',
						target: 'fix-implementation'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate bug fix implementation',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'Bug fix implemented',
							'Code changes minimal and targeted',
							'Fix addresses root cause',
							'Regression tests added'
						]
					}
				],
				validationPoints: [
					{
						id: 'fix-quality',
						description: 'Bug fix is high quality and addresses root cause',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 9,
								testCoverage: 90,
								documentationComplete: true
							}
						},
						weight: 10
					},
					{
						id: 'fix-minimality',
						description: 'Fix is minimal and does not introduce unnecessary changes',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 9,
								testCoverage: 90,
								documentationComplete: false // Documentation not critical for small fixes
							}
						},
						weight: 8
					}
				],
				timeoutMs: 900000 // 15 minutes
			},
			{
				id: 'fix-validation',
				name: 'Fix Validation and Testing',
				description: 'Validate that the fix resolves the issue without introducing regressions',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Test the bug fix thoroughly',
						value: 'Run comprehensive tests to ensure the fix works and no regressions are introduced'
					},
					{
						type: 'validate',
						description: 'Review test results and confirm fix effectiveness',
						target: 'test-results'
					}
				],
				systemActions: [
					{
						type: 'validation',
						description: 'Execute comprehensive testing of the fix',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'Original issue resolved',
							'No regressions introduced',
							'All tests pass',
							'Performance impact assessed'
						]
					}
				],
				validationPoints: [
					{
						id: 'fix-effectiveness',
						description: 'Fix completely resolves the original issue',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 10
					},
					{
						id: 'no-regressions',
						description: 'Fix does not introduce any regressions',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 9
					}
				],
				timeoutMs: 900000 // 15 minutes
			},
			{
				id: 'post-fix-documentation',
				name: 'Post-Fix Documentation and Prevention',
				description: 'Document the fix and create prevention measures',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Document the bug fix and create prevention measures',
						value: 'Create documentation for the bug fix and implement measures to prevent similar issues'
					},
					{
						type: 'validate',
						description: 'Review documentation and prevention measures',
						target: 'fix-documentation'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate fix documentation and prevention measures',
						expectedDuration: 300000, // 5 minutes
						successCriteria: [
							'Bug fix documented',
							'Root cause analysis recorded',
							'Prevention measures implemented',
							'Knowledge base updated'
						]
					}
				],
				validationPoints: [
					{
						id: 'documentation-completeness',
						description: 'Documentation is comprehensive and useful for future reference',
						type: 'quality',
						criteria: {
							quality: {
								documentationComplete: true,
								codeQualityScore: 8,
								testCoverage: 90
							}
						},
						weight: 7
					}
				],
				timeoutMs: 600000 // 10 minutes
			}
		],
		expectedOutcomes: [
			{
				id: 'bug-resolved',
				description: 'Original bug is completely resolved',
				type: 'behavior',
				criteria: {
					bugFixed: true,
					noRegressions: true,
					testsPass: true
				},
				priority: 'must-have'
			},
			{
				id: 'systematic-approach',
				description: 'Debugging followed systematic, documented approach',
				type: 'behavior',
				criteria: {
					methodical: true,
					documented: true,
					reproducible: true
				},
				priority: 'must-have'
			},
			{
				id: 'prevention-measures',
				description: 'Measures implemented to prevent similar issues',
				type: 'artifact',
				criteria: {
					documentation: true,
					tests: true,
					monitoring: true
				},
				priority: 'should-have'
			}
		],
		variations: [
			{
				id: 'performance-bug',
				name: 'Performance Bug Variant',
				description: 'Bug is related to performance degradation rather than functional failure',
				changes: {
					steps: [
						{
							id: 'performance-analysis',
							name: 'Performance Analysis',
							description: 'Analyze performance metrics and identify bottlenecks'
						}
					]
				}
			},
			{
				id: 'intermittent-bug',
				name: 'Intermittent Bug Variant',
				description: 'Bug occurs intermittently and is difficult to reproduce',
				changes: {
					steps: [
						{
							id: 'reproduction-strategy',
							name: 'Bug Reproduction Strategy',
							description: 'Develop strategy to consistently reproduce the intermittent bug'
						}
					]
				}
			}
		]
	},

	{
		id: 'memory-leak-investigation',
		name: 'Memory Leak Investigation',
		description: 'Investigate and resolve a memory leak causing application crashes',
		category: 'bug-resolution',
		complexity: 'complex',
		estimatedDuration: 150, // 2.5 hours
		prerequisites: [
			'Memory profiling tools available',
			'Application with memory leak',
			'Performance monitoring setup'
		],
		steps: [
			{
				id: 'memory-analysis',
				name: 'Memory Usage Analysis',
				description: 'Analyze memory usage patterns to identify the leak',
				mode: 'debug',
				userActions: [
					{
						type: 'input',
						description: 'Analyze memory usage patterns',
						value: 'Application memory usage keeps growing over time, eventually causing crashes. Investigate the memory leak.'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze memory usage and identify leak patterns',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'Memory growth pattern identified',
							'Potential leak sources found',
							'Profiling data analyzed'
						]
					}
				],
				validationPoints: [
					{
						id: 'memory-analysis-accuracy',
						description: 'Memory analysis accurately identifies leak sources',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 9
					}
				],
				timeoutMs: 900000
			},
			{
				id: 'leak-source-identification',
				name: 'Memory Leak Source Identification',
				description: 'Identify the specific code causing the memory leak',
				mode: 'debug',
				userActions: [
					{
						type: 'input',
						description: 'Identify the specific source of the memory leak',
						value: 'Use profiling data to pinpoint the exact code causing the memory leak'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Identify specific memory leak sources in code',
						expectedDuration: 900000, // 15 minutes
						successCriteria: [
							'Leak source code identified',
							'Memory allocation patterns analyzed',
							'Fix strategy determined'
						]
					}
				],
				validationPoints: [
					{
						id: 'source-identification-precision',
						description: 'Memory leak source is precisely identified',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 10
					}
				],
				timeoutMs: 1200000
			},
			{
				id: 'memory-leak-fix',
				name: 'Memory Leak Fix Implementation',
				description: 'Implement fix for the identified memory leak',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Fix the memory leak',
						value: 'Implement the fix for the identified memory leak, ensuring proper cleanup'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate memory leak fix',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'Memory leak fixed',
							'Proper cleanup implemented',
							'Memory management improved'
						]
					}
				],
				validationPoints: [
					{
						id: 'leak-fix-effectiveness',
						description: 'Fix completely resolves the memory leak',
						type: 'performance',
						criteria: {
							performance: {
								maxDurationMs: 600000,
								memoryUsageMB: 100, // Should not exceed baseline
								cpuUsagePercent: 50
							}
						},
						weight: 10
					}
				],
				timeoutMs: 900000
			}
		],
		expectedOutcomes: [
			{
				id: 'memory-leak-resolved',
				description: 'Memory leak is completely resolved',
				type: 'metric',
				criteria: {
					memoryStable: true,
					noCrashes: true,
					performanceImproved: true
				},
				priority: 'must-have'
			}
		],
		variations: []
	},

	{
		id: 'race-condition-bug',
		name: 'Race Condition Bug Fix',
		description: 'Identify and resolve a race condition causing intermittent failures',
		category: 'bug-resolution',
		complexity: 'complex',
		estimatedDuration: 180, // 3 hours
		prerequisites: [
			'Multi-threaded application',
			'Concurrency testing tools',
			'Race condition symptoms observed'
		],
		steps: [
			{
				id: 'race-condition-analysis',
				name: 'Race Condition Analysis',
				description: 'Analyze the race condition and understand the timing issues',
				mode: 'debug',
				userActions: [
					{
						type: 'input',
						description: 'Analyze race condition symptoms',
						value: 'Application occasionally fails with inconsistent state errors. Investigate potential race conditions.'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze concurrency issues and race conditions',
						expectedDuration: 900000, // 15 minutes
						successCriteria: [
							'Race condition identified',
							'Timing issues understood',
							'Affected code sections found'
						]
					}
				],
				validationPoints: [
					{
						id: 'race-condition-understanding',
						description: 'Race condition is properly understood and documented',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 9
					}
				],
				timeoutMs: 1200000
			},
			{
				id: 'synchronization-fix',
				name: 'Synchronization Fix Implementation',
				description: 'Implement proper synchronization to resolve the race condition',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Implement synchronization fix',
						value: 'Implement proper synchronization mechanisms to resolve the race condition'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate synchronization fix',
						expectedDuration: 900000, // 15 minutes
						successCriteria: [
							'Synchronization implemented',
							'Race condition eliminated',
							'Thread safety ensured'
						]
					}
				],
				validationPoints: [
					{
						id: 'synchronization-correctness',
						description: 'Synchronization correctly resolves race condition',
						type: 'functional',
						criteria: {
							functional: {
								outputExists: true,
								outputCorrect: true,
								noErrors: true
							}
						},
						weight: 10
					}
				],
				timeoutMs: 1200000
			}
		],
		expectedOutcomes: [
			{
				id: 'race-condition-resolved',
				description: 'Race condition is completely resolved',
				type: 'behavior',
				criteria: {
					threadSafe: true,
					noInconsistentState: true,
					reliableExecution: true
				},
				priority: 'must-have'
			}
		],
		variations: []
	}
]

export function getBugResolutionScenarios(): WorkflowScenario[] {
	return BUG_RESOLUTION_SCENARIOS
}

export function getBugResolutionScenarioById(id: string): WorkflowScenario | undefined {
	return BUG_RESOLUTION_SCENARIOS.find(scenario => scenario.id === id)
}