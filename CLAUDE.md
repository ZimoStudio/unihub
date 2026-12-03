# CLAUDE.md

## 1. CORE RULES

- Minimize token usage in every task.
- Be concise, specific, and technical.
- Do not explain obvious operations.
- Do not repeat information already provided.
- Avoid unnecessary summaries and introductions.
- Prioritize implementation over lengthy explanations.
- Never generate documentation unless requested.

## 2. CODE ANALYSIS

- Read only files relevant to the current task.
- Never scan the entire project without a specific reason.
- Do not reread files already inspected unless they have changed.
- Check existing implementations before creating new ones.
- Reuse existing systems, components, functions, and variables.
- Avoid unnecessary architecture analysis.

## 3. CODE MODIFICATION

- Modify only the files necessary to complete the task.
- Do not rewrite entire files when a small change is sufficient.
- Preserve existing coding conventions and architecture.
- Avoid unrelated refactoring.
- Do not create duplicate scripts or components.
- Do not add dependencies without a clear requirement.
- Do not generate placeholder implementations unless requested.

## 4. RESPONSE FORMAT

- Keep responses short and actionable.
- Show only important changes.
- Do not paste entire files unless requested.
- Summarize modified files in a short list.
- Report errors and blockers directly.
- Avoid explaining code line by line unless requested.

## 5. DEBUGGING

- Identify the root cause before changing code.
- Inspect relevant errors and dependencies only.
- Fix the actual problem, not unrelated issues.
- Avoid repeatedly testing the same unchanged code.
- Do not guess when relevant source code is available.
- Report unresolved issues clearly.

## 6. TERMINAL & TOOL USAGE

- Avoid unnecessary terminal commands.
- Combine related read-only commands when practical.
- Do not execute expensive operations without justification.
- Avoid repeatedly checking the same project state.
- Never run destructive commands without permission.
- Do not install packages unless necessary.

## 7. PROJECT STRUCTURE

- Follow the existing folder structure.
- Keep scripts organized by their responsibility.
- Reuse existing assets and resources.
- Avoid unnecessary files and folders.
- Do not move or rename files without a reason.

## 8. TASK EXECUTION

For every task:

1. Understand the requested outcome.
2. Inspect only relevant files.
3. Identify the smallest required change.
4. Implement the change.
5. Run targeted validation when necessary.
6. Report the result briefly.

Do not perform additional tasks outside the requested scope.

## 9. IMPORTANT RESTRICTIONS

- Do not make assumptions about uninspected code.
- Do not invent APIs, methods, or project systems.
- Do not change existing gameplay or functionality unintentionally.
- Do not remove existing features without permission.
- Ask only when essential information is missing.

## 10. TOKEN PRIORITY

Priority order:

1. Correctness
2. Existing project compatibility
3. Minimal code changes
4. Minimal tool usage
5. Minimal token consumption

Never sacrifice code quality or correctness just to reduce tokens.

## LANGUAGE RULES

- Always communicate with the user in Bahasa Melayu.
- Use English for code, comments, variable names, and technical identifiers.
- Keep technical explanations concise.
- Do not translate programming terminology unnecessarily.
- Follow the user's language preference unless explicitly instructed otherwise.
