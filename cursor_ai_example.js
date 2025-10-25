/**
 * Cursor AI 模块使用示例
 * 展示如何初始化和使用 AI 模块
 */

const { initializeCursorAI, cursorAI } = require('./cursor_ai_module_init');
const { cursorAIConfig } = require('./cursor_ai_config');

// 示例：初始化和使用 Cursor AI
async function exampleUsage() {
    try {
        console.log('=== Cursor AI 模块使用示例 ===\n');

        // 1. 验证配置
        console.log('1. 验证配置...');
        const configSummary = cursorAIConfig.getConfigSummary();
        console.log('配置摘要:', JSON.stringify(configSummary, null, 2));

        const envValidation = cursorAIConfig.validateEnvironment();
        if (!envValidation.valid) {
            console.log('❌ 环境变量验证失败:');
            envValidation.missing.forEach(({ key, description }) => {
                console.log(`  - ${key}: ${description}`);
            });
            return;
        }
        console.log('✅ 环境变量验证通过\n');

        // 2. 初始化 AI 模块
        console.log('2. 初始化 AI 模块...');
        await initializeCursorAI();
        console.log('✅ AI 模块初始化完成\n');

        // 3. 获取可用模型
        console.log('3. 可用模型列表:');
        const availableModels = cursorAI.getAvailableModels();
        availableModels.forEach(model => {
            console.log(`  - ${model.key}: ${model.name} (${model.provider}) - ${model.isReady ? '✅' : '❌'}`);
        });
        console.log();

        // 4. 测试不同模型的响应
        console.log('4. 测试模型响应...');
        const testMessages = [
            { role: 'user', content: '请用中文解释什么是递归函数，并提供一个简单的例子。' }
        ];

        for (const model of availableModels) {
            if (model.isReady) {
                try {
                    console.log(`测试 ${model.name}...`);
                    const response = await cursorAI.generateResponse(model.key, testMessages);
                    console.log(`✅ ${model.name} 响应成功`);
                    console.log(`响应长度: ${response.length} 字符`);
                    console.log(`响应预览: ${response.substring(0, 100)}...\n`);
                } catch (error) {
                    console.log(`❌ ${model.name} 响应失败: ${error.message}\n`);
                }
            }
        }

        // 5. 显示模型统计
        console.log('5. 模型使用统计:');
        const stats = cursorAI.getModelStats();
        Object.entries(stats).forEach(([key, stat]) => {
            console.log(`  ${stat.name}:`);
            console.log(`    - 请求次数: ${stat.requestCount}`);
            console.log(`    - 最后使用: ${stat.lastUsed || '未使用'}`);
            console.log(`    - 状态: ${stat.isReady ? '就绪' : '未就绪'}`);
        });
        console.log();

        // 6. 测试系统提示词重新加载
        console.log('6. 测试系统提示词重新加载...');
        const reloadResult = cursorAI.reloadSystemPrompt();
        console.log(`系统提示词重新加载: ${reloadResult ? '成功' : '无需重新加载'}\n`);

        console.log('=== 示例完成 ===');

    } catch (error) {
        console.error('示例执行失败:', error);
    }
}

// 示例：编程任务处理
async function programmingTaskExample() {
    try {
        console.log('=== 编程任务处理示例 ===\n');

        // 确保 AI 模块已初始化
        if (!cursorAI.initialized) {
            await initializeCursorAI();
        }

        // 模拟一个编程任务
        const programmingTask = [
            { role: 'user', content: '请帮我创建一个简单的 Python 函数来计算斐波那契数列的第 n 项，并添加适当的注释。' }
        ];

        console.log('处理编程任务...');
        const response = await cursorAI.generateResponse('GPT5', programmingTask);
        
        console.log('AI 响应:');
        console.log(response);
        console.log();

        // 模拟代码审查任务
        const codeReviewTask = [
            { role: 'user', content: '请审查以下代码并提供改进建议：\n\n```python\ndef fibonacci(n):\n    if n <= 1:\n        return n\n    return fibonacci(n-1) + fibonacci(n-2)\n```' }
        ];

        console.log('处理代码审查任务...');
        const reviewResponse = await cursorAI.generateResponse('CLAUDE_SONNET', codeReviewTask);
        
        console.log('代码审查结果:');
        console.log(reviewResponse);

    } catch (error) {
        console.error('编程任务示例失败:', error);
    }
}

// 示例：多模型对比
async function multiModelComparisonExample() {
    try {
        console.log('=== 多模型对比示例 ===\n');

        // 确保 AI 模块已初始化
        if (!cursorAI.initialized) {
            await initializeCursorAI();
        }

        const question = [
            { role: 'user', content: '请解释什么是设计模式，并举例说明单例模式的应用场景。' }
        ];

        const availableModels = cursorAI.getAvailableModels().filter(m => m.isReady);
        
        console.log('使用多个模型回答同一个问题...\n');

        const responses = {};
        
        // 并行获取所有模型的响应
        const promises = availableModels.map(async (model) => {
            try {
                const response = await cursorAI.generateResponse(model.key, question);
                responses[model.name] = response;
                console.log(`✅ ${model.name} 响应完成`);
            } catch (error) {
                console.log(`❌ ${model.name} 响应失败: ${error.message}`);
                responses[model.name] = `错误: ${error.message}`;
            }
        });

        await Promise.all(promises);

        // 显示对比结果
        console.log('\n=== 模型响应对比 ===');
        Object.entries(responses).forEach(([modelName, response]) => {
            console.log(`\n${modelName}:`);
            console.log(`长度: ${response.length} 字符`);
            console.log(`预览: ${response.substring(0, 200)}...`);
        });

    } catch (error) {
        console.error('多模型对比示例失败:', error);
    }
}

// 主函数
async function main() {
    const args = process.argv.slice(2);
    
    switch (args[0]) {
        case 'basic':
            await exampleUsage();
            break;
        case 'programming':
            await programmingTaskExample();
            break;
        case 'comparison':
            await multiModelComparisonExample();
            break;
        case 'all':
            await exampleUsage();
            console.log('\n' + '='.repeat(50) + '\n');
            await programmingTaskExample();
            console.log('\n' + '='.repeat(50) + '\n');
            await multiModelComparisonExample();
            break;
        default:
            console.log('使用方法:');
            console.log('  node cursor_ai_example.js basic        - 基础使用示例');
            console.log('  node cursor_ai_example.js programming  - 编程任务示例');
            console.log('  node cursor_ai_example.js comparison   - 多模型对比示例');
            console.log('  node cursor_ai_example.js all          - 运行所有示例');
            break;
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main().catch(console.error);
}

module.exports = {
    exampleUsage,
    programmingTaskExample,
    multiModelComparisonExample
};
