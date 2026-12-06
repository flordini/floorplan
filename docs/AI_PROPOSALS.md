# Assistant proposal format

Floorplan Studio accepts a small JSON proposal describing how to move, resize, or rotate existing objects. Give your assistant the project's JSON and the request. Use **Project menu → Preview proposed changes** to copy assistant instructions, load a file, or paste JSON. You can also attach a PNG export to give your assistant visual context.

## Example

```json
{
  "format": "floorplan-proposal",
  "version": 1,
  "edits": [
    {
      "objectId": "id-from-the-current-project-json",
      "expected": { "x": 172.5, "y": 12, "w": 73.5, "h": 42, "rotation": 0 },
      "set": { "x": 168.25, "rotation": 15 }
    }
  ]
}
```

Replace the example object ID and all five expected values with those from the exported project. Include only changed fields in `set`. X and Y describe the unrotated box's top-left position in centimeters. Width and height use centimeters. Rotation is clockwise in degrees around the object's center.

A proposal can contain up to 100 distinct objects. Each must be on a visible, unlocked layer and individually unlocked. The editor rejects the batch if a target is missing, duplicated, or stale, or its requested geometry is invalid. If geometry has changed since export, send the assistant a fresh JSON export. A proposal affects individual objects even when they belong to a group.

## Review

The canvas renders the proposed drawing with dashed outlines for current bounds and solid outlines for proposed bounds. The side panel shows exact old and new values. **Edit proposal** returns to the JSON. **Discard** leaves the current project intact. **Apply** records the entire proposal as one edit for undo and redo.

This version covers position, size, and rotation of existing objects. Adding or deleting objects, changing styles or layers, and editing painted cells remain regular editor operations. Review validates the file and its object geometry. Verify layout fit, wall clearances, and door swings on the drawing before applying.
