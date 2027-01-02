const { createHash, randomBytes } = require('node:crypto');
const proofs = new Map();
const maxProofs = 10000;
const lifetime = 10 * 60 * 1000;
const digest = token => createHash('sha256').update(token).digest('hex');

exports.issue = regId => {
  const now = Date.now();
  for (const [key, proof] of proofs) {
    if (proof.expires <= now || proof.regId === regId) proofs.delete(key);
  }
  if (proofs.size >= maxProofs) throw new Error('Recovery temporarily unavailable');
  const token = randomBytes(32).toString('hex');
  proofs.set(digest(token), { regId, expires: now + lifetime });
  return token;
};

exports.consume = token => {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
  const key = digest(token);
  const proof = proofs.get(key);
  proofs.delete(key);
  return proof && proof.expires > Date.now() ? proof.regId : null;
};
