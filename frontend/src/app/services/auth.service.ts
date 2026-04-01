import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { CryptoService } from './crypto.service';
import { KeyStoreService, StoredAuthData } from './keystore.service';

interface PreloginResponse {
  salt: string;
}
interface LoginResponse {
  encryptedMasterKey: string;
  iv: string;
  salt: string;
}
interface UserResponse {
  id: string;
  email: string;
}
interface RecoveryDataResponse {
  recoveryEncryptedMasterKey: string;
  recoveryIv: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = '/api/auth';
  private masterKey: CryptoKey | null = null;
  private currentEmail: string | null = null;
  authenticated$ = new BehaviorSubject<boolean>(false);
  private sessionChecked = false;

  constructor(
    private http: HttpClient,
    private cryptoService: CryptoService,
    private keyStore: KeyStoreService,
  ) {}

  async initSession(): Promise<void> {
    try {
      const user = await firstValueFrom(
        this.http.get<UserResponse>(`${this.apiUrl}/me`),
      );
      this.currentEmail = user.email;
      this.masterKey = await this.keyStore.getMasterKey();
      this.sessionChecked = true;
      this.authenticated$.next(true);
    } catch {
      this.masterKey = null;
      this.currentEmail = null;
      this.sessionChecked = true;
      this.authenticated$.next(false);
    }
  }

  isSessionChecked(): boolean {
    return this.sessionChecked;
  }

  async register(email: string, password: string): Promise<{ email: string }> {
    const salt = this.cryptoService.generateSalt();
    const masterKey = this.cryptoService.generateMasterKey();
    const { dek, dakBytes } = await this.cryptoService.deriveKeys(
      password,
      salt,
    );
    const { ciphertext, iv } = await this.cryptoService.encryptMasterKey(
      masterKey,
      dek,
    );
    const hak = await this.cryptoService.hashDAK(dakBytes);

    const res = await firstValueFrom(
      this.http.post<{ email: string }>(`${this.apiUrl}/register`, {
        email,
        encryptedMasterKey: this.cryptoService.arrayBufferToBase64(ciphertext),
        iv: this.cryptoService.arrayBufferToBase64(iv),
        salt: this.cryptoService.arrayBufferToBase64(salt),
        hak: this.cryptoService.arrayBufferToBase64(hak),
      }),
    );
    return res;
  }

  async verifyRegistration(email: string, code: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.apiUrl}/verify-registration`, { email, code }),
    );
  }

  async login(email: string, password: string): Promise<void> {
    const prelogin = await firstValueFrom(
      this.http.post<PreloginResponse>(`${this.apiUrl}/prelogin`, { email }),
    );

    const salt = this.cryptoService.base64ToUint8Array(prelogin.salt);
    const { dek, dakBytes } = await this.cryptoService.deriveKeys(
      password,
      salt,
    );

    const loginResponse = await firstValueFrom(
      this.http.post<LoginResponse>(`${this.apiUrl}/login`, {
        email,
        dak: this.cryptoService.arrayBufferToBase64(dakBytes),
      }),
    );

    await this.keyStore.storeAuthData({
      email,
      encryptedMasterKey: loginResponse.encryptedMasterKey,
      iv: loginResponse.iv,
      salt: loginResponse.salt,
    });

    const ciphertext = this.cryptoService.base64ToUint8Array(
      loginResponse.encryptedMasterKey,
    );
    const iv = this.cryptoService.base64ToUint8Array(loginResponse.iv);

    const masterKeyBytes = await this.cryptoService.decryptMasterKey(
      ciphertext,
      iv,
      dek,
    );

    const searchKey = await this.cryptoService.deriveSearchKey(masterKeyBytes);
    await this.keyStore.storeSearchKey(searchKey);

    this.masterKey = await this.keyStore.storeMasterKey(masterKeyBytes);
    this.currentEmail = email;
    this.authenticated$.next(true);
  }

  async logout(): Promise<void> {
    await this.keyStore.clearAll();
    this.masterKey = null;
    this.currentEmail = null;
    this.authenticated$.next(false);
    try {
      await firstValueFrom(this.http.post(`${this.apiUrl}/logout`, {}));
    } catch {}
  }

  clearSession(): void {
    this.keyStore.clearAll();
    this.masterKey = null;
    this.currentEmail = null;
    this.authenticated$.next(false);
  }

  getMasterKey(): CryptoKey | null {
    return this.masterKey;
  }

  getEmail(): string | null {
    return this.currentEmail;
  }

  isAuthenticated(): boolean {
    return this.authenticated$.value;
  }

  async setRecoveryKey(
    recoveryEncryptedMasterKey: string,
    recoveryIv: string,
  ): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.apiUrl}/set-recovery-key`, {
        recoveryEncryptedMasterKey,
        recoveryIv,
      }),
    );
  }

  async getRecoveryKeyStatus(): Promise<boolean> {
    const res = await firstValueFrom(
      this.http.get<{ hasRecoveryKey: boolean }>(
        `${this.apiUrl}/recovery-key-status`,
      ),
    );
    return res.hasRecoveryKey;
  }

  async changePassword(
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    const authData = await this.requireAuthData();
    const { masterKeyBytes, dakBytes: oldDakBytes } =
      await this.decryptMasterKeyForPassword(oldPassword, authData);

    const newSalt = this.cryptoService.generateSalt();
    const { dek: newDek, dakBytes: newDakBytes } =
      await this.cryptoService.deriveKeys(newPassword, newSalt);
    const { ciphertext: newCiphertext, iv: newIv } = await this.cryptoService
      .encryptMasterKey(masterKeyBytes, newDek);
    const newHak = await this.cryptoService.hashDAK(newDakBytes);

    await firstValueFrom(
      this.http.post(`${this.apiUrl}/change-password`, {
        oldDak: this.cryptoService.arrayBufferToBase64(oldDakBytes),
        encryptedMasterKey:
          this.cryptoService.arrayBufferToBase64(newCiphertext),
        iv: this.cryptoService.arrayBufferToBase64(newIv),
        salt: this.cryptoService.arrayBufferToBase64(newSalt),
        hak: this.cryptoService.arrayBufferToBase64(newHak),
      }),
    );

    await this.keyStore.storeAuthData({
      email: authData.email,
      encryptedMasterKey:
        this.cryptoService.arrayBufferToBase64(newCiphertext),
      iv: this.cryptoService.arrayBufferToBase64(newIv),
      salt: this.cryptoService.arrayBufferToBase64(newSalt),
    });

    this.masterKey = await this.keyStore.storeMasterKey(masterKeyBytes);
  }

  async requestRecovery(email: string): Promise<RecoveryDataResponse> {
    return firstValueFrom(
      this.http.post<RecoveryDataResponse>(`${this.apiUrl}/request-recovery`, {
        email,
      }),
    );
  }

  async resetWithRecoveryData(
    email: string,
    code: string,
    recoveryKeyHex: string,
    newPassword: string,
    recoveryEncryptedMasterKey: string,
    recoveryIv: string,
  ): Promise<void> {
    const recoveryKeyBytes = this.hexToUint8Array(recoveryKeyHex);
    const recoveryKey = await crypto.subtle.importKey(
      'raw',
      recoveryKeyBytes as BufferSource,
      { name: 'AES-GCM' },
      false,
      ['decrypt', 'encrypt'],
    );

    const encMk = this.cryptoService.base64ToUint8Array(
      recoveryEncryptedMasterKey,
    );
    const recIv = this.cryptoService.base64ToUint8Array(recoveryIv);
    const masterKeyBytes = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: recIv as BufferSource },
        recoveryKey,
        encMk as BufferSource,
      ),
    );

    const newSalt = this.cryptoService.generateSalt();
    const { dek: newDek, dakBytes: newDakBytes } =
      await this.cryptoService.deriveKeys(newPassword, newSalt);
    const { ciphertext: newCiphertext, iv: newIv } =
      await this.cryptoService.encryptMasterKey(masterKeyBytes, newDek);
    const newHak = await this.cryptoService.hashDAK(newDakBytes);

    const newRecIv = crypto.getRandomValues(new Uint8Array(12));
    const newRecEncMk = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: newRecIv },
        recoveryKey,
        masterKeyBytes,
      ),
    );

    await firstValueFrom(
      this.http.post(`${this.apiUrl}/reset-with-recovery`, {
        email,
        code,
        encryptedMasterKey:
          this.cryptoService.arrayBufferToBase64(newCiphertext),
        iv: this.cryptoService.arrayBufferToBase64(newIv),
        salt: this.cryptoService.arrayBufferToBase64(newSalt),
        hak: this.cryptoService.arrayBufferToBase64(newHak),
        recoveryEncryptedMasterKey:
          this.cryptoService.arrayBufferToBase64(newRecEncMk),
        recoveryIv: this.cryptoService.arrayBufferToBase64(newRecIv),
      }),
    );
  }

  uint8ArrayToHex(bytes: Uint8Array): string {
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  hexToUint8Array(hex: string): Uint8Array {
    const clean = hex.replace(/[\s-]/g, '');
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }

  formatRecoveryKey(hex: string): string {
    return hex.match(/.{1,4}/g)?.join('-') ?? hex;
  }

  async decryptStoredMasterKey(password: string): Promise<Uint8Array> {
    const authData = await this.requireAuthData();
    const { masterKeyBytes } = await this.decryptMasterKeyForPassword(
      password,
      authData,
    );
    return masterKeyBytes;
  }

  private async requireAuthData(): Promise<StoredAuthData> {
    const authData = await this.keyStore.getAuthData();
    if (!authData) {
      throw new Error('Encrypted master key metadata not available');
    }
    return authData;
  }

  private async decryptMasterKeyForPassword(
    password: string,
    authData: StoredAuthData,
  ): Promise<{ masterKeyBytes: Uint8Array; dakBytes: Uint8Array }> {
    const salt = this.cryptoService.base64ToUint8Array(authData.salt);
    const { dek, dakBytes } = await this.cryptoService.deriveKeys(
      password,
      salt,
    );

    const ciphertext = this.cryptoService.base64ToUint8Array(
      authData.encryptedMasterKey,
    );
    const iv = this.cryptoService.base64ToUint8Array(authData.iv);
    const masterKeyBytes = await this.cryptoService.decryptMasterKey(
      ciphertext,
      iv,
      dek,
    );

    return { masterKeyBytes, dakBytes };
  }
}
