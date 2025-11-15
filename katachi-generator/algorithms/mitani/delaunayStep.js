/**
 * Delaunay Triangulation Module
 *
 * Implements Step 2 of Mitani's algorithm: create triangular mesh using Delaunay triangulation.
 *
 * Delaunay triangulation produces well-shaped triangles that maximize the minimum angle.
 * This provides a good initial mesh for origami crease patterns.
 *
 * @module algorithms/mitani/delaunayStep
 */

const Delaunator = require('delaunator').default || require('delaunator');

/**
 * Perform Delaunay triangulation on vertices
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates [[x1, y1], [x2, y2], ...]
 * @returns {Array<Object>} Edge list [{v1, v2}, ...]
 * @throws {Error} If triangulation fails
 */
function delaunayTriangulation(vertices) {
    if (vertices.length < 3) {
        throw new Error('Delaunay triangulation requires at least 3 vertices');
    }

    // Flatten vertices for delaunator: [x1, y1, x2, y2, ...]
    const coords = [];
    for (const [x, y] of vertices) {
        coords.push(x, y);
    }

    // Compute Delaunay triangulation
    // Note: Delaunator constructor takes flat array [x1, y1, x2, y2, ...]
    let delaunay;
    try {
        delaunay = new Delaunator(coords);
    } catch (error) {
        throw new Error(`Delaunay triangulation failed: ${error.message}`);
    }

    // Extract unique edges and faces from triangulation
    // delaunay.triangles contains indices in groups of 3 (each triangle)
    const edgeSet = new Set();
    const edges = [];
    const faces = [];

    for (let i = 0; i < delaunay.triangles.length; i += 3) {
        // Each triangle has 3 edges
        const t0 = delaunay.triangles[i];
        const t1 = delaunay.triangles[i + 1];
        const t2 = delaunay.triangles[i + 2];

        // Store face (triangle)
        faces.push([t0, t1, t2]);

        // Add edges (use sorted indices to avoid duplicates)
        addEdge(edgeSet, edges, t0, t1);
        addEdge(edgeSet, edges, t1, t2);
        addEdge(edgeSet, edges, t2, t0);
    }

    console.log(`    Created ${edges.length} unique edges from ${faces.length} triangles`);

    // CRITICAL FIX: Add missing boundary edges
    // Delaunay doesn't guarantee all convex hull edges exist
    const initialEdgeCount = edges.length;
    addMissingBoundaryEdges(vertices, edgeSet, edges);
    if (edges.length > initialEdgeCount) {
        console.log(`    Added ${edges.length - initialEdgeCount} missing boundary edges`);
    }

    return { edges, faces };
}

/**
 * Add missing boundary edges to ensure complete perimeter
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Set} edgeSet - Set for duplicate detection
 * @param {Array} edges - Edge list to append to
 */
function addMissingBoundaryEdges(vertices, edgeSet, edges) {
    // Find boundary vertices (corner and edge vertices)
    const boundaryIndices = [];

    // CRITICAL: Vertices are NOT yet normalized here (still in original coordinate space)
    // Need to detect boundaries based on actual vertex range

    // Find the actual bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const [x, y] of vertices) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }

    // Use 2% of range as tolerance
    const rangeX = maxX - minX;
    const rangeY = maxY - minY;
    const epsilonX = rangeX * 0.02;
    const epsilonY = rangeY * 0.02;

    console.log(`    Boundary detection: range=[${minX.toFixed(1)},${maxX.toFixed(1)}] x [${minY.toFixed(1)},${maxY.toFixed(1)}], epsilon=[${epsilonX.toFixed(1)},${epsilonY.toFixed(1)}]`);

    // Find vertices on or near the boundary
    for (let i = 0; i < vertices.length; i++) {
        const [x, y] = vertices[i];
        const onBoundary =
            Math.abs(x - minX) < epsilonX ||    // Left edge
            Math.abs(x - maxX) < epsilonX ||    // Right edge
            Math.abs(y - minY) < epsilonY ||    // Top edge
            Math.abs(y - maxY) < epsilonY;      // Bottom edge

        if (onBoundary) {
            boundaryIndices.push(i);
        }
    }

    console.log(`    Found ${boundaryIndices.length} boundary vertices`);

    if (boundaryIndices.length < 4) {
        console.warn(`    ⚠️  Only ${boundaryIndices.length} boundary vertices found, expected at least 4`);
        return;
    }

    // Group boundary vertices by which side they're on
    const leftVertices = [];
    const rightVertices = [];
    const topVertices = [];
    const bottomVertices = [];

    for (const idx of boundaryIndices) {
        const [x, y] = vertices[idx];

        // A vertex can be on a corner (multiple sides)
        if (Math.abs(x - minX) < epsilonX) leftVertices.push(idx);
        if (Math.abs(x - maxX) < epsilonX) rightVertices.push(idx);
        if (Math.abs(y - minY) < epsilonY) topVertices.push(idx);
        if (Math.abs(y - maxY) < epsilonY) bottomVertices.push(idx);
    }

    console.log(`    Side vertices: Left=${leftVertices.length}, Right=${rightVertices.length}, Top=${topVertices.length}, Bottom=${bottomVertices.length}`);

    // Sort vertices along each side
    // Left side: sort by Y (bottom to top)
    leftVertices.sort((a, b) => vertices[a][1] - vertices[b][1]);

    // Right side: sort by Y (bottom to top)
    rightVertices.sort((a, b) => vertices[a][1] - vertices[b][1]);

    // Top side: sort by X (left to right)
    topVertices.sort((a, b) => vertices[a][0] - vertices[b][0]);

    // Bottom side: sort by X (left to right)
    bottomVertices.sort((a, b) => vertices[a][0] - vertices[b][0]);

    // Connect vertices sequentially along each side
    // Left side
    for (let i = 0; i < leftVertices.length - 1; i++) {
        addEdge(edgeSet, edges, leftVertices[i], leftVertices[i + 1]);
    }

    // Right side
    for (let i = 0; i < rightVertices.length - 1; i++) {
        addEdge(edgeSet, edges, rightVertices[i], rightVertices[i + 1]);
    }

    // Top side
    for (let i = 0; i < topVertices.length - 1; i++) {
        addEdge(edgeSet, edges, topVertices[i], topVertices[i + 1]);
    }

    // Bottom side
    for (let i = 0; i < bottomVertices.length - 1; i++) {
        addEdge(edgeSet, edges, bottomVertices[i], bottomVertices[i + 1]);
    }
}

/**
 * Add an edge to the edge set and list (avoiding duplicates)
 *
 * @param {Set} edgeSet - Set for duplicate detection
 * @param {Array} edges - Edge list to append to
 * @param {number} v1 - First vertex index
 * @param {number} v2 - Second vertex index
 */
function addEdge(edgeSet, edges, v1, v2) {
    // Create canonical edge key (smaller index first)
    const minV = Math.min(v1, v2);
    const maxV = Math.max(v1, v2);
    const edgeKey = `${minV}-${maxV}`;

    // Add if not already present
    if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        edges.push({ v1: minV, v2: maxV });
    }
}

/**
 * Get vertex degree (number of connected edges)
 *
 * @param {number} vertexIndex - Vertex index
 * @param {Array<Object>} edges - Edge list [{v1, v2}, ...]
 * @returns {number} Number of edges connected to vertex
 */
function getVertexDegree(vertexIndex, edges) {
    let degree = 0;
    for (const edge of edges) {
        if (edge.v1 === vertexIndex || edge.v2 === vertexIndex) {
            degree++;
        }
    }
    return degree;
}

/**
 * Get all edges connected to a vertex
 *
 * @param {number} vertexIndex - Vertex index
 * @param {Array<Object>} edges - Edge list [{v1, v2}, ...]
 * @returns {Array<Object>} Connected edges
 */
function getConnectedEdges(vertexIndex, edges) {
    return edges.filter(edge =>
        edge.v1 === vertexIndex || edge.v2 === vertexIndex
    );
}

/**
 * Get vertex degree statistics for all vertices
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} edges - Edge list
 * @returns {Object} Statistics { min, max, avg, odd, even }
 */
function getVertexDegreeStats(vertices, edges) {
    const degrees = vertices.map((_, i) => getVertexDegree(i, edges));

    const min = Math.min(...degrees);
    const max = Math.max(...degrees);
    const avg = degrees.reduce((a, b) => a + b, 0) / degrees.length;
    const odd = degrees.filter(d => d % 2 === 1).length;
    const even = degrees.filter(d => d % 2 === 0).length;

    return { min, max, avg: avg.toFixed(2), odd, even };
}

module.exports = {
    delaunayTriangulation,
    getVertexDegree,
    getConnectedEdges,
    getVertexDegreeStats
};
