import { RequirementItem } from "../requirements/RequirementsManager"
import { PlanningSession, SpecificationDocument, SpecificationType, SpecificationSection, DiagramType } from "./PlanningManager"

export interface SpecificationTemplate {
	id: string
	name: string
	type: SpecificationType
	description: string
	sections: TemplateSection[]
	variables: TemplateVariable[]
	metadata: Record<string, any>
}

export interface TemplateSection {
	id: string
	title: string
	description: string
	required: boolean
	order: number
	subsections: TemplateSection[]
	contentTemplate: string
	variables: string[]
	diagrams: DiagramTemplate[]
}

export interface TemplateVariable {
	name: string
	type: 'string' | 'number' | 'boolean' | 'array' | 'object'
	description: string
	required: boolean
	defaultValue?: any
	validation?: string
}

export interface DiagramTemplate {
	type: DiagramType
	title: string
	description: string
	mermaidTemplate: string
	variables: string[]
}

export interface GenerationContext {
	requirements: RequirementItem[]
	planningSession: PlanningSession
	variables: Record<string, any>
	customSections?: SpecificationSection[]
}

export interface GenerationResult {
	success: boolean
	specification?: SpecificationDocument
	errors: string[]
	warnings: string[]
	suggestions: string[]
}

export class SpecificationGenerator {
	private templates: Map<string, SpecificationTemplate> = new Map()

	constructor() {
		this.initializeDefaultTemplates()
	}

	/**
	 * Generate specification document from template
	 */
	public generateSpecification(
		templateId: string,
		context: GenerationContext,
		customizations: {
			title?: string
			includeSections?: string[]
			excludeSections?: string[]
			variables?: Record<string, any>
		} = {}
	): GenerationResult {
		const template = this.templates.get(templateId)
		if (!template) {
			return {
				success: false,
				errors: [`Template ${templateId} not found`],
				warnings: [],
				suggestions: []
			}
		}

		const result: GenerationResult = {
			success: true,
			errors: [],
			warnings: [],
			suggestions: []
		}

		try {
			// Validate context and variables
			const validationResult = this.validateContext(template, context, customizations.variables)
			if (!validationResult.valid) {
				result.errors.push(...validationResult.errors)
				result.warnings.push(...validationResult.warnings)
			}

			// Generate content
			const specification = this.buildSpecification(template, context, customizations)
			result.specification = specification

			// Add suggestions for improvement
			result.suggestions = this.generateSuggestions(template, context, specification)

		} catch (error) {
			result.success = false
			result.errors.push(`Generation failed: ${error.message}`)
		}

		return result
	}

	/**
	 * Register custom template
	 */
	public registerTemplate(template: SpecificationTemplate): void {
		this.templates.set(template.id, template)
	}

	/**
	 * Get available templates
	 */
	public getAvailableTemplates(type?: SpecificationType): SpecificationTemplate[] {
		const templates = Array.from(this.templates.values())
		return type ? templates.filter(t => t.type === type) : templates
	}

	/**
	 * Generate API specification from requirements
	 */
	public generateAPISpecification(
		requirements: RequirementItem[],
		context: GenerationContext
	): GenerationResult {
		const apiRequirements = requirements.filter(req => 
			req.description.toLowerCase().includes('api') ||
			req.description.toLowerCase().includes('endpoint') ||
			req.description.toLowerCase().includes('service')
		)

		if (apiRequirements.length === 0) {
			return {
				success: false,
				errors: ['No API-related requirements found'],
				warnings: [],
				suggestions: ['Consider adding API requirements if this project needs web services']
			}
		}

		return this.generateSpecification('api-specification', {
			...context,
			requirements: apiRequirements
		})
	}

	/**
	 * Generate database schema from requirements
	 */
	public generateDatabaseSchema(
		requirements: RequirementItem[],
		context: GenerationContext
	): GenerationResult {
		const dataRequirements = requirements.filter(req => 
			req.description.toLowerCase().includes('data') ||
			req.description.toLowerCase().includes('store') ||
			req.description.toLowerCase().includes('persist') ||
			req.description.toLowerCase().includes('database')
		)

		if (dataRequirements.length === 0) {
			return {
				success: false,
				errors: ['No data-related requirements found'],
				warnings: [],
				suggestions: ['Consider adding data storage requirements if this project needs persistence']
			}
		}

		return this.generateSpecification('database-schema', {
			...context,
			requirements: dataRequirements
		})
	}

	/**
	 * Generate technical specification
	 */
	public generateTechnicalSpecification(
		requirements: RequirementItem[],
		context: GenerationContext,
		includeArchitecture: boolean = true
	): GenerationResult {
		const customizations = {
			variables: {
				includeArchitecture,
				projectComplexity: context.planningSession.metadata.complexity,
				projectType: context.planningSession.metadata.projectType
			}
		}

		return this.generateSpecification('technical-specification', context, customizations)
	}

	private validateContext(
		template: SpecificationTemplate,
		context: GenerationContext,
		customVariables?: Record<string, any>
	): { valid: boolean; errors: string[]; warnings: string[] } {
		const errors: string[] = []
		const warnings: string[] = []

		// Validate required variables
		const allVariables = { ...context.variables, ...customVariables }
		for (const variable of template.variables) {
			if (variable.required && !(variable.name in allVariables)) {
				errors.push(`Required variable '${variable.name}' is missing`)
			}

			if (variable.name in allVariables) {
				const value = allVariables[variable.name]
				if (!this.validateVariableType(value, variable.type)) {
					errors.push(`Variable '${variable.name}' has invalid type. Expected ${variable.type}`)
				}

				if (variable.validation && !this.validateVariableValue(value, variable.validation)) {
					warnings.push(`Variable '${variable.name}' failed validation: ${variable.validation}`)
				}
			}
		}

		// Validate requirements
		if (context.requirements.length === 0) {
			warnings.push('No requirements provided - specification may be incomplete')
		}

		return {
			valid: errors.length === 0,
			errors,
			warnings
		}
	}

	private buildSpecification(
		template: SpecificationTemplate,
		context: GenerationContext,
		customizations: any
	): SpecificationDocument {
		const allVariables = {
			...context.variables,
			...customizations.variables,
			// Built-in variables
			projectName: context.planningSession.name,
			projectDescription: context.planningSession.description,
			requirements: context.requirements,
			timestamp: new Date().toISOString(),
			version: '1.0.0'
		}

		// Build sections
		const sections = this.buildSections(template.sections, context, allVariables, customizations)

		// Generate main content
		const content = this.generateMainContent(template, context, allVariables)

		return {
			id: `spec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
			name: customizations.title || `${template.name} - ${context.planningSession.name}`,
			type: template.type,
			content,
			sections,
			version: 1,
			status: 'draft',
			reviewers: [],
			approvals: [],
			lastModified: new Date()
		}
	}

	private buildSections(
		templateSections: TemplateSection[],
		context: GenerationContext,
		variables: Record<string, any>,
		customizations: any
	): SpecificationSection[] {
		const sections: SpecificationSection[] = []

		for (const templateSection of templateSections) {
			// Skip excluded sections
			if (customizations.excludeSections?.includes(templateSection.id)) {
				continue
			}

			// Include only specified sections if provided
			if (customizations.includeSections && !customizations.includeSections.includes(templateSection.id)) {
				continue
			}

			const section: SpecificationSection = {
				id: templateSection.id,
				title: this.processTemplate(templateSection.title, variables),
				content: this.processTemplate(templateSection.contentTemplate, variables),
				subsections: this.buildSections(templateSection.subsections, context, variables, customizations),
				requirements: this.extractRelevantRequirements(templateSection, context.requirements),
				diagrams: this.buildDiagrams(templateSection.diagrams, variables)
			}

			sections.push(section)
		}

		return sections.sort((a, b) => {
			const orderA = templateSections.find(t => t.id === a.id)?.order || 0
			const orderB = templateSections.find(t => t.id === b.id)?.order || 0
			return orderA - orderB
		})
	}

	private buildDiagrams(
		diagramTemplates: DiagramTemplate[],
		variables: Record<string, any>
	): any[] {
		return diagramTemplates.map(template => ({
			id: `diagram_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
			type: template.type,
			title: this.processTemplate(template.title, variables),
			description: this.processTemplate(template.description, variables),
			mermaidCode: this.processTemplate(template.mermaidTemplate, variables)
		}))
	}

	private processTemplate(template: string, variables: Record<string, any>): string {
		let processed = template

		// Replace variables
		for (const [key, value] of Object.entries(variables)) {
			const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g')
			processed = processed.replace(regex, this.formatValue(value))
		}

		// Process conditional blocks
		processed = this.processConditionals(processed, variables)

		// Process loops
		processed = this.processLoops(processed, variables)

		return processed
	}

	private processConditionals(content: string, variables: Record<string, any>): string {
		const conditionalRegex = /\{\{#if\s+(.+?)\}\}([\s\S]*?)\{\{\/if\}\}/g
		
		return content.replace(conditionalRegex, (match, condition, block) => {
			try {
				const result = this.evaluateCondition(condition, variables)
				return result ? block : ''
			} catch (error) {
				console.warn(`Failed to evaluate condition: ${condition}`, error)
				return ''
			}
		})
	}

	private processLoops(content: string, variables: Record<string, any>): string {
		const loopRegex = /\{\{#each\s+(.+?)\s+as\s+(.+?)\}\}([\s\S]*?)\{\{\/each\}\}/g
		
		return content.replace(loopRegex, (match, arrayName, itemName, block) => {
			try {
				const array = variables[arrayName]
				if (!Array.isArray(array)) {
					return ''
				}

				return array.map(item => {
					const itemVariables = { ...variables, [itemName]: item }
					return this.processTemplate(block, itemVariables)
				}).join('')
			} catch (error) {
				console.warn(`Failed to process loop: ${arrayName}`, error)
				return ''
			}
		})
	}

	private evaluateCondition(condition: string, variables: Record<string, any>): boolean {
		try {
			// Simple condition evaluation - in production, use a proper expression evaluator
			const processedCondition = condition.replace(/\b(\w+)\b/g, (match) => {
				if (match in variables) {
					return JSON.stringify(variables[match])
				}
				return match
			})
			return eval(processedCondition)
		} catch (error) {
			return false
		}
	}

	private formatValue(value: any): string {
		if (Array.isArray(value)) {
			return value.map(item => `- ${item}`).join('\n')
		}
		if (typeof value === 'object' && value !== null) {
			return JSON.stringify(value, null, 2)
		}
		return String(value)
	}

	private extractRelevantRequirements(
		section: TemplateSection,
		requirements: RequirementItem[]
	): string[] {
		// Simple keyword matching - can be enhanced with NLP
		const keywords = section.title.toLowerCase().split(' ')
		
		return requirements
			.filter(req => {
				const description = req.description.toLowerCase()
				return keywords.some(keyword => description.includes(keyword))
			})
			.map(req => req.id)
	}

	private generateMainContent(
		template: SpecificationTemplate,
		context: GenerationContext,
		variables: Record<string, any>
	): string {
		let content = `# ${variables.projectName} - ${template.name}\n\n`
		content += `**Generated:** ${variables.timestamp}\n`
		content += `**Version:** ${variables.version}\n\n`
		content += `## Overview\n\n${variables.projectDescription}\n\n`
		
		if (context.requirements.length > 0) {
			content += `## Requirements Summary\n\n`
			content += `This specification addresses ${context.requirements.length} requirements:\n\n`
			context.requirements.forEach((req, index) => {
				content += `${index + 1}. **${req.title || req.description}** (${req.priority})\n`
			})
			content += '\n'
		}

		return content
	}

	private generateSuggestions(
		template: SpecificationTemplate,
		context: GenerationContext,
		specification: SpecificationDocument
	): string[] {
		const suggestions: string[] = []

		// Check for missing sections
		const requiredSections = template.sections.filter(s => s.required)
		const generatedSectionIds = specification.sections.map(s => s.id)
		const missingSections = requiredSections.filter(s => !generatedSectionIds.includes(s.id))

		if (missingSections.length > 0) {
			suggestions.push(`Consider adding missing sections: ${missingSections.map(s => s.title).join(', ')}`)
		}

		// Check for empty sections
		const emptySections = specification.sections.filter(s => !s.content.trim())
		if (emptySections.length > 0) {
			suggestions.push(`Some sections are empty and may need content: ${emptySections.map(s => s.title).join(', ')}`)
		}

		// Check for diagrams
		const sectionsWithDiagrams = specification.sections.filter(s => s.diagrams.length > 0)
		if (sectionsWithDiagrams.length === 0) {
			suggestions.push('Consider adding diagrams to illustrate the architecture and design')
		}

		return suggestions
	}

	private validateVariableType(value: any, expectedType: string): boolean {
		switch (expectedType) {
			case 'string': return typeof value === 'string'
			case 'number': return typeof value === 'number'
			case 'boolean': return typeof value === 'boolean'
			case 'array': return Array.isArray(value)
			case 'object': return typeof value === 'object' && !Array.isArray(value)
			default: return true
		}
	}

	private validateVariableValue(value: any, validation: string): boolean {
		try {
			return eval(`(function(value) { return ${validation}; })`)(value)
		} catch (error) {
			return false
		}
	}

	private initializeDefaultTemplates(): void {
		// Technical Specification Template
		this.registerTemplate({
			id: 'technical-specification',
			name: 'Technical Specification',
			type: SpecificationType.Technical,
			description: 'Comprehensive technical specification document',
			sections: [
				{
					id: 'introduction',
					title: 'Introduction',
					description: 'Project introduction and overview',
					required: true,
					order: 1,
					subsections: [],
					contentTemplate: `## Purpose\n\nThis document provides a comprehensive technical specification for {{projectName}}.\n\n## Scope\n\n{{projectDescription}}\n\n## Audience\n\nThis document is intended for developers, architects, and technical stakeholders.`,
					variables: ['projectName', 'projectDescription'],
					diagrams: []
				},
				{
					id: 'architecture',
					title: 'System Architecture',
					description: 'High-level system architecture',
					required: true,
					order: 2,
					subsections: [],
					contentTemplate: `## Architecture Overview\n\n{{#if includeArchitecture}}The system follows a {{projectType}} architecture pattern.\n\n### Components\n\n{{#each components as component}}- **{{component.name}}**: {{component.description}}\n{{/each}}\n\n### Data Flow\n\nData flows through the system as follows:\n\n1. Input validation\n2. Business logic processing\n3. Data persistence\n4. Response generation{{/if}}`,
					variables: ['includeArchitecture', 'projectType', 'components'],
					diagrams: [
						{
							type: DiagramType.Architecture,
							title: 'System Architecture',
							description: 'High-level system architecture diagram',
							mermaidTemplate: `graph TB\n    A[Client] --> B[API Gateway]\n    B --> C[{{projectName}} Service]\n    C --> D[Database]\n    C --> E[External Services]`,
							variables: ['projectName']
						}
					]
				},
				{
					id: 'requirements',
					title: 'Functional Requirements',
					description: 'Detailed functional requirements',
					required: true,
					order: 3,
					subsections: [],
					contentTemplate: `## Functional Requirements\n\n{{#each requirements as req}}### {{req.title}}\n\n**Priority:** {{req.priority}}\n\n**Description:** {{req.description}}\n\n**Acceptance Criteria:**\n{{#each req.acceptanceCriteria as criteria}}- {{criteria}}\n{{/each}}\n\n{{/each}}`,
					variables: ['requirements'],
					diagrams: []
				}
			],
			variables: [
				{
					name: 'projectName',
					type: 'string',
					description: 'Name of the project',
					required: true
				},
				{
					name: 'projectDescription',
					type: 'string',
					description: 'Description of the project',
					required: true
				},
				{
					name: 'includeArchitecture',
					type: 'boolean',
					description: 'Whether to include architecture section',
					required: false,
					defaultValue: true
				}
			],
			metadata: {
				category: 'technical',
				complexity: 'medium'
			}
		})

		// API Specification Template
		this.registerTemplate({
			id: 'api-specification',
			name: 'API Specification',
			type: SpecificationType.API,
			description: 'RESTful API specification document',
			sections: [
				{
					id: 'overview',
					title: 'API Overview',
					description: 'API overview and general information',
					required: true,
					order: 1,
					subsections: [],
					contentTemplate: `## API Overview\n\nThe {{projectName}} API provides programmatic access to {{projectDescription}}.\n\n## Base URL\n\n\`\`\`\n{{baseUrl || 'https://api.example.com/v1'}}\n\`\`\`\n\n## Authentication\n\n{{authMethod || 'Bearer token authentication is required for all endpoints.'}}`,
					variables: ['projectName', 'projectDescription', 'baseUrl', 'authMethod'],
					diagrams: []
				},
				{
					id: 'endpoints',
					title: 'API Endpoints',
					description: 'Detailed endpoint specifications',
					required: true,
					order: 2,
					subsections: [],
					contentTemplate: `## Endpoints\n\n{{#each endpoints as endpoint}}### {{endpoint.method}} {{endpoint.path}}\n\n**Description:** {{endpoint.description}}\n\n**Parameters:**\n{{#each endpoint.parameters as param}}- \`{{param.name}}\` ({{param.type}}) - {{param.description}}\n{{/each}}\n\n**Response:**\n\`\`\`json\n{{endpoint.responseExample}}\n\`\`\`\n\n{{/each}}`,
					variables: ['endpoints'],
					diagrams: []
				}
			],
			variables: [
				{
					name: 'projectName',
					type: 'string',
					description: 'Name of the API project',
					required: true
				},
				{
					name: 'baseUrl',
					type: 'string',
					description: 'Base URL for the API',
					required: false
				},
				{
					name: 'endpoints',
					type: 'array',
					description: 'Array of API endpoints',
					required: true
				}
			],
			metadata: {
				category: 'api',
				format: 'openapi'
			}
		})

		// Database Schema Template
		this.registerTemplate({
			id: 'database-schema',
			name: 'Database Schema',
			type: SpecificationType.Database,
			description: 'Database schema specification',
			sections: [
				{
					id: 'overview',
					title: 'Database Overview',
					description: 'Database overview and design principles',
					required: true,
					order: 1,
					subsections: [],
					contentTemplate: `## Database Overview\n\nThe {{projectName}} database stores and manages data for {{projectDescription}}.\n\n## Database Type\n\n{{databaseType || 'Relational Database (PostgreSQL)'}}\n\n## Design Principles\n\n- Normalization to reduce data redundancy\n- Proper indexing for performance\n- Foreign key constraints for data integrity\n- Audit trails for critical data`,
					variables: ['projectName', 'projectDescription', 'databaseType'],
					diagrams: []
				},
				{
					id: 'tables',
					title: 'Table Definitions',
					description: 'Detailed table schemas',
					required: true,
					order: 2,
					subsections: [],
					contentTemplate: `## Tables\n\n{{#each tables as table}}### {{table.name}}\n\n**Description:** {{table.description}}\n\n**Columns:**\n\n| Column | Type | Constraints | Description |\n|--------|------|-------------|-------------|\n{{#each table.columns as column}}| {{column.name}} | {{column.type}} | {{column.constraints}} | {{column.description}} |\n{{/each}}\n\n{{/each}}`,
					variables: ['tables'],
					diagrams: [
						{
							type: DiagramType.Database,
							title: 'Entity Relationship Diagram',
							description: 'Database entity relationships',
							mermaidTemplate: `erDiagram\n{{#each tables as table}}    {{table.name}} {\n{{#each table.columns as column}}        {{column.type}} {{column.name}}\n{{/each}}    }\n{{/each}}`,
							variables: ['tables']
						}
					]
				}
			],
			variables: [
				{
					name: 'projectName',
					type: 'string',
					description: 'Name of the project',
					required: true
				},
				{
					name: 'databaseType',
					type: 'string',
					description: 'Type of database system',
					required: false
				},
				{
					name: 'tables',
					type: 'array',
					description: 'Array of database tables',
					required: true
				}
			],
			metadata: {
				category: 'database',
				format: 'sql'
			}
		})
	}
}