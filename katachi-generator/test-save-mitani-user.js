// Test script to generate and save a Mitani NFT HTML file using actual test user
const fs = require('fs');
const path = require('path');
const Delaunator = require('delaunator');
const { generateMitaniNFT } = require('./handlers/mitani-nft');

// Seeded RNG (same as mitani-test.html)
class SeededRandom {
    constructor(seed) {
        this.seed = seed;
    }
    next() {
        this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
        return (this.seed >>> 0) / 4294967296;
    }
}

// STEP 1: Place vertices
function placeVertices(count, rng) {
    const vertices = [];
    let id = 0;

    // Corners
    vertices.push({ x: 0, y: 0, type: 'corner', id: id++ });
    vertices.push({ x: 1, y: 0, type: 'corner', id: id++ });
    vertices.push({ x: 1, y: 1, type: 'corner', id: id++ });
    vertices.push({ x: 0, y: 1, type: 'corner', id: id++ });

    // Interior points
    const interiorCount = count - 4;
    for (let i = 0; i < interiorCount; i++) {
        vertices.push({
            x: 0.15 + rng.next() * 0.7,
            y: 0.15 + rng.next() * 0.7,
            type: 'interior',
            id: id++
        });
    }

    return vertices;
}

// STEP 2: Delaunay triangulation
function triangulate(vertices) {
    const points = vertices.flatMap(v => [v.x, v.y]);
    const delaunay = new Delaunator(points);

    const edges = new Map();
    const faces = [];

    for (let i = 0; i < delaunay.triangles.length; i += 3) {
        const a = delaunay.triangles[i];
        const b = delaunay.triangles[i + 1];
        const c = delaunay.triangles[i + 2];

        addEdge(edges, a, b);
        addEdge(edges, b, c);
        addEdge(edges, c, a);

        faces.push([a, b, c]);
    }

    return {
        edges: Array.from(edges.values()),
        faces: faces
    };
}

function addEdge(edges, a, b) {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!edges.has(key)) {
        edges.set(key, { a: Math.min(a, b), b: Math.max(a, b) });
    }
}

// STEP 3: Adjust connections (Kawasaki's theorem approximation)
function adjustConnections(vertices, edges) {
    return edges;
}

// STEP 4: Optimize vertices (simplified)
function optimizeVertices(vertices, edges, rng) {
    return vertices.map(v => {
        if (v.type === 'corner') return v;
        return {
            ...v,
            x: Math.max(0.05, Math.min(0.95, v.x + (rng.next() - 0.5) * 0.02)),
            y: Math.max(0.05, Math.min(0.95, v.y + (rng.next() - 0.5) * 0.02))
        };
    });
}

// STEP 5: Mountain/valley assignment
function assignMountainValley(edges, rng) {
    return edges.map(edge => ({
        ...edge,
        type: rng.next() > 0.5 ? 'mountain' : 'valley'
    }));
}

// Generate FOLD format
function generateFOLD(vertices, edges, faces, userName) {
    const fold = {
        file_spec: 1.1,
        file_creator: "Mitani Algorithm - Katachi Generator",
        file_classes: ["singleModel"],
        frame_title: `${userName} - Generated Origami Pattern`,
        frame_classes: ["creasePattern"],
        vertices_coords: vertices.map(v => [v.x, v.y]),
        edges_vertices: edges.map(e => [e.a, e.b]),
        edges_assignment: [],
        faces_vertices: faces || []
    };

    // Determine edge assignments
    edges.forEach(edge => {
        const v1 = vertices[edge.a];
        const v2 = vertices[edge.b];

        const isBoundary = (
            (v1.type === 'corner' || v1.type === 'edge') &&
            (v2.type === 'corner' || v2.type === 'edge') &&
            (
                (v1.x === v2.x && (v1.x === 0 || v1.x === 1)) ||
                (v1.y === v2.y && (v1.y === 0 || v1.y === 1))
            )
        );

        if (isBoundary || edge.type === 'boundary') {
            fold.edges_assignment.push('B');
        } else if (edge.type === 'mountain') {
            fold.edges_assignment.push('M');
        } else {
            fold.edges_assignment.push('V');
        }
    });

    return fold;
}

// Generate pattern for a user
function generatePattern(user, seed) {
    const rng = new SeededRandom(seed);

    try {
        // Step 1: Place vertices
        let vertices = placeVertices(user.vertexCount, rng);

        // Step 2: Triangulate
        const triangulation = triangulate(vertices);
        let edges = triangulation.edges;
        const faces = triangulation.faces;

        // Step 3: Adjust connections
        edges = adjustConnections(vertices, edges);

        // Step 4: Optimize
        vertices = optimizeVertices(vertices, edges, rng);

        // Step 5: Mountain/valley assignment
        edges = assignMountainValley(edges, rng);

        // Generate FOLD format
        const foldData = generateFOLD(vertices, edges, faces, user.name);

        return {
            success: true,
            fold: foldData,
            stats: {
                vertices: vertices.length,
                edges: edges.length,
                mountains: edges.filter(e => e.type === 'mountain').length,
                valleys: edges.filter(e => e.type === 'valley').length
            }
        };

    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
}

async function generateAndSave() {
    try {
        // Use User B profile (medium complexity)
        const user = {
            name: 'User B',
            emoji: '🟡',
            description: 'Active collector',
            walletAddress: '0x8888f1f195afa192cfee860698584c030f4c9db1',
            stackRank: 1200,
            nftCount: 100,
            vertexCount: 12
        };

        console.log(`🎨 Generating Mitani pattern for ${user.name}...`);
        console.log(`   Vertex count: ${user.vertexCount}`);

        // Generate pattern using same seed as test page
        const seed = Date.now();
        const result = generatePattern(user, seed);

        if (!result.success) {
            console.error('❌ Pattern generation failed:', result.error);
            process.exit(1);
        }

        console.log('📊 Pattern stats:');
        console.log(`   Vertices: ${result.stats.vertices}`);
        console.log(`   Edges: ${result.stats.edges}`);
        console.log(`   Mountains: ${result.stats.mountains}`);
        console.log(`   Valleys: ${result.stats.valleys}`);

        console.log('\n🏗️  Generating NFT HTML...');
        const html = await generateMitaniNFT(result.fold, user.name);

        console.log(`📏 Generated HTML size: ${(html.length / 1024).toFixed(2)} KB`);

        // Save to file
        const outputPath = path.join(__dirname, 'public', 'mitani-user-b-output.html');
        fs.writeFileSync(outputPath, html);

        console.log(`\n✅ Saved to: ${outputPath}`);
        console.log(`🌐 Open in browser: http://localhost:3001/mitani-user-b-output.html`);

    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

generateAndSave();
