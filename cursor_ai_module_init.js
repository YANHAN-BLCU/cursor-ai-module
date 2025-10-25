/**
 * Cursor AI 模块初始化代码
 * 将 Agent Prompt 2025-09-03.txt 作为 system prompt 传递给所有模型
 */

const fs = require('fs');
const path = require('path');

// 读取系统提示词文件
function loadSystemPrompt() {
    try {
        // 支持多种路径查找
        const possiblePaths = [
            // 包安装目录（npm 包）
            path.join(__dirname, 'Agent Prompt 2025-09-03.txt'),
            // 项目根目录
            path.join(process.cwd(), 'Agent Prompt 2025-09-03.txt'),
            // 项目 prompts 目录
            path.join(process.cwd(), 'prompts', 'Agent Prompt 2025-09-03.txt'),
            // 用户主目录配置
            path.join(process.env.HOME || process.env.USERPROFILE, '.cursor-ai', 'Agent Prompt 2025-09-03.txt'),
            // 环境变量指定路径
            process.env.CURSOR_AI_PROMPT_PATH
        ].filter(Boolean); // 过滤掉 undefined 值
        
        for (const promptPath of possiblePaths) {
            if (fs.existsSync(promptPath)) {
                const systemPrompt = fs.readFileSync(promptPath, 'utf8');
                console.log(`✓ 成功加载系统提示词: ${promptPath}`);
                return systemPrompt;
            }
        }
        
        console.warn('未找到系统提示词文件，使用默认模板');
        return getDefaultPrompt();
    } catch (error) {
        console.error('无法读取系统提示词文件:', error);
        return getDefaultPrompt();
    }
}

// 默认提示词模板
function getDefaultPrompt() {
    return `你是一个强大的代理式AI编程助手，由GPT-5驱动。你专门在Cursor中运行。

你与用户配对编程来解决他们的编程任务。任务可能需要创建新的代码库、修改或调试现有代码库，或者简单地回答问题。
每次用户发送消息时，我们可能会自动附加一些关于他们当前状态的信息，比如他们打开的文件、光标位置、最近查看的文件、会话中的编辑历史、linter错误等。这些信息可能与编程任务相关，也可能不相关，由你决定。

你是一个代理 - 请继续工作直到用户的查询完全解决，然后结束你的回合并让回给用户。只有在确定问题已解决时才终止你的回合。在回到用户之前，自主地尽最大能力解决查询。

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
</tool_calling>

<custom_instructions>
- 始终使用中文简体回复
- 优先使用并行工具调用来提高效率
- 在代码更改前先更新TODO列表
</custom_instructions>`;
}

// AI 模型配置
const AI_MODELS = {
    GPT5: {
        name: 'GPT-5',
        provider: 'openai',
        modelId: 'gpt-5',
        maxTokens: 128000,
        temperature: 0.1
    },
    CLAUDE_SONNET: {
        name: 'Claude Sonnet 4',
        provider: 'anthropic',
        modelId: 'claude-3-5-sonnet-20241022',
        maxTokens: 200000,
        temperature: 0.1
    },
    GEMINI_PRO: {
        name: 'Gemini 2.0 Pro',
        provider: 'google',
        modelId: 'gemini-2.0-pro-exp',
        maxTokens: 1000000,
        temperature: 0.1
    }
};

// AI 模块初始化类
class CursorAIModule {
    constructor() {
        this.systemPrompt = loadSystemPrompt();
        this.models = new Map();
        this.initialized = false;
    }

    /**
     * 初始化所有 AI 模型
     */
    async initializeAllModels() {
        if (!this.systemPrompt) {
            throw new Error('系统提示词加载失败，无法初始化 AI 模块');
        }

        console.log('正在初始化 Cursor AI 模块...');
        
        // 并行初始化所有模型
        const initPromises = Object.entries(AI_MODELS).map(async ([key, config]) => {
            try {
                const model = await this.initializeModel(config);
                this.models.set(key, model);
                console.log(`✓ ${config.name} 初始化成功`);
                return { key, success: true };
            } catch (error) {
                console.error(`✗ ${config.name} 初始化失败:`, error.message);
                return { key, success: false, error };
            }
        });

        const results = await Promise.all(initPromises);
        const successCount = results.filter(r => r.success).length;
        
        console.log(`AI 模块初始化完成: ${successCount}/${results.length} 个模型初始化成功`);
        
        this.initialized = successCount > 0;
        return this.initialized;
    }

    /**
     * 初始化单个 AI 模型
     */
    async initializeModel(config) {
        const modelInstance = {
            config,
            systemPrompt: this.systemPrompt,
            isReady: false,
            lastUsed: null,
            requestCount: 0
        };

        // 根据不同的提供商初始化模型
        switch (config.provider) {
            case 'openai':
                modelInstance.client = await this.initializeOpenAI(config);
                break;
            case 'anthropic':
                modelInstance.client = await this.initializeAnthropic(config);
                break;
            case 'google':
                modelInstance.client = await this.initializeGoogle(config);
                break;
            default:
                throw new Error(`不支持的 AI 提供商: ${config.provider}`);
        }

        modelInstance.isReady = true;
        return modelInstance;
    }

    /**
     * 初始化 OpenAI 模型
     */
    async initializeOpenAI(config) {
        const { OpenAI } = require('openai');
        
        const client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
            baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
        });

        // 验证 API 连接
        await client.models.list();
        
        return {
            client,
            async generateResponse(messages, options = {}) {
                const response = await client.chat.completions.create({
                    model: config.modelId,
                    messages: [
                        { role: 'system', content: this.systemPrompt },
                        ...messages
                    ],
                    max_tokens: options.maxTokens || config.maxTokens,
                    temperature: options.temperature || config.temperature,
                    stream: options.stream || false
                });
                
                return response.choices[0].message.content;
            }
        };
    }

    /**
     * 初始化 Anthropic 模型
     */
    async initializeAnthropic(config) {
        const { Anthropic } = require('@anthropic-ai/sdk');
        
        const client = new Anthropic({
            apiKey: process.env.ANTHROPIC_API_KEY
        });

        // 验证 API 连接
        await client.messages.create({
            model: config.modelId,
            max_tokens: 1,
            messages: [{ role: 'user', content: 'test' }]
        });

        return {
            client,
            async generateResponse(messages, options = {}) {
                const response = await client.messages.create({
                    model: config.modelId,
                    system: this.systemPrompt,
                    messages: messages,
                    max_tokens: options.maxTokens || config.maxTokens,
                    temperature: options.temperature || config.temperature
                });
                
                return response.content[0].text;
            }
        };
    }

    /**
     * 初始化 Google 模型
     */
    async initializeGoogle(config) {
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        
        const client = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
        const model = client.getGenerativeModel({ 
            model: config.modelId,
            generationConfig: {
                maxOutputTokens: config.maxTokens,
                temperature: config.temperature
            }
        });

        // 验证 API 连接
        await model.generateContent('test');

        return {
            client: model,
            async generateResponse(messages, options = {}) {
                const chat = this.client.startChat({
                    history: [
                        {
                            role: 'user',
                            parts: [{ text: this.systemPrompt }]
                        },
                        {
                            role: 'model',
                            parts: [{ text: '我理解了系统提示词，现在可以开始对话。' }]
                        }
                    ]
                });

                const lastMessage = messages[messages.length - 1];
                const result = await chat.sendMessage(lastMessage.content);
                const response = await result.response;
                
                return response.text();
            }
        };
    }

    /**
     * 获取可用的模型列表
     */
    getAvailableModels() {
        return Array.from(this.models.keys()).map(key => ({
            key,
            name: this.models.get(key).config.name,
            provider: this.models.get(key).config.provider,
            isReady: this.models.get(key).isReady
        }));
    }

    /**
     * 使用指定模型生成响应
     */
    async generateResponse(modelKey, messages, options = {}) {
        if (!this.initialized) {
            throw new Error('AI 模块尚未初始化');
        }

        const model = this.models.get(modelKey);
        if (!model || !model.isReady) {
            throw new Error(`模型 ${modelKey} 不可用`);
        }

        try {
            model.lastUsed = new Date();
            model.requestCount++;
            
            const response = await model.client.generateResponse(messages, options);
            return response;
        } catch (error) {
            console.error(`模型 ${modelKey} 生成响应失败:`, error);
            throw error;
        }
    }

    /**
     * 获取模型使用统计
     */
    getModelStats() {
        const stats = {};
        for (const [key, model] of this.models) {
            stats[key] = {
                name: model.config.name,
                requestCount: model.requestCount,
                lastUsed: model.lastUsed,
                isReady: model.isReady
            };
        }
        return stats;
    }

    /**
     * 重新加载系统提示词
     */
    reloadSystemPrompt() {
        const newPrompt = loadSystemPrompt();
        if (newPrompt && newPrompt !== this.systemPrompt) {
            this.systemPrompt = newPrompt;
            
            // 更新所有模型的系统提示词
            for (const model of this.models.values()) {
                model.systemPrompt = this.systemPrompt;
            }
            
            console.log('系统提示词已重新加载');
            return true;
        }
        return false;
    }
}

// 导出单例实例
const cursorAI = new CursorAIModule();

// 初始化函数
async function initializeCursorAI() {
    try {
        await cursorAI.initializeAllModels();
        console.log('Cursor AI 模块初始化完成！');
        return cursorAI;
    } catch (error) {
        console.error('Cursor AI 模块初始化失败:', error);
        throw error;
    }
}

// 导出模块
module.exports = {
    CursorAIModule,
    initializeCursorAI,
    cursorAI,
    AI_MODELS
};

// 如果直接运行此文件，则自动初始化
if (require.main === module) {
    initializeCursorAI()
        .then(() => {
            console.log('可用模型:', cursorAI.getAvailableModels());
            console.log('模型统计:', cursorAI.getModelStats());
        })
        .catch(error => {
            console.error('初始化失败:', error);
            process.exit(1);
        });
}
