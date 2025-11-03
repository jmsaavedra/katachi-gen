// Test script to generate and save a Mitani interactive simulator HTML file
const fs = require('fs');
const path = require('path');
const { generateSimulatorHTML } = require('./handlers/mitani-simulator');

// Simple seeded RNG
class SeededRandom {
    constructor(seed) {
        this.seed = seed;
    }
    next() {
        this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
        return (this.seed >>> 0) / 4294967296;
    }
}

// Create a simple test FOLD pattern
function createTestPattern() {
    const rng = new SeededRandom(Date.now());

    // Create vertices (simple pattern with 12 vertices)
    const vertices = [
        // Corners
        { x: 0, y: 0, type: 'corner', id: 0 },
        { x: 1, y: 0, type: 'corner', id: 1 },
        { x: 1, y: 1, type: 'corner', id: 2 },
        { x: 0, y: 1, type: 'corner', id: 3 },
        // Interior points
        { x: 0.3 + rng.next() * 0.1, y: 0.3 + rng.next() * 0.1, type: 'interior', id: 4 },
        { x: 0.6 + rng.next() * 0.1, y: 0.3 + rng.next() * 0.1, type: 'interior', id: 5 },
        { x: 0.6 + rng.next() * 0.1, y: 0.6 + rng.next() * 0.1, type: 'interior', id: 6 },
        { x: 0.3 + rng.next() * 0.1, y: 0.6 + rng.next() * 0.1, type: 'interior', id: 7 },
    ];

    // Create edges
    const edges = [
        // Boundary
        { a: 0, b: 1, type: 'boundary' },
        { a: 1, b: 2, type: 'boundary' },
        { a: 2, b: 3, type: 'boundary' },
        { a: 3, b: 0, type: 'boundary' },
        // Interior creases
        { a: 0, b: 4, type: 'mountain' },
        { a: 1, b: 5, type: 'valley' },
        { a: 2, b: 6, type: 'mountain' },
        { a: 3, b: 7, type: 'valley' },
        { a: 4, b: 5, type: 'mountain' },
        { a: 5, b: 6, type: 'valley' },
        { a: 6, b: 7, type: 'mountain' },
        { a: 7, b: 4, type: 'valley' },
        { a: 4, b: 6, type: 'mountain' },
        { a: 5, b: 7, type: 'valley' },
    ];

    // Create faces (triangles)
    const faces = [
        [0, 1, 4], [1, 5, 4],
        [1, 2, 5], [2, 6, 5],
        [2, 3, 6], [3, 7, 6],
        [3, 0, 7], [0, 4, 7],
        [4, 5, 6], [4, 6, 7],
    ];

    // Generate FOLD format
    const fold = {
        file_spec: 1.1,
        file_creator: "Mitani Algorithm - Katachi Generator Test",
        file_classes: ["singleModel"],
        frame_title: "Test Mitani Pattern",
        frame_classes: ["creasePattern"],
        vertices_coords: vertices.map(v => [v.x, v.y]),
        edges_vertices: edges.map(e => [e.a, e.b]),
        edges_assignment: [],
        faces_vertices: faces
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

async function generateAndSave() {
    try {
        console.log('🎨 Creating test Mitani pattern...');
        const foldData = createTestPattern();

        console.log('📊 Pattern stats:');
        console.log(`  Vertices: ${foldData.vertices_coords.length}`);
        console.log(`  Edges: ${foldData.edges_vertices.length}`);
        console.log(`  Faces: ${foldData.faces_vertices.length}`);

        console.log('\n🏗️  Generating interactive simulator HTML using production template...');
        const html = await generateSimulatorHTML(foldData, 'Test User');

        console.log(`📏 Generated HTML size: ${(html.length / 1024).toFixed(2)} KB`);

        // Save to file
        const outputPath = path.join(__dirname, 'public', 'mitani-test-output.html');
        fs.writeFileSync(outputPath, html);

        console.log(`\n✅ Saved to: ${outputPath}`);
        console.log(`🌐 Open in browser: http://localhost:3001/mitani-test-output.html`);

    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

generateAndSave();
