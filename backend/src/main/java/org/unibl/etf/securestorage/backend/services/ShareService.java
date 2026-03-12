package org.unibl.etf.securestorage.backend.services;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.data.entities.FileEntity;
import org.unibl.etf.securestorage.backend.data.entities.ShareLink;
import org.unibl.etf.securestorage.backend.data.entities.ShareLinkItem;
import org.unibl.etf.securestorage.backend.data.repos.FileRepository;
import org.unibl.etf.securestorage.backend.data.repos.ShareLinkItemRepository;
import org.unibl.etf.securestorage.backend.data.repos.ShareLinkRepository;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ShareService {

    private final ShareLinkRepository shareLinkRepository;
    private final ShareLinkItemRepository shareLinkItemRepository;
    private final FileRepository fileRepository;
    private final MinioService minioService;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Transactional
    public ShareLinkResponse createShareLink(UUID ownerId, CreateShareRequest request) {
        String token = generateToken();
        Instant expiresAt = computeExpiry(request.expiresIn());

        List<UUID> fileIds = request.items().stream()
                .map(CreateShareRequest.ShareItemRequest::fileId).toList();
        List<FileEntity> files = fileRepository.findByIdInAndOwnerId(fileIds, ownerId);
        if (files.size() != fileIds.size()) {
            throw new IllegalArgumentException("One or more files not found or not owned by you");
        }

        ShareLink link = ShareLink.builder()
                .token(token)
                .ownerId(ownerId)
                .expiresAt(expiresAt)
                .passwordHash(request.passwordHash())
                .passwordSalt(request.passwordSalt())
                .encryptedShareKey(request.encryptedShareKey())
                .shareKeyIv(request.shareKeyIv())
                .ownerEncryptedShareKey(request.ownerEncryptedShareKey())
                .ownerShareKeyIv(request.ownerShareKeyIv())
                .encryptedShareName(request.encryptedShareName())
                .shareNameIv(request.shareNameIv())
                .viewCount(0)
                .active(true)
                .build();
        link = shareLinkRepository.save(link);

        UUID linkId = link.getId();
        List<ShareLinkItem> items = request.items().stream()
                .map(item -> ShareLinkItem.builder()
                        .shareLinkId(linkId)
                        .fileId(item.fileId())
                        .encryptedFileKey(item.encryptedFileKey())
                        .fileKeyIv(item.fileKeyIv())
                        .build())
                .toList();
        shareLinkItemRepository.saveAll(items);

        return toShareLinkResponse(link, items, files);
    }

    public List<ShareLinkResponse> getUserShareLinks(UUID ownerId) {
        List<ShareLink> links = shareLinkRepository.findByOwnerIdOrderByCreatedAtDesc(ownerId);
        List<ShareLinkResponse> responses = new ArrayList<>();

        for (ShareLink link : links) {
            List<ShareLinkItem> items = shareLinkItemRepository.findByShareLinkId(link.getId());
            List<UUID> fileIds = items.stream().map(ShareLinkItem::getFileId).toList();
            List<FileEntity> files = fileRepository.findAllById(fileIds);
            responses.add(toShareLinkResponse(link, items, files));
        }

        return responses;
    }

    @Transactional
    public void revokeShareLink(UUID ownerId, UUID linkId) {
        ShareLink link = shareLinkRepository.findByIdAndOwnerId(linkId, ownerId)
                .orElseThrow(() -> new IllegalArgumentException("Share link not found"));
        link.setActive(false);
        shareLinkRepository.save(link);
    }

    @Transactional
    public void permanentDeleteShareLink(UUID ownerId, UUID linkId) {
        ShareLink link = shareLinkRepository.findByIdAndOwnerId(linkId, ownerId)
                .orElseThrow(() -> new IllegalArgumentException("Share link not found"));
        shareLinkItemRepository.deleteByShareLinkId(link.getId());
        shareLinkRepository.delete(link);
    }

    public PublicShareResponse getPublicShare(String token) {
        ShareLink link = findActiveLink(token);

        link.setViewCount(link.getViewCount() + 1);
        shareLinkRepository.save(link);

        boolean isPasswordProtected = link.getPasswordHash() != null;

        if (isPasswordProtected) {
            return new PublicShareResponse(
                    link.getToken(), true, link.getPasswordSalt(),
                    link.getExpiresAt(),
                    link.getEncryptedShareName(), link.getShareNameIv(),
                    null
            );
        }

        return buildPublicShareWithItems(link);
    }

    public VerifyPasswordResponse verifyPassword(String token, String passwordHash) {
        ShareLink link = findActiveLink(token);

        if (link.getPasswordHash() == null) {
            throw new IllegalStateException("Share link is not password-protected");
        }

        if (!MessageDigest.isEqual(
                Base64.getDecoder().decode(passwordHash),
                Base64.getDecoder().decode(link.getPasswordHash()))) {
            throw new SecurityException("Invalid password");
        }

        List<ShareLinkItem> items = shareLinkItemRepository.findByShareLinkId(link.getId());
        List<UUID> fileIds = items.stream().map(ShareLinkItem::getFileId).toList();
        List<FileEntity> files = fileRepository.findAllById(fileIds);

        return new VerifyPasswordResponse(
                link.getEncryptedShareKey(),
                link.getShareKeyIv(),
                link.getEncryptedShareName(),
                link.getShareNameIv(),
                buildPublicItems(items, files)
        );
    }

    public String getPublicDownloadUrl(String token, UUID itemId) {
        ShareLink link = findActiveLink(token);

        ShareLinkItem item = shareLinkItemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found"));

        if (!item.getShareLinkId().equals(link.getId())) {
            throw new IllegalArgumentException("Item does not belong to this share link");
        }

        FileEntity file = fileRepository.findById(item.getFileId())
                .orElseThrow(() -> new IllegalArgumentException("File not found"));

        if (file.isFolder()) {
            throw new IllegalStateException("Cannot download a folder");
        }

        return minioService.generateDownloadUrl(file.getStorageKey());
    }

    private ShareLink findActiveLink(String token) {
        ShareLink link = shareLinkRepository.findByToken(token)
                .orElseThrow(() -> new IllegalArgumentException("Share link not found"));

        if (!link.isActive()) {
            throw new IllegalStateException("Share link has been revoked");
        }
        if (link.getExpiresAt() != null && link.getExpiresAt().isBefore(Instant.now())) {
            throw new IllegalStateException("Share link has expired");
        }

        return link;
    }

    private PublicShareResponse buildPublicShareWithItems(ShareLink link) {
        List<ShareLinkItem> items = shareLinkItemRepository.findByShareLinkId(link.getId());
        List<UUID> fileIds = items.stream().map(ShareLinkItem::getFileId).toList();
        List<FileEntity> files = fileRepository.findAllById(fileIds);

        return new PublicShareResponse(
                link.getToken(), false, null,
                link.getExpiresAt(),
                link.getEncryptedShareName(), link.getShareNameIv(),
                buildPublicItems(items, files)
        );
    }

    private List<PublicShareResponse.PublicShareItemResponse> buildPublicItems(
            List<ShareLinkItem> items, List<FileEntity> files) {
        Map<UUID, FileEntity> fileMap = files.stream()
                .collect(Collectors.toMap(FileEntity::getId, Function.identity()));

        return items.stream().map(item -> {
            FileEntity file = fileMap.get(item.getFileId());
            return new PublicShareResponse.PublicShareItemResponse(
                    item.getId(),
                    file != null ? file.getEncryptedName() : "",
                    file != null ? file.getNameIv() : "",
                    item.getEncryptedFileKey(),
                    item.getFileKeyIv(),
                    file != null ? file.getContentIv() : null,
                    file != null ? file.getFileSize() : null,
                    file != null ? file.getExtension() : null,
                    file != null ? file.getFileType() : null,
                    file != null && file.isFolder()
            );
        }).toList();
    }

    private ShareLinkResponse toShareLinkResponse(ShareLink link, List<ShareLinkItem> items, List<FileEntity> files) {
        Map<UUID, FileEntity> fileMap = files.stream()
                .collect(Collectors.toMap(FileEntity::getId, Function.identity()));

        List<ShareLinkResponse.ShareItemResponse> itemResponses = items.stream().map(item -> {
            FileEntity file = fileMap.get(item.getFileId());
            return new ShareLinkResponse.ShareItemResponse(
                    item.getId(),
                    item.getFileId(),
                    file != null ? file.getEncryptedName() : "",
                    file != null ? file.getNameIv() : "",
                    file != null ? file.getEncryptedFileKey() : "",
                    file != null ? file.getFileKeyIv() : "",
                    file != null ? file.getFileSize() : null,
                    file != null ? file.getExtension() : null,
                    file != null ? file.getFileType() : null,
                    file != null && file.isFolder()
            );
        }).toList();

        return new ShareLinkResponse(
                link.getId(),
                link.getToken(),
                link.getExpiresAt(),
                link.getPasswordHash() != null,
                link.getViewCount(),
                link.isActive(),
                link.getCreatedAt(),
                link.getOwnerEncryptedShareKey(),
                link.getOwnerShareKeyIv(),
                link.getEncryptedShareName(),
                link.getShareNameIv(),
                itemResponses
        );
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private Instant computeExpiry(String expiresIn) {
        if (expiresIn == null || "never".equals(expiresIn)) return null;
        return switch (expiresIn) {
            case "1h" -> Instant.now().plus(Duration.ofHours(1));
            case "6h" -> Instant.now().plus(Duration.ofHours(6));
            case "24h" -> Instant.now().plus(Duration.ofHours(24));
            case "7d" -> Instant.now().plus(Duration.ofDays(7));
            case "30d" -> Instant.now().plus(Duration.ofDays(30));
            default -> Instant.now().plus(Duration.ofHours(24));
        };
    }
}
