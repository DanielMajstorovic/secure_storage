import { Component, OnInit, OnDestroy, NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { FileService, FileResponse } from '../../../services/file.service';
import { FileCryptoService } from '../../../services/file-crypto.service';
import { AuthService } from '../../../services/auth.service';
import { ShareService } from '../../../services/share.service';

interface BreadcrumbItem {
  id: string | null;
  name: string;
}

const TRASH_CONFIRM_KEY = 'ss-skip-trash-confirm';

@Component({
  selector: 'app-my-files',
  standalone: true,
  imports: [CommonModule, FormsModule],
  schemas: [NO_ERRORS_SCHEMA],
  templateUrl: './my-files.component.html',
  styleUrl: './my-files.component.css',
})
export class MyFilesComponent implements OnInit, OnDestroy {
  files: FileResponse[] = [];
  breadcrumbs: BreadcrumbItem[] = [{ id: null, name: 'My Files' }];
  currentParentId: string | null = null;

  loading = false;
  uploading = false;
  uploadProgress = 0;
  uploadedCount = 0;
  uploadTotalCount = 0;

  gridView = false;
  sortDesc = true;
  fileTypeFilter = '';
  searchQuery = '';
  searchFocused = false;
  searchedQuery = '';
  isSearchResults = false;

  showNewFolder = false;
  newFolderName = '';

  currentPage = 0;
  totalPages = 0;
  pageSize = 20;

  thumbnails: Record<string, SafeUrl> = {};
  thumbnailLoading: Record<string, boolean> = {};
  private thumbnailUrls: string[] = [];

  selectedIds = new Set<string>();

  showTrashConfirm = false;
  pendingTrashIds: string[] = [];
  trashDontAsk = false;
  private skipTrashConfirm = false;

  filterTypes = [
    {
      value: '',
      label: 'All',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    },
    {
      value: 'image',
      label: 'Images',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    },
    {
      value: 'video',
      label: 'Videos',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    },
    {
      value: 'audio',
      label: 'Audio',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    },
    {
      value: 'document',
      label: 'Docs',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    },
    {
      value: 'archive',
      label: 'Archives',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    },
    {
      value: 'other',
      label: 'Other',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
    },
  ];

  showShareDialog = false;
  shareFiles: FileResponse[] = [];
  shareExpiry = '24h';
  sharePasswordEnabled = false;
  sharePassword = '';
  shareName = '';
  shareCreating = false;
  shareLink = '';
  shareCopied = false;

  showMoveDialog = false;
  moveFolders: FileResponse[] = [];
  moveTargetId: string | null = null;
  moveLoading = false;
  movingIds: string[] = [];

  corruptedFileIds = new Set<string>();
  corruptionErrorMsg = '';

  constructor(
    private fileService: FileService,
    private fileCrypto: FileCryptoService,
    private authService: AuthService,
    private sanitizer: DomSanitizer,
    private shareService: ShareService,
  ) {}

  ngOnInit() {
    this.skipTrashConfirm = localStorage.getItem(TRASH_CONFIRM_KEY) === 'true';
    this.loadFiles();
  }

  ngOnDestroy() {
    this.revokeThumbnails();
  }

  toggleSelect(id: string) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
  }

  get allSelected(): boolean {
    return (
      this.files.length > 0 &&
      this.files.every((f) => this.selectedIds.has(f.id))
    );
  }

  toggleSelectAll() {
    if (this.allSelected) this.clearSelection();
    else this.selectAll();
  }

  selectAll() {
    for (const f of this.files) this.selectedIds.add(f.id);
  }

  clearSelection() {
    this.selectedIds.clear();
  }

  trashFile(file: FileResponse) {
    this.requestTrash([file.id]);
  }

  trashSelected() {
    if (this.selectedIds.size === 0) return;
    this.requestTrash([...this.selectedIds]);
  }

  private requestTrash(ids: string[]) {
    if (this.skipTrashConfirm) {
      this.executeTrash(ids);
      return;
    }
    this.pendingTrashIds = ids;
    this.trashDontAsk = false;
    this.showTrashConfirm = true;
  }

  confirmTrash() {
    if (this.trashDontAsk) {
      this.skipTrashConfirm = true;
      localStorage.setItem(TRASH_CONFIRM_KEY, 'true');
    }
    this.showTrashConfirm = false;
    this.executeTrash(this.pendingTrashIds);
  }

  cancelTrash() {
    this.showTrashConfirm = false;
    this.pendingTrashIds = [];
  }

  private async executeTrash(ids: string[]) {
    try {
      await this.fileService.moveToTrash(ids);
      for (const id of ids) this.selectedIds.delete(id);
      await this.loadFiles();
    } catch (e) {
      console.error('Failed to trash files', e);
    }
  }

  async loadFiles() {
    this.loading = true;
    this.isSearchResults = false;
    this.corruptedFileIds.clear();
    this.revokeThumbnails();
    try {
      const res = await this.fileService.listFiles(
        this.currentParentId,
        this.currentPage,
        this.pageSize,
        this.sortDesc ? 'desc' : 'asc',
        this.fileTypeFilter || undefined,
      );
      this.totalPages = res.totalPages;
      this.files = res.content;
      this.selectedIds.clear();
      await this.decryptNames(this.files);
      if (this.gridView) this.loadImageThumbnails();
    } catch (e) {
      console.error('Failed to load files', e);
    } finally {
      this.loading = false;
    }
  }

  private async decryptNames(files: FileResponse[]) {
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    await Promise.all(
      files.map(async (f) => {
        try {
          const fileKey = await this.fileCrypto.decryptFileKey(
            f.encryptedFileKey,
            f.fileKeyIv,
            mk,
          );
          f.decryptedName = await this.fileCrypto.decryptFileName(
            f.encryptedName,
            f.nameIv,
            fileKey,
          );
        } catch {
          f.decryptedName = '[Decryption failed]';
          this.corruptedFileIds.add(f.id);
        }
      }),
    );
  }

  private loadImageThumbnails() {
    const images = this.files.filter(
      (f) => f.fileType === 'image' && !f.folder,
    );
    const mk = this.authService.getMasterKey();
    if (!mk || images.length === 0) return;
    for (const file of images) {
      this.thumbnailLoading[file.id] = true;
      this.loadSingleThumbnail(file, mk);
    }
  }

  private async loadSingleThumbnail(file: FileResponse, masterKey: CryptoKey) {
    try {
      const url = await this.fileService.getDownloadUrl(file.id);
      const response = await fetch(url);
      const encryptedData = await response.arrayBuffer();
      try {
        const decrypted = await this.fileCrypto.decryptFile(
          encryptedData,
          file.encryptedFileKey,
          file.fileKeyIv,
          file.contentIv,
          masterKey,
        );
        const ext = (file.extension || 'png').toLowerCase();
        const mime =
          ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'png'
              ? 'image/png'
              : ext === 'gif'
                ? 'image/gif'
                : ext === 'webp'
                  ? 'image/webp'
                  : ext === 'svg'
                    ? 'image/svg+xml'
                    : 'image/png';
        const blob = new Blob([decrypted], { type: mime });
        const objUrl = URL.createObjectURL(blob);
        this.thumbnailUrls.push(objUrl);
        this.thumbnails[file.id] =
          this.sanitizer.bypassSecurityTrustUrl(objUrl);
      } catch {
        this.corruptedFileIds.add(file.id);
      }
    } catch (e) {
      console.error('Thumbnail network error:', file.id, e);
    } finally {
      this.thumbnailLoading[file.id] = false;
    }
  }

  private revokeThumbnails() {
    for (const u of this.thumbnailUrls) URL.revokeObjectURL(u);
    this.thumbnailUrls = [];
    this.thumbnails = {};
    this.thumbnailLoading = {};
  }

  onViewChange() {
    if (this.gridView) this.loadImageThumbnails();
  }

  async onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const fileList = input.files;
    if (!fileList || fileList.length === 0) return;
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    this.uploading = true;
    this.uploadTotalCount = fileList.length;
    this.uploadedCount = 0;
    this.uploadProgress = 0;
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      try {
        const { url, storageKey } = await this.fileService.getUploadUrl();
        const encrypted = await this.fileCrypto.encryptFile(file, mk);
        await this.fileService.uploadToMinio(url, encrypted.encryptedBlob);
        const nameData = await this.fileCrypto.encryptFileName(
          file.name,
          encrypted.fileKeyCryptoKey,
        );
        const ext = this.fileCrypto.getExtension(file.name);
        const fileType = ext ? this.fileCrypto.getFileType(ext) : 'other';
        const searchTokenHashes = await this.fileCrypto.generateSearchTokens(
          file.name,
        );
        await this.fileService.saveFileMetadata(storageKey, {
          encryptedName: nameData.encryptedName,
          nameIv: nameData.nameIv,
          encryptedFileKey: encrypted.encryptedFileKey,
          fileKeyIv: encrypted.fileKeyIv,
          contentIv: encrypted.contentIv,
          fileSize: file.size,
          extension: ext,
          fileType,
          parentId: this.currentParentId,
          searchTokenHashes,
        });
        this.uploadedCount++;
        this.uploadProgress = Math.round(
          (this.uploadedCount / this.uploadTotalCount) * 100,
        );
      } catch (e) {
        console.error('Failed to upload file:', file.name, e);
      }
    }
    this.uploading = false;
    input.value = '';
    await this.loadFiles();
  }

  async createFolder() {
    const name = this.newFolderName.trim();
    if (!name) return;
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    try {
      const { encryptedFileKey, fileKeyIv, fileKeyCryptoKey } =
        await this.fileCrypto.generateEncryptedFileKey(mk);
      const nameData = await this.fileCrypto.encryptFileName(
        name,
        fileKeyCryptoKey,
      );
      const searchTokenHashes =
        await this.fileCrypto.generateSearchTokens(name);
      await this.fileService.createFolder({
        encryptedName: nameData.encryptedName,
        nameIv: nameData.nameIv,
        encryptedFileKey,
        fileKeyIv,
        parentId: this.currentParentId,
        searchTokenHashes,
      });
      this.showNewFolder = false;
      this.newFolderName = '';
      await this.loadFiles();
    } catch (e) {
      console.error('Failed to create folder', e);
    }
  }

  async onFileDoubleClick(file: FileResponse) {
    if (file.folder) {
      this.currentParentId = file.id;
      this.breadcrumbs.push({ id: file.id, name: file.decryptedName || '...' });
      this.currentPage = 0;
      await this.loadFiles();
    }
  }

  async navigateTo(crumb: BreadcrumbItem) {
    const idx = this.breadcrumbs.indexOf(crumb);
    this.breadcrumbs = this.breadcrumbs.slice(0, idx + 1);
    this.currentParentId = crumb.id;
    this.currentPage = 0;
    await this.loadFiles();
  }

  async downloadFile(file: FileResponse) {
    if (this.corruptedFileIds.has(file.id)) return;
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    try {
      const url = await this.fileService.getDownloadUrl(file.id);
      const r = await fetch(url);
      const enc = await r.arrayBuffer();
      let dec: ArrayBuffer;
      try {
        dec = await this.fileCrypto.decryptFile(
          enc,
          file.encryptedFileKey,
          file.fileKeyIv,
          file.contentIv,
          mk,
        );
      } catch {
        this.corruptedFileIds.add(file.id);
        this.corruptionErrorMsg = `"${file.decryptedName || 'File'}" cannot be decrypted — content appears to be corrupted or tampered.`;
        setTimeout(() => (this.corruptionErrorMsg = ''), 6000);
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([dec]));
      a.download = file.decryptedName || 'download';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error('Failed to download file', e);
    }
  }

  async onSearch() {
    const q = this.searchQuery.trim();
    if (!q) return;
    this.loading = true;
    try {
      const tokens = this.fileCrypto.tokenize(q);
      if (tokens.length === 0) {
        this.loading = false;
        return;
      }
      const hashes = await this.fileCrypto.computeSearchHMACs(tokens);
      this.files = await this.fileService.search(hashes);
      await this.decryptNames(this.files);
      this.isSearchResults = true;
      this.searchedQuery = q;
      if (this.gridView) this.loadImageThumbnails();
    } catch (e) {
      console.error('Search failed', e);
    } finally {
      this.loading = false;
    }
  }

  async clearSearch() {
    this.searchQuery = '';
    this.searchedQuery = '';
    this.isSearchResults = false;
    await this.loadFiles();
  }
  toggleSort() {
    this.sortDesc = !this.sortDesc;
    this.currentPage = 0;
    this.loadFiles();
  }
  onFilterChange() {
    this.currentPage = 0;
    this.loadFiles();
  }
  goToPage(page: number) {
    this.currentPage = page;
    this.loadFiles();
  }

  formatSize(bytes: number | null): string {
    if (bytes == null) return '--';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const s = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + s[i];
  }

  formatDate(iso: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  getIconPath(file: FileResponse): string {
    if (file.folder) return 'assets/file-icons/folder.svg';
    const t = file.fileType;
    if (t === 'image') return 'assets/file-icons/image.svg';
    if (t === 'video') return 'assets/file-icons/video.svg';
    if (t === 'audio') return 'assets/file-icons/audio.svg';
    if (t === 'document') return 'assets/file-icons/document.svg';
    if (t === 'archive') return 'assets/file-icons/archive.svg';
    return 'assets/file-icons/file.svg';
  }

  shareFile(file: FileResponse) {
    this.shareFiles = [file];
    this.shareExpiry = '24h';
    this.sharePasswordEnabled = false;
    this.sharePassword = '';
    this.shareName = '';
    this.shareCreating = false;
    this.shareLink = '';
    this.shareCopied = false;
    this.showShareDialog = true;
  }

  openShareDialog() {
    this.shareFiles = this.files.filter((f) => this.selectedIds.has(f.id));
    if (this.shareFiles.length === 0) return;
    this.shareExpiry = '24h';
    this.sharePasswordEnabled = false;
    this.sharePassword = '';
    this.shareName = '';
    this.shareCreating = false;
    this.shareLink = '';
    this.shareCopied = false;
    this.showShareDialog = true;
  }

  moveSelected() {
    if (this.selectedIds.size === 0) return;
    this.openMoveDialog([...this.selectedIds]);
  }

  async openMoveDialog(ids: string[]) {
    this.movingIds = ids;
    this.moveTargetId = null;
    this.showMoveDialog = true;
    this.moveLoading = true;
    try {
      this.moveFolders = await this.fileService.listAllFolders();
      const mk = this.authService.getMasterKey();
      if (mk) await this.decryptNames(this.moveFolders);
    } catch (e) {
      console.error('Failed to load folders', e);
    } finally {
      this.moveLoading = false;
    }
  }

  closeMoveDialog() {
    this.showMoveDialog = false;
    this.movingIds = [];
    this.moveFolders = [];
  }

  async confirmMove() {
    if (this.movingIds.length === 0) return;
    try {
      await this.fileService.moveFiles(this.movingIds, this.moveTargetId);
      this.selectedIds.clear();
      this.closeMoveDialog();
      if (this.moveTargetId && this.moveTargetId !== this.currentParentId) {
        const targetFolder = this.moveFolders.find(
          (f) => f.id === this.moveTargetId,
        );
        if (targetFolder) {
          this.currentParentId = this.moveTargetId;
          this.breadcrumbs.push({
            id: this.moveTargetId,
            name: targetFolder.decryptedName || '...',
          });
          this.currentPage = 0;
        }
      }
      await this.loadFiles();
    } catch (e) {
      console.error('Failed to move files', e);
    }
  }

  closeShareDialog() {
    this.showShareDialog = false;
    this.shareFiles = [];
    this.shareLink = '';
  }

  async createShareLink() {
    const mk = this.authService.getMasterKey();
    if (!mk) return;
    this.shareCreating = true;

    try {
      const shareKey = await this.fileCrypto.generateShareKey();

      const filesToShare: FileResponse[] = [];
      for (const f of this.shareFiles) {
        if (f.folder) {
          const descendants = await this.fileService.getDescendants(f.id);
          await this.decryptNames(descendants);
          filesToShare.push(...descendants);
        } else {
          filesToShare.push(f);
        }
      }

      const items: {
        fileId: string;
        encryptedFileKey: string;
        fileKeyIv: string;
      }[] = [];
      for (const f of filesToShare) {
        const fileKey = await this.fileCrypto.decryptFileKey(
          f.encryptedFileKey,
          f.fileKeyIv,
          mk,
        );
        const reEncrypted = await this.fileCrypto.encryptFileKeyForShare(
          fileKey,
          shareKey,
        );
        items.push({
          fileId: f.id,
          encryptedFileKey: reEncrypted.encryptedFileKey,
          fileKeyIv: reEncrypted.fileKeyIv,
        });
      }

      let passwordHash: string | undefined;
      let passwordSalt: string | undefined;
      let encryptedShareKey: string | undefined;
      let shareKeyIv: string | undefined;

      if (this.sharePasswordEnabled && this.sharePassword.trim()) {
        passwordSalt = this.fileCrypto.generatePasswordSalt();
        passwordHash = await this.fileCrypto.hashSharePassword(
          this.sharePassword,
        );
        const salt = new Uint8Array(
          atob(passwordSalt)
            .split('')
            .map((c) => c.charCodeAt(0)),
        );
        const passwordKey = await this.fileCrypto.deriveSharePasswordKey(
          this.sharePassword,
          salt,
        );
        const wrapped = await this.fileCrypto.encryptShareKeyWithPassword(
          shareKey,
          passwordKey,
        );
        encryptedShareKey = wrapped.encryptedShareKey;
        shareKeyIv = wrapped.shareKeyIv;
      }

      const ownerWrapped = await this.fileCrypto.encryptShareKeyWithPassword(
        shareKey,
        mk,
      );
      const ownerEncryptedShareKey = ownerWrapped.encryptedShareKey;
      const ownerShareKeyIv = ownerWrapped.shareKeyIv;

      let encryptedShareName: string | undefined;
      let shareNameIv: string | undefined;
      if (this.shareName.trim()) {
        const nameData = await this.fileCrypto.encryptFileName(
          this.shareName.trim(),
          shareKey,
        );
        encryptedShareName = nameData.encryptedName;
        shareNameIv = nameData.nameIv;
      }

      const response = await this.shareService.createShare({
        items,
        expiresIn: this.shareExpiry,
        passwordHash,
        passwordSalt,
        encryptedShareKey,
        shareKeyIv,
        ownerEncryptedShareKey,
        ownerShareKeyIv,
        encryptedShareName,
        shareNameIv,
      });

      const shareKeyB64 = await this.fileCrypto.exportKeyToBase64url(shareKey);
      const baseUrl = window.location.origin;

      if (this.sharePasswordEnabled) {
        this.shareLink = `${baseUrl}/share/${response.token}`;
      } else {
        this.shareLink = `${baseUrl}/share/${response.token}#${shareKeyB64}`;
      }
    } catch (e) {
      console.error('Failed to create share link', e);
    } finally {
      this.shareCreating = false;
    }
  }

  copyShareLink(input: HTMLInputElement) {
    navigator.clipboard.writeText(this.shareLink).then(() => {
      this.shareCopied = true;
      setTimeout(() => (this.shareCopied = false), 2000);
    });
  }
}
