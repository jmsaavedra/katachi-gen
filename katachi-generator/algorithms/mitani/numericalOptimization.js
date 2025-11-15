/**
 * Numerical Optimization Module
 *
 * Implements Step 4 of Mitani's algorithm: optimize vertex positions using Newton's method
 * to satisfy Kawasaki's theorem.
 *
 * Kawasaki's Theorem (flat-foldability condition):
 * For each interior vertex with edges e1, e2, ..., en (ordered clockwise),
 * the alternating sum of angles must equal zero:
 *   (α1 - α2 + α3 - α4 + ... ) = 0
 * OR equivalently:
 *   (α1 + α3 + α5 + ...) = (α2 + α4 + α6 + ...)
 * Both sums must equal 180° (π radians)
 *
 * Newton's Method:
 * Iteratively adjust vertex positions to minimize constraint violations.
 * x_new = x_old - J^(-1) * F(x)
 * where F(x) are constraint functions and J is the Jacobian matrix.
 *
 * @module algorithms/mitani/numericalOptimization
 */

const { getConnectedEdges } = require('./delaunayStep');

/**
 * Optimize vertex positions using Newton's method
 *
 * @param {Array<Array<number>>} vertices - Initial vertex coordinates
 * @param {Array<Object>} edges - Edge list [{v1, v2}, ...]
 * @param {Object} options - Optimization options
 * @returns {Array<Array<number>>} Optimized vertex coordinates
 * @throws {Error} If optimization fails to converge
 */
function optimizeAngles(vertices, edges, options = {}) {
    const {
        maxIterations = 200,
        tolerance = 1e-5,
        stepSize = 0.3,
        pinBoundary = true
    } = options;

    // Make a copy to avoid mutating input
    let optimizedVertices = vertices.map(v => [...v]);

    // Identify boundary vertices (if pinning)
    const boundaryVertices = pinBoundary ? identifyBoundaryVertices(vertices, edges) : new Set();
    console.log(`    Pinning ${boundaryVertices.size} boundary vertices`);

    let iteration = 0;
    let converged = false;

    while (iteration < maxIterations && !converged) {
        // Compute constraint violations for each interior vertex
        const constraints = computeConstraints(optimizedVertices, edges, boundaryVertices);

        // Check convergence
        const maxViolation = Math.max(...constraints.map(c => Math.abs(c.error)));
        if (maxViolation < tolerance) {
            converged = true;
            console.log(`    Converged after ${iteration} iterations (max violation: ${maxViolation.toExponential(2)})`);
            break;
        }

        // Compute gradients and update vertices
        for (const constraint of constraints) {
            if (constraint.error === 0) continue;

            const vertexIndex = constraint.vertexIndex;
            const gradient = constraint.gradient;

            // Newton's method step: move vertex in direction that reduces error
            // Simplified: use gradient descent instead of full Newton (avoids Jacobian inversion)
            const [x, y] = optimizedVertices[vertexIndex];
            const step = stepSize * constraint.error;

            optimizedVertices[vertexIndex] = [
                x - step * gradient[0],
                y - step * gradient[1]
            ];
        }

        iteration++;
    }

    if (!converged) {
        console.log(`    ⚠️  Did not converge after ${maxIterations} iterations (max violation: ${
            Math.max(...computeConstraints(optimizedVertices, edges, boundaryVertices).map(c => Math.abs(c.error))).toExponential(2)
        })`);
        // Allow non-convergence - pattern may still be usable
    }

    return optimizedVertices;
}

/**
 * Identify boundary vertices (vertices on the square edge)
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} edges - Edge list
 * @returns {Set<number>} Set of boundary vertex indices
 */
function identifyBoundaryVertices(vertices, edges) {
    const boundary = new Set();

    // Find the actual bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const [x, y] of vertices) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }

    // Use 2% of range as tolerance (same as delaunayStep.js)
    const rangeX = maxX - minX;
    const rangeY = maxY - minY;
    const epsilonX = rangeX * 0.02;
    const epsilonY = rangeY * 0.02;

    // Find vertices on or near the boundary
    for (let i = 0; i < vertices.length; i++) {
        const [x, y] = vertices[i];
        const onBoundary =
            Math.abs(x - minX) < epsilonX ||    // Left edge
            Math.abs(x - maxX) < epsilonX ||    // Right edge
            Math.abs(y - minY) < epsilonY ||    // Top edge
            Math.abs(y - maxY) < epsilonY;      // Bottom edge

        if (onBoundary) {
            boundary.add(i);
        }
    }

    return boundary;
}

/**
 * Compute Kawasaki constraint violations for interior vertices
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} edges - Edge list
 * @param {Set<number>} boundaryVertices - Vertices to skip (boundary)
 * @returns {Array<Object>} Constraint data [{vertexIndex, error, gradient}, ...]
 */
function computeConstraints(vertices, edges, boundaryVertices) {
    const constraints = [];

    for (let i = 0; i < vertices.length; i++) {
        // Skip boundary vertices
        if (boundaryVertices.has(i)) {
            continue;
        }

        // Get connected edges
        const connectedEdges = getConnectedEdges(i, edges);
        if (connectedEdges.length < 4) {
            // Need at least 4 edges for interior vertex
            continue;
        }

        // Compute angles around vertex (sorted clockwise)
        const angles = computeAnglesAroundVertex(i, vertices, connectedEdges);

        // Kawasaki constraint: alternating sum should be 0
        // (α1 + α3 + α5 + ...) - (α2 + α4 + α6 + ...) = 0
        let oddSum = 0;
        let evenSum = 0;
        for (let j = 0; j < angles.length; j++) {
            if (j % 2 === 0) {
                oddSum += angles[j];
            } else {
                evenSum += angles[j];
            }
        }

        const error = oddSum - evenSum; // Should be 0 (both sums should equal π)

        // Compute gradient (simplified: just direction to reduce error)
        const gradient = computeGradient(i, vertices, connectedEdges, error);

        constraints.push({
            vertexIndex: i,
            error,
            gradient,
            angles
        });
    }

    return constraints;
}

/**
 * Compute angles around a vertex (clockwise order)
 *
 * @param {number} vertexIndex - Central vertex index
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} connectedEdges - Edges connected to vertex
 * @returns {Array<number>} Angles in radians (clockwise order)
 */
function computeAnglesAroundVertex(vertexIndex, vertices, connectedEdges) {
    const [cx, cy] = vertices[vertexIndex];

    // Get neighbor vertices with their angles from center
    const neighbors = connectedEdges.map(edge => {
        const neighborIndex = edge.v1 === vertexIndex ? edge.v2 : edge.v1;
        const [nx, ny] = vertices[neighborIndex];
        const angle = Math.atan2(ny - cy, nx - cx);
        return { index: neighborIndex, angle };
    });

    // Sort by angle (clockwise)
    neighbors.sort((a, b) => a.angle - b.angle);

    // Compute angles between consecutive neighbors
    const angles = [];
    for (let i = 0; i < neighbors.length; i++) {
        const curr = neighbors[i].angle;
        const next = neighbors[(i + 1) % neighbors.length].angle;

        let angle = next - curr;
        if (angle < 0) {
            angle += 2 * Math.PI;
        }

        angles.push(angle);
    }

    return angles;
}

/**
 * Compute gradient of constraint error with respect to vertex position
 *
 * Simplified gradient: use finite differences
 *
 * @param {number} vertexIndex - Vertex index
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} connectedEdges - Edges connected to vertex
 * @param {number} error - Current constraint error
 * @returns {Array<number>} Gradient [dx, dy]
 */
function computeGradient(vertexIndex, vertices, connectedEdges, error) {
    const epsilon = 0.001;

    // Save original position
    const [x, y] = vertices[vertexIndex];

    // Compute error at x+epsilon
    vertices[vertexIndex] = [x + epsilon, y];
    const anglesX = computeAnglesAroundVertex(vertexIndex, vertices, connectedEdges);
    let oddSumX = 0, evenSumX = 0;
    for (let j = 0; j < anglesX.length; j++) {
        if (j % 2 === 0) oddSumX += anglesX[j];
        else evenSumX += anglesX[j];
    }
    const errorX = oddSumX - evenSumX;

    // Compute error at y+epsilon
    vertices[vertexIndex] = [x, y + epsilon];
    const anglesY = computeAnglesAroundVertex(vertexIndex, vertices, connectedEdges);
    let oddSumY = 0, evenSumY = 0;
    for (let j = 0; j < anglesY.length; j++) {
        if (j % 2 === 0) oddSumY += anglesY[j];
        else evenSumY += anglesY[j];
    }
    const errorY = oddSumY - evenSumY;

    // Restore original position
    vertices[vertexIndex] = [x, y];

    // Compute gradient using finite differences
    const gradX = (errorX - error) / epsilon;
    const gradY = (errorY - error) / epsilon;

    // Normalize gradient
    const magnitude = Math.sqrt(gradX * gradX + gradY * gradY);
    if (magnitude > 0) {
        return [gradX / magnitude, gradY / magnitude];
    } else {
        return [0, 0];
    }
}

/**
 * Verify Kawasaki's theorem is satisfied for all vertices
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates
 * @param {Array<Object>} edges - Edge list
 * @param {number} tolerance - Maximum allowed error
 * @returns {Object} Verification result {passed, maxError, violations}
 */
function verifyKawasaki(vertices, edges, tolerance = 0.1) {
    const constraints = computeConstraints(vertices, edges, new Set());
    const maxError = Math.max(...constraints.map(c => Math.abs(c.error)), 0);
    const violations = constraints.filter(c => Math.abs(c.error) > tolerance);

    return {
        passed: violations.length === 0,
        maxError,
        violations: violations.length,
        totalVertices: constraints.length
    };
}

module.exports = {
    optimizeAngles,
    computeAnglesAroundVertex,
    verifyKawasaki,
    identifyBoundaryVertices
};
