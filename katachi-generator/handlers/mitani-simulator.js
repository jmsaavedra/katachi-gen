// Mitani pattern simulator HTML generator
const fs = require('fs');
const path = require('path');
const { generateNFTTemplate } = require('../utils/templateGenerator');

/**
 * Generate standalone Origami Simulator HTML with embedded FOLD data
 * Uses the production NFT template system but configured for interactive viewing
 * @param {Object} foldData - FOLD format pattern data
 * @param {string} userName - User name for title
 * @returns {Promise<string>} HTML content
 */
async function generateSimulatorHTML(foldData, userName = 'User') {
    // Use the production NFT template system
    const nftData = {
        // Pattern info
        patternType: 'MitaniGenerated',
        origamiPattern: {
            name: `Mitani Pattern - ${userName}`,
            patternType: 'MitaniGenerated',
            complexity: 'dynamic',
            description: 'Algorithmically generated origami pattern'
        },

        // FOLD data
        fold: foldData,

        // Metadata
        name: `Mitani Pattern - ${userName}`,
        description: `Interactive Mitani origami pattern with ${foldData.vertices_coords.length} vertices`,

        // User/wallet info (placeholder)
        walletAddress: '0x0000000000000000000000000000000000000000',

        // Visual settings
        color1: 'ffffff',
        color2: 'ffffff',
        colorMode: 'normal',
        defaultOpacity: 1,

        // Stack data (placeholder)
        stackData: {
            rank: 2500,
            userAddress: '0x0000000000000000000000000000000000000000'
        },

        // NFT count
        nftCount: 0,

        // Texture settings
        textureScale: 1.0,

        // Generation timestamp
        generatedAt: new Date().toISOString(),

        // CRITICAL: Provide a tiny dummy image to trigger template completion logic
        // The template requires at least one image to complete the loading sequence
        // which sets isNFTProcessing = false and shows the origami
        images: [{
            name: 'Dummy Texture',
            data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', // 1x1 white pixel
            url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
            textureScale: 1.0
        }]
    };

    // Generate HTML using production template
    const html = await generateNFTTemplate(nftData);
    return html;
}

// OLD MANUAL IMPLEMENTATION - KEPT FOR REFERENCE BUT NOT USED
function generateSimulatorHTML_MANUAL(foldData, userName = 'User') {
    // Read the required JavaScript files
    const projectRoot = path.join(__dirname, '..');

    // Read all required JS files
    const readJS = (filename) => {
        const filePath = path.join(projectRoot, 'public', 'js', filename);
        if (fs.existsSync(filePath)) {
            return fs.readFileSync(filePath, 'utf8');
        }
        console.warn(`⚠️ JS file not found: ${filename}`);
        return '';
    };

    const jqueryJS = readJS('jquery-3.2.1.min.js');
    const jqueryUIJS = readJS('jquery-ui.min.js');
    const underscoreJS = readJS('underscore-min.js');
    const threeJS = readJS('three.min.js');
    const svgLoaderJS = readJS('SVGLoader.min.js');
    const trackballControlsJS = readJS('TrackballControls.min.js');
    const numericJS = readJS('numeric-1.2.6.min.js');
    const foldJS = readJS('fold.min.js');
    const earcutJS = readJS('earcut.min.js');
    // Read Origami Simulator files
    const GLBoilerplateJS = readJS('dynamic/GLBoilerplate.min.js');
    const GPUMathJS = readJS('dynamic/GPUMath.min.js');
    const controlsJS = readJS('controls.min.js');
    const threeViewJS = readJS('threeView.min.js');
    const globalsJS = readJS('globals.min.js');
    const nodeJS = readJS('node.min.js');
    const beamJS = readJS('beam.min.js');
    const creaseJS = readJS('crease.min.js');
    const modelJS = readJS('model.min.js');
    const ui3dJS = readJS('3dUI.min.js');
    const staticSolverJS = readJS('staticSolver.min.js');
    const dynamicSolverJS = readJS('dynamic/dynamicSolver.min.js');
    const rigidSolverJS = readJS('rigidSolver.min.js');
    const patternJS = readJS('pattern.min.js');

    // Read CSS
    const readCSS = (filename) => {
        const filePath = path.join(projectRoot, 'public', 'css', filename);
        if (fs.existsSync(filePath)) {
            return fs.readFileSync(filePath, 'utf8');
        }
        console.warn(`⚠️ CSS file not found: ${filename}`);
        return '';
    };

    const jqueryUICSS = readCSS('jquery-ui.min.css');

    // Generate HTML
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Mitani Pattern - ${userName}</title>
    <style>
        ${jqueryUICSS}

        body {
            margin: 0;
            padding: 0;
            overflow: hidden;
            background: #000;
            font-family: system-ui, -apple-system, sans-serif;
        }

        #threeContainer {
            width: 100%;
            height: 100vh;
            position: absolute;
            top: 0;
            left: 0;
        }

        #controls {
            position: absolute;
            top: 20px;
            left: 20px;
            background: rgba(255, 255, 255, 0.9);
            padding: 20px;
            border-radius: 8px;
            z-index: 10;
        }

        #controls h2 {
            margin: 0 0 15px 0;
            font-size: 18px;
            color: #333;
        }

        #controls button {
            background: #667eea;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
            font-weight: bold;
            margin-right: 10px;
            margin-bottom: 10px;
        }

        #controls button:hover {
            background: #5568d3;
        }

        #foldSlider {
            width: 200px;
            margin: 15px 0;
        }

        .slider-label {
            font-size: 14px;
            color: #666;
            margin-bottom: 5px;
        }

        #info {
            position: absolute;
            bottom: 20px;
            left: 20px;
            background: rgba(255, 255, 255, 0.9);
            padding: 15px;
            border-radius: 8px;
            z-index: 10;
            font-size: 13px;
            color: #666;
        }

        #info div {
            margin-bottom: 5px;
        }

        #info strong {
            color: #333;
        }
    </style>
</head>
<body>
    <div id="threeContainer"></div>

    <div id="controls">
        <h2>Mitani Pattern - ${userName}</h2>
        <button id="animateBtn">Animate Folding</button>
        <button id="resetBtn">Reset</button>
        <div class="slider-label">Fold Amount</div>
        <div id="foldSlider"></div>
    </div>

    <div id="info">
        <div><strong>Vertices:</strong> ${foldData.vertices_coords.length}</div>
        <div><strong>Edges:</strong> ${foldData.edges_vertices.length}</div>
        <div><strong>Drag:</strong> Rotate • <strong>Scroll:</strong> Zoom</div>
    </div>

    <!-- GPU Math Canvas -->
    <canvas id="gpuMathCanvas" style="display: none;"></canvas>

    <!-- Stub DOM elements to prevent syncNodesAndEdges errors -->
    <div id="nodeEditorPanel" style="display: none;">
        <input id="nodeX" type="text" value="0" />
        <input id="nodeY" type="text" value="0" />
        <div id="nodesList"></div>
        <div id="edgesList"></div>
        <div id="creasesList"></div>
    </div>

    <!-- WebGL Shaders -->
    <script id="vertexShader" type="x-shader/x-vertex">
        attribute vec2 a_position;
        void main() {
           gl_Position = vec4(a_position, 0, 1);
        }
    </script>

    <script id="zeroTexture" type="x-shader/x-fragment">
        precision mediump float;
        void main(){
            gl_FragColor = vec4(0.0);
        }
    </script>

    <!-- Core JavaScript -->
    <script>${jqueryJS}</script>
    <script>${jqueryUIJS}</script>
    <script>${underscoreJS}</script>
    <script>${threeJS}</script>
    <script>${svgLoaderJS}</script>
    <script>${trackballControlsJS}</script>
    <script>${numericJS}</script>
    <script>${foldJS}</script>
    <script>${earcutJS}</script>

    <!-- Pre-define syncNodesAndEdges stub BEFORE Origami Simulator loads -->
    <script>
        // Define a global stub that will be called instead of the real function
        window.syncNodesAndEdges = function() {
            console.log('✅ Global stub syncNodesAndEdges called (preventing UI access)');
            // No-op: skip syncing UI elements we don't have
        };
        // Also define without window prefix
        var syncNodesAndEdges = window.syncNodesAndEdges;

        // Global error handler to catch and suppress the syncNodesAndEdges error
        let errorCount = 0;
        const maxErrors = 10;
        window.addEventListener('error', function(event) {
            if (event.message && event.message.includes("Cannot read properties of null")) {
                errorCount++;
                if (errorCount <= maxErrors) {
                    console.warn('⚠️ Suppressed error ' + errorCount + '/' + maxErrors + ':', event.message);
                    event.preventDefault(); // Prevent the error from being logged
                    return true; // Suppress the error
                }
            }
        });

        console.log('🔧 Pre-defined syncNodesAndEdges stub before libraries load');
        console.log('🔧 Installed global error suppression handler');
    </script>

    <!-- Origami Simulator Core (order matters!) -->
    <script>${GLBoilerplateJS}</script>
    <script>${GPUMathJS}</script>
    <script>${controlsJS}</script>
    <script>${threeViewJS}</script>
    <script>${globalsJS}</script>
    <script>${nodeJS}</script>
    <script>${beamJS}</script>
    <script>${creaseJS}</script>
    <script>${modelJS}</script>
    <script>${ui3dJS}</script>
    <script>${staticSolverJS}</script>
    <script>${dynamicSolverJS}</script>
    <script>${rigidSolverJS}</script>
    <script>${patternJS}</script>

    <!-- Pattern Data and Initialization -->
    <script>
        // FOLD data embedded
        const foldData = ${JSON.stringify(foldData, null, 2)};

        // Global variables
        let globals, animating = false, foldPercent = 0;

        // Initialize origami simulator
        function init() {
            try {
                // Check if required container exists
                if (!document.getElementById('threeContainer')) {
                    throw new Error('threeContainer element not found');
                }

                // Initialize globals system
                globals = initGlobals();
                globals.editMode = false;
                globals.isNFTProcessing = false;  // FALSE - use error handler to suppress errors instead
                globals.userInteractionEnabled = false;

                // Initialize only the components we need
                console.log('🔧 Initializing threeView...');
                globals.threeView = initThreeView(globals);

                console.log('🔧 Initializing model...');
                globals.model = initModel(globals);
                console.log('📊 Model has syncNodesAndEdges?', typeof globals.model.syncNodesAndEdges);
                console.log('📊 Model has sync?', typeof globals.model.sync);
                console.log('📊 Global syncNodesAndEdges?', typeof syncNodesAndEdges);

                // CRITICAL: Override sync functions AFTER creating model but BEFORE creating solvers
                // syncNodesAndEdges is a GLOBAL function in the minified code, not a model method!

                console.log('🔧 Overriding GLOBAL syncNodesAndEdges function...');
                if (typeof syncNodesAndEdges !== 'undefined') {
                    const originalSyncNodesAndEdges = syncNodesAndEdges;
                    window.syncNodesAndEdges = function() {
                        console.log('✅ Stub GLOBAL syncNodesAndEdges called (safe no-op)');
                        // No-op: skip syncing UI elements we don't have
                    };
                    // Also assign to global scope without window
                    syncNodesAndEdges = window.syncNodesAndEdges;
                    console.log('✅ Successfully overrode GLOBAL syncNodesAndEdges');
                    console.log('📊 After override - same function?', syncNodesAndEdges === originalSyncNodesAndEdges);
                }

                console.log('🔧 Overriding model.sync...');
                if (globals.model.sync) {
                    globals.model.sync = function() {
                        console.log('✅ Stub model.sync called (safe no-op)');
                        // Skip the sync - geometry updates happen in the animation loop
                    };
                    console.log('✅ Successfully overrode model.sync');
                }

                // NOW initialize solvers (they will use the overridden functions)
                console.log('🔧 Initializing dynamicSolver...');
                globals.dynamicSolver = initDynamicSolver(globals);
                console.log('🔧 Initializing staticSolver...');
                globals.staticSolver = initStaticSolver(globals);
                console.log('🔧 Initializing rigidSolver...');
                globals.rigidSolver = initRigidSolver(globals);

                // Create stub objects for components we don't use
                globals.controls = { updateCreasePercent: function() {} };
                globals.UI3D = { update: function() {} };
                globals.pattern = {
                    importFoldData: function() {},
                    getFoldData: function() { return foldData; }
                };

                // Build crease data from FOLD edges
                const creaseData = [];
                for (let i = 0; i < foldData.edges_vertices.length; i++) {
                    const edge = foldData.edges_vertices[i];
                    const assignment = foldData.edges_assignment[i];

                    // Only create creases for mountain/valley folds (not boundary)
                    if (assignment === 'M' || assignment === 'V') {
                        const angle = assignment === 'M' ? -180 : 180;
                        creaseData.push([
                            angle,        // target fold angle
                            edge[0],      // vertex index a
                            0,            // ? (seems to be unused)
                            edge[1],      // vertex index b
                            i,            // edge index
                            angle,        // initial angle
                        ]);
                    }
                }

                // Build the model directly from FOLD data
                console.log('🏗️  Building model with', foldData.vertices_coords.length, 'vertices and', creaseData.length, 'creases...');
                console.log('📊 Before buildModel - global syncNodesAndEdges type:', typeof syncNodesAndEdges);
                globals.model.buildModel(foldData, creaseData);
                console.log('✅ Model built successfully');
                console.log('📊 After buildModel - global syncNodesAndEdges type:', typeof syncNodesAndEdges);

                // NOW override syncNodesAndEdges if it exists (it's created during buildModel)
                if (typeof syncNodesAndEdges !== 'undefined') {
                    console.log('🔧 CRITICAL: Overriding syncNodesAndEdges AFTER buildModel...');
                    const originalFunc = syncNodesAndEdges;
                    window.syncNodesAndEdges = function() {
                        console.log('✅ Stub syncNodesAndEdges called (preventing UI access)');
                        // No-op: skip syncing UI elements we don't have
                    };
                    syncNodesAndEdges = window.syncNodesAndEdges;
                    console.log('✅ Override complete - same function?', syncNodesAndEdges === originalFunc);
                } else {
                    console.warn('⚠️ syncNodesAndEdges still undefined after buildModel!');
                }

                // Force 3D viewer to be visible (override NFT hiding behavior)
                setTimeout(() => {
                    const container = document.getElementById('threeContainer');
                    if (container) {
                        container.style.display = 'block';
                        container.style.visibility = 'visible';
                        container.style.opacity = '1';
                    }
                    // Also ensure canvas is visible
                    const canvas = container?.querySelector('canvas');
                    if (canvas) {
                        canvas.style.display = 'block';
                        canvas.style.visibility = 'visible';
                    }
                    console.log('✅ Forced 3D viewer visible');
                }, 100);

                // Start the animation loop (which will trigger sync internally)
                console.log('🎬 Starting animation loop...');
                if (globals.threeView && globals.threeView.startAnimation) {
                    globals.threeView.startAnimation();
                    console.log('✅ Animation loop started');
                }

                // Set up jQuery UI slider after model is built
                setTimeout(() => {
                    $("#foldSlider").slider({
                        min: 0,
                        max: 100,
                        value: 0,
                        slide: function(event, ui) {
                            foldPercent = ui.value / 100;
                            updateFold();
                        }
                    });
                }, 500);

                console.log('✅ Origami simulator initialized with', foldData.vertices_coords.length, 'vertices');

            } catch (error) {
                console.error('❌ Error initializing simulator:', error);
                alert('Failed to initialize origami simulator: ' + error.message);
            }
        }

        // Update fold amount
        function updateFold() {
            if (!globals || !globals.model) return;

            // Update crease percentages
            globals.setCreasePercent(foldPercent);
        }

        // Animate folding
        let animationInterval = null;
        document.getElementById('animateBtn').addEventListener('click', function() {
            if (animating) {
                // Stop animation
                animating = false;
                clearInterval(animationInterval);
                this.textContent = 'Animate Folding';
            } else {
                // Start animation
                animating = true;
                this.textContent = 'Stop Animation';

                let direction = foldPercent >= 0.99 ? -1 : 1;

                animationInterval = setInterval(function() {
                    foldPercent += direction * 0.01;

                    if (foldPercent >= 1) {
                        foldPercent = 1;
                        direction = -1;
                    } else if (foldPercent <= 0) {
                        foldPercent = 0;
                        direction = 1;
                    }

                    $("#foldSlider").slider('value', foldPercent * 100);
                    updateFold();
                }, 30);
            }
        });

        // Reset button
        document.getElementById('resetBtn').addEventListener('click', function() {
            animating = false;
            clearInterval(animationInterval);
            foldPercent = 0;
            $("#foldSlider").slider('value', 0);
            document.getElementById('animateBtn').textContent = 'Animate Folding';
            updateFold();
        });

        // Start when DOM and jQuery are ready
        $(function() {
            init();
        });
    </script>
</body>
</html>`;

    return html;
}

/**
 * Handle request to generate standalone simulator HTML
 */
async function handleMitaniSimulator(req, res, query) {
    try {
        let foldData;
        let userName = 'User';

        // Check if data was pre-parsed (from POST handler)
        if (query && query.data) {
            // POST request with pre-parsed JSON body
            foldData = query.data.fold;
            userName = query.data.user || userName;

            const html = await generateSimulatorHTML(foldData, userName);

            res.setHeader('Content-Type', 'text/html');
            res.writeHead(200);
            res.end(html);

        } else if (req.method === 'GET') {
            // Handle GET request with query parameters
            userName = query.user || userName;

            if (!query.fold) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'Missing FOLD data' }));
                return;
            }

            // Decode base64 FOLD data
            foldData = JSON.parse(Buffer.from(query.fold, 'base64').toString());
            const html = await generateSimulatorHTML(foldData, userName);

            res.setHeader('Content-Type', 'text/html');
            res.writeHead(200);
            res.end(html);

        } else {
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Invalid request format' }));
        }

    } catch (error) {
        console.error('❌ Error generating simulator HTML:', error);
        res.writeHead(500);
        res.end(JSON.stringify({ error: error.message }));
    }
}

module.exports = {
    generateSimulatorHTML,
    handleMitaniSimulator
};
