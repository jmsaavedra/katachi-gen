# Mitani Generative Origami Implementation Plan

**Date:** 2025-01-04
**Branch:** `mitani-algo-v2`
**Status:** Planning Phase
**Whitepaper:** [Jun Mitani - A Method for Designing Crease Patterns for Flat-Foldable Origami with Numerical Optimization](../../docs/JunMitani_generative-origami-whitepaper.pdf)

---

## Overview

Implementation of Jun Mitani's computational origami algorithm as a 6th pattern type in Katachi Gen. Unlike the 5 pre-defined patterns (Crane, Airplane, Pinwheel, Hypar, Flower), this will be **algorithmically generated** in real-time based on wallet's on-chain activity on Shape Network.

### Key Innovation
**Wallet blockchain participation → Algorithm parameters → Unique FOLD pattern → 3D origami NFT**

---

## Mitani Algorithm (5 Steps)

From the whitepaper, the algorithm generates flat-foldable crease patterns through:

### Step 1: Vertex Placement ⭐ **WALLET DATA INJECTION POINT**
- 4 corners (fixed)
- N edge vertices (uniformly spaced)
- M interior vertices (randomly placed, **seeded by wallet address**)

**Implementation:**
```javascript
function placeVertices(totalVertices, seed) {
    const rng = createSeededRNG(seed);
    const vertices = [];

    // Corners (fixed)
    vertices.push([0, 0], [1, 0], [1, 1], [0, 1]);

    // Edge vertices (uniform)
    const edgeCount = Math.floor(totalVertices * 0.3);
    const spacing = 1 / (edgeCount + 1);
    for (let i = 1; i <= edgeCount; i++) {
        const t = i * spacing;
        vertices.push([t, 0], [1, t], [1-t, 1], [0, 1-t]);
    }

    // Interior vertices (random, seeded)
    const interiorCount = totalVertices - vertices.length;
    for (let i = 0; i < interiorCount; i++) {
        vertices.push([
            0.05 + rng() * 0.9,
            0.05 + rng() * 0.9
        ]);
    }

    return vertices;
}
```

### Step 2: Delaunay Triangulation
- Connect all vertices with non-crossing lines
- Use existing library: `delaunator` or `d3-delaunay`
- Creates initial crease pattern structure

**Library:** `npm install delaunator`

### Step 3: Line Adjustment (Kawasaki Condition 1.1)
- Ensure **even number** of lines per interior vertex
- Remove lines from center outward
- **Challenge:** No guarantee of success (may need retry)

**Kawasaki Condition 1.1:** *Number of lines connecting to a single inner vertex is even*

### Step 4: Numerical Optimization (Kawasaki Condition 1.2)
- Move vertex positions to satisfy angle constraints
- Uses Newton's method with Lagrange multipliers
- Edge vertices stay fixed (infinite weight)
- Interior vertices move minimally

**Kawasaki Condition 1.2:** *Sums of alternating angles = 180°*

```
Σ θ(k,2j) = Σ θ(k,2j+1) = π
```

**Optimization Equation:**
```
E = Σ wi|Vi - Vi'|²

where:
- Vi = original vertex position
- Vi' = optimized vertex position
- wi = 1 (interior), ∞ (edge)
```

**Library:** `npm install numeric` for numerical methods

**Challenge:** May fail to converge → retry from Step 1

### Step 5: Mountain-Valley Assignment
- Assign M/V flags to each crease
- Validate local flat-foldability (Condition 2)
- **Challenge:** Global flat-foldability is NP-hard
- Paper solution: Manual validation by folding

**For our implementation:** Skip manual validation, rely on Origami Simulator's physics to handle foldability gracefully.

---

## Wallet Data → Pattern Complexity Mapping

### Shape Chain Engagement Metrics

```javascript
function calculateMitaniParameters(walletData) {
    const baseVertices = 8;      // Minimum (simple patterns)
    const maxVertices = 32;      // Maximum (insane complexity 🔥)

    // 1. Stack Rank (0-8 bonus vertices)
    //    Top 50: +8, Rank 5000: +0
    const stackRank = walletData.stackData?.rank || 5000;
    const stackBonus = Math.min(8, Math.floor((5000 - stackRank) / 600));

    // 2. NFT Collection Size (0-6 bonus vertices)
    //    320+ NFTs: +6, 0 NFTs: +0
    const nftCount = walletData.nftCount || 0;
    const nftBonus = Math.min(6, Math.floor(nftCount / 40));

    // 3. Transaction Activity (0-4 bonus vertices)
    //    300+ txs: +4, 0 txs: +0
    const txCount = walletData.transactionCount || 0;
    const txBonus = Math.min(4, Math.floor(txCount / 75));

    // 4. Account Age (0-3 bonus vertices)
    //    360+ days: +3, 0 days: +0
    const accountAgeDays = walletData.accountAgeDays || 0;
    const ageBonus = Math.min(3, Math.floor(accountAgeDays / 120));

    // 5. Medals/Achievements (0-3 bonus vertices)
    const medals = walletData.medals?.length || 0;
    const medalBonus = Math.min(3, medals);

    const totalVertices = Math.min(maxVertices,
        baseVertices + stackBonus + nftBonus + txBonus + ageBonus + medalBonus);

    return {
        totalVertices,
        edgeVertices: Math.floor(totalVertices * 0.3),
        interiorVertices: Math.floor(totalVertices * 0.7),
        complexity: totalVertices < 12 ? 'simple' :
                   totalVertices < 18 ? 'intermediate' :
                   totalVertices < 26 ? 'complex' : 'insane',
        estimatedSuccess: totalVertices < 12 ? 0.90 :
                         totalVertices < 18 ? 0.70 :
                         totalVertices < 26 ? 0.50 : 0.30,
        estimatedEdges: Math.floor(totalVertices * 2.5),
        warningLevel: totalVertices >= 26 ? '⚠️ HIGH COMPLEXITY - May require multiple retries' : null
    };
}
```

### Example Wallet Mappings

| User Type | Rank | NFTs | TXs | Age | Medals | **Vertices** | Complexity | Success Rate |
|-----------|------|------|-----|-----|--------|--------------|------------|--------------|
| New | 4500 | 5 | 20 | 30d | 0 | **8** | simple | 90% |
| Casual | 3000 | 50 | 100 | 90d | 1 | **13** | intermediate | 70% |
| Active | 1500 | 150 | 300 | 200d | 2 | **21** | complex | 50% |
| Power | 500 | 250 | 600 | 300d | 3 | **27** | insane | 30% |
| Whale | 50 | 320+ | 1000+ | 365d+ | 3 | **32** | INSANE 🔥 | 30% |

---

## Implementation Architecture

### File Structure

```
katachi-generator/
├── algorithms/
│   ├── mitani/
│   │   ├── index.js                    # Main orchestrator
│   │   ├── vertex-placer.js            # Step 1: Vertex placement
│   │   ├── delaunay-triangulator.js    # Step 2: Delaunay
│   │   ├── line-adjuster.js            # Step 3: Even connections
│   │   ├── optimizer.js                # Step 4: Newton's method
│   │   ├── mv-assigner.js              # Step 5: M/V flags
│   │   ├── fold-exporter.js            # FOLD format output
│   │   └── utils.js                    # Seeded RNG, helpers
│   └── parametric/                     # Keep existing parametric as fallback
│       └── ...
├── handlers/
│   ├── pattern.js                      # Update to support 'Mitani' type
│   └── ...
├── config.js                           # Add 6th pattern definition
└── docs/
    └── MITANI_IMPLEMENTATION_PLAN.md   # This file
```

### Integration with Existing System

**Update `config.js`:**
```javascript
const origamiPatterns = [
    { name: 'Traditional Crane', patternType: 'Crane', complexity: 'intermediate' },
    { name: 'Paper Airplane', patternType: 'Airplane', complexity: 'beginner' },
    { name: 'Geometric Pinwheel', patternType: 'Pinwheel', complexity: 'intermediate' },
    { name: 'Hyperbolic Paraboloid', patternType: 'Hypar', complexity: 'expert' },
    { name: 'Blooming Flower', patternType: 'Flower', complexity: 'intermediate' },
    // NEW
    {
        name: 'Mitani Algorithm',
        patternType: 'Mitani',
        complexity: 'dynamic',
        description: 'Algorithmically generated unique pattern based on your on-chain activity',
        isGenerative: true,
        requiresWalletData: true
    }
];
```

**Update `handlers/pattern.js`:**
```javascript
async function generatePatternCore(data, options = {}) {
    // ... existing code ...

    const selectedPattern = origamiPatterns[randomIndex];

    if (selectedPattern.patternType === 'Mitani') {
        const MitaniGenerator = require('../algorithms/mitani');

        // Calculate complexity from wallet data
        const params = MitaniGenerator.calculateMitaniParameters({
            stackData: data.stackData,
            nftCount: data.nftCount || 0,
            transactionCount: data.transactionCount || 0,
            accountAgeDays: data.accountAgeDays || 0,
            medals: data.medals || []
        });

        try {
            // Generate with retry strategy
            const result = await MitaniGenerator.generateWithRetry({
                seed: data.walletAddress + data.seed2,
                params,
                maxAttempts: 5,
                timeout: 30000 // 30 second timeout
            });

            // Inject FOLD data into pattern structure
            selectedPattern.fold = result.foldData;
            selectedPattern.complexity = result.complexity;
            selectedPattern.vertices = result.vertices;
            selectedPattern.maxFolding = 50 + (result.vertices * 1.5);

            console.log(`✅ Mitani pattern generated: ${result.vertices} vertices, ${result.attempts} attempts`);

        } catch (generationError) {
            console.error('❌ Mitani generation failed after max attempts:', generationError);

            // Fallback to parametric crane
            console.log('Falling back to parametric crane...');
            const ParametricGenerator = require('../algorithms/parametric');
            return ParametricGenerator.generateParametricCrane(data);
        }
    }

    // Continue with existing template flow...
}
```

---

## Retry Strategy with Graceful Degradation

```javascript
async function generateWithRetry(options) {
    const { seed, params, maxAttempts = 5, timeout = 30000 } = options;
    let complexity = { ...params };

    const startTime = Date.now();

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        // Check global timeout
        if (Date.now() - startTime > timeout) {
            throw new Error('Generation timeout after ' + timeout + 'ms');
        }

        console.log(`🔄 Attempt ${attempt}/${maxAttempts}: ${complexity.totalVertices} vertices`);

        try {
            // Step 1: Place vertices
            const vertices = placeVertices(complexity.totalVertices, seed);

            // Step 2: Delaunay triangulation
            const edges = delaunayTriangulate(vertices);

            // Step 3: Adjust lines (even connections)
            const adjustedEdges = adjustLines(vertices, edges);
            if (!adjustedEdges) throw new Error('Line adjustment failed');

            // Step 4: Optimize vertex positions
            const optimizedVertices = await optimize(vertices, adjustedEdges);
            if (!optimizedVertices) throw new Error('Optimization failed to converge');

            // Step 5: Assign M/V flags
            const { vertices: finalVertices, edges: finalEdges } =
                assignMountainValley(optimizedVertices, adjustedEdges);

            // Generate FOLD format
            const foldData = exportToFOLD(finalVertices, finalEdges);

            return {
                success: true,
                foldData,
                complexity: complexity.complexity,
                vertices: complexity.totalVertices,
                edges: finalEdges.length,
                attempts: attempt
            };

        } catch (error) {
            console.warn(`⚠️ Attempt ${attempt} failed:`, error.message);

            // Reduce complexity by 4 vertices for next attempt
            complexity.totalVertices = Math.max(8, complexity.totalVertices - 4);
            complexity.edgeVertices = Math.floor(complexity.totalVertices * 0.3);
            complexity.interiorVertices = Math.floor(complexity.totalVertices * 0.7);
        }
    }

    throw new Error('Failed to generate pattern after ' + maxAttempts + ' attempts');
}
```

---

## FOLD Format Output

The algorithm must generate valid FOLD format that the Origami Simulator can load:

```javascript
function exportToFOLD(vertices, edges) {
    return {
        file_spec: 1.1,
        file_creator: "Katachi Gen - Mitani Algorithm",
        file_classes: ["singleModel"],
        frame_title: "Mitani Generated Pattern",
        frame_classes: ["creasePattern"],

        // Vertices as [x, y] coordinates
        vertices_coords: vertices.map(v => [v.x, v.y]),

        // Edges as [vertex_a, vertex_b] indices
        edges_vertices: edges.map(e => [e.a, e.b]),

        // Edge assignments: 'B' (boundary), 'M' (mountain), 'V' (valley)
        edges_assignment: edges.map(e => e.assignment),

        // Optional: faces for triangulation
        faces_vertices: generateFaces(vertices, edges)
    };
}
```

---

## Dependencies

Add to `katachi-generator/package.json`:

```json
{
  "dependencies": {
    "delaunator": "^5.0.0",      // Fast Delaunay triangulation
    "numeric": "^1.2.6",          // Numerical optimization (Newton's method)
    "mathjs": "^12.0.0"           // Matrix operations for constraints
  }
}
```

---

## Testing Strategy

### Phase 1: Algorithm Validation
1. Test each step independently with fixed inputs
2. Verify Delaunay triangulation correctness
3. Validate even-edge adjustment logic
4. Test optimization convergence with various starting positions

### Phase 2: Integration Testing
1. Test with different vertex counts (8, 12, 16, 20, 24, 28, 32)
2. Measure success rates at each complexity level
3. Verify FOLD format validity
4. Test loading into Origami Simulator

### Phase 3: Production Testing
1. Test with real wallet data from Shape network
2. Monitor generation times and success rates
3. Test fallback to parametric crane
4. Verify determinism (same wallet = same pattern)

### Test Command
```bash
cd katachi-generator
node test-mitani-generation.js
```

---

## Performance Expectations

| Vertices | Edges | Generation Time | Success Rate | Complexity |
|----------|-------|-----------------|--------------|------------|
| 8 | ~20 | <1s | 90% | simple |
| 12 | ~30 | 1-3s | 80% | intermediate |
| 16 | ~40 | 2-5s | 70% | intermediate |
| 20 | ~50 | 3-8s | 60% | complex |
| 24 | ~60 | 5-12s | 50% | complex |
| 28 | ~70 | 8-20s | 40% | insane |
| 32 | ~80 | 10-30s | 30% | INSANE 🔥 |

**Note:** Times are per attempt. With retry logic, total time may be higher but pattern will gracefully degrade to simpler complexity.

---

## Determinism Guarantee

```javascript
// Seeded RNG ensures same wallet = same pattern
function createSeededRNG(seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash * 31) + seed.charCodeAt(i)) >>> 0;
    }
    let state = hash;

    return function() {
        state = (state * 1664525 + 1013904223) >>> 0;
        return (state >>> 0) / 4294967296;
    };
}
```

**Key:** `walletAddress + seed2` → Same input = Same random sequence = Same pattern

---

## Open Challenges (from Whitepaper)

1. **Step 3 (Line Adjustment):**
   - "No guarantee that line-removal produces valid connectivity"
   - **Solution:** Retry with different seed modifier on failure

2. **Step 4 (Optimization):**
   - "Newton's method sometimes fails to converge"
   - "May create line intersections even if converges"
   - **Solution:** Detect intersections, retry with reduced complexity

3. **Step 5 (Global Flat-Foldability):**
   - "NP-hard to validate"
   - Paper does manual validation by hand
   - **Solution:** Skip validation, rely on simulator physics + user experience

4. **Success Rate Degradation:**
   - "As vertex count increases, success rapidly decreases"
   - **Solution:** Graceful degradation + parametric fallback

---

## UI/UX Considerations

### Generation Progress
```
Step 1/5: Placing vertices...
Step 2/5: Triangulating pattern...
Step 3/5: Adjusting connections...
Step 4/5: Optimizing geometry... (may take up to 30s)
Step 5/5: Assigning mountain/valley folds...
✅ Generated unique pattern with 24 vertices!
```

### Complexity Display
```
Your Shape Activity Score: 18/32
Pattern Complexity: COMPLEX
Vertices: 24 | Edges: 58
Generation took 3 attempts in 8.4s
```

### Retry Messaging
```
⚠️ High complexity detected (28 vertices)
This may require multiple generation attempts...

Attempt 1: Failed (optimization didn't converge)
Attempt 2: Retrying with 24 vertices...
✅ Success! Generated in 2 attempts.
```

---

## Implementation Roadmap

### Phase 0: Setup (1 day)
- [ ] Create `algorithms/mitani/` directory structure
- [ ] Install dependencies (delaunator, numeric, mathjs)
- [ ] Set up test harness

### Phase 1: Core Algorithm (3-5 days)
- [ ] Implement Step 1: Vertex placement with seeded RNG
- [ ] Implement Step 2: Delaunay triangulation
- [ ] Implement Step 3: Line adjustment (even connections)
- [ ] Implement Step 4: Numerical optimization (Newton's method)
- [ ] Implement Step 5: M/V assignment (heuristic)
- [ ] Implement FOLD exporter

### Phase 2: Integration (2-3 days)
- [ ] Add 6th pattern to config.js
- [ ] Update pattern.js handler
- [ ] Add wallet data → complexity mapping
- [ ] Implement retry strategy with degradation
- [ ] Add fallback to parametric crane

### Phase 3: Testing (2-3 days)
- [ ] Unit tests for each algorithm step
- [ ] Integration tests with various vertex counts
- [ ] Test with Origami Simulator loading
- [ ] Test with real wallet data
- [ ] Performance benchmarking

### Phase 4: Homepage Integration (1-2 days)
- [ ] Update katachi-generator index.html
- [ ] Add 6th option to Step 2 (pattern selection)
- [ ] Connect to HTML build pipeline
- [ ] Test full generation flow

### Phase 5: Production Polish (1-2 days)
- [ ] Progress tracking UI
- [ ] Error messaging
- [ ] Complexity display
- [ ] Documentation
- [ ] Deployment

**Total Estimated Time:** 10-16 days

---

## Success Metrics

- **Generation Success Rate:** >80% for vertices <20, >50% for vertices <26, >30% for vertices ≤32
- **Generation Time:** <10s for 90% of requests (including retries)
- **Determinism:** 100% - same wallet always produces same pattern
- **Fallback Rate:** <5% need to fall back to parametric crane
- **User Satisfaction:** Patterns are visually appealing and foldable in simulator

---

## References

- **Whitepaper:** Jun Mitani, "A Method for Designing Crease Patterns for Flat-Foldable Origami with Numerical Optimization", Journal for Geometry and Graphics, Vol 15 (2011), No. 2, 195–201
- **FOLD Format:** https://github.com/edemaine/fold
- **Origami Simulator:** https://github.com/amandaghassaei/OrigamiSimulator
- **Delaunay Library:** https://github.com/mapbox/delaunator
- **Previous Work:** See `mitani-algo` branch for parametric implementation reference

---

**Status:** Ready to begin Phase 0 implementation
**Next Steps:** Evaluate katachi-generator homepage and update to current build process
