import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FileService, FileResponse } from '../../../services/file.service';
import { FileCryptoService } from '../../../services/file-crypto.service';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-trash',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './trash.component.html',
  styleUrl: './trash.component.css',
})
export class TrashComponent implements OnInit {
  files: FileResponse[] = [];
  loading = false;
  currentPage = 0;
  totalPages = 0;
  gridView = false;

  selectedIds = new Set<string>();

  showDeleteConfirm = false;
  pendingDeleteIds: string[] = [];

  constructor(
    private fileService: FileService,
    private fileCrypto: FileCryptoService,
    private authService: AuthService,
  ) {}

  ngOnInit() {
    this.loadTrash();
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

  async restoreSelected() {
    if (this.selectedIds.size === 0) return;
    try {
      await this.fileService.restoreFromTrash([...this.selectedIds]);
      this.selectedIds.clear();
      await this.loadTrash();
    } catch (e) {
      console.error('Failed to restore files', e);
    }
  }

  deleteSelected() {
    if (this.selectedIds.size === 0) return;
    this.pendingDeleteIds = [...this.selectedIds];
    this.showDeleteConfirm = true;
  }

  permanentDeleteFile(file: FileResponse) {
    this.pendingDeleteIds = [file.id];
    this.showDeleteConfirm = true;
  }

  confirmDelete() {
    this.showDeleteConfirm = false;
    this.executeDelete(this.pendingDeleteIds);
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.pendingDeleteIds = [];
  }

  private async executeDelete(ids: string[]) {
    try {
      await this.fileService.permanentDelete(ids);
      for (const id of ids) this.selectedIds.delete(id);
      await this.loadTrash();
    } catch (e) {
      console.error('Failed to permanently delete files', e);
    }
  }

  async restoreFile(file: FileResponse) {
    try {
      await this.fileService.restoreFromTrash([file.id]);
      this.selectedIds.delete(file.id);
      await this.loadTrash();
    } catch (e) {
      console.error('Failed to restore file', e);
    }
  }

  async loadTrash() {
    this.loading = true;
    try {
      const res = await this.fileService.listTrash(this.currentPage, 20);
      this.totalPages = res.totalPages;
      this.files = res.content;
      this.selectedIds.clear();
      await this.decryptNames(this.files);
    } catch (e) {
      console.error('Failed to load trash', e);
    } finally {
      this.loading = false;
    }
  }

  private async decryptNames(files: FileResponse[]) {
    const masterKey = this.authService.getMasterKey();
    if (!masterKey) return;
    await Promise.all(
      files.map(async (f) => {
        try {
          const fileKey = await this.fileCrypto.decryptFileKey(
            f.encryptedFileKey,
            f.fileKeyIv,
            masterKey,
          );
          f.decryptedName = await this.fileCrypto.decryptFileName(
            f.encryptedName,
            f.nameIv,
            fileKey,
          );
        } catch {
          f.decryptedName = '[Decryption failed]';
        }
      }),
    );
  }

  goToPage(page: number) {
    this.currentPage = page;
    this.loadTrash();
  }

  formatSize(bytes: number | null): string {
    if (bytes == null) return '--';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  formatDate(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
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
}
