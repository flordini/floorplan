# Floorplan Studio

Floorplan Studio is a desktop-first 2D editor for metric floor plans. Paint areas like spreadsheet cells, place editable objects between grid lines, and keep walls, furniture, references, and annotations on separate layers. The included bathroom example has a 250 × 260 cm interior and a 73.5 × 42 cm vanity.

## Run locally

Install Node.js 24 and run:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For the production build, run `npm run build` and serve `dist/` over HTTP with `npm run preview` or another static server. Offline reloads work after the production app has loaded once and installed its service worker over HTTPS or localhost.

## Edit a plan

1. Use the project menu to open a blank plan, reopen the bathroom, or import a JSON project file.
2. Select **Construction** and choose **Wall**. Set **Wall thickness** in the drawing properties and drag along the wall centerline. Select the finished rectangle to edit its length and thickness. The grid is 10 cm initially. Click the centimeter value beside the magnet in the canvas toolbar to set a separate snap increment, such as 2.5 cm. Click the magnet to toggle snapping or hold **Alt** while drawing to bypass it.
3. Draw a rectangle on **Furniture and objects**. Switch to **Select**, click it, and enter `73.5` and `42` in **Width** and **Height**. Drag the object to move it. Use the middle handles on the left or right to change width, or the top or bottom to change height. Corner handles resize both dimensions, and the round handle rotates the shape.
4. Select **Floor surfaces** and choose **Paint cells**. Use **Select cells** to paint a rectangular range, clear it, move it, copy it, or convert its paint to objects. Hold **Shift** to start a fresh range inside the existing range.
5. Drag with **Measure distance** to make a persistent annotation. Draw and select a polygon or rectangle to see its area. Add vertices by clicking, then close the polygon by clicking its starting point or pressing **Enter**.
6. Import a reference image from the project menu. Select **Calibrate scale**, drag between two known points, enter their distance in centimeters, then adjust opacity or lock the image.

Scroll to zoom around the cursor, use **Space + drag** to pan, and press **0** to fit the visible drawing. The keyboard menu lists the editing shortcuts. Use **Shift** to add to a selection, constrain drawing and drags, or rotate in 15° increments.

The current project is recovered from browser storage. **Save project** downloads JSON. **Save as** changes the active title and downloads a named copy. **Export** downloads JSON, SVG, or PNG. JSON retains hidden layers, locks, grid settings, and embedded reference images. SVG and PNG contain visible drawing content.

## Add a door or fixture

Choose **Prefabs** in the top bar to browse or search 111 bathroom items. The [bathroom prefab catalog](docs/BATHROOM_PREFABS.md) lists every option and its starting dimensions. Click on the canvas to place the object on the active layer. For a door or window, click the opening's left end at the wall centerline. For a vanity or shower, click its top-left corner.

With the object selected, use **Properties** to set exact dimensions and rotation and edit its prefab settings. A door's opening width controls both the leaf length and the radius of the circular swing. Set the hinge side, swing direction, and angle. A window has a configurable number of panes. A vanity supports zero, one, or two basins. A shower has drain and screen options. Each prefab moves, resizes, and rotates as a single object.

Place doors and windows in a gap in the wall. Prefabs draw their own geometry and leave wall segments in place. Open the bathroom example to see a door, vanity, and shower prefab in context.

## Review changes from an AI assistant

1. Open the project menu and choose **Preview proposed changes**.
2. Download the current project JSON and copy the assistant instructions from the dialog. Send both to your assistant along with the changes you want. Attach a PNG export if the assistant needs visual context.
3. Paste the returned JSON or load it from a file. Choose **Preview changes**. The canvas shows proposed geometry, with dashed outlines for current bounds and solid outlines for proposed bounds. The review panel lists exact values for each change.
4. Choose **Apply** to save the whole proposal as one undoable change. **Discard** closes the preview and leaves the plan as it was.

The first proposal format edits existing objects' positions, dimensions, and rotations. Review takes place entirely in your browser. See [Assistant proposal format](docs/AI_PROPOSALS.md) for a complete example.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright suite serves the production build from a GitHub Pages–style subdirectory. Set `FLOORPLAN_CHROMIUM` to an installed Chromium executable to run the suite with that browser.

## Deploy on GitHub Pages

In the repository, open **Settings → Pages** and choose **GitHub Actions** as the source. The included workflow runs verification on pull requests and builds and deploys `dist/` from `main`. If Pages was enabled after a failed deployment, rerun the workflow from the **Actions** tab. Other static hosts can serve the same build.

## Documentation

- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Product specification](docs/PRODUCT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap and limitations](docs/ROADMAP.md)
- [Changelog](docs/CHANGELOG.md)
