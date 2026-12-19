---
name: geosai-web-quality
description: Apply when creating or fixing GeoSAI web pages, navigation, browser GIS tools, or interactive 3D visualizations. Prevent deployment and UI regressions.
---

# GeoSAI website quality

## Before editing

- Read [github-workflow](../github-workflow/SKILL.md). Explicitly fetch files and branch from `main`; never trust GitHub's reported default branch. The legacy branch once deployed an outdated site.
- Inspect the current shared navigation, CSS, logo, and Pages workflow on `main` before editing. Keep changes narrowly scoped; check other branches' deployment triggers and flag conflicts.

## Preserve the experience

- Ruang GIS is the main portal for GIS tools: integrate tools within the workspace without redirecting users to standalone tool pages.
- Preserve the shared logo, compact responsive menu, Ruang GIS, Landsat orbit and existing links. Add new learning visualizations as separate pages through the shared navigation.
- Check narrow mobile widths, menu opening/closing, touch targets, horizontal overflow, and desktop navigation.

## Validate interactive visualizations

- For any new or updated globe, follow [GeoSAI globe UI](../geosai-globe-ui/SKILL.md); the visible globe and desktop controls must fit in the first viewport.

- Use real 3D geometry with clearly labeled reference surfaces. State when a geoid or dataset is synthetic; distinguish visual exaggeration from real measurements.
- Test visible, nonblank output; context initialization alone does not prove rendering works. Check projection matrices, depth, resizing, and finite coordinates. Prefer a reliable fallback or explicit error over a blank canvas.
- Verify that drag, pinch/zoom, layer toggles, and sliders actually change the rendered output. Test 0× geoid undulation (surfaces coincide) and preserve the ellipsoid's true proportions.
- Run syntax and relevant existing tests; inspect a rendered desktop and mobile preview. Pixel-level tests supplement but do not replace a browser check.

## Delivery

- Open a concise PR to `main`; inspect its diff for unrelated changes and verify the base branch.
- Report exactly which tests passed and which remain unverified. After an authorized merge, confirm the Pages deployment and live behavior; never claim a PR is already live.
- Incident reference: [PR #38](https://github.com/geosai-geospatial/data-repository/pull/38) introduced a blank globe and stale navigation; [PR #39](https://github.com/geosai-geospatial/data-repository/pull/39) proposed the correction. Lessons recorded 2026-12-18.
