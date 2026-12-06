# Changelog

## 0.3.0

- Added a searchable catalog of 111 bathroom prefabs, including tubs, enclosures, drains, showerheads, sanitaryware, accessories, and service symbols drawn from SVG primitives.
- Made walls filled rectangles with independent length and thickness. Existing straight walls convert on load.

## 0.2.0

- Added configurable door, window, vanity, and shower prefabs with linked parts and exact circular door swings.
- Updated the bathroom example to use editable door, vanity, and shower prefabs.

## 0.1.2

- Added edge midpoint handles for resizing a shape along one axis, with snapping along the shape’s local axis.

## 0.1.1

- Added a local review workflow for assistant-generated object geometry proposals. Review compares current and proposed geometry and commits an accepted batch as one undoable edit.
- Moved the independent snap increment beside the magnet in the canvas toolbar and added browser coverage for fractional snapping with a different display grid.

## 0.1.0

- Added a metric canvas with rulers, independent grid and snapping, layer editing, and theme controls.
- Implemented physical paint regions, vector drawing and transforms, dimensions, and reference-image calibration.
- Added the original bathroom example, local recovery, versioned JSON, offline app loading, and SVG and PNG export.
- Added model and browser coverage, production build checks, and GitHub Actions deployment to Pages.
