const crypto = require("crypto");

const TIME_STEP_SECONDS = 30;
const CODE_DIGITS = 6;

function decodeBase32(value) {
  const normalized = value.replace(/=+$/g, "").toUpperCase();
  let bits = "";

  for (const character of normalized) {
    const index = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(character);

    if (index === -1) {
      throw new Error("Invalid base32 secret");
    }

    bits += index.toString(2).padStart(5, "0");
  }

  const bytes = [];

  for (let offset = 0; offset + 8 <= bits.length; offset += 8) {
    bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2));
  }

  return Buffer.from(bytes);
}

function generateTotp(secret, timestamp = Date.now()) {
  const counter = Math.floor(timestamp / 1000 / TIME_STEP_SECONDS);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(counter));
  const digest = crypto.createHmac("sha1", decodeBase32(secret)).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binaryCode = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binaryCode % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0");
}

function verifyTotp(code, secret, timestamp = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code) || typeof secret !== "string") {
    return false;
  }

  for (const stepOffset of [-1, 0, 1]) {
    const expectedBuffer = Buffer.from(
      generateTotp(secret, timestamp + stepOffset * TIME_STEP_SECONDS * 1000)
    );
    const codeBuffer = Buffer.from(code);

    if (crypto.timingSafeEqual(expectedBuffer, codeBuffer)) {
      return true;
    }
  }

  return false;
}

module.exports = { generateTotp, verifyTotp };
