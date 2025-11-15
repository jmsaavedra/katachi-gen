// Template generator using the new modular EJS system
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { getTextureScale } = require('../config');
const { selectPattern } = require('./patternSelector');
const { generateMitaniPattern } = require('../algorithms/mitani');

/**
 * Generate HTML template using the modular EJS system
 * @param {Object} nftData - NFT data to inject into template
 * @returns {string} - Generated HTML content
 */
async function generateModularTemplate(nftData) {
    try {
        // Path to the main EJS template
        const templatePath = path.join(__dirname, '../src/template/index.ejs');
        
        // Check if modular template exists
        if (!fs.existsSync(templatePath)) {
            throw new Error('EJS template not found at src/template/index.ejs');
        }
        
        // Read the required CSS files
        const projectRoot = path.join(__dirname, '..');
        const jqueryUICSSPath = path.join(projectRoot, 'public/css/jquery-ui.min.css');
        const mainCSSPath = path.join(projectRoot, 'public/css/main.min.css');
        
        let jqueryUICSS = '';
        let mainCSS = '';
        
        // Try to read CSS files
        if (fs.existsSync(jqueryUICSSPath)) {
            jqueryUICSS = fs.readFileSync(jqueryUICSSPath, 'utf8');
        } else {
            console.warn(`⚠️ jquery-ui.min.css not found at ${jqueryUICSSPath}`);
        }
        
        if (fs.existsSync(mainCSSPath)) {
            mainCSS = fs.readFileSync(mainCSSPath, 'utf8');
        } else {
            console.warn(`⚠️ main.min.css not found at ${mainCSSPath}`);
        }
        
        // Prepare template data
        const templateData = {
            // NFT-specific data - pass as JSON string for embedding in script tag
            nftData: JSON.stringify(nftData),

            // Raw nftData object for server-side EJS template evaluation
            nftDataObj: nftData,

            // CSS content
            jqueryUICSS: jqueryUICSS,
            mainCSS: mainCSS,

            // Configuration
            title: 'Katachi Gen',
            testMode: process.env.NODE_ENV === 'development',

            // Pattern selection for conditional template includes
            selectedPatternFile: nftData.selectedPattern ? nftData.selectedPattern.name : 'crane',

            // Debug logging
            _debug_selectedPattern: nftData.selectedPattern,
            _debug_name: nftData.selectedPattern ? nftData.selectedPattern.name : 'MISSING',

            // File system access for templates
            fs: fs,
            path: path,
            projectRoot: projectRoot,

            // Utility functions for EJS
            readFile: (filePath) => {
                const fullPath = path.join(projectRoot, filePath);
                if (fs.existsSync(fullPath)) {
                    return fs.readFileSync(fullPath, 'utf8');
                }
                console.warn(`⚠️ File not found: ${fullPath}`);
                return '';
            },

            // Asset inlining function
            inlineAsset: (assetPath) => {
                const fullPath = path.join(projectRoot, 'public/', assetPath);
                if (fs.existsSync(fullPath)) {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    return content;
                }
                return '';
            }
        };
        
        console.log('🎨 Generating HTML using modular EJS template system...');
        console.log('🔍 DEBUG: selectedPatternFile =', templateData.selectedPatternFile);
        console.log('🔍 DEBUG: nftData.selectedPattern =', nftData.selectedPattern);

        // Generate the HTML using EJS - use synchronous rendering
        const html = await ejs.renderFile(templatePath, templateData, {
            // EJS options
            root: path.join(__dirname, '../src/template'),
            views: [
                path.join(__dirname, '../src/template'),
                path.join(__dirname, '../src/template/partials')
            ],
            cache: false, // Disable cache for development
            async: false, // Use synchronous rendering to avoid Promise issues
            filename: templatePath // Important for resolving relative includes
        });
        
        console.log('✅ Modular template generated successfully');
        console.log(`📊 Generated HTML size: ${html.length} bytes`);

        return html;
        
    } catch (error) {
        console.error('❌ Error generating modular template:', error);
        throw new Error(`EJS template generation failed: ${error.message}`);
    }
}


/**
 * Generate NFT template with complete data processing
 * @param {Object} data - Request data with images, pattern, etc.
 * @returns {string} - Complete HTML template
 */
async function generateNFTTemplate(data) {
    try {
        // 1. Pre-select origami pattern server-side (deterministic based on wallet + seed)
        const walletAddress = data.walletAddress || 'unknown';
        const seed2 = data.seed2 || Math.random().toString(36);

        // Use improved algorithm for perfect uniform distribution
        const selectedPattern = selectPattern(
            walletAddress,
            seed2,
            data.patternType, // Optional explicit pattern type
            true // useImproved = true for better distribution
        );

        console.log(`🎨 Starting NFT template generation...`);
        console.log(`📐 Pre-selected pattern: ${selectedPattern.type} (index ${selectedPattern.index})`);
        console.log(`   Algorithm: IMPROVED (modulo) for perfect uniform distribution`);

        // 1.5. Generate Mitani pattern if selected
        let mitaniData = null;
        if (selectedPattern.isGenerative || selectedPattern.type === 'Mitani') {
            console.log('\n🧬 Mitani pattern detected, generating FOLD data...');

            // Mock wallet data for testing (will be replaced with real Shape data)
            const mockWalletData = {
                stackRank: Math.floor(Math.random() * 5000) + 1,
                nftCount: Math.floor(Math.random() * 200),
                txCount: Math.floor(Math.random() * 500),
                accountAgeDays: Math.floor(Math.random() * 365),
                medals: Math.floor(Math.random() * 4)
            };

            console.log(`📊 Mock wallet metrics:`, mockWalletData);

            try {
                mitaniData = await generateMitaniPattern(
                    walletAddress,
                    mockWalletData,
                    {
                        maxRetries: 3,
                        size: 1000
                    }
                );

                if (mitaniData.success) {
                    console.log(`✅ Mitani pattern generated successfully!`);
                    console.log(`   Complexity: ${mitaniData.metadata.complexity}`);
                    console.log(`   Vertices: ${mitaniData.metadata.vertexCount}`);
                    console.log(`   Attempt: ${mitaniData.metadata.attempt}`);
                } else {
                    console.log(`❌ Mitani generation failed: ${mitaniData.error}`);
                    // Throw error instead of falling back to Crane
                    throw new Error(`Mitani pattern generation failed: ${mitaniData.error}`);
                }
            } catch (error) {
                console.error(`❌ Mitani generation error:`, error);
                // Re-throw to propagate error to front-end
                throw new Error(`Mitani pattern generation failed: ${error.message}`);
            }
        }

        // 2. Enrich images with texture scale values based on contract address
        const enrichedImages = (data.images || []).map((image, index) => {
            const scale = getTextureScale(image.contractAddress);
            console.log(`🎨 Image ${index + 1}: ${image.contractAddress ? `${image.contractAddress.slice(0, 10)}... scale=${scale}` : 'no contract, scale=1.0'}`);
            return {
                ...image,
                textureScale: scale
            };
        });

        // 3. Prepare NFT data structure that matches the original system
        const nftData = {
            // Core NFT information
            walletAddress: walletAddress,
            patternType: selectedPattern.type, // Use pre-selected pattern type
            seed2: seed2,

            // Image data (base64 encoded) with texture scales
            images: enrichedImages,

            // Generation metadata
            generatedAt: new Date().toISOString(),
            templateVersion: '2.1-single-pattern',

            // Pre-selected pattern metadata (for client-side verification)
            selectedPattern: {
                index: selectedPattern.index,
                type: selectedPattern.type,
                name: selectedPattern.name,
                maxFolding: selectedPattern.maxFolding
            },

            // Mitani FOLD data (if generated)
            mitani: mitaniData,

            // Additional metadata
            metadata: {
                imageCount: enrichedImages.length,
                forMinting: data.forMinting || false,
                testMode: process.env.NODE_ENV === 'development',
                patternSelectionAlgorithm: 'improved-modulo'
            }
        };

        console.log(`🖼️  Images: ${nftData.metadata.imageCount}`);
        
        // Generate the template
        const html = await generateModularTemplate(nftData);
        
        // Validate the generated template
        if (!html || html.length < 1000) {
            throw new Error(`Generated template too small (${html.length} bytes) - EJS compilation failed`);
        }
        
        // Check for critical components
        const criticalChecks = [
            { name: 'NFT Data', check: html.includes('"walletAddress"') },
            { name: 'Three.js', check: html.includes('THREE') || html.includes('three.js') },
            { name: 'Pattern Type', check: html.includes(nftData.patternType) },
            { name: 'Bootstrap', check: html.includes('bootstrap') || html.includes('Bootstrap') }
        ];
        
        const failedChecks = criticalChecks.filter(c => !c.check);
        if (failedChecks.length > 0) {
            console.warn('⚠️ Template validation warnings:');
            failedChecks.forEach(check => {
                console.warn(`   - Missing: ${check.name}`);
            });
        }
        
        console.log('✅ NFT template generation complete');

        // Return both HTML and metadata (including Mitani FOLD data for SVG visualization)
        return {
            html: html,
            metadata: {
                patternType: nftData.patternType,
                selectedPattern: nftData.selectedPattern,
                mitani: nftData.mitani, // Include Mitani FOLD data
                imageStats: nftData.metadata
            }
        };
        
    } catch (error) {
        console.error('❌ NFT template generation failed:', error);
        throw error;
    }
}

/**
 * Generate a test template with sample data
 * @returns {string} - Test HTML template
 */
async function generateTestTemplate() {
    // Read actual test images and convert to base64
    const testImagePaths = [
        path.join(__dirname, '../public/textures/yatreda-1.png'),
        path.join(__dirname, '../public/textures/thankyoux-theprocess.png'),
        path.join(__dirname, '../public/assets/hyparStrain.png'),
        path.join(__dirname, '../public/assets/foldedCraneSmall.png'),
        path.join(__dirname, '../public/assets/flatcraneSmall.png')
    ];
    
    const images = [];
    for (let i = 0; i < testImagePaths.length; i++) {
        const imagePath = testImagePaths[i];
        if (fs.existsSync(imagePath)) {
            const imageBuffer = fs.readFileSync(imagePath);
            const imageExtension = path.extname(imagePath).substring(1);
            const mimeType = imageExtension === 'png' ? 'image/png' : 'image/jpeg';
            const base64Data = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
            
            images.push({
                name: path.basename(imagePath),
                data: base64Data
            });
        }
    }
    
    console.log(`✅ Test template: loaded ${images.length} real images for testing`);
    
    const testData = {
        walletAddress: 'test-wallet-address',
        patternType: 'Crane',
        seed2: 'test-seed-' + Date.now(),
        images: images
    };

    const result = await generateNFTTemplate(testData);
    return result.html; // Extract just HTML for backward compatibility
}

module.exports = {
    generateModularTemplate,
    generateNFTTemplate,
    generateTestTemplate
};