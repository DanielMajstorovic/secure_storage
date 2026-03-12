package org.unibl.etf.securestorage.backend.controllers;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.services.FileService;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {

    private final FileService fileService;

    @PostMapping("/upload-url")
    public ResponseEntity<PresignedUrlResponse> getUploadUrl() {
        return ResponseEntity.ok(fileService.generateUploadUrl());
    }

    @PostMapping
    public ResponseEntity<FileResponse> saveFileMetadata(
            @RequestParam String storageKey,
            @Valid @RequestBody FileUploadRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.saveFileMetadata(ownerId, storageKey, request));
    }

    @PostMapping("/folders")
    public ResponseEntity<FileResponse> createFolder(
            @Valid @RequestBody CreateFolderRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.createFolder(ownerId, request));
    }

    @GetMapping
    public ResponseEntity<FilePageResponse> listFiles(
            @RequestParam(required = false) UUID parentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "desc") String sort,
            @RequestParam(required = false) String fileType,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.listFiles(ownerId, parentId, page, size, sort, fileType));
    }

    @GetMapping("/{id}/download-url")
    public ResponseEntity<Map<String, String>> getDownloadUrl(
            @PathVariable UUID id,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        String url = fileService.getDownloadUrl(ownerId, id);
        return ResponseEntity.ok(Map.of("url", url));
    }

    @PostMapping("/trash")
    public ResponseEntity<Void> moveToTrash(
            @Valid @RequestBody BulkActionRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        fileService.moveToTrash(ownerId, request.ids());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/restore")
    public ResponseEntity<Void> restoreFromTrash(
            @Valid @RequestBody BulkActionRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        fileService.restoreFromTrash(ownerId, request.ids());
        return ResponseEntity.ok().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> permanentDelete(
            @Valid @RequestBody BulkActionRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        fileService.permanentDelete(ownerId, request.ids());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/trash")
    public ResponseEntity<FilePageResponse> listTrash(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.listTrash(ownerId, page, size));
    }

    @PatchMapping("/move")
    public ResponseEntity<Void> moveFiles(
            @Valid @RequestBody MoveRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        fileService.moveFiles(ownerId, request.ids(), request.targetParentId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/folders")
    public ResponseEntity<List<FileResponse>> listAllFolders(HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.listAllFolders(ownerId));
    }

    @GetMapping("/{id}/descendants")
    public ResponseEntity<List<FileResponse>> getDescendants(
            @PathVariable UUID id,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.getDescendantFiles(ownerId, id));
    }

    @PostMapping("/search")
    public ResponseEntity<List<FileResponse>> search(
            @Valid @RequestBody SearchRequest request,
            HttpSession session) {
        UUID ownerId = getUserId(session);
        return ResponseEntity.ok(fileService.search(ownerId, request.tokenHashes()));
    }

    private UUID getUserId(HttpSession session) {
        String userId = (String) session.getAttribute("userId");
        if (userId == null) {
            throw new SecurityException("Not authenticated");
        }
        return UUID.fromString(userId);
    }
}
