import { RuleTester } from 'oxlint/plugins-dev';
import { withLegacyNames } from '../plugins/legacy-names.js';

// Reports the type of the node getNodeByRangeIndex() finds at the first `bar` of the file.
const plugin = withLegacyNames({
	rules: {
		'node-at-bar': {
			create(context)
			{
				return {
					Program(node)
					{
						const { sourceCode } = context;
						const found = sourceCode.getNodeByRangeIndex(sourceCode.text.indexOf('bar'));
						context.report({ node, message: found?.type ?? 'none' });
					},
				};
			},
		},
	},
}, (name) => name);

const identifier = { message: 'Identifier' };

new RuleTester({
	languageOptions: {
		parserOptions: { lang: 'ts' },
	},
}).run('source-code', plugin.rules['node-at-bar'], {
	valid: [],
	invalid: [
		{ code: 'const bar = 1;', errors: [identifier] },
		{ code: 'foo({ bar });', errors: [identifier] },
		// TSModuleDeclaration lists `attributes` among its visitor keys and has no such property
		{ code: "declare module 'foo' { function bar(): void }", errors: [identifier] },
		{ code: 'declare global { const bar: string }', errors: [identifier] },
		{ code: 'namespace N { export const bar = 1; }', errors: [identifier] },
		// a module declaration without a body has no `body` property
		{ code: "declare module 'foo';\nconst bar = 1;", errors: [identifier] },
		{ code: "declare module 'foo' { interface Props { bar: {} } }", errors: [identifier] },
	],
});
