# SYNAPTIX — Interactive Knowledge Graph Prototype

A static, Vercel-ready prototype for CODERED '26.

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Deploy to Vercel
1. Push this folder to a GitHub repository (include `index.html` and `vercel.json` at repository root).
2. In Vercel, choose **Add New → Project** and import the repository.
3. Framework Preset: **Other**. Build Command: leave blank. Output Directory: `.`.
4. Deploy. Then open the production URL in an incognito/private browser to verify public access.

## Implemented in this prototype
- Animated canvas-based graph with pulsing nodes and relationship links.
- Drag-to-reposition nodes, pan, zoom, fit-to-view and search.
- Rule-based candidate entity extraction from pasted text.
- Sentence co-occurrence relationship mapping with transparent labels.
- Entity inspection, graph metrics and JSON export.
- Responsive dashboard layout.

## Important limitation
Entity extraction and relationship labels are heuristic and run locally in the browser. This prototype does not currently use an LLM, external knowledge base, persistent database, user authentication, or factual verification. Candidate relationships must be reviewed before being treated as facts.
