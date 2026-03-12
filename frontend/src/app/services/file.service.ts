import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface FileResponse {
  id: string;
  parentId: string | null;
  folder: boolean;
  encryptedName: string;
  nameIv: string;
  encryptedFileKey: string;
  fileKeyIv: string;
  contentIv: string;
  fileSize: number | null;
  extension: string;
  fileType: string;
  createdAt: string;
  decryptedName?: string;
}

export interface FilePageResponse {
  content: FileResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PresignedUrlResponse {
  url: string;
  storageKey: string;
}

@Injectable({ providedIn: 'root' })
export class FileService {
  private readonly apiUrl = '/api/files';

  constructor(private http: HttpClient) {}

  async getUploadUrl(): Promise<PresignedUrlResponse> {
    return firstValueFrom(
      this.http.post<PresignedUrlResponse>(`${this.apiUrl}/upload-url`, {}),
    );
  }

  async uploadToMinio(presignedUrl: string, blob: Blob): Promise<void> {
    await fetch(presignedUrl, {
      method: 'PUT',
      body: blob,
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }

  async saveFileMetadata(
    storageKey: string,
    metadata: any,
  ): Promise<FileResponse> {
    return firstValueFrom(
      this.http.post<FileResponse>(
        `${this.apiUrl}?storageKey=${storageKey}`,
        metadata,
      ),
    );
  }

  async createFolder(request: any): Promise<FileResponse> {
    return firstValueFrom(
      this.http.post<FileResponse>(`${this.apiUrl}/folders`, request),
    );
  }

  async listFiles(
    parentId: string | null,
    page = 0,
    size = 20,
    sort = 'desc',
    fileType?: string,
  ): Promise<FilePageResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sort', sort);

    if (parentId) params = params.set('parentId', parentId);
    if (fileType) params = params.set('fileType', fileType);

    return firstValueFrom(
      this.http.get<FilePageResponse>(this.apiUrl, { params }),
    );
  }

  async getDownloadUrl(fileId: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.get<{ url: string }>(`${this.apiUrl}/${fileId}/download-url`),
    );
    return res.url;
  }

  async moveToTrash(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.post(`${this.apiUrl}/trash`, { ids }));
  }

  async restoreFromTrash(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.post(`${this.apiUrl}/restore`, { ids }));
  }

  async permanentDelete(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.delete(this.apiUrl, { body: { ids } }));
  }

  async listTrash(page = 0, size = 20): Promise<FilePageResponse> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return firstValueFrom(
      this.http.get<FilePageResponse>(`${this.apiUrl}/trash`, { params }),
    );
  }

  async search(tokenHashes: string[]): Promise<FileResponse[]> {
    return firstValueFrom(
      this.http.post<FileResponse[]>(`${this.apiUrl}/search`, { tokenHashes }),
    );
  }

  async moveFiles(ids: string[], targetParentId: string | null): Promise<void> {
    await firstValueFrom(
      this.http.patch(`${this.apiUrl}/move`, { ids, targetParentId }),
    );
  }

  async listAllFolders(): Promise<FileResponse[]> {
    return firstValueFrom(
      this.http.get<FileResponse[]>(`${this.apiUrl}/folders`),
    );
  }

  async getDescendants(folderId: string): Promise<FileResponse[]> {
    return firstValueFrom(
      this.http.get<FileResponse[]>(`${this.apiUrl}/${folderId}/descendants`),
    );
  }
}
