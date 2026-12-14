import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      'apps/client/public/assets/decoders/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/.husky/**',
      '**/playwright-report/**',
      '**/test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ['apps/client/src/**/*.{ts,tsx}', 'packages/ui/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': hooks },
    rules: hooks.configs.recommended.rules,
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/packages/*/src/**',
                '**/apps/*/src/**',
                '@da-hanh/*/src/**',
                '@da-hanh/*/dist/**',
              ],
              message: 'Use the public workspace package export.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/{shared,game-core,content,protocol}/src/**/*.ts'],
    languageOptions: {
      globals: { ...Object.fromEntries(Object.keys(globals.node).map((key) => [key, 'off'])) },
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'three',
                'three/*',
                '@react-three/*',
                'node:*',
                '@da-hanh/ui',
                '@colyseus/*',
              ],
              message: 'Domain packages must remain independent of DOM, rendering and transport.',
            },
          ],
        },
      ],
    },
  },
  // The network harness intentionally composes the real server and client adapters.
  {
    files: ['tests/network/**/*.ts', 'tests/content/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  prettier,
);
