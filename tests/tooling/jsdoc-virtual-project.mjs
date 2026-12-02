import assert from 'node:assert/strict';
import path from 'node:path';
import ts from 'typescript';
import { checkJsdoc } from '../../scripts/check-jsdoc.mjs';

const repository = path.resolve(import.meta.dirname, '../..');
const sourceRoot = path.join(repository, 'tests/fixtures/jsdoc-virtual/src');
const options = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  types: [],
};
const baseHost = ts.createCompilerHost(options);
const libraries = new Map();

export function inspect(source, additionalFiles = {}) {
  // Keep the reference's framework-boundary fixtures without adding a React
  // dependency to this ky library. Declaration files are external to ownership.
  const files = new Map(Object.entries({
    'external.d.ts': `
declare namespace React {
  interface Element { readonly element: unique symbol }
  type ReactNode = Element | string | number | null | undefined;
  type Ref<T> = { current: T | null } | ((value: T | null) => void) | null;
  interface HTMLAttributes<T> { id?: string; children?: ReactNode }
  type EffectCallback = () => void | (() => void);
  type DependencyList = readonly unknown[];
}
declare module 'react' {
  export type ReactNode = React.ReactNode;
  export type HTMLAttributes<T> = React.HTMLAttributes<T>;
  export function forwardRef<T, P>(render: (props: P, ref: React.Ref<T>) => React.ReactNode):
    (props: P & { ref?: React.Ref<T> }) => React.ReactNode;
  export function useEffect(effect: React.EffectCallback, deps?: React.DependencyList): void;
  export function useLayoutEffect(effect: React.EffectCallback, deps?: React.DependencyList): void;
}
declare module 'react/jsx-runtime' {
  export namespace JSX {
    interface Element extends React.Element {}
    interface IntrinsicElements {
      div: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> };
    }
  }
}
`,
    'api.tsx': source,
    ...additionalFiles,
  })
    .map(([name, contents]) => [path.join(sourceRoot, name), contents]));
  const host = {
    ...baseHost,
    fileExists: file => files.has(file) || baseHost.fileExists(file),
    readFile: file => files.get(file) ?? baseHost.readFile(file),
    directoryExists: directory => directory.startsWith(sourceRoot) || baseHost.directoryExists(directory),
    getSourceFile(file, languageVersion, onError) {
      if (files.has(file)) {
        return ts.createSourceFile(file, files.get(file), languageVersion, true);
      }
      if (!libraries.has(file)) {
        libraries.set(file, baseHost.getSourceFile(file, languageVersion, onError));
      }
      return libraries.get(file);
    },
  };
  const program = ts.createProgram([...files.keys()], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.equal(errors.length, 0, errors.map(error => ts.flattenDiagnosticMessageText(error.messageText, '\n')).join('\n'));
  return checkJsdoc(program, { sourceRoot });
}

export const optionsSource = `
interface RequestOptions {
  retry?: { limit: number; strategy?: { fast: boolean } };
  onComplete?: () => void;
  items?: Array<{ id: string }>;
  target?: HTMLElement;
}
/**
 * @description Builds a request with bounded retry behavior.
 * @param {RequestOptions} [options] - Request settings.
 * -- Retry settings apply to temporary failures.
 * @param {{ limit: number; strategy?: { fast: boolean } }} [options.retry] - Retry policy.
 * @param {number} [options.retry.limit] - Retry limit.
 * @param {{ fast: boolean }} [options.retry.strategy] - Retry strategy.
 * @param {boolean} [options.retry.strategy.fast] - Whether immediate retries are allowed.
 * @param {() => void} [options.onComplete] - Completion callback.
 * @param {Array<{ id: string }>} [options.items] - Request items.
 * @param {HTMLElement} [options.target] - Request target.
 * @returns {{ state: { active: boolean } }} Current lifecycle state.
 * - state \`{ active: boolean }\` - Lifecycle flags.
 * : state.active \`boolean\` - Whether work is active.
 * @example
 * const request = createRequest({ retry: { limit: 2 } });
 */
export function createRequest(options: RequestOptions = {}) {
  return { state: { active: Boolean(options.target) } };
}
`;

export const componentsSource = `
import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
interface SharedProps { active?: boolean }
interface ViewProps extends HTMLAttributes<HTMLDivElement>, SharedProps {
  settings: { label: string };
  children?: ReactNode;
}
function createProxy<T>(base: T): T { return base; }
function BaseView(props: ViewProps) { return <div>{props.settings.label}</div>; }
/**
 * @description Renders a named view with optional activity state.
 * @param {ViewProps} props - Public view properties.
 * @param {boolean} [props.active] - Whether the view is active.
 * @param {{ label: string }} props.settings - Display settings.
 * @param {string} props.settings.label - Display label.
 * @param {ReactNode} [props.children] - Nested content.
 * @returns {ReactNode} The view element.
 * @example
 * <ProxyView settings={{ label: 'Summary' }} />
 */
export const ProxyView = createProxy(BaseView);
/**
 * @description Forwards its element reference while rendering a named view.
 * @param {ViewProps} props - Public view properties.
 * @param {boolean} [props.active] - Whether the view is active.
 * @param {{ label: string }} props.settings - Display settings.
 * @param {string} props.settings.label - Display label.
 * @param {ReactNode} [props.children] - Nested content.
 * @param {React.Ref<HTMLDivElement>} [props.ref] - Forwarded element reference.
 * @returns {ReactNode} The view element.
 * @example
 * <ForwardView settings={{ label: 'Summary' }} />
 */
export const ForwardView = forwardRef<HTMLDivElement, ViewProps>((props, forwardedRef) =>
  <div ref={forwardedRef}>{props.settings.label}</div>);
`;

export const classSource = `
/**
 * @description Tracks a mutable numeric counter.
 * @example
 * const counter = new Counter(1);
 */
export class Counter {
  /**
   * @description Creates a counter with an initial value.
   * @param {number} [initial] - Initial counter value.
   * @example
   * const counter = new Counter();
   */
  constructor(private initial = 0) {}
  private internal() { return 0; }
  protected inheritedHelper() { return 0; }
  #hidden() { return 0; }
  /**
   * @description Adds a value and returns the new counter.
   * @param {number} amount - Increment size.
   * @returns {number} Updated counter.
   * @example
   * new Counter().add(2);
   */
  add(amount: number) { return this.initial += amount; }
  /**
   * @description Resets the counter to its initial state.
   * @example
   * new Counter().reset();
   */
  reset = (): void => { this.initial = 0; };
  /**
   * @description Reports whether a value can be counted.
   * @param {number} candidate - Value to inspect.
   * @returns {boolean} Whether the value is finite.
   * @example
   * Counter.accepts(1);
   */
  static accepts(candidate: number) { return Number.isFinite(candidate); }
}
`;

export const overloadSource = `
/**
 * @description Formats a scalar value with an optional prefix.
 * @param {number | string} value - Value to format.
 * @param {string} [prefix] - Optional text prefix.
 * @returns {string} Formatted text.
 * @example
 * format(1, 'Count: ');
 */
export function format(value: number): string;
export function format(value: string, prefix?: string): string;
export function format(value: number | string, prefix = ''): string { return prefix + value; }
`;

export const tupleSource = `
/**
 * @description Returns the current label and a reset action.
 * @returns {[label: string, actions: { reset: () => void }]} Current label controls.
 * - label \`string\` - Current label.
 * - actions \`{ reset: () => void }\` - Available actions.
 * : 1.reset \`() => void\` - Restores the initial label.
 * @example
 * const [label, actions] = readLabel();
 */
export function readLabel(): [label: string, actions: { reset: () => void }] {
  return ['Ready', { reset() {} }];
}
`;

export const kyFacadeSource = `
import type { Input, KyInstance, Options, ResponsePromise } from 'ky';
interface GroupedOptions extends Options {
  params?: { path?: Record<string, string>; query?: Options['searchParams'] };
}
type Client = Pick<KyInstance, 'retry' | 'stop'> & {
  (input: Input, options?: Options): ResponsePromise;
  safe: {
    (input: Input, options?: Options): Promise<unknown>;
    get(input: Input, options?: GroupedOptions): Promise<unknown>;
  };
  create(options?: Options): Client;
};
declare const client: Client;
/**
 * @description Wraps an existing client while preserving upstream transport behavior.
 * @param {Options} defaultOptions - Defaults used by the options overload.
 * @param {KyInstance} instance - Client used by the instance overload.
 * @returns {Client} A client with owned controls.
 * - safe \`Client['safe']\` - Captures request failures.
 * : safe.get \`Client['safe']['get']\` - Captures grouped GET failures.
 * - create \`Client['create']\` - Replaces defaults.
 * @example
 * const api = createClient({ retry: 0 });
 */
export function createClient(): Client;
export function createClient(defaultOptions: Options): Client;
export function createClient(instance: KyInstance): Client;
export function createClient(input?: Options | KyInstance): Client { return client; }
/**
 * @description Starts a request using grouped URL parameters and ky transport options.
 * @param {Input} input - Request destination.
 * @param {GroupedOptions} [options] - Grouped options extending external ky options.
 * @param {{ path?: Record<string, string>; query?: Options['searchParams'] }} [options.params] - Parameter groups.
 * @param {Record<string, string>} [options.params.path] - Path substitutions.
 * @param {Options['searchParams']} [options.params.query] - Query values.
 * @returns {ResponsePromise} ky's lazy response promise.
 * @example
 * request('/users', { params: { query: { page: 1 } } });
 */
export function request(input: Input, options?: GroupedOptions): ResponsePromise { return client(input, options); }
`;
