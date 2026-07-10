import { Vault,VaultEntry,createVault,createEntry,CreateEntryInput } from "./vaultModel";
import { deriveKey,generateSalt } from "../crypto/keyDerivation";
import { encrypt , decrypt } from "../crypto/encryption";

export class VaultManager {
    private vault : Vault | null = null;
    private key : Uint8Array | null = null;
    private salt : Uint8Array | null = null;


    async initializeNew(masterPassword: string): Promise<void> {
    const salt = await generateSalt();         // from keyDerivation.ts
    const key = await deriveKey(masterPassword, salt);
    this.vault = createVault();                // fresh empty vault
    this.key = key;
    this.salt = salt;
}

   private requireUnlocked() : void {
    if(!this.vault || !this.key || !this.salt ){
        throw new Error("Vault is locked.");
    }
   }

   lock() : void {
    this.vault = null;
    this.key = null;
    this.salt = null;
   }

   isUnlocked() : boolean {
    return (
       this.vault !== null &&
       this.key !== null &&
       this.salt !== null
    );
   }

   getEntries() : VaultEntry[] {
    this.requireUnlocked();
    return [...this.vault!.entries];
   }

   addEntry( fields : CreateEntryInput) : VaultEntry {
    this.requireUnlocked();
    const entry = createEntry(fields);
    this.vault!.entries.push(entry);
    return entry;
   }
   
 updateEntry(id: string, changes: Partial<VaultEntry>): VaultEntry {
    this.requireUnlocked();
    const entry = this.vault!.entries.find(e => e.id === id);
    if (!entry) throw new Error("Entry not found.");

    // ✅ prevent overwriting immutable fields
    const { id: _, createdAt: __, ...safeChanges } = changes;
    Object.assign(entry, safeChanges);
    entry.updatedAt = Date.now();
    return entry;
}

deleteEntry(id: string): void {

    this.requireUnlocked();

    const originalLength = this.vault!.entries.length;

    this.vault!.entries =

        this.vault!.entries.filter(

            entry => entry.id !== id

        );

    if (

        this.vault!.entries.length === originalLength

    ) {

        throw new Error("Entry not found.");

    }

}

async unlock(

    masterPassword: string,

    salt: Uint8Array,

    ciphertext: Uint8Array,

    nonce: Uint8Array

): Promise<void> {

    const key = await deriveKey(

        masterPassword,

        salt

    );

    const json = await decrypt(

        ciphertext,

        nonce,

        key

    );

    this.vault = JSON.parse(json);

    this.key = key;

    this.salt = salt;

}

async serialize() {

    this.requireUnlocked();

    const json = JSON.stringify(

        this.vault

    );

    const {

        nonce,

        ciphertext

    } = await encrypt(

        json,

        this.key!

    );

    return {

        salt: this.salt!,

        nonce,

        ciphertext

    };

}
}