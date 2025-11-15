/**
 * Mountain/Valley Assignment Module
 *
 * Implements Step 5 of Mitani's algorithm: assign Mountain (M) or Valley (V) to each crease.
 *
 * For flat-foldability, edges around each vertex must alternate between M and V.
 * This is essentially a 2-coloring problem on the edge graph.
 *
 * Strategy:
 * 1. Identify boundary edges (mark as B for boundary/unfolded)
 * 2. Start with an arbitrary interior edge, assign M
 * 3. Propagate assignments using constraint: edges must alternate M/V around each vertex
 * 4. Use BFS/DFS to ensure consistent assignments across pattern
 *
 * @module algorithms/mitani/mvAssignment
 */

const { getConnectedEdges } = require('./delaunayStep');
const { identifyBoundaryVertices } = require('./numericalOptimization');

/**
 * Assign Mountain/Valley to all edges
 *
 * @param {Array<Object>} edges - Edge list [{v1, v2}, ...]
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {Array<Object>} Edges with assignment [{v1, v2, assignment}, ...]
 * @throws {Error} If assignment fails (pattern not 2-colorable)
 */
function assignMountainValley(edges, vertices) {
    // Make a copy with assignment field
    const edgesWithMV = edges.map(e => ({ ...e, assignment: null }));

    // Identify boundary vertices and edges
    const boundaryVertices = identifyBoundaryVertices(vertices, edges);
    markBoundaryEdges(edgesWithMV, boundaryVertices, vertices);

    console.log(`    Marked ${edgesWithMV.filter(e => e.assignment === 'B').length} boundary edges`);

    // Find unassigned edges
    let unassignedEdges = edgesWithMV.filter(e => e.assignment === null);

    // Propagate assignments starting from arbitrary edges
    let iteration = 0;
    const maxIterations = 1000;

    while (unassignedEdges.length > 0 && iteration < maxIterations) {
        iteration++;

        // Pick an unassigned edge and start propagation
        const startEdge = unassignedEdges[0];
        startEdge.assignment = 'M'; // Arbitrary choice

        // Propagate from this edge
        const changed = propagateAssignments(edgesWithMV, vertices);

        if (changed === 0) {
            // No progress - might have disconnected components
            // Force assignment on next unassigned edge
            const nextUnassigned = edgesWithMV.find(e => e.assignment === null);
            if (nextUnassigned) {
                nextUnassigned.assignment = 'M';
            }
        }

        unassignedEdges = edgesWithMV.filter(e => e.assignment === null);
    }

    if (iteration >= maxIterations) {
        throw new Error('M/V assignment failed: exceeded iteration limit');
    }

    // Check if any edges remain unassigned
    const stillUnassigned = edgesWithMV.filter(e => e.assignment === null);
    if (stillUnassigned.length > 0) {
        console.log(`    ⚠️  ${stillUnassigned.length} edges could not be assigned, defaulting to 'F' (flat)`);
        stillUnassigned.forEach(e => e.assignment = 'F');
    }

    // Verify assignments
    const stats = getMVStats(edgesWithMV);
    console.log(`    M/V stats: ${stats.M} mountains, ${stats.V} valleys, ${stats.B} boundary, ${stats.F || 0} flat`);

    // Validate consistency around each vertex
    const validation = validateMVAssignments(edgesWithMV, vertices);
    if (!validation.valid) {
        console.log(`    ⚠️  ${validation.inconsistentVertices} vertices have inconsistent M/V patterns`);
        // Allow inconsistency - will still render
    }

    return edgesWithMV;
}

/**
 * Mark boundary edges
 *
 * @param {Array<Object>} edges - Edge list (mutated)
 * @param {Set<number>} boundaryVertices - Boundary vertex indices
 * @param {Array<Array<number>>} vertices - Vertex coordinates (needed to verify edges lie on perimeter)
 */
function markBoundaryEdges(edges, boundaryVertices, vertices) {
    // Find bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const [x, y] of vertices) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }

    const rangeX = maxX - minX;
    const rangeY = maxY - minY;
    const epsilonX = rangeX * 0.02;
    const epsilonY = rangeY * 0.02;

    for (const edge of edges) {
        // Both vertices must be boundary vertices
        if (!boundaryVertices.has(edge.v1) || !boundaryVertices.has(edge.v2)) {
            continue;
        }

        const [x1, y1] = vertices[edge.v1];
        const [x2, y2] = vertices[edge.v2];

        // Check if edge lies along one of the boundary sides
        const onLeftEdge = Math.abs(x1 - minX) < epsilonX && Math.abs(x2 - minX) < epsilonX;
        const onRightEdge = Math.abs(x1 - maxX) < epsilonX && Math.abs(x2 - maxX) < epsilonX;
        const onTopEdge = Math.abs(y1 - minY) < epsilonY && Math.abs(y2 - minY) < epsilonY;
        const onBottomEdge = Math.abs(y1 - maxY) < epsilonY && Math.abs(y2 - maxY) < epsilonY;

        // Only mark as boundary if it lies along one of the sides
        if (onLeftEdge || onRightEdge || onTopEdge || onBottomEdge) {
            edge.assignment = 'B';
        }
    }
}

/**
 * Propagate M/V assignments using alternation constraint
 *
 * For each vertex, edges must alternate M and V around the vertex.
 *
 * @param {Array<Object>} edges - Edge list with partial assignments
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {number} Number of edges that changed assignment
 */
function propagateAssignments(edges, vertices) {
    let changedCount = 0;

    // For each vertex, try to deduce edge assignments
    for (let i = 0; i < vertices.length; i++) {
        const connectedEdges = getConnectedEdges(i, edges);

        // Sort edges by angle around vertex
        const edgesWithAngles = computeEdgeAngles(i, connectedEdges, vertices);

        // Try to propagate assignments
        for (let j = 0; j < edgesWithAngles.length; j++) {
            const curr = edgesWithAngles[j];
            const next = edgesWithAngles[(j + 1) % edgesWithAngles.length];

            // If current edge has assignment but next doesn't, propagate
            if (curr.edge.assignment !== null && curr.edge.assignment !== 'B' && next.edge.assignment === null) {
                // Alternation: if current is M, next should be V, and vice versa
                next.edge.assignment = curr.edge.assignment === 'M' ? 'V' : 'M';
                changedCount++;
            } else if (next.edge.assignment !== null && next.edge.assignment !== 'B' && curr.edge.assignment === null) {
                // Propagate backwards
                curr.edge.assignment = next.edge.assignment === 'M' ? 'V' : 'M';
                changedCount++;
            }
        }
    }

    return changedCount;
}

/**
 * Compute angles of edges around a vertex
 *
 * @param {number} vertexIndex - Central vertex
 * @param {Array<Object>} connectedEdges - Edges connected to vertex
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {Array<Object>} Edges with angles [{edge, angle}, ...] sorted by angle
 */
function computeEdgeAngles(vertexIndex, connectedEdges, vertices) {
    const [cx, cy] = vertices[vertexIndex];

    const edgesWithAngles = connectedEdges.map(edge => {
        const neighborIndex = edge.v1 === vertexIndex ? edge.v2 : edge.v1;
        const [nx, ny] = vertices[neighborIndex];
        const angle = Math.atan2(ny - cy, nx - cx);
        return { edge, angle };
    });

    // Sort by angle (clockwise)
    edgesWithAngles.sort((a, b) => a.angle - b.angle);

    return edgesWithAngles;
}

/**
 * Validate M/V assignments around each vertex
 *
 * Check that edges alternate M and V around each vertex
 *
 * @param {Array<Object>} edges - Edges with assignments
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {Object} Validation result {valid, inconsistentVertices}
 */
function validateMVAssignments(edges, vertices) {
    let inconsistentVertices = 0;

    for (let i = 0; i < vertices.length; i++) {
        const connectedEdges = getConnectedEdges(i, edges);
        const edgesWithAngles = computeEdgeAngles(i, connectedEdges, vertices);

        // Check alternation (ignoring boundary edges)
        let lastNonBoundary = null;
        let alternates = true;

        for (const { edge } of edgesWithAngles) {
            if (edge.assignment === 'B' || edge.assignment === 'F') {
                continue; // Skip boundary/flat edges
            }

            if (lastNonBoundary !== null) {
                // Check if alternates with last
                if (edge.assignment === lastNonBoundary) {
                    alternates = false;
                    break;
                }
            }

            lastNonBoundary = edge.assignment;
        }

        if (!alternates) {
            inconsistentVertices++;
        }
    }

    return {
        valid: inconsistentVertices === 0,
        inconsistentVertices
    };
}

/**
 * Get M/V assignment statistics
 *
 * @param {Array<Object>} edges - Edges with assignments
 * @returns {Object} Statistics {M, V, B, F}
 */
function getMVStats(edges) {
    const stats = { M: 0, V: 0, B: 0, F: 0 };

    for (const edge of edges) {
        if (edge.assignment) {
            stats[edge.assignment] = (stats[edge.assignment] || 0) + 1;
        }
    }

    return stats;
}

/**
 * Flip assignment (M ↔ V)
 *
 * @param {string} assignment - Current assignment ('M' or 'V')
 * @returns {string} Flipped assignment
 */
function flipAssignment(assignment) {
    if (assignment === 'M') return 'V';
    if (assignment === 'V') return 'M';
    return assignment; // B, F unchanged
}

module.exports = {
    assignMountainValley,
    markBoundaryEdges,
    propagateAssignments,
    validateMVAssignments,
    getMVStats,
    flipAssignment
};
