import { Component, ElementRef, QueryList, ViewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CryptoService } from '../../services/crypto.service';
import { WorldMapBackgroundComponent } from '../../components/world-map-background/world-map-background.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, WorldMapBackgroundComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  @ViewChildren('codeInput') codeInputs!: QueryList<ElementRef<HTMLInputElement>>;

  email = '';
  password = '';
  confirmPassword = '';
  error = '';
  success = false;
  loading = false;

  step = 1;
  pendingEmail = '';
  codeDigits = ['', '', '', '', '', ''];
  verifying = false;
  resending = false;
  resendSuccess = false;

  recoveryKeyHex = '';
  recoveryKeyFormatted = '';
  copied = false;

  constructor(
    private authService: AuthService,
    private cryptoService: CryptoService,
    private router: Router
  ) {}

  get strengthPercent(): number {
    const len = this.password.length;
    if (len === 0) return 0;
    let score = 0;
    if (len >= 8) score += 25;
    if (len >= 12) score += 15;
    if (/[a-z]/.test(this.password) && /[A-Z]/.test(this.password)) score += 20;
    if (/\d/.test(this.password)) score += 20;
    if (/[^a-zA-Z0-9]/.test(this.password)) score += 20;
    return Math.min(100, score);
  }

  get strengthColor(): string {
    const p = this.strengthPercent;
    if (p < 40) return '#ef4444';
    if (p < 70) return '#f59e0b';
    return '#22c55e';
  }

  get strengthLabel(): string {
    const p = this.strengthPercent;
    if (p < 40) return 'Weak';
    if (p < 70) return 'Fair';
    return 'Strong';
  }

  getCode(): string {
    return this.codeDigits.join('');
  }

  async onSubmit() {
    this.error = '';
    this.success = false;

    if (this.password !== this.confirmPassword) {
      this.error = 'Passwords do not match';
      return;
    }

    if (this.password.length < 8) {
      this.error = 'Password must be at least 8 characters';
      return;
    }

    this.loading = true;
    try {
      const res = await this.authService.register(this.email, this.password);
      this.pendingEmail = res.email;
      this.error = '';
      this.step = 2;
      setTimeout(() => this.focusDigit(0), 100);
    } catch (err: any) {
      if (err.status === 409) {
        this.error = 'Email already registered';
      } else {
        this.error = 'Registration failed. Please try again.';
      }
    } finally {
      this.loading = false;
    }
  }

  onDigitInput(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '');
    this.codeDigits[index] = val.charAt(0) || '';
    input.value = this.codeDigits[index];

    if (val && index < 5) {
      this.focusDigit(index + 1);
    }

    if (this.getCode().length === 6) {
      this.verifyCode();
    }
  }

  onDigitKeydown(index: number, event: KeyboardEvent) {
    if (event.key === 'Backspace' && !this.codeDigits[index] && index > 0) {
      this.codeDigits[index - 1] = '';
      this.focusDigit(index - 1);
      event.preventDefault();
    }
  }

  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    for (let i = 0; i < 6; i++) {
      this.codeDigits[i] = pasted[i] || '';
    }
    const inputs = this.codeInputs?.toArray();
    if (inputs) {
      inputs.forEach((el, i) => el.nativeElement.value = this.codeDigits[i]);
    }
    if (pasted.length === 6) {
      this.verifyCode();
    } else {
      this.focusDigit(Math.min(pasted.length, 5));
    }
  }

  private focusDigit(index: number) {
    const inputs = this.codeInputs?.toArray();
    if (inputs && inputs[index]) {
      inputs[index].nativeElement.focus();
      inputs[index].nativeElement.select();
    }
  }

  async verifyCode() {
    this.error = '';
    this.verifying = true;
    try {
      await this.authService.verifyRegistration(this.pendingEmail, this.getCode());
      await this.generateAndSetRecoveryKey();
      this.error = '';
      this.step = 3;
    } catch (err: any) {
      if (err.status === 410) {
        this.error = 'Verification code has expired. Please resend.';
      } else if (err.status === 403) {
        this.error = 'Invalid verification code.';
      } else {
        this.error = 'Verification failed. Please try again.';
      }
      this.codeDigits = ['', '', '', '', '', ''];
      setTimeout(() => {
        const inputs = this.codeInputs?.toArray();
        if (inputs) inputs.forEach((el, i) => el.nativeElement.value = '');
        this.focusDigit(0);
      }, 100);
    } finally {
      this.verifying = false;
    }
  }

  async resendCode() {
    this.error = '';
    this.resendSuccess = false;
    this.resending = true;
    try {
      await this.authService.register(this.email, this.password);
      this.resendSuccess = true;
      this.codeDigits = ['', '', '', '', '', ''];
      setTimeout(() => {
        const inputs = this.codeInputs?.toArray();
        if (inputs) inputs.forEach((el, i) => el.nativeElement.value = '');
        this.focusDigit(0);
      }, 100);
      setTimeout(() => this.resendSuccess = false, 4000);
    } catch {
      this.error = 'Failed to resend code. Please try again.';
    } finally {
      this.resending = false;
    }
  }

  private async generateAndSetRecoveryKey() {
    await this.authService.login(this.email, this.password);
    const mkRaw = await this.authService['keyStore'].exportMasterKeyRaw();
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

  async finishRegistration() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }
}
