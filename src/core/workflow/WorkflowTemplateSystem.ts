/**
 * Workflow Template System
 * Manages predefined workflow templates for common development patterns
 */

import * as fs from 'fs/promises'
import * as path from 'path'
import { EventManager } from '../lifecycle/EventManager'
import { CommonModes } from '../../shared/types'

// Create Mode constants for easier usage
const Mode = CommonModes

export interface WorkflowTemplate {
	id: string
	name: string
	description: string
	category: 'feature-development' | 'bug-fixing' | 'refactoring' | 'testing' | 'deployment'
	complexity: 'simple' | 'moderate' | 'complex'
	estimatedDuration: number // in minutes
	modes: string[]
	steps: WorkflowStep[]
	parameters: TemplateParameter[]
	metadata: {
		author: string
		version: string
		tags: string[]
		createdAt: Date
		updatedAt: Date
	}
}

export interface WorkflowStep {
	id: string
	name: string
	description: string
	mode: string
	estimatedDuration: number
	dependencies: string[]
	parameters: Record<string, any>
	validation: StepValidation
}

export interface StepValidation {
	required: boolean
	criteria: ValidationCriteria[]
}

export interface ValidationCriteria {
	type: 'output_exists' | 'quality_check' | 'test_passes' | 'custom'
	description: string
	parameters: Record<string, any>
}

export interface TemplateParameter {
	name: string
	type: 'string' | 'number' | 'boolean' | 'select' | 'multiselect'
	description: string
	required: boolean
	defaultValue?: any
	options?: string[]
	validation?: {
		pattern?: string
		min?: number
		max?: number
	}
}

export class WorkflowTemplateSystem {
	private templates: Map<string, WorkflowTemplate> = new Map()
	private eventManager: EventManager
	private workspaceRoot: string

	constructor(workspaceRoot: string) {
		this.workspaceRoot = workspaceRoot
		this.eventManager = EventManager.getInstance()
		this.initializeDefaultTemplates()
	}

	/**
	 * Initialize default workflow templates
	 */
	private async initializeDefaultTemplates(): Promise<void> {
		const defaultTemplates = this.createDefaultTemplates()
		
		for (const template of defaultTemplates) {
			this.templates.set(template.id, template)
		}

		this.eventManager.emit('templates:initialized', {
			count: defaultTemplates.length,
			templates: defaultTemplates.map(t => ({ id: t.id, name: t.name }))
		})
	}

	/**
	 * Create default workflow templates
	 */
	private createDefaultTemplates(): WorkflowTemplate[] {
		return [
			{
				id: 'feature-development-basic',
				name: 'Basic Feature Development',
				description: 'Standard workflow for developing new features from requirements to deployment',
				category: 'feature-development',
				complexity: 'moderate',
				estimatedDuration: 240, // 4 hours
				modes: [Mode.Orchestrator, Mode.Architect, Mode.Code],
				steps: [
					{
						id: 'requirements-gathering',
						name: 'Requirements Gathering',
						description: 'Gather and analyze feature requirements',
						mode: Mode.Orchestrator,
						estimatedDuration: 30,
						dependencies: [],
						parameters: {
							requirementsSource: 'user_input',
							detailLevel: 'comprehensive'
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'output_exists',
									description: 'Requirements document must be generated',
									parameters: { outputType: 'requirements_doc' }
								}
							]
						}
					},
					{
						id: 'architectural-design',
						name: 'Architectural Design',
						description: 'Design system architecture for the feature',
						mode: Mode.Architect,
						estimatedDuration: 60,
						dependencies: ['requirements-gathering'],
						parameters: {
							designApproach: 'iterative',
							includeDataModel: true,
							includeApiDesign: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'quality_check',
									description: 'Architecture must follow best practices',
									parameters: { qualityThreshold: 8 }
								}
							]
						}
					},
					{
						id: 'implementation',
						name: 'Feature Implementation',
						description: 'Implement the feature based on architectural design',
						mode: Mode.Code,
						estimatedDuration: 120,
						dependencies: ['architectural-design'],
						parameters: {
							includeTests: true,
							testCoverage: 80,
							codeQuality: 'high'
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'test_passes',
									description: 'All tests must pass',
									parameters: { testSuite: 'unit' }
								},
								{
									type: 'quality_check',
									description: 'Code quality must meet standards',
									parameters: { qualityThreshold: 8 }
								}
							]
						}
					},
					{
						id: 'testing-validation',
						name: 'Testing and Validation',
						description: 'Comprehensive testing of the implemented feature',
						mode: Mode.Code,
						estimatedDuration: 30,
						dependencies: ['implementation'],
						parameters: {
							testTypes: ['unit', 'integration', 'e2e'],
							performanceTest: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'test_passes',
									description: 'All test suites must pass',
									parameters: { testSuite: 'all' }
								}
							]
						}
					}
				],
				parameters: [
					{
						name: 'featureName',
						type: 'string',
						description: 'Name of the feature to be developed',
						required: true,
						validation: {
							pattern: '^[a-zA-Z][a-zA-Z0-9-_]*$'
						}
					},
					{
						name: 'complexity',
						type: 'select',
						description: 'Expected complexity of the feature',
						required: true,
						defaultValue: 'moderate',
						options: ['simple', 'moderate', 'complex']
					},
					{
						name: 'includeDocumentation',
						type: 'boolean',
						description: 'Include comprehensive documentation',
						required: false,
						defaultValue: true
					}
				],
				metadata: {
					author: 'system',
					version: '1.0.0',
					tags: ['feature', 'development', 'standard'],
					createdAt: new Date(),
					updatedAt: new Date()
				}
			},
			{
				id: 'bug-fix-systematic',
				name: 'Systematic Bug Fix',
				description: 'Systematic approach to investigating and fixing bugs',
				category: 'bug-fixing',
				complexity: 'moderate',
				estimatedDuration: 120, // 2 hours
				modes: [Mode.Debug, Mode.Code],
				steps: [
					{
						id: 'bug-analysis',
						name: 'Bug Analysis',
						description: 'Analyze the bug report and gather information',
						mode: Mode.Debug,
						estimatedDuration: 20,
						dependencies: [],
						parameters: {
							analysisDepth: 'thorough',
							includeReproduction: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'output_exists',
									description: 'Bug analysis report must be generated',
									parameters: { outputType: 'analysis_report' }
								}
							]
						}
					},
					{
						id: 'root-cause-investigation',
						name: 'Root Cause Investigation',
						description: 'Systematically investigate to find the root cause',
						mode: Mode.Debug,
						estimatedDuration: 40,
						dependencies: ['bug-analysis'],
						parameters: {
							investigationMethod: 'systematic',
							includeStackTrace: true,
							checkRelatedCode: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'custom',
									description: 'Root cause must be identified',
									parameters: { validationType: 'root_cause_found' }
								}
							]
						}
					},
					{
						id: 'fix-implementation',
						name: 'Fix Implementation',
						description: 'Implement the fix for the identified issue',
						mode: Mode.Code,
						estimatedDuration: 30,
						dependencies: ['root-cause-investigation'],
						parameters: {
							fixApproach: 'minimal',
							includeTests: true,
							preventRegression: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'test_passes',
									description: 'Fix must not break existing functionality',
									parameters: { testSuite: 'regression' }
								}
							]
						}
					},
					{
						id: 'fix-validation',
						name: 'Fix Validation',
						description: 'Validate that the fix resolves the issue',
						mode: Mode.Code,
						estimatedDuration: 30,
						dependencies: ['fix-implementation'],
						parameters: {
							validationMethod: 'comprehensive',
							includeOriginalScenario: true,
							testEdgeCases: true
						},
						validation: {
							required: true,
							criteria: [
								{
									type: 'custom',
									description: 'Original issue must be resolved',
									parameters: { validationType: 'issue_resolved' }
								}
							]
						}
					}
				],
				parameters: [
					{
						name: 'bugDescription',
						type: 'string',
						description: 'Description of the bug to be fixed',
						required: true
					},
					{
						name: 'severity',
						type: 'select',
						description: 'Severity level of the bug',
						required: true,
						defaultValue: 'medium',
						options: ['low', 'medium', 'high', 'critical']
					},
					{
						name: 'affectedComponents',
						type: 'multiselect',
						description: 'Components affected by the bug',
						required: false,
						options: ['frontend', 'backend', 'database', 'api', 'ui']
					}
				],
				metadata: {
					author: 'system',
					version: '1.0.0',
					tags: ['bug', 'fix', 'debugging', 'systematic'],
					createdAt: new Date(),
					updatedAt: new Date()
				}
			}
		]
	}

	/**
	 * Get all available templates
	 */
	getTemplates(): WorkflowTemplate[] {
		return Array.from(this.templates.values())
	}

	/**
	 * Get template by ID
	 */
	getTemplate(id: string): WorkflowTemplate | undefined {
		return this.templates.get(id)
	}

	/**
	 * Get templates by category
	 */
	getTemplatesByCategory(category: WorkflowTemplate['category']): WorkflowTemplate[] {
		return this.getTemplates().filter(template => template.category === category)
	}

	/**
	 * Get templates by complexity
	 */
	getTemplatesByComplexity(complexity: WorkflowTemplate['complexity']): WorkflowTemplate[] {
		return this.getTemplates().filter(template => template.complexity === complexity)
	}

	/**
	 * Create a new custom template
	 */
	async createTemplate(template: Omit<WorkflowTemplate, 'id' | 'metadata'>): Promise<WorkflowTemplate> {
		const id = this.generateTemplateId()
		const fullTemplate: WorkflowTemplate = {
			...template,
			id,
			metadata: {
				author: 'user',
				version: '1.0.0',
				tags: template.category ? [template.category] : [],
				createdAt: new Date(),
				updatedAt: new Date()
			}
		}

		this.templates.set(id, fullTemplate)
		await this.saveTemplate(fullTemplate)

		this.eventManager.emit('template:created', {
			templateId: id,
			name: fullTemplate.name,
			category: fullTemplate.category
		})

		return fullTemplate
	}

	/**
	 * Update an existing template
	 */
	async updateTemplate(id: string, updates: Partial<WorkflowTemplate>): Promise<WorkflowTemplate | null> {
		const existingTemplate = this.templates.get(id)
		if (!existingTemplate) {
			return null
		}

		const updatedTemplate: WorkflowTemplate = {
			...existingTemplate,
			...updates,
			id, // Ensure ID doesn't change
			metadata: {
				...existingTemplate.metadata,
				...updates.metadata,
				updatedAt: new Date()
			}
		}

		this.templates.set(id, updatedTemplate)
		await this.saveTemplate(updatedTemplate)

		this.eventManager.emit('template:updated', {
			templateId: id,
			name: updatedTemplate.name,
			changes: Object.keys(updates)
		})

		return updatedTemplate
	}

	/**
	 * Delete a template
	 */
	async deleteTemplate(id: string): Promise<boolean> {
		const template = this.templates.get(id)
		if (!template) {
			return false
		}

		this.templates.delete(id)
		await this.deleteTemplateFile(id)

		this.eventManager.emit('template:deleted', {
			templateId: id,
			name: template.name
		})

		return true
	}

	/**
	 * Validate template parameters
	 */
	validateTemplateParameters(template: WorkflowTemplate, parameters: Record<string, any>): {
		valid: boolean
		errors: string[]
	} {
		const errors: string[] = []

		for (const param of template.parameters) {
			const value = parameters[param.name]

			// Check required parameters
			if (param.required && (value === undefined || value === null || value === '')) {
				errors.push(`Parameter '${param.name}' is required`)
				continue
			}

			// Skip validation if parameter is not provided and not required
			if (value === undefined || value === null) {
				continue
			}

			// Type validation
			if (!this.validateParameterType(param, value)) {
				errors.push(`Parameter '${param.name}' has invalid type. Expected ${param.type}`)
			}

			// Custom validation
			if (param.validation) {
				const validationErrors = this.validateParameterConstraints(param, value)
				errors.push(...validationErrors)
			}
		}

		return {
			valid: errors.length === 0,
			errors
		}
	}

	/**
	 * Generate a unique template ID
	 */
	private generateTemplateId(): string {
		return `wf_template_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
	}

	/**
	 * Save template to file system
	 */
	private async saveTemplate(template: WorkflowTemplate): Promise<void> {
		const templatesDir = path.join(this.workspaceRoot, '.kiro', 'templates')
		
		try {
			await fs.mkdir(templatesDir, { recursive: true })
		} catch (err) {
			// Directory might already exist
		}

		const templatePath = path.join(templatesDir, `${template.id}.json`)
		await fs.writeFile(templatePath, JSON.stringify(template, null, 2))
	}

	/**
	 * Delete template file
	 */
	private async deleteTemplateFile(templateId: string): Promise<void> {
		const templatePath = path.join(this.workspaceRoot, '.kiro', 'templates', `${templateId}.json`)
		
		try {
			await fs.unlink(templatePath)
		} catch (err) {
			// File might not exist
		}
	}

	/**
	 * Validate parameter type
	 */
	private validateParameterType(param: TemplateParameter, value: any): boolean {
		switch (param.type) {
			case 'string':
				return typeof value === 'string'
			case 'number':
				return typeof value === 'number' && !isNaN(value)
			case 'boolean':
				return typeof value === 'boolean'
			case 'select':
				return param.options ? param.options.includes(value) : true
			case 'multiselect':
				return Array.isArray(value) && (param.options ? value.every(v => param.options!.includes(v)) : true)
			default:
				return true
		}
	}

	/**
	 * Validate parameter constraints
	 */
	private validateParameterConstraints(param: TemplateParameter, value: any): string[] {
		const errors: string[] = []
		const validation = param.validation!

		if (validation.pattern && typeof value === 'string') {
			const regex = new RegExp(validation.pattern)
			if (!regex.test(value)) {
				errors.push(`Parameter '${param.name}' does not match required pattern`)
			}
		}

		if (validation.min !== undefined) {
			if (typeof value === 'number' && value < validation.min) {
				errors.push(`Parameter '${param.name}' must be at least ${validation.min}`)
			}
			if (typeof value === 'string' && value.length < validation.min) {
				errors.push(`Parameter '${param.name}' must be at least ${validation.min} characters`)
			}
		}

		if (validation.max !== undefined) {
			if (typeof value === 'number' && value > validation.max) {
				errors.push(`Parameter '${param.name}' must be at most ${validation.max}`)
			}
			if (typeof value === 'string' && value.length > validation.max) {
				errors.push(`Parameter '${param.name}' must be at most ${validation.max} characters`)
			}
		}

		return errors
	}
}