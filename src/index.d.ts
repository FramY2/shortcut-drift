export type LayoutId = 'us' | 'it' | 'de' | 'fr' | 'es' | 'gb'
export type Modifier = 'Control' | 'Alt' | 'Meta'
export type Engine = 'chromium' | 'chrome' | 'msedge' | 'firefox' | 'webkit'
export type Kind = 'primary' | 'guard'
export type Status = 'pass' | 'regression' | 'fixed' | 'existing' | 'unmapped' | 'error'
export type Layout = {
  readonly name: string
  readonly keys: Readonly<Record<string, readonly [string | null, string | null]>>
}
export const layouts: Readonly<Record<LayoutId, Layout>>
export type KeyStroke = { key: string, code: string, shiftKey: boolean }
export type Stroke = KeyStroke & { modifiers: Modifier[] }
export function strokeForKey(layoutId: LayoutId, character: string): KeyStroke | null
export function strokeForCode(layoutId: LayoutId, code: string, shiftKey?: boolean): KeyStroke | null
export function strokeLabel(stroke: (KeyStroke & Partial<Pick<Stroke, 'modifiers'>>) | null): string

export type Assertions = {
  focus?: string
  visible?: string
  hidden?: string
  prevented?: boolean
  text?: { selector: string, value: string }
}
export type Expectation = { [K in keyof Assertions]-?: Required<Pick<Assertions, K>> & Assertions }[keyof Assertions]
export type ShortcutCase = {
  id: string
  label?: string
  from: string
  setup?: { click: string }[]
  modifiers?: Modifier[]
  layouts?: LayoutId[]
  expect: Expectation
} & (
  | { key: string, code?: never, shift?: never, guard?: { layout: LayoutId, expect: Expectation } }
  | { code: string, shift?: boolean, key?: never, guard?: never }
)
export type Suite = {
  $schema?: string
  name: string
  layouts: LayoutId[]
  ready?: string
  timeoutMs?: number
  settleMs?: number
  cases: ShortcutCase[]
}
export interface MatrixRow {
  id: string
  label: string
  layout: LayoutId
  layoutName: string
  kind: Kind
  from: string
  setup: { click: string }[]
  expect: Expectation
  stroke: Stroke | null
  binding: { key: string } | { code: string, shift: boolean }
  reference?: LayoutId
}
export type Observation =
  | { pass: boolean, failures: (keyof Assertions)[], focus: string, prevented: boolean, transient?: (keyof Assertions)[], error?: never }
  | { pass: false, error: string }
export interface Comparison extends MatrixRow {
  base: Observation | null
  head: Observation | null
  status: Status
}
export interface Report {
  format: 'shortcut-drift/1'
  suite: string
  browser: Engine
  version: string
  base: string
  head: string
  timing: { ready: string | null, timeoutMs: number, settleMs: number }
  rows: Comparison[]
  summary: Record<Status | 'total', number>
}
export interface CompareOptions {
  base: string
  head: string
  baseLabel?: string
  headLabel?: string
  browser?: Engine
  jobs?: number
  layout?: LayoutId
  caseId?: string
  kind?: Kind
}
export function validateSuite(suite: unknown): Suite
export function buildMatrix(suite: Suite): MatrixRow[]
export function compare(suite: Suite, options: CompareOptions): Promise<Report>
export function exitCode(report: Report, options?: { strict?: boolean }): 0 | 1 | 2
export function summaryText(report: Report): string
export function renderHTML(report: Report): Promise<string>
export function renderMarkdown(report: Report): string
export function writeReport(report: Report, directory: string): Promise<string>
