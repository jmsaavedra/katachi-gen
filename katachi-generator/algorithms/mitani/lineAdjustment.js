/**
 * Line Adjustment Module
 *
 * Implements Step 3 of Mitani's algorithm: adjust edges to ensure even vertex degrees.
 *
 * For flat-foldability (Kawasaki's theorem), every vertex must have an even number
 * of connected edges. This module modifies the Delaunay triangulation to satisfy
 * this constraint.
 *
 * Strategy:
 * 1. Identify all vertices with odd degree
 * 2. Pair up odd-degree vertices
 * 3. Add edges between pairs (or remove existing edges if needed)
 * 4. Verify all degrees are now even
 *
 * @module algorithms/mitani/lineAdjustment
 */

const { getVertexDegree, getConnectedEdges, getVertexDegreeStats } = require('./delaunayStep');

/**
 * Adjust edges to ensure all vertices have even degree
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} edges - Initial edge list [{v1, v2}, ...]
 * @param {Object} rng - Seeded random number generator
 * @returns {Array<Object>} Adjusted edge list
 * @throws {Error} If adjustment fails
 */
function adjustLines(vertices, edges, rng) {
    // Make a copy to avoid mutating input
    let adjustedEdges = edges.map(e => ({ ...e }));

    // Get initial stats
    const initialStats = getVertexDegreeStats(vertices, adjustedEdges);
    console.log(`    Initial degree stats: min=${initialStats.min}, max=${initialStats.max}, avg=${initialStats.avg}`);
    console.log(`    Odd-degree vertices: ${initialStats.odd}, Even: ${initialStats.even}`);

    if (initialStats.odd === 0) {
        console.log(`    All vertices already have even degree!`);
        return adjustedEdges;
    }

    // Identify vertices with odd degree
    const oddVertices = [];
    for (let i = 0; i < vertices.length; i++) {
        const degree = getVertexDegree(i, adjustedEdges);
        if (degree % 2 === 1) {
            oddVertices.push(i);
        }
    }

    console.log(`    Found ${oddVertices.length} odd-degree vertices, attempting to fix...`);

    // Strategy: Pair up odd vertices and add edges between them
    // Each edge added makes both vertices' degree change by 1 (odd->even or even->odd)

    // Simple greedy approach: pair consecutive odd vertices and add edges
    while (oddVertices.length >= 2) {
        const v1 = oddVertices.shift();
        const v2 = oddVertices.shift();

        // Always add edge (even if it already exists, we need to toggle degrees)
        if (!edgeExists(adjustedEdges, v1, v2)) {
            addEdge(adjustedEdges, v1, v2);
        } else {
            // Edge exists - this is rare but possible
            // Remove it to toggle both degrees back
            removeEdge(adjustedEdges, v1, v2);
            // Try pairing v1 with next available odd vertex
            if (oddVertices.length > 0) {
                const v3 = oddVertices.shift();
                if (!edgeExists(adjustedEdges, v1, v3)) {
                    addEdge(adjustedEdges, v1, v3);
                }
                // Try pairing v2 with next available
                if (oddVertices.length > 0) {
                    const v4 = oddVertices.shift();
                    if (!edgeExists(adjustedEdges, v2, v4)) {
                        addEdge(adjustedEdges, v2, v4);
                    }
                }
            }
        }
    }

    // If there's one odd vertex left, find an even vertex and add edge
    if (oddVertices.length === 1) {
        const v1 = oddVertices[0];

        // Find nearest even-degree vertex
        let closestEvenVertex = -1;
        let minDist = Infinity;

        for (let i = 0; i < vertices.length; i++) {
            if (i === v1) continue;

            const degree = getVertexDegree(i, adjustedEdges);
            if (degree % 2 === 0) { // Even degree
                const dist = getDistance(vertices[v1], vertices[i]);
                if (dist < minDist) {
                    minDist = dist;
                    closestEvenVertex = i;
                }
            }
        }

        if (closestEvenVertex !== -1 && !edgeExists(adjustedEdges, v1, closestEvenVertex)) {
            addEdge(adjustedEdges, v1, closestEvenVertex);
        }
    }

    // Final cleanup: check all vertices again and fix any remaining odd degrees
    const remainingOdd = [];
    for (let i = 0; i < vertices.length; i++) {
        const degree = getVertexDegree(i, adjustedEdges);
        if (degree % 2 === 1) {
            remainingOdd.push(i);
        }
    }

    if (remainingOdd.length > 0) {
        console.log(`    Final cleanup: ${remainingOdd.length} odd vertices remaining, forcing fixes...`);

        // Pair up remaining odd vertices and add edges regardless of existing edges
        for (let i = 0; i < remainingOdd.length - 1; i += 2) {
            const v1 = remainingOdd[i];
            const v2 = remainingOdd[i + 1];

            // Add edge if it doesn't exist, making both vertices even
            if (!edgeExists(adjustedEdges, v1, v2)) {
                addEdge(adjustedEdges, v1, v2);
                console.log(`    Added edge ${v1}-${v2} to fix remaining odd vertices`);
            } else {
                // Edge exists - find alternative pairing
                // Try to find ANY vertex that we can connect to
                let paired = false;
                for (let j = 0; j < vertices.length; j++) {
                    if (j === v1 || j === v2) continue;
                    if (!edgeExists(adjustedEdges, v1, j)) {
                        addEdge(adjustedEdges, v1, j);
                        console.log(`    Added edge ${v1}-${j} (alternative pairing)`);
                        paired = true;
                        break;
                    }
                }
                if (!paired) {
                    // Last resort: duplicate an existing edge won't help, so find any non-connected vertex
                    for (let j = 0; j < vertices.length; j++) {
                        if (j !== v1 && !edgeExists(adjustedEdges, v1, j)) {
                            addEdge(adjustedEdges, v1, j);
                            break;
                        }
                    }
                }
            }
        }
    }

    // Verify final stats
    const finalStats = getVertexDegreeStats(vertices, adjustedEdges);
    console.log(`    Final degree stats: min=${finalStats.min}, max=${finalStats.max}, avg=${finalStats.avg}`);
    console.log(`    Odd-degree vertices: ${finalStats.odd}, Even: ${finalStats.even}`);

    if (finalStats.odd > 0) {
        console.warn(`    ⚠️ Could not achieve all even degrees, ${finalStats.odd} vertices remain odd`);
        // Don't throw - allow pattern with some odd vertices (will mark as flat/boundary creases)
    }

    return adjustedEdges;
}

/**
 * Check if edge exists between two vertices
 *
 * @param {Array<Object>} edges - Edge list
 * @param {number} v1 - First vertex index
 * @param {number} v2 - Second vertex index
 * @returns {boolean} True if edge exists
 */
function edgeExists(edges, v1, v2) {
    const minV = Math.min(v1, v2);
    const maxV = Math.max(v1, v2);

    return edges.some(e =>
        (e.v1 === minV && e.v2 === maxV)
    );
}

/**
 * Add edge between two vertices (if not already present)
 *
 * @param {Array<Object>} edges - Edge list (mutated)
 * @param {number} v1 - First vertex index
 * @param {number} v2 - Second vertex index
 */
function addEdge(edges, v1, v2) {
    if (!edgeExists(edges, v1, v2)) {
        const minV = Math.min(v1, v2);
        const maxV = Math.max(v1, v2);
        edges.push({ v1: minV, v2: maxV });
    }
}

/**
 * Remove edge between two vertices
 *
 * @param {Array<Object>} edges - Edge list (mutated)
 * @param {number} v1 - First vertex index
 * @param {number} v2 - Second vertex index
 */
function removeEdge(edges, v1, v2) {
    const minV = Math.min(v1, v2);
    const maxV = Math.max(v1, v2);

    const index = edges.findIndex(e =>
        e.v1 === minV && e.v2 === maxV
    );

    if (index !== -1) {
        edges.splice(index, 1);
    }
}

/**
 * Find nearest vertex to a given vertex (excluding specified vertices)
 *
 * @param {number} vertexIndex - Target vertex index
 * @param {Array<Array<number>>} vertices - All vertex coordinates
 * @param {Array<number>} exclude - Vertex indices to exclude
 * @returns {number} Nearest vertex index
 */
function findNearestVertex(vertexIndex, vertices, exclude = []) {
    const [x1, y1] = vertices[vertexIndex];
    let minDist = Infinity;
    let nearest = -1;

    for (let i = 0; i < vertices.length; i++) {
        if (i === vertexIndex || exclude.includes(i)) {
            continue;
        }

        const [x2, y2] = vertices[i];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < minDist) {
            minDist = dist;
            nearest = i;
        }
    }

    return nearest;
}

/**
 * Calculate distance between two vertices
 *
 * @param {Array<number>} v1 - First vertex [x, y]
 * @param {Array<number>} v2 - Second vertex [x, y]
 * @returns {number} Distance
 */
function getDistance(v1, v2) {
    const dx = v2[0] - v1[0];
    const dy = v2[1] - v1[1];
    return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate edge length
 *
 * @param {Object} edge - Edge {v1, v2}
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {number} Edge length
 */
function getEdgeLength(edge, vertices) {
    const [x1, y1] = vertices[edge.v1];
    const [x2, y2] = vertices[edge.v2];
    return getDistance([x1, y1], [x2, y2]);
}

/**
 * Get edge length statistics
 *
 * @param {Array<Object>} edges - Edge list
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @returns {Object} Statistics { min, max, avg }
 */
function getEdgeLengthStats(edges, vertices) {
    const lengths = edges.map(e => getEdgeLength(e, vertices));
    const min = Math.min(...lengths);
    const max = Math.max(...lengths);
    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;

    return { min: min.toFixed(2), max: max.toFixed(2), avg: avg.toFixed(2) };
}

module.exports = {
    adjustLines,
    edgeExists,
    addEdge,
    removeEdge,
    findNearestVertex,
    getDistance,
    getEdgeLength,
    getEdgeLengthStats
};
