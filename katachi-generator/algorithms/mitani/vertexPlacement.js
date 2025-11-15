/**
 * Vertex Placement Module
 *
 * Implements Step 1 of Mitani's algorithm: deterministic vertex placement.
 *
 * Vertex Types:
 * - Corner vertices (4): Always at square corners
 * - Edge vertices (variable): Placed along square edges
 * - Interior vertices (remaining): Placed inside square with Poisson disk sampling
 *
 * @module algorithms/mitani/vertexPlacement
 */

/**
 * Calculate vertex distribution across corner/edge/interior
 *
 * @param {number} totalVertices - Total number of vertices to place
 * @returns {Object} Distribution { corner, edge, interior }
 */
function calculateVertexDistribution(totalVertices) {
    // Always 4 corner vertices
    const cornerVertices = 4;

    // Remaining vertices split between edge and interior
    const remaining = totalVertices - cornerVertices;

    // Allocate 30-40% to edges, rest to interior (varies with complexity)
    const edgeRatio = 0.35 - (remaining / 1000); // Slightly decrease edge ratio with complexity
    const edgeVertices = Math.floor(remaining * edgeRatio);
    const interiorVertices = remaining - edgeVertices;

    return {
        corner: cornerVertices,
        edge: edgeVertices,
        interior: interiorVertices
    };
}

/**
 * Place corner vertices at square corners
 *
 * @param {number} size - Canvas size
 * @returns {Array<Array<number>>} Corner vertices [[x1, y1], [x2, y2], ...]
 */
function placeCornerVertices(size) {
    const margin = size * 0.05; // 5% margin from edges
    return [
        [margin, margin],                    // Top-left
        [size - margin, margin],             // Top-right
        [size - margin, size - margin],      // Bottom-right
        [margin, size - margin]              // Bottom-left
    ];
}

/**
 * Place vertices along square edges
 *
 * @param {number} count - Number of edge vertices to place
 * @param {number} size - Canvas size
 * @param {Object} rng - Seeded random number generator
 * @returns {Array<Array<number>>} Edge vertices [[x1, y1], [x2, y2], ...]
 */
function placeEdgeVertices(count, size, rng) {
    const margin = size * 0.05;
    const vertices = [];

    // Distribute vertices across 4 edges
    const perEdge = Math.ceil(count / 4);
    const edges = [
        // Top edge
        () => [rng.randomRange(margin, size - margin), margin],
        // Right edge
        () => [size - margin, rng.randomRange(margin, size - margin)],
        // Bottom edge
        () => [rng.randomRange(margin, size - margin), size - margin],
        // Left edge
        () => [margin, rng.randomRange(margin, size - margin)]
    ];

    for (let i = 0; i < count; i++) {
        const edgeIndex = i % 4;
        vertices.push(edges[edgeIndex]());
    }

    return vertices;
}

/**
 * Place vertices in interior using Poisson disk sampling
 *
 * Poisson disk sampling ensures vertices are well-distributed with minimum spacing.
 * This prevents clustering and produces better triangulation results.
 *
 * @param {number} count - Number of interior vertices to place
 * @param {number} size - Canvas size
 * @param {Object} rng - Seeded random number generator
 * @param {number} minDistance - Minimum distance between vertices
 * @returns {Array<Array<number>>} Interior vertices [[x1, y1], [x2, y2], ...]
 */
function placeInteriorVertices(count, size, rng, minDistance = null) {
    const margin = size * 0.1; // 10% margin from edges for interior
    const interiorSize = size - 2 * margin;

    // Auto-calculate minimum distance based on density
    if (minDistance === null) {
        // Estimate spacing: sqrt(area / count) * 0.8
        minDistance = Math.sqrt((interiorSize * interiorSize) / count) * 0.8;
    }

    const vertices = [];
    const maxAttempts = 30; // Maximum attempts per vertex
    const cellSize = minDistance / Math.sqrt(2);

    // Grid for spatial hashing (faster neighbor lookup)
    const gridWidth = Math.ceil(interiorSize / cellSize);
    const gridHeight = Math.ceil(interiorSize / cellSize);
    const grid = Array(gridWidth * gridHeight).fill(null);

    // Helper: Convert point to grid coordinates
    const pointToGrid = (x, y) => {
        const col = Math.floor((x - margin) / cellSize);
        const row = Math.floor((y - margin) / cellSize);
        return row * gridWidth + col;
    };

    // Helper: Check if point is valid (minimum distance from existing points)
    const isValidPoint = (x, y) => {
        // Check bounds
        if (x < margin || x > size - margin || y < margin || y > size - margin) {
            return false;
        }

        // Check grid cells in 2-cell radius
        const col = Math.floor((x - margin) / cellSize);
        const row = Math.floor((y - margin) / cellSize);

        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                const r = row + dr;
                const c = col + dc;

                if (r >= 0 && r < gridHeight && c >= 0 && c < gridWidth) {
                    const neighbor = grid[r * gridWidth + c];
                    if (neighbor) {
                        const dx = neighbor[0] - x;
                        const dy = neighbor[1] - y;
                        const dist = Math.sqrt(dx * dx + dy * dy);
                        if (dist < minDistance) {
                            return false;
                        }
                    }
                }
            }
        }

        return true;
    };

    // Place first vertex randomly
    const firstVertex = [
        rng.randomRange(margin, size - margin),
        rng.randomRange(margin, size - margin)
    ];
    vertices.push(firstVertex);
    grid[pointToGrid(firstVertex[0], firstVertex[1])] = firstVertex;

    // Active list for sampling
    const activeList = [firstVertex];

    // Place remaining vertices
    while (vertices.length < count && activeList.length > 0) {
        // Pick random active point
        const index = rng.randomInt(0, activeList.length - 1);
        const basePoint = activeList[index];

        let found = false;

        // Try to place new point near base point
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            // Random point in annulus [minDistance, 2*minDistance]
            const angle = rng.random() * 2 * Math.PI;
            const radius = minDistance + rng.random() * minDistance;
            const x = basePoint[0] + radius * Math.cos(angle);
            const y = basePoint[1] + radius * Math.sin(angle);

            if (isValidPoint(x, y)) {
                const newVertex = [x, y];
                vertices.push(newVertex);
                grid[pointToGrid(x, y)] = newVertex;
                activeList.push(newVertex);
                found = true;
                break;
            }
        }

        // Remove base point if no valid neighbor found
        if (!found) {
            activeList.splice(index, 1);
        }
    }

    // If Poisson sampling didn't produce enough vertices, add random ones
    // (This can happen with high vertex counts or small canvas)
    let safetyCounter = 0;
    while (vertices.length < count && safetyCounter < count * 10) {
        const x = rng.randomRange(margin, size - margin);
        const y = rng.randomRange(margin, size - margin);

        if (isValidPoint(x, y)) {
            const newVertex = [x, y];
            vertices.push(newVertex);
            grid[pointToGrid(x, y)] = newVertex;
        }

        safetyCounter++;
    }

    return vertices;
}

/**
 * Place all vertices deterministically based on total count
 *
 * @param {number} totalVertices - Total number of vertices to place
 * @param {number} size - Canvas size
 * @param {Object} rng - Seeded random number generator
 * @returns {Array<Array<number>>} All vertices [[x1, y1], [x2, y2], ...]
 */
function placeVertices(totalVertices, size, rng) {
    // Calculate distribution
    const distribution = calculateVertexDistribution(totalVertices);

    console.log(`    Distribution: ${distribution.corner} corner, ${distribution.edge} edge, ${distribution.interior} interior`);

    // Place vertices by type
    const cornerVerts = placeCornerVertices(size);
    const edgeVerts = placeEdgeVertices(distribution.edge, size, rng);
    const interiorVerts = placeInteriorVertices(distribution.interior, size, rng);

    // Combine all vertices
    const allVertices = [
        ...cornerVerts,
        ...edgeVerts,
        ...interiorVerts
    ];

    return allVertices;
}

module.exports = {
    placeVertices,
    calculateVertexDistribution,
    placeCornerVertices,
    placeEdgeVertices,
    placeInteriorVertices
};
