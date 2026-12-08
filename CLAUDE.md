# CLAUDE.md

## Writing tests

Tests use vitest and React Testing Library (`src/**/*.test.js(x)`, run with `npx vitest run`). Every test follows setup → action → assertion, with each step easy to see.

### Setup
- Build state only through real actions and user events, never by hand. In reducer tests, get to a state by dispatching actions (`reducer(state, {type: "SEARCH", query})`), not by spreading objects together.
- Start from a state that can happen in the app. For example, select an artist only after a search has returned results.
- Prove the starting condition when the test depends on it. If a test is about results arriving later, check they are not on screen before the response is sent.
- Reset shared fixtures and stubs in `beforeEach`, and clean them up in `afterEach` (`cleanup`, `vi.unstubAllGlobals`, `vi.restoreAllMocks`).

### Action
- Put the action on its own line(s), separate from setup and assertions: `const next = reducer(state, action)`, then `expect(next...)`. Don't run the action inside `expect(...)`.
- Helpers that perform an action only act, they don't wait or check. Put waits and checks in the test itself, or in a helper whose name says it waits (like `leaveAndComeBack`).
- Don't combine an await and an action on one line (`fireEvent.click(await findX())`). Get the element first, then act on it.

### Assertion
- Every test ends with an explicit `expect`. Don't use a lookup that throws (`getByText`, `findByText`, a custom finder) as the assertion. A `findBy...` can wait, but an `expect` must follow it.
- Keep checks at the end. If something needs checking in the middle of a flow, give it its own test.
- Check the full outcome, including what should be gone. When new data replaces old data, check that the new data is shown and the old data is not.
- To check that "nothing changed" in the reducer, use `expect(next).toBe(state)`.
- Every test must check behaviour. Don't write a test that only compares a constant with a copy of itself.
- jest-dom matchers aren't set up for vitest, so use `expect(screen.queryByText(x)).not.toBeNull()` / `.toBeNull()`.

### Checking that a test can fail
For tests that guard against a bug, briefly add the bug back (for example, remove the stale-results check in `src/state/reducer.js`), confirm the test fails, then restore the file with `git checkout`.
