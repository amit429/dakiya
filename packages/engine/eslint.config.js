import base from '@dakiya/config/eslint/base';

export default [
  ...base,
  {
    files: ['src/cli.ts'],
    rules: { 'no-console': 'off' },
  },
];
