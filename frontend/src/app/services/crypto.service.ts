import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CryptoService {
  generateSalt(): Uint8Array {
    return crypto.getRandomValues(new Uint8Array(16));
  }

  generateMasterKey(): Uint8Array {
    return crypto.getRandomValues(new Uint8Array(32));
  }

  async deriveKeys(
    password: string,
    salt: Uint8Array,
  ): Promise<{ dek: CryptoKey; dakBytes: Uint8Array }> {
    const encoder = new TextEncoder();
    const passwordKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );

    const derivedBits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt as BufferSource, iterations: 600_000, hash: 'SHA-512' },
      passwordKey,
      512,
    );

    const derivedArray = new Uint8Array(derivedBits);
    const dekRaw = derivedArray.slice(0, 32);
    const dakBytes = derivedArray.slice(32, 64);

    const dek = await crypto.subtle.importKey(
      'raw',
      dekRaw,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt'],
    );

    return { dek, dakBytes };
  }

  async encryptMasterKey(
    masterKey: Uint8Array,
    dek: CryptoKey,
  ): Promise<{ ciphertext: Uint8Array; iv: Uint8Array }> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      dek,
      masterKey as BufferSource,
    );

    return { ciphertext: new Uint8Array(encrypted), iv };
  }

  async decryptMasterKey(
    ciphertext: Uint8Array,
    iv: Uint8Array,
    dek: CryptoKey,
  ): Promise<Uint8Array> {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      dek,
      ciphertext as BufferSource,
    );
    return new Uint8Array(decrypted);
  }

  async hashDAK(dakBytes: Uint8Array): Promise<Uint8Array> {
    const hash = await crypto.subtle.digest('SHA-256', dakBytes as BufferSource);
    return new Uint8Array(hash);
  }

  async deriveSearchKey(masterKeyBytes: Uint8Array): Promise<CryptoKey> {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      masterKeyBytes as BufferSource,
      'HKDF',
      false,
      ['deriveBits'],
    );

    const info = new TextEncoder().encode('secure-storage-search-key');
    const searchKeyBits = await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info },
      baseKey,
      256,
    );

    return crypto.subtle.importKey(
      'raw',
      searchKeyBits,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
  }

  arrayBufferToBase64(buffer: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < buffer.length; i++) {
      binary += String.fromCharCode(buffer[i]);
    }
    return btoa(binary);
  }

  base64ToUint8Array(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
}
