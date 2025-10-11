/**
 * WebSearch tool handler
 * Performs web searches and returns formatted results
 * Uses DuckDuckGo Instant Answer API
 */

import axios from 'axios';
import type { ToolHandler, ToolExecutionContext, ToolResult } from '../types.js';

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

interface DuckDuckGoRelatedTopic {
  FirstURL?: string;
  Text?: string;
  Icon?: {
    URL: string;
  };
}

interface DuckDuckGoResponse {
  Abstract?: string;
  AbstractText?: string;
  AbstractURL?: string;
  AbstractSource?: string;
  Heading?: string;
  Answer?: string;
  AnswerType?: string;
  Definition?: string;
  DefinitionURL?: string;
  DefinitionSource?: string;
  RelatedTopics?: Array<DuckDuckGoRelatedTopic | { Name: string; Topics: DuckDuckGoRelatedTopic[] }>;
  Results?: Array<{
    FirstURL: string;
    Text: string;
  }>;
}

/**
 * Filter search results by domain lists
 */
function filterResultsByDomains(
  results: SearchResult[],
  allowedDomains?: string[],
  blockedDomains?: string[]
): SearchResult[] {
  return results.filter((result) => {
    try {
      const url = new URL(result.url);
      const hostname = url.hostname.toLowerCase();

      // Check blocked domains first
      if (blockedDomains && blockedDomains.length > 0) {
        const isBlocked = blockedDomains.some((domain) =>
          hostname === domain.toLowerCase() || hostname.endsWith(`.${domain.toLowerCase()}`)
        );
        if (isBlocked) return false;
      }

      // Check allowed domains
      if (allowedDomains && allowedDomains.length > 0) {
        const isAllowed = allowedDomains.some((domain) =>
          hostname === domain.toLowerCase() || hostname.endsWith(`.${domain.toLowerCase()}`)
        );
        return isAllowed;
      }

      return true;
    } catch {
      return false;
    }
  });
}

/**
 * Format search results as markdown
 */
function formatResults(results: SearchResult[], query: string): string {
  if (results.length === 0) {
    return `No search results found for: "${query}"`;
  }

  let output = `# Web Search Results for: "${query}"\n\n`;
  output += `Found ${results.length} result(s)\n\n`;
  output += '---\n\n';

  results.forEach((result, index) => {
    output += `## ${index + 1}. ${result.title}\n\n`;
    output += `**URL:** ${result.url}\n\n`;
    output += `${result.snippet}\n\n`;
    output += '---\n\n';
  });

  return output;
}

export const websearchHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { query, allowed_domains, blocked_domains } = input;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return {
        success: false,
        error: 'Search query is required and must be a non-empty string',
      };
    }

    try {
      // Use DuckDuckGo Instant Answer API (doesn't require API key)
      const searchUrl = 'https://api.duckduckgo.com/';
      const params = new URLSearchParams({
        q: query,
        format: 'json',
        no_html: '1',
        skip_disambig: '1',
      });

      const response = await axios.get(`${searchUrl}?${params.toString()}`, {
        timeout: 15000,
        headers: {
          'User-Agent': 'Sayga/1.0 (Claude Code CLI)',
        },
        validateStatus: (status) => status >= 200 && status < 400,
      });

      const data: DuckDuckGoResponse = response.data;
      const results: SearchResult[] = [];

      // Extract instant answer if available
      if (data.AbstractText && data.AbstractURL) {
        results.push({
          title: data.Heading || 'Instant Answer',
          url: data.AbstractURL,
          snippet: data.AbstractText + (data.AbstractSource ? ` (Source: ${data.AbstractSource})` : ''),
        });
      }

      // Extract definition if available
      if (data.Definition && data.DefinitionURL) {
        results.push({
          title: 'Definition',
          url: data.DefinitionURL,
          snippet: data.Definition + (data.DefinitionSource ? ` (Source: ${data.DefinitionSource})` : ''),
        });
      }

      // Extract related topics
      if (data.RelatedTopics && data.RelatedTopics.length > 0) {
        for (const item of data.RelatedTopics.slice(0, 8)) {
          // Handle grouped topics
          if ('Name' in item && item.Topics) {
            for (const topic of item.Topics.slice(0, 3)) {
              if (topic.FirstURL && topic.Text) {
                results.push({
                  title: topic.Text.split(' - ')[0] || 'Related',
                  url: topic.FirstURL,
                  snippet: topic.Text,
                });
              }
            }
          }
          // Handle direct topics
          else if ('FirstURL' in item && item.FirstURL && item.Text) {
            results.push({
              title: item.Text.split(' - ')[0] || 'Related',
              url: item.FirstURL,
              snippet: item.Text,
            });
          }
        }
      }

      // Extract direct results if available
      if (data.Results && data.Results.length > 0) {
        for (const result of data.Results.slice(0, 5)) {
          if (result.FirstURL && result.Text) {
            results.push({
              title: result.Text.split(' - ')[0] || 'Result',
              url: result.FirstURL,
              snippet: result.Text,
            });
          }
        }
      }

      // Apply domain filters
      const filteredResults = filterResultsByDomains(results, allowed_domains, blocked_domains);

      // Format and return results
      const output = formatResults(filteredResults, query);

      return {
        success: true,
        output,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
          return {
            success: false,
            error: `Search request timed out for query: "${query}"`,
          };
        }
        if (error.code === 'ENOTFOUND') {
          return {
            success: false,
            error: 'Unable to connect to search service',
          };
        }
        if (error.response) {
          return {
            success: false,
            error: `Search service returned HTTP ${error.response.status}: ${error.response.statusText}`,
          };
        }
      }

      return {
        success: false,
        error: `Search failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
