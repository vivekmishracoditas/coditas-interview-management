# Requirements Document: Slugify Module

## Overview
Create a single Node.js module `src/slugify.js` that exports a `slugify(text)` function for converting text into URL-friendly slugs.

## Functional Requirements

### Core Function: `slugify(text)`
The function must:
1. **Lowercase**: Convert all characters to lowercase
2. **Replace non-alphanumeric runs**: Replace each contiguous sequence of non-alphanumeric characters (anything not a-z, 0-9) with a single hyphen (`-`)
3. **Trim hyphens**: Remove any leading or trailing hyphens from the result

### Input/Output Examples
| Input | Output |
|-------|--------|
| `"Hello World"` | `"hello-world"` |
| `"Hello, World!"` | `"hello-world"` |
| `"  spaced  "` | `"spaced"` |
| `"---"` | `""` |
| `""` | `""` |
| `"@#$%^&*"` | `""` |
| `"Multiple---hyphens"` | `"multiple-hyphens"` |
| `"CamelCase"` | `"camelcase"` |

## Non-Functional Requirements
- **Single module**: All logic in `src/slugify.js` only
- **No CLI**: No command-line interface
- **No external dependencies**: Only a test runner (e.g., Jest, Vitest, or Node's built-in test runner)
- **Tests runnable via `npm test`**: Standard npm test script

## Test Coverage Requirements
Unit tests must cover at minimum:
1. **Normal sentence** - e.g., `"Hello World"` → `"hello-world"`
2. **Punctuation** - e.g., `"Hello, World!"` → `"hello-world"`
3. **Empty string** - `""` → `""`
4. **String of only symbols** - e.g., `"@#$%"` → `""`

## Assumptions Made
1. "Alphanumeric" means ASCII letters (a-z, A-Z) and digits (0-9) only - Unicode letters/digits are treated as non-alphanumeric
2. The test runner choice is left to implementation (Jest, Vitest, or Node's native test runner)
3. Package.json will be created/updated to include the test script
4. The module uses CommonJS (`module.exports`) unless the project uses ESM

## Acceptance Criteria
- [ ] `src/slugify.js` exports a `slugify` function
- [ ] Function passes all specified transformation rules
- [ ] Unit tests exist for all 4 required cases
- [ ] `npm test` runs tests successfully
- [ ] No additional files beyond the module and test file(s)