/**
 * Seeded Random Number Generator
 *
 * Provides deterministic pseudo-random number generation using Linear Congruential Generator (LCG).
 * Same seed always produces same sequence of random numbers.
 *
 * Uses ANSI C LCG parameters:
 * - Multiplier (a): 1664525
 * - Increment (c): 1013904223
 * - Modulus (m): 2^32
 *
 * @class SeededRandom
 */
class SeededRandom {
    /**
     * Create a seeded random number generator
     *
     * @param {string|number} seed - Seed value (string will be hashed)
     */
    constructor(seed) {
        if (typeof seed === 'string') {
            this.state = this.hashString(seed);
        } else {
            this.state = seed >>> 0; // Ensure unsigned 32-bit integer
        }

        // Mix the initial state for better randomness
        this.state = this.lcg();
        this.state = this.lcg();
    }

    /**
     * Hash a string to a 32-bit unsigned integer
     * Uses polynomial rolling hash (matches client-side implementation)
     *
     * @param {string} str - String to hash
     * @returns {number} 32-bit unsigned integer hash
     */
    hashString(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash * 31) + char) >>> 0; // >>> 0 ensures unsigned 32-bit
        }
        return hash;
    }

    /**
     * Linear Congruential Generator step
     * Updates internal state and returns new value
     *
     * @returns {number} Next pseudo-random value (32-bit unsigned integer)
     */
    lcg() {
        this.state = (this.state * 1664525 + 1013904223) >>> 0;
        return this.state;
    }

    /**
     * Get next random float in range [0, 1)
     *
     * @returns {number} Random float [0, 1)
     */
    random() {
        return this.lcg() / 4294967296; // 2^32
    }

    /**
     * Get random float in range [min, max)
     *
     * @param {number} min - Minimum value (inclusive)
     * @param {number} max - Maximum value (exclusive)
     * @returns {number} Random float [min, max)
     */
    randomRange(min, max) {
        return min + this.random() * (max - min);
    }

    /**
     * Get random integer in range [min, max]
     *
     * @param {number} min - Minimum value (inclusive)
     * @param {number} max - Maximum value (inclusive)
     * @returns {number} Random integer [min, max]
     */
    randomInt(min, max) {
        return Math.floor(this.randomRange(min, max + 1));
    }

    /**
     * Shuffle an array in place using Fisher-Yates algorithm
     *
     * @param {Array} array - Array to shuffle
     * @returns {Array} Shuffled array (same reference)
     */
    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = this.randomInt(0, i);
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    /**
     * Get random element from array
     *
     * @param {Array} array - Array to choose from
     * @returns {*} Random element
     */
    choice(array) {
        return array[this.randomInt(0, array.length - 1)];
    }

    /**
     * Get random point in 2D space
     *
     * @param {number} minX - Minimum X coordinate
     * @param {number} maxX - Maximum X coordinate
     * @param {number} minY - Minimum Y coordinate
     * @param {number} maxY - Maximum Y coordinate
     * @returns {Array<number>} Random point [x, y]
     */
    randomPoint2D(minX, maxX, minY, maxY) {
        return [
            this.randomRange(minX, maxX),
            this.randomRange(minY, maxY)
        ];
    }
}

module.exports = SeededRandom;
