export interface VaultEntry {
    id: string;

    title: string;
    username: string;
    password: string;

    url ?: string;
    notes ?: string;

    createdAt : number;
    updatedAt: number;
}

export interface Vault {
    version : number;
    entries : VaultEntry[];
}

export type CreateEntryInput = Omit<VaultEntry,"id"| "createdAt" | "updatedAt">;

export function createEntry(
    fields : CreateEntryInput
): VaultEntry {
    const now = Date.now();

    return {
        id : crypto.randomUUID(),
        ...fields,
        createdAt : now,
        updatedAt : now,
    };
}

export function createVault() : Vault {
    return {
        version : 1,
        entries : [],
    }
}