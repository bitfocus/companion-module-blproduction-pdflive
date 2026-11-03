import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const baseConfig = await generateEslintConfig({
	enableTypescript: true,
})

export default [
	...baseConfig,
	{
		// The tests run against the compiled output in dist/
		files: ['test/**/*.mjs'],
		rules: {
			'n/no-unpublished-import': 'off',
		},
	},
]
