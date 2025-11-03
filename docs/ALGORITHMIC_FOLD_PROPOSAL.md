# Algorithmic Generative Fold Pattern Proposal

**Author:** Analysis based on Jun Mitani's "A Method for Designing Crease Patterns for Flat-Foldable Origami with Numerical Optimization"
**Date:** 2025-01-03
**Status:** Proposal for 6th Pattern Type

---

## Executive Summary

This proposal explores integrating Jun Mitani's algorithmic origami generation method into Katachi Gen as a 6th pattern type. Unlike the current 5 pre-defined patterns (Crane, Airplane, Pinwheel, Hypar, Flower), this would be a **generative pattern** that creates unique, flat-foldable crease patterns algorithmically for each user based on their wallet address and on-chain data.

### Key Benefits:
- **True Uniqueness**: Every generation would produce a mathematically unique pattern
- **Personalization**: Pattern complexity scales with wallet activity/stack rank
- **Innovation**: Positions Katachi Gen at the intersection of computational origami and blockchain art
- **Rarity**: Creates provably unique NFTs with algorithmic verification

---

## Current System Architecture

### Pattern Structure
Currently, Katachi Gen uses 5 pre-defined origami patterns stored as SVG files embedded in EJS templates:

```javascript
// From katachi-generator/config.js
const origamiPatterns = [
    { name: 'Traditional Crane', patternType: 'Crane', complexity: 'intermediate' },
    { name: 'Paper Airplane', patternType: 'Airplane', complexity: 'beginner' },
    { name: 'Geometric Pinwheel', patternType: 'Pinwheel', complexity: 'intermediate' },
    { name: 'Hyperbolic Paraboloid', patternType: 'Hypar', complexity: 'expert' },
    { name: 'Blooming Flower', patternType: 'Flower', complexity: 'intermediate' }
];
```

### Pattern Loading Pipeline
1. **Backend Selection**: Pattern randomly selected in [pattern.js:28-34](../katachi-generator/handlers/pattern.js#L28-L34)
2. **SVG Embedding**: Each pattern's SVG is embedded in EJS template ([crane.ejs](../katachi-generator/src/template/partials/patterns/crane.ejs))
3. **Blob Creation**: SVG content → Blob URL ([origami.ejs:218-221](../katachi-generator/src/template/partials/scripts/origami.ejs#L218-L221))
4. **Pattern Loading**: `globals.pattern.loadSVG(svgUrl)` loads into Origami Simulator
5. **3D Rendering**: Simulator handles triangulation, folding physics, texture mapping

### Technical Stack
- **Origami Simulator**: Amanda Ghassaei's GPU-based origami folder
- **FOLD Format**: Erik Demaine's standardized origami specification (`fold.js`)
- **Three.js**: 3D rendering and texture mapping
- **Libraries Present**: `saveFOLD.js`, `curvedFolding.js`, SVG loader, Earcut triangulation

---

## Jun Mitani's Generative Algorithm

### Overview
Mitani's method generates novel flat-foldable crease patterns through a 5-step algorithmic process that satisfies Kawasaki's Theorem for local flat-foldability.

### The Five Steps

#### Step 1: Vertex Placement
- Place 4 vertices at corners of square paper
- Place N vertices uniformly along edges
- Place M vertices randomly in interior
- **Complexity increases with total vertex count**

```
Example:
- Simple: 4 corners + 4 edge vertices + 2 interior = 10 vertices
- Complex: 4 corners + 12 edge vertices + 8 interior = 24 vertices
```

#### Step 2: Line Generation
- Apply **Delaunay Triangulation** to connect all vertices
- Creates triangular mesh with no crossing lines
- Generates initial crease pattern structure

**Technical Requirement**: Delaunay triangulation library (available in JS: `delaunay-triangulation`, `d3-delaunay`)

#### Step 3: Line Adjustment (Kawasaki Condition 1.1)
- Ensure each interior vertex has **even number** of connected lines
- Algorithm: Remove lines from vertices with odd connections
- Start from center, work toward edges
- **Challenge**: No guarantee this produces valid pattern (may need retry)

**Kawasaki's Theorem - Condition 1:**
```
1.1: Number of lines at each interior vertex must be EVEN
1.2: Sum of alternating angles at each vertex = 180°
```

#### Step 4: Numerical Optimization (Kawasaki Condition 1.2)
- Move vertex positions to satisfy angle constraints
- **Optimization Problem**: Minimize vertex displacement while satisfying constraints

```javascript
// Constraint equation (from paper):
Σ θ(k,2j) = Σ θ(k,2j+1) = π

// Objective function:
E = Σ wi|Vi - Vi'|²

// Where:
// - Vi = original vertex position
// - Vi' = optimized vertex position
// - wi = weight (∞ for edge vertices to keep them fixed)
```

- **Method**: Lagrange multipliers + Newton's method (iterative)
- **Challenge**: May fail to converge (requires retry from Step 1)

#### Step 5: Mountain-Valley Assignment & Validation
- Assign mountain/valley flags to each crease
- Check **Condition 2** (local minimum angle rule)
- **Manually validate** global flat-foldability
- **Challenge**: Global flat-foldability is NP-hard

**Condition 2 (from paper):**
> "A mountain-valley assignment is flat foldable if and only if, for every strict local minimum angle, the incident creases have opposite mountain-valley assignments and the result of crimping these creases is flat foldable."

---

## Integration Approaches

### Option A: Server-Side Pre-Generation (Recommended)

**Architecture:**
```
User Request → Backend Generator → SVG Creation → Standard Pipeline
```

**Implementation:**
1. New module: `katachi-generator/algorithms/mitani-generator.js`
2. Invoked in [pattern.js](../katachi-generator/handlers/pattern.js) when pattern type is `Generative`
3. Outputs SVG string compatible with existing pattern structure
4. Follows same embedding flow as pre-defined patterns

**Pros:**
- ✅ No client-side performance impact
- ✅ Can retry failed generations without user seeing failures
- ✅ Server has more compute resources for optimization
- ✅ Easier debugging and monitoring
- ✅ Consistent with current architecture

**Cons:**
- ❌ Increases server-side generation time
- ❌ Requires robust timeout/fallback handling

**Required Libraries:**
```json
{
  "delaunator": "^5.0.0",        // Delaunay triangulation
  "numeric": "^1.2.6",           // Numerical optimization (Newton's method)
  "mathjs": "^12.0.0"            // Matrix operations for constraint solving
}
```

---

### Option B: Client-Side Runtime Generation

**Architecture:**
```
User Request → Pattern Type = "Generative" → Client-Side JS Generates → loadSVG()
```

**Implementation:**
1. Add generation libraries to [libraries.ejs](../katachi-generator/src/template/partials/scripts/libraries.ejs)
2. New script: `generative-pattern.ejs` with full algorithm
3. Generates pattern in browser before loading into simulator

**Pros:**
- ✅ No server-side CPU overhead
- ✅ Instant retry capability
- ✅ User can see generation progress

**Cons:**
- ❌ Larger initial page load
- ❌ Performance varies by user's device
- ❌ Optimization may take 5-20 seconds
- ❌ Mobile devices may struggle

---

### Option C: Hybrid Approach

**Architecture:**
```
Server generates simple base → Client optimizes → Final render
```

**Implementation:**
1. Server: Quick Delaunay + basic line adjustment
2. Client: Numerical optimization + M/V assignment
3. Best of both worlds

**Pros:**
- ✅ Balanced performance
- ✅ Progressive enhancement

**Cons:**
- ❌ More complex architecture
- ❌ Harder to debug

---

## Recommended Implementation: Server-Side (Option A)

### Phase 1: Core Algorithm Module

**File Structure:**
```
katachi-generator/
├── algorithms/
│   ├── mitani-generator.js         # Main algorithm
│   ├── delaunay.js                 # Triangulation logic
│   ├── constraint-solver.js        # Numerical optimization
│   ├── svg-generator.js            # SVG output
│   └── __tests__/
│       └── mitani-generator.test.js
```

### Phase 2: Pattern Type Integration

**Update [config.js](../katachi-generator/config.js):**
```javascript
const origamiPatterns = [
    // ... existing 5 patterns ...
    {
        name: 'Algorithmic Generation',
        patternType: 'Generative',
        complexity: 'dynamic', // Based on vertex count
        description: 'Unique pattern generated algorithmically for your wallet',
        isGenerative: true
    }
];
```

**Update [pattern.js](../katachi-generator/handlers/pattern.js):**
```javascript
async function generatePatternCore(data, options = {}) {
    // ... existing code ...

    // Check if pattern is generative
    const selectedPattern = origamiPatterns[randomIndex];

    if (selectedPattern.isGenerative) {
        // Generate unique pattern
        const mitaniGenerator = require('../algorithms/mitani-generator');

        // Use wallet + stack data to determine complexity
        const vertexCount = calculateVertexCount(data.stackData);

        try {
            const generatedSVG = await mitaniGenerator.generate({
                seed: data.walletAddress + data.seed2,
                vertexCount: vertexCount,
                maxAttempts: 5,
                timeout: 15000 // 15 second timeout
            });

            // Inject generated SVG into pattern structure
            selectedPattern.svgContent = generatedSVG;
            selectedPattern.maxFolding = calculateMaxFolding(vertexCount);

        } catch (generationError) {
            console.warn('Generative pattern failed, falling back to Crane');
            // Fallback to a safe pre-defined pattern
            return generateWithFallback(data, 'Crane');
        }
    }

    // Continue with existing flow...
}

function calculateVertexCount(stackData) {
    // Map on-chain activity to pattern complexity
    const baseVertices = 10;
    const stackRank = stackData?.rank || 1;
    const nftCount = stackData?.nftCount || 0;

    // More activity = more complex pattern
    return Math.min(30, baseVertices + Math.floor(stackRank / 100) + Math.floor(nftCount / 50));
}
```

### Phase 3: Algorithm Implementation

**Core Generator (`algorithms/mitani-generator.js`):**
```javascript
const Delaunator = require('delaunator');
const { solve } = require('./constraint-solver');
const { generateSVG } = require('./svg-generator');

class MitaniGenerator {
    constructor(options = {}) {
        this.seed = options.seed || Date.now().toString();
        this.vertexCount = options.vertexCount || 12;
        this.maxAttempts = options.maxAttempts || 5;
        this.timeout = options.timeout || 15000;
    }

    async generate() {
        const startTime = Date.now();

        for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
            // Check timeout
            if (Date.now() - startTime > this.timeout) {
                throw new Error('Generation timeout');
            }

            try {
                console.log(`Attempt ${attempt}/${this.maxAttempts}`);

                // Step 1: Place vertices
                const vertices = this.placeVertices();

                // Step 2: Delaunay triangulation
                const edges = this.triangulate(vertices);

                // Step 3: Adjust to even connections
                const adjustedEdges = this.adjustConnections(vertices, edges);
                if (!adjustedEdges) continue; // Retry

                // Step 4: Numerical optimization
                const optimizedVertices = await this.optimize(vertices, adjustedEdges);
                if (!optimizedVertices) continue; // Retry

                // Step 5: Mountain-valley assignment
                const { vertices: finalVertices, edges: finalEdges } =
                    this.assignMountainValley(optimizedVertices, adjustedEdges);

                // Generate SVG
                return generateSVG(finalVertices, finalEdges);

            } catch (err) {
                console.warn(`Attempt ${attempt} failed:`, err.message);
                continue;
            }
        }

        throw new Error('Failed to generate valid pattern after max attempts');
    }

    placeVertices() {
        // Seeded random number generator
        const rng = this.createRNG(this.seed);

        const vertices = [];

        // Corners
        vertices.push({ x: 0, y: 0, type: 'corner' });
        vertices.push({ x: 1, y: 0, type: 'corner' });
        vertices.push({ x: 1, y: 1, type: 'corner' });
        vertices.push({ x: 0, y: 1, type: 'corner' });

        // Edge vertices (uniformly spaced)
        const edgeVertexCount = Math.floor(this.vertexCount * 0.4);
        const spacing = 1 / (edgeVertexCount + 1);
        for (let i = 1; i <= edgeVertexCount; i++) {
            const t = i * spacing;
            vertices.push({ x: t, y: 0, type: 'edge' });      // Bottom
            vertices.push({ x: 1, y: t, type: 'edge' });      // Right
            vertices.push({ x: 1 - t, y: 1, type: 'edge' });  // Top
            vertices.push({ x: 0, y: 1 - t, type: 'edge' });  // Left
        }

        // Interior vertices (random)
        const interiorCount = this.vertexCount - vertices.length;
        for (let i = 0; i < interiorCount; i++) {
            vertices.push({
                x: rng() * 0.9 + 0.05,  // Avoid edges
                y: rng() * 0.9 + 0.05,
                type: 'interior'
            });
        }

        return vertices;
    }

    triangulate(vertices) {
        // Delaunay triangulation
        const points = vertices.map(v => [v.x, v.y]).flat();
        const delaunay = new Delaunator(points);

        // Convert triangulation to edge list
        const edges = [];
        const edgeSet = new Set();

        for (let i = 0; i < delaunay.triangles.length; i += 3) {
            const a = delaunay.triangles[i];
            const b = delaunay.triangles[i + 1];
            const c = delaunay.triangles[i + 2];

            // Add three edges of triangle
            this.addEdge(edges, edgeSet, a, b);
            this.addEdge(edges, edgeSet, b, c);
            this.addEdge(edges, edgeSet, c, a);
        }

        return edges;
    }

    adjustConnections(vertices, edges) {
        // Ensure even number of edges per interior vertex (Kawasaki 1.1)
        const edgesCopy = [...edges];
        const connectionCount = new Array(vertices.length).fill(0);

        // Count connections
        edgesCopy.forEach(edge => {
            connectionCount[edge.a]++;
            connectionCount[edge.b]++;
        });

        // Remove edges from odd-connected interior vertices
        for (let i = 0; i < vertices.length; i++) {
            if (vertices[i].type !== 'interior') continue;

            if (connectionCount[i] % 2 === 1) {
                // Find an edge to remove
                const edgeIndex = edgesCopy.findIndex(e => e.a === i || e.b === i);
                if (edgeIndex === -1) return null; // Failed

                const removedEdge = edgesCopy.splice(edgeIndex, 1)[0];
                connectionCount[removedEdge.a]--;
                connectionCount[removedEdge.b]--;
            }
        }

        return edgesCopy;
    }

    async optimize(vertices, edges) {
        // Numerical optimization to satisfy Kawasaki 1.2 (angle constraints)
        // This is the most complex step - requires constraint solving

        // For each interior vertex, compute angles between edges
        // Constraint: sum of alternating angles = π

        try {
            return await solve({
                vertices,
                edges,
                maxIterations: 100,
                tolerance: 0.01 // 0.01 degrees
            });
        } catch (err) {
            return null; // Optimization failed, retry generation
        }
    }

    assignMountainValley(vertices, edges) {
        // Simplified M/V assignment using greedy approach
        // Full implementation would need backtracking for global validity

        edges.forEach(edge => {
            // Assign based on angle at vertices
            edge.type = Math.random() > 0.5 ? 'mountain' : 'valley';
        });

        return { vertices, edges };
    }

    createRNG(seed) {
        // Linear Congruential Generator (same as used in origami.ejs)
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

    addEdge(edges, edgeSet, a, b) {
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!edgeSet.has(key)) {
            edgeSet.add(key);
            edges.push({ a, b });
        }
    }
}

module.exports = { MitaniGenerator };
```

---

## Challenges & Solutions

### Challenge 1: Global Flat-Foldability
**Problem**: Determining if a pattern is globally flat-foldable is NP-hard. Mitani's paper manually validates each pattern.

**Solutions:**
1. **Heuristic Validation**: Check for obvious collisions during folding simulation
2. **Fallback Strategy**: If generation fails after N attempts, fall back to pre-defined pattern
3. **Pattern Library**: Cache successful generations for reuse with different textures

### Challenge 2: Numerical Optimization Convergence
**Problem**: Newton's method may not converge for all vertex configurations.

**Solutions:**
1. **Multiple Attempts**: Try up to 5 times with different random seeds
2. **Timeout**: Set 15-second limit, fallback after timeout
3. **Simpler Patterns**: Start with fewer vertices (10-15) for higher success rate

### Challenge 3: Generation Time
**Problem**: Full algorithm may take 5-30 seconds per pattern.

**Solutions:**
1. **Progress Tracking**: Update job progress during generation
2. **Parallel Generation**: Use Bull queue's concurrency for multiple users
3. **Caching**: Store successful patterns in Redis for similar complexity levels

### Challenge 4: Mountain-Valley Assignment
**Problem**: Valid M/V assignment is computationally expensive.

**Solutions:**
1. **Greedy Assignment**: Use heuristic approach for initial version
2. **Simulation Test**: Let Origami Simulator validate foldability
3. **Future Enhancement**: Implement proper backtracking algorithm

---

## Personalization Strategy

### Wallet Data → Pattern Complexity Mapping

```javascript
function calculatePatternParameters(stackData, nftData) {
    const baseVertices = 8;
    const maxVertices = 30;

    // Stack rank contribution (0-10 vertices)
    const stackRank = stackData?.rank || 5000;
    const stackBonus = Math.min(10, Math.floor((5000 - stackRank) / 500));

    // NFT count contribution (0-8 vertices)
    const nftCount = nftData?.totalNFTs || 0;
    const nftBonus = Math.min(8, Math.floor(nftCount / 25));

    // Medal/achievement contribution (0-4 vertices)
    const medals = stackData?.medals?.length || 0;
    const medalBonus = Math.min(4, medals);

    const totalVertices = Math.min(maxVertices,
        baseVertices + stackBonus + nftBonus + medalBonus);

    return {
        vertexCount: totalVertices,
        interiorRatio: 0.3 + (totalVertices / 100), // More complex = more interior vertices
        complexity: totalVertices < 12 ? 'beginner' :
                   totalVertices < 20 ? 'intermediate' : 'expert',
        maxFolding: 50 + (totalVertices * 2) // Higher complexity = more folding range
    };
}
```

**Example Mappings:**
- **New User** (rank 4800, 5 NFTs): 8 + 0 + 0 + 0 = **8 vertices** (simple pattern)
- **Active User** (rank 2000, 50 NFTs): 8 + 6 + 2 + 1 = **17 vertices** (intermediate)
- **Whale** (rank 50, 500 NFTs): 8 + 10 + 8 + 4 = **30 vertices** (expert, maximum)

---

## Testing Strategy

### Phase 1: Algorithm Validation
1. **Unit Tests**: Test each step independently
   - Vertex placement with known seeds
   - Delaunay triangulation correctness
   - Even-edge adjustment
2. **Integration Tests**: Full generation pipeline
   - Success rate with different vertex counts
   - Average generation time
   - Fallback behavior

### Phase 2: Visual Validation
1. **SVG Output**: Verify valid SVG structure
2. **Simulator Loading**: Test pattern loads correctly
3. **3D Rendering**: Confirm pattern folds without errors
4. **Texture Mapping**: Ensure NFT textures apply properly

### Phase 3: Production Testing
1. **Load Testing**: Multiple concurrent generations
2. **Timeout Handling**: Verify graceful fallbacks
3. **User Acceptance**: Visual appeal of generated patterns
4. **Performance Monitoring**: Track generation times

---

## Roadmap

### Phase 0: Research & Prototyping (2 weeks)
- [ ] Implement standalone algorithm in Node.js
- [ ] Test with various vertex counts (8, 12, 16, 20, 24)
- [ ] Measure success rates and generation times
- [ ] Generate sample library (50+ patterns)
- [ ] Validate patterns fold correctly in simulator

### Phase 1: Core Integration (1 week)
- [ ] Create `algorithms/mitani-generator.js` module
- [ ] Add required dependencies to package.json
- [ ] Integrate into pattern.js with fallback logic
- [ ] Update config.js with 6th pattern type
- [ ] Add comprehensive error handling

### Phase 2: Personalization (1 week)
- [ ] Implement wallet-to-complexity mapping
- [ ] Add deterministic seeding for consistent regeneration
- [ ] Create pattern caching strategy
- [ ] Document personalization algorithm

### Phase 3: Testing & Refinement (1 week)
- [ ] Unit and integration tests
- [ ] Load testing with queue system
- [ ] Performance optimization
- [ ] Visual quality assessment
- [ ] User testing with testnet

### Phase 4: Production Deployment (1 week)
- [ ] Deploy to production
- [ ] Monitor generation success rates
- [ ] A/B test: generative vs pre-defined patterns
- [ ] Collect user feedback
- [ ] Iterate based on data

**Total Estimated Time:** 6 weeks from start to production

---

## Alternative: Simplified Approach

If the full Mitani algorithm proves too complex for initial implementation, consider a **simplified generative approach**:

### Parameterized Pattern Generation
Instead of full algorithmic generation, create **parameterized variations** of existing patterns:

```javascript
// Example: Generative Crane with variable complexity
function generateVariableCrane(params) {
    const basePattern = traditionalCrane;

    // Add random flaps
    const flapCount = params.complexity / 5;

    // Adjust angles based on seed
    const angleVariation = seedRandom(params.seed) * 15; // ±15°

    // Scale certain regions
    const scaleFactors = generateScaleFactors(params);

    return modifyPattern(basePattern, {
        flaps: flapCount,
        angles: angleVariation,
        scales: scaleFactors
    });
}
```

**Pros:**
- ✅ Much simpler to implement (1-2 weeks)
- ✅ Higher success rate
- ✅ Still provides uniqueness
- ✅ Better control over aesthetic quality

**Cons:**
- ❌ Less mathematical innovation
- ❌ Constrained to variations of base patterns
- ❌ Not "true" algorithmic generation

---

## Conclusion

Integrating Jun Mitani's generative algorithm into Katachi Gen would:

1. **Differentiate** the project as cutting-edge computational origami
2. **Personalize** NFTs with truly unique patterns (not just textures)
3. **Scale** complexity with user's on-chain activity
4. **Innovate** at the intersection of mathematics, art, and blockchain

### Recommended Next Steps:
1. ✅ **Approve proposal** and prioritize in roadmap
2. ✅ **Phase 0 prototype** to validate feasibility
3. ✅ **Decision point**: Full algorithm vs simplified approach
4. ✅ **Implementation** following chosen path

The generative approach aligns perfectly with Katachi Gen's mission of transforming blockchain data into unique, personal art forms. Each pattern becomes not just a visual representation but a mathematical fingerprint of the user's journey on Shape Network.

---

## References

- [Jun Mitani Paper](./JunMitani_generative-origami-whitepaper.pdf) - "A Method for Designing Crease Patterns for Flat-Foldable Origami with Numerical Optimization"
- [FOLD Format Specification](https://github.com/edemaine/fold) - Erik Demaine
- [Origami Simulator](https://github.com/amandaghassaei/OrigamiSimulator) - Amanda Ghassaei
- [Delaunator Library](https://github.com/mapbox/delaunator) - Fast Delaunay triangulation
- Current Implementation: [pattern.js](../katachi-generator/handlers/pattern.js), [config.js](../katachi-generator/config.js)
