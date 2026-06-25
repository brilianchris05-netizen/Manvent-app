const crypto = require('crypto');

// Production note: store/rotate conversation keys via a real KMS (AWS KMS,
// GCP KMS, etc.) rather than the app database. This module is the
// encrypt/decrypt primitive only.

const generateConversationKey = () => crypto.randomBytes(32).toString('base64');

const encryptMessage = (plaintext, key) => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'base64'), iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();
  return { encrypted, iv: iv.toString('base64'), authTag: authTag.toString('base64') };
};

const decryptMessage = (encryptedData, key) => {
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'base64'), Buffer.from(encryptedData.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'base64'));
  let decrypted = decipher.update(encryptedData.encrypted, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

module.exports = { generateConversationKey, encryptMessage, decryptMessage };
