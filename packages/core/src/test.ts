import { generateSalt , deriveKey} from "./crypto/keyDerivation.ts";
import { encrypt,decrypt } from "./crypto/encryption.ts";
async function main(){
   const masterPassword = "correct horse staple";
   
  const salt = await generateSalt();

  const key  = await deriveKey(masterPassword,salt);

  const message = "hello vaulter";
  const encrypted = await encrypt(
    message,
    key
  );

  console.log("Ciphertext:");
  console.log(encrypted.ciphertext);

  const decrypted = await decrypt(
    encrypted.ciphertext,
    encrypted.nonce,
    key
  );

  console.log("Decrypted:");
  console.log(decrypted);
  
  
  
  

}
main();