/**
 * Feature Development User Acceptance Test Scenarios
 * These scenarios test complete feature development workflows from conception to deployment
 */

import { WorkflowScenario, WorkflowStep, ExpectedOutcome, ValidationPoint } from '../types'

export const FEATURE_DEVELOPMENT_SCENARIOS: WorkflowScenario[] = [
	{
		id: 'new-user-authentication',
		name: 'New User Authentication Feature',
		description: 'Develop a complete user authentication system with login, registration, and password reset functionality',
		category: 'feature-development',
		complexity: 'complex',
		estimatedDuration: 240, // 4 hours
		prerequisites: [
			'Existing web application codebase',
			'Database connection configured',
			'Basic user model exists'
		],
		steps: [
			{
				id: 'requirements-gathering',
				name: 'Requirements Analysis and Planning',
				description: 'Use Orchestrator mode to gather and refine requirements for authentication system',
				mode: 'orchestrator',
				userActions: [
					{
						type: 'input',
						description: 'Describe the authentication feature requirements',
						value: 'I need to implement user authentication with login, registration, password reset, and session management'
					},
					{
						type: 'validate',
						description: 'Review generated requirements and provide feedback',
						target: 'requirements-document'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze requirements and generate detailed specification',
						expectedDuration: 300000, // 5 minutes
						successCriteria: [
							'Requirements document generated',
							'User stories created',
							'Acceptance criteria defined'
						]
					}
				],
				validationPoints: [
					{
						id: 'requirements-completeness',
						description: 'Requirements document contains all necessary user stories and acceptance criteria',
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
				timeoutMs: 600000 // 10 minutes
			},
			{
				id: 'architectural-design',
				name: 'System Architecture Design',
				description: 'Use Architect mode to design the authentication system architecture',
				mode: 'architect',
				userActions: [
					{
						type: 'input',
						description: 'Request architectural design based on requirements',
						value: 'Design the system architecture for the authentication feature'
					},
					{
						type: 'validate',
						description: 'Review and approve the proposed architecture',
						target: 'architecture-diagram'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate system architecture and component design',
						expectedDuration: 420000, // 7 minutes
						successCriteria: [
							'Architecture diagram created',
							'Component interfaces defined',
							'Database schema designed',
							'API endpoints specified'
						]
					}
				],
				validationPoints: [
					{
						id: 'architecture-quality',
						description: 'Architecture follows best practices and is well-documented',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 8,
								documentationComplete: true,
								testCoverage: 0 // Not applicable at this stage
							}
						},
						weight: 8
					}
				],
				timeoutMs: 900000 // 15 minutes
			},
			{
				id: 'implementation',
				name: 'Feature Implementation',
				description: 'Use Code mode to implement the authentication system',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Request implementation of authentication components',
						value: 'Implement the authentication system based on the architectural design'
					},
					{
						type: 'validate',
						description: 'Review generated code for quality and correctness',
						target: 'implementation-files'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate authentication system implementation',
						expectedDuration: 1800000, // 30 minutes
						successCriteria: [
							'Authentication service implemented',
							'API endpoints created',
							'Database models defined',
							'Unit tests written',
							'Integration tests created'
						]
					}
				],
				validationPoints: [
					{
						id: 'implementation-quality',
						description: 'Implementation follows coding standards and includes comprehensive tests',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 8,
								testCoverage: 85,
								documentationComplete: true
							}
						},
						weight: 10
					},
					{
						id: 'implementation-functionality',
						description: 'All required functionality is implemented and working',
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
				timeoutMs: 2400000 // 40 minutes
			},
			{
				id: 'testing-validation',
				name: 'Testing and Validation',
				description: 'Validate the implementation through comprehensive testing',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Run tests and validate functionality',
						value: 'Run all tests and validate the authentication system works correctly'
					},
					{
						type: 'validate',
						description: 'Review test results and fix any issues',
						target: 'test-results'
					}
				],
				systemActions: [
					{
						type: 'validation',
						description: 'Execute tests and validate implementation',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'All unit tests pass',
							'Integration tests pass',
							'Manual testing completed',
							'Security validation performed'
						]
					}
				],
				validationPoints: [
					{
						id: 'test-coverage',
						description: 'Test coverage meets requirements and all tests pass',
						type: 'quality',
						criteria: {
							quality: {
								testCoverage: 85,
								codeQualityScore: 8,
								documentationComplete: true
							}
						},
						weight: 9
					}
				],
				timeoutMs: 1200000 // 20 minutes
			},
			{
				id: 'documentation',
				name: 'Documentation and Finalization',
				description: 'Create comprehensive documentation for the authentication system',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Generate documentation for the authentication system',
						value: 'Create comprehensive documentation including API docs, usage examples, and deployment guide'
					},
					{
						type: 'validate',
						description: 'Review and approve the generated documentation',
						target: 'documentation-files'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate comprehensive documentation',
						expectedDuration: 600000, // 10 minutes
						successCriteria: [
							'API documentation created',
							'Usage examples provided',
							'Deployment guide written',
							'Security considerations documented'
						]
					}
				],
				validationPoints: [
					{
						id: 'documentation-quality',
						description: 'Documentation is comprehensive and user-friendly',
						type: 'quality',
						criteria: {
							quality: {
								documentationComplete: true,
								codeQualityScore: 8,
								testCoverage: 85
							}
						},
						weight: 7
					}
				],
				timeoutMs: 900000 // 15 minutes
			}
		],
		expectedOutcomes: [
			{
				id: 'functional-auth-system',
				description: 'Complete, working authentication system with all required features',
				type: 'artifact',
				criteria: {
					files: ['AuthService.ts', 'UserController.ts', 'auth.routes.ts'],
					functionality: ['login', 'register', 'password-reset', 'session-management'],
					tests: 'comprehensive'
				},
				priority: 'must-have'
			},
			{
				id: 'quality-metrics',
				description: 'Code quality and test coverage meet standards',
				type: 'metric',
				criteria: {
					testCoverage: 85,
					codeQuality: 8,
					securityScore: 9
				},
				priority: 'must-have'
			},
			{
				id: 'documentation-complete',
				description: 'Comprehensive documentation for developers and users',
				type: 'artifact',
				criteria: {
					apiDocs: true,
					usageExamples: true,
					deploymentGuide: true
				},
				priority: 'should-have'
			}
		],
		variations: [
			{
				id: 'oauth-integration',
				name: 'OAuth Integration Variant',
				description: 'Include OAuth integration with Google and GitHub',
				changes: {
					steps: [
						{
							id: 'oauth-implementation',
							name: 'OAuth Integration Implementation',
							description: 'Implement OAuth integration with external providers'
						}
					],
					outcomes: [
						{
							id: 'oauth-functionality',
							description: 'OAuth login with Google and GitHub works correctly',
							type: 'artifact'
						}
					]
				}
			},
			{
				id: 'mobile-api',
				name: 'Mobile API Variant',
				description: 'Design authentication API specifically for mobile applications',
				changes: {
					steps: [
						{
							id: 'mobile-api-design',
							name: 'Mobile API Design',
							description: 'Design mobile-optimized authentication API'
						}
					]
				}
			}
		]
	},

	{
		id: 'dashboard-analytics',
		name: 'Analytics Dashboard Feature',
		description: 'Create an analytics dashboard with charts, filters, and real-time data updates',
		category: 'feature-development',
		complexity: 'moderate',
		estimatedDuration: 180, // 3 hours
		prerequisites: [
			'Existing React application',
			'Data API available',
			'Chart library installed'
		],
		steps: [
			{
				id: 'dashboard-requirements',
				name: 'Dashboard Requirements Analysis',
				description: 'Define requirements for analytics dashboard',
				mode: 'orchestrator',
				userActions: [
					{
						type: 'input',
						description: 'Describe dashboard requirements',
						value: 'Create an analytics dashboard with user metrics, revenue charts, and real-time updates'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze dashboard requirements and create specification',
						expectedDuration: 240000, // 4 minutes
						successCriteria: ['Requirements documented', 'User stories created']
					}
				],
				validationPoints: [
					{
						id: 'dashboard-requirements-complete',
						description: 'Dashboard requirements are comprehensive and clear',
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
				timeoutMs: 600000
			},
			{
				id: 'dashboard-design',
				name: 'Dashboard UI/UX Design',
				description: 'Design the dashboard layout and user interface',
				mode: 'architect',
				userActions: [
					{
						type: 'input',
						description: 'Design dashboard layout and components',
						value: 'Design a responsive dashboard with chart components and filter controls'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate dashboard design and component structure',
						expectedDuration: 360000, // 6 minutes
						successCriteria: ['Component structure defined', 'Layout designed', 'Data flow specified']
					}
				],
				validationPoints: [
					{
						id: 'dashboard-design-quality',
						description: 'Dashboard design is user-friendly and well-structured',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 8,
								documentationComplete: true,
								testCoverage: 0
							}
						},
						weight: 8
					}
				],
				timeoutMs: 720000
			},
			{
				id: 'dashboard-implementation',
				name: 'Dashboard Implementation',
				description: 'Implement the dashboard components and functionality',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Implement dashboard based on design',
						value: 'Implement the analytics dashboard with all specified components and functionality'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate dashboard implementation',
						expectedDuration: 1200000, // 20 minutes
						successCriteria: [
							'Dashboard components implemented',
							'Chart integration completed',
							'Real-time updates working',
							'Tests written'
						]
					}
				],
				validationPoints: [
					{
						id: 'dashboard-functionality',
						description: 'Dashboard works correctly with all features',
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
				timeoutMs: 1800000
			}
		],
		expectedOutcomes: [
			{
				id: 'working-dashboard',
				description: 'Functional analytics dashboard with all required features',
				type: 'artifact',
				criteria: {
					components: ['ChartComponent', 'FilterComponent', 'DashboardLayout'],
					functionality: ['data-visualization', 'filtering', 'real-time-updates']
				},
				priority: 'must-have'
			},
			{
				id: 'responsive-design',
				description: 'Dashboard works well on different screen sizes',
				type: 'behavior',
				criteria: {
					responsive: true,
					mobileOptimized: true
				},
				priority: 'should-have'
			}
		],
		variations: []
	},

	{
		id: 'api-integration',
		name: 'Third-Party API Integration',
		description: 'Integrate with external payment processing API including error handling and webhooks',
		category: 'feature-development',
		complexity: 'moderate',
		estimatedDuration: 150, // 2.5 hours
		prerequisites: [
			'Existing backend service',
			'API credentials available',
			'Webhook endpoint capability'
		],
		steps: [
			{
				id: 'api-analysis',
				name: 'API Integration Analysis',
				description: 'Analyze third-party API and plan integration approach',
				mode: 'orchestrator',
				userActions: [
					{
						type: 'input',
						description: 'Describe API integration requirements',
						value: 'Integrate with Stripe payment API including payment processing and webhook handling'
					}
				],
				systemActions: [
					{
						type: 'analysis',
						description: 'Analyze API documentation and create integration plan',
						expectedDuration: 300000, // 5 minutes
						successCriteria: ['Integration plan created', 'API endpoints identified', 'Error scenarios mapped']
					}
				],
				validationPoints: [
					{
						id: 'api-plan-complete',
						description: 'API integration plan is comprehensive',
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
				timeoutMs: 600000
			},
			{
				id: 'api-implementation',
				name: 'API Integration Implementation',
				description: 'Implement the API integration with error handling',
				mode: 'code',
				userActions: [
					{
						type: 'input',
						description: 'Implement API integration',
						value: 'Implement Stripe payment integration with proper error handling and webhook support'
					}
				],
				systemActions: [
					{
						type: 'generation',
						description: 'Generate API integration code',
						expectedDuration: 1200000, // 20 minutes
						successCriteria: [
							'Payment service implemented',
							'Webhook handler created',
							'Error handling added',
							'Tests written'
						]
					}
				],
				validationPoints: [
					{
						id: 'api-integration-quality',
						description: 'API integration is robust and well-tested',
						type: 'quality',
						criteria: {
							quality: {
								codeQualityScore: 8,
								testCoverage: 80,
								documentationComplete: true
							}
						},
						weight: 9
					}
				],
				timeoutMs: 1800000
			}
		],
		expectedOutcomes: [
			{
				id: 'payment-integration',
				description: 'Working payment integration with Stripe API',
				type: 'artifact',
				criteria: {
					services: ['PaymentService', 'WebhookHandler'],
					functionality: ['process-payment', 'handle-webhooks', 'error-recovery']
				},
				priority: 'must-have'
			}
		],
		variations: []
	}
]

export function getFeatureDevelopmentScenarios(): WorkflowScenario[] {
	return FEATURE_DEVELOPMENT_SCENARIOS
}

export function getFeatureDevelopmentScenarioById(id: string): WorkflowScenario | undefined {
	return FEATURE_DEVELOPMENT_SCENARIOS.find(scenario => scenario.id === id)
}