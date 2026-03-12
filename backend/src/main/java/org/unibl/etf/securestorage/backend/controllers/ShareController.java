package org.unibl.etf.securestorage.backend.controllers;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.services.ShareService;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/shares")
@RequiredArgsConstructor
public class ShareController {

    private final ShareService shareService;

    // Authenticated endpoints

    @PostMapping
    public ResponseEntity<ShareLinkResponse> createShareLink(
            @Valid @RequestBody CreateShareRequest request,
            HttpSession session) {
        UUID userId = UUID.fromString((String) session.getAttribute("userId"));
        return ResponseEntity.ok(shareService.createShareLink(userId, request));
    }

    @GetMapping
    public ResponseEntity<List<ShareLinkResponse>> getUserShareLinks(HttpSession session) {
        UUID userId = UUID.fromString((String) session.getAttribute("userId"));
        return ResponseEntity.ok(shareService.getUserShareLinks(userId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> revokeShareLink(@PathVariable UUID id, HttpSession session) {
        UUID userId = UUID.fromString((String) session.getAttribute("userId"));
        shareService.revokeShareLink(userId, id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/permanent")
    public ResponseEntity<Void> permanentDeleteShareLink(@PathVariable UUID id, HttpSession session) {
        UUID userId = UUID.fromString((String) session.getAttribute("userId"));
        shareService.permanentDeleteShareLink(userId, id);
        return ResponseEntity.noContent().build();
    }

    // Public endpoints

    @GetMapping("/public/{token}")
    public ResponseEntity<PublicShareResponse> getPublicShare(@PathVariable String token) {
        try {
            return ResponseEntity.ok(shareService.getPublicShare(token));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(410).body(null);
        }
    }

    @PostMapping("/public/{token}/verify")
    public ResponseEntity<?> verifyPassword(
            @PathVariable String token,
            @Valid @RequestBody VerifyPasswordRequest request) {
        try {
            return ResponseEntity.ok(shareService.verifyPassword(token, request.passwordHash()));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", "Invalid password"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(410).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/public/{token}/download/{itemId}")
    public ResponseEntity<?> getPublicDownloadUrl(
            @PathVariable String token,
            @PathVariable UUID itemId) {
        try {
            String url = shareService.getPublicDownloadUrl(token, itemId);
            return ResponseEntity.ok(Map.of("url", url));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(410).body(Map.of("error", e.getMessage()));
        }
    }
}
