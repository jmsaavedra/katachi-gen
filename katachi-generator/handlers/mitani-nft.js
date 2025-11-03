// Generate complete NFT HTML for Mitani patterns using the template system
const { generateNFTTemplate } = require('../utils/templateGenerator');

/**
 * Generate NFT HTML for Mitani pattern using the standard template system
 * @param {Object} foldData - FOLD format pattern data
 * @param {string} userName - User name for metadata
 * @returns {Promise<string>} HTML content
 */
async function generateMitaniNFT(foldData, userName = 'User') {
    // Create NFT data object that matches the expected format
    const nftData = {
        // Pattern info
        patternType: 'MitaniGenerated',
        origamiPattern: {
            name: `Mitani Pattern - ${userName}`,
            patternType: 'MitaniGenerated',
            complexity: 'dynamic',
            description: 'Algorithmically generated origami pattern using Mitani\'s flat-foldable algorithm'
        },

        // FOLD data
        fold: foldData,

        // Metadata
        name: `Mitani Pattern - ${userName}`,
        description: `Algorithmically generated flat-foldable origami pattern with ${foldData.vertices_coords.length} vertices`,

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
        timestamp: Date.now(),

        // CRITICAL: Provide a tiny dummy image to trigger template completion logic
        // The template requires at least one image to complete the loading sequence
        // which sets isNFTProcessing = false and shows the origami
        images: [{
            name: 'Completion Trigger',
            data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', // 1x1 white pixel
            url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
            textureScale: 1.0
        }]
    };

    // Generate using the standard template system
    const html = await generateNFTTemplate(nftData);

    return html;
}

/**
 * Handle request to generate Mitani NFT HTML
 */
async function handleMitaniNFT(req, res, query) {
    try {
        let foldData;
        let userName = 'User';

        // Check if data was pre-parsed (from POST handler)
        if (query && query.data) {
            // POST request with pre-parsed JSON body
            foldData = query.data.fold;
            userName = query.data.user || userName;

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
        } else {
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Invalid request format' }));
            return;
        }

        // Generate using template system
        const html = await generateMitaniNFT(foldData, userName);

        res.setHeader('Content-Type', 'text/html');
        res.writeHead(200);
        res.end(html);

    } catch (error) {
        console.error('❌ Error generating Mitani NFT HTML:', error);
        res.writeHead(500);
        res.end(JSON.stringify({
            success: false,
            error: error.message
        }));
    }
}

module.exports = {
    generateMitaniNFT,
    handleMitaniNFT
};
