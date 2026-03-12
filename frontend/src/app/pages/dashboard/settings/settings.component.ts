import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { CryptoService } from '../../../services/crypto.service';
import { KeyStoreService } from '../../../services/keystore.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
  oldPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  changingPassword = false;
  pwError = '';
  pwSuccess = false;

  hasRecoveryKey = false;
  showRecoveryKey = false;
  recoveryKeyHex = '';
  recoveryKeyFormatted = '';
  generatingRk = false;
  rkError = '';
  copied = false;

  constructor(
    private authService: AuthService,
    private cryptoService: CryptoService,
    private keyStore: KeyStoreService
  ) {}

  async ngOnInit() {
    try {
      this.hasRecoveryKey = await this.authService.getRecoveryKeyStatus();
    } catch {}
  }

  async changePassword() {
    this.pwError = '';
    this.pwSuccess = false;

    if (this.newPassword.length < 8) {
      this.pwError = 'New password must be at least 8 characters.';
      return;
    }

    if (this.newPassword !== this.confirmNewPassword) {
      this.pwError = 'New passwords do not match.';
      return;
    }

    this.changingPassword = true;
    try {
      await this.authService.changePassword(this.oldPassword, this.newPassword);
      this.pwSuccess = true;
      this.oldPassword = '';
      this.newPassword = '';
      this.confirmNewPassword = '';
    } catch (err: any) {
      if (err.status === 403) {
        this.pwError = 'Current password is incorrect.';
      } else {
        this.pwError = 'Failed to change password. Please try again.';
      }
    } finally {
      this.changingPassword = false;
    }
  }

  async generateRecoveryKey() {
    this.rkError = '';
    this.generatingRk = true;
    try {
      const mkRaw = await this.keyStore.exportMasterKeyRaw();
      if (!mkRaw) throw new Error('Master key not available');

      const recoveryKeyBytes = crypto.getRandomValues(new Uint8Array(32));
      this.recoveryKeyHex = this.authService.uint8ArrayToHex(recoveryKeyBytes);
      this.recoveryKeyFormatted = this.authService.formatRecoveryKey(this.recoveryKeyHex);

      const recoveryKey = await crypto.subtle.importKey(
        'raw', recoveryKeyBytes, { name: 'AES-GCM' }, false, ['encrypt']
      );
      const recIv = crypto.getRandomValues(new Uint8Array(12));
      const recEncMk = new Uint8Array(await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: recIv }, recoveryKey, mkRaw as BufferSource
      ));

      await this.authService.setRecoveryKey(
        this.cryptoService.arrayBufferToBase64(recEncMk),
        this.cryptoService.arrayBufferToBase64(recIv)
      );

      this.hasRecoveryKey = true;
      this.showRecoveryKey = true;
    } catch {
      this.rkError = 'Failed to generate recovery key.';
    } finally {
      this.generatingRk = false;
    }
  }

  copyRecoveryKey() {
    navigator.clipboard.writeText(this.recoveryKeyHex);
    this.copied = true;
    setTimeout(() => this.copied = false, 3000);
  }

  downloadRecoveryKey() {
    const content = `SecureStorage Recovery Key\n========================\n\n${this.recoveryKeyFormatted}\n\nKeep this file in a safe place.\nThis key is the only way to recover your account if you forget your password.\n`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'securestorage-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  }
}
