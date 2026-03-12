package org.unibl.etf.securestorage.backend.data.entities;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "share_links")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShareLink {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 64)
    private String token;

    @Column(nullable = false)
    private UUID ownerId;

    private Instant expiresAt;

    @Column(columnDefinition = "TEXT")
    private String passwordHash;

    @Column(columnDefinition = "TEXT")
    private String passwordSalt;

    @Column(columnDefinition = "TEXT")
    private String encryptedShareKey;

    @Column(columnDefinition = "TEXT")
    private String shareKeyIv;

    @Column(columnDefinition = "TEXT")
    private String ownerEncryptedShareKey;

    @Column(columnDefinition = "TEXT")
    private String ownerShareKeyIv;

    @Column(columnDefinition = "TEXT")
    private String encryptedShareName;

    @Column(columnDefinition = "TEXT")
    private String shareNameIv;

    @Column(nullable = false)
    @Builder.Default
    private long viewCount = 0;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}
