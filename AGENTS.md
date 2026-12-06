# Floorplan Studio development

- Read `docs/ARCHITECTURE.md` and `docs/PRODUCT_SPEC.md` before changing the project model or interaction behavior.
- Store all geometry in centimeters. Preserve existing paint and object geometry when grid, snap, pan, or zoom values change.
- Route document mutations through the editing history. Commit pointer previews once on pointer release.
- Keep portable project files self-contained and validate imported data. Record schema changes in the architecture document and add migrations when the schema version advances.
- Use bundled dependencies for the editor and preserve static hosting and offline reloads.
- Run lint, type checking, unit tests, and a production build. Run the Playwright suite for interaction, persistence, and deployment-path changes.
- Update the relevant product documentation and changelog when editing behavior changes.
