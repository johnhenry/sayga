# Documentation Index

Welcome to Sayga's documentation! This directory contains detailed documentation for all aspects of the project.

## Quick Links

### Getting Started
- **[Main README](../README.md)** - Quick start and overview
- **[Installation Guide](../README.md#installation)** - How to install Sayga
- **[Basic Usage](../README.md#usage)** - Your first steps

### Core Documentation

#### **[Architecture](./ARCHITECTURE.md)**
System architecture, design patterns, and data flow diagrams.

**Topics:**
- High-level architecture
- Services overview (14 modules)
- Request flow and tool execution
- Design principles
- File system layout

#### **[Tools](./TOOLS.md)**
Complete reference for all 9 built-in tools.

**Tools Covered:**
- Read, Write, Edit - File operations
- Glob, Grep - Pattern matching and search
- Bash - Command execution
- WebFetch, WebSearch - Web access
- Task - Sub-agent spawning

#### **[Features](./FEATURES.md)**
Feature implementation status and roadmap.

**Contents:**
- ✅ 33 implemented features (81% parity)
- ❌ Missing features analysis
- 📋 Roadmap and future plans
- Known issues and limitations

#### **[Comparison with other CLIs](./COMPARISON.md)**
How Sayga compares with opencode, Codex CLI, Gemini CLI and Aider, read on 2026-12-24.

**Contents:**
- Features, code structure and documentation
- Where Sayga stands today
- Improvement plan

#### **[Configuration](./CONFIGURATION.md)**
Settings, environment variables, and configuration options.

**Topics:**
- Configuration hierarchy
- Directory structure
- Environment variables
- MCP configuration
- Settings file format

#### **[Advanced Usage](./ADVANCED-USAGE.md)**
Advanced patterns and power-user features.

**Topics:**
- UltraThink mode (31,999 token thinking)
- Session forking and branching
- Pipeline integration
- CI/CD integration
- Multi-provider support (Anthropic + Ollama)
- Debugging techniques

#### **[Development](./DEVELOPMENT.md)**
Contributing guide and development workflows.

**Topics:**
- Project structure
- Build system (Rolldown)
- Testing strategy
- Code quality guidelines
- Adding new features
- Dependencies

#### **[Library Dependencies](./LIBRARY-DEPENDENCIES.md)**
External libraries and native modules used in Sayga.

**Contents:**
- 25 external libraries
- 11 native Node.js modules
- Why each library is used
- Installation command

---

## Documentation Organization

### Main README (296 lines)
- Quick start and installation
- Core features overview
- Basic usage examples
- Links to detailed docs

### Technical Docs (~50KB total)
- Architecture and design details
- Complete tool reference
- Feature status and roadmap
- Configuration reference
- Advanced usage patterns
- Development guide
- Library documentation

---

## Contributing to Documentation

When contributing to documentation:

1. **Keep it accurate** - Verify against actual code
2. **Use examples** - Show, don't just tell
3. **Link between docs** - Help users navigate
4. **Update main README** - If adding new major features
5. **Follow the style** - Match existing formatting

---

## Quick Reference

| Need to... | See... |
|-----------|--------|
| Install Sayga | [Main README](../README.md#installation) |
| Use basic commands | [Main README](../README.md#usage) |
| Understand architecture | [Architecture](./ARCHITECTURE.md) |
| Learn about tools | [Tools](./TOOLS.md) |
| Check feature status | [Features](./FEATURES.md) |
| Configure settings | [Configuration](./CONFIGURATION.md) |
| Use advanced features | [Advanced Usage](./ADVANCED-USAGE.md) |
| Contribute code | [Development](./DEVELOPMENT.md) |
| Check dependencies | [Library Dependencies](./LIBRARY-DEPENDENCIES.md) |
