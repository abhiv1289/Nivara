import { initializedCrypto } from ".";


export async function deriveKey(
    masterPassword: string,
    salt: Uint8Array
) {
    const sodium = await initializedCrypto();
    
    const key = sodium.crypto_pwhash(
        sodium.crypto_secretbox_KEYBYTES,
        masterPassword,
        salt,
        sodium.crypto_pwhash_OPSLIMIT_MODERATE,
        sodium.crypto_pwhash_MEMLIMIT_MODERATE,
        sodium.crypto_pwhash_ALG_ARGON2ID13
    );

    return key;
    
}

export async function generateSalt() {
    const sodium = await initializedCrypto();
    
    const salt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
    
    return salt;
    
}