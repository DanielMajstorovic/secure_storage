import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface ShareItemRequest {
  fileId: string;
  encryptedFileKey: string;
  fileKeyIv: string;
}

export interface CreateShareRequest {
  items: ShareItemRequest[];
  expiresIn: string;
  passwordHash?: string;
  passwordSalt?: string;
  encryptedShareKey?: string;
  shareKeyIv?: string;
  ownerEncryptedShareKey?: string;
  ownerShareKeyIv?: string;
  encryptedShareName?: string;
  shareNameIv?: string;
}

export interface ShareItemResponse {
  id: string;
  fileId: string;
  encryptedName: string;
  nameIv: string;
  encryptedFileKey: string;
  fileKeyIv: string;
  fileSize: number | null;
  extension: string | null;
  fileType: string | null;
  folder: boolean;
}

export interface ShareLinkResponse {
  id: string;
  token: string;
  expiresAt: string | null;
  passwordProtected: boolean;
  viewCount: number;
  active: boolean;
  createdAt: string;
  ownerEncryptedShareKey: string | null;
  ownerShareKeyIv: string | null;
  encryptedShareName: string | null;
  shareNameIv: string | null;
  items: ShareItemResponse[];
}

export interface PublicShareItemResponse {
  itemId: string;
  encryptedName: string;
  nameIv: string;
  encryptedFileKey: string;
  fileKeyIv: string;
  contentIv: string | null;
  fileSize: number | null;
  extension: string | null;
  fileType: string | null;
  folder: boolean;
}

export interface PublicShareResponse {
  token: string;
  passwordProtected: boolean;
  passwordSalt: string | null;
  expiresAt: string | null;
  encryptedShareName: string | null;
  shareNameIv: string | null;
  items: PublicShareItemResponse[] | null;
}

export interface VerifyPasswordResponse {
  encryptedShareKey: string;
  shareKeyIv: string;
  encryptedShareName: string | null;
  shareNameIv: string | null;
  items: PublicShareItemResponse[];
}

@Injectable({ providedIn: 'root' })
export class ShareService {
  private readonly apiUrl = '/api/shares';

  constructor(private http: HttpClient) {}

  async createShare(request: CreateShareRequest): Promise<ShareLinkResponse> {
    return firstValueFrom(
      this.http.post<ShareLinkResponse>(this.apiUrl, request, {
        withCredentials: true,
      }),
    );
  }

  async getUserShares(): Promise<ShareLinkResponse[]> {
    return firstValueFrom(
      this.http.get<ShareLinkResponse[]>(this.apiUrl, {
        withCredentials: true,
      }),
    );
  }

  async revokeShare(id: string): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${this.apiUrl}/${id}`, { withCredentials: true }),
    );
  }

  async permanentDeleteShare(id: string): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${this.apiUrl}/${id}/permanent`, {
        withCredentials: true,
      }),
    );
  }

  async getPublicShare(token: string): Promise<PublicShareResponse> {
    return firstValueFrom(
      this.http.get<PublicShareResponse>(`${this.apiUrl}/public/${token}`),
    );
  }

  async verifyPassword(
    token: string,
    passwordHash: string,
  ): Promise<VerifyPasswordResponse> {
    return firstValueFrom(
      this.http.post<VerifyPasswordResponse>(
        `${this.apiUrl}/public/${token}/verify`,
        { passwordHash },
      ),
    );
  }

  async getPublicDownloadUrl(token: string, itemId: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.get<{ url: string }>(
        `${this.apiUrl}/public/${token}/download/${itemId}`,
      ),
    );
    return res.url;
  }
}
