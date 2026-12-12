// Generates an opaque pass code like "DCP-7KQ4-M9XH".
// - crypto.randomInt is cryptographically secure and has no modulo bias.
// - The alphabet drops look-alike characters (0/O, 1/I/L) so codes are easy to read aloud and type.
// - 8 characters from 31 symbols ≈ 40 bits of randomness; unrelated to the database _id.
const crypto = require('crypto');

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const PREFIX = 'DCP';

function randomBlock(length) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return out;
}

function generatePassCode() {
  return `${PREFIX}-${randomBlock(4)}-${randomBlock(4)}`;
}

module.exports = { generatePassCode, ALPHABET };
