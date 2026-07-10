import { describe, it, expect, beforeEach } from "vitest";
import { VaultManager } from "./vault/vaultManager";

const MASTER_PASSWORD = "correct horse staple battery";
const WRONG_PASSWORD = "this-is-wrong";

// ─── helpers ────────────────────────────────────────────────────────────────

async function freshUnlockedVault(): Promise<VaultManager> {
    const vm = new VaultManager();
    await vm.initializeNew(MASTER_PASSWORD);
    return vm;
}

// ─── tests ──────────────────────────────────────────────────────────────────

describe("VaultManager — initialization", () => {
    it("starts locked", () => {
        const vm = new VaultManager();
        expect(vm.isUnlocked()).toBe(false);
    });

    it("is unlocked after initializeNew()", async () => {
        const vm = await freshUnlockedVault();
        expect(vm.isUnlocked()).toBe(true);
    });

    it("starts with zero entries", async () => {
        const vm = await freshUnlockedVault();
        expect(vm.getEntries()).toHaveLength(0);
    });

    it("is locked after lock()", async () => {
        const vm = await freshUnlockedVault();
        vm.lock();
        expect(vm.isUnlocked()).toBe(false);
    });
});

// ────────────────────────────────────────────────────────────────────────────

describe("VaultManager — guard (locked state)", () => {
    it("getEntries() throws when locked", () => {
        const vm = new VaultManager();
        expect(() => vm.getEntries()).toThrow("Vault is locked.");
    });

    it("addEntry() throws when locked", () => {
        const vm = new VaultManager();
        expect(() =>
            vm.addEntry({ title: "Test", username: "u", password: "p" })
        ).toThrow("Vault is locked.");
    });

    it("serialize() throws when locked", async () => {
        const vm = new VaultManager();
        await expect(vm.serialize()).rejects.toThrow("Vault is locked.");
    });
});

// ────────────────────────────────────────────────────────────────────────────

describe("VaultManager — addEntry", () => {
    it("adds an entry and returns it", async () => {
        const vm = await freshUnlockedVault();
        const entry = vm.addEntry({
            title: "GitHub",
            username: "alice",
            password: "super-secret",
            url: "https://github.com",
        });

        expect(entry.id).toBeDefined();
        expect(entry.title).toBe("GitHub");
        expect(entry.username).toBe("alice");
        expect(entry.createdAt).toBeLessThanOrEqual(Date.now());
        expect(entry.updatedAt).toBe(entry.createdAt);
    });

    it("assigns unique ids to each entry", async () => {
        const vm = await freshUnlockedVault();
        const a = vm.addEntry({ title: "A", username: "u", password: "p" });
        const b = vm.addEntry({ title: "B", username: "u", password: "p" });
        expect(a.id).not.toBe(b.id);
    });

    it("getEntries() reflects added entries", async () => {
        const vm = await freshUnlockedVault();
        vm.addEntry({ title: "Gmail", username: "alice@gmail.com", password: "pw1" });
        vm.addEntry({ title: "Notion", username: "alice", password: "pw2" });
        expect(vm.getEntries()).toHaveLength(2);
    });

    it("getEntries() returns a copy (mutation does not affect vault)", async () => {
        const vm = await freshUnlockedVault();
        vm.addEntry({ title: "GitHub", username: "alice", password: "p" });
        const entries = vm.getEntries();
        entries.pop(); // mutate the returned copy
        expect(vm.getEntries()).toHaveLength(1); // vault unchanged
    });
});

// ────────────────────────────────────────────────────────────────────────────

describe("VaultManager — updateEntry", () => {
    it("updates allowed fields", async () => {
        const vm = await freshUnlockedVault();
        const entry = vm.addEntry({ title: "Old title", username: "u", password: "p" });
        const updated = vm.updateEntry(entry.id, { title: "New title" });
        expect(updated.title).toBe("New title");
    });

    it("refreshes updatedAt but not createdAt", async () => {
        const vm = await freshUnlockedVault();
        const entry = vm.addEntry({ title: "Test", username: "u", password: "p" });
        const originalCreatedAt = entry.createdAt;

        // small delay so updatedAt is definitely different
        await new Promise((r) => setTimeout(r, 5));
        const updated = vm.updateEntry(entry.id, { title: "Updated" });

        expect(updated.createdAt).toBe(originalCreatedAt);
        expect(updated.updatedAt).toBeGreaterThan(originalCreatedAt);
    });

    it("does not allow overwriting id", async () => {
        const vm = await freshUnlockedVault();
        const entry = vm.addEntry({ title: "Test", username: "u", password: "p" });
        const originalId = entry.id;
        vm.updateEntry(entry.id, { id: "hacked-id" } as any);
        expect(vm.getEntries()[0].id).toBe(originalId);
    });

    it("throws when entry not found", async () => {
        const vm = await freshUnlockedVault();
        expect(() => vm.updateEntry("non-existent-id", { title: "X" })).toThrow(
            "Entry not found."
        );
    });
});

// ────────────────────────────────────────────────────────────────────────────

describe("VaultManager — deleteEntry", () => {
    it("removes the entry", async () => {
        const vm = await freshUnlockedVault();
        const entry = vm.addEntry({ title: "ToDelete", username: "u", password: "p" });
        vm.deleteEntry(entry.id);
        expect(vm.getEntries()).toHaveLength(0);
    });

    it("only removes the targeted entry", async () => {
        const vm = await freshUnlockedVault();
        const a = vm.addEntry({ title: "Keep", username: "u", password: "p" });
        const b = vm.addEntry({ title: "Delete", username: "u", password: "p" });
        vm.deleteEntry(b.id);
        const remaining = vm.getEntries();
        expect(remaining).toHaveLength(1);
        expect(remaining[0].id).toBe(a.id);
    });

    it("throws when entry not found", async () => {
        const vm = await freshUnlockedVault();
        expect(() => vm.deleteEntry("non-existent-id")).toThrow("Entry not found.");
    });
});

// ────────────────────────────────────────────────────────────────────────────

describe("VaultManager — serialize + unlock (full round-trip)", () => {
    it("decrypts back to the same entries", async () => {
        // 1. create vault and add entries
        const vm1 = await freshUnlockedVault();
        vm1.addEntry({ title: "GitHub",  username: "alice",       password: "gh-secret",  url: "https://github.com" });
        vm1.addEntry({ title: "Gmail",   username: "alice@g.com", password: "gm-secret"  });
        vm1.addEntry({ title: "Notion",  username: "alice",       password: "nt-secret",  notes: "work account" });

        // 2. serialize (encrypt) the vault
        const { salt, ciphertext, nonce } = await vm1.serialize();

        // 3. unlock a brand new instance with the serialized data
        const vm2 = new VaultManager();
        await vm2.unlock(MASTER_PASSWORD, salt, ciphertext, nonce);

        // 4. entries should match exactly
        const original = vm1.getEntries();
        const restored = vm2.getEntries();

        expect(restored).toHaveLength(original.length);

        for (let i = 0; i < original.length; i++) {
            expect(restored[i].id).toBe(original[i].id);
            expect(restored[i].title).toBe(original[i].title);
            expect(restored[i].username).toBe(original[i].username);
            expect(restored[i].password).toBe(original[i].password);
            expect(restored[i].url).toBe(original[i].url);
            expect(restored[i].notes).toBe(original[i].notes);
            expect(restored[i].createdAt).toBe(original[i].createdAt);
        }
    });

    it("fails to unlock with the wrong master password", async () => {
        const vm1 = await freshUnlockedVault();
        vm1.addEntry({ title: "Test", username: "u", password: "p" });
        const { salt, ciphertext, nonce } = await vm1.serialize();

        const vm2 = new VaultManager();
        await expect(
            vm2.unlock(WRONG_PASSWORD, salt, ciphertext, nonce)
        ).rejects.toThrow(); // sodium throws on bad decrypt
    });

    it("serialize → lock → unlock works", async () => {
        const vm = await freshUnlockedVault();
        vm.addEntry({ title: "Test", username: "u", password: "p" });
        const { salt, ciphertext, nonce } = await vm.serialize();

        vm.lock();
        expect(vm.isUnlocked()).toBe(false);

        await vm.unlock(MASTER_PASSWORD, salt, ciphertext, nonce);
        expect(vm.isUnlocked()).toBe(true);
        expect(vm.getEntries()).toHaveLength(1);
    });
});