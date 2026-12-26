# 3D manifest

One row in `viewer_manifests` belongs to a listing or a project. Units are metres. `x` and `z` are the room's corner, `w` and `d` its size.

```json
{
  "version": 1,
  "illustrative": true,
  "note": "Shown to visitors above the model.",
  "views": ["exterior", "interior", "floor_plan", "exploded_view", "isometric"],
  "defaultModelId": "h1-house",
  "models": [{
    "id": "h1-house",
    "label": "Whole house",
    "floors": [{
      "id": "ground", "label": "Ground floor", "level": 0, "floorPlanId": "h1-ground-plan",
      "rooms": [{ "id": "kitchen", "name": "Kitchen", "kind": "kitchen", "x": 0, "z": 0, "w": 4, "d": 5 }]
    }],
    "features": [{ "id": "garden", "label": "Garden", "kind": "garden", "x": -5, "y": 0, "z": 6, "w": 5, "d": 4 }]
  }]
}
```

Apartment layouts are extra models with `apartmentTypeId` and `bedrooms`. Raise `version` when the content changes: commands for an older version are refused.

Flow: tool call, names resolved to manifest IDs, `viewer_action` sent to the browser, the scene moves, the browser posts to `/api/ai/viewer-result`, and only then does the assistant report the outcome. Silence for 9 seconds counts as failure.
