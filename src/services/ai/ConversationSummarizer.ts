/**
 * Conversation Summarizer
 *
 * Automatic conversation summarization when context window runs out.
 * Based on claude-code-architecture.md section 6.
 *
 * Creates detailed summaries capturing:
 * - User requests and intents
 * - Technical decisions and code patterns
 * - File names, code snippets, function signatures
 * - Errors and solutions
 * - User feedback
 */

export interface SummarizationRequest {
  conversationHistory: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  contextLimit: number;
  currentTokenCount: number;
}

export interface SummarizationResult {
  summary: string;
  originalTokenCount: number;
  summaryTokenCount: number;
  compressionRatio: number;
}

export class ConversationSummarizer {
  /**
   * Summarization prompt template
   */
  private static readonly SUMMARIZATION_PROMPT = `Your task is to create a detailed summary of the conversation so far,
paying close attention to the user's explicit requests and your previous actions.

This summary should be thorough in capturing technical details, code patterns,
and architectural decisions that would be essential for continuing development
work without losing context.

Before providing your final summary, wrap your analysis in <analysis> tags
to organize your thoughts and ensure you've covered all necessary points.

In your analysis process:

1. Chronologically analyze each message and section of the conversation.
   For each section thoroughly identify:
   - The user's explicit requests and intents
   - Your approach to addressing the user's requests
   - Key decisions, technical concepts and code patterns
   - Specific details like:
     - file names
     - full code snippets
     - function signatures
     - file edits
   - Errors that you ran into and how you fixed them
   - Pay special attention to specific user feedback that you received,
     especially if the user told you to do something differently.

2. Double-check for technical accuracy:
   - Verify all code snippets are complete and correct
   - Confirm file names and paths are accurate
   - Ensure architectural decisions are properly captured

After your analysis, provide a structured summary with these sections:

## 1. Primary Request and Intent
What the user's primary requests were throughout the conversation.

## 2. Key Technical Concepts
Important technical decisions, architectural patterns, and code structures used.

## 3. Files and Code Sections
List all files created, modified, or discussed with:
- File paths
- Key code sections
- Important functions/classes

## 4. Errors and Fixes
Any errors encountered and how they were resolved.

## 5. Problem Solving
Approaches used to solve specific problems.

## 6. All User Messages
Chronological list of all user messages to preserve their exact requests.

## 7. Pending Tasks
Any incomplete or pending work mentioned.

## 8. Current Work
What was being worked on immediately before summarization.

## 9. Optional Next Step
Recommended next action based on conversation flow.

Remember: This summary will be used to continue the conversation in a new session,
so it must be comprehensive enough to maintain full context.`;

  /**
   * Check if summarization is needed
   */
  static shouldSummarize(
    currentTokenCount: number,
    contextLimit: number,
    threshold: number = 0.9
  ): boolean {
    return currentTokenCount >= contextLimit * threshold;
  }

  /**
   * Estimate token count (rough approximation)
   */
  static estimateTokenCount(text: string): number {
    // Rough approximation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  /**
   * Build summarization request
   */
  static buildSummarizationRequest(
    request: SummarizationRequest
  ): { role: 'user'; content: string } {
    // Build conversation text
    const conversationText = request.conversationHistory
      .map((msg, idx) => {
        const role = msg.role === 'user' ? 'User' : 'Assistant';
        return `[Message ${idx + 1}] ${role}:\n${msg.content}\n`;
      })
      .join('\n---\n\n');

    const fullPrompt = `${ConversationSummarizer.SUMMARIZATION_PROMPT}\n\n` +
      `# Conversation to Summarize\n\n${conversationText}\n\n` +
      `Please provide a comprehensive summary following the structure outlined above.`;

    return {
      role: 'user',
      content: fullPrompt
    };
  }

  /**
   * Extract summary sections from response
   */
  static extractSummarySections(summary: string): {
    analysis?: string;
    primaryRequest?: string;
    technicalConcepts?: string;
    files?: string;
    errors?: string;
    problemSolving?: string;
    userMessages?: string;
    pendingTasks?: string;
    currentWork?: string;
    nextStep?: string;
  } {
    const sections: Record<string, string> = {};

    // Extract analysis (between <analysis> tags)
    const analysisMatch = summary.match(
      /<analysis>([\s\S]*?)<\/analysis>/i
    );
    if (analysisMatch) {
      sections.analysis = analysisMatch[1].trim();
    }

    // Extract numbered sections
    const sectionPatterns = [
      { key: 'primaryRequest', pattern: /##\s*1\.\s*Primary Request.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'technicalConcepts', pattern: /##\s*2\.\s*Key Technical.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'files', pattern: /##\s*3\.\s*Files.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'errors', pattern: /##\s*4\.\s*Errors.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'problemSolving', pattern: /##\s*5\.\s*Problem.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'userMessages', pattern: /##\s*6\.\s*All User.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'pendingTasks', pattern: /##\s*7\.\s*Pending.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'currentWork', pattern: /##\s*8\.\s*Current.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i },
      { key: 'nextStep', pattern: /##\s*9\.\s*Optional.*?\n([\s\S]*?)(?=##\s*\d+\.|$)/i }
    ];

    for (const { key, pattern } of sectionPatterns) {
      const match = summary.match(pattern);
      if (match) {
        sections[key] = match[1].trim();
      }
    }

    return sections as any;
  }

  /**
   * Calculate compression ratio
   */
  static calculateCompressionRatio(
    originalTokens: number,
    summaryTokens: number
  ): number {
    if (originalTokens === 0) return 0;
    return summaryTokens / originalTokens;
  }
}
