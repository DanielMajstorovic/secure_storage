import { Component, ElementRef, QueryList, ViewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { WorldMapBackgroundComponent } from '../../components/world-map-background/world-map-background.component';

@Component({
  selector: 'app-recovery',
  standalone: true,
  imports: [FormsModule, RouterLink, WorldMapBackgroundComponent],
  templateUrl: './recovery.component.html',
  styleUrl: './recovery.component.css',
})
export class RecoveryComponent {
  @ViewChildren('codeInput') codeInputs!: QueryList<
    ElementRef<HTMLInputElement>
  >;

  step = 1;
  email = '';
  error = '';
  success = false;
  loading = false;

  codeDigits = ['', '', '', '', '', ''];
  verifyingCode = false;

  recoveryKey = '';
  newPassword = '';
  confirmPassword = '';
  resetting = false;

  recoveryEncryptedMasterKey = '';
  recoveryIv = '';

  constructor(
    private authService: AuthService,
    private router: Router,
  ) {}

  async requestRecovery() {
    this.error = '';
    this.loading = true;
    try {
      const data = await this.authService.requestRecovery(this.email);
      this.recoveryEncryptedMasterKey = data.recoveryEncryptedMasterKey;
      this.recoveryIv = data.recoveryIv;
      this.step = 2;
      setTimeout(() => this.focusDigit(0), 100);
    } catch (err: any) {
      if (err.status === 404) {
        this.error = 'No recovery key is configured for this account.';
      } else {
        this.error =
          'Failed to start recovery. Recovery key mechanism is not enabled. Please try again.';
      }
    } finally {
      this.loading = false;
    }
  }

  getCode(): string {
    return this.codeDigits.join('');
  }

  onDigitInput(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '');
    this.codeDigits[index] = val.charAt(0) || '';
    input.value = this.codeDigits[index];
    if (val && index < 5) this.focusDigit(index + 1);
    if (this.getCode().length === 6) this.verifyRecoveryCode();
  }

  onDigitKeydown(index: number, event: KeyboardEvent) {
    if (event.key === 'Backspace' && !this.codeDigits[index] && index > 0) {
      this.codeDigits[index - 1] = '';
      this.focusDigit(index - 1);
      event.preventDefault();
    }
  }

  onCodePaste(event: ClipboardEvent) {
    event.preventDefault();
    const pasted = (event.clipboardData?.getData('text') || '')
      .replace(/\D/g, '')
      .slice(0, 6);
    for (let i = 0; i < 6; i++) this.codeDigits[i] = pasted[i] || '';
    const inputs = this.codeInputs?.toArray();
    if (inputs)
      inputs.forEach((el, i) => (el.nativeElement.value = this.codeDigits[i]));
    if (pasted.length === 6) this.verifyRecoveryCode();
    else this.focusDigit(Math.min(pasted.length, 5));
  }

  private focusDigit(index: number) {
    const inputs = this.codeInputs?.toArray();
    if (inputs && inputs[index]) {
      inputs[index].nativeElement.focus();
      inputs[index].nativeElement.select();
    }
  }

  verifyRecoveryCode() {
    this.error = '';
    this.step = 3;
  }

  async resetPassword() {
    this.error = '';

    if (this.newPassword.length < 8) {
      this.error = 'Password must be at least 8 characters.';
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.error = 'Passwords do not match.';
      return;
    }

    const cleanKey = this.recoveryKey.replace(/[\s-]/g, '');
    if (cleanKey.length !== 64 || !/^[0-9a-fA-F]+$/.test(cleanKey)) {
      this.error = 'Invalid recovery key format.';
      return;
    }

    this.resetting = true;
    try {
      await this.authService.resetWithRecoveryData(
        this.email,
        this.getCode(),
        cleanKey,
        this.newPassword,
        this.recoveryEncryptedMasterKey,
        this.recoveryIv,
      );
      this.success = true;
      setTimeout(() => this.router.navigate(['/login']), 2000);
    } catch (err: any) {
      if (err.status === 403) {
        this.error = 'Invalid recovery key or verification code.';
      } else if (err.status === 410) {
        this.error = 'Verification code has expired. Please start over.';
      } else if (
        err.message?.includes('OperationError') ||
        err.name === 'OperationError'
      ) {
        this.error = 'Invalid recovery key — decryption failed.';
      } else {
        this.error = 'Password reset failed. Please try again.';
      }
    } finally {
      this.resetting = false;
    }
  }
}
