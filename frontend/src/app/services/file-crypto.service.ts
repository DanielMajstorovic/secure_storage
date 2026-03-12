import { Injectable } from '@angular/core';
import { CryptoService } from './crypto.service';
import { KeyStoreService } from './keystore.service';

export interface EncryptedFile {
  encryptedBlob: Blob;
  encryptedFileKey: string;
  fileKeyIv: string;
  contentIv: string;
  fileKeyCryptoKey: CryptoKey;
}

export interface EncryptedName {
  encryptedName: string;
  nameIv: string;
}

export interface GeneratedFileKey {
  encryptedFileKey: string;
  fileKeyIv: string;
  fileKeyCryptoKey: CryptoKey;
}

@Injectable({ providedIn: 'root' })
export class FileCryptoService {
  constructor(
    private cryptoService: CryptoService,
    private keyStore: KeyStoreService,
  ) {}

  async encryptFile(file: File, masterKey: CryptoKey): Promise<EncryptedFile> {
    const fileKeyRaw = crypto.getRandomValues(new Uint8Array(32));
    const contentIv = crypto.getRandomValues(new Uint8Array(12));

    const fileKeyForEncrypt = await crypto.subtle.importKey(
      'raw',
      fileKeyRaw,
      { name: 'AES-GCM' },
      false,
      ['encrypt'],
    );

    const plaintext = await file.arrayBuffer();
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: contentIv },
      fileKeyForEncrypt,
      plaintext,
    );

    const fileKeyIv = crypto.getRandomValues(new Uint8Array(12));
    const encryptedFileKeyBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: fileKeyIv },
      masterKey,
      fileKeyRaw,
    );

    const fileKeyCryptoKey = await crypto.subtle.importKey(
      'raw',
      fileKeyRaw,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt'],
    );

    return {
      encryptedBlob: new Blob([encrypted]),
      encryptedFileKey: this.cryptoService.arrayBufferToBase64(
        new Uint8Array(encryptedFileKeyBuf),
      ),
      fileKeyIv: this.cryptoService.arrayBufferToBase64(fileKeyIv),
      contentIv: this.cryptoService.arrayBufferToBase64(contentIv),
      fileKeyCryptoKey,
    };
  }

  async decryptFile(
    encryptedData: ArrayBuffer,
    encryptedFileKey: string,
    fileKeyIv: string,
    contentIv: string,
    masterKey: CryptoKey,
  ): Promise<ArrayBuffer> {
    const fileKeyBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(fileKeyIv) as BufferSource },
      masterKey,
      this.cryptoService.base64ToUint8Array(encryptedFileKey) as BufferSource,
    );
    const fileKey = await crypto.subtle.importKey(
      'raw',
      fileKeyBuf,
      { name: 'AES-GCM' },
      false,
      ['decrypt'],
    );
    return crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(contentIv) as BufferSource },
      fileKey,
      encryptedData,
    );
  }

  async decryptFileWithKey(
    encryptedData: ArrayBuffer,
    contentIv: string,
    fileKey: CryptoKey,
  ): Promise<ArrayBuffer> {
    const decryptKey = await crypto.subtle.importKey(
      'raw',
      await crypto.subtle.exportKey('raw', fileKey),
      { name: 'AES-GCM' },
      false,
      ['decrypt'],
    );
    return crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(contentIv) as BufferSource },
      decryptKey,
      encryptedData,
    );
  }

  async decryptFileKey(
    encryptedFileKey: string,
    fileKeyIv: string,
    masterKey: CryptoKey,
  ): Promise<CryptoKey> {
    const fileKeyBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(fileKeyIv) as BufferSource },
      masterKey,
      this.cryptoService.base64ToUint8Array(encryptedFileKey) as BufferSource,
    );
    return crypto.subtle.importKey(
      'raw',
      fileKeyBuf,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt'],
    );
  }

  async generateEncryptedFileKey(
    masterKey: CryptoKey,
  ): Promise<GeneratedFileKey> {
    const fileKeyRaw = crypto.getRandomValues(new Uint8Array(32));
    const fileKeyIv = crypto.getRandomValues(new Uint8Array(12));
    const encryptedFileKeyBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: fileKeyIv },
      masterKey,
      fileKeyRaw,
    );
    const fileKeyCryptoKey = await crypto.subtle.importKey(
      'raw',
      fileKeyRaw,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt'],
    );
    return {
      encryptedFileKey: this.cryptoService.arrayBufferToBase64(
        new Uint8Array(encryptedFileKeyBuf),
      ),
      fileKeyIv: this.cryptoService.arrayBufferToBase64(fileKeyIv),
      fileKeyCryptoKey,
    };
  }

  async encryptFileName(
    name: string,
    fileKey: CryptoKey,
  ): Promise<EncryptedName> {
    const encoder = new TextEncoder();
    const nameIv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nameIv },
      fileKey,
      encoder.encode(name),
    );
    return {
      encryptedName: this.cryptoService.arrayBufferToBase64(
        new Uint8Array(encrypted),
      ),
      nameIv: this.cryptoService.arrayBufferToBase64(nameIv),
    };
  }

  async decryptFileName(
    encryptedName: string,
    nameIv: string,
    fileKey: CryptoKey,
  ): Promise<string> {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(nameIv) as BufferSource },
      fileKey,
      this.cryptoService.base64ToUint8Array(encryptedName) as BufferSource,
    );
    return new TextDecoder().decode(decrypted);
  }

  async generateShareKey(): Promise<CryptoKey> {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, [
      'encrypt',
      'decrypt',
    ]);
  }

  async encryptFileKeyForShare(
    fileKey: CryptoKey,
    shareKey: CryptoKey,
  ): Promise<{ encryptedFileKey: string; fileKeyIv: string }> {
    const fileKeyRaw = await crypto.subtle.exportKey('raw', fileKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      shareKey,
      fileKeyRaw,
    );
    return {
      encryptedFileKey: this.cryptoService.arrayBufferToBase64(
        new Uint8Array(encrypted),
      ),
      fileKeyIv: this.cryptoService.arrayBufferToBase64(iv),
    };
  }

  async decryptFileKeyFromShare(
    encryptedFileKey: string,
    fileKeyIv: string,
    shareKey: CryptoKey,
  ): Promise<CryptoKey> {
    const fileKeyBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.cryptoService.base64ToUint8Array(fileKeyIv) as BufferSource },
      shareKey,
      this.cryptoService.base64ToUint8Array(encryptedFileKey) as BufferSource,
    );
    return crypto.subtle.importKey(
      'raw',
      fileKeyBuf,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt'],
    );
  }

  async exportKeyToBase64url(key: CryptoKey): Promise<string> {
    const raw = await crypto.subtle.exportKey('raw', key);
    return this.arrayBufferToBase64url(new Uint8Array(raw));
  }

  async importKeyFromBase64url(b64url: string): Promise<CryptoKey> {
    const raw = this.base64urlToUint8Array(b64url);
    return crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, true, [
      'encrypt',
      'decrypt',
    ]);
  }

  async deriveSharePasswordKey(
    password: string,
    salt: Uint8Array,
  ): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passwordKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt as BufferSource, iterations: 600_000, hash: 'SHA-256' },
      passwordKey,
      256,
    );
    return crypto.subtle.importKey('raw', bits, { name: 'AES-GCM' }, false, [
      'encrypt',
      'decrypt',
    ]);
  }

  async encryptShareKeyWithPassword(
    shareKey: CryptoKey,
    passwordKey: CryptoKey,
  ): Promise<{ encryptedShareKey: string; shareKeyIv: string }> {
    const shareKeyRaw = await crypto.subtle.exportKey('raw', shareKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      passwordKey,
      shareKeyRaw,
    );
    return {
      encryptedShareKey: this.cryptoService.arrayBufferToBase64(
        new Uint8Array(encrypted),
      ),
      shareKeyIv: this.cryptoService.arrayBufferToBase64(iv),
    };
  }

  async decryptShareKeyWithPassword(
    encryptedShareKey: string,
    shareKeyIv: string,
    passwordKey: CryptoKey,
  ): Promise<CryptoKey> {
    const shareKeyBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: this.cryptoService.base64ToUint8Array(shareKeyIv) as BufferSource,
      },
      passwordKey,
      this.cryptoService.base64ToUint8Array(encryptedShareKey) as BufferSource,
    );
    return crypto.subtle.importKey(
      'raw',
      shareKeyBuf,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt'],
    );
  }

  async hashSharePassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const hash = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(password),
    );
    return this.cryptoService.arrayBufferToBase64(new Uint8Array(hash));
  }

  generatePasswordSalt(): string {
    return this.cryptoService.arrayBufferToBase64(
      crypto.getRandomValues(new Uint8Array(16)),
    );
  }

  tokenize(name: string): string[] {
    const dotIdx = name.lastIndexOf('.');
    const base = dotIdx > 0 ? name.substring(0, dotIdx) : name;
    const tokens = base
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 0);
    return [...new Set(tokens)];
  }

  async computeSearchHMACs(tokens: string[]): Promise<string[]> {
    const searchKey = await this.keyStore.getSearchKey();
    if (!searchKey) throw new Error('Search key not available');
    const encoder = new TextEncoder();
    const hashes: string[] = [];
    for (const token of tokens) {
      const sig = await crypto.subtle.sign(
        'HMAC',
        searchKey,
        encoder.encode(token),
      );
      hashes.push(this.cryptoService.arrayBufferToBase64(new Uint8Array(sig)));
    }
    return hashes;
  }

  async generateSearchTokens(name: string): Promise<string[]> {
    const tokens = this.tokenize(name);
    if (tokens.length === 0) return [];
    return this.computeSearchHMACs(tokens);
  }

  getFileType(extension: string): string {
    const ext = extension.toLowerCase();
    const imageExts = [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'bmp',
      'webp',
      'svg',
      'ico',
      'tiff',
    ];
    const videoExts = ['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm'];
    const audioExts = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'wma', 'm4a'];
    const docExts = [
      'pdf',
      'doc',
      'docx',
      'xls',
      'xlsx',
      'ppt',
      'pptx',
      'txt',
      'rtf',
      'csv',
      'odt',
      'ods',
    ];
    const archiveExts = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2'];

    if (imageExts.includes(ext)) return 'image';
    if (videoExts.includes(ext)) return 'video';
    if (audioExts.includes(ext)) return 'audio';
    if (docExts.includes(ext)) return 'document';
    if (archiveExts.includes(ext)) return 'archive';
    return 'other';
  }

  getExtension(filename: string): string {
    const dotIdx = filename.lastIndexOf('.');
    return dotIdx > 0 ? filename.substring(dotIdx + 1).toLowerCase() : '';
  }

  private arrayBufferToBase64url(buffer: Uint8Array): string {
    const b64 = this.cryptoService.arrayBufferToBase64(buffer);
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private base64urlToUint8Array(b64url: string): Uint8Array {
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return this.cryptoService.base64ToUint8Array(b64);
  }
}
