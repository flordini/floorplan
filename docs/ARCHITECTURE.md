# Architecture

## Stack

React, TypeScript, and Vite produce a static client bundle. React state holds a bounded document history and transient editor state. SVG provides centimeter rendering and pointer hit testing. Lucide supplies bundled UI icons. Vitest exercises model logic and Playwright checks the production editor. The runtime uses browser storage, SVG, Canvas, and Service Worker APIs.

## Coordinate system

One world unit equals one centimeter. X increases rightward and Y downward, including through negative values. Object positions and sizes are axis-aligned local bounds. Rotation is in degrees clockwise about the object's center. Lines, dimensions, and polygons store points normalized to their bounds so transform logic can edit size and position without replacing their internal shape. A viewport holds pixel translation and pixels per centimeter.

Paint pieces are rectangles with independent fill and border styles. Applying a brush to an overlap subtracts the edited footprint from existing paint before adding the new footprint. A grid change therefore affects future brush sampling and the display pattern. The range tool cuts against physical bounds, including after a grid change.

## Data and editing

`project.ts` defines the schema, validation, paint operations, and snapshot history. The top-level project has a schema version, name, grid and snap settings, and ordered layers. Each layer owns its paint and objects. Groups are IDs shared by objects and can span layers. Layer and object order determine rendering order.

`geometry.ts` and `commands.ts` implement geometry and document operations independently of React. `App.tsx` coordinates user actions. `canvas.tsx`, `drawing.tsx`, and `ui.tsx` render editor surfaces. Pointer gestures retain the starting document and render a transient preview. A completed action records one document state. Tool, selection, theme, and viewport changes are session state. Undo keeps up to 60 previous document snapshots with structural sharing between edits.

`files.ts` validates JSON on open, manages browser storage, embeds raster images, and downloads files. SVG export serializes visible drawing layers with a tight padded view box. PNG export rasterizes that SVG within a 4096-pixel maximum edge. The Vite build generates a service worker cache manifest for its own app shell and assets. Relative asset paths support Pages project URLs and root deployments.

## Rectangular walls

New walls use the existing wall kind with a rectangular footprint, length on local X, and thickness on local Y. Draw gestures follow the centerline and convert the endpoints to a footprint and rotation. On import, legacy straight wall paths convert to filled rectangles using the original endpoints, stroke color, and stroke width. Original object IDs are retained. Legacy multi-segment paths keep their original rendering for compatibility.

## Prefabs

The version 1 project format adds a `prefab` shape kind with validated, type-specific settings. Existing project files continue to load. Each prefab is a single shape, with a bounding box in centimeters and generated SVG parts. Geometry stays linked through editing, copying, saving, and export. `prefab-model.ts` stores defaults and door geometry. `prefab-drawing.tsx` renders the parts, using an SVG circular arc for door swings. Fit and export include the swing extrema beyond the door frame. The bathroom library adds stable fixture IDs backed by normalized rectangle, ellipse, polygon, and polyline descriptors in `fixture-catalog.ts`. `fixture-drawing.tsx` resolves them into the object’s centimeter dimensions. The library and the editor use the same drawing components.

## Assistant proposals

`proposal.ts` implements an independent versioned import format for geometry edits. It checks each object ID, lock and visibility, and the previously exported geometry before constructing a proposed project through the existing document edit operation. The original project schema is unchanged. Preview state lives outside document history and storage. Apply records the batch against its reviewed base as a single history entry.

## Assumptions and open decisions

- One active plan per origin and browser profile is recovered. Use JSON for backups and multiple plans.
- A measurement is an independent annotation. Moving a fixture leaves the measurement endpoints where the user placed them.
- Group IDs link selection and movement. Objects keep their existing layers and have individual transforms.
- Distance labels display centimeters or meters. Numeric fields use centimeters.
- A future revision should set performance targets using realistic multi-room files before selecting paint indexing, rendering virtualization, or persistent storage changes.
