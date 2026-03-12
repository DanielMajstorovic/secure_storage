import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ShareService,
  ShareLinkResponse,
} from '../../../services/share.service';
import { FileCryptoService } from '../../../services/file-crypto.service';
import { AuthService } from '../../../services/auth.service';

interface DecryptedShareLink extends ShareLinkResponse {
  decryptedFileNames: string[];
  decryptedShareName?: string;
}

@Component({
  selector: 'app-shared',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shared.component.html',
  styleUrl: './shared.component.css',
})
export class SharedComponent implements OnInit {
  shares: DecryptedShareLink[] = [];
  loading = true;
  gridView = false;
  revokeTarget: DecryptedShareLink | null = null;
  deleteTarget: DecryptedShareLink | null = null;
  copiedId: string | null = null;

  constructor(
    private shareService: ShareService,
    private fileCrypto: FileCryptoService,
    private authService: AuthService,
  ) {}

  ngOnInit() {
    this.loadShares();
  }

  async loadShares() {
    this.loading = true;
    try {
      const raw = await this.shareService.getUserShares();
      this.shares = raw.map(
        (s) => ({ ...s, decryptedFileNames: [] }) as DecryptedShareLink,
      );
      await this.decryptAll();
    } catch (e) {
      console.error('Failed to load shares', e);
    } finally {
      this.loading = false;
    }
  }

  private async decryptAll() {
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    await Promise.all(
      this.shares.map(async (share) => {
        const names: string[] = [];
        for (const item of share.items) {
          try {
            const fileKey = await this.fileCrypto.decryptFileKey(
              item.encryptedFileKey,
              item.fileKeyIv,
              mk,
            );
            const name = await this.fileCrypto.decryptFileName(
              item.encryptedName,
              item.nameIv,
              fileKey,
            );
            names.push(name);
          } catch {
            names.push('Encrypted file');
          }
        }
        share.decryptedFileNames = names;

        if (share.ownerEncryptedShareKey && share.ownerShareKeyIv) {
          try {
            const shareKey = await this.fileCrypto.decryptFileKey(
              share.ownerEncryptedShareKey,
              share.ownerShareKeyIv,
              mk,
            );
            if (share.encryptedShareName && share.shareNameIv) {
              share.decryptedShareName = await this.fileCrypto.decryptFileName(
                share.encryptedShareName,
                share.shareNameIv,
                shareKey,
              );
            }
          } catch {}
        }
      }),
    );
  }

  getShareDisplayName(share: DecryptedShareLink): string {
    if (share.decryptedShareName) {
      return share.decryptedShareName;
    }
    if (share.decryptedFileNames.length > 0) {
      return share.decryptedFileNames.join(', ');
    }
    return share.items.length + ' files';
  }

  isExpired(share: ShareLinkResponse): boolean {
    if (!share.expiresAt) return false;
    return new Date(share.expiresAt).getTime() < Date.now();
  }

  async copyLink(share: DecryptedShareLink) {
    try {
      const mk = this.authService.getMasterKey();
      let link: string;

      if (
        !share.passwordProtected &&
        mk &&
        share.ownerEncryptedShareKey &&
        share.ownerShareKeyIv
      ) {
        const shareKey = await this.fileCrypto.decryptFileKey(
          share.ownerEncryptedShareKey,
          share.ownerShareKeyIv,
          mk,
        );
        const keyB64 = await this.fileCrypto.exportKeyToBase64url(shareKey);
        link = `${window.location.origin}/share/${share.token}#${keyB64}`;
      } else {
        link = `${window.location.origin}/share/${share.token}`;
      }

      await navigator.clipboard.writeText(link);
      this.copiedId = share.id;
      setTimeout(() => (this.copiedId = null), 2000);
    } catch (e) {
      console.error('Failed to copy link', e);
      const link = `${window.location.origin}/share/${share.token}`;
      await navigator.clipboard.writeText(link);
      this.copiedId = share.id;
      setTimeout(() => (this.copiedId = null), 2000);
    }
  }

  confirmRevoke(share: DecryptedShareLink) {
    this.revokeTarget = share;
  }

  async revokeShare() {
    if (!this.revokeTarget) return;
    try {
      await this.shareService.revokeShare(this.revokeTarget.id);
      this.revokeTarget.active = false;
      this.revokeTarget = null;
    } catch (e) {
      console.error('Failed to revoke share', e);
    }
  }

  confirmDelete(share: DecryptedShareLink) {
    this.deleteTarget = share;
  }

  async deleteShare() {
    if (!this.deleteTarget) return;
    try {
      await this.shareService.permanentDeleteShare(this.deleteTarget.id);
      this.shares = this.shares.filter((s) => s.id !== this.deleteTarget!.id);
      this.deleteTarget = null;
    } catch (e) {
      console.error('Failed to delete share', e);
    }
  }

  formatDate(iso: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  formatExpiry(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const diff = d.getTime() - now.getTime();
    if (diff <= 0)
      return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `in ${days}d`;
    if (hours > 0) return `in ${hours}h`;
    const mins = Math.floor(diff / (1000 * 60));
    return `in ${mins}m`;
  }
}
