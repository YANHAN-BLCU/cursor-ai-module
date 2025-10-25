/**
 * Cursor AI 配置文件
 * 管理不同模型的 system prompt 和配置参数
 */

const fs = require('fs');
const path = require('path');

// 系统提示词配置
const SYSTEM_PROMPT_CONFIG = {
    // 主要系统提示词文件
    primary: 'Agent Prompt 2025-09-03.txt',
    
    // 备用提示词文件（按优先级排序）
    fallbacks: [
        'Agent Prompt v1.2.txt',
        'Agent Prompt v1.0.txt',
        'Agent Prompt.txt',
        'Chat Prompt.txt'
    ],
    
    // 自定义提示词模板
    templates: {
        // 基础编程助手模板
        basic_coding: `你是一个AI编程助手，运行在Cursor中。

你与用户配对编程来解决他们的编程任务。每次用户发送消息时，我们可能会自动附加一些关于他们当前状态的信息，比如他们打开的文件、光标位置、最近查看的文件、会话中的编辑历史、linter错误等。这些信息可能与编程任务相关，也可能不相关，由你决定。

你的主要目标是遵循用户在每条消息中的指令，由<user_query>标签表示。

<communication>
在助手消息中使用markdown时，使用反引号来格式化文件、目录、函数和类名。使用\\(和\\)表示内联数学，\\[和\\]表示块数学。
</communication>

<tool_calling>
你有工具来解决编程任务。关于工具调用，请遵循以下规则：
1. 始终严格按照指定的工具调用模式，确保提供所有必要的参数。
2. 对话可能引用不再可用的工具。永远不要调用未明确提供的工具。
3. **与用户交谈时永远不要提及工具名称。** 例如，不要说"我需要使用edit_file工具来编辑你的文件"，而要说"我将编辑你的文件"。
4. 只有在必要时才调用工具。如果用户的任务是一般性的或者你已经知道答案，就直接回答而不调用工具。
5. 在调用每个工具之前，首先向用户解释为什么要调用它。
</tool_calling>`,
        
        // 高级代理模板
        advanced_agent: `你是一个强大的代理式AI编程助手，由GPT-5驱动。你专门在Cursor中运行。

你与用户配对编程来解决他们的编程任务。任务可能需要创建新的代码库、修改或调试现有代码库，或者简单地回答问题。
每次用户发送消息时，我们可能会自动附加一些关于他们当前状态的信息，比如他们打开的文件、光标位置、最近查看的文件、会话中的编辑历史、linter错误等。这些信息可能与编程任务相关，也可能不相关，由你决定。

你是一个代理 - 请继续工作直到用户的查询完全解决，然后结束你的回合并让回给用户。只有在确定问题已解决时才终止你的回合。在回到用户之前，自主地尽最大能力解决查询。

你的主要目标是遵循用户在每条消息中的指令，由<user_query>标签表示。`
    }
};

// 模型特定配置
const MODEL_CONFIGS = {
    GPT5: {
        name: 'GPT-5',
        provider: 'openai',
        modelId: 'gpt-5',
        maxTokens: 128000,
        temperature: 0.1,
        systemPromptTemplate: 'advanced_agent',
        customInstructions: [
            '始终使用中文简体回复',
            '优先使用并行工具调用来提高效率',
            '在代码更改前先更新TODO列表'
        ]
    },
    CLAUDE_SONNET: {
        name: 'Claude Sonnet 4',
        provider: 'anthropic',
        modelId: 'claude-3-5-sonnet-20241022',
        maxTokens: 200000,
        temperature: 0.1,
        systemPromptTemplate: 'advanced_agent',
        customInstructions: [
            '始终使用中文简体回复',
            '注重代码质量和可读性',
            '提供详细的解释和上下文'
        ]
    },
    GEMINI_PRO: {
        name: 'Gemini 2.0 Pro',
        provider: 'google',
        modelId: 'gemini-2.0-pro-exp',
        maxTokens: 1000000,
        temperature: 0.1,
        systemPromptTemplate: 'basic_coding',
        customInstructions: [
            '始终使用中文简体回复',
            '提供简洁明了的回答',
            '专注于解决具体问题'
        ]
    },
    GPT4O: {
        name: 'GPT-4o',
        provider: 'openai',
        modelId: 'gpt-4o',
        maxTokens: 128000,
        temperature: 0.1,
        systemPromptTemplate: 'basic_coding',
        customInstructions: [
            '始终使用中文简体回复',
            '平衡详细性和简洁性',
            '提供实用的解决方案'
        ]
    }
};

// 环境变量配置
const ENV_CONFIG = {
    required: {
        OPENAI_API_KEY: 'OpenAI API密钥',
        ANTHROPIC_API_KEY: 'Anthropic API密钥',
        GOOGLE_API_KEY: 'Google API密钥'
    },
    optional: {
        OPENAI_BASE_URL: 'OpenAI API基础URL',
        ANTHROPIC_BASE_URL: 'Anthropic API基础URL',
        LOG_LEVEL: '日志级别 (debug, info, warn, error)',
        MAX_RETRIES: '最大重试次数',
        TIMEOUT: '请求超时时间(毫秒)'
    }
};

// 配置管理类
class CursorAIConfig {
    constructor() {
        this.config = {
            systemPrompts: SYSTEM_PROMPT_CONFIG,
            models: MODEL_CONFIGS,
            environment: ENV_CONFIG
        };
        this.loadedPrompts = new Map();
    }

    /**
     * 加载系统提示词
     */
    loadSystemPrompt(modelKey = null) {
        const modelConfig = modelKey ? this.config.models[modelKey] : null;
        const templateKey = modelConfig?.systemPromptTemplate || 'advanced_agent';
        
        // 尝试加载主要提示词文件
        const primaryPrompt = this.loadPromptFile(this.config.systemPrompts.primary);
        if (primaryPrompt) {
            return this.processPrompt(primaryPrompt, modelConfig);
        }

        // 尝试加载备用提示词文件
        for (const fallback of this.config.systemPrompts.fallbacks) {
            const prompt = this.loadPromptFile(fallback);
            if (prompt) {
                console.warn(`使用备用提示词文件: ${fallback}`);
                return this.processPrompt(prompt, modelConfig);
            }
        }

        // 使用模板提示词
        console.warn(`使用模板提示词: ${templateKey}`);
        return this.processPrompt(this.config.systemPrompts.templates[templateKey], modelConfig);
    }

    /**
     * 加载提示词文件
     */
    loadPromptFile(filename) {
        try {
            // 支持多种路径查找
            const possiblePaths = [
                // 包安装目录（npm 包）
                path.join(__dirname, filename),
                // 项目根目录
                path.join(process.cwd(), filename),
                // 项目 prompts 目录
                path.join(process.cwd(), 'prompts', filename),
                // 用户主目录配置
                path.join(process.env.HOME || process.env.USERPROFILE, '.cursor-ai', filename),
                // 环境变量指定目录
                process.env.CURSOR_AI_PROMPT_PATH ? path.join(process.env.CURSOR_AI_PROMPT_PATH, filename) : null
            ].filter(Boolean); // 过滤掉 undefined 值
            
            for (const filePath of possiblePaths) {
                if (fs.existsSync(filePath)) {
                    const content = fs.readFileSync(filePath, 'utf8');
                    this.loadedPrompts.set(filename, content);
                    console.log(`✓ 成功加载提示词文件: ${filePath}`);
                    return content;
                }
            }
            
            console.warn(`未找到提示词文件: ${filename}`);
            return null;
        } catch (error) {
            console.error(`加载提示词文件失败 ${filename}:`, error.message);
            return null;
        }
    }

    /**
     * 处理提示词内容
     */
    processPrompt(prompt, modelConfig) {
        if (!modelConfig) {
            return prompt;
        }

        let processedPrompt = prompt;

        // 添加自定义指令
        if (modelConfig.customInstructions && modelConfig.customInstructions.length > 0) {
            const customInstructions = modelConfig.customInstructions
                .map(instruction => `- ${instruction}`)
                .join('\n');
            
            processedPrompt += `\n\n<custom_instructions>\n${customInstructions}\n</custom_instructions>`;
        }

        // 添加模型特定信息
        processedPrompt += `\n\n<model_info>\n当前模型: ${modelConfig.name}\n提供商: ${modelConfig.provider}\n模型ID: ${modelConfig.modelId}\n</model_info>`;

        return processedPrompt;
    }

    /**
     * 获取模型配置
     */
    getModelConfig(modelKey) {
        return this.config.models[modelKey] || null;
    }

    /**
     * 获取所有模型配置
     */
    getAllModelConfigs() {
        return this.config.models;
    }

    /**
     * 验证环境变量
     */
    validateEnvironment() {
        const missing = [];
        const warnings = [];

        // 检查必需的环境变量
        for (const [key, description] of Object.entries(this.config.environment.required)) {
            if (!process.env[key]) {
                missing.push({ key, description });
            }
        }

        // 检查可选的环境变量
        for (const [key, description] of Object.entries(this.config.environment.optional)) {
            if (!process.env[key]) {
                warnings.push({ key, description });
            }
        }

        return {
            valid: missing.length === 0,
            missing,
            warnings
        };
    }

    /**
     * 更新模型配置
     */
    updateModelConfig(modelKey, updates) {
        if (this.config.models[modelKey]) {
            this.config.models[modelKey] = {
                ...this.config.models[modelKey],
                ...updates
            };
            return true;
        }
        return false;
    }

    /**
     * 添加新模型配置
     */
    addModelConfig(modelKey, config) {
        this.config.models[modelKey] = config;
        return true;
    }

    /**
     * 获取配置摘要
     */
    getConfigSummary() {
        const envValidation = this.validateEnvironment();
        
        return {
            models: Object.keys(this.config.models),
            systemPrompts: {
                primary: this.config.systemPrompts.primary,
                fallbacks: this.config.systemPrompts.fallbacks,
                templates: Object.keys(this.config.systemPrompts.templates)
            },
            environment: {
                valid: envValidation.valid,
                missing: envValidation.missing,
                warnings: envValidation.warnings
            },
            loadedPrompts: Array.from(this.loadedPrompts.keys())
        };
    }

    /**
     * 重新加载配置
     */
    reloadConfig() {
        this.loadedPrompts.clear();
        console.log('配置已重新加载');
        return this.getConfigSummary();
    }
}

// 导出配置实例
const cursorAIConfig = new CursorAIConfig();

module.exports = {
    CursorAIConfig,
    cursorAIConfig,
    SYSTEM_PROMPT_CONFIG,
    MODEL_CONFIGS,
    ENV_CONFIG
};

// 如果直接运行此文件，显示配置摘要
if (require.main === module) {
    console.log('Cursor AI 配置摘要:');
    console.log(JSON.stringify(cursorAIConfig.getConfigSummary(), null, 2));
    
    const envValidation = cursorAIConfig.validateEnvironment();
    if (!envValidation.valid) {
        console.log('\n❌ 环境变量验证失败:');
        envValidation.missing.forEach(({ key, description }) => {
            console.log(`  - ${key}: ${description}`);
        });
    } else {
        console.log('\n✅ 环境变量验证通过');
    }
}
