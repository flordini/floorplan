# Product specification

Floorplan Studio combines spreadsheet paint, freely positioned vector shapes, and metric measurements in a compact 2D canvas. The initial audience is someone planning rooms, furniture, flooring, gardens, or renovations in a desktop browser.

## Canvas and tools

The workspace has horizontal and vertical rulers, a draw toolbar, layer controls, a contextual inspector, and a status bar. The world expands through panning and supports negative coordinates. View options include light and dark interface themes, zoom at the pointer, fit to visible content, grid visibility, and snapping. Grid intervals are 1, 5, 10, 20, and 50 cm. Snapping uses its own editable centimeter increment beside the magnet in the canvas toolbar, including fractional values such as 2.5 cm.

Brush and eraser operate on the active layer at the current grid interval. Rectangular ranges support style application, deletion, movement, clipboard commands, and conversion into rectangle objects. Changing the display grid preserves existing paint bounds.

Vector tools include rectangles, ellipses, lines, polygons, walls, labels, and persistent distance dimensions. Vector editing supports exact centimeter values, mouse handles, rotation, nudging, duplication, grouping, locking, within-layer z-order, alignment, and distribution. Edge midpoint handles resize along one local axis and hold the opposite edge fixed. Reference images use proportional corner handles. The inspector reports rectangle, ellipse, and polygon areas. Distance annotations store their endpoints as geometry. New walls are filled rectangles defined by centerline endpoints and a physical thickness. The inspector exposes wall length and thickness as independent dimensions.

## Prefabs

The searchable Prefabs library inserts 111 bathroom fixtures and symbols, including configurable door, window, vanity, and shower objects. [Full bathroom prefab catalog](BATHROOM_PREFABS.md) A prefab's parts share its translation, dimensions, rotation, layer, and document history. Door leaf and circular swing derive from the opening width, hinge side, swing direction, and angle. Doors and windows fit into a prepared wall gap. Windows support one to four panes, vanities support zero to two basins, and showers expose their drain location and front screen.

## Layers and files

Six organizational layers start each project. All accept any object or paint. Layers support user-defined names, visibility, locking, opacity, and ordering. Hidden layers remain in portable project data and are omitted from image exports.

Reference images embed in the project and can be moved, resized, faded, locked, or scaled against a two-point measured distance. The app auto-saves one active project, supports undo and redo for document edits, and opens or saves versioned JSON files. Export supports SVG and PNG.

## Assistant proposals

Users can export project JSON for an assistant and preview a geometry proposal returned as JSON. The proposal identifies existing objects by ID and records their expected geometry. The editor checks the full batch, highlights current and proposed bounds, and lists the changes before the user applies or discards them. Applying a batch is one undoable action.

## Initial layout and acceptance

The independent bathroom example demonstrates walls with a door opening, a tiled floor, shower, toilet, vanity, storage, movement, and clearances. The spreadsheet's PDF informed the grid and display of metric annotations. The sample uses an original layout and the requested 250 × 260 cm room dimensions.

The browser suite reconstructs the room from scratch, sets and edits fractional furniture dimensions, verifies layering and paint geometry across grid changes, places a distance annotation, exercises undo and redo, reloads the project, round-trips JSON, and tests static hosting under a project subdirectory.
