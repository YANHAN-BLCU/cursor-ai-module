# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-10-25

### Added
- 初始发布 cursor-ai-module
- 支持 GPT-5, Claude Sonnet 4, Gemini 2.0 Pro 模型
- 自动加载 Agent Prompt 2025-09-03.txt 作为系统提示词
- 多模型配置管理系统
- 环境变量配置支持
- 模型使用统计和监控
- 系统提示词热重载功能
- 完整的错误处理和日志记录
- 支持多种提示词文件格式和备用方案
- 详细的 API 文档和使用示例

### Features
- 并行初始化多个 AI 模型
- 智能路径查找（支持包安装目录和项目目录）
- 模型特定的自定义指令
- 请求统计和性能监控
- 灵活的配置管理

### Technical Details
- Node.js >= 16.0.0 支持
- MIT 许可证
- 完整的 TypeScript 类型支持（通过 JSDoc）
- 零运行时依赖（除 AI SDK 外）
