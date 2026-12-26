import ts from "typescript-eslint";
export default [
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: ts.parser },
    rules: {
      "no-dupe-keys": "error",
      "no-constant-condition": "error",
      "no-unreachable": "error",
      "no-debugger": "error",
      "no-unsafe-finally": "error",
    },
  },
];
