import * as vscode from "vscode"
import * as path from "path"
import * as fs from "fs/promises"
import { fileExistsAtPath } from "../../utils/fs"
import { PlanningManager, PlanningSession, SpecificationDocument } from "../planning/PlanningManager"
import { RequirementsManager, RequirementItem } from "../requirements/RequirementsManager"
import { WorkflowContextManager, WorkflowContext } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"

export interface CodeGenerationContext {
	planningSession?: PlanningSession
	requirements: RequirementItem[]
	specifications: SpecificationDocument[]
	workflowContext: WorkflowContext
	targetLanguage: string
	targetFramework?: string
	codeStyle: CodeStyle
	generationOptions: GenerationOptions
}

export interface CodeStyle {
	indentation: 'tabs' | 'spaces'
	indentSize: number
	lineEnding: 'lf' | 'crlf'
	maxLineLength: number
	naming: NamingConvention
	formatting: FormattingRules
}

export interface NamingConvention {
	classes: 'PascalCase' | 'camelCase' | 'snake_case'
	functions: 'camelCase' | 'snake_case' | 'PascalCase'
	variables: 'camelCase' | 'snake_case'
	constants: 'UPPER_CASE' | 'camelCase'
	files: 'kebab-case' | 'camelCase' | 'PascalCase' | 'snake_case'
}

export interface FormattingRules {
	bracketStyle: 'allman' | 'k&r' | 'stroustrup'
	spaceBeforeParentheses: boolean
	spaceInsideParentheses: boolean
	spaceAroundOperators: boolean
	trailingCommas: boolean
}

export interface GenerationOptions {
	includeComments: boolean
	includeDocumentation: boolean
	includeTests: boolean
	includeValidation: boolean
	includeErrorHandling: boolean
	includeLogging: boolean
	optimizeForPerformance: boolean
	followBestPractices: boolean
}

export interface CodeTemplate {
	id: string
	name: string
	language: string
	framework?: string
	description: string
	template: string
	variables: TemplateVariable[]
	dependencies: string[]
	metadata: TemplateMetadata
}

export interface TemplateVariable {
	name: string
	type: 'string' | 'number' | 'boolean' | 'array' | 'object'
	description: string
	required: boolean
	defaultValue?: any
	validation?: string
}

export interface TemplateMetadata {
	category: string
	complexity: 'simple' | 'medium' | 'complex'
	estimatedLines: number
	requiredSkills: string[]
	tags: string[]
}

export interface GeneratedCode {
	id: string
	name: string
	language: string
	framework?: string
	content: string
	filePath: string
	dependencies: string[]
	tests?: GeneratedTest[]
	documentation?: string
	metadata: CodeMetadata
	createdAt: Date
	updatedAt: Date
}

export interface GeneratedTest {
	id: string
	name: string
	type: 'unit' | 'integration' | 'e2e'
	content: string
	filePath: string
	dependencies: string[]
}

export interface CodeMetadata {
	generatedFrom: string[]
	requirements: string[]
	specifications: string[]
	estimatedComplexity: number
	linesOfCode: number
	maintainabilityIndex: number
	testCoverage?: number
	qualityScore: number
}

export interface ValidationResult {
	valid: boolean
	errors: ValidationError[]
	warnings: ValidationWarning[]
	suggestions: string[]
	metrics: CodeMetrics
}

export interface ValidationError {
	type: 'syntax' | 'logic' | 'style' | 'security' | 'performance'
	line: number
	column: number
	message: string
	severity: 'error' | 'warning' | 'info'
	rule?: string
}

export interface ValidationWarning {
	type: 'style' | 'performance' | 'maintainability' | 'security'
	line: number
	column: number
	message: string
	suggestion: string
	rule?: string
}

export interface CodeMetrics {
	linesOfCode: number
	cyclomaticComplexity: number
	maintainabilityIndex: number
	technicalDebt: number
	duplicateLines: number
	testCoverage: number
}

export class ContextAwareCodeGenerator {
	private static instance: ContextAwareCodeGenerator
	private workspaceRoot: string
	private planningManager: PlanningManager
	private requirementsManager: RequirementsManager
	private workflowContextManager: WorkflowContextManager
	private eventManager: EventManager
	private templates: Map<string, CodeTemplate> = new Map()
	private generatedCode: Map<string, GeneratedCode> = new Map()

	private constructor(workspaceRoot: string, context: vscode.ExtensionContext) {
		this.workspaceRoot = workspaceRoot
		this.planningManager = PlanningManager.getInstance(context, workspaceRoot)
		this.requirementsManager = RequirementsManager.getInstance(workspaceRoot)
		this.workflowContextManager = WorkflowContextManager.getInstance()
		this.eventManager = EventManager.getInstance()
		
		this.initializeDefaultTemplates()
	}

	public static getInstance(workspaceRoot: string, context: vscode.ExtensionContext): ContextAwareCodeGenerator {
		if (!ContextAwareCodeGenerator.instance) {
			ContextAwareCodeGenerator.instance = new ContextAwareCodeGenerator(workspaceRoot, context)
		}
		return ContextAwareCodeGenerator.instance
	}

	/**
	 * Generate code from specifications and requirements
	 */
	public async generateCode(
		templateId: string,
		context: CodeGenerationContext,
		outputPath: string
	): Promise<GeneratedCode> {
		const template = this.templates.get(templateId)
		if (!template) {
			throw new Error(`Template ${templateId} not found`)
		}

		// Validate context
		await this.validateGenerationContext(context)

		// Extract variables from context
		const variables = await this.extractVariables(context, template)

		// Generate code content
		const content = await this.processTemplate(template.template, variables, context)

		// Generate tests if requested
		let tests: GeneratedTest[] = []
		if (context.generationOptions.includeTests) {
			tests = await this.generateTests(content, context, template)
		}

		// Generate documentation if requested
		let documentation: string | undefined
		if (context.generationOptions.includeDocumentation) {
			documentation = await this.generateDocumentation(content, context, template)
		}

		// Calculate metrics
		const metrics = await this.calculateCodeMetrics(content)

		const generatedCode: GeneratedCode = {
			id: this.generateCodeId(),
			name: path.basename(outputPath, path.extname(outputPath)),
			language: template.language,
			framework: template.framework,
			content,
			filePath: outputPath,
			dependencies: template.dependencies,
			tests,
			documentation,
			metadata: {
				generatedFrom: [templateId],
				requirements: context.requirements.map(r => r.id),
				specifications: context.specifications.map(s => s.id),
				estimatedComplexity: template.metadata.complexity === 'simple' ? 1 : template.metadata.complexity === 'medium' ? 2 : 3,
				linesOfCode: metrics.linesOfCode,
				maintainabilityIndex: metrics.maintainabilityIndex,
				testCoverage: metrics.testCoverage,
				qualityScore: this.calculateQualityScore(metrics)
			},
			createdAt: new Date(),
			updatedAt: new Date()
		}

		// Store generated code
		this.generatedCode.set(generatedCode.id, generatedCode)

		// Write to file system
		await this.writeGeneratedCode(generatedCode)

		// Emit event
		this.eventManager.emitLifecycleEvent('code:generated', {
			codeId: generatedCode.id,
			templateId,
			language: template.language,
			linesOfCode: metrics.linesOfCode,
			filePath: outputPath
		}, 'code_generator')

		return generatedCode
	}

	/**
	 * Generate code from planning session
	 */
	public async generateFromPlanningSession(
		sessionId: string,
		templateId: string,
		outputPath: string,
		options: Partial<GenerationOptions> = {}
	): Promise<GeneratedCode> {
		const planningSession = await this.planningManager.getSession(sessionId)
		if (!planningSession) {
			throw new Error(`Planning session ${sessionId} not found`)
		}

		// Get requirements if linked
		let requirements: RequirementItem[] = []
		if (planningSession.requirementsSessionId) {
			const reqSession = await this.requirementsManager.getSession(planningSession.requirementsSessionId)
			if (reqSession) {
				requirements = reqSession.requirements
			}
		}

		// Get workflow context
		const workflowContext = await this.workflowContextManager.getContext()

		const context: CodeGenerationContext = {
			planningSession,
			requirements,
			specifications: planningSession.specifications,
			workflowContext,
			targetLanguage: 'typescript', // Default, should be configurable
			codeStyle: this.getDefaultCodeStyle(),
			generationOptions: {
				...this.getDefaultGenerationOptions(),
				...options
			}
		}

		return await this.generateCode(templateId, context, outputPath)
	}

	/**
	 * Validate generated code against specifications
	 */
	public async validateCode(codeId: string): Promise<ValidationResult> {
		const code = this.generatedCode.get(codeId)
		if (!code) {
			throw new Error(`Generated code ${codeId} not found`)
		}

		const result: ValidationResult = {
			valid: true,
			errors: [],
			warnings: [],
			suggestions: [],
			metrics: await this.calculateCodeMetrics(code.content)
		}

		// Syntax validation
		const syntaxErrors = await this.validateSyntax(code.content, code.language)
		result.errors.push(...syntaxErrors)

		// Style validation
		const styleWarnings = await this.validateStyle(code.content, code.language)
		result.warnings.push(...styleWarnings)

		// Security validation
		const securityIssues = await this.validateSecurity(code.content, code.language)
		result.errors.push(...securityIssues.filter(i => i.severity === 'error'))
		result.warnings.push(...securityIssues.filter(i => i.severity === 'warning'))

		// Performance validation
		const performanceWarnings = await this.validatePerformance(code.content, code.language)
		result.warnings.push(...performanceWarnings)

		// Generate suggestions
		result.suggestions = this.generateCodeSuggestions(result.errors, result.warnings, result.metrics)

		result.valid = result.errors.length === 0

		return result
	}

	/**
	 * Update generated code based on specification changes
	 */
	public async updateCodeFromSpecifications(
		codeId: string,
		updatedSpecifications: SpecificationDocument[]
	): Promise<GeneratedCode> {
		const code = this.generatedCode.get(codeId)
		if (!code) {
			throw new Error(`Generated code ${codeId} not found`)
		}

		// Analyze changes in specifications
		const changes = this.analyzeSpecificationChanges(
			code.metadata.specifications,
			updatedSpecifications.map(s => s.id)
		)

		if (changes.length === 0) {
			return code // No changes needed
		}

		// Re-generate code with updated specifications
		const template = Array.from(this.templates.values()).find(t => 
			code.metadata.generatedFrom.includes(t.id)
		)

		if (!template) {
			throw new Error('Original template not found for code regeneration')
		}

		// Create updated context
		const workflowContext = await this.workflowContextManager.getContext()
		const context: CodeGenerationContext = {
			requirements: [], // Would need to get from original context
			specifications: updatedSpecifications,
			workflowContext,
			targetLanguage: code.language,
			codeStyle: this.getDefaultCodeStyle(),
			generationOptions: this.getDefaultGenerationOptions()
		}

		// Generate updated code
		const updatedCode = await this.generateCode(template.id, context, code.filePath)

		// Update metadata
		updatedCode.id = code.id // Keep same ID
		updatedCode.metadata.specifications = updatedSpecifications.map(s => s.id)
		updatedCode.updatedAt = new Date()

		// Store updated code
		this.generatedCode.set(updatedCode.id, updatedCode)

		// Emit event
		this.eventManager.emitLifecycleEvent('code:updated', {
			codeId: updatedCode.id,
			changes: changes.length,
			linesOfCode: updatedCode.metadata.linesOfCode
		}, 'code_generator')

		return updatedCode
	}

	/**
	 * Get code generation templates
	 */
	public getAvailableTemplates(language?: string, framework?: string): CodeTemplate[] {
		const templates = Array.from(this.templates.values())
		
		return templates.filter(template => {
			if (language && template.language !== language) return false
			if (framework && template.framework !== framework) return false
			return true
		})
	}

	/**
	 * Register a new code template
	 */
	public registerTemplate(template: CodeTemplate): void {
		this.templates.set(template.id, template)
	}

	private async validateGenerationContext(context: CodeGenerationContext): Promise<void> {
		if (!context.targetLanguage) {
			throw new Error('Target language is required')
		}

		if (context.requirements.length === 0 && context.specifications.length === 0) {
			throw new Error('At least one requirement or specification is required')
		}
	}

	private async extractVariables(
		context: CodeGenerationContext,
		template: CodeTemplate
	): Promise<Record<string, any>> {
		const variables: Record<string, any> = {}

		// Extract from requirements
		if (context.requirements.length > 0) {
			variables.requirements = context.requirements
			variables.requirementCount = context.requirements.length
			variables.primaryRequirement = context.requirements[0]
		}

		// Extract from specifications
		if (context.specifications.length > 0) {
			variables.specifications = context.specifications
			variables.specificationCount = context.specifications.length
			variables.primarySpecification = context.specifications[0]
		}

		// Extract from planning session
		if (context.planningSession) {
			variables.projectName = context.planningSession.name
			variables.projectDescription = context.planningSession.description
			variables.projectType = context.planningSession.metadata.projectType
			variables.complexity = context.planningSession.metadata.complexity
		}

		// Extract from workflow context
		variables.workflowPhase = context.workflowContext.currentPhase
		variables.workflowState = context.workflowContext.state

		// Add generation options
		variables.includeComments = context.generationOptions.includeComments
		variables.includeDocumentation = context.generationOptions.includeDocumentation
		variables.includeTests = context.generationOptions.includeTests

		// Add language and framework
		variables.language = context.targetLanguage
		variables.framework = context.targetFramework

		// Add timestamp
		variables.timestamp = new Date().toISOString()

		return variables
	}

	private async processTemplate(
		template: string,
		variables: Record<string, any>,
		context: CodeGenerationContext
	): Promise<string> {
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

		// Apply code style formatting
		processed = await this.applyCodeStyle(processed, context.codeStyle, context.targetLanguage)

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
					return this.processTemplate(block, itemVariables, {} as CodeGenerationContext)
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
			return value.map(item => typeof item === 'object' ? JSON.stringify(item) : String(item)).join(', ')
		}
		if (typeof value === 'object' && value !== null) {
			return JSON.stringify(value, null, 2)
		}
		return String(value)
	}

	private async applyCodeStyle(
		content: string,
		style: CodeStyle,
		language: string
	): Promise<string> {
		// This is a simplified implementation
		// In a real system, you'd use language-specific formatters
		
		let formatted = content

		// Apply indentation
		if (style.indentation === 'spaces') {
			const spaces = ' '.repeat(style.indentSize)
			formatted = formatted.replace(/\t/g, spaces)
		}

		// Apply line endings
		if (style.lineEnding === 'crlf') {
			formatted = formatted.replace(/\n/g, '\r\n')
		}

		// Apply max line length (simplified)
		const lines = formatted.split('\n')
		const wrappedLines = lines.map(line => {
			if (line.length > style.maxLineLength) {
				// Simple line wrapping - in practice, you'd use proper formatters
				return line.substring(0, style.maxLineLength) + '\n' + 
				       ' '.repeat(style.indentSize) + line.substring(style.maxLineLength)
			}
			return line
		})

		return wrappedLines.join('\n')
	}

	private async generateTests(
		content: string,
		context: CodeGenerationContext,
		template: CodeTemplate
	): Promise<GeneratedTest[]> {
		const tests: GeneratedTest[] = []

		// Extract functions/classes from content for test generation
		const functions = this.extractFunctions(content, context.targetLanguage)
		
		for (const func of functions) {
			const test: GeneratedTest = {
				id: this.generateTestId(),
				name: `${func.name}.test`,
				type: 'unit',
				content: this.generateTestContent(func, context),
				filePath: `${func.name}.test.${this.getFileExtension(context.targetLanguage)}`,
				dependencies: ['jest'] // Default test framework
			}
			tests.push(test)
		}

		return tests
	}

	private async generateDocumentation(
		content: string,
		context: CodeGenerationContext,
		template: CodeTemplate
	): Promise<string> {
		let documentation = `# ${template.name}\n\n`
		documentation += `${template.description}\n\n`
		
		if (context.planningSession) {
			documentation += `## Project: ${context.planningSession.name}\n\n`
			documentation += `${context.planningSession.description}\n\n`
		}

		documentation += `## Generated Code\n\n`
		documentation += `- **Language:** ${context.targetLanguage}\n`
		documentation += `- **Framework:** ${context.targetFramework || 'None'}\n`
		documentation += `- **Generated:** ${new Date().toISOString()}\n\n`

		if (context.requirements.length > 0) {
			documentation += `## Requirements\n\n`
			context.requirements.forEach((req, index) => {
				documentation += `${index + 1}. ${req.description}\n`
			})
			documentation += '\n'
		}

		// Extract and document functions/classes
		const functions = this.extractFunctions(content, context.targetLanguage)
		if (functions.length > 0) {
			documentation += `## Functions\n\n`
			functions.forEach(func => {
				documentation += `### ${func.name}\n\n`
				documentation += `${func.description || 'No description available'}\n\n`
				if (func.parameters.length > 0) {
					documentation += `**Parameters:**\n`
					func.parameters.forEach(param => {
						documentation += `- \`${param.name}\` (${param.type}): ${param.description || 'No description'}\n`
					})
					documentation += '\n'
				}
			})
		}

		return documentation
	}

	private async calculateCodeMetrics(content: string): Promise<CodeMetrics> {
		const lines = content.split('\n')
		const nonEmptyLines = lines.filter(line => line.trim().length > 0)
		
		return {
			linesOfCode: nonEmptyLines.length,
			cyclomaticComplexity: this.calculateCyclomaticComplexity(content),
			maintainabilityIndex: this.calculateMaintainabilityIndex(content),
			technicalDebt: 0, // Would need more sophisticated analysis
			duplicateLines: this.calculateDuplicateLines(lines),
			testCoverage: 0 // Would need test execution
		}
	}

	private calculateCyclomaticComplexity(content: string): number {
		// Simplified cyclomatic complexity calculation
		const complexityKeywords = ['if', 'else', 'while', 'for', 'switch', 'case', 'catch', '&&', '||']
		let complexity = 1 // Base complexity

		for (const keyword of complexityKeywords) {
			const regex = new RegExp(`\\b${keyword}\\b`, 'g')
			const matches = content.match(regex)
			if (matches) {
				complexity += matches.length
			}
		}

		return complexity
	}

	private calculateMaintainabilityIndex(content: string): number {
		// Simplified maintainability index (0-100, higher is better)
		const linesOfCode = content.split('\n').filter(line => line.trim().length > 0).length
		const cyclomaticComplexity = this.calculateCyclomaticComplexity(content)
		
		// Simplified formula
		const maintainabilityIndex = Math.max(0, 
			100 - (cyclomaticComplexity * 2) - (linesOfCode * 0.1)
		)

		return Math.round(maintainabilityIndex)
	}

	private calculateDuplicateLines(lines: string[]): number {
		const lineMap = new Map<string, number>()
		let duplicates = 0

		for (const line of lines) {
			const trimmed = line.trim()
			if (trimmed.length > 0) {
				const count = lineMap.get(trimmed) || 0
				lineMap.set(trimmed, count + 1)
				if (count === 1) {
					duplicates += 2 // First duplicate found
				} else if (count > 1) {
					duplicates += 1 // Additional duplicate
				}
			}
		}

		return duplicates
	}

	private calculateQualityScore(metrics: CodeMetrics): number {
		// Calculate overall quality score (0-100)
		const complexityScore = Math.max(0, 100 - (metrics.cyclomaticComplexity * 5))
		const maintainabilityScore = metrics.maintainabilityIndex
		const duplicateScore = Math.max(0, 100 - (metrics.duplicateLines * 2))
		
		return Math.round((complexityScore + maintainabilityScore + duplicateScore) / 3)
	}

	private async validateSyntax(content: string, language: string): Promise<ValidationError[]> {
		// This would integrate with language-specific syntax validators
		// For now, return empty array
		return []
	}

	private async validateStyle(content: string, language: string): Promise<ValidationWarning[]> {
		// This would integrate with language-specific style checkers
		// For now, return empty array
		return []
	}

	private async validateSecurity(content: string, language: string): Promise<ValidationError[]> {
		// This would integrate with security analysis tools
		// For now, return empty array
		return []
	}

	private async validatePerformance(content: string, language: string): Promise<ValidationWarning[]> {
		// This would integrate with performance analysis tools
		// For now, return empty array
		return []
	}

	private generateCodeSuggestions(
		errors: ValidationError[],
		warnings: ValidationWarning[],
		metrics: CodeMetrics
	): string[] {
		const suggestions: string[] = []

		if (errors.length > 0) {
			suggestions.push(`Fix ${errors.length} syntax/logic error(s)`)
		}

		if (warnings.length > 0) {
			suggestions.push(`Address ${warnings.length} style/performance warning(s)`)
		}

		if (metrics.cyclomaticComplexity > 10) {
			suggestions.push('Consider refactoring to reduce cyclomatic complexity')
		}

		if (metrics.maintainabilityIndex < 50) {
			suggestions.push('Improve code maintainability by simplifying complex functions')
		}

		if (metrics.duplicateLines > 10) {
			suggestions.push('Reduce code duplication by extracting common functionality')
		}

		return suggestions
	}

	private extractFunctions(content: string, language: string): any[] {
		// This would use language-specific parsers to extract functions
		// For now, return empty array
		return []
	}

	private generateTestContent(func: any, context: CodeGenerationContext): string {
		// Generate basic test template
		return `describe('${func.name}', () => {
  it('should work correctly', () => {
    // TODO: Implement test
    expect(true).toBe(true);
  });
});`
	}

	private getFileExtension(language: string): string {
		const extensions: Record<string, string> = {
			'typescript': 'ts',
			'javascript': 'js',
			'python': 'py',
			'java': 'java',
			'csharp': 'cs',
			'go': 'go',
			'rust': 'rs'
		}
		return extensions[language] || 'txt'
	}

	private analyzeSpecificationChanges(
		originalSpecs: string[],
		updatedSpecs: string[]
	): string[] {
		// Simple change detection - in practice, you'd do semantic analysis
		const changes: string[] = []
		
		const added = updatedSpecs.filter(spec => !originalSpecs.includes(spec))
		const removed = originalSpecs.filter(spec => !updatedSpecs.includes(spec))
		
		if (added.length > 0) {
			changes.push(`Added ${added.length} specification(s)`)
		}
		
		if (removed.length > 0) {
			changes.push(`Removed ${removed.length} specification(s)`)
		}

		return changes
	}

	private async writeGeneratedCode(code: GeneratedCode): Promise<void> {
		try {
			const fullPath = path.join(this.workspaceRoot, code.filePath)
			await this.ensureDirectoryExists(path.dirname(fullPath))
			await fs.writeFile(fullPath, code.content, 'utf-8')

			// Write tests if available
			for (const test of code.tests || []) {
				const testPath = path.join(this.workspaceRoot, test.filePath)
				await this.ensureDirectoryExists(path.dirname(testPath))
				await fs.writeFile(testPath, test.content, 'utf-8')
			}

			// Write documentation if available
			if (code.documentation) {
				const docPath = path.join(
					this.workspaceRoot,
					path.dirname(code.filePath),
					`${code.name}.md`
				)
				await fs.writeFile(docPath, code.documentation, 'utf-8')
			}
		} catch (error) {
			console.error(`Failed to write generated code ${code.id}:`, error)
			throw error
		}
	}

	private async ensureDirectoryExists(dirPath: string): Promise<void> {
		try {
			await fs.mkdir(dirPath, { recursive: true })
		} catch (error) {
			// Directory might already exist
		}
	}

	private getDefaultCodeStyle(): CodeStyle {
		return {
			indentation: 'tabs',
			indentSize: 4,
			lineEnding: 'lf',
			maxLineLength: 120,
			naming: {
				classes: 'PascalCase',
				functions: 'camelCase',
				variables: 'camelCase',
				constants: 'UPPER_CASE',
				files: 'camelCase'
			},
			formatting: {
				bracketStyle: 'k&r',
				spaceBeforeParentheses: false,
				spaceInsideParentheses: false,
				spaceAroundOperators: true,
				trailingCommas: true
			}
		}
	}

	private getDefaultGenerationOptions(): GenerationOptions {
		return {
			includeComments: true,
			includeDocumentation: true,
			includeTests: true,
			includeValidation: true,
			includeErrorHandling: true,
			includeLogging: false,
			optimizeForPerformance: false,
			followBestPractices: true
		}
	}

	private initializeDefaultTemplates(): void {
		// TypeScript Class Template
		this.registerTemplate({
			id: 'typescript-class',
			name: 'TypeScript Class',
			language: 'typescript',
			description: 'Basic TypeScript class template',
			template: `{{#if includeComments}}/**
 * {{description}}
 * Generated from: {{generatedFrom}}
 */{{/if}}
export class {{className}} {
{{#each properties as property}}
	private {{property.name}}: {{property.type}};
{{/each}}

	constructor({{#each constructorParams as param}}{{param.name}}: {{param.type}}{{#unless @last}}, {{/unless}}{{/each}}) {
{{#each constructorParams as param}}
		this.{{param.name}} = {{param.name}};
{{/each}}
	}

{{#each methods as method}}
	{{#if includeComments}}/**
	 * {{method.description}}
	 */{{/if}}
	public {{method.name}}({{#each method.parameters as param}}{{param.name}}: {{param.type}}{{#unless @last}}, {{/unless}}{{/each}}): {{method.returnType}} {
		{{#if includeValidation}}// TODO: Add validation{{/if}}
		{{#if includeErrorHandling}}try {
			{{/if}}// TODO: Implement {{method.name}}
			throw new Error('Not implemented');
		{{#if includeErrorHandling}}} catch (error) {
			console.error('Error in {{method.name}}:', error);
			throw error;
		}{{/if}}
	}
{{/each}}
}`,
			variables: [
				{
					name: 'className',
					type: 'string',
					description: 'Name of the class',
					required: true
				},
				{
					name: 'description',
					type: 'string',
					description: 'Class description',
					required: false,
					defaultValue: 'Generated class'
				},
				{
					name: 'properties',
					type: 'array',
					description: 'Class properties',
					required: false,
					defaultValue: []
				},
				{
					name: 'methods',
					type: 'array',
					description: 'Class methods',
					required: false,
					defaultValue: []
				}
			],
			dependencies: [],
			metadata: {
				category: 'class',
				complexity: 'medium',
				estimatedLines: 50,
				requiredSkills: ['typescript', 'oop'],
				tags: ['typescript', 'class', 'oop']
			}
		})

		// TypeScript Interface Template
		this.registerTemplate({
			id: 'typescript-interface',
			name: 'TypeScript Interface',
			language: 'typescript',
			description: 'TypeScript interface template',
			template: `{{#if includeComments}}/**
 * {{description}}
 * Generated from: {{generatedFrom}}
 */{{/if}}
export interface {{interfaceName}} {
{{#each properties as property}}
	{{#if includeComments}}/** {{property.description}} */{{/if}}
	{{property.name}}{{#unless property.required}}?{{/unless}}: {{property.type}};
{{/each}}
}`,
			variables: [
				{
					name: 'interfaceName',
					type: 'string',
					description: 'Name of the interface',
					required: true
				},
				{
					name: 'description',
					type: 'string',
					description: 'Interface description',
					required: false,
					defaultValue: 'Generated interface'
				},
				{
					name: 'properties',
					type: 'array',
					description: 'Interface properties',
					required: true
				}
			],
			dependencies: [],
			metadata: {
				category: 'interface',
				complexity: 'simple',
				estimatedLines: 20,
				requiredSkills: ['typescript'],
				tags: ['typescript', 'interface', 'types']
			}
		})
	}

	private generateCodeId(): string {
		return `code_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}

	private generateTestId(): string {
		return `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
	}
}