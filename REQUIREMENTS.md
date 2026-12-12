# Requirements Document

## Overview
Create a new file named `test.md` containing a single line of text: "test"

## Functional Requirements
1. Create file `test.md` in the project root directory
2. File content must be exactly one line: `test`
3. File must use UTF-8 encoding
4. Line ending should be standard for the platform (LF on Unix/macOS)

## Non-Functional Requirements
- File creation should be atomic (no partial writes)
- No additional metadata or formatting beyond the single line

## Assumptions
- Project root is `/Users/coditas-m/Documents/AIPractice/coditas-interview-management`
- No existing `test.md` file exists (will overwrite if present)
- Standard file permissions are acceptable

## Acceptance Criteria
- [ ] File `test.md` exists in project root
- [ ] File contains exactly one line: `test`
- [ ] No trailing whitespace or additional characters