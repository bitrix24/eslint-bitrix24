// `sourceCode.getNodeByRangeIndex()` of oxlint 1.97.0 throws inside `declare module`,
// `declare global` and `namespace` blocks: the visitor keys of `TSModuleDeclaration` list
// `attributes`, which such nodes do not have, and oxlint's traversal skips only `null`
// children (oxc-project/oxc#30960). @stylistic rules call it on every object literal, so
// one such block made oxlint drop every JS plugin diagnostic of the file.
//
// `withSafeSourceCode` hands rules a source code whose `getNodeByRangeIndex()` skips
// missing children of any kind. The rest reads through to oxlint's source code.

const wrapped = new WeakMap();

// The deepest node containing `index`, or `null` if the program does not contain it.
function getNodeByRangeIndex(sourceCode, index)
{
	const { ast, visitorKeys } = sourceCode;
	if (index < ast.range[0] || index >= ast.range[1])
	{
		return null;
	}

	let node = ast;
	descend:
	for (;;)
	{
		for (const key of visitorKeys[node.type] ?? [])
		{
			const value = node[key];
			for (const child of Array.isArray(value) ? value : [value])
			{
				if (child?.range && child.range[0] <= index && index < child.range[1])
				{
					node = child;
					continue descend;
				}
			}
		}

		return node;
	}
}

/**
 * @param {object} sourceCode - oxlint's source code; one object serves every file of a thread
 */
export function withSafeSourceCode(sourceCode)
{
	let safe = wrapped.get(sourceCode);
	if (safe)
	{
		return safe;
	}

	const safeGetNodeByRangeIndex = (index) => getNodeByRangeIndex(sourceCode, index);
	const bound = new Map();
	safe = new Proxy({}, {
		get(target, property)
		{
			if (property === 'getNodeByRangeIndex')
			{
				return safeGetNodeByRangeIndex;
			}

			const value = Reflect.get(sourceCode, property, sourceCode);
			if (typeof value !== 'function')
			{
				return value;
			}

			// methods of oxlint's source code need it as `this`
			let method = bound.get(property);
			if (!method || method.original !== value)
			{
				method = { original: value, bound: value.bind(sourceCode) };
				bound.set(property, method);
			}

			return method.bound;
		},
		has: (target, property) => Reflect.has(sourceCode, property),
	});
	wrapped.set(sourceCode, safe);

	return safe;
}
