package org.unibl.etf.securestorage.backend.services;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.data.entities.FileEntity;
import org.unibl.etf.securestorage.backend.data.entities.FileSearchIndex;
import org.unibl.etf.securestorage.backend.data.repos.FileRepository;
import org.unibl.etf.securestorage.backend.data.repos.FileSearchIndexRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FileService {

    private final FileRepository fileRepository;
    private final FileSearchIndexRepository searchIndexRepository;
    private final MinioService minioService;

    public PresignedUrlResponse generateUploadUrl() {
        MinioService.PresignedUpload upload = minioService.generateUploadUrl();
        return new PresignedUrlResponse(upload.url(), upload.storageKey());
    }

    @Transactional
    public FileResponse saveFileMetadata(UUID ownerId, String storageKey, FileUploadRequest request) {
        FileEntity file = FileEntity.builder()
                .ownerId(ownerId)
                .parentId(request.parentId())
                .folder(false)
                .encryptedName(request.encryptedName())
                .nameIv(request.nameIv())
                .encryptedFileKey(request.encryptedFileKey())
                .fileKeyIv(request.fileKeyIv())
                .contentIv(request.contentIv())
                .storageKey(storageKey)
                .fileSize(request.fileSize())
                .extension(request.extension())
                .fileType(request.fileType())
                .trashed(false)
                .build();

        file = fileRepository.save(file);
        saveSearchTokens(file.getId(), ownerId, request.searchTokenHashes());
        return toResponse(file);
    }

    @Transactional
    public FileResponse createFolder(UUID ownerId, CreateFolderRequest request) {
        FileEntity folder = FileEntity.builder()
                .ownerId(ownerId)
                .parentId(request.parentId())
                .folder(true)
                .encryptedName(request.encryptedName())
                .nameIv(request.nameIv())
                .encryptedFileKey(request.encryptedFileKey())
                .fileKeyIv(request.fileKeyIv())
                .trashed(false)
                .build();

        folder = fileRepository.save(folder);
        saveSearchTokens(folder.getId(), ownerId, request.searchTokenHashes());
        return toResponse(folder);
    }

    public FilePageResponse listFiles(UUID ownerId, UUID parentId, int page, int size, String sort, String fileType) {
        Sort.Direction direction = "asc".equalsIgnoreCase(sort) ? Sort.Direction.ASC : Sort.Direction.DESC;
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(direction, "createdAt"));

        Page<FileEntity> filePage = fileRepository.findByOwnerAndParent(
                ownerId, parentId, fileType, pageRequest);

        return toPageResponse(filePage);
    }

    public String getDownloadUrl(UUID ownerId, UUID fileId) {
        FileEntity file = fileRepository.findByIdAndOwnerId(fileId, ownerId)
                .orElseThrow(() -> new IllegalStateException("File not found"));

        if (file.isFolder()) {
            throw new IllegalStateException("Cannot download a folder");
        }

        return minioService.generateDownloadUrl(file.getStorageKey());
    }

    @Transactional
    public void moveToTrash(UUID ownerId, List<UUID> ids) {
        List<FileEntity> files = fileRepository.findByIdInAndOwnerId(ids, ownerId);
        Instant now = Instant.now();
        for (FileEntity file : files) {
            file.setTrashed(true);
            file.setTrashedAt(now);
            if (file.isFolder()) {
                trashChildren(file.getId(), ownerId, now);
            }
        }
        fileRepository.saveAll(files);
    }

    private void trashChildren(UUID parentId, UUID ownerId, Instant trashedAt) {
        List<FileEntity> children = fileRepository.findChildren(parentId, ownerId);
        for (FileEntity child : children) {
            child.setTrashed(true);
            child.setTrashedAt(trashedAt);
            if (child.isFolder()) {
                trashChildren(child.getId(), ownerId, trashedAt);
            }
        }
        fileRepository.saveAll(children);
    }

    @Transactional
    public void restoreFromTrash(UUID ownerId, List<UUID> ids) {
        List<FileEntity> files = fileRepository.findByIdInAndOwnerId(ids, ownerId);
        for (FileEntity file : files) {
            file.setTrashed(false);
            file.setTrashedAt(null);
            if (file.isFolder()) {
                restoreChildren(file.getId(), ownerId);
            }
        }
        fileRepository.saveAll(files);
    }

    private void restoreChildren(UUID parentId, UUID ownerId) {
        List<FileEntity> children = fileRepository.findChildren(parentId, ownerId);
        for (FileEntity child : children) {
            child.setTrashed(false);
            child.setTrashedAt(null);
            if (child.isFolder()) {
                restoreChildren(child.getId(), ownerId);
            }
        }
        fileRepository.saveAll(children);
    }

    @Transactional
    public void permanentDelete(UUID ownerId, List<UUID> ids) {
        List<FileEntity> files = fileRepository.findByIdInAndOwnerId(ids, ownerId);
        for (FileEntity file : files) {
            if (file.isFolder()) {
                permanentDeleteChildren(file.getId(), ownerId);
            } else if (file.getStorageKey() != null) {
                minioService.deleteObject(file.getStorageKey());
            }
            searchIndexRepository.deleteByFileId(file.getId());
        }
        fileRepository.deleteAll(files);
    }

    private void permanentDeleteChildren(UUID parentId, UUID ownerId) {
        List<FileEntity> children = fileRepository.findChildren(parentId, ownerId);
        for (FileEntity child : children) {
            if (child.isFolder()) {
                permanentDeleteChildren(child.getId(), ownerId);
            } else if (child.getStorageKey() != null) {
                minioService.deleteObject(child.getStorageKey());
            }
            searchIndexRepository.deleteByFileId(child.getId());
            fileRepository.delete(child);
        }
    }

    public FilePageResponse listTrash(UUID ownerId, int page, int size) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "trashedAt"));
        Page<FileEntity> filePage = fileRepository.findTrashed(ownerId, pageRequest);
        return toPageResponse(filePage);
    }

    public List<FileResponse> search(UUID ownerId, List<String> tokenHashes) {
        List<UUID> fileIds = searchIndexRepository.findFileIdsMatchingAllHashes(
                ownerId, tokenHashes, tokenHashes.size());

        return fileRepository.findAllById(fileIds).stream()
                .filter(f -> !f.isTrashed())
                .map(this::toResponse)
                .toList();
    }

    private void saveSearchTokens(UUID fileId, UUID ownerId, List<String> hashes) {
        if (hashes == null || hashes.isEmpty()) return;
        List<FileSearchIndex> entries = hashes.stream()
                .map(hash -> FileSearchIndex.builder()
                        .fileId(fileId)
                        .ownerId(ownerId)
                        .tokenHash(hash)
                        .build())
                .toList();
        searchIndexRepository.saveAll(entries);
    }

    @Transactional
    public void moveFiles(UUID ownerId, List<UUID> ids, UUID targetParentId) {
        if (targetParentId != null) {
            FileEntity target = fileRepository.findByIdAndOwnerId(targetParentId, ownerId)
                    .orElseThrow(() -> new IllegalArgumentException("Target folder not found"));
            if (!target.isFolder()) throw new IllegalArgumentException("Target is not a folder");
        }
        List<FileEntity> files = fileRepository.findByIdInAndOwnerId(ids, ownerId);
        if (files.size() != ids.size()) throw new IllegalArgumentException("Some files not found");
        for (FileEntity file : files) {
            if (file.isFolder() && targetParentId != null) {
                if (file.getId().equals(targetParentId))
                    throw new IllegalArgumentException("Cannot move folder into itself");
                if (isDescendant(targetParentId, file.getId(), ownerId))
                    throw new IllegalArgumentException("Cannot move folder into its descendant");
            }
            file.setParentId(targetParentId);
        }
        fileRepository.saveAll(files);
    }

    private boolean isDescendant(UUID candidateId, UUID ancestorId, UUID ownerId) {
        FileEntity current = fileRepository.findByIdAndOwnerId(candidateId, ownerId).orElse(null);
        while (current != null && current.getParentId() != null) {
            if (current.getParentId().equals(ancestorId)) return true;
            current = fileRepository.findByIdAndOwnerId(current.getParentId(), ownerId).orElse(null);
        }
        return false;
    }

    public List<FileResponse> listAllFolders(UUID ownerId) {
        return fileRepository.findAllFolders(ownerId).stream().map(this::toResponse).toList();
    }

    public List<FileResponse> getDescendantFiles(UUID ownerId, UUID folderId) {
        List<FileEntity> result = new java.util.ArrayList<>();
        collectDescendants(folderId, ownerId, result);
        return result.stream().filter(f -> !f.isFolder()).map(this::toResponse).toList();
    }

    private void collectDescendants(UUID parentId, UUID ownerId, List<FileEntity> acc) {
        List<FileEntity> children = fileRepository.findChildren(parentId, ownerId);
        for (FileEntity child : children) {
            if (child.isFolder()) {
                collectDescendants(child.getId(), ownerId, acc);
            } else {
                acc.add(child);
            }
        }
    }

    private FileResponse toResponse(FileEntity file) {
        return new FileResponse(
                file.getId(),
                file.getParentId(),
                file.isFolder(),
                file.getEncryptedName(),
                file.getNameIv(),
                file.getEncryptedFileKey(),
                file.getFileKeyIv(),
                file.getContentIv(),
                file.getFileSize(),
                file.getExtension(),
                file.getFileType(),
                file.getCreatedAt()
        );
    }

    private FilePageResponse toPageResponse(Page<FileEntity> page) {
        List<FileResponse> content = page.getContent().stream()
                .map(this::toResponse)
                .toList();
        return new FilePageResponse(
                content,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }
}
