import crypto from "crypto";
import jwt from "jsonwebtoken";

const createSignature = (data, kunci) => {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(kunci), iv);
    let encryptedData = cipher.update(JSON.stringify(data), 'utf-8', 'hex');
    encryptedData += cipher.final('hex');
    return {
        iv: iv.toString('hex'),
        encryptedData: encryptedData
    };
};

const createSignatureString = (text, key) => {
    key = crypto.createHash('sha1').update(key).digest('hex').substring(0, 16);
    const cipher = crypto.createCipheriv('aes-128-ecb', Buffer.from(key), null);
    let encryptedText = cipher.update(text, 'utf-8', 'base64');
    encryptedText += cipher.final('base64');
    return encryptedText;
};

const releaseSignatureString = (encryptedText, key) => {
    key = crypto.createHash('sha1').update(key).digest('hex').substring(0, 16);
    const decipher = crypto.createDecipheriv('aes-128-ecb', Buffer.from(key), null);
    let decryptedText = decipher.update(encryptedText, 'base64', 'utf-8');
    decryptedText += decipher.final('utf-8');
    return decryptedText;
};

const releaseSignature = (encryptedData, key, iv) => {
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key), Buffer.from(iv, 'hex'));
    let decryptedData = decipher.update(encryptedData, 'hex', 'utf-8');
    decryptedData += decipher.final('utf-8');
    return JSON.parse(decryptedData);
}

export { createSignature, releaseSignature, createSignatureString, releaseSignatureString };