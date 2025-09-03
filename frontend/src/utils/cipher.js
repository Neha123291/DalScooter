// Caesar cipher utility functions for authentication

/**
 * Available cipher challenges with different shift values and words
 * Each challenge contains the encrypted text, shift value, and expected answer
 */
const CIPHER_CHALLENGES = [
  {
    id: 1,
    encrypted: 'ZHOFRPH',
    shift: 3,
    answer: 'WELCOME',
    hint: 'Shift each letter 3 positions backward in the alphabet'
  },
  {
    id: 2,
    encrypted: 'QJQQW',
    shift: 2,
    answer: 'HELLO',
    hint: 'Shift each letter 2 positions backward in the alphabet'
  },
  {
    id: 3,
    encrypted: 'HQMRA',
    shift: 4,
    answer: 'DEBUG',
    hint: 'Shift each letter 4 positions backward in the alphabet'
  },
  {
    id: 4,
    encrypted: 'NKRRU',
    shift: 6,
    answer: 'HELLO',
    hint: 'Shift each letter 6 positions backward in the alphabet'
  },
  {
    id: 5,
    encrypted: 'WKLV',
    shift: 3,
    answer: 'THIS',
    hint: 'Shift each letter 3 positions backward in the alphabet'
  },
  {
    id: 6,
    encrypted: 'VHFXUH',
    shift: 3,
    answer: 'SECURE',
    hint: 'Shift each letter 3 positions backward in the alphabet'
  },
  {
    id: 7,
    encrypted: 'DFFHVV',
    shift: 3,
    answer: 'ACCESS',
    hint: 'Shift each letter 3 positions backward in the alphabet'
  },
  {
    id: 8,
    encrypted: 'ORYHU',
    shift: 3,
    answer: 'LOGIN',
    hint: 'Shift each letter 3 positions backward in the alphabet'
  }
];

/**
 * Gets a random cipher challenge from the available challenges
 * @returns {Object} Random cipher challenge object
 */
export function getRandomCipherChallenge() {
  const randomIndex = Math.floor(Math.random() * CIPHER_CHALLENGES.length);
  return CIPHER_CHALLENGES[randomIndex];
}

/**
 * Decodes a Caesar cipher by shifting characters backward by the given shift
 * @param {string} text - The encrypted text to decode
 * @param {number} shift - Number of positions to shift backward
 * @returns {string} The decoded message
 */
export function decodeCaesarCipher(text, shift = 3) {
  return text
    .toUpperCase()
    .split('')
    .map((char) => {
      if (char >= 'A' && char <= 'Z') {
        const code = char.charCodeAt(0) - shift;
        return String.fromCharCode(code < 65 ? code + 26 : code);
      }
      return char;
    })
    .join('');
}

/**
 * Encodes text using Caesar cipher by shifting characters forward
 * @param {string} text - The text to encode
 * @param {number} shift - Number of positions to shift forward
 * @returns {string} The encoded message
 */
export function encodeCaesarCipher(text, shift = 3) {
  return text
    .toUpperCase()
    .split('')
    .map((char) => {
      if (char >= 'A' && char <= 'Z') {
        const code = char.charCodeAt(0) + shift;
        return String.fromCharCode(code > 90 ? code - 26 : code);
      }
      return char;
    })
    .join('');
}

/**
 * Validates if the provided answer matches the expected decoded text
 * @param {string} userAnswer - User's decoded answer
 * @param {string} expectedAnswer - Expected correct answer
 * @returns {boolean} True if answers match (case-insensitive)
 */
export function validateCipherAnswer(userAnswer, expectedAnswer) {
  return userAnswer.toUpperCase().trim() === expectedAnswer.toUpperCase().trim();
}

/**
 * Gets cipher challenge by ID
 * @param {number} challengeId - ID of the challenge to retrieve
 * @returns {Object|null} Cipher challenge object or null if not found
 */
export function getCipherChallengeById(challengeId) {
  return CIPHER_CHALLENGES.find(challenge => challenge.id === challengeId) || null;
}
