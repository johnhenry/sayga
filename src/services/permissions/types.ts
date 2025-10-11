/**
 * Permission System Types
 *
 * Implements security layer for tool execution
 */

export type PermissionAction = 'allow' | 'deny' | 'prompt';

export interface PermissionRule {
  tool: string;
  pattern?: string; // Glob pattern for arguments (e.g., "*.ts", "/src/**")
  action: 'allow' | 'deny';
  reason?: string;
}

export interface PermissionContext {
  tool: string;
  input: Record<string, any>;
  cwd: string;
}

export interface PermissionCheckResult {
  action: PermissionAction;
  reason?: string;
  matchedRule?: PermissionRule;
}

export interface PermissionSettings {
  mode: 'prompt' | 'allow-all' | 'deny-all';
  rules: PermissionRule[];
  rememberChoices: boolean;
}
