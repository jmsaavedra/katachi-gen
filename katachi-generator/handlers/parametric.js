// Parametric crane generation handler
const fs = require('fs');
const path = require('path');

/**
 * SVG Pattern manipulation class
 */
class SVGPattern {
    constructor(svgContent) {
        this.svgContent = svgContent;
        this.lines = this.parseLines(svgContent);
        this.viewBox = this.parseViewBox(svgContent);
        this.center = {
            x: 722.73,
            y: 582.27
        };
    }

    parseViewBox(svg) {
        const match = svg.match(/viewBox="([^"]+)"/);
        if (match) {
            const [x, y, width, height] = match[1].split(' ').map(Number);
            return { x, y, width, height };
        }
        return { x: 0, y: 0, width: 1000, height: 1000 };
    }

    parseLines(svg) {
        const lineRegex = /<line[^>]+>/g;
        const lines = [];
        let match;

        while ((match = lineRegex.exec(svg)) !== null) {
            const lineTag = match[0];
            lines.push(this.parseLine(lineTag));
        }

        return lines;
    }

    parseLine(lineTag) {
        const getAttr = (name) => {
            const match = lineTag.match(new RegExp(`${name}="([^"]+)"`));
            return match ? match[1] : null;
        };

        return {
            x1: parseFloat(getAttr('x1')),
            y1: parseFloat(getAttr('y1')),
            x2: parseFloat(getAttr('x2')),
            y2: parseFloat(getAttr('y2')),
            stroke: getAttr('stroke'),
            opacity: parseFloat(getAttr('opacity')),
            strokeWidth: getAttr('stroke-width'),
            original: lineTag
        };
    }

    // Region identification based on position
    identifyRegion(line) {
        const midX = (line.x1 + line.x2) / 2;
        const midY = (line.y1 + line.y2) / 2;

        // Right wing region
        if (midX > 800 && midY > 400 && midY < 700) {
            return 'rightWing';
        }
        // Left wing region
        if (midX < 600 && midY > 400 && midY < 700) {
            return 'leftWing';
        }
        // Head/neck region (top)
        if (midY < 400) {
            return 'neck';
        }
        // Tail region (bottom)
        if (midY > 750) {
            return 'tail';
        }
        // Body/center
        return 'body';
    }

    // Scale a specific region
    scaleRegion(regionName, scaleFactor) {
        let count = 0;
        this.lines.forEach(line => {
            if (this.identifyRegion(line) === regionName) {
                // Scale endpoints away from center
                line.x1 = this.center.x + (line.x1 - this.center.x) * scaleFactor;
                line.y1 = this.center.y + (line.y1 - this.center.y) * scaleFactor;
                line.x2 = this.center.x + (line.x2 - this.center.x) * scaleFactor;
                line.y2 = this.center.y + (line.y2 - this.center.y) * scaleFactor;
                count++;
            }
        });
        console.log(`  Scaled ${count} lines in ${regionName} by ${scaleFactor.toFixed(2)}x`);
    }

    // Rotate a specific region
    rotateRegion(regionName, angleDegrees) {
        const rad = angleDegrees * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        let count = 0;

        this.lines.forEach(line => {
            if (this.identifyRegion(line) === regionName) {
                // Rotate around center
                const x1 = line.x1 - this.center.x;
                const y1 = line.y1 - this.center.y;
                const x2 = line.x2 - this.center.x;
                const y2 = line.y2 - this.center.y;

                line.x1 = this.center.x + (x1 * cos - y1 * sin);
                line.y1 = this.center.y + (x1 * sin + y1 * cos);
                line.x2 = this.center.x + (x2 * cos - y2 * sin);
                line.y2 = this.center.y + (x2 * sin + y2 * cos);
                count++;
            }
        });
        console.log(`  Rotated ${count} lines in ${regionName} by ${angleDegrees.toFixed(1)}°`);
    }

    // Add detail lines based on complexity (flap count)
    addDetailLines(flapCount) {
        if (flapCount <= 2) return;

        const detailLines = [];
        const detailCount = flapCount - 2;

        console.log(`  Adding ${detailCount * 2} detail lines for ${flapCount} flaps`);

        // Add wing detail lines (feathers)
        for (let i = 0; i < detailCount; i++) {
            const offset = (i + 1) * 40;
            const spread = (i + 1) * 15;

            // Right wing detail (mountain folds - red)
            detailLines.push({
                x1: this.center.x + 80,
                y1: this.center.y - 10,
                x2: this.center.x + 150 + offset,
                y2: this.center.y - 60 - spread,
                stroke: '#f00',
                opacity: 0.5,
                strokeWidth: '1.962196756998698'
            });

            // Left wing detail (valley folds - blue)
            detailLines.push({
                x1: this.center.x - 80,
                y1: this.center.y - 10,
                x2: this.center.x - 150 - offset,
                y2: this.center.y - 60 - spread,
                stroke: '#00f',
                opacity: 0.5,
                strokeWidth: '1.962196756998698'
            });
        }

        this.lines.push(...detailLines);
    }

    // Generate SVG output
    toSVG() {
        const linesSVG = this.lines.map(line => {
            return `<line stroke="${line.stroke}" opacity="${line.opacity}" x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke-width="${line.strokeWidth}"/>`;
        }).join('\n');

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${this.viewBox.x} ${this.viewBox.y} ${this.viewBox.width} ${this.viewBox.height}">\n${linesSVG}\n</svg>`;
    }
}

/**
 * Seeded random number generator (same as used in origami.ejs)
 */
function createRNG(seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash * 31) + seed.charCodeAt(i)) >>> 0;
    }
    let state = hash;

    return function() {
        state = (state * 1664525 + 1013904223) >>> 0;
        return (state >>> 0) / 4294967296;
    };
}

/**
 * Calculate complexity from stack rank and NFT count
 */
function calculateComplexity(stackRank, nftCount) {
    // Map stack rank: 5000 (worst) -> 1 (best) to 0-5 complexity points
    const rankPoints = Math.max(0, Math.min(5, (5000 - stackRank) / 1000));

    // Map NFT count: 0 -> 500+ to 0-5 complexity points
    const nftPoints = Math.max(0, Math.min(5, nftCount / 100));

    // Total complexity: 0-10
    return rankPoints + nftPoints;
}

/**
 * Generate parameters based on user data
 */
function generateParameters(walletAddress, stackRank, nftCount) {
    const rng = createRNG(walletAddress);
    const complexity = calculateComplexity(stackRank, nftCount);

    return {
        flapCount: Math.floor(2 + complexity * 0.3),

        scaleFactors: {
            rightWing: 1.0 + (rng() * 0.4 - 0.2),
            leftWing: 1.0 + (rng() * 0.4 - 0.2),
            neck: 1.0 + (rng() * 0.6 - 0.3),
            tail: 1.0 + (rng() * 0.8 - 0.4),
        },

        angles: {
            rightWing: (rng() * 30 - 15) * (complexity / 10),
            leftWing: (rng() * 30 - 15) * (complexity / 10),
            neck: (rng() * 40 - 20) * (complexity / 10),
            tail: (rng() * 50 - 25) * (complexity / 10)
        },

        complexity: complexity
    };
}

/**
 * Generate parametric crane variation
 */
function generateParametricCrane(baseSVG, params) {
    console.log(`\n📐 Generating parametric crane variation`);
    console.log(`  Complexity: ${params.complexity.toFixed(1)}/10`);
    console.log(`  Flap count: ${params.flapCount}`);

    const pattern = new SVGPattern(baseSVG);

    // Apply scale factors
    if (params.scaleFactors) {
        Object.entries(params.scaleFactors).forEach(([region, scale]) => {
            if (Math.abs(scale - 1.0) > 0.01) { // Only apply if significant change
                pattern.scaleRegion(region, scale);
            }
        });
    }

    // Apply angle rotations
    if (params.angles) {
        Object.entries(params.angles).forEach(([region, angle]) => {
            if (Math.abs(angle) > 1.0) { // Only apply if significant change
                pattern.rotateRegion(region, angle);
            }
        });
    }

    // Add detail based on flap count
    if (params.flapCount > 2) {
        pattern.addDetailLines(params.flapCount);
    }

    console.log(`✅ Parametric crane generated`);
    return pattern.toSVG();
}

/**
 * Handle parametric crane generation request
 */
async function handleParametricCrane(req, res, query) {
    try {
        console.log('\n🎨 Parametric Crane Generation Request');

        // Extract parameters
        const walletAddress = query.wallet || '0x0000000000000000000000000000000000000000';
        const stackRank = parseInt(query.rank) || 2500;
        const nftCount = parseInt(query.nfts) || 50;

        console.log(`  Wallet: ${walletAddress.slice(0, 10)}...`);
        console.log(`  Stack Rank: ${stackRank}`);
        console.log(`  NFT Count: ${nftCount}`);

        // Load base crane SVG
        const baseSVGPath = path.join(__dirname, '..', 'public', 'svgs', 'traditionalCrane.svg');

        if (!fs.existsSync(baseSVGPath)) {
            throw new Error(`Base crane SVG not found at: ${baseSVGPath}`);
        }

        const baseSVG = fs.readFileSync(baseSVGPath, 'utf8');

        // Generate parameters
        const params = generateParameters(walletAddress, stackRank, nftCount);

        // Generate modified SVG
        const modifiedSVG = generateParametricCrane(baseSVG, params);

        // Return SVG
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
        res.writeHead(200);
        res.end(modifiedSVG);

    } catch (error) {
        console.error('❌ Error generating parametric crane:', error);
        res.setHeader('Content-Type', 'application/json');
        res.writeHead(500);
        res.end(JSON.stringify({
            success: false,
            error: error.message
        }));
    }
}

module.exports = {
    handleParametricCrane,
    generateParametricCrane,
    generateParameters,
    calculateComplexity,
    createRNG,
    SVGPattern
};
