# Implementation plan

1. Define centimeter geometry, a versioned project format, paint regions, and a bathroom fixture.
2. Build the SVG workspace, viewport controls, editing gestures, inspector, and layer controls.
3. Add persistence, project files, image calibration, exports, and bundled offline support.
4. Verify geometry and representative browser workflows. Build the static bundle and configure GitHub Actions and Pages.

The default project is a 250 × 260 cm example. Browser storage keeps one active recovery snapshot. Save copies as portable files when switching projects.
