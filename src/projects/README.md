# `src/projects/`

Gitignored workspace for skill-generated Remotion video projects (`src/projects/*/` in `.gitignore`).

## Auto-Discovery Contract

`src/Root.tsx` automatically discovers every `src/projects/<slug>/compositions.tsx` file via `import.meta.webpackContext` so generated projects register in Remotion Studio and CLI without editing tracked `src/Root.tsx`.

Each `src/projects/<slug>/compositions.tsx` must export `ProjectCompositions: React.FC` (or a default React component) returning one or more `<Composition>` elements:

```tsx
import React from "react";
import { Composition } from "remotion";

export const ProjectCompositions: React.FC = () => {
  return (
    <>
      <Composition id="MyProjectReels" /* ... */ />
    </>
  );
};
```
