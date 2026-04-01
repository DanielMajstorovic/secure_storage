import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { CryptoService } from '../../../services/crypto.service';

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
  recoveryPassword = '';
  recoveryPasswordError = '';
  showRecoveryPasswordModal = false;

  constructor(
    private authService: AuthService,
    private cryptoService: CryptoService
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
    this.recoveryPassword = '';
    this.recoveryPasswordError = '';
    this.showRecoveryPasswordModal = true;
  }

  closeRecoveryPasswordModal() {
    if (this.generatingRk) return;
    this.showRecoveryPasswordModal = false;
    this.recoveryPassword = '';
    this.recoveryPasswordError = '';
  }

  async confirmRecoveryKeyGeneration() {
    this.rkError = '';
    this.recoveryPasswordError = '';

    if (!this.recoveryPassword) {
      this.recoveryPasswordError = 'Current password is required.';
      return;
    }

    this.generatingRk = true;
    try {
      const mkRaw = await this.authService.decryptStoredMasterKey(
        this.recoveryPassword,
      );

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
      this.showRecoveryPasswordModal = false;
      this.recoveryPassword = '';
    } catch {
      this.recoveryPasswordError = 'Current password is incorrect.';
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
