export type NavTab = 
  | 'landing' 
  | 'overview' 
  | 'ask' 
  | 'architecture' 
  | 'files' 
  | 'symbols' 
  | 'dependencies' 
  | 'impact' 
  | 'history' 
  | 'settings' 
  | 'docs';

export interface Workspace {
  id: string;
  name: string;
  branch: string;
  filesCount: number;
  classesCount: number;
  functionsCount: number;
  languages: string[];
  testsCount: number;
  modulesCount: number;
  coverage: number;
  complexity: string;
  maxDependencyDepth: number;
}

export interface SemanticQueryResult {
  timeMs: number;
  query: string;
  summary: string;
  steps: {
    num: number;
    title: string;
    description: string;
  }[];
  references: {
    file: string;
    lines: string;
  }[];
  callers: {
    name: string;
    path: string;
  }[];
  usedTypes: string[];
  activeFileCode?: {
    filename: string;
    startLine: number;
    codeLines: { num: number; text: string; highlight?: boolean }[];
  };
}

export interface ImpactAnalysis {
  targetSymbol: string;
  overallRisk: 'HIGH' | 'MEDIUM' | 'LOW';
  directDependents: number;
  transitiveDependents: number;
  affectedFiles: {
    file: string;
    risk: 'HIGH' | 'MEDIUM' | 'LOW';
    exposed?: boolean;
  }[];
  treeNode: {
    symbol: string;
    type?: string;
    relation?: string;
    children?: {
      symbol: string;
      relation?: string;
      isHighRisk?: boolean;
      children?: {
        symbol: string;
        relation?: string;
        isHighRisk?: boolean;
      }[];
    }[];
  };
}

export interface CodeSymbol {
  id: string;
  name: string;
  kind: 'class' | 'function' | 'interface' | 'variable' | 'type';
  file: string;
  line: number;
  visibility: 'public' | 'private' | 'protected';
  callersCount: number;
}

export interface FileItem {
  path: string;
  size: string;
  lines: number;
  language: string;
  content: string;
}
