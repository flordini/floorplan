# Roadmap

## Implemented in 0.1

Centimeter canvas and rulers, grid and snap settings, cell painting and rectangular ranges, vector tools and dimensions, layer controls, grouping and basic arrangement, reference calibration, project recovery and JSON, image export, two themes, and the bathroom example.

## Implemented in 0.3

Searchable bathroom prefab catalog and rectangular walls with physical thickness.

## Implemented in 0.2

Configurable door, window, vanity, and shower prefabs with linked geometry and circular door swings.

## V1 follow-up

- Test the editor with a real renovation layout and profile large brush strokes, thousands of SVG objects, and embedded reference images.
- Add a layer object list for selecting obscured and nested items. Extend groups with a common transform and nested editing if that workflow proves useful.
- Add more test coverage for keyboard and pointer edge cases and validate across browsers.

## Current limitations

- Recovery stores one project in browser storage and shares the browser's storage quota. Large embedded images can exceed it. Save a portable JSON file when the editor reports a storage error.
- The in-app clipboard is session-scoped. Undo and redo history lasts for the current session.
- Range paint uses uniform four-sided borders. Clipped paint fragments can display new border edges along cuts.
- A group is a selection and movement aid. Handle-based resizing and rotation apply to single objects. Dimensions are fixed to drawn points. Wall openings are created by leaving a gap between rectangles.
- Raster reference imports are downsampled to a maximum edge of 2200 pixels. Calibration applies one uniform scale. PNG export is capped at 4096 pixels on the longest side.
- Layout and pointer tools target desktop browsers. The automated browser suite covers Chromium.

## Deferred

V2 covers parametric tiling and clipping, custom reusable object libraries, expanded prefab options, and drawer visualization, clearances and collision analysis, layout comparison, and spreadsheet import. V3 covers rooms and floors, wall elevations, materials, budgeting, design alternatives, PDF export, and physical print scale. 3D modeling is outside the roadmap.
