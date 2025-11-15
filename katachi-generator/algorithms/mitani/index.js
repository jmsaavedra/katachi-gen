/**
 * Mitani Algorithm - Main Orchestrator
 *
 * Implements Jun Mitani's 5-step algorithm for generating flat-foldable origami patterns.
 * Based on: "A Method for Designing Flat-Foldable Origami with Numerical Constraints"
 *
 * Algorithm Steps:
 * 1. Vertex Placement - Place vertices deterministically based on wallet data
 * 2. Delaunay Triangulation - Connect vertices into triangular mesh
 * 3. Line Adjustment - Ensure even number of connections per vertex
 * 4. Numerical Optimization - Satisfy Kawasaki's theorem (Newton's method)
 * 5. Mountain/Valley Assignment - Assign M/V to satisfy flat-foldability
 *
 * @module algorithms/mitani
 */

const SeededRandom = require('./seededRandom');
const { placeVertices } = require('./vertexPlacement');
const { delaunayTriangulation } = require('./delaunayStep');
const { adjustLines } = require('./lineAdjustment');
const { optimizeAngles } = require('./numericalOptimization');
const { assignMountainValley } = require('./mvAssignment');

/**
 * Calculate Mitani pattern parameters from wallet on-chain data
 *
 * @param {Object} walletData - On-chain wallet metrics from Shape network
 * @param {number} walletData.stackRank - Stack rank (1-5000+)
 * @param {number} walletData.nftCount - Number of NFTs owned
 * @param {number} walletData.txCount - Transaction count
 * @param {number} walletData.accountAgeDays - Account age in days
 * @param {number} walletData.medals - Number of medals/achievements (0-3+)
 * @returns {Object} Mitani parameters { totalVertices, complexity, estimatedSuccess }
 */
function calculateMitaniParameters(walletData = {}) {
    const baseVertices = 8;  // Minimum complexity
    const maxVertices = 16;  // Maximum complexity (reduced for stability)

    // Extract metrics with defaults
    const stackRank = walletData.stackRank || 5000;
    const nftCount = walletData.nftCount || 0;
    const txCount = walletData.txCount || 0;
    const accountAgeDays = walletData.accountAgeDays || 0;
    const medals = walletData.medals || 0;

    // Stack Rank Bonus (0-8 vertices)
    // Top 600 = 8 bonus, 600-1200 = 7 bonus, etc.
    const stackBonus = Math.min(8, Math.max(0, Math.floor((5000 - stackRank) / 600)));

    // NFT Collection Size Bonus (0-6 vertices)
    // 40 NFTs = 1 bonus, 80 = 2 bonus, etc.
    const nftBonus = Math.min(6, Math.floor(nftCount / 40));

    // Transaction Activity Bonus (0-4 vertices)
    // 75 txs = 1 bonus, 150 = 2 bonus, etc.
    const txBonus = Math.min(4, Math.floor(txCount / 75));

    // Account Age Bonus (0-3 vertices)
    // 120 days = 1 bonus, 240 = 2 bonus, etc.
    const ageBonus = Math.min(3, Math.floor(accountAgeDays / 120));

    // Medals/Achievements Bonus (0-3 vertices)
    const medalBonus = Math.min(3, medals);

    // Calculate total vertices (clamped to [8, 32])
    const totalBonus = stackBonus + nftBonus + txBonus + ageBonus + medalBonus;
    const totalVertices = Math.min(maxVertices, Math.max(baseVertices, baseVertices + totalBonus));

    // Estimate success rate based on vertex count
    // Success rate decreases with complexity: ~90% at 8 vertices, ~30% at 32 vertices
    const successRate = Math.max(0.3, 1.0 - ((totalVertices - baseVertices) / (maxVertices - baseVertices)) * 0.6);

    // Determine complexity level
    let complexity;
    if (totalVertices <= 12) complexity = 'beginner';
    else if (totalVertices <= 20) complexity = 'intermediate';
    else if (totalVertices <= 28) complexity = 'expert';
    else complexity = 'insane';

    return {
        totalVertices,
        complexity,
        estimatedSuccess: Math.round(successRate * 100),
        bonusBreakdown: {
            stackRank: stackBonus,
            nftCollection: nftBonus,
            transactions: txBonus,
            accountAge: ageBonus,
            medals: medalBonus
        }
    };
}

/**
 * Generate a Mitani origami pattern from wallet data
 *
 * @param {string} walletAddress - Ethereum wallet address (used as seed)
 * @param {Object} walletData - On-chain wallet metrics
 * @param {Object} options - Generation options
 * @param {number} options.maxRetries - Maximum retry attempts with reduced complexity
 * @param {number} options.size - Canvas size (default: 1000)
 * @returns {Promise<Object>} FOLD format crease pattern or error
 */
async function generateMitaniPattern(walletAddress, walletData = {}, options = {}) {
    const {
        maxRetries = 3,
        size = 1000
    } = options;

    console.log('\n🧬 Mitani Pattern Generation Starting...');
    console.log(`👛 Wallet: ${walletAddress.slice(0, 10)}...${walletAddress.slice(-8)}`);

    // Calculate pattern parameters from wallet data
    const params = calculateMitaniParameters(walletData);
    console.log(`📊 Complexity: ${params.complexity} (${params.totalVertices} vertices)`);
    console.log(`🎯 Estimated Success Rate: ${params.estimatedSuccess}%`);
    console.log(`📈 Bonus Breakdown:`, params.bonusBreakdown);

    // Initialize seeded RNG
    const rng = new SeededRandom(walletAddress);

    let attempt = 0;
    let currentVertices = params.totalVertices;

    while (attempt <= maxRetries) {
        try {
            console.log(`\n🎲 Attempt ${attempt + 1}/${maxRetries + 1} with ${currentVertices} vertices...`);

            // Step 1: Place vertices deterministically
            console.log('  [1/5] Placing vertices...');
            const vertices = placeVertices(currentVertices, size, rng);
            console.log(`  ✓ Placed ${vertices.length} vertices`);

            // Step 2: Delaunay triangulation
            console.log('  [2/5] Computing Delaunay triangulation...');
            const { edges, faces } = delaunayTriangulation(vertices);
            console.log(`  ✓ Created ${edges.length} edges, ${faces.length} faces`);

            // Step 3: Line adjustment (ensure even connections)
            console.log('  [3/5] Adjusting lines for even connections...');
            const adjustedEdges = adjustLines(vertices, edges, rng);
            console.log(`  ✓ Adjusted to ${adjustedEdges.length} edges`);

            // Step 4: Numerical optimization (Kawasaki's theorem)
            console.log('  [4/5] Optimizing angles (Newton\'s method)...');
            const optimizedVertices = optimizeAngles(vertices, adjustedEdges);
            console.log(`  ✓ Optimization converged`);

            // Step 5: Mountain/Valley assignment
            console.log('  [5/5] Assigning Mountain/Valley creases...');
            const edgesWithMV = assignMountainValley(adjustedEdges, optimizedVertices);
            console.log(`  ✓ M/V assignment complete`);

            // Convert to FOLD format
            const foldData = convertToFOLD(optimizedVertices, edgesWithMV, faces, size);

            console.log(`\n✅ Mitani pattern generated successfully!`);
            console.log(`📐 Final stats: ${optimizedVertices.length} vertices, ${edgesWithMV.length} creases`);

            return {
                success: true,
                fold: foldData,
                metadata: {
                    walletAddress,
                    complexity: params.complexity,
                    vertexCount: currentVertices,
                    attempt: attempt + 1,
                    estimatedSuccess: params.estimatedSuccess,
                    bonusBreakdown: params.bonusBreakdown
                }
            };

        } catch (error) {
            console.log(`  ❌ Attempt ${attempt + 1} failed: ${error.message}`);

            // Retry with reduced complexity
            attempt++;
            if (attempt <= maxRetries) {
                currentVertices = Math.max(8, currentVertices - 4);
                console.log(`  🔄 Retrying with ${currentVertices} vertices...`);
            } else {
                console.log(`\n❌ Failed to generate pattern after ${maxRetries + 1} attempts`);
                return {
                    success: false,
                    error: error.message,
                    metadata: {
                        walletAddress,
                        complexity: params.complexity,
                        requestedVertices: params.totalVertices,
                        finalAttemptVertices: currentVertices
                    }
                };
            }
        }
    }
}

/**
 * Convert vertices and edges to FOLD format
 *
 * @param {Array<Array<number>>} vertices - Vertex coordinates [[x1, y1], [x2, y2], ...]
 * @param {Array<Object>} edges - Edges with M/V assignment [{v1, v2, assignment}, ...]
 * @param {Array<Array<number>>} faces - Face vertex indices [[v1, v2, v3], ...]
 * @param {number} size - Canvas size for normalization
 * @returns {Object} FOLD format data structure
 */
function convertToFOLD(vertices, edges, faces, size) {
    // Normalize vertices to [0, 1] coordinate space with z=0 for flat pattern
    const normalizedVertices = vertices.map(([x, y]) => [
        x / size,
        y / size,
        0  // z coordinate (flat pattern)
    ]);

    // Convert edges to FOLD format
    const foldEdges = edges.map(edge => [edge.v1, edge.v2]);
    const foldAssignments = edges.map(edge => edge.assignment); // 'M', 'V', or 'B' (boundary)

    // Convert assignments to fold angles for flat (unfolded) state
    const foldAngles = edges.map(edge => {
        switch (edge.assignment) {
            case 'M': return -180; // Mountain fold
            case 'V': return 180;  // Valley fold
            case 'B': return null; // Boundary (no fold)
            case 'F': return 0;    // Flat (no fold)
            default: return null;
        }
    });

    return {
        file_spec: 1.1,
        file_creator: 'Katachi-Gen Mitani Algorithm',
        file_author: 'Generated from on-chain data',
        file_classes: ['singleModel'],
        frame_title: 'Mitani Generated Pattern',
        frame_classes: ['creasePattern'],
        vertices_coords: normalizedVertices,
        edges_vertices: foldEdges,
        edges_assignment: foldAssignments,
        edges_foldAngle: foldAngles, // Target fold angles
        faces_vertices: faces, // Triangle faces from Delaunay triangulation
        frame_attributes: ['2D']
    };
}

module.exports = {
    generateMitaniPattern,
    calculateMitaniParameters
};
