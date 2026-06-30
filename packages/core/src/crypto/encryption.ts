import { initializedCrypto } from ".";

export async function encrypt (
    plaintext:string,
    key: Uint8Array
){
    const sodium = await initializedCrypto();

    //Generate a unique nonce for this ecryption
    const nonce = sodium.randombytes_buf(
        sodium.crypto_secretbox_NONCEBYTES
    );

    //Encrypt the plaintext
    const ciphertext = sodium.crypto_secretbox_easy(
        plaintext,
        nonce,
        key
    );

    return {
        nonce,
        ciphertext
    };
}

export async function decrypt(
    ciphertext: Uint8Array,
    nonce: Uint8Array,
    key: Uint8Array
){
    const sodium = await initializedCrypto();

    const plaintextBytes = sodium.crypto_secretbox_open_easy(
        ciphertext,
        nonce,
        key
    );
    return sodium.to_string(plaintextBytes);
}