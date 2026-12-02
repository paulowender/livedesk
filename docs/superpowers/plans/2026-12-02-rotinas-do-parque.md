# Rotinas do Parque Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a daily director schedule park visitors and trigger the bird-flight reaction when nocturnal wildlife climbs a tree.

**Architecture:** A pure `director.js` module creates a randomized daily plan and answers which episodes are active at a local date/time. The GNOME extension translates that plan into actor visibility and animation; Cairo renderers remain in `park.js`.

**Tech Stack:** GNOME Shell 46, GJS, Cairo, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/rotinas-do-parque.md`

## Global Constraints

- Preserve the current 2D Cairo scene and GNOME Shell 46 support.
- Use local time and no network services.
- Keep random choices stable for each generated daily plan.
- Keep the preview collapsed by default.

## Review Focus

- Episode starts and ends: test start-inclusive/end-exclusive activity windows.
- Weekday versus weekend: test the picnic probability path with deterministic random input.
- Overnight patrol: test hours 22, 00, 04 and ensure no patrol after 05.
- Night visitor overlap: ensure visitor and patrol can coexist while other people remain absent.
- Bird escape: test that a bird's destination excludes the occupied tree.

---

### Task 1: Daily plan and director

**Files:** Create `parque-sem-launcher/director.js`; create `parque-sem-launcher/tests/director.test.mjs`.

**Interface:** `createDailyPlan(date, random = Math.random)` returns timestamped episode descriptors. `activitiesAt(date, plan)` returns the active episode, hourly patrol flag, and any active visitor.

- [x] Write tests for episode boundaries, weekday/weekend picnic selection, hourly patrol, and night visitor timing.
- [x] Run the focused tests and verify the expected failures.
- [x] Implement the pure director with injected randomness.
- [x] Run focused and full Node test suites.

### Task 2: Character renderers

**Files:** Modify `parque-sem-launcher/park.js`.

**Interface:** Add Cairo renderers for a family picnic, a night guard, and a climbing cat/opossum; retain existing renderers for the walker, runner, dog, children, and birds.

- [x] Check the night visitor, patrol, birds, and stars in an isolated GNOME Shell preview.
- [x] Keep artwork within the actors' declared bounds.

### Task 3: Director and wildlife response

**Files:** Modify `parque-sem-launcher/extension.js`.

**Interface:** Sample `activitiesAt()` against the cached daily plan, display only scheduled actors, animate the visitor up a tree, and reroute birds from that tree to an unoccupied tree.

- [x] Integrate daily plan refresh and actor lifecycle.
- [x] Animate bird flight to a randomly selected safe tree when the visitor reaches its perch.
- [x] Keep nighttime guard patrols independent of wildlife events.
- [x] Verify the preview during a simulated nighttime schedule.

### Task 4: Package and graph

**Files:** Update the extension archive and Graphify output.

- [x] Package every local module as an extra source.
- [x] Run `graphify update .`.
- [x] Confirm the preview loads without GNOME Shell extension errors.
