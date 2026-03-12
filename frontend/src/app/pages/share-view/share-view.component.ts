import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  ShareService,
  PublicShareItemResponse,
} from '../../services/share.service';
import { FileCryptoService } from '../../services/file-crypto.service';

interface DecryptedItem extends PublicShareItemResponse {
  decryptedName?: string;
  downloading?: boolean;
  corrupted?: boolean;
}

@Component({
  selector: 'app-share-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './share-view.component.html',
  styleUrl: './share-view.component.css',
})
export class ShareViewComponent implements OnInit {
  state: 'loading' | 'password' | 'files' | 'error' = 'loading';
  errorTitle = '';
  errorMessage = '';

  token = '';
  password = '';
  passwordError = '';
  verifying = false;

  shareKey: CryptoKey | null = null;
  items: DecryptedItem[] = [];
  expiresAt: string | null = null;
  shareName = '';

  downloadingAll = false;
  downloadProgress = 0;

  private passwordSalt: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private shareService: ShareService,
    private fileCrypto: FileCryptoService,
  ) {}

  get downloadableItems(): DecryptedItem[] {
    return this.items.filter((i) => !i.folder);
  }

  ngOnInit() {
    this.token = this.route.snapshot.paramMap.get('token') || '';
    if (!this.token) {
      this.showError('Invalid Link', 'This share link is not valid.');
      return;
    }
    this.loadShare();
  }

  private async loadShare() {
    try {
      const share = await this.shareService.getPublicShare(this.token);
      this.expiresAt = share.expiresAt;

      if (share.passwordProtected) {
        this.passwordSalt = share.passwordSalt;
        this.state = 'password';
        return;
      }

      const fragment = window.location.hash.substring(1);
      if (!fragment) {
        this.showError(
          'Missing Key',
          'The decryption key is missing from the URL. Make sure you copied the complete link.',
        );
        return;
      }

      this.shareKey = await this.fileCrypto.importKeyFromBase64url(fragment);
      await this.decryptAndShowItems(
        share.items || [],
        share.encryptedShareName,
        share.shareNameIv,
      );
    } catch (e: any) {
      if (e?.status === 404) {
        this.showError(
          'Not Found',
          'This share link does not exist or has been removed.',
        );
      } else if (e?.status === 410) {
        this.showError(
          'Link Expired',
          'This share link has expired or been revoked.',
        );
      } else {
        this.showError(
          'Error',
          'Something went wrong loading this share link.',
        );
      }
    }
  }

  async verifyPassword() {
    if (!this.password.trim()) return;
    this.verifying = true;
    this.passwordError = '';

    try {
      const passwordHash = await this.fileCrypto.hashSharePassword(
        this.password,
      );
      const result = await this.shareService.verifyPassword(
        this.token,
        passwordHash,
      );

      const saltBytes = new Uint8Array(
        atob(this.passwordSalt!)
          .split('')
          .map((c) => c.charCodeAt(0)),
      );
      const passwordKey = await this.fileCrypto.deriveSharePasswordKey(
        this.password,
        saltBytes,
      );
      this.shareKey = await this.fileCrypto.decryptShareKeyWithPassword(
        result.encryptedShareKey,
        result.shareKeyIv,
        passwordKey,
      );

      await this.decryptAndShowItems(
        result.items,
        result.encryptedShareName,
        result.shareNameIv,
      );
    } catch (e: any) {
      if (e?.status === 403) {
        this.passwordError = 'Incorrect password. Please try again.';
      } else if (e?.status === 410) {
        this.showError(
          'Link Expired',
          'This share link has expired or been revoked.',
        );
      } else {
        this.passwordError = 'Something went wrong. Please try again.';
      }
    } finally {
      this.verifying = false;
    }
  }

  private async decryptAndShowItems(
    rawItems: PublicShareItemResponse[],
    encryptedShareName?: string | null,
    shareNameIv?: string | null,
  ) {
    this.items = rawItems.map((i) => ({ ...i }) as DecryptedItem);

    await Promise.all(
      this.items.map(async (item) => {
        try {
          const fileKey = await this.fileCrypto.decryptFileKeyFromShare(
            item.encryptedFileKey,
            item.fileKeyIv,
            this.shareKey!,
          );
          item.decryptedName = await this.fileCrypto.decryptFileName(
            item.encryptedName,
            item.nameIv,
            fileKey,
          );
        } catch {
          item.decryptedName = 'Encrypted file';
        }
      }),
    );

    if (encryptedShareName && shareNameIv && this.shareKey) {
      try {
        this.shareName = await this.fileCrypto.decryptFileName(
          encryptedShareName,
          shareNameIv,
          this.shareKey,
        );
      } catch {}
    }

    this.state = 'files';
  }

  async downloadItem(item: DecryptedItem) {
    if (!this.shareKey || !item.contentIv || item.corrupted) return;
    item.downloading = true;
    try {
      const url = await this.shareService.getPublicDownloadUrl(
        this.token,
        item.itemId,
      );
      const response = await fetch(url);
      const encryptedData = await response.arrayBuffer();

      const fileKey = await this.fileCrypto.decryptFileKeyFromShare(
        item.encryptedFileKey,
        item.fileKeyIv,
        this.shareKey,
      );
      let decrypted: ArrayBuffer;
      try {
        decrypted = await this.fileCrypto.decryptFileWithKey(
          encryptedData,
          item.contentIv,
          fileKey,
        );
      } catch {
        item.corrupted = true;
        item.downloading = false;
        return;
      }

      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([decrypted]));
      a.download = item.decryptedName || 'download';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error('Download failed', e);
    } finally {
      item.downloading = false;
    }
  }

  async downloadAll() {
    this.downloadingAll = true;
    this.downloadProgress = 0;
    for (const item of this.downloadableItems) {
      await this.downloadItem(item);
      this.downloadProgress++;
    }
    this.downloadingAll = false;
  }

  private showError(title: string, message: string) {
    this.errorTitle = title;
    this.errorMessage = message;
    this.state = 'error';
  }

  getItemIcon(item: DecryptedItem): string {
    if (item.folder) return 'assets/file-icons/folder.svg';
    const t = item.fileType;
    if (t === 'image') return 'assets/file-icons/image.svg';
    if (t === 'video') return 'assets/file-icons/video.svg';
    if (t === 'audio') return 'assets/file-icons/audio.svg';
    if (t === 'document') return 'assets/file-icons/document.svg';
    if (t === 'archive') return 'assets/file-icons/archive.svg';
    return 'assets/file-icons/file.svg';
  }

  formatSize(bytes: number | null): string {
    if (bytes == null) return '--';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const s = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + s[i];
  }

  formatExpiry(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const diff = d.getTime() - now.getTime();
    if (diff <= 0) return 'expired';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `in ${days} day${days > 1 ? 's' : ''}`;
    if (hours > 0) return `in ${hours} hour${hours > 1 ? 's' : ''}`;
    const mins = Math.floor(diff / (1000 * 60));
    return `in ${mins} minute${mins > 1 ? 's' : ''}`;
  }
}
